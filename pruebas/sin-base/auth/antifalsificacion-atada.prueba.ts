// Prueba 23 del plan de P5, parte sin base (GEN-043; ADR-0007; T10; cierre de P1): el token antifalsificación vence y
// queda atado a la sesión. Un token emitido antes de entrar, vencido o atado a otra sesión no sirve. Que se reemita al
// renovar se prueba con base (pruebas/con-base/auth/).
import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  crearAplicacion,
  emitirTokenAntifalsificacion,
  NOMBRE_CABECERA_AF,
  NOMBRE_COOKIE_AF,
  NOMBRE_COOKIE_SESION,
  tokenAntifalsificacionValido,
  VIGENCIA_ANTIFALSIFICACION_MS,
} from '@labden/servidor';
import { cargarConfiguracionAuth, crearAplicacionAuth } from '../../../apps/auth/src/aplicacion.ts';

const ORIGEN = 'http://localhost:3000';
const SECRETO = randomBytes(32).toString('base64url');
const nada = () => undefined;
const sesion = () => randomBytes(32).toString('base64url');

const { app, ruta } = crearAplicacion({
  modulo: 'PRUEBA',
  origenPermitido: ORIGEN,
  secretoAntifalsificacion: SECRETO,
  salidaRegistro: { info: nada, warn: nada, error: nada },
});
ruta.post('/cambia', 'publica', (c) => c.json({ ok: true }));

function post(af: string, cookieDeSesion?: string) {
  const cookies = [`${NOMBRE_COOKIE_AF}=${af}`];
  if (cookieDeSesion) cookies.push(`${NOMBRE_COOKIE_SESION}=${cookieDeSesion}`);
  return app.request('/cambia', {
    method: 'POST',
    headers: { origin: ORIGEN, cookie: cookies.join('; '), [NOMBRE_CABECERA_AF]: af },
    body: '{}',
  });
}

describe('prueba 23: antifalsificación atada a la sesión (GEN-043)', () => {
  it('GEN-043 un token sin sesión sirve solo mientras no hay sesión', async () => {
    const af = emitirTokenAntifalsificacion(SECRETO);
    expect((await post(af)).status).toBe(200);
    // Emitido antes de entrar: con la cookie de sesión ya puesta no sirve.
    expect((await post(af, sesion())).status).toBe(403);
  });

  it('GEN-043 un token atado a una sesión sirve con esa sesión y no con otra ni sin ella', async () => {
    const s = sesion();
    const af = emitirTokenAntifalsificacion(SECRETO, { tokenDeSesion: s });
    expect((await post(af, s)).status).toBe(200);
    expect((await post(af, sesion())).status).toBe(403);
    expect((await post(af)).status).toBe(403);
  });

  it('GEN-043 un token vencido no sirve', async () => {
    const s = sesion();
    const viejo = emitirTokenAntifalsificacion(SECRETO, {
      tokenDeSesion: s,
      ahora: Date.now() - VIGENCIA_ANTIFALSIFICACION_MS - 1000,
    });
    expect(tokenAntifalsificacionValido(viejo, SECRETO, { tokenDeSesion: s })).toBe(false);
    expect((await post(viejo, s)).status).toBe(403);
  });

  it('GEN-043 alterar el vencimiento rompe la firma', async () => {
    const s = sesion();
    const [aleatorio, vence, firma] = emitirTokenAntifalsificacion(SECRETO, { tokenDeSesion: s }).split('.');
    const alterado = `${aleatorio ?? ''}.${String(Number(vence) + 3600)}.${firma ?? ''}`;
    expect((await post(alterado, s)).status).toBe(403);
  });

  it('GEN-043 la ruta GET /auth/antifalsificacion emite la cookie y el mismo valor en el cuerpo, atado a la sesión', async () => {
    const config = cargarConfiguracionAuth({
      LABDEN_ENTORNO: 'local',
      LABDEN_ORIGEN: ORIGEN,
      LABDEN_SECRETO_ANTIFALSIFICACION: SECRETO,
      LABDEN_SECRETO_FRENO: randomBytes(32).toString('base64url'),
      LABDEN_BD_AUTH_URL: 'postgres://labden_auth:x@127.0.0.1:5432/labden',
      LABDEN_SALTOS_CONFIABLES: '0',
    });
    const auth = crearAplicacionAuth(config);
    const s = sesion();
    const r = await auth.request('/auth/antifalsificacion', { headers: { cookie: `${NOMBRE_COOKIE_SESION}=${s}` } });
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('no-store');
    const { token } = (await r.json()) as { token: string };
    const cookie = r.headers.get('set-cookie') ?? '';
    expect(cookie).toContain(`${NOMBRE_COOKIE_AF}=${token}`);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).not.toMatch(/Domain=/i);
    expect(cookie).not.toMatch(/HttpOnly/i);
    expect(tokenAntifalsificacionValido(token, SECRETO, { tokenDeSesion: s })).toBe(true);
    expect(tokenAntifalsificacionValido(token, SECRETO, {})).toBe(false);
  });
});
