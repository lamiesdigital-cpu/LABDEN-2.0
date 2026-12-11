// Controles del diseño ingenuo (pruebas/poc/adr-0002/control-ingenuo.sql): se conservan y deben ver FUNCIONAR el ataque.
// Sin ellos las demás pruebas no demuestran nada: si el ataque no funcionara aquí, las pruebas de aislamiento podrían
// pasar por casualidad. Corre en un esquema aparte `ingenuo`, con su propia cuenta, sin tocar el esquema `labden`.
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { urlComo } from '../../db/entorno.ts';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { valor } from './apoyo/comprobar.ts';

const A = 'a0000000-0000-4000-8000-000000000000';
const B = 'b0000000-0000-4000-8000-000000000000';
let base: BaseDePrueba;
let cliente: pg.Client;
const clave = randomBytes(24).toString('base64url');

beforeAll(async () => {
  base = await crearBase({ migrada: false });
  await base.admin.query(`CREATE ROLE ingenuo_app LOGIN PASSWORD '${clave}'`);
  await base.admin.query(`
    CREATE SCHEMA ingenuo;
    GRANT USAGE ON SCHEMA ingenuo TO ingenuo_app;
    GRANT CONNECT ON DATABASE ${base.nombre} TO ingenuo_app;
    CREATE TABLE ingenuo.ordenes (laboratorio_id uuid NOT NULL, folio text NOT NULL);
    CREATE TABLE ingenuo.sesiones (token text PRIMARY KEY, laboratorio_id uuid NOT NULL);
    ALTER TABLE ingenuo.ordenes ENABLE ROW LEVEL SECURITY;
    ALTER TABLE ingenuo.ordenes FORCE ROW LEVEL SECURITY;
    CREATE POLICY por_laboratorio ON ingenuo.ordenes TO ingenuo_app
      USING (laboratorio_id = nullif(current_setting('app.laboratorio_id', true), '')::uuid);
    GRANT SELECT ON ingenuo.ordenes TO ingenuo_app;
    GRANT SELECT, INSERT, UPDATE ON ingenuo.sesiones TO ingenuo_app;
    INSERT INTO ingenuo.ordenes VALUES ('${A}', 'A-1'), ('${B}', 'B-1');
    INSERT INTO ingenuo.sesiones VALUES ('tok-ana', '${A}');`);
  cliente = new pg.Client({ connectionString: urlComo(base.entorno.adminUrl, 'ingenuo_app', clave, base.nombre) });
  await cliente.connect();
});
afterAll(async () => {
  await cliente.end().catch(() => undefined);
  await base.admin.query('DROP OWNED BY ingenuo_app').catch(() => undefined);
  await base.admin.query('DROP ROLE IF EXISTS ingenuo_app').catch(() => undefined);
  await base.destruir();
});

describe('control del diseño ingenuo (el ataque debe funcionar)', () => {
  it('control 1 · en el diseño ingenuo, fijar la variable da acceso al laboratorio B (ataque funciona)', async () => {
    await cliente.query('BEGIN');
    try {
      await cliente.query("SELECT set_config('app.laboratorio_id', $1, true)", [A]);
      expect(await valor(cliente, "SELECT string_agg(folio, ',') FROM ingenuo.ordenes")).toBe('A-1');
      await cliente.query("SELECT set_config('app.laboratorio_id', $1, true)", [B]);
      expect(await valor(cliente, "SELECT string_agg(folio, ',') FROM ingenuo.ordenes")).toBe('B-1');
    } finally {
      await cliente.query('ROLLBACK');
    }
  });

  it('control 2 · en el diseño ingenuo, la aplicación puede mover su sesión al laboratorio B (ataque B1 funciona)', async () => {
    const r = await cliente.query("UPDATE ingenuo.sesiones SET laboratorio_id = $1 WHERE token = 'tok-ana'", [B]);
    expect(r.rowCount).toBe(1);
  });
});
