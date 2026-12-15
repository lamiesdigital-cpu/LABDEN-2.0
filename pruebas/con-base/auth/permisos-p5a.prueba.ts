// Pruebas 28 y 29 del plan de P5 (Q10; A9 y A10; AGENTS.md §4): la migración 0012 cambia los permisos **solo** en
// `intentos` (para labden_auth, por columna) y en `mis_laboratorios()` (ejecutable por labden_auth, D-P5-3), agrega la
// columna `turno_hasta` (T6b) y los eventos de la cuenta de T12; labden_app no gana nada. La comparación completa con
// el catálogo la hace la matriz (matriz-permisos.prueba.ts y dos-caminos.prueba.ts, por los dos caminos).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { rechaza, valor } from '../apoyo/comprobar.ts';

let base: BaseDePrueba;
beforeAll(async () => {
  base = await crearBase();
});
afterAll(async () => {
  await base.destruir();
});

const EVENTOS_DE_P5 = [
  'entrada',
  'entrada_fallida',
  'salida',
  'salida_de_todos',
  'contrasena_cambiada',
  'contrasena_recuperada',
  'enlace_usado',
  'cierre_por_reutilizacion',
  'contrasena_sin_revision_de_filtradas',
];

async function privilegios(tabla: string, cuenta: string) {
  const r = await base.admin.query<{ tipo: string; columna: string | null }>(
    `SELECT a.privilege_type AS tipo, NULL AS columna
       FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
      WHERE c.oid = $1::regclass AND a.grantee = $2::regrole
     UNION ALL
     SELECT a.privilege_type, t.attname::text
       FROM pg_attribute t, aclexplode(t.attacl) a
      WHERE t.attrelid = $1::regclass AND a.grantee = $2::regrole
      ORDER BY 2 NULLS FIRST, 1`,
    [tabla, cuenta],
  );
  return r.rows.map((f) => (f.columna ? `${f.tipo}(${f.columna})` : f.tipo));
}

describe('prueba 28: permisos de 0012', () => {
  it('Q10 labden_auth: SELECT, INSERT y DELETE en intentos, y UPDATE solo de fallos, espera_hasta, turno_hasta y vence', async () => {
    expect(await privilegios('labden.intentos', 'labden_auth')).toEqual([
      'DELETE',
      'INSERT',
      'SELECT',
      'UPDATE(espera_hasta)',
      'UPDATE(fallos)',
      'UPDATE(turno_hasta)',
      'UPDATE(vence)',
    ]);
  });

  it('Q10 labden_app sigue sin ningún privilegio en intentos', async () => {
    expect(await privilegios('labden.intentos', 'labden_app')).toEqual([]);
  });

  it('T6b turno_hasta existe, es timestamptz y anulable', async () => {
    const r = await base.admin.query<{ tipo: string; nulo: boolean }>(
      `SELECT format_type(atttypid, atttypmod) AS tipo, NOT attnotnull AS nulo FROM pg_attribute
        WHERE attrelid = 'labden.intentos'::regclass AND attname = 'turno_hasta' AND NOT attisdropped`,
    );
    expect(r.rows).toEqual([{ tipo: 'timestamp with time zone', nulo: true }]);
  });

  it('T6 labden_auth hace la reserva atómica con INSERT … ON CONFLICT DO UPDATE y no toca la llave', async () => {
    await base.transaccion('labden_auth', async (c) => {
      const sql = `INSERT INTO labden.intentos AS i (accion, tipo_clave, clave_hash, fallos, vence)
                   VALUES ('entrar', 'origen', '\\x0a', 1, clock_timestamp() + interval '15 minutes')
                   ON CONFLICT (accion, tipo_clave, clave_hash) DO UPDATE SET fallos = i.fallos + 1
                   WHERE i.espera_hasta IS NULL OR i.espera_hasta <= clock_timestamp()
                   RETURNING fallos`;
      await c.query(sql);
      const r = await c.query<{ fallos: number }>(sql);
      expect(r.rows[0]?.fallos).toBe(2);
      await rechaza(c, "UPDATE labden.intentos SET clave_hash = '\\x0b'", [], '42501');
      await rechaza(c, "UPDATE labden.intentos SET accion = 'otra'", [], '42501');
    });
  });

  it('D-P5-3 mis_laboratorios() la ejecutan labden_app y labden_auth, nadie más', async () => {
    const r = await base.admin.query<{ cuenta: string }>(
      `SELECT r.rolname AS cuenta FROM pg_proc p, aclexplode(p.proacl) a JOIN pg_roles r ON r.oid = a.grantee
        WHERE p.oid = 'labden.mis_laboratorios()'::regprocedure AND a.privilege_type = 'EXECUTE'
          AND r.rolname <> 'labden_funciones' ORDER BY 1`,
    );
    expect(r.rows.map((f) => f.cuenta)).toEqual(['labden_app', 'labden_auth']);
  });

  it('T12 los eventos de la cuenta de P5 están en la lista cerrada', async () => {
    for (const codigo of EVENTOS_DE_P5) {
      expect(
        await valor<boolean>(base.admin, 'SELECT EXISTS (SELECT 1 FROM labden.eventos_cuenta WHERE codigo = $1)', [
          codigo,
        ]),
        codigo,
      ).toBe(true);
    }
  });
});

describe('prueba 29: 0012 aplica desde cero', () => {
  it('AGENTS.md §4 la base migrada desde cero registra 0012', async () => {
    const r = await base.admin.query<{ n: string }>(
      'SELECT count(*) AS n FROM labden.migraciones_aplicadas WHERE numero = 12',
    );
    expect(Number(r.rows[0]?.n)).toBe(1);
  });
});
