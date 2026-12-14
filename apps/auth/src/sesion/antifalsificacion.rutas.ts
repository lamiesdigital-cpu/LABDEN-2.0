// GET /auth/antifalsificacion (GEN-043; ADR-0007; plan de P5, T10): emite el token antifalsificación en la cookie
// `__Host-labden-af` (legible por la página: sin HttpOnly) y el mismo valor en el cuerpo, atado a la cookie de sesión
// que trae la petición (o a ninguna). Ruta pública y de lectura: no cambia nada en el servidor.
import type { Context } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import {
  emitirTokenAntifalsificacion,
  NOMBRE_COOKIE_AF,
  NOMBRE_COOKIE_SESION,
  PUBLICA,
  type DeclararRuta,
} from '@labden/servidor';

/** Pone la cookie antifalsificación atada a `tokenDeSesion` y devuelve el token (también al entrar y al renovar). */
export function ponerAntifalsificacion(c: Context, secreto: string, tokenDeSesion: string | null | undefined): string {
  const token = emitirTokenAntifalsificacion(secreto, { tokenDeSesion });
  setCookie(c, NOMBRE_COOKIE_AF, token, { secure: true, path: '/', sameSite: 'Strict' });
  return token;
}

export function rutasDeAntifalsificacion(ruta: DeclararRuta, secreto: string): void {
  ruta.get('/auth/antifalsificacion', PUBLICA, (c) => {
    const token = ponerAntifalsificacion(c, secreto, getCookie(c, NOMBRE_COOKIE_SESION));
    c.header('Cache-Control', 'no-store');
    return c.json({ token });
  });
}
