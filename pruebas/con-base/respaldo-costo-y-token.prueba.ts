// Respaldo, costo y el token del lado del servidor (comprobaciones 82 a 84 y las cinco del script de la prueba de
// concepto, con el controlador real `pg` y no `psql`): C1 (el token enlazado no aparece en pg_stat_activity ni en el
// registro del servidor, y el control muestra que la fuga sí se vería), C4 (`pg_dump` con y sin
// --enable-row-security, tabla por tabla) y el costo de la política (ADR-0002, pieza 7 y C1, C4).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, filas, rechaza, valor } from './apoyo/comprobar.ts';
import { abrirSesion, ID, sembrarMundo } from './apoyo/escenario.ts';
import { ajustarServidor, pgDump, registroDelServidor, restablecerServidor } from './apoyo/servidor.ts';

let base: BaseDePrueba;
const AJUSTES = ['log_statement', 'log_parameter_max_length', 'log_parameter_max_length_on_error'];

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await abrirSesion(base, 'tok-ana', { persona: ID.ana, laboratorio: ID.labA });
});
afterAll(async () => {
  await restablecerServidor(base.admin, AJUSTES).catch(() => undefined);
  await base.destruir();
});

describe('POC 8. respaldo: lee todo, no escribe (ADR-0002 pieza 7)', () => {
  it('POC 82 · ADR-0002 respaldo: lee las órdenes de todos los laboratorios', async () => {
    await base.transaccion('labden_respaldo', async (c) => {
      expect(await valor(c, 'SELECT count(DISTINCT laboratorio_id) FROM labden_prueba.ordenes')).toBe('2');
    });
  });

  it('POC 83 · ADR-0002 respaldo: no puede escribir', async () => {
    await base.transaccion('labden_respaldo', async (c) => {
      await rechaza(c, 'DELETE FROM labden_prueba.ordenes', [], '42501');
      await rechaza(c, "UPDATE labden_prueba.ordenes SET descripcion = 'x'", [], '42501');
      await rechaza(c, 'DELETE FROM labden.sesiones', [], '42501');
    });
  });
});

describe('POC 9. costo: la política calcula el laboratorio una sola vez por consulta (ADR-0002, costo medido)', () => {
  it('POC 84 · ADR-0002 la función se evalúa una vez por consulta de 200,002 filas (se cuentan llamadas, no milisegundos)', async () => {
    await base.admin.query(
      `INSERT INTO labden_prueba.ordenes (laboratorio_id, id, folio, descripcion)
       SELECT CASE WHEN g % 2 = 0 THEN $1::uuid ELSE $2::uuid END, gen_random_uuid(), 'M-' || g, 'masiva'
       FROM generate_series(1, 200000) g`,
      [ID.labA, ID.labB],
    );
    await base.admin.query('ANALYZE labden_prueba.ordenes');
    // `track_functions` solo lo cambia un superusuario: se fija para la base y la conexión de la aplicación es nueva.
    await base.admin.query(`ALTER DATABASE ${base.nombre} SET track_functions = 'all'`);
    const c = await base.cliente('labden_app');
    await c.query('BEGIN');
    try {
      await c.query("SELECT set_config('app.sesion', $1, true)", ['tok-ana']);
      expect(await valor(c, 'SELECT count(*) FROM labden_prueba.ordenes')).toBe('100001');
      const llamadas = await filas<{ funcname: string; calls: string }>(
        c,
        "SELECT funcname, calls FROM pg_stat_xact_user_functions WHERE funcname = 'laboratorio_actual'",
      );
      expect(llamadas).toEqual([{ funcname: 'laboratorio_actual', calls: '1' }]);
    } finally {
      await c.query('ROLLBACK');
    }
  });
});

describe('C1 con el controlador real: el token enlazado no sale de su transacción', () => {
  it('POC sh1 · ADR-0002 C1: con el token como parámetro, otra conexión de la aplicación no lo ve en pg_stat_activity', async () => {
    const larga = await base.cliente('labden_app');
    const otra = await base.cliente('labden_app');
    const corre = larga.query({
      text: 'SELECT set_config($2, $1, true), pg_sleep(3)',
      values: ['tok-secreto-c1', 'app.sesion'],
    });
    await new Promise((r) => setTimeout(r, 1000));
    const visto = await contar(
      otra,
      "SELECT 1 FROM pg_stat_activity WHERE query LIKE '%set_config%' AND query NOT LIKE '%pg_stat_activity%'",
    );
    const fuga = await contar(
      otra,
      "SELECT 1 FROM pg_stat_activity WHERE query LIKE '%tok-secreto-c1%' AND query NOT LIKE '%pg_stat_activity%'",
    );
    await corre;
    expect(visto).toBe(1);
    expect(fuga).toBe(0);
  });

  it('POC sh4 · ADR-0002 C1 (control): con el token escrito en el texto de la consulta, la otra conexión sí lo ve', async () => {
    const larga = await base.cliente('labden_app');
    const otra = await base.cliente('labden_app');
    const corre = larga.query("SELECT set_config('app.sesion', 'tok-escrito-c1', true), pg_sleep(3)");
    await new Promise((r) => setTimeout(r, 1000));
    const fuga = await contar(
      otra,
      "SELECT 1 FROM pg_stat_activity WHERE query LIKE '%tok-escrito-c1%' AND query NOT LIKE '%pg_stat_activity%'",
    );
    await corre;
    expect(fuga).toBe(1);
  });

  it('POC sh5 · ADR-0002 C1 (registros): con todo registrado, el token enlazado no aparece en el registro de la base', async () => {
    await ajustarServidor(base.admin, {
      log_statement: 'all',
      log_parameter_max_length: '0',
      log_parameter_max_length_on_error: '0',
    });
    const c = await base.cliente('labden_app');
    await c.query({ text: 'SELECT set_config($2, $1, true)', values: ['tok-registro-c1', 'app.sesion'] });
    await c.query("SELECT 'control-registro-c1'");
    await new Promise((r) => setTimeout(r, 1000));
    const registro = registroDelServidor(base.entorno);
    expect(registro).toContain('control-registro-c1');
    expect(registro).not.toContain('tok-registro-c1');
    await restablecerServidor(base.admin, AJUSTES);
    const f = await filas<{ name: string; setting: string }>(
      base.admin,
      `SELECT name, setting FROM pg_settings WHERE name IN ('log_statement', 'log_parameter_max_length')`,
    );
    expect(Object.fromEntries(f.map((x) => [x.name, x.setting]))).toEqual({
      log_statement: 'none',
      log_parameter_max_length: '-1',
    });
  });
});

describe('C4: respaldo lógico con pg_dump (ADR-0002 pieza 7, riesgo C4)', () => {
  it('POC sh2 · ADR-0002 C4: sin --enable-row-security, pg_dump se niega (no respalda a medias en silencio)', () => {
    const r = pgDump(base.entorno, base.nombre, 'labden_respaldo', []);
    expect(r.estado).not.toBe(0);
    expect(r.error).toMatch(/row-level security|row security/i);
  });

  it('POC sh3 · ADR-0002 C4: con --enable-row-security, labden_respaldo respalda todas las filas de cada tabla de labden', async () => {
    const r = pgDump(base.entorno, base.nombre, 'labden_respaldo', ['--enable-row-security']);
    expect(r.estado, r.error).toBe(0);
    const copiadas = new Map<string, number>();
    let actual: string | undefined;
    for (const linea of r.salida.split('\n')) {
      const m = /^COPY (labden\.\S+) \(/.exec(linea);
      if (m) {
        actual = m[1];
        copiadas.set(actual ?? '', 0);
      } else if (linea === '\\.') actual = undefined;
      else if (actual !== undefined) copiadas.set(actual, (copiadas.get(actual) ?? 0) + 1);
    }
    const tablas = await filas<{ relname: string }>(
      base.admin,
      "SELECT relname FROM pg_class WHERE relnamespace = 'labden'::regnamespace AND relkind = 'r' ORDER BY relname",
    );
    expect(tablas.length).toBeGreaterThan(15);
    for (const { relname } of tablas) {
      const esperado = await contar(base.admin, `SELECT 1 FROM labden.${relname}`);
      // Una tabla sin política de lectura para labden_respaldo se respaldaría con cero filas y sin error (C4).
      expect(copiadas.get(`labden.${relname}`), `filas respaldadas de labden.${relname}`).toBe(esperado);
    }
    expect(copiadas.get('labden.laboratorios')).toBe(2);
  });
});
