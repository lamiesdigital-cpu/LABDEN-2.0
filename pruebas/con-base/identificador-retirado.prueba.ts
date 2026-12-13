// Identificador retirado (plan de P4, sección 4; GEN-042, A2): `sesion_retirada()` solo responde sí o no, solo es
// `true` fuera de la gracia de 30 segundos de `sesion_resolver` (0003), y solo la ejecuta `labden_app` (pruebas 11 y 24).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { codigoDe, filas, valor } from './apoyo/comprobar.ts';
import { abrirSesion, HASH_TOKEN, ID, sembrarMundo } from './apoyo/escenario.ts';

let base: BaseDePrueba;
const sesion = (token: string) => HASH_TOKEN(`'${token}'`);
const retirada = (token: string) =>
  base.conSesion(token, 'labden_app', (c) => valor<boolean>(c, 'SELECT labden.sesion_retirada()'));
const modo = (token: string) =>
  base.conSesion(token, 'labden_app', (c) => valor<string | null>(c, 'SELECT labden.modo_actual()'));

async function retirarHace(token: string, intervalo: string): Promise<void> {
  await base.transaccion('labden_auth', (c) =>
    c.query(
      `UPDATE labden.sesiones SET retirada_en = clock_timestamp() - $1::interval WHERE token_hash = ${sesion(token)}`,
      [intervalo],
    ),
  );
}

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  for (const t of ['ret-vigente', 'ret-fuera', 'ret-dentro', 'ret-vencida', 'ret-borrada', 'ret-29', 'ret-31']) {
    await abrirSesion(base, t, { persona: ID.ana, laboratorio: ID.labA });
  }
  await retirarHace('ret-fuera', '1 minute');
  await retirarHace('ret-dentro', '0 seconds');
  await base.admin.query(
    `UPDATE labden.sesiones SET ultimo_uso = clock_timestamp() - interval '31 minutes' WHERE token_hash = ${sesion('ret-vencida')}`,
  );
  await base.transaccion('labden_auth', (c) =>
    c.query(`DELETE FROM labden.sesiones WHERE token_hash = ${sesion('ret-borrada')}`),
  );
});
afterAll(async () => {
  await base.destruir();
});

describe('prueba 11: sesion_retirada() (GEN-042, A2)', () => {
  it('GEN-042 es true solo para un token retirado fuera de la gracia', async () => {
    expect(await retirada('ret-fuera')).toBe(true);
  });

  it('GEN-042 es false sin token, con uno inventado, vigente, dentro de la gracia, vencido sin retirar y borrado', async () => {
    expect(await base.transaccion('labden_app', (c) => valor<boolean>(c, 'SELECT labden.sesion_retirada()'))).toBe(
      false,
    );
    expect(await retirada('')).toBe(false);
    expect(await retirada('inventado-que-no-existe')).toBe(false);
    expect(await retirada('ret-vigente')).toBe(false);
    expect(await retirada('ret-dentro')).toBe(false);
    expect(await retirada('ret-vencida')).toBe(false);
    expect(await retirada('ret-borrada')).toBe(false);
  });

  it('GEN-042 no devuelve nada más que sí o no, no recibe argumentos y no escribe', async () => {
    const f = await filas<{ tipo: string; argumentos: string; volatil: string }>(
      base.admin,
      `SELECT format_type(p.prorettype, NULL) AS tipo, pg_get_function_arguments(p.oid) AS argumentos,
              p.provolatile::text AS volatil
         FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'labden' AND p.proname = 'sesion_retirada'`,
    );
    expect(f).toEqual([{ tipo: 'boolean', argumentos: '', volatil: 's' }]);
  });

  it('GEN-042 A2 labden_auth y una cuenta sin permiso no la ejecutan', async () => {
    for (const cuenta of ['labden_auth', 'labden_respaldo'] as const) {
      const c = await base.cliente(cuenta);
      const e = await c.query('SELECT labden.sesion_retirada()').catch((err: unknown) => err);
      expect(codigoDe(e), cuenta).toBe('42501');
    }
  });
});

describe('prueba 24: la misma gracia de 30 segundos en sesion_resolver y en sesion_retirada (GEN-042)', () => {
  it('GEN-042 en el segundo 29 la sesión sirve y no está retirada; en el 31 no sirve y sí lo está', async () => {
    await retirarHace('ret-29', '29 seconds');
    await retirarHace('ret-31', '31 seconds');
    expect(await modo('ret-29')).toBe('normal');
    expect(await retirada('ret-29')).toBe(false);
    expect(await modo('ret-31')).toBeNull();
    expect(await retirada('ret-31')).toBe(true);
  });
});
