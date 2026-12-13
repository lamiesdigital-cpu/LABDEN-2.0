// Variables de entorno de la instalación y las migraciones (plan de P3, 5.2; GEN-150, D8).
// Se validan con @labden/config: si falta una o es débil, la corrida no arranca y el mensaje nunca repite su valor.
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  cargarConfiguracion,
  ErrorDeConfiguracion,
  motivoNoLocal,
  origen,
  secretoFuerte,
  urlSegura,
} from '@labden/config';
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

// La guarda de la URL y el criterio de «local» viven en @labden/config desde P4: la API los comparte (plan de P4, T8).
export { motivoNoLocal, urlSegura, VARIABLES_DE_PLATAFORMA } from '@labden/config';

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
