// Prueba 7 del plan de P5, parte sin base (GEN-150, GEN-132; ADR-0008 §1 y §3.1; T2, T4, T6, T6b): el servicio de
// inicio de sesión no arranca con una configuración insegura. La parte con base (cuenta, rolsuper, tiempos, parámetros
// del registro, pgaudit, TLS) está en pruebas/con-base/auth/arranque.prueba.ts.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ErrorDeConfiguracion } from '@labden/config';
import { cargarConfiguracionAuth } from '../../../apps/auth/src/aplicacion.ts';

const fuerte = () => randomBytes(32).toString('base64url');
const URL_LOCAL = 'postgres://labden_auth:clave-de-prueba@127.0.0.1:5432/labden';
const BASE = {
  LABDEN_ENTORNO: 'local',
  LABDEN_ORIGEN: 'http://localhost:3000',
  LABDEN_SECRETO_ANTIFALSIFICACION: fuerte(),
  LABDEN_SECRETO_FRENO: fuerte(),
  LABDEN_BD_AUTH_URL: URL_LOCAL,
  LABDEN_SALTOS_CONFIABLES: '0',
};
const PRODUCCION = {
  ...BASE,
  LABDEN_ENTORNO: undefined,
  LABDEN_BD_AUTH_URL: 'postgres://labden_auth:clave-de-prueba@10.1.2.3:5432/labden',
  LABDEN_BD_CA: '-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----',
  LABDEN_SALTOS_CONFIABLES: '1',
  // P5c (prueba 43): fuera de local, la identidad de la ruta interna es obligatoria.
  LABDEN_INTERNO_AUDIENCIA: 'https://auth.labden.test',
  LABDEN_INTERNO_CUENTAS: 'api@proyecto.iam.gserviceaccount.com',
};

function motivo(entorno: Record<string, string | undefined>): string | null {
  try {
    cargarConfiguracionAuth(entorno);
    return null;
  } catch (e) {
    expect(e).toBeInstanceOf(ErrorDeConfiguracion);
    return (e as Error).message;
  }
}

describe('prueba 7: configuración del servicio de inicio de sesión (GEN-150)', () => {
  it('GEN-150 arranca en local con lo mínimo, y en producción con TLS y saltos', () => {
    expect(motivo(BASE)).toBeNull();
    expect(motivo(PRODUCCION)).toBeNull();
    const config = cargarConfiguracionAuth(BASE);
    expect(config.local).toBe(true);
    expect(config.freno).toEqual({ intervaloMs: 2000, retrasoMaximoMs: 10_000 });
    expect(cargarConfiguracionAuth(PRODUCCION).local).toBe(false);
  });

  it('GEN-150 no arranca sin LABDEN_BD_AUTH_URL ni con la URL de otra cuenta', () => {
    expect(motivo({ ...BASE, LABDEN_BD_AUTH_URL: undefined })).toMatch(/LABDEN_BD_AUTH_URL: falta/);
    const otra = motivo({ ...BASE, LABDEN_BD_AUTH_URL: 'postgres://labden_app:clave-x@127.0.0.1:5432/labden' });
    expect(otra).toMatch(/labden_auth/);
    expect(otra).not.toContain('clave-x');
  });

  it('GEN-132 la URL no trae sslmode, host, hostaddr ni options (el TLS lo decide el servicio)', () => {
    for (const extra of ['sslmode=disable', 'host=otro', 'hostaddr=1.2.3.4', 'options=-c%20lock_timeout%3D0']) {
      expect(motivo({ ...BASE, LABDEN_BD_AUTH_URL: `${URL_LOCAL}?${extra}` }), extra).toMatch(/LABDEN_BD_AUTH_URL/);
    }
  });

  it('GEN-132 fuera de local sin la CA del servidor no arranca', () => {
    expect(motivo({ ...PRODUCCION, LABDEN_BD_CA: undefined })).toMatch(/LABDEN_BD_CA/);
  });

  it('GEN-150 sin LABDEN_SECRETO_FRENO, o con uno de menos de 32 bytes, no arranca (T6)', () => {
    expect(motivo({ ...BASE, LABDEN_SECRETO_FRENO: undefined })).toMatch(/LABDEN_SECRETO_FRENO: falta/);
    const corto = randomBytes(16).toString('hex').slice(0, 31);
    const m = motivo({ ...BASE, LABDEN_SECRETO_FRENO: corto });
    expect(m).toMatch(/LABDEN_SECRETO_FRENO/);
    expect(m).not.toContain(corto);
  });

  it('ADR-0008 §3.1 LABDEN_SALTOS_CONFIABLES es obligatoria; 0 solo en local', () => {
    expect(motivo({ ...PRODUCCION, LABDEN_SALTOS_CONFIABLES: undefined })).toMatch(/LABDEN_SALTOS_CONFIABLES/);
    expect(motivo({ ...PRODUCCION, LABDEN_SALTOS_CONFIABLES: '0' })).toMatch(/LABDEN_SALTOS_CONFIABLES/);
    for (const malo of ['-1', '1.5', 'dos', '']) {
      expect(motivo({ ...PRODUCCION, LABDEN_SALTOS_CONFIABLES: malo }), malo).toMatch(/LABDEN_SALTOS_CONFIABLES/);
    }
  });

  it('ADR-0008 §3.1 local no convive con NODE_ENV=production, una base remota ni variables de plataforma', () => {
    expect(motivo({ ...BASE, NODE_ENV: 'production' })).toMatch(/local/);
    expect(motivo({ ...BASE, K_SERVICE: 'auth' })).toMatch(/local/);
    expect(
      motivo({
        ...BASE,
        LABDEN_BD_AUTH_URL: 'postgres://labden_auth:clave-de-prueba@10.1.2.3:5432/labden',
        LABDEN_BD_CA: PRODUCCION.LABDEN_BD_CA,
      }),
    ).toMatch(/local/);
  });

  it('D-P5-2 el intervalo y el retraso máximo del turno solo se cambian en local (prueba 59)', () => {
    const reducidos = { LABDEN_FRENO_INTERVALO_MS: '200', LABDEN_FRENO_RETRASO_MAXIMO_MS: '1000' };
    expect(cargarConfiguracionAuth({ ...BASE, ...reducidos }).freno).toEqual({
      intervaloMs: 200,
      retrasoMaximoMs: 1000,
    });
    expect(motivo({ ...PRODUCCION, LABDEN_FRENO_INTERVALO_MS: '200' })).toMatch(/LABDEN_FRENO_INTERVALO_MS/);
    expect(motivo({ ...PRODUCCION, LABDEN_FRENO_RETRASO_MAXIMO_MS: '1000' })).toMatch(/LABDEN_FRENO_RETRASO_MAXIMO_MS/);
    expect(motivo({ ...BASE, LABDEN_FRENO_INTERVALO_MS: '2000', LABDEN_FRENO_RETRASO_MAXIMO_MS: '1000' })).toMatch(
      /LABDEN_FRENO/,
    );
  });

  it('ADR-0002 condición 2 el servicio no acepta la conexión ni la clave de labden_app', () => {
    expect(motivo({ ...BASE, LABDEN_BD_APP_URL: 'postgres://labden_app:x@127.0.0.1/labden' })).toMatch(
      /LABDEN_BD_APP_URL/,
    );
    expect(motivo({ ...BASE, LABDEN_CLAVE_APP: 'lo-que-sea' })).toMatch(/LABDEN_CLAVE_APP/);
  });
});

describe('prueba 7: el arranque real falla y sale con código 1 (sin repetir secretos)', () => {
  const ejecutar = (entorno: Record<string, string | undefined>, previo?: string) =>
    spawnSync(
      process.execPath,
      [
        ...(previo ? ['--import', `data:text/javascript,${encodeURIComponent(previo)}`] : []),
        'apps/auth/src/arranque.ts',
      ],
      { env: { PATH: process.env['PATH'], ...entorno }, encoding: 'utf8', timeout: 20_000 },
    );

  it('GEN-150 sin configuración no arranca', () => {
    const r = ejecutar({});
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/\[AUTH\].*LABDEN_BD_AUTH_URL/);
  });

  it('ADR-0008 §1 sin crypto.argon2 no arranca aunque la configuración sea buena (engines no frena a un node directo)', () => {
    const r = ejecutar({ ...BASE, UV_THREADPOOL_SIZE: '54' }, 'import c from "node:crypto"; delete c.argon2;');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/\[AUTH\].*crypto\.argon2/);
    expect(r.stderr).not.toContain(BASE.LABDEN_SECRETO_FRENO);
  });

  it('ADR-0008 §1 con UV_THREADPOOL_SIZE distinto de N + 4 no arranca', () => {
    const r = ejecutar({ ...BASE, UV_THREADPOOL_SIZE: '4' });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/\[AUTH\].*UV_THREADPOOL_SIZE/);
  });
});
