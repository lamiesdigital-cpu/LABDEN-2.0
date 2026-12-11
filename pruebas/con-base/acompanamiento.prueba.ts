// Comprobaciones 42 a 59 de la prueba de concepto de ADR-0002: el modo acompañamiento es solo lectura impuesto por la
// base (GEN-110, GEN-111, GEN-014, GEN-103), el token no sobrevive a su transacción (C1), la baja corta al instante (C2)
// y la hora la pone la base. Cambios al portar: el acompañamiento registra con `registrar_evento` y se exige `pasado`.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { cerosFilas, contar, filas, rechaza, valor } from './apoyo/comprobar.ts';
import { abrirSesion, ID, sembrarMundo, sembrarTipoDePrueba } from './apoyo/escenario.ts';

let base: BaseDePrueba;
const app = <T>(token: string, fn: (c: import('pg').Client) => Promise<T>) => base.conSesion(token, 'labden_app', fn);
const bitacora = (sql: string, params: unknown[] = []) =>
  base.transaccion('labden_respaldo', (c) => filas(c, sql, params));

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await sembrarTipoDePrueba(base);
  await abrirSesion(base, 'tok-ana', { persona: ID.ana, laboratorio: ID.labA });
  await abrirSesion(base, 'tok-ana-vencida', { persona: ID.ana, laboratorio: ID.labA, vence: '-1 minute' });
  await abrirSesion(base, 'tok-oscar-acomp', {
    persona: ID.oscar,
    laboratorio: ID.labA,
    estado: 'pasado',
    modo: 'acompanamiento',
  });
  await abrirSesion(base, 'tok-oscar-vencido', {
    persona: ID.oscar,
    laboratorio: ID.labA,
    estado: 'pasado',
    modo: 'acompanamiento',
    modoVence: '-1 minute',
  });
});
afterAll(async () => {
  await base.destruir();
});

describe('POC 5. acompañamiento: solo lectura impuesto por la base (GEN-110, GEN-111, GEN-014, GEN-103)', () => {
  it('POC 42 · GEN-110 el operador en acompañamiento ve las órdenes de A', () =>
    app('tok-oscar-acomp', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes')).toBeGreaterThan(0);
    }));

  it('POC 43 · GEN-110 acompañamiento: no ve las de B', () =>
    app('tok-oscar-acomp', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes WHERE laboratorio_id = $1', [ID.labB])).toBe(0);
    }));

  it('POC 44 · GEN-110 acompañamiento: no puede crear órdenes', () =>
    app('tok-oscar-acomp', (c) =>
      rechaza(
        c,
        "INSERT INTO labden_prueba.ordenes (laboratorio_id, folio, descripcion) VALUES ($1, 'A-9', 'x')",
        [ID.labA],
        '42501',
      ),
    ));

  it('POC 45 · GEN-110 acompañamiento: no puede cambiar órdenes', () =>
    app('tok-oscar-acomp', (c) => cerosFilas(c, "UPDATE labden_prueba.ordenes SET descripcion = 'x'")));

  it('POC 46 · GEN-110 acompañamiento: no puede borrar órdenes', () =>
    app('tok-oscar-acomp', (c) => cerosFilas(c, 'DELETE FROM labden_prueba.ordenes')));

  it('POC 47 · GEN-110 acompañamiento: no puede crear pagos', () =>
    app('tok-oscar-acomp', (c) =>
      rechaza(
        c,
        'INSERT INTO labden_prueba.pagos (laboratorio_id, orden_id, importe) VALUES ($1, $2, 10.00)',
        [ID.labA, ID.ordenA],
        '42501',
      ),
    ));

  it('POC 48 · GEN-111 acompañamiento: cada consulta sí queda en la bitácora, firmada por el operador y con modo acompañamiento', async () => {
    await app('tok-oscar-acomp', (c) =>
      c.query('SELECT labden.registrar_evento(\'prueba_consulta\', NULL, NULL, \'{"campo": "ordenes"}\')'),
    );
    const f = await bitacora(
      "SELECT laboratorio_id, autor_persona_id, es_operador, modo, autor_relacion_id FROM labden.bitacora WHERE accion = 'prueba_consulta'",
    );
    expect(f).toEqual([
      {
        laboratorio_id: ID.labA,
        autor_persona_id: ID.oscar,
        es_operador: true,
        modo: 'acompanamiento',
        autor_relacion_id: null,
      },
    ]);
  });

  it('POC 49 · AUD-001 acompañamiento: la bitácora no se puede firmar a nombre de otra persona (la función no recibe persona)', () =>
    app('tok-oscar-acomp', async (c) => {
      await rechaza(
        c,
        "SELECT labden.registrar_evento('prueba_consulta', NULL, NULL, '{}', $1::uuid)",
        [ID.ana],
        '42883',
      );
      await rechaza(
        c,
        "INSERT INTO labden.bitacora (laboratorio_id, autor_persona_id, es_operador, modo, accion) VALUES ($1, $2, false, 'normal', 'prueba_consulta')",
        [ID.labA, ID.ana],
        '42501',
      );
    }));

  it('POC 50 · AUD-003 la bitácora no se puede borrar', () =>
    app('tok-oscar-acomp', async (c) => {
      await rechaza(c, 'DELETE FROM labden.bitacora', [], '42501');
      await rechaza(c, 'TRUNCATE labden.bitacora', [], '42501');
    }));

  it('POC 51 · GEN-110 acompañamiento vencido: no ve nada', () =>
    app('tok-oscar-vencido', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes')).toBe(0);
    }));

  it('POC 52 · GEN-110 C7: en acompañamiento ninguna función de la aplicación cambia datos del laboratorio, salvo la bitácora', () =>
    app('tok-oscar-acomp', async (c) => {
      const antes = [
        await contar(c, 'SELECT 1 FROM labden_prueba.ordenes'),
        await contar(c, 'SELECT 1 FROM labden_prueba.pagos'),
        await contar(c, 'SELECT 1 FROM labden.laboratorios'),
        await contar(c, 'SELECT 1 FROM labden.persona_laboratorio'),
      ];
      // Las únicas funciones de la aplicación que escriben: mover el último uso y registrar en la bitácora.
      await c.query('SELECT labden.tocar_sesion()');
      await c.query("SELECT labden.registrar_evento('prueba_consulta', NULL, NULL, '{}')");
      const despues = [
        await contar(c, 'SELECT 1 FROM labden_prueba.ordenes'),
        await contar(c, 'SELECT 1 FROM labden_prueba.pagos'),
        await contar(c, 'SELECT 1 FROM labden.laboratorios'),
        await contar(c, 'SELECT 1 FROM labden.persona_laboratorio'),
      ];
      expect(despues).toEqual(antes);
    }));

  it('POC 53 · GEN-037 sesión normal vencida: no ve nada', () =>
    app('tok-ana-vencida', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes')).toBe(0);
    }));

  it('POC 54 · GEN-110 el inicio de cada acompañamiento quedó en la bitácora por la propia base, con su vencimiento (D-AUD-11)', async () => {
    const f = await bitacora(
      "SELECT laboratorio_id, autor_persona_id, es_operador, modo, detalle FROM labden.bitacora WHERE accion = 'acompanamiento_inicio'",
    );
    expect(f).toHaveLength(2);
    for (const x of f) {
      expect([x['laboratorio_id'], x['autor_persona_id'], x['es_operador'], x['modo']]).toEqual([
        ID.labA,
        ID.oscar,
        true,
        'acompanamiento',
      ]);
      expect(Object.keys(x['detalle'] as object)).toEqual(['vence']);
    }
  });

  it('POC 55 · GEN-014 C2: Ana dada de baja ya no ve nada con su sesión abierta', async () => {
    await base.admin.query(
      "UPDATE labden.persona_laboratorio SET estado = 'baja' WHERE persona_id = $1 AND laboratorio_id = $2",
      [ID.ana, ID.labA],
    );
    await app('tok-ana', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes')).toBe(0);
    });
    await base.admin.query(
      "UPDATE labden.persona_laboratorio SET estado = 'activa' WHERE persona_id = $1 AND laboratorio_id = $2",
      [ID.ana, ID.labA],
    );
    await app('tok-ana', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes')).toBeGreaterThan(0);
    });
  });

  it('POC 56 · GEN-103 la aplicación no puede crear tablas', () =>
    app('tok-ana', (c) => rechaza(c, 'CREATE TABLE labden.intrusa (x int)', [], '42501')));

  it('POC 57 · GEN-103 la aplicación no puede crear tablas temporales', () =>
    app('tok-ana', (c) => rechaza(c, 'CREATE TEMP TABLE intrusa (x int)', [], '42501')));

  it('POC 58 · AUD-002 la aplicación no puede poner la hora de la bitácora: la pone la base', () =>
    app('tok-ana', async (c) => {
      await rechaza(
        c,
        "INSERT INTO labden.bitacora (laboratorio_id, autor_persona_id, es_operador, modo, accion, creada_en) VALUES ($1, $2, false, 'normal', 'prueba_consulta', '2000-01-01')",
        [ID.labA, ID.ana],
        '42501',
      );
      await c.query("SELECT labden.registrar_evento('prueba_consulta', NULL, NULL, '{}')");
    }).then(async () => {
      const f = await bitacora(
        "SELECT creada_en > now() - interval '1 minute' AS reciente FROM labden.bitacora WHERE accion = 'prueba_consulta' AND autor_persona_id = $1",
        [ID.ana],
      );
      expect(f).toEqual([{ reciente: true }]);
    }));

  it('POC 59 · ADR-0002 C1 el token no sobrevive a su transacción', async () => {
    await app('tok-ana', async (c) => {
      expect(await valor(c, "SELECT current_setting('app.sesion', true)")).toBe('tok-ana');
    });
    await base.transaccion('labden_app', async (c) => {
      expect(await valor<string | null>(c, "SELECT current_setting('app.sesion', true)")).toBeFalsy();
    });
  });
});
