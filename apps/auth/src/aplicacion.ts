// Aplicación auth de LABDEN 2.0 (plan de P5). Lee su configuración del entorno y arma el servidor común
// (packages/servidor). Regla de configuración (GEN-150; ADR-0008 §3.1; T2, T6, T6b):
// - la conexión es solo de `labden_auth` (`LABDEN_BD_AUTH_URL`) y el servicio rechaza la de `labden_app` y su clave
//   (ADR-0002 condición 2, la regla simétrica de la API);
// - `LABDEN_SECRETO_FRENO` es obligatorio y fuerte (al menos 32 caracteres ASCII, es decir 32 bytes: propuesta del
//   agente aceptada por David el 2026-12-14 para medir);
// - `LABDEN_SALTOS_CONFIABLES` es obligatoria; 0 solo en local;
// - `LABDEN_ENTORNO=local` se rechaza si convive con `NODE_ENV=production`, una base que no está en esta máquina o una
//   variable de plataforma gestionada;
// - el intervalo y el retraso máximo del turno de T6b (2 s y 10 s) solo se cambian en local, para la prueba 59;
// - correo (P5b, NOT-017): en local va a un archivo propio (`LABDEN_CORREO_ARCHIVO`, por omisión
//   `~/.labden/correo-local/correos.jsonl`, el mismo de la instalación); fuera de local, mientras no haya proveedor
//   (D7, plan de despliegue), no sale ningún correo y cada intento se registra como fallido, sin datos.
// - identidad de la ruta interna (P5c; ADR-0008 §3.1, §5 y §6): `LABDEN_INTERNO_CLAVE` (clave compartida) solo en
//   local, y fuera de local el servicio no arranca con ella; fuera de local son obligatorias la audiencia
//   (`LABDEN_INTERNO_AUDIENCIA`, la URL de este servicio) y la lista cerrada de cuentas de servicio
//   (`LABDEN_INTERNO_CUENTAS`, correos separados por comas) que pueden llamar.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import {
  cargarConfiguracion,
  ErrorDeConfiguracion,
  motivoNoLocal,
  origen,
  secretoFuerte,
  VARIABLES_DE_LABDEN_APP,
} from '@labden/config';
import { CorreoEnArchivoLocal, type PuertoCorreo } from '@labden/correo';
import { crearBandejaDeCorreos, type BandejaDeCorreos } from './correo/correo.servicio.ts';
import { crearAplicacion, type SalidaRegistro } from '@labden/servidor';
import {
  crearColaDeCalculo,
  CUPO_POR_ORIGEN,
  ESPERA_MAXIMA_EN_COLA_MS,
  TAMANO_DE_LA_COLA,
  type OpcionesCola,
} from './contrasenas/cola-de-calculo.ts';
import { hashearContrasena, verificarContrasena } from './contrasenas/contrasenas.logica.ts';
import { crearRevisionDeFiltradas, type RevisionDeFiltradas } from './contrasenas/filtradas.ts';
import { rutasDeCuenta } from './cuenta/cuenta.rutas.ts';
import { crearServicioDeCuenta } from './cuenta/cuenta.servicio.ts';
import { crearFrenoDeOrigen } from './freno/freno.servicio.ts';
import { crearVerificadorDeIdentidad } from './interno/identidad.ts';
import { rutasInternas } from './interno/interno.rutas.ts';
import { crearServicioDeReutilizacion } from './interno/reutilizacion.servicio.ts';
import { rutasDeInvitacion } from './invitacion/invitacion.rutas.ts';
import { crearServicioDeInvitacion } from './invitacion/invitacion.servicio.ts';
import { rutasDePaginas } from './paginas/paginas.rutas.ts';
import { crearApoyoDeSesion } from './sesion/presentada.ts';
import { motivoUrlAuth } from './datos/grupo.ts';
import type { GrupoDeConexiones } from './datos/transaccion.ts';
import { crearEspera, CUPO_DE_ESPERA_POR_DIRECCION, TOPE_DE_ESPERA_GLOBAL } from './freno/espera.ts';
import { rutasDeAntifalsificacion } from './sesion/antifalsificacion.rutas.ts';
import { errorCuerpoDemasiadoGrande, LIMITE_DEL_CUERPO } from './sesion/sesion.logica.ts';
import { rutasDeSesion } from './sesion/sesion.rutas.ts';
import { crearServicioDeSesion, type FueraDeLaRespuesta, type PuertoContrasenas } from './sesion/sesion.servicio.ts';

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
  LABDEN_CORREO_ARCHIVO: z.string().min(1).optional(),
  LABDEN_INTERNO_CLAVE: secretoFuerte().optional(),
  LABDEN_INTERNO_AUDIENCIA: z.url({ protocol: /^https$/ }).optional(),
  LABDEN_INTERNO_CUENTAS: z
    .string()
    .transform((x) => x.split(',').map((c) => c.trim()))
    .pipe(z.array(z.email()).min(1))
    .optional(),
});
type Variables = z.infer<typeof esquemaConfiguracionAuth>;
export type ConfiguracionAuth = Omit<
  Variables,
  | 'LABDEN_FRENO_INTERVALO_MS'
  | 'LABDEN_FRENO_RETRASO_MAXIMO_MS'
  | 'LABDEN_INTERNO_CLAVE'
  | 'LABDEN_INTERNO_AUDIENCIA'
  | 'LABDEN_INTERNO_CUENTAS'
> & {
  local: boolean;
  /** Identidad de quien llama a la ruta interna (identidad.ts). */
  interno: { claveLocal?: string; audiencia: string; cuentas: string[] };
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
  if (!local && v.LABDEN_INTERNO_CLAVE !== undefined) {
    problemas.push('LABDEN_INTERNO_CLAVE: la clave compartida solo se acepta con LABDEN_ENTORNO=local');
  }
  if (!local && v.LABDEN_INTERNO_AUDIENCIA === undefined) {
    problemas.push('LABDEN_INTERNO_AUDIENCIA: fuera de local hace falta la audiencia de la ruta interna');
  }
  if (!local && v.LABDEN_INTERNO_CUENTAS === undefined) {
    problemas.push('LABDEN_INTERNO_CUENTAS: fuera de local hace falta la lista de cuentas de servicio');
  }
  if (freno.intervaloMs > freno.retrasoMaximoMs) {
    problemas.push('LABDEN_FRENO_INTERVALO_MS: no puede ser mayor que LABDEN_FRENO_RETRASO_MAXIMO_MS');
  }
  if (problemas.length > 0) {
    throw new ErrorDeConfiguracion(`Configuración inválida, la aplicación no arranca. ${problemas.join('; ')}`);
  }
  const {
    LABDEN_FRENO_INTERVALO_MS: _i,
    LABDEN_FRENO_RETRASO_MAXIMO_MS: _r,
    LABDEN_INTERNO_CLAVE: claveLocal,
    LABDEN_INTERNO_AUDIENCIA: audiencia,
    LABDEN_INTERNO_CUENTAS: cuentas,
    ...resto
  } = v;
  return {
    ...resto,
    local,
    interno: {
      ...(local && claveLocal ? { claveLocal } : {}),
      audiencia: audiencia ?? '',
      cuentas: cuentas ?? [],
    },
    freno,
    cola: { tamano: v.LABDEN_COLA_CALCULOS, esperaMaximaMs: ESPERA_MAXIMA_EN_COLA_MS, cupoPorOrigen: CUPO_POR_ORIGEN },
  };
}

export interface DependenciasAuth {
  salidaRegistro?: SalidaRegistro;
  /**
   * Grupo de conexiones de `labden_auth` (arranque.ts). Sin él solo se montan la salud y la antifalsificación: las
   * pruebas sin base de la configuración no necesitan más.
   */
  grupo?: GrupoDeConexiones;
  /** Argon2id; por omisión el real. Las pruebas lo envuelven para contar cálculos (prueba 11). */
  contrasenas?: PuertoContrasenas;
  /** Dónde corre el trabajo de después de responder; por omisión, sin esperarlo. */
  fueraDeLaRespuesta?: FueraDeLaRespuesta;
  /** La cola de cálculo con otro tiempo límite o cupo (solo pruebas); el tamaño sale de la configuración. */
  cola?: OpcionesCola;
  /** Topes de espera de T6b (por omisión 5 por dirección y 200 en toda la instancia). */
  espera?: { porDireccion?: number; global?: number };
  /** Puerto de correo; por omisión, el archivo local en local y ninguno fuera (NOT-017). */
  correo?: PuertoCorreo;
  /**
   * La bandeja de correos de cuenta (P5c, 24.1). El arranque la crea para correr también su vaciado periódico; si
   * falta, se crea con el puerto de correo.
   */
  bandeja?: BandejaDeCorreos;
  /** Revisión de filtradas; por omisión la real (T13). Las pruebas la cambian para no salir a la red. */
  filtradas?: RevisionDeFiltradas;
}

/**
 * Fuera de local, mientras no haya proveedor (D7), ningún correo sale: el puerto se declara no disponible y el pedido
 * no escribe nada (plan de P5, 24.1, punto 7); si aun así se le pide, falla.
 */
export const correoSinProveedor: PuertoCorreo = {
  disponible: false,
  enviar: () => Promise.reject(new Error('no hay proveedor de correo fuera de local (D7)')),
};

/** NOT-017 y D7: el puerto de correo cuando no se pasa otro. */
export function correoPorOmision(config: Pick<ConfiguracionAuth, 'local' | 'LABDEN_CORREO_ARCHIVO'>): PuertoCorreo {
  if (!config.local) return correoSinProveedor;
  return new CorreoEnArchivoLocal(
    config.LABDEN_CORREO_ARCHIVO ?? join(homedir(), '.labden', 'correo-local', 'correos.jsonl'),
  );
}

const contrasenasReales: PuertoContrasenas = {
  hashear: hashearContrasena,
  verificar: (texto, guardado) => verificarContrasena(texto, guardado),
};

export function crearAplicacionAuth(config: ConfiguracionAuth, dependencias: DependenciasAuth = {}) {
  let alRechazar: (codigo: string) => void = () => undefined;
  const identidad = crearVerificadorDeIdentidad({
    local: config.local,
    ...config.interno,
    alRechazar: (codigo) => {
      alRechazar(codigo);
    },
  });
  const { app, ruta, intermedio, registro } = crearAplicacion({
    modulo: 'AUTH',
    origenPermitido: config.LABDEN_ORIGEN,
    secretoAntifalsificacion: config.LABDEN_SECRETO_ANTIFALSIFICACION,
    identidadInterna: (c) => identidad(c.req.header('authorization')),
    ...(dependencias.salidaRegistro ? { salidaRegistro: dependencias.salidaRegistro } : {}),
  });
  alRechazar = (codigo) => {
    registro.warn('identidad interna rechazada', { codigo });
  };
  // Ningún cuerpo de más de 16 KiB llega a memoria (ronda 1 de revisión): 413 por el manejador central.
  app.use(
    intermedio(
      bodyLimit({
        maxSize: LIMITE_DEL_CUERPO,
        onError: () => {
          throw errorCuerpoDemasiadoGrande();
        },
      }),
    ),
  );
  rutasDeAntifalsificacion(ruta, config.LABDEN_SECRETO_ANTIFALSIFICACION);
  rutasDePaginas(ruta);
  if (dependencias.grupo) {
    const grupo = dependencias.grupo;
    const fueraDeLaRespuesta: FueraDeLaRespuesta =
      dependencias.fueraDeLaRespuesta ??
      ((trabajo) => {
        void trabajo();
      });
    const llaveFreno = Buffer.from(config.LABDEN_SECRETO_FRENO, 'utf8');
    const cola = crearColaDeCalculo(dependencias.cola ?? config.cola);
    const espera = crearEspera({
      porDireccion: dependencias.espera?.porDireccion ?? CUPO_DE_ESPERA_POR_DIRECCION,
      global: dependencias.espera?.global ?? TOPE_DE_ESPERA_GLOBAL,
    });
    const contrasenas = dependencias.contrasenas ?? contrasenasReales;
    const filtradas = dependencias.filtradas ?? crearRevisionDeFiltradas();
    const apoyo = crearApoyoDeSesion({ grupo, registro, fueraDeLaRespuesta });
    const freno = crearFrenoDeOrigen({ grupo, llaveFreno, turno: config.freno, espera });
    const comunes = {
      saltos: config.LABDEN_SALTOS_CONFIABLES,
      secretoAntifalsificacion: config.LABDEN_SECRETO_ANTIFALSIFICACION,
    };
    const servicio = crearServicioDeSesion({
      grupo,
      llaveFreno,
      turno: config.freno,
      cola,
      espera,
      contrasenas,
      fueraDeLaRespuesta,
      registro,
    });
    rutasDeSesion(ruta, { servicio, ...comunes });
    const cuenta = crearServicioDeCuenta({
      grupo,
      llaveFreno,
      freno,
      cola,
      contrasenas,
      filtradas,
      bandeja:
        dependencias.bandeja ??
        crearBandejaDeCorreos({
          grupo,
          correo: dependencias.correo ?? correoPorOmision(config),
          origenPublico: config.LABDEN_ORIGEN,
          registro,
        }),
      apoyo,
    });
    rutasDeCuenta(ruta, { servicio: cuenta, ...comunes });
    const invitacion = crearServicioDeInvitacion({ grupo, freno, cola, contrasenas, filtradas, apoyo });
    rutasDeInvitacion(ruta, { servicio: invitacion, ...comunes });
    rutasInternas(ruta, { servicio: crearServicioDeReutilizacion({ grupo }) });
  }
  return app;
}
