// Protección antifalsificación (GEN-043; ADR-0007). Toda operación salvo las lecturas seguras (GET, HEAD, OPTIONS),
// incluidos los métodos no estándar:
// 1. trae el encabezado Origin y es exactamente el origen de la aplicación (un solo origen, ADR-0007);
// 2. trae el mismo token en la cookie y en una cabecera (doble envío), y el token lo firmó este servidor con su
//    secreto (HMAC-SHA256), para que un subdominio o una cookie inyectada no basten («signed double-submit», OWASP).
// 3. (plan de P5, T10; cierre de P1) el token vence y queda atado a la sesión: la firma incluye el vencimiento y el
//    `sha256` del token de la cookie de sesión que trae la petición (o una marca fija si no trae ninguna). Un token
//    emitido antes de entrar, para otra sesión o vencido no sirve; el servicio de inicio de sesión lo vuelve a emitir al
//    entrar y en cada renovación del identificador.
// Casos límite: sin Origin se rechaza; la comparación es de tiempo constante; un vencimiento alterado rompe la firma.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { ErrorNegocio } from './errores.ts';

export const NOMBRE_COOKIE_AF = '__Host-labden-af';
/** Cookie del token de sesión (ADR-0008 §1). Vive aquí porque la antifalsificación se ata a ella (T10). */
export const NOMBRE_COOKIE_SESION = '__Host-labden-sesion';
/** Vigencia del token antifalsificación: 12 horas, el vencimiento absoluto de una sesión (propuesta del agente, P5). */
export const VIGENCIA_ANTIFALSIFICACION_MS = 12 * 60 * 60 * 1000;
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

export interface AtaduraAntifalsificacion {
  /** Token de la cookie de sesión al que se ata; sin él, el token solo sirve mientras no haya sesión. */
  tokenDeSesion?: string | null | undefined;
  /** Milisegundos desde 1970; por omisión, ahora. Solo las pruebas lo cambian. */
  ahora?: number;
}

function atadura(tokenDeSesion: string | null | undefined): string {
  return tokenDeSesion ? createHash('sha256').update(tokenDeSesion, 'utf8').digest('base64url') : '-';
}

export function emitirTokenAntifalsificacion(secreto: string, opciones: AtaduraAntifalsificacion = {}): string {
  const aleatorio = randomBytes(32).toString('base64url');
  const vence = String(Math.floor(((opciones.ahora ?? Date.now()) + VIGENCIA_ANTIFALSIFICACION_MS) / 1000));
  return `${aleatorio}.${vence}.${firmar(`${aleatorio}.${vence}.${atadura(opciones.tokenDeSesion)}`, secreto)}`;
}

export function tokenAntifalsificacionValido(
  token: string,
  secreto: string,
  opciones: AtaduraAntifalsificacion = {},
): boolean {
  const [aleatorio, vence, firma, ...resto] = token.split('.');
  if (!aleatorio || !vence || !firma || resto.length > 0 || !/^\d{1,12}$/.test(vence)) return false;
  const bien = iguales(firma, firmar(`${aleatorio}.${vence}.${atadura(opciones.tokenDeSesion)}`, secreto));
  return bien && Number(vence) * 1000 > (opciones.ahora ?? Date.now());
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
      const tokenDeSesion = getCookie(c, NOMBRE_COOKIE_SESION);
      if (!tokenAntifalsificacionValido(enCabecera, secreto, { tokenDeSesion })) throw rechazo();
    }
    await siguiente();
  };
}
