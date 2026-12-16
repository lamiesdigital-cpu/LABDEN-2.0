// Claves del freno de intentos (GEN-033; ADR-0008 §3; plan de P5, T6; D-P5-8 de David, 2026-12-13).
// Regla: la tabla `intentos` guarda la clave como HMAC-SHA256, con el secreto `LABDEN_SECRETO_FRENO`, del correo
// normalizado (por cuenta, exista o no) o de la clave de la dirección de origen (por origen), para no dejar correos ni
// direcciones legibles en una tabla que lee `labden_respaldo`. Rotar el secreto reinicia los contadores (David,
// 2026-12-13): con la clave nueva ninguna fila vieja coincide.
import { createHmac } from 'node:crypto';
import { normalizarCorreo } from '@labden/contratos';

const hmac = (tipo: string, valor: string, secreto: Buffer) =>
  createHmac('sha256', secreto).update(`${tipo}\u0000${valor}`, 'utf8').digest();

/** Clave del contador por cuenta: sale siempre de `normalizarCorreo` (ADR-0008 §1). */
export function claveDeCuenta(correo: string, secreto: Buffer): Buffer {
  return hmac('cuenta', normalizarCorreo(correo), secreto);
}

/** Clave del contador por origen, a partir de la clave de `obtenerOrigen` (IPv4, o IPv6 por su /64). */
export function claveDeOrigen(origen: string, secreto: Buffer): Buffer {
  return hmac('origen', origen, secreto);
}

/**
 * Clave del contador de cambiar la contraseña, por sesión (plan de P5, prueba 36): la cadena de la sesión, que no cambia
 * al renovar el identificador, así que renovar no reinicia los fallos.
 */
export function claveDeSesion(cadena: string, secreto: Buffer): Buffer {
  return hmac('sesion', cadena, secreto);
}
