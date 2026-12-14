// Reglas puras de la sesión del servicio de inicio de sesión (plan de P5, T5, T8 y T11; ADR-0008 §1 y §2; GEN-006,
// GEN-032, GEN-033 c).
// - Una contraseña equivocada, una cuenta que no existe, inactiva, sin credencial o envuelta responden igual:
//   `401 CREDENCIALES_INVALIDAS` con un mensaje constante.
// - Un intento frenado responde `429 DEMASIADOS_INTENTOS` con `Retry-After`, el mismo exista o no la cuenta; la sexta
//   fila `pendiente` viva responde con ese mismo cuerpo (F9).
// - Tras entrar sin factor: con un laboratorio la sesión queda lista en él; con varios, la persona elige; con ninguno,
//   queda sin laboratorio. Con factor, el siguiente paso es el factor (P6) y no se da ningún dato.
// Los mensajes son constantes y nunca repiten el correo.
import { createHash, randomBytes } from 'node:crypto';
import { ErrorNegocio } from '@labden/servidor';

export const MENSAJE_CREDENCIALES_INVALIDAS = 'El correo o la contraseña no son correctos.';
export const MENSAJE_DEMASIADOS_INTENTOS = 'Hubo demasiados intentos. Espera un momento y vuelve a intentarlo.';
export const MENSAJE_SOLICITUD_INVALIDA = 'La solicitud no es válida.';

/** Lo que espera la sexta fila pendiente: la vida de una pendiente (ADR-0008 §2.1). */
export const SEGUNDOS_TRAS_PENDIENTES = 600;

export const errorCredencialesInvalidas = () =>
  new ErrorNegocio('CREDENCIALES_INVALIDAS', MENSAJE_CREDENCIALES_INVALIDAS, 401);
export const errorDemasiadosIntentos = (segundos: number) =>
  new ErrorNegocio('DEMASIADOS_INTENTOS', MENSAJE_DEMASIADOS_INTENTOS, 429, {
    'Retry-After': String(Math.max(1, Math.ceil(segundos))),
  });
export const errorSolicitudInvalida = () => new ErrorNegocio('SOLICITUD_INVALIDA', MENSAJE_SOLICITUD_INVALIDA, 400);

/**
 * Tope del cuerpo de las rutas de sesión: 16 KiB, holgado sobre los largos máximos de `sesion.validadores.ts` aun con
 * caracteres de 4 bytes (propuesta del agente, ronda 1 de revisión, 2026-12-14). Se aplica antes de leer el cuerpo, para
 * que un cuerpo enorme no llegue a memoria.
 */
export const LIMITE_DEL_CUERPO = 16 * 1024;
export const MENSAJE_CUERPO_DEMASIADO_GRANDE = 'La solicitud es demasiado grande.';
export const errorCuerpoDemasiadoGrande = () =>
  new ErrorNegocio('CUERPO_DEMASIADO_GRANDE', MENSAJE_CUERPO_DEMASIADO_GRANDE, 413);

/**
 * Textos de `validar_sesion` (migración 0003, inmutable) que el servicio traduce; los demás 23514 siguen como 500. Son
 * contrato: una migración que reemplace la función debe conservarlos (las pruebas de la cuenta desactivada y de la sexta
 * fila pendiente lo detectan).
 */
export const MENSAJE_BASE_TOPE_DE_PENDIENTES = 'como máximo 5 sesiones pendientes vivas por cuenta';
export const MENSAJE_BASE_CUENTA_INACTIVA = 'la cuenta no está activa';

export type SiguientePaso = 'factor' | 'listo' | 'elegir_laboratorio' | 'sin_laboratorio';

export function siguienteTrasEntrar(conFactor: boolean, laboratorios: number): SiguientePaso {
  if (conFactor) return 'factor';
  if (laboratorios === 1) return 'listo';
  return laboratorios === 0 ? 'sin_laboratorio' : 'elegir_laboratorio';
}

/** Token de sesión: 256 bits en base64url, 43 caracteres (plan de P5, T8). */
export const nuevoTokenDeSesion = () => randomBytes(32).toString('base64url');

/** El `sha256` de la cadena del token, igual que `sesion_actual()` en la base. */
export const hashDeToken = (token: string) => createHash('sha256').update(token, 'utf8').digest();
