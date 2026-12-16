// Rutas de la cuenta (plan de P5, T12b, T12c y T16; ADR-0008 §4; GEN-032, GEN-036, GEN-040). Delgadas: validan el
// cuerpo, sacan el origen y el token de la cookie con las funciones de `sesion.rutas.ts`, delegan y ponen cabeceras.
// - `POST /auth/recuperar` → 202 `{ recibida: true }`, igual exista o no la cuenta;
// - `POST /auth/enlace/canjear` → 200 `{ siguiente: 'entrar' }` (no crea sesión);
// - `POST /auth/contrasena` → 200 `{ cambiada: true }` con la cookie de sesión renovada.
// Todas son públicas en el registro de permisos (P5c trae la clase `CON_SESION`, T18) y pasan por la antifalsificación
// común. `Cache-Control: no-store` y `Referrer-Policy: no-referrer` en todas.
import type { Context } from 'hono';
import { PUBLICA, type DeclararRuta } from '@labden/servidor';
import { origenDe, ponerSesion, tokenDe } from '../sesion/sesion.rutas.ts';
import { leerCuerpo } from '../sesion/sesion.validadores.ts';
import type { ServicioDeCuenta } from './cuenta.servicio.ts';
import { esquemaCambiar, esquemaCanjear, esquemaRecuperar } from './cuenta.validadores.ts';

export interface OpcionesRutasDeCuenta {
  servicio: ServicioDeCuenta;
  saltos: number;
  secretoAntifalsificacion: string;
}

export function sinCache(c: Context): void {
  c.header('Cache-Control', 'no-store');
  c.header('Referrer-Policy', 'no-referrer');
}

export function rutasDeCuenta(ruta: DeclararRuta, o: OpcionesRutasDeCuenta): void {
  ruta.post('/auth/recuperar', PUBLICA, async (c) => {
    const { correo } = await leerCuerpo(c, esquemaRecuperar);
    await o.servicio.recuperar({ correo, origen: origenDe(c, o.saltos), senal: c.req.raw.signal });
    sinCache(c);
    return c.json({ recibida: true as const }, 202);
  });

  ruta.post('/auth/enlace/canjear', PUBLICA, async (c) => {
    const { token, contrasena } = await leerCuerpo(c, esquemaCanjear);
    await o.servicio.canjear({ token, contrasena, origen: origenDe(c, o.saltos), senal: c.req.raw.signal });
    sinCache(c);
    return c.json({ siguiente: 'entrar' as const });
  });

  ruta.post('/auth/contrasena', PUBLICA, async (c) => {
    const { actual, nueva } = await leerCuerpo(c, esquemaCambiar);
    const token = await o.servicio.cambiar({ token: tokenDe(c), actual, nueva, origen: origenDe(c, o.saltos) });
    ponerSesion(c, o.secretoAntifalsificacion, token);
    sinCache(c);
    return c.json({ cambiada: true as const });
  });
}
