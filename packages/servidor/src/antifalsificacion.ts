// Protección antifalsificación (GEN-043; ADR-0007). Toda operación salvo las lecturas seguras (GET, HEAD, OPTIONS),
// incluidos los métodos no estándar:
// 1. trae el encabezado Origin y es exactamente el origen de la aplicación (un solo origen, ADR-0007);
// 2. trae el mismo token en la cookie y en una cabecera (doble envío), y el token lo firmó este servidor con su
//    secreto (HMAC-SHA256), para que un subdominio o una cookie inyectada no basten («signed double-submit», OWASP).
// Casos límite: sin Origin se rechaza; la comparación es de tiempo constante. Cómo y cuándo se emite la cookie
// (al iniciar sesión) lo fija P5.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { ErrorNegocio } from './errores.ts';

export const NOMBRE_COOKIE_AF = '__Host-labden-af';
export const NOMBRE_CABECERA_AF = 'x-labden-af';
export const MENSAJE_ANTIFALSIFICACION =
  'La solicitud no viene de la aplicación. Recarga la página e intenta de nuevo.';

const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS']);

function firmar(valor: string, secreto: string): string {
  return createHmac('sha256', secreto).update(valor).digest('base64url');
}

function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function emitirTokenAntifalsificacion(secreto: string): string {
  const aleatorio = randomBytes(32).toString('base64url');
  return `${aleatorio}.${firmar(aleatorio, secreto)}`;
}

export function tokenAntifalsificacionValido(token: string, secreto: string): boolean {
  const [aleatorio, firma, ...resto] = token.split('.');
  if (!aleatorio || !firma || resto.length > 0) return false;
  return iguales(firma, firmar(aleatorio, secreto));
}

const rechazo = () => new ErrorNegocio('ANTIFALSIFICACION', MENSAJE_ANTIFALSIFICACION, 403);

export function antifalsificacion(origenPermitido: string, secreto: string): MiddlewareHandler {
  return async (c, siguiente) => {
    if (!METODOS_SEGUROS.has(c.req.method.toUpperCase())) {
      const origen = c.req.header('origin');
      if (origen === undefined || !iguales(origen, origenPermitido)) throw rechazo();
      const enCookie = getCookie(c, NOMBRE_COOKIE_AF);
      const enCabecera = c.req.header(NOMBRE_CABECERA_AF);
      if (!enCookie || !enCabecera || !iguales(enCookie, enCabecera)) throw rechazo();
      if (!tokenAntifalsificacionValido(enCabecera, secreto)) throw rechazo();
    }
    await siguiente();
  };
}
