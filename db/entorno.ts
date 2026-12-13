// Variables de entorno de la instalación y las migraciones (plan de P3, 5.2; GEN-150, D8).
// Se validan con @labden/config: si falta una o es débil, la corrida no arranca y el mensaje nunca repite su valor.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { cargarConfiguracion, ErrorDeConfiguracion, origen, secretoFuerte } from '@labden/config';
import { z } from 'zod';

/** Las cinco cuentas de base de la ola 1a (ADR-0002). `labden_plataforma` llega con ADM. */
export const CUENTAS_DE_SERVICIO = [
  'labden_dueno',
  'labden_funciones',
  'labden_app',
  'labden_auth',
  'labden_respaldo',
] as const;
export type CuentaDeServicio = (typeof CUENTAS_DE_SERVICIO)[number];

/** Las cuentas con inicio de sesión: `labden_funciones` no entra nunca por la red. */
export type CuentaConClave = Exclude<CuentaDeServicio, 'labden_funciones'>;
export type ClavesDeCuentas = Record<CuentaConClave, string>;

const SERVIDORES_LOCALES = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * URL de la base: fuera de la propia máquina exige `sslmode=verify-full`, porque por ella viajan las claves de las
 * cuentas (AGENTS.md §4, TLS verificado; revisor-seguridad, menor 1). Rechaza `host` y `hostaddr` en la consulta y un
 * `sslmode` repetido: `pg` los lee distinto que esta guarda. Una URL malformada se rechaza sin lanzar: el error de
 * `new URL` lleva la URL completa, con la clave (revisor-seguridad, ronda 2). El mensaje nunca repite la URL.
 */
export function urlSegura(texto: string): boolean {
  let u: URL;
  try {
    u = new URL(texto);
  } catch {
    return false;
  }
  const p = u.searchParams;
  if (p.has('host') || p.has('hostaddr') || p.getAll('sslmode').length > 1) return false;
  return SERVIDORES_LOCALES.has(u.hostname) || p.get('sslmode') === 'verify-full';
}

export const urlDeBase = () =>
  z.url().refine(urlSegura, {
    error:
      'fuera de esta máquina debe llevar sslmode=verify-full, sin host ni hostaddr en la consulta ni sslmode repetido',
  });

const esquemaInstalacion = z
  .object({
    LABDEN_BD_ADMIN_URL: urlDeBase(),
    LABDEN_CLAVE_DUENO: secretoFuerte(),
    LABDEN_CLAVE_APP: secretoFuerte(),
    LABDEN_CLAVE_AUTH: secretoFuerte(),
    LABDEN_CLAVE_RESPALDO: secretoFuerte(),
  })
  .superRefine((e, ctx) => {
    const claves = [e.LABDEN_CLAVE_DUENO, e.LABDEN_CLAVE_APP, e.LABDEN_CLAVE_AUTH, e.LABDEN_CLAVE_RESPALDO];
    const variables = ['LABDEN_CLAVE_DUENO', 'LABDEN_CLAVE_APP', 'LABDEN_CLAVE_AUTH', 'LABDEN_CLAVE_RESPALDO'];
    claves.forEach((clave, i) => {
      if (claves.indexOf(clave) !== i) {
        ctx.addIssue({ code: 'custom', path: [variables[i] ?? ''], message: 'repite la clave de otra cuenta' });
      }
    });
  });

export interface EntornoInstalacion {
  adminUrl: string;
  claves: ClavesDeCuentas;
}

export function cargarEntornoInstalacion(
  entorno: Record<string, string | undefined> = process.env,
): EntornoInstalacion {
  const e = cargarConfiguracion(esquemaInstalacion, entorno);
  return {
    adminUrl: e.LABDEN_BD_ADMIN_URL,
    claves: {
      labden_dueno: e.LABDEN_CLAVE_DUENO,
      labden_app: e.LABDEN_CLAVE_APP,
      labden_auth: e.LABDEN_CLAVE_AUTH,
      labden_respaldo: e.LABDEN_CLAVE_RESPALDO,
    },
  };
}

const esquemaMigrar = z.object({ LABDEN_BD_DUENO_URL: urlDeBase() });

export function cargarEntornoMigrar(entorno: Record<string, string | undefined> = process.env): { duenoUrl: string } {
  return { duenoUrl: cargarConfiguracion(esquemaMigrar, entorno).LABDEN_BD_DUENO_URL };
}

/** Misma base y mismo servidor que `urlBase`, con otra cuenta (y, si se pide, otra base). */
export function urlComo(urlBase: string, usuario: string, clave: string, base?: string): string {
  const u = new URL(urlBase);
  u.username = usuario;
  u.password = clave;
  if (base !== undefined) u.pathname = `/${base}`;
  return u.toString();
}

/** Variables que pone una plataforma gestionada (Cloud Run, App Engine, Functions): si hay alguna, no es local. */
export const VARIABLES_DE_PLATAFORMA = [
  'K_SERVICE',
  'K_REVISION',
  'K_CONFIGURATION',
  'CLOUD_RUN_JOB',
  'CLOUD_RUN_EXECUTION',
  'GAE_ENV',
  'GAE_SERVICE',
  'FUNCTION_TARGET',
] as const;

/**
 * Por qué una corrida no es local, o `null` si lo es. El mismo criterio de ADR-0008 sección 3.1: `LABDEN_ENTORNO=local`
 * explícito (si falta, vale producción), sin `NODE_ENV=production`, sin variables de una plataforma gestionada y con la
 * base en esta máquina. El motivo nunca repite la URL.
 */
export function motivoNoLocal(entorno: Record<string, string | undefined>, urlBase: string): string | null {
  if (entorno['LABDEN_ENTORNO'] !== 'local') return 'falta LABDEN_ENTORNO=local';
  if (entorno['NODE_ENV'] === 'production') return 'NODE_ENV=production';
  const plataforma = VARIABLES_DE_PLATAFORMA.find((v) => entorno[v] !== undefined);
  if (plataforma) return `hay una variable de plataforma gestionada (${plataforma})`;
  // `host` y `hostaddr` en la consulta pisan el servidor de la URL para `pg`: mismo criterio que `urlSegura`
  // (revisor-spec, menor 2).
  if (!URL.canParse(urlBase)) return 'la dirección de la base no es válida';
  const u = new URL(urlBase);
  if (u.searchParams.has('host') || u.searchParams.has('hostaddr') || u.searchParams.getAll('sslmode').length > 1) {
    return 'la dirección de la base trae host, hostaddr o sslmode repetido en la consulta';
  }
  return SERVIDORES_LOCALES.has(u.hostname) ? null : 'la base no está en esta máquina';
}

export interface EntornoPrimerOperador {
  correo: string;
  nombre: string;
  origen: string;
  /** Dónde deja el correo `CorreoEnArchivoLocal`: fuera del repositorio, en una carpeta propia del usuario. */
  archivoCorreo: string;
}

const esquemaPrimerOperador = z.object({
  LABDEN_PRIMER_OPERADOR_CORREO: z.email(),
  LABDEN_PRIMER_OPERADOR_NOMBRE: z.string().trim().min(1),
  LABDEN_ORIGEN: origen(),
  LABDEN_CORREO_ARCHIVO: z.string().min(1).optional(),
});

/**
 * Paso 3 de `instalar` (plan de P3, 5.2 y sección 12): solo corre si llegan los datos del primer operador, y solo en
 * local mientras no haya proveedor de correo (D7, plan de despliegue). Fuera de local no arranca nada: se valida antes de
 * tocar la base. Ningún mensaje repite el correo ni el nombre.
 */
export function cargarEntornoPrimerOperador(
  entorno: Record<string, string | undefined>,
  urlBase: string,
): EntornoPrimerOperador | null {
  if (
    entorno['LABDEN_PRIMER_OPERADOR_CORREO'] === undefined &&
    entorno['LABDEN_PRIMER_OPERADOR_NOMBRE'] === undefined
  ) {
    return null;
  }
  const motivo = motivoNoLocal(entorno, urlBase);
  if (motivo !== null) {
    throw new ErrorDeConfiguracion(
      `El primer operador solo se instala en local mientras no haya proveedor de correo (D7): ${motivo}.`,
    );
  }
  const e = cargarConfiguracion(esquemaPrimerOperador, entorno);
  return {
    correo: e.LABDEN_PRIMER_OPERADOR_CORREO,
    nombre: e.LABDEN_PRIMER_OPERADOR_NOMBRE,
    origen: e.LABDEN_ORIGEN,
    archivoCorreo: e.LABDEN_CORREO_ARCHIVO ?? join(homedir(), '.labden', 'correo-local', 'correos.jsonl'),
  };
}
