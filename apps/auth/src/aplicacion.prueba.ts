import { randomBytes } from 'node:crypto';
// La aplicación arma el manejador central y la ruta de salud, y no arranca sin sus secretos (GEN-150).
import { describe, expect, it } from 'vitest';
import { ErrorDeConfiguracion } from '@labden/config';
import { cargarConfiguracionAuth, crearAplicacionAuth } from './aplicacion.ts';

const ENTORNO = {
  LABDEN_ENTORNO: 'local',
  LABDEN_ORIGEN: 'http://localhost:3000',
  LABDEN_SECRETO_ANTIFALSIFICACION: randomBytes(32).toString('base64url'),
  LABDEN_SECRETO_FRENO: randomBytes(32).toString('base64url'),
  LABDEN_BD_AUTH_URL: 'postgres://labden_auth:clave@127.0.0.1:5432/labden',
  LABDEN_SALTOS_CONFIABLES: '0',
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

// Prueba 43 (plan de P5; ADR-0008 §3.1): la clave compartida de la ruta interna solo se acepta en local; fuera de local
// el servicio no arranca con ella, y sin la audiencia y la lista de cuentas de servicio tampoco.
describe('prueba 43: identidad entre servicios en la configuración', () => {
  const CLAVE = randomBytes(32).toString('base64url');
  const FUERA = {
    LABDEN_ORIGEN: 'https://labden.test',
    LABDEN_SECRETO_ANTIFALSIFICACION: randomBytes(32).toString('base64url'),
    LABDEN_SECRETO_FRENO: randomBytes(32).toString('base64url'),
    LABDEN_BD_AUTH_URL: 'postgres://labden_auth:clave@bd.labden.test:5432/labden',
    LABDEN_BD_CA: '-----BEGIN CERTIFICATE-----',
    LABDEN_SALTOS_CONFIABLES: '1',
    LABDEN_INTERNO_AUDIENCIA: 'https://auth.labden.test',
    LABDEN_INTERNO_CUENTAS: 'api@proyecto.iam.gserviceaccount.com, otra@proyecto.iam.gserviceaccount.com',
  };

  it('en local acepta la clave compartida', () => {
    const c = cargarConfiguracionAuth({ ...ENTORNO, LABDEN_INTERNO_CLAVE: CLAVE });
    expect(c.interno).toEqual({ claveLocal: CLAVE, audiencia: '', cuentas: [] });
  });

  it('fuera de local no arranca con la clave compartida', () => {
    expect(() => cargarConfiguracionAuth({ ...FUERA, LABDEN_INTERNO_CLAVE: CLAVE })).toThrow(/LABDEN_INTERNO_CLAVE/);
  });

  it('fuera de local exige la audiencia y la lista de cuentas de servicio', () => {
    const { LABDEN_INTERNO_AUDIENCIA: _a, ...sinAudiencia } = FUERA;
    expect(() => cargarConfiguracionAuth(sinAudiencia)).toThrow(/LABDEN_INTERNO_AUDIENCIA/);
    const { LABDEN_INTERNO_CUENTAS: _c, ...sinCuentas } = FUERA;
    expect(() => cargarConfiguracionAuth(sinCuentas)).toThrow(/LABDEN_INTERNO_CUENTAS/);
    expect(cargarConfiguracionAuth(FUERA).interno).toEqual({
      audiencia: 'https://auth.labden.test',
      cuentas: ['api@proyecto.iam.gserviceaccount.com', 'otra@proyecto.iam.gserviceaccount.com'],
    });
  });

  it('una clave débil o una cuenta que no es un correo no arrancan', () => {
    expect(() => cargarConfiguracionAuth({ ...ENTORNO, LABDEN_INTERNO_CLAVE: 'corta' })).toThrow(ErrorDeConfiguracion);
    expect(() => cargarConfiguracionAuth({ ...FUERA, LABDEN_INTERNO_CUENTAS: 'no-es-correo' })).toThrow(
      ErrorDeConfiguracion,
    );
  });
});
