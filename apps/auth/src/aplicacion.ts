// Aplicación auth de LABDEN 2.0 (plan de P5). Lee su configuración del entorno y arma el servidor común
// (packages/servidor). Regla de configuración (GEN-150; ADR-0008 §3.1; T2, T6, T6b):
// - la conexión es solo de `labden_auth` (`LABDEN_BD_AUTH_URL`) y el servicio rechaza la de `labden_app` y su clave
//   (ADR-0002 condición 2, la regla simétrica de la API);
// - `LABDEN_SECRETO_FRENO` es obligatorio y fuerte (al menos 32 caracteres ASCII, es decir 32 bytes: propuesta del
//   agente aceptada por David el 2026-12-14 para medir);
// - `LABDEN_SALTOS_CONFIABLES` es obligatoria; 0 solo en local;
// - `LABDEN_ENTORNO=local` se rechaza si convive con `NODE_ENV=production`, una base que no está en esta máquina o una
//   variable de plataforma gestionada;
// - el intervalo y el retraso máximo del turno de T6b (2 s y 10 s) solo se cambian en local, para la prueba 59.
import { z } from 'zod';
import {
  cargarConfiguracion,
  ErrorDeConfiguracion,
  motivoNoLocal,
  origen,
  secretoFuerte,
  VARIABLES_DE_LABDEN_APP,
} from '@labden/config';
import { crearAplicacion, type SalidaRegistro } from '@labden/servidor';
import { CUPO_POR_ORIGEN, ESPERA_MAXIMA_EN_COLA_MS, TAMANO_DE_LA_COLA } from './contrasenas/cola-de-calculo.ts';
import { motivoUrlAuth } from './datos/grupo.ts';
import { rutasDeAntifalsificacion } from './sesion/antifalsificacion.rutas.ts';

/** Propuesta del agente aceptada por David el 2026-12-14 como punto de partida (T6b): 30 evaluados por minuto. */
export const INTERVALO_DEL_TURNO_MS = 2000;
/** Retraso máximo por dirección: hasta 10 s (David, 2026-12-13, D-P5-2). */
export const RETRASO_MAXIMO_DEL_TURNO_MS = 10_000;

const entero = (min: number) =>
  z.string().regex(/^\d+$/, 'debe ser un número entero').transform(Number).pipe(z.number().int().min(min));

export const esquemaConfiguracionAuth = z.object({
  /** Único origen de la aplicación en el navegador (ADR-0007). */
  LABDEN_ORIGEN: origen(),
  LABDEN_SECRETO_ANTIFALSIFICACION: secretoFuerte(),
  LABDEN_PUERTO: z.coerce.number().int().min(1).max(65535).default(4100),
  LABDEN_BD_AUTH_URL: z.string().superRefine((url, ctx) => {
    const motivo = motivoUrlAuth(url);
    if (motivo) ctx.addIssue({ code: 'custom', message: motivo });
  }),
  LABDEN_BD_CA: z.string().min(1).optional(),
  LABDEN_SECRETO_FRENO: secretoFuerte(),
  LABDEN_SALTOS_CONFIABLES: entero(0),
  LABDEN_COLA_CALCULOS: entero(1).default(TAMANO_DE_LA_COLA),
  LABDEN_FRENO_INTERVALO_MS: entero(1).optional(),
  LABDEN_FRENO_RETRASO_MAXIMO_MS: entero(1).optional(),
});
type Variables = z.infer<typeof esquemaConfiguracionAuth>;
export type ConfiguracionAuth = Omit<Variables, 'LABDEN_FRENO_INTERVALO_MS' | 'LABDEN_FRENO_RETRASO_MAXIMO_MS'> & {
  local: boolean;
  freno: { intervaloMs: number; retrasoMaximoMs: number };
  cola: { tamano: number; esperaMaximaMs: number; cupoPorOrigen: number };
};

export function cargarConfiguracionAuth(entorno: Record<string, string | undefined>): ConfiguracionAuth {
  const problemas: string[] = [];
  for (const v of VARIABLES_DE_LABDEN_APP) {
    if (entorno[v] !== undefined) problemas.push(`${v}: el servicio de inicio de sesión no acepta la cuenta de la API`);
  }
  if (problemas.length > 0) {
    throw new ErrorDeConfiguracion(`Configuración inválida, la aplicación no arranca. ${problemas.join('; ')}`);
  }
  const v = cargarConfiguracion(esquemaConfiguracionAuth, entorno);
  const pideLocal = entorno['LABDEN_ENTORNO'] === 'local';
  const motivoLocal = motivoNoLocal(entorno, v.LABDEN_BD_AUTH_URL);
  const local = motivoLocal === null;
  if (pideLocal && !local) problemas.push(`LABDEN_ENTORNO=local no vale aquí: ${motivoLocal}`);
  if (!local && !v.LABDEN_BD_CA) problemas.push('LABDEN_BD_CA: fuera de local hace falta la CA del servidor');
  if (!local && v.LABDEN_SALTOS_CONFIABLES === 0) {
    problemas.push('LABDEN_SALTOS_CONFIABLES: 0 solo se permite con LABDEN_ENTORNO=local');
  }
  for (const nombre of ['LABDEN_FRENO_INTERVALO_MS', 'LABDEN_FRENO_RETRASO_MAXIMO_MS'] as const) {
    if (!local && v[nombre] !== undefined) problemas.push(`${nombre}: solo se cambia en local (pruebas)`);
  }
  const freno = {
    intervaloMs: v.LABDEN_FRENO_INTERVALO_MS ?? INTERVALO_DEL_TURNO_MS,
    retrasoMaximoMs: v.LABDEN_FRENO_RETRASO_MAXIMO_MS ?? RETRASO_MAXIMO_DEL_TURNO_MS,
  };
  if (freno.intervaloMs > freno.retrasoMaximoMs) {
    problemas.push('LABDEN_FRENO_INTERVALO_MS: no puede ser mayor que LABDEN_FRENO_RETRASO_MAXIMO_MS');
  }
  if (problemas.length > 0) {
    throw new ErrorDeConfiguracion(`Configuración inválida, la aplicación no arranca. ${problemas.join('; ')}`);
  }
  const { LABDEN_FRENO_INTERVALO_MS: _i, LABDEN_FRENO_RETRASO_MAXIMO_MS: _r, ...resto } = v;
  return {
    ...resto,
    local,
    freno,
    cola: { tamano: v.LABDEN_COLA_CALCULOS, esperaMaximaMs: ESPERA_MAXIMA_EN_COLA_MS, cupoPorOrigen: CUPO_POR_ORIGEN },
  };
}

export interface DependenciasAuth {
  salidaRegistro?: SalidaRegistro;
}

export function crearAplicacionAuth(config: ConfiguracionAuth, dependencias: DependenciasAuth = {}) {
  const { app, ruta } = crearAplicacion({
    modulo: 'AUTH',
    origenPermitido: config.LABDEN_ORIGEN,
    secretoAntifalsificacion: config.LABDEN_SECRETO_ANTIFALSIFICACION,
    ...(dependencias.salidaRegistro ? { salidaRegistro: dependencias.salidaRegistro } : {}),
  });
  rutasDeAntifalsificacion(ruta, config.LABDEN_SECRETO_ANTIFALSIFICACION);
  return app;
}
