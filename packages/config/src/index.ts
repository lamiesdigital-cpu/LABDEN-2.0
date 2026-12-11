// Variables de entorno validadas al arrancar (GEN-150; decisión D8 de David, 2026-12-10).
// Regla: si falta un secreto o es débil, la aplicación no arranca. El mensaje de error dice qué variable falla y por
// qué, pero nunca su valor. En local los secretos entran por variables de entorno; en staging y producción salen de
// Secret Manager entregados como variables, nunca escritos en archivos.
import { z } from 'zod';

export class ErrorDeConfiguracion extends Error {
  override readonly name = 'ErrorDeConfiguracion';
}

/** Longitud mínima de un secreto y mínimo de caracteres distintos (para rechazar «aaaa…» o «1234…»). */
export const LONGITUD_MINIMA_SECRETO = 32;
export const CARACTERES_DISTINTOS_MINIMOS = 10;

export const MENSAJE_SECRETO_DEBIL = `debe tener al menos ${LONGITUD_MINIMA_SECRETO} caracteres y ${CARACTERES_DISTINTOS_MINIMOS} distintos`;

export function secretoFuerte() {
  return z
    .string()
    .refine(
      (v) => v.length >= LONGITUD_MINIMA_SECRETO && new Set(v).size >= CARACTERES_DISTINTOS_MINIMOS,
      MENSAJE_SECRETO_DEBIL,
    );
}

export function cargarConfiguracion<E extends z.ZodType>(esquema: E, entorno: Record<string, string | undefined>) {
  const resultado = esquema.safeParse(entorno, { reportInput: false });
  if (!resultado.success) {
    const problemas = resultado.error.issues.map((i) => {
      const variable = i.path.join('.') || '(entorno)';
      return i.code === 'invalid_type' ? `${variable}: falta` : `${variable}: ${i.message}`;
    });
    throw new ErrorDeConfiguracion(`Configuración inválida, la aplicación no arranca. ${problemas.join('; ')}`);
  }
  return resultado.data;
}
