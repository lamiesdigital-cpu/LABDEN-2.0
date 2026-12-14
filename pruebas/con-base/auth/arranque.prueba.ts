// Pruebas 7 y 8 del plan de P5, parte con base (GEN-132, GEN-150; ADR-0002 C1, C6 y condición 2; T2): el servicio de
// inicio de sesión se niega a arrancar con una conexión insegura, y la clave de labden_app no abre labden_auth.
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearRegistro } from '@labden/servidor';
import { comprobarConexionAuth, crearGrupoAuth } from '../../../apps/auth/src/datos/grupo.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { urlDeAdmin, urlDeCuenta } from '../apoyo/entorno.ts';
import { ajustarServidor, restablecerServidor } from '../apoyo/servidor.ts';

let base: BaseDePrueba;
const PARAMETROS = ['log_parameter_max_length', 'log_parameter_max_length_on_error'];
const sinSalida = crearRegistro('AUTH', { info: () => undefined, warn: () => undefined, error: () => undefined });

async function comprobar(grupo: pg.Pool): Promise<string | null> {
  try {
    await comprobarConexionAuth(grupo, true);
    return null;
  } catch (e) {
    return (e as Error).message;
  } finally {
    await grupo.end();
  }
}
const grupoAuth = () =>
  crearGrupoAuth({ url: urlDeCuenta(base.entorno, 'labden_auth', base.nombre), local: true }, sinSalida);

beforeAll(async () => {
  base = await crearBase();
  await ajustarServidor(base.admin, { log_parameter_max_length: '0', log_parameter_max_length_on_error: '0' });
});
afterAll(async () => {
  await restablecerServidor(base.admin, PARAMETROS);
  await base.destruir();
});

describe('prueba 7 (con base): comprobación de la conexión de labden_auth al arrancar (T2)', () => {
  it('GEN-132 labden_auth con los parámetros en 0 arranca', async () => {
    expect(await comprobar(grupoAuth())).toBeNull();
  });

  it('GEN-132 otra cuenta no arranca: ni labden_app ni el superusuario', async () => {
    const admin = await comprobar(new pg.Pool({ connectionString: urlDeAdmin(base.entorno, base.nombre) }));
    expect(admin).toMatch(/no es de labden_auth/);
    expect(admin).toMatch(/superusuario/);
    const app = await comprobar(
      new pg.Pool({ connectionString: urlDeCuenta(base.entorno, 'labden_app', base.nombre) }),
    );
    expect(app).toMatch(/no es de labden_auth/);
  });

  it('GEN-132 labden_auth con BYPASSRLS no arranca', async () => {
    await base.admin.query('ALTER ROLE labden_auth BYPASSRLS');
    try {
      expect(await comprobar(grupoAuth())).toMatch(/BYPASSRLS/);
    } finally {
      await base.admin.query('ALTER ROLE labden_auth NOBYPASSRLS');
    }
  });

  it('ADR-0002 C1 con log_parameter_max_length o su versión de error distinta de 0 no arranca', async () => {
    try {
      await ajustarServidor(base.admin, { log_parameter_max_length: '-1' });
      expect(await comprobar(grupoAuth())).toMatch(/log_parameter_max_length no vale 0/);
      await ajustarServidor(base.admin, { log_parameter_max_length: '0', log_parameter_max_length_on_error: '64' });
      expect(await comprobar(grupoAuth())).toMatch(/log_parameter_max_length_on_error/);
    } finally {
      await ajustarServidor(base.admin, { log_parameter_max_length: '0', log_parameter_max_length_on_error: '0' });
    }
  });

  it('ADR-0002 C6 sin los tiempos máximos de la cuenta no arranca', async () => {
    for (const ajuste of ['transaction_timeout', 'idle_in_transaction_session_timeout', 'lock_timeout']) {
      await base.admin.query(`ALTER ROLE labden_auth IN DATABASE ${base.nombre} SET ${ajuste} = 0`);
      try {
        expect(await comprobar(grupoAuth()), ajuste).toMatch(new RegExp(`no tiene ${ajuste}`));
      } finally {
        await base.admin.query(`ALTER ROLE labden_auth IN DATABASE ${base.nombre} RESET ${ajuste}`);
      }
    }
  });

  it('ADR-0002 C1 con pgaudit.log_parameter encendido no arranca (P6 del auditor-de-plan)', async () => {
    await base.admin.query(`ALTER DATABASE ${base.nombre} SET pgaudit.log_parameter = 'on'`);
    try {
      expect(await comprobar(grupoAuth())).toMatch(/pgaudit/);
    } finally {
      await base.admin.query(`ALTER DATABASE ${base.nombre} RESET pgaudit.log_parameter`);
    }
  });

  it('GEN-132 fuera de local exige la conexión cifrada (pg_stat_ssl)', async () => {
    const grupo = grupoAuth();
    try {
      await expect(comprobarConexionAuth(grupo, false)).rejects.toThrow(/no va cifrada/);
    } finally {
      await grupo.end();
    }
  });
});

describe('prueba 8 (con base): la clave de labden_app no abre labden_auth', () => {
  it('ADR-0002 condición 2 conectarse como labden_auth con la clave de labden_app falla por autenticación', async () => {
    const u = new URL(urlDeCuenta(base.entorno, 'labden_app', base.nombre));
    u.username = 'labden_auth';
    const cliente = new pg.Client({ connectionString: u.href });
    const error = await cliente.connect().then(
      () => null,
      (e: unknown) => e as { code?: string },
    );
    await cliente.end().catch(() => undefined);
    expect(error?.code).toBe('28P01');
  });
});
