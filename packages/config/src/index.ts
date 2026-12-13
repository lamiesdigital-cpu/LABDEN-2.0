// Variables de entorno validadas al arrancar (GEN-150; decisión D8 de David, 2026-12-10).
// Regla: si falta un secreto o es débil, la aplicación no arranca. El mensaje de error dice qué variable falla y por
// qué, pero nunca su valor. En local los secretos entran por variables de entorno; en staging y producción salen de
// Secret Manager entregados como variables, nunca escritos en archivos.
import { z } from 'zod';

export * from './base-de-datos.ts';

export class ErrorDeConfiguracion extends Error {
  override readonly name = 'ErrorDeConfiguracion';
}

/**
 * Piso contra secretos escritos a mano (criterio técnico de P1, no regla de la SPEC): al menos 32 caracteres, 12
 * distintos y ningún tramo de 6 o más caracteres seguidos del alfabeto (abcdef, 654321) o de una fila del teclado
 * (qwerty). No mide la aleatoriedad: el secreto real se genera con `openssl rand -base64 48` o Secret Manager (D8).
 */
export const LONGITUD_MINIMA_SECRETO = 32;
export const CARACTERES_DISTINTOS_MINIMOS = 12;
const TRAMO_MAXIMO = 6;
const FILAS_TECLADO = ['1234567890', 'qwertyuiop', 'asdfghjklñ', 'zxcvbnm'];

export const MENSAJE_SECRETO_DEBIL = `debe tener al menos ${LONGITUD_MINIMA_SECRETO} caracteres, ${CARACTERES_DISTINTOS_MINIMOS} distintos y ninguna secuencia de ${TRAMO_MAXIMO} (abcdef, qwerty); genéralo al azar`;

function tieneSecuencia(v: string): boolean {
  const minusculas = v.toLowerCase();
  for (let i = 0; i + TRAMO_MAXIMO <= minusculas.length; i++) {
    const tramo = minusculas.slice(i, i + TRAMO_MAXIMO);
    let sube = true;
    let baja = true;
    let alReves = '';
    for (let j = 0; j < tramo.length; j++) {
      alReves = tramo.charAt(j) + alReves;
      if (j === 0) continue;
      const paso = tramo.charCodeAt(j) - tramo.charCodeAt(j - 1);
      sube &&= paso === 1;
      baja &&= paso === -1;
    }
    if (sube || baja) return true;
    if (FILAS_TECLADO.some((fila) => fila.includes(tramo) || fila.includes(alReves))) return true;
  }
  return false;
}

export function secretoFuerte() {
  return z
    .string()
    .refine(
      (v) =>
        v.length >= LONGITUD_MINIMA_SECRETO && new Set(v).size >= CARACTERES_DISTINTOS_MINIMOS && !tieneSecuencia(v),
      MENSAJE_SECRETO_DEBIL,
    );
}

export const MENSAJE_ORIGEN = 'debe ser solo el origen (esquema, dominio y puerto), sin barra final ni ruta';

/** Un origen web exacto, como lo manda el navegador en el encabezado Origin (ADR-0007). */
export function origen() {
  return z.url().refine((v) => URL.canParse(v) && new URL(v).origin === v, MENSAJE_ORIGEN);
}

export function cargarConfiguracion<E extends z.ZodType>(esquema: E, entorno: Record<string, string | undefined>) {
  const resultado = esquema.safeParse(entorno, { reportInput: false });
  if (!resultado.success) {
    const problemas = resultado.error.issues.map((i) => {
      const variable = i.path.join('.') || '(entorno)';
      const vacia = i.path.length === 1 && entorno[String(i.path[0])] === undefined;
      return vacia ? `${variable}: falta` : `${variable}: ${i.message}`;
    });
    throw new ErrorDeConfiguracion(`Configuración inválida, la aplicación no arranca. ${problemas.join('; ')}`);
  }
  return resultado.data;
}
