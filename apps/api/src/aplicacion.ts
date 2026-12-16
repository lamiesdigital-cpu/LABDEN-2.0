// Aplicación api de LABDEN 2.0. Lee su configuración del entorno y arma el servidor común (packages/servidor) con el
// paso de sesión de P4: las rutas con permiso hablan con la base solo por el envoltorio (plan de P4, T1, T2 y T10).
// Aviso de reutilización (P5c; GEN-042; plan de P5, sección 6): `LABDEN_AUTH_INTERNO_URL` es la dirección interna del
// servicio de inicio de sesión y `LABDEN_INTERNO_CLAVE`, la clave compartida, que solo se acepta en local (ADR-0008
// §3.1): la API no arranca con ella fuera de local. Sin las dos, no hay camino rápido y los avisos van solo por la
// bandeja (fuera de local, hasta que el carril D resuelva cómo obtiene la API su token de Google).
import { z } from 'zod';
import {
  cargarConfiguracion,
  ErrorDeConfiguracion,
  origen,
  secretoFuerte,
  VARIABLES_DE_LABDEN_AUTH,
} from '@labden/config';
import { crearAplicacion, crearRegistro, type DeclararRuta, type SalidaRegistro } from '@labden/servidor';
import type { GrupoDeConexiones } from './datos/con-sesion.ts';
import { esLocal, motivoUrlInvalida } from './datos/grupo.ts';
import {
  crearDespachador,
  type AvisoDeReutilizacion,
  type Despachador,
  type OpcionesDespachador,
} from './sesion/aviso-de-reutilizacion.ts';
import { crearClienteDeAviso } from './sesion/cliente-de-aviso.ts';
import { anotarReutilizacion } from './sesion/sesion.repositorio.ts';
import { conSesion } from './datos/con-sesion.ts';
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
  LABDEN_AUTH_INTERNO_URL: z.url({ protocol: /^https?$/ }).optional(),
  LABDEN_INTERNO_CLAVE: secretoFuerte().optional(),
});
type Variables = z.infer<typeof esquemaConfiguracionApi>;
export type ConfiguracionApi = Variables & { local: boolean };

/**
 * Variables de `labden_auth` que la API nunca acepta (ADR-0002 condición 2; plan de P5, prueba 8): si alguna está en su
 * entorno, la API no arranca. `z.object` descartaría en silencio una variable desconocida, así que se comprueba aparte.
 */
export function cargarConfiguracionApi(entorno: Record<string, string | undefined>): ConfiguracionApi {
  const ajenas = VARIABLES_DE_LABDEN_AUTH.filter((v) => entorno[v] !== undefined);
  if (ajenas.length > 0) {
    throw new ErrorDeConfiguracion(
      `Configuración inválida, la aplicación no arranca. ${ajenas.map((v) => `${v}: la API no acepta la cuenta del servicio de inicio de sesión`).join('; ')}`,
    );
  }
  const variables = cargarConfiguracion(esquemaConfiguracionApi, entorno);
  const local = esLocal(entorno, variables.LABDEN_BD_APP_URL);
  if (!local && variables.LABDEN_INTERNO_CLAVE !== undefined) {
    throw new ErrorDeConfiguracion(
      'Configuración inválida, la aplicación no arranca. LABDEN_INTERNO_CLAVE: la clave compartida solo se acepta con LABDEN_ENTORNO=local',
    );
  }
  return { ...variables, local };
}

export interface DependenciasApi {
  grupo: GrupoDeConexiones;
  /** El camino rápido del aviso; `null` si no hay (solo bandeja). */
  aviso: AvisoDeReutilizacion | null;
  /** Solo pruebas: tiempos y reintentos del despachador. */
  despachador?: Omit<OpcionesDespachador, 'anotar'>;
  salidaRegistro?: SalidaRegistro;
  /** Solo desde las pruebas (T10): el arranque nunca lo usa. */
  rutasDePrueba?: (ruta: DeclararRuta) => void;
  /** Solo desde las pruebas: corre entre las dos transacciones del paso de sesión (prueba 25). */
  entrePasos?: () => Promise<void>;
}

export function crearAplicacionApi(config: ConfiguracionApi, dependencias: DependenciasApi) {
  const registro = crearRegistro('API', dependencias.salidaRegistro);
  const despachador: Despachador = crearDespachador(dependencias.aviso, registro, {
    ...dependencias.despachador,
    // La bandeja primero (D-P5-1): transacción propia de labden_app, fuera de la petición que respondió 401.
    anotar: (token) => conSesion(dependencias.grupo, token, anotarReutilizacion),
  });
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

/** El camino rápido del aviso según la configuración: en local con URL y clave; si no, ninguno (solo la bandeja). */
export function avisoPorConfiguracion(config: ConfiguracionApi): AvisoDeReutilizacion | null {
  const url = config.LABDEN_AUTH_INTERNO_URL;
  const clave = config.LABDEN_INTERNO_CLAVE;
  if (!config.local || !url || !clave) return null;
  return crearClienteDeAviso({ url, credencial: () => Promise.resolve(clave) });
}
