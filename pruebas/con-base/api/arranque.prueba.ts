// La API se niega a arrancar con una conexión insegura (plan de P4, T8; prueba 9 con base; GEN-132, GEN-150, ADR-0002 C1).
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comprobarConexion, crearGrupo } from '../../../apps/api/src/datos/grupo.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { urlDeAdmin, urlDeCuenta } from '../apoyo/entorno.ts';
import { ajustarServidor, restablecerServidor } from '../apoyo/servidor.ts';

let base: BaseDePrueba;
const PARAMETROS = ['log_parameter_max_length', 'log_parameter_max_length_on_error'];

async function comprobar(grupo: pg.Pool): Promise<string | null> {
  try {
    await comprobarConexion(grupo, true);
    return null;
  } catch (e) {
    return (e as Error).message;
  } finally {
    await grupo.end();
  }
}
const grupoApp = () => crearGrupo({ url: urlDeCuenta(base.entorno, 'labden_app', base.nombre), local: true });

beforeAll(async () => {
  base = await crearBase();
  await ajustarServidor(base.admin, { log_parameter_max_length: '0', log_parameter_max_length_on_error: '0' });
});
afterAll(async () => {
  await restablecerServidor(base.admin, PARAMETROS);
  await base.destruir();
});

describe('prueba 9 (con base): comprobación de la conexión al arrancar (T8)', () => {
  it('GEN-132 labden_app con los parámetros en 0 arranca', async () => {
    expect(await comprobar(grupoApp())).toBeNull();
  });

  it('GEN-132 otra cuenta (el superusuario del arnés) no arranca', async () => {
    const motivo = await comprobar(new pg.Pool({ connectionString: urlDeAdmin(base.entorno, base.nombre) }));
    expect(motivo).toMatch(/no es de labden_app/);
    expect(motivo).toMatch(/superusuario/);
  });

  it('ADR-0002 C1 con log_parameter_max_length o su versión de error en -1 no arranca', async () => {
    try {
      await ajustarServidor(base.admin, { log_parameter_max_length: '-1' });
      expect(await comprobar(grupoApp())).toMatch(/log_parameter_max_length no vale 0/);
      await ajustarServidor(base.admin, { log_parameter_max_length: '0', log_parameter_max_length_on_error: '-1' });
      expect(await comprobar(grupoApp())).toMatch(/log_parameter_max_length_on_error/);
    } finally {
      await ajustarServidor(base.admin, { log_parameter_max_length: '0', log_parameter_max_length_on_error: '0' });
    }
  });

  it('ADR-0002 C6 sin los tiempos máximos de la cuenta no arranca', async () => {
    for (const ajuste of ['transaction_timeout', 'idle_in_transaction_session_timeout', 'lock_timeout']) {
      await base.admin.query(`ALTER ROLE labden_app IN DATABASE ${base.nombre} SET ${ajuste} = 0`);
      try {
        expect(await comprobar(grupoApp()), ajuste).toMatch(new RegExp(`no tiene ${ajuste}`));
      } finally {
        await base.admin.query(`ALTER ROLE labden_app IN DATABASE ${base.nombre} RESET ${ajuste}`);
      }
    }
  });

  it('ADR-0002 C1 con pgaudit.log_parameter encendido no arranca', async () => {
    await base.admin.query(`ALTER DATABASE ${base.nombre} SET pgaudit.log_parameter = 'on'`);
    try {
      expect(await comprobar(grupoApp())).toMatch(/pgaudit/);
    } finally {
      await base.admin.query(`ALTER DATABASE ${base.nombre} RESET pgaudit.log_parameter`);
    }
  });
});
