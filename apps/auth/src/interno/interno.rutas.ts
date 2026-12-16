// Rutas internas de `apps/auth` (plan de P5, sección 6, T17 y T18; ADR-0008 §5 y §6). Viven bajo `/interno/`, fuera
// de `/auth/`, así que el reenvío del navegador no las alcanza (prueba 50), y el balanceador nunca las enruta. Son
// `INTERNA` en el registro de rutas: sin la identidad del servicio que llama responden 401 antes de nada, y no pasan
// por la antifalsificación.
// - `POST /interno/reutilizacion` (GEN-042): recibe el token tal cual lo reenvía la API y responde siempre 204, sin
//   cuerpo, haya o no algo que cerrar: no le dice nada a quien llama.
import { z } from 'zod';
import { INTERNA, type DeclararRuta } from '@labden/servidor';
import { LARGO_MAXIMO_DEL_TOKEN } from '../cuenta/cuenta.validadores.ts';
import { leerCuerpo } from '../sesion/sesion.validadores.ts';
import type { ServicioDeReutilizacion } from './reutilizacion.servicio.ts';

export const esquemaReutilizacion = z.object({ token: z.string().min(1).max(LARGO_MAXIMO_DEL_TOKEN) });

export function rutasInternas(ruta: DeclararRuta, o: { servicio: ServicioDeReutilizacion }): void {
  ruta.post('/interno/reutilizacion', INTERNA, async (c) => {
    const { token } = await leerCuerpo(c, esquemaReutilizacion);
    await o.servicio.avisar(token);
    return c.body(null, 204);
  });
}
