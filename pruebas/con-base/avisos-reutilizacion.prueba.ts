// Bandeja de avisos de reutilización (0014; plan de P5, secciones 5 y 6; D-P5-1 opción A de David, 2026-12-13;
// GEN-042, A2; D-P4-4 (a)). Prueba 49: `anotar_reutilizacion()` escribe el hash solo si `sesion_retirada()` es
// verdadera, solo la ejecuta `labden_app`, no recibe argumentos ni devuelve datos, y la bandeja guarda hashes, nunca
// tokens. También el tope de 10.000 filas sin procesar (prueba 46, parte de la base) y los permisos de `labden_auth`.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { codigoDe, filas, valor } from './apoyo/comprobar.ts';
import { abrirSesion, HASH_TOKEN, ID, sembrarMundo } from './apoyo/escenario.ts';

let base: BaseDePrueba;
const sesion = (token: string) => HASH_TOKEN(`'${token}'`);
const anotar = (token: string) =>
  base.conSesion(token, 'labden_app', (c) => c.query('SELECT labden.anotar_reutilizacion()'));
const enBandeja = async () =>
  (await base.admin.query<{ token_hash: Buffer }>('SELECT token_hash FROM labden.avisos_reutilizacion')).rows;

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
  for (const t of ['av-fuera', 'av-dentro', 'av-vigente', 'av-otra']) {
    await abrirSesion(base, t, { persona: ID.ana, laboratorio: ID.labA });
  }
  await retirarHace('av-fuera', '1 minute');
  await retirarHace('av-otra', '1 minute');
  await retirarHace('av-dentro', '0 seconds');
});
beforeEach(async () => {
  await base.admin.query('DELETE FROM labden.avisos_reutilizacion');
});
afterAll(async () => {
  await base.destruir();
});

describe('prueba 49: anotar_reutilizacion() (GEN-042, A2; D-P4-4 (a))', () => {
  it('GEN-042 escribe el hash solo para un token retirado fuera de la gracia', async () => {
    await anotar('av-fuera');
    const [fila] = await enBandeja();
    const esperado = await valor<Buffer>(base.admin, `SELECT ${sesion('av-fuera')}`);
    expect(fila?.token_hash.equals(esperado)).toBe(true);
    for (const t of ['av-dentro', 'av-vigente', 'inventado-que-no-existe', '']) await anotar(t);
    expect(await enBandeja()).toHaveLength(1);
  });

  it('GEN-042 una ráfaga del mismo token deja una sola fila; otro token no queda tapado', async () => {
    for (let i = 0; i < 5; i++) await anotar('av-fuera');
    await anotar('av-otra');
    expect(await enBandeja()).toHaveLength(2);
  });

  it('A2 no recibe argumentos, no devuelve datos y la bandeja no tiene columna para el token', async () => {
    const firma = await filas<{ args: string; resultado: string; volatil: string }>(
      base.admin,
      `SELECT pg_get_function_identity_arguments(p.oid) AS args, format_type(p.prorettype, NULL) AS resultado,
              p.provolatile AS volatil
         FROM pg_proc p WHERE p.proname = 'anotar_reutilizacion'`,
    );
    expect(firma).toEqual([{ args: '', resultado: 'void', volatil: 'v' }]);
    const columnas = await filas<{ column_name: string; data_type: string }>(
      base.admin,
      `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_schema = 'labden' AND table_name = 'avisos_reutilizacion' ORDER BY ordinal_position`,
    );
    expect(columnas).toEqual([
      { column_name: 'token_hash', data_type: 'bytea' },
      { column_name: 'recibido_en', data_type: 'timestamp with time zone' },
      { column_name: 'procesado_en', data_type: 'timestamp with time zone' },
    ]);
  });

  it('A2 solo labden_app la ejecuta; PUBLIC, labden_auth y labden_respaldo no', async () => {
    for (const cuenta of ['labden_auth', 'labden_respaldo'] as const) {
      const e = await base
        .transaccion(cuenta, (c) => c.query('SELECT labden.anotar_reutilizacion()'))
        .then(
          () => null,
          (x: unknown) => x,
        );
      expect(codigoDe(e), cuenta).toBe('42501');
    }
    const publico = await valor<boolean>(
      base.admin,
      "SELECT has_function_privilege('public', 'labden.anotar_reutilizacion()', 'EXECUTE')",
    );
    expect(publico).toBe(false);
  });

  it('labden_app no lee ni escribe la bandeja directo; labden_auth la lee, marca procesado_en y borra', async () => {
    const e = await base
      .conSesion('av-fuera', 'labden_app', (c) => c.query('SELECT 1 FROM labden.avisos_reutilizacion'))
      .then(
        () => null,
        (x: unknown) => x,
      );
    expect(codigoDe(e)).toBe('42501');
    await anotar('av-fuera');
    await base.transaccion('labden_auth', async (c) => {
      await c.query('UPDATE labden.avisos_reutilizacion SET procesado_en = clock_timestamp()');
      await c.query('DELETE FROM labden.avisos_reutilizacion');
    });
    expect(await enBandeja()).toHaveLength(0);
    const recibido = await base
      .transaccion('labden_auth', (c) => c.query('UPDATE labden.avisos_reutilizacion SET recibido_en = now()'))
      .then(
        () => null,
        (x: unknown) => x,
      );
    expect(codigoDe(recibido)).toBe('42501');
  });

  it('D-P4-2 pasado el tope de 10.000 sin procesar no inserta y avisa del descarte sin datos', async () => {
    await base.admin.query(
      `INSERT INTO labden.avisos_reutilizacion (token_hash)
       SELECT sha256(convert_to('relleno-' || g, 'UTF8')) FROM generate_series(1, 10000) g`,
    );
    const avisos: string[] = [];
    await base.conSesion('av-fuera', 'labden_app', async (c) => {
      c.on('notice', (n) => avisos.push(n.message ?? ''));
      await c.query('SELECT labden.anotar_reutilizacion()');
    });
    expect(await valor<number>(base.admin, 'SELECT count(*)::int FROM labden.avisos_reutilizacion')).toBe(10000);
    expect(avisos).toEqual(['labden: bandeja de avisos llena; aviso descartado']);
    // Las procesadas no cuentan para el tope.
    await base.admin.query('UPDATE labden.avisos_reutilizacion SET procesado_en = clock_timestamp()');
    await anotar('av-fuera');
    expect(await valor<number>(base.admin, 'SELECT count(*)::int FROM labden.avisos_reutilizacion')).toBe(10001);
  });
});
