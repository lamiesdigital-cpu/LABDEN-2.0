// Esquemas Zod compartidos entre la API, el servicio de inicio de sesión y las pantallas.
import { z } from 'zod';

/** Forma única de toda respuesta de error (docs/reglas/estilo.md, regla 11). */
export const esquemaRespuestaError = z.object({
  error: z.object({ codigo: z.string().min(1), mensaje: z.string().min(1) }),
});
export type RespuestaError = z.infer<typeof esquemaRespuestaError>;

export const esquemaSalud = z.object({ estado: z.literal('ok') });
export type RespuestaSalud = z.infer<typeof esquemaSalud>;
export { normalizarCorreo } from './correo.ts';
