import { randomBytes } from 'node:crypto';
// GEN-043 y ADR-0007: toda operación que cambia datos comprueba Origin y el token antifalsificación.
import { describe, expect, it } from 'vitest';
import { crearAplicacion, emitirTokenAntifalsificacion, NOMBRE_COOKIE_AF, NOMBRE_CABECERA_AF } from './index.ts';

/** Comparador de Vitest tipado como unknown (expect.any devuelve any). */
const cualquierTexto: unknown = expect.any(String);

const ORIGEN = 'http://localhost:3000';
const SECRETO = randomBytes(32).toString('base64url');
const nada = () => undefined;
const { app, ruta } = crearAplicacion({
  modulo: 'PRUEBA',
  origenPermitido: ORIGEN,
  secretoAntifalsificacion: SECRETO,
  salidaRegistro: { info: nada, warn: nada, error: nada },
});
ruta.post('/cambia', 'publica', (c) => c.json({ ok: true }));
ruta.put('/cambia', 'publica', (c) => c.json({ ok: true }));
ruta.patch('/cambia', 'publica', (c) => c.json({ ok: true }));
ruta.delete('/cambia', 'publica', (c) => c.json({ ok: true }));

function peticion(opciones: { origen?: string; cookie?: string; cabecera?: string }) {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (opciones.origen !== undefined) headers.set('origin', opciones.origen);
  if (opciones.cookie !== undefined) headers.set('cookie', `${NOMBRE_COOKIE_AF}=${opciones.cookie}`);
  if (opciones.cabecera !== undefined) headers.set(NOMBRE_CABECERA_AF, opciones.cabecera);
  return app.request('/cambia', { method: 'POST', headers, body: '{}' });
}

describe('protección antifalsificación', () => {
  const token = emitirTokenAntifalsificacion(SECRETO);

  it('acepta un POST del propio origen con el token en la cookie y en la cabecera', async () => {
    expect((await peticion({ origen: ORIGEN, cookie: token, cabecera: token })).status).toBe(200);
  });

  it('rechaza un POST con otro Origin', async () => {
    const r = await peticion({ origen: 'https://malicioso.example', cookie: token, cabecera: token });
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ error: { codigo: 'ANTIFALSIFICACION', mensaje: cualquierTexto } });
  });

  it('rechaza un POST sin Origin', async () => {
    expect((await peticion({ cookie: token, cabecera: token })).status).toBe(403);
  });

  it('rechaza un POST sin token', async () => {
    expect((await peticion({ origen: ORIGEN })).status).toBe(403);
  });

  it('rechaza un POST cuyo token de cabecera no coincide con la cookie', async () => {
    const otro = emitirTokenAntifalsificacion(SECRETO);
    expect((await peticion({ origen: ORIGEN, cookie: token, cabecera: otro })).status).toBe(403);
  });

  it('rechaza un token que no firmó el servidor', async () => {
    const falso = emitirTokenAntifalsificacion('otro-secreto-distinto-de-mas-de-treinta-y-dos-car');
    expect((await peticion({ origen: ORIGEN, cookie: falso, cabecera: falso })).status).toBe(403);
  });

  it.each(['PUT', 'PATCH', 'DELETE'])('rechaza un %s sin token', async (metodo) => {
    const r = await app.request('/cambia', { method: metodo, headers: { origin: ORIGEN } });
    expect(r.status).toBe(403);
  });

  it('rechaza un token mal formado', async () => {
    expect((await peticion({ origen: ORIGEN, cookie: 'a.b.c', cabecera: 'a.b.c' })).status).toBe(403);
  });

  it('exige la comprobación también en un método no estándar', async () => {
    const r = await app.request('/cambia', { method: 'PURGE', headers: { origin: 'https://malicioso.example' } });
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ error: { codigo: 'ANTIFALSIFICACION', mensaje: cualquierTexto } });
  });

  it('no exige el token en una lectura (GET)', async () => {
    expect((await app.request('/salud')).status).toBe(200);
  });
});
