// PLANTILLA (prueba constitucional): TODA tabla con columna de cliente debe tener RLS activa (y forzada en Postgres
// propio) con políticas SELECT/USING e INSERT/WITH CHECK. Se descubre sola desde pg_catalog: si una migración futura
// agrega la columna sin RLS, esta prueba la tumba. Se salta sola si no hay base real.
// Basada en admisioncrm (tests/constitutional/rls-coverage.invariant.test.ts).
// Al copiarla: ajustar COLUMNA_CLIENTE, EXIGIR_FORCE y cómo se obtiene la conexión.
import { describe, it, expect, afterAll } from 'vitest';
import pg from 'pg';

const COLUMNA_CLIENTE = 'tenant_id'; // laboratory_id, tenant_id, user_id…
const EXIGIR_FORCE = true; // false en Supabase si el proyecto no usa FORCE
const URL_BASE = process.env.DATABASE_URL;
const HAY_BASE_REAL = Boolean(URL_BASE) && !URL_BASE!.includes('relleno');

describe.skipIf(!HAY_BASE_REAL)('constitucional: cobertura de RLS en tablas con cliente (Postgres real)', () => {
  const cliente = new pg.Client({ connectionString: URL_BASE });

  it(`toda tabla con ${COLUMNA_CLIENTE} tiene RLS y políticas USING y WITH CHECK`, async () => {
    await cliente.connect();
    const r = await cliente.query<{
      tabla: string;
      rls: boolean;
      forzada: boolean;
      tiene_using: boolean;
      tiene_check: boolean;
    }>(
      `select c.relname as tabla, c.relrowsecurity as rls, c.relforcerowsecurity as forzada,
              exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname
                       and p.cmd in ('SELECT', 'ALL') and p.qual is not null) as tiene_using,
              exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname
                       and p.cmd in ('INSERT', 'ALL') and p.with_check is not null) as tiene_check
         from pg_class c
         join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
        where c.relkind = 'r'
          and exists (select 1 from information_schema.columns col
                       where col.table_schema = 'public' and col.table_name = c.relname
                         and col.column_name = $1)`,
      [COLUMNA_CLIENTE],
    );
    // Sin tablas descubiertas la prueba pasaría en vacío: se exige al menos una.
    expect(r.rowCount, `debe descubrir al menos una tabla con ${COLUMNA_CLIENTE}`).toBeGreaterThan(0);
    for (const t of r.rows) {
      expect(t.rls, `${t.tabla}: RLS debe estar activa`).toBe(true);
      if (EXIGIR_FORCE) expect(t.forzada, `${t.tabla}: RLS debe estar forzada`).toBe(true);
      expect(t.tiene_using, `${t.tabla}: falta política SELECT|ALL con USING`).toBe(true);
      expect(t.tiene_check, `${t.tabla}: falta política INSERT|ALL con WITH CHECK`).toBe(true);
    }
  });

  it('el rol de la app no es superusuario ni salta RLS', async () => {
    const r = await cliente.query<{ rolsuper: boolean; rolbypassrls: boolean }>(
      'select rolsuper, rolbypassrls from pg_roles where rolname = current_user',
    );
    expect(r.rows[0]?.rolsuper).toBe(false);
    expect(r.rows[0]?.rolbypassrls).toBe(false);
  });

  afterAll(async () => {
    await cliente.end();
  });
});
