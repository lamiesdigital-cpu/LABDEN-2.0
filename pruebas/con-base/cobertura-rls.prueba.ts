// Cobertura de la seguridad por filas, por catálogo (A9; plan de P3, 8.2; adaptada de pruebas/plantillas/rls-cobertura):
// descubre cada tabla con la columna `laboratorio_id` en `labden` y `labden_prueba` y falla si alguna no tiene fábrica.
// Las políticas que importan son las de `labden_app` y `labden_respaldo`; las de `labden_funciones` las prueban sus funciones.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { cerosFilas, contar, filas, rechaza, valor } from './apoyo/comprobar.ts';
import { abrirSesion, ID, sembrarMundo } from './apoyo/escenario.ts';
import { EXCEPCIONES_SIN_APP, FABRICAS } from './apoyo/fabricas.ts';
import { darRol, instanciarRoles } from './apoyo/permisos.ts';

let base: BaseDePrueba;
let tablas: string[] = [];
const app = <T>(token: string, fn: (c: import('pg').Client) => Promise<T>) => base.conSesion(token, 'labden_app', fn);
const ACCIONES = ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] as const;

/** ¿Tiene `labden_app` ese privilegio sobre la tabla, completo o en alguna columna? (DELETE no existe por columna). */
async function tienePrivilegio(tabla: string, privilegio: string): Promise<boolean> {
  const porColumna =
    privilegio === 'DELETE' || privilegio === 'TRUNCATE' || privilegio === 'TRIGGER'
      ? ''
      : ` OR has_any_column_privilege('labden_app', $1::regclass, $2)`;
  return valor<boolean>(base.admin, `SELECT has_table_privilege('labden_app', $1::regclass, $2)${porColumna}`, [
    tabla,
    privilegio,
  ]);
}

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await base.admin.query(
    `INSERT INTO labden_prueba.pagos (laboratorio_id, orden_id, importe) VALUES ($1, $3, 10.00), ($2, $4, 20.00)`,
    [ID.labA, ID.labB, ID.ordenA, ID.ordenB],
  );
  // Ana es Administradora en A para leer la bitácora (P3b): una fila en cada laboratorio.
  await instanciarRoles(base, ID.labA);
  await darRol(base, ID.labA, ID.ana, 'administrador');
  await base.admin.query(
    `INSERT INTO labden.bitacora (laboratorio_id, autor_persona_id, es_operador, modo, accion)
     VALUES ($1, $3, false, 'normal', 'sesion_laboratorio_elegida'), ($2, $4, false, 'normal', 'sesion_laboratorio_elegida')`,
    [ID.labA, ID.labB, ID.ana, ID.beto],
  );
  await abrirSesion(base, 'cob-ana', { persona: ID.ana, laboratorio: ID.labA });
  await abrirSesion(base, 'cob-oscar', {
    persona: ID.oscar,
    laboratorio: ID.labA,
    estado: 'pasado',
    modo: 'acompanamiento',
  });
  const r = await filas<{ tabla: string }>(
    base.admin,
    `SELECT format('%s.%s', n.nspname, c.relname) AS tabla
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'laboratorio_id' AND NOT a.attisdropped
      WHERE n.nspname IN ('labden', 'labden_prueba') AND c.relkind = 'r' ORDER BY 1`,
  );
  tablas = r.map((x) => x.tabla);
});
afterAll(async () => {
  await base.destruir();
});

const conRls = () => tablas.filter((t) => !(EXCEPCIONES_SIN_APP as readonly string[]).includes(t));

describe('A9: cobertura de la seguridad por filas', () => {
  it('descubre las tablas con laboratorio_id y cada una tiene fábrica o está en la lista cerrada de excepciones', () => {
    expect(tablas.length).toBeGreaterThanOrEqual(6);
    for (const t of tablas) {
      const conocida = t in FABRICAS || (EXCEPCIONES_SIN_APP as readonly string[]).includes(t);
      expect(conocida, `${t}: tabla con laboratorio_id sin fábrica ni excepción (agrégala en apoyo/fabricas.ts)`).toBe(
        true,
      );
    }
    for (const t of [...Object.keys(FABRICAS), ...EXCEPCIONES_SIN_APP]) {
      expect(tablas, `${t} está en las fábricas pero no tiene laboratorio_id`).toContain(t);
    }
  });

  it('GEN-100 cada tabla con seguridad por filas la tiene activa y forzada', async () => {
    for (const t of conRls()) {
      const r = await filas<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
        base.admin,
        'SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE oid = $1::regclass',
        [t],
      );
      expect(r[0], t).toEqual({ relrowsecurity: true, relforcerowsecurity: true });
    }
  });

  it('GEN-100 lo que la aplicación puede hacer sobre cada tabla es exactamente lo que dice su fábrica', async () => {
    for (const t of conRls()) {
      for (const accion of ACCIONES) {
        const tiene = await tienePrivilegio(t, accion);
        expect(tiene, `${t} ${accion}`).toBe(FABRICAS[t]?.app[accion]);
      }
    }
  });

  it('GEN-100 cada acción de la aplicación tiene su política: con USING y, al escribir, con WITH CHECK', async () => {
    for (const t of conRls()) {
      const [esquema, tabla] = t.split('.');
      const politicas = await filas<{ cmd: string; qual: string | null; with_check: string | null; roles: string[] }>(
        base.admin,
        'SELECT cmd, qual, with_check, roles::text[] AS roles FROM pg_policies WHERE schemaname = $1 AND tablename = $2',
        [esquema, tabla],
      );
      for (const accion of ACCIONES) {
        if (!FABRICAS[t]?.app[accion]) continue;
        const delApp = politicas.filter((p) => p.roles.includes('labden_app') && (p.cmd === accion || p.cmd === 'ALL'));
        expect(delApp.length, `${t}: falta política de labden_app para ${accion}`).toBeGreaterThan(0);
        if (accion !== 'INSERT')
          expect(
            delApp.some((p) => p.qual !== null),
            `${t} ${accion}: sin USING`,
          ).toBe(true);
        if (accion === 'INSERT' || accion === 'UPDATE') {
          expect(
            delApp.some((p) => p.with_check !== null),
            `${t} ${accion}: sin WITH CHECK`,
          ).toBe(true);
        }
      }
      // La aplicación nunca tiene una política de una acción que no usa: sería permiso sin dueño.
      for (const accion of ACCIONES) {
        if (FABRICAS[t]?.app[accion]) continue;
        const sobra = politicas.filter((p) => p.roles.includes('labden_app') && (p.cmd === accion || p.cmd === 'ALL'));
        expect(sobra, `${t}: política de labden_app para ${accion}, que la aplicación no usa`).toEqual([]);
      }
    }
  });

  it('C4 existe respaldo_lee en cada tabla con seguridad por filas', async () => {
    for (const t of conRls()) {
      const [esquema, tabla] = t.split('.');
      const r = await filas<{ cmd: string; qual: string; roles: string[] }>(
        base.admin,
        "SELECT cmd, qual, roles::text[] AS roles FROM pg_policies WHERE schemaname = $1 AND tablename = $2 AND policyname = 'respaldo_lee'",
        [esquema, tabla],
      );
      expect(r, t).toEqual([{ cmd: 'SELECT', qual: 'true', roles: ['labden_respaldo'] }]);
    }
  });

  it('GEN-004 toda unicidad (la llave primaria incluida) lleva laboratorio_id', async () => {
    for (const t of conRls()) {
      const r = await filas<{ nombre: string; con_laboratorio: boolean }>(
        base.admin,
        `SELECT i.indexrelid::regclass::text AS nombre,
                EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = i.indrelid AND a.attname = 'laboratorio_id'
                           AND a.attnum = ANY (i.indkey::int2[])) AS con_laboratorio
           FROM pg_index i WHERE i.indrelid = $1::regclass AND i.indisunique`,
        [t],
      );
      expect(r.length, `${t}: sin llave primaria`).toBeGreaterThan(0);
      for (const x of r) expect(x.con_laboratorio, `${t}: ${x.nombre} no incluye laboratorio_id`).toBe(true);
    }
  });

  it('GEN-100 desde el laboratorio A la aplicación ve cero filas del B, en cada tabla que lee', async () => {
    for (const t of conRls()) {
      if (!FABRICAS[t]?.app.SELECT) continue;
      await app('cob-ana', async (c) => {
        expect(await contar(c, `SELECT 1 FROM ${t}`), `${t}: sin filas propias`).toBeGreaterThan(0);
        expect(await contar(c, `SELECT 1 FROM ${t} WHERE laboratorio_id <> $1`, [ID.labA]), t).toBe(0);
      });
    }
  });

  it('GEN-100 no se inserta una fila del laboratorio B desde A, y las propias sí entran', async () => {
    for (const t of conRls()) {
      const f = FABRICAS[t];
      if (!f?.insertar) continue;
      await app('cob-ana', async (c) => {
        const ajena = f.insertar?.(ID.labB);
        const propia = f.insertar?.(ID.labA);
        if (!ajena || !propia) return;
        await rechaza(c, ajena.sql, ajena.params, ['42501', '23503']);
        await c.query(propia.sql, propia.params);
      });
    }
  });

  it('GEN-100 actualizar y borrar solo alcanza las filas del laboratorio propio', async () => {
    for (const t of conRls()) {
      const f = FABRICAS[t];
      for (const sql of [f?.actualizar, f?.borrar]) {
        if (!sql) continue;
        await app('cob-ana', async (c) => {
          await c.query('SAVEPOINT x');
          const r = await c.query(sql);
          await c.query('ROLLBACK TO SAVEPOINT x');
          expect(r.rowCount, `${t}: ${sql}`).toBeGreaterThan(0);
        });
      }
    }
    // Y después de escribir como A, B conserva todas sus filas (las lee el respaldo).
    expect(
      await base.transaccion('labden_respaldo', (c) =>
        contar(c, 'SELECT 1 FROM labden_prueba.ordenes WHERE laboratorio_id = $1', [ID.labB]),
      ),
    ).toBe(1);
  });

  it('GEN-110 en acompañamiento no se escribe en ninguna tabla con seguridad por filas', async () => {
    for (const t of conRls()) {
      const f = FABRICAS[t];
      await app('cob-oscar', async (c) => {
        if (f?.insertar) {
          const propia = f.insertar(ID.labA);
          await rechaza(c, propia.sql, propia.params, ['42501', '23503']);
        }
        if (f?.actualizar) await cerosFilas(c, f.actualizar);
        if (f?.borrar) await cerosFilas(c, f.borrar);
      });
    }
  });

  it('lista cerrada de excepciones: labden_app no tiene ningún privilegio, de tabla ni de columna, sobre ellas', async () => {
    for (const t of EXCEPCIONES_SIN_APP) {
      for (const accion of [...ACCIONES, 'REFERENCES', 'TRIGGER', 'TRUNCATE']) {
        const tiene = await tienePrivilegio(t, accion);
        expect(tiene, `${t} ${accion}`).toBe(false);
      }
    }
  });
});
