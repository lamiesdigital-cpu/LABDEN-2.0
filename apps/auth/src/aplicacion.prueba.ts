import { randomBytes } from 'node:crypto';
// La aplicación arma el manejador central y la ruta de salud, y no arranca sin sus secretos (GEN-150).
import { describe, expect, it } from 'vitest';
import { ErrorDeConfiguracion } from '@labden/config';
import { cargarConfiguracionAuth, crearAplicacionAuth } from './aplicacion.ts';

const ENTORNO = {
  LABDEN_ORIGEN: 'http://localhost:3000',
  LABDEN_SECRETO_ANTIFALSIFICACION: randomBytes(32).toString('base64url'),
  LABDEN_PUERTO: '4000',
};

describe('aplicación auth', () => {
  it('responde la salud', async () => {
    const app = crearAplicacionAuth(cargarConfiguracionAuth(ENTORNO));
    const r = await app.request('/salud');
    expect(r.status).toBe(200);
  });

  it('no arranca sin el secreto antifalsificación', () => {
    const { LABDEN_SECRETO_ANTIFALSIFICACION: _quitado, ...sinSecreto } = ENTORNO;
    expect(() => cargarConfiguracionAuth(sinSecreto)).toThrow(ErrorDeConfiguracion);
  });
});
