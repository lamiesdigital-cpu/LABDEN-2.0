// Prueba 58 (plan de P5, T18; auditor-de-plan P3; GEN-043): el registro de rutas conoce `PUBLICA`, `CON_SESION` e
// `INTERNA`. Una ruta `INTERNA` exige la identidad del servicio que llama **antes** de cualquier otra cosa (sin ella,
// 401, no el 403 de la antifalsificación) y, con ella, pasa sin `Origin` ni token antifalsificación. Las rutas
// públicas y con sesión siguen exigiendo la antifalsificación. Sin verificador de identidad, ninguna ruta interna pasa.
import { randomBytes } from 'node:crypto';
import type { Context } from 'hono';
import { describe, expect, it } from 'vitest';
import { CON_SESION, crearAplicacion, INTERNA, PUBLICA } from './index.ts';

const ORIGEN = 'http://localhost:3000';
const SECRETO = randomBytes(32).toString('base64url');
const silencio = { info: () => undefined, warn: () => undefined, error: () => undefined };

function armar(identidadInterna?: (c: Context) => Promise<boolean>) {
  const { app, ruta } = crearAplicacion({
    modulo: 'PRUEBA',
    origenPermitido: ORIGEN,
    secretoAntifalsificacion: SECRETO,
    salidaRegistro: silencio,
    ...(identidadInterna ? { identidadInterna } : {}),
  });
  ruta.post('/interno/algo', INTERNA, (c) => c.body(null, 204));
  ruta.post('/auth/publica', PUBLICA, (c) => c.body(null, 204));
  ruta.post('/auth/con-sesion', CON_SESION, (c) => c.body(null, 204));
  return app;
}

const conLlave = (c: Context) => Promise.resolve(c.req.header('authorization') === 'Bearer buena');

describe('prueba 58: rutas internas y antifalsificación (T18; GEN-043)', () => {
  it('sin identidad, la ruta interna responde 401, no 403, aunque no traiga Origin ni token', async () => {
    const r = await armar(conLlave).request('/interno/algo', { method: 'POST' });
    expect(r.status).toBe(401);
    expect(((await r.json()) as { error: { codigo: string } }).error.codigo).toBe('SIN_IDENTIDAD');
  });

  it('con identidad mala, 401; con un Origin y sin identidad, también 401', async () => {
    const app = armar(conLlave);
    expect(
      (await app.request('/interno/algo', { method: 'POST', headers: { authorization: 'Bearer mala' } })).status,
    ).toBe(401);
    expect((await app.request('/interno/algo', { method: 'POST', headers: { origin: ORIGEN } })).status).toBe(401);
  });

  it('con la identidad correcta, el POST pasa sin Origin ni token antifalsificación', async () => {
    const r = await armar(conLlave).request('/interno/algo', {
      method: 'POST',
      headers: { authorization: 'Bearer buena' },
    });
    expect(r.status).toBe(204);
  });

  it('sin verificador de identidad configurado, ninguna ruta interna pasa', async () => {
    const r = await armar().request('/interno/algo', { method: 'POST', headers: { authorization: 'Bearer buena' } });
    expect(r.status).toBe(401);
  });

  it('GEN-043 las rutas públicas y con sesión siguen exigiendo la antifalsificación, también con la identidad', async () => {
    const app = armar(conLlave);
    for (const ruta of ['/auth/publica', '/auth/con-sesion']) {
      const r = await app.request(ruta, { method: 'POST', headers: { authorization: 'Bearer buena' } });
      expect(r.status, ruta).toBe(403);
    }
  });

  it('una ruta interna fuera de /interno/ no se puede declarar, ni una de /interno/ con otra clase', () => {
    const { ruta } = crearAplicacion({
      modulo: 'PRUEBA',
      origenPermitido: ORIGEN,
      secretoAntifalsificacion: SECRETO,
      salidaRegistro: silencio,
    });
    expect(() => {
      ruta.post('/auth/interna', INTERNA, (c) => c.body(null, 204));
    }).toThrow();
    expect(() => {
      ruta.post('/interno/publica', PUBLICA, (c) => c.body(null, 204));
    }).toThrow();
  });

  it('una ruta de otra clase con comodín que también coincide con /interno/ no se salta la identidad (revisor-seguridad, ronda 1)', async () => {
    const { app, ruta } = crearAplicacion({
      modulo: 'PRUEBA',
      origenPermitido: ORIGEN,
      secretoAntifalsificacion: SECRETO,
      salidaRegistro: silencio,
      identidadInterna: conLlave,
    });
    ruta.post('/interno/algo', INTERNA, (c) => c.body(null, 204));
    ruta.post('/:modulo/algo', PUBLICA, (c) => c.body(null, 204));
    // Sin identidad, 401 aunque la otra ruta sea pública.
    expect((await app.request('/interno/algo', { method: 'POST' })).status).toBe(401);
    // Con identidad, la mezcla se rechaza: ni la antifalsificación se salta ni el manejador interno corre.
    const r = await app.request('/interno/algo', { method: 'POST', headers: { authorization: 'Bearer buena' } });
    expect(r.status).toBe(403);
  });
});
