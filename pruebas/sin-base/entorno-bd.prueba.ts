// Variables de la instalación (GEN-150): sin valor, débil o repetida, la corrida no arranca y nunca muestra el valor.
import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ErrorDeConfiguracion } from '@labden/config';
import { cargarEntornoInstalacion, cargarEntornoMigrar, urlComo } from '../../db/entorno.ts';

const fuerte = () => randomBytes(32).toString('base64url');
const bueno = () => ({
  LABDEN_BD_ADMIN_URL: 'postgres://postgres:x@127.0.0.1:5432/postgres',
  LABDEN_CLAVE_DUENO: fuerte(),
  LABDEN_CLAVE_APP: fuerte(),
  LABDEN_CLAVE_AUTH: fuerte(),
  LABDEN_CLAVE_RESPALDO: fuerte(),
});

describe('cargarEntornoInstalacion', () => {
  it('GEN-150 devuelve las cuentas con su clave cuando todo está bien', () => {
    const e = bueno();
    const r = cargarEntornoInstalacion(e);
    expect(r.claves.labden_app).toBe(e.LABDEN_CLAVE_APP);
    expect(r.adminUrl).toBe(e.LABDEN_BD_ADMIN_URL);
  });

  it('GEN-150 falla si falta una clave', () => {
    const { LABDEN_CLAVE_AUTH: _omitida, ...resto } = bueno();
    expect(() => cargarEntornoInstalacion(resto)).toThrow(/LABDEN_CLAVE_AUTH: falta/);
  });

  it('GEN-150 falla si una clave es débil, sin mostrar su valor', () => {
    const debil = 'contrasena-corta';
    let mensaje = '';
    try {
      cargarEntornoInstalacion({ ...bueno(), LABDEN_CLAVE_APP: debil });
    } catch (e) {
      expect(e).toBeInstanceOf(ErrorDeConfiguracion);
      mensaje = (e as Error).message;
    }
    expect(mensaje).toContain('LABDEN_CLAVE_APP');
    expect(mensaje).not.toContain(debil);
  });

  it('GEN-150 rechaza dos cuentas con la misma clave, sin mostrarla', () => {
    const repetida = fuerte();
    let mensaje = '';
    try {
      cargarEntornoInstalacion({ ...bueno(), LABDEN_CLAVE_APP: repetida, LABDEN_CLAVE_AUTH: repetida });
    } catch (e) {
      mensaje = (e as Error).message;
    }
    expect(mensaje).toContain('LABDEN_CLAVE_AUTH: repite la clave');
    expect(mensaje).not.toContain(repetida);
  });
});

describe('TLS verificado fuera de esta máquina (AGENTS.md §4)', () => {
  it('rechaza un servidor remoto sin sslmode=verify-full, sin mostrar la URL', () => {
    const url = 'postgres://postgres:secreto-xyz@base.ejemplo.test:5432/postgres';
    let mensaje = '';
    try {
      cargarEntornoInstalacion({ ...bueno(), LABDEN_BD_ADMIN_URL: url });
    } catch (e) {
      mensaje = (e as Error).message;
    }
    expect(mensaje).toContain('LABDEN_BD_ADMIN_URL');
    expect(mensaje).toContain('sslmode=verify-full');
    expect(mensaje).not.toContain('secreto-xyz');
    expect(() => cargarEntornoMigrar({ LABDEN_BD_DUENO_URL: `${url}?sslmode=require` })).toThrow(/verify-full/);
  });

  it('una URL malformada da un error de configuración que nunca muestra la clave (revisor-seguridad, ronda 2, A)', () => {
    let error: unknown;
    try {
      cargarEntornoInstalacion({ ...bueno(), LABDEN_BD_ADMIN_URL: 'postgres://postgres:cla/ve-xyz@host:abc/postgres' });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ErrorDeConfiguracion);
    expect((error as Error).message).not.toContain('cla/ve-xyz');
    expect(JSON.stringify(error)).not.toContain('cla/ve-xyz');
  });

  it('no se deja engañar por host= en la consulta ni por un sslmode repetido (revisor-seguridad, ronda 2, menor 1)', () => {
    expect(() =>
      cargarEntornoMigrar({ LABDEN_BD_DUENO_URL: 'postgres://x:y@localhost/labden?host=remoto.ejemplo.test' }),
    ).toThrow(ErrorDeConfiguracion);
    expect(() =>
      cargarEntornoMigrar({ LABDEN_BD_DUENO_URL: 'postgres://x:y@localhost/labden?hostaddr=10.0.0.1' }),
    ).toThrow(ErrorDeConfiguracion);
    expect(() =>
      cargarEntornoMigrar({
        LABDEN_BD_DUENO_URL: 'postgres://x:y@remoto.ejemplo.test/labden?sslmode=verify-full&sslmode=disable',
      }),
    ).toThrow(ErrorDeConfiguracion);
  });

  it('acepta un servidor remoto con sslmode=verify-full y uno local sin él', () => {
    const remota = 'postgres://postgres:x@base.ejemplo.test:5432/postgres?sslmode=verify-full';
    expect(cargarEntornoInstalacion({ ...bueno(), LABDEN_BD_ADMIN_URL: remota }).adminUrl).toBe(remota);
    expect(
      cargarEntornoMigrar({ LABDEN_BD_DUENO_URL: 'postgres://labden_dueno:x@localhost:5432/labden' }).duenoUrl,
    ).toBe('postgres://labden_dueno:x@localhost:5432/labden');
  });
});

describe('urlComo', () => {
  it('cambia la cuenta y la base sin tocar el servidor', () => {
    const u = new URL(urlComo('postgres://postgres:x@127.0.0.1:5433/postgres', 'labden_app', 'clave', 'otra'));
    expect([u.username, u.password, u.hostname, u.port, u.pathname]).toEqual([
      'labden_app',
      'clave',
      '127.0.0.1',
      '5433',
      '/otra',
    ]);
  });
});
