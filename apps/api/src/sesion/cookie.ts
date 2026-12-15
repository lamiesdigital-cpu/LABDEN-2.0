// El token de la sesión sale solo de la cookie `__Host-labden-sesion` (plan de P4, T3; ADR-0008, tabla de primitivas):
// nunca de una cabecera, del cuerpo ni de la URL. Antes de ir a la base se comprueba su forma (base64url de 43
// caracteres, 256 bits); un token con otra forma se trata como «sin sesión» sin consultar nada.
import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { NOMBRE_COOKIE_SESION } from '@labden/servidor';

export { NOMBRE_COOKIE_SESION };
const FORMA_DEL_TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** El token de la cookie si tiene la forma correcta; `null` en cualquier otro caso. */
export function leerToken(c: Context): string | null {
  const valor = getCookie(c, NOMBRE_COOKIE_SESION);
  return valor !== undefined && FORMA_DEL_TOKEN.test(valor) ? valor : null;
}
