// Identidad del servicio que llama a una ruta interna (plan de P5, sección 6 y T17; ADR-0008 §5 y §6; A2; D-P5-4 de
// David, 2026-12-13). Único módulo que importa `jose` (6.3.1, versión fija; prueba 61).
// Reglas:
// - En producción, la llamada trae `Authorization: Bearer <token de identidad de Google>`. Se acepta solo si: la firma
//   es RS256 (lista cerrada) con una llave de Google (dirección fija en el código, HTTPS, no configurable); el emisor es
//   el de Google; la audiencia es exactamente la de este servicio; trae `exp` e `iat`, no vencido, sin `iat` ni `nbf`
//   en el futuro (tolerancia fija); `email_verified` es `true` y el correo está **exacto** en la lista cerrada de
//   cuentas de servicio. La audiencia sola no basta: cualquier cuenta de Google puede pedir un token con ella.
// - Se rechazan antes de verificar las cabeceras `jwk`, `jku`, `x5u`, `x5c` y `crit` y el `kid` ausente: las llaves
//   salen solo del juego de Google, nunca del token.
// - Llaves en caché como mucho `CACHE_DE_LLAVES_MS`; un `kid` desconocido vuelve a descargar como mucho una vez por
//   `ENFRIAMIENTO_DE_LLAVES_MS`. Servidor de llaves caído, vacío o malformado: no pasa (falla cerrado).
// - En local (`LABDEN_ENTORNO=local`, ADR-0008 §3.1) se acepta además una clave compartida; fuera de local nunca, y el
//   servicio no arranca si la trae (aplicacion.ts; prueba 43).
// - Ningún motivo de rechazo sale en la respuesta: la ruta responde 401 igual en todos los casos.
// Verificado con llaves y tokens generados en la prueba; **no verificado contra Google** hasta el despliegue (carril D).
import { timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, customFetch, decodeProtectedHeader, jwtVerify, type FetchImplementation } from 'jose';

export const LLAVES_DE_GOOGLE = 'https://www.googleapis.com/oauth2/v3/certs';
/** Los dos valores de `iss` que Google documenta para sus tokens de identidad. */
export const EMISORES_DE_GOOGLE = ['https://accounts.google.com', 'accounts.google.com'];
/** Propuesta del agente: Google rota sus llaves con días de traslape; una hora de caché basta. */
export const CACHE_DE_LLAVES_MS = 60 * 60 * 1000;
/** Propuesta del agente (el valor por omisión de jose): un `kid` extraño no descarga más de una vez cada 30 s. */
export const ENFRIAMIENTO_DE_LLAVES_MS = 30_000;
export const TIEMPO_MAXIMO_DE_LLAVES_MS = 5000;
export const TOLERANCIA_DE_RELOJ_S = 30;
/** Los tokens de identidad de Google duran una hora. */
export const EDAD_MAXIMA_DEL_TOKEN = '1h';
const CABECERAS_PROHIBIDAS = ['jwk', 'jku', 'x5u', 'x5c', 'crit'];

export interface OpcionesIdentidad {
  local: boolean;
  /** La URL pública de este servicio, tal como la API pide el token. */
  audiencia: string;
  /** Lista cerrada de correos de cuentas de servicio que pueden llamar. */
  cuentas: readonly string[];
  /** Solo en local: la clave compartida. */
  claveLocal?: string | undefined;
  /** Dónde se anota, sin datos, por qué se rechazó un token que llegó a verificarse. */
  alRechazar?: (codigo: string) => void;
  /** Solo pruebas: cómo se descargan las llaves (la dirección sigue siendo la fija). */
  fetchDeLlaves?: FetchImplementation;
}

/** Recibe el valor de la cabecera `Authorization` y dice si la identidad es buena. Nunca lanza. */
export type VerificadorDeIdentidad = (autorizacion: string | undefined) => Promise<boolean>;

function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function crearVerificadorDeIdentidad(o: OpcionesIdentidad): VerificadorDeIdentidad {
  const llaves = createRemoteJWKSet(new URL(LLAVES_DE_GOOGLE), {
    cacheMaxAge: CACHE_DE_LLAVES_MS,
    cooldownDuration: ENFRIAMIENTO_DE_LLAVES_MS,
    timeoutDuration: TIEMPO_MAXIMO_DE_LLAVES_MS,
    ...(o.fetchDeLlaves ? { [customFetch]: o.fetchDeLlaves } : {}),
  });
  const cuentas = new Set(o.cuentas);

  async function deGoogle(token: string): Promise<boolean> {
    if (!o.audiencia || cuentas.size === 0) return false;
    const cabecera = decodeProtectedHeader(token);
    if (cabecera.alg !== 'RS256' || typeof cabecera.kid !== 'string' || cabecera.kid === '') return false;
    if (CABECERAS_PROHIBIDAS.some((c) => c in cabecera)) return false;
    const { payload } = await jwtVerify(token, llaves, {
      algorithms: ['RS256'],
      issuer: EMISORES_DE_GOOGLE,
      audience: o.audiencia,
      clockTolerance: TOLERANCIA_DE_RELOJ_S,
      maxTokenAge: EDAD_MAXIMA_DEL_TOKEN,
      requiredClaims: ['exp', 'iat', 'email', 'email_verified'],
    });
    // La audiencia en arreglo con otros valores no basta: debe ser solo la de este servicio.
    if (Array.isArray(payload.aud) && (payload.aud.length !== 1 || payload.aud[0] !== o.audiencia)) return false;
    return payload['email_verified'] === true && typeof payload['email'] === 'string' && cuentas.has(payload['email']);
  }

  return async (autorizacion) => {
    const m = /^Bearer ([^\s]+)$/.exec(autorizacion ?? '');
    const token = m?.[1];
    if (!token) return false;
    if (o.local && o.claveLocal && iguales(token, o.claveLocal)) return true;
    try {
      return await deGoogle(token);
    } catch (e) {
      // Recuperación: cualquier fallo de forma, firma, reclamos o llaves es «sin identidad» y la ruta responde 401 sin
      // motivo. Se anota solo el código del error (los de jose son fijos: ERR_JWT_EXPIRED, ERR_JWKS_TIMEOUT…).
      const codigo = (e as { code?: unknown } | null)?.code;
      o.alRechazar?.(typeof codigo === 'string' ? codigo : e instanceof Error ? e.name : 'desconocido');
      return false;
    }
  };
}
