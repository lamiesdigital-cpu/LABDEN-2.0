// Variables de entorno de la instalación y las migraciones (plan de P3, 5.2; GEN-150, D8).
// Se validan con @labden/config: si falta una o es débil, la corrida no arranca y el mensaje nunca repite su valor.
import { cargarConfiguracion, secretoFuerte } from '@labden/config';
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
