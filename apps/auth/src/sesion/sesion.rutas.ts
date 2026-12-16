// Rutas de sesión del servicio de inicio de sesión (plan de P5, T7, T8 y T10; GEN-006, GEN-041, GEN-043, GEN-044).
// Delgadas: validan el cuerpo, sacan la dirección de origen con la única función que la decide (`obtenerOrigen`) y el
// token solo de la cookie, delegan en el servicio y ponen las cookies. Los errores los responde el manejador central.
// - `POST /auth/entrar` → 200 `{ siguiente, laboratorios?, destino }` con la cookie de sesión y la antifalsificación
//   atada a ella;
// - `GET /auth/sesion/laboratorios` → 200 `{ laboratorios }`;
// - `POST /auth/sesion/laboratorio` y `POST /auth/sesion/renovar` → 200 con la cookie nueva;
// - `POST /auth/salir` y `POST /auth/salir-de-todos` → 204 y borran la cookie.
// Cookie de sesión: `__Host-labden-sesion`, `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, sin `Domain` ni `Max-Age`.
// Todas son públicas en el registro de permisos (no hay permisos antes de tener sesión); los POST pasan por la
// antifalsificación común. La clase `CON_SESION` del registro llega en P5c (T18).
import type { Context } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { NOMBRE_COOKIE_SESION, PUBLICA, type DeclararRuta } from '@labden/servidor';
import { obtenerOrigen } from '../origen/origen.logica.ts';
import { ponerAntifalsificacion } from './antifalsificacion.rutas.ts';
import { destinoTrasEntrar } from './redireccion.logica.ts';
import { errorSolicitudInvalida } from './sesion.logica.ts';
import type { ServicioDeSesion } from './sesion.servicio.ts';
import { esquemaElegirLaboratorio, esquemaEntrar, leerCuerpo } from './sesion.validadores.ts';

const FORMA_DEL_TOKEN = /^[A-Za-z0-9_-]{43}$/;

export interface OpcionesRutasDeSesion {
  servicio: ServicioDeSesion;
  saltos: number;
  secretoAntifalsificacion: string;
}

export function tokenDe(c: Context): string | null {
  const valor = getCookie(c, NOMBRE_COOKIE_SESION);
  return valor !== undefined && FORMA_DEL_TOKEN.test(valor) ? valor : null;
}

/** Dirección del socket con el adaptador de Node (`@hono/node-server` pone la petición entrante en `c.env`). */
function direccionDelSocket(c: Context): string | undefined {
  const entorno = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  return entorno?.incoming?.socket?.remoteAddress;
}

/** La clave de origen de la petición con la única función que la decide; si no es válida, 400. */
export function origenDe(c: Context, saltos: number): string {
  const origen = obtenerOrigen({ saltos, cabecera: c.req.header('x-forwarded-for'), socket: direccionDelSocket(c) });
  if (origen.tipo === 'invalido') throw errorSolicitudInvalida();
  return origen.clave;
}

export function ponerSesion(c: Context, secreto: string, token: string): void {
  setCookie(c, NOMBRE_COOKIE_SESION, token, { secure: true, httpOnly: true, sameSite: 'Lax', path: '/' });
  ponerAntifalsificacion(c, secreto, token);
}

function borrarSesion(c: Context, secreto: string): void {
  setCookie(c, NOMBRE_COOKIE_SESION, '', { secure: true, httpOnly: true, sameSite: 'Lax', path: '/', maxAge: 0 });
  ponerAntifalsificacion(c, secreto, null);
}

export function rutasDeSesion(ruta: DeclararRuta, o: OpcionesRutasDeSesion): void {
  const { servicio, secretoAntifalsificacion: secreto } = o;

  ruta.post('/auth/entrar', PUBLICA, async (c) => {
    const cuerpo = await leerCuerpo(c, esquemaEntrar);
    const r = await servicio.entrar({
      correo: cuerpo.correo,
      contrasena: cuerpo.contrasena,
      origen: origenDe(c, o.saltos),
      senal: c.req.raw.signal,
    });
    ponerSesion(c, secreto, r.token);
    c.header('Cache-Control', 'no-store');
    return c.json({
      siguiente: r.siguiente,
      ...(r.laboratorios ? { laboratorios: r.laboratorios } : {}),
      destino: destinoTrasEntrar(cuerpo.destino),
    });
  });

  ruta.get('/auth/sesion/laboratorios', PUBLICA, async (c) => {
    const laboratorios = await servicio.laboratorios(tokenDe(c));
    c.header('Cache-Control', 'no-store');
    return c.json({ laboratorios });
  });

  ruta.post('/auth/sesion/laboratorio', PUBLICA, async (c) => {
    const { laboratorioId } = await leerCuerpo(c, esquemaElegirLaboratorio);
    ponerSesion(c, secreto, await servicio.elegirLaboratorio(tokenDe(c), laboratorioId));
    c.header('Cache-Control', 'no-store');
    return c.json({ siguiente: 'listo' as const });
  });

  ruta.post('/auth/sesion/renovar', PUBLICA, async (c) => {
    ponerSesion(c, secreto, await servicio.renovar(tokenDe(c)));
    c.header('Cache-Control', 'no-store');
    return c.json({ renovada: true as const });
  });

  ruta.post('/auth/salir', PUBLICA, async (c) => {
    await servicio.salir(tokenDe(c));
    borrarSesion(c, secreto);
    return c.body(null, 204);
  });

  ruta.post('/auth/salir-de-todos', PUBLICA, async (c) => {
    await servicio.salirDeTodos(tokenDe(c));
    borrarSesion(c, secreto);
    return c.body(null, 204);
  });
}
