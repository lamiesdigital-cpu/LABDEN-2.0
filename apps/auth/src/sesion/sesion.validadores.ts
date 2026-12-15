// Cuerpos de las rutas de sesión (plan de P5, T8; GEN-006, GEN-044). Lo que no cumple responde 400 sin decir por qué.
// Los largos máximos son propuesta del agente: el correo, el de RFC 5321; la contraseña, holgado sobre los 256 puntos de
// código de la regla (GEN-034), para no pasar textos enormes a Argon2id; el destino, el de `destinoTrasEntrar`.
import type { Context } from 'hono';
import { z } from 'zod';
import { errorSolicitudInvalida } from './sesion.logica.ts';

export const esquemaEntrar = z.object({
  correo: z.string().min(1).max(320),
  contrasena: z.string().min(1).max(1024),
  destino: z.string().max(2048).optional(),
});

export const esquemaElegirLaboratorio = z.object({ laboratorioId: z.uuid() });

/** Lee el cuerpo JSON y lo valida; si no es JSON o no cumple, lanza 400. */
export async function leerCuerpo<T>(c: Context, esquema: z.ZodType<T>): Promise<T> {
  let crudo: unknown;
  try {
    crudo = await c.req.json();
  } catch {
    // Recuperación: un cuerpo que no es JSON es una solicitud inválida, nada más.
    throw errorSolicitudInvalida();
  }
  const r = esquema.safeParse(crudo, { reportInput: false });
  if (!r.success) throw errorSolicitudInvalida();
  return r.data;
}
