// Aplicación api de LABDEN 2.0. Lee su configuración del entorno y arma el servidor común (packages/servidor) con el
// paso de sesión de P4: las rutas con permiso hablan con la base solo por el envoltorio (plan de P4, T1, T2 y T10).
import { z } from 'zod';
import { cargarConfiguracion, origen, secretoFuerte } from '@labden/config';
import { crearAplicacion, crearRegistro, type DeclararRuta, type SalidaRegistro } from '@labden/servidor';
import type { GrupoDeConexiones } from './datos/con-sesion.ts';
import { esLocal, motivoUrlInvalida } from './datos/grupo.ts';
import { crearDespachador, type AvisoDeReutilizacion, type Despachador } from './sesion/aviso-de-reutilizacion.ts';
import { crearPasoDeSesion } from './sesion/paso-de-sesion.ts';

export const esquemaConfiguracionApi = z.object({
  /** Único origen de la aplicación en el navegador (ADR-0007). */
  LABDEN_ORIGEN: origen(),
  LABDEN_SECRETO_ANTIFALSIFICACION: secretoFuerte(),
  LABDEN_PUERTO: z.coerce.number().int().min(1).max(65535).default(4000),
  /** Conexión de `labden_app` (plan de P4, T8). Sin sslmode, host, hostaddr ni options: el TLS lo decide la API. */
  LABDEN_BD_APP_URL: z.string().superRefine((url, ctx) => {
    const motivo = motivoUrlInvalida(url);
    if (motivo) ctx.addIssue({ code: 'custom', message: motivo });
  }),
  /** CA del servidor de base (PEM); obligatoria fuera de local. */
  LABDEN_BD_CA: z.string().min(1).optional(),
});
type Variables = z.infer<typeof esquemaConfiguracionApi>;
export type ConfiguracionApi = Variables & { local: boolean };

export function cargarConfiguracionApi(entorno: Record<string, string | undefined>): ConfiguracionApi {
  const variables = cargarConfiguracion(esquemaConfiguracionApi, entorno);
  return { ...variables, local: esLocal(entorno, variables.LABDEN_BD_APP_URL) };
}

export interface DependenciasApi {
  grupo: GrupoDeConexiones;
  aviso: AvisoDeReutilizacion;
  salidaRegistro?: SalidaRegistro;
  /** Solo desde las pruebas (T10): el arranque nunca lo usa. */
  rutasDePrueba?: (ruta: DeclararRuta) => void;
  /** Solo desde las pruebas: corre entre las dos transacciones del paso de sesión (prueba 25). */
  entrePasos?: () => Promise<void>;
}

export function crearAplicacionApi(config: ConfiguracionApi, dependencias: DependenciasApi) {
  const registro = crearRegistro('API', dependencias.salidaRegistro);
  const despachador: Despachador = crearDespachador(dependencias.aviso, registro);
  const { app, ruta } = crearAplicacion({
    modulo: 'API',
    origenPermitido: config.LABDEN_ORIGEN,
    secretoAntifalsificacion: config.LABDEN_SECRETO_ANTIFALSIFICACION,
    pasoProtegido: crearPasoDeSesion({
      grupo: dependencias.grupo,
      despachador,
      registro,
      entrePasos: dependencias.entrePasos,
    }),
    ...(dependencias.salidaRegistro ? { salidaRegistro: dependencias.salidaRegistro } : {}),
  });
  dependencias.rutasDePrueba?.(ruta);
  return { app, despachador };
}
