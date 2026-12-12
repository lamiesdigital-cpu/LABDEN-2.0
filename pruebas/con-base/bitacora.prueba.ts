// Bitácora del laboratorio (plan de P3, 6.3 y 8.2; GEN-120, GEN-121, AUD-001 a AUD-005, AUD-012, AUD-021, AUD-033, Q2, Q22):
// solo de agregar, escrita por la base con la persona, el modo y la hora de la sesión. La aplicación la lee solo con
// «consultar la bitácora» (P3b; su prueba está en permisos.prueba.ts). Las aserciones de lectura usan `labden_respaldo`.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, filas, rechaza } from './apoyo/comprobar.ts';
import { abrirSesion, ID, renovarSesion, sembrarMundo, sembrarTipoDePrueba } from './apoyo/escenario.ts';

let base: BaseDePrueba;
const app = <T>(token: string, fn: (c: import('pg').Client) => Promise<T>) => base.conSesion(token, 'labden_app', fn);
const leer = (sql: string, params: unknown[] = []) => base.transaccion('labden_respaldo', (c) => filas(c, sql, params));
const CUENTAS = ['labden_dueno', 'labden_app', 'labden_auth', 'labden_respaldo'] as const;

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await sembrarTipoDePrueba(base);
  await abrirSesion(base, 'b-ana', { persona: ID.ana, laboratorio: ID.labA });
  await base.admin.query(
    "INSERT INTO labden.bitacora (laboratorio_id, autor_persona_id, es_operador, modo, accion) VALUES ($1, $2, false, 'normal', 'prueba_consulta')",
    [ID.labA, ID.ana],
  );
});
afterAll(async () => {
  await base.destruir();
});

describe('solo de agregar (AUD-003)', () => {
  it('AUD-003 UPDATE, DELETE y TRUNCATE fallan con cada cuenta de servicio, el dueño incluido', async () => {
    for (const cuenta of CUENTAS) {
      for (const sentencia of [
        'UPDATE labden.bitacora SET modo = modo',
        'DELETE FROM labden.bitacora',
        'TRUNCATE labden.bitacora',
      ]) {
        await base.transaccion(cuenta, (c) => rechaza(c, sentencia, [], ['42501', '23514']));
      }
    }
    expect(await contar(base.admin, 'SELECT 1 FROM labden.bitacora')).toBeGreaterThan(0);
  });

  it('AUD-003 el dueño ya no tiene esos privilegios, y labden_funciones tampoco', async () => {
    for (const cuenta of ['labden_dueno', 'labden_funciones', 'labden_app', 'labden_auth', 'labden_respaldo']) {
      for (const privilegio of ['UPDATE', 'DELETE', 'TRUNCATE']) {
        const r = await filas<{ tiene: boolean }>(
          base.admin,
          'SELECT has_table_privilege($1, $2::regclass, $3) AS tiene',
          [cuenta, 'labden.bitacora', privilegio],
        );
        expect(r[0]?.tiene, `${cuenta} ${privilegio}`).toBe(false);
      }
    }
  });

  it('AUD-003 aunque alguien con todos los privilegios lo intente, el disparador lo rechaza', async () => {
    for (const sentencia of [
      'UPDATE labden.bitacora SET modo = modo',
      'DELETE FROM labden.bitacora',
      'TRUNCATE labden.bitacora',
    ]) {
      await base.transaccionAdmin((a) => rechaza(a, sentencia, [], ['42501', '23514']));
    }
  });

  it('AUD-003 ninguna función de labden hace UPDATE, DELETE ni TRUNCATE sobre la bitácora', async () => {
    const r = await filas<{ proname: string }>(
      base.admin,
      `SELECT proname FROM pg_proc WHERE pronamespace = 'labden'::regnamespace
         AND prosrc ~* '(update\\s+(only\\s+)?(labden\\.)?bitacora\\y|delete\\s+from\\s+(only\\s+)?(labden\\.)?bitacora\\y|truncate\\s+(table\\s+)?(labden\\.)?bitacora\\y)'`,
    );
    expect(r).toEqual([]);
  });

  it('AUD-003 ninguna llave foránea con borrado en cascada (ni de otro tipo que modifique filas) va hacia la bitácora ni sale de ella', async () => {
    const r = await filas(
      base.admin,
      `SELECT conname FROM pg_constraint WHERE contype = 'f'
         AND (confrelid = 'labden.bitacora'::regclass OR conrelid = 'labden.bitacora'::regclass)
         AND confdeltype IN ('c', 'n', 'd')`,
    );
    expect(r).toEqual([]);
  });
});

describe('registrar_evento: la base pone persona, laboratorio, modo, operador y hora (T12, AUD-001, AUD-002, AUD-033)', () => {
  it('AUD-001 la aplicación no inserta directo en la bitácora y, sin «consultar la bitácora», no ve ninguna fila (Q2)', async () => {
    await app('b-ana', async (c) => {
      await rechaza(
        c,
        "INSERT INTO labden.bitacora (laboratorio_id, autor_persona_id, es_operador, modo, accion) VALUES ($1, $2, false, 'normal', 'prueba_consulta')",
        [ID.labA, ID.ana],
        '42501',
      );
      // Ana no tiene ningún rol: la política la deja en cero filas (P3b abrió la lectura atada a `tiene_permiso`).
      expect(await contar(c, 'SELECT 1 FROM labden.bitacora')).toBe(0);
      await rechaza(c, 'SELECT autor_persona_id FROM labden.bitacora', [], '42501');
    });
    const sin = await filas<{ tiene: boolean }>(
      base.admin,
      "SELECT has_any_column_privilege('labden_app', 'labden.bitacora', 'INSERT,UPDATE,REFERENCES') AS tiene",
    );
    expect(sin[0]?.tiene).toBe(false);
  });

  it('AUD-001 AUD-002 AUD-033 el evento guarda la persona, la relación, el modo y la hora de la sesión; es_operador sale de la base', async () => {
    await app('b-ana', (c) =>
      c.query('SELECT labden.registrar_evento(\'prueba_consulta\', NULL, NULL, \'{"campo": "ordenes"}\')'),
    );
    const f = await leer(
      `SELECT laboratorio_id, autor_persona_id, autor_relacion_id IS NOT NULL AS con_relacion, es_operador, modo,
              creada_en > now() - interval '1 minute' AS reciente, detalle
       FROM labden.bitacora WHERE accion = 'prueba_consulta' AND detalle <> '{}'::jsonb`,
    );
    expect(f).toEqual([
      {
        laboratorio_id: ID.labA,
        autor_persona_id: ID.ana,
        con_relacion: true,
        es_operador: false,
        modo: 'normal',
        reciente: true,
        detalle: { campo: 'ordenes' },
      },
    ]);
  });

  it('AUD-001 forjar persona, laboratorio, modo u hora no sirve: la función no los recibe', async () => {
    await app('b-ana', async (c) => {
      await rechaza(
        c,
        "SELECT labden.registrar_evento('prueba_consulta', NULL, NULL, '{}', $1::uuid)",
        [ID.beto],
        '42883',
      );
      await rechaza(c, "SELECT labden.registrar_evento('prueba_consulta', NULL, NULL, '{}', now())", [], '42883');
      await rechaza(
        c,
        "SELECT labden.registrar_evento('prueba_consulta', NULL, NULL, '{}', 'acompanamiento')",
        [],
        '42883',
      );
    });
  });

  it('AUD-001 un tipo reservado a la base se rechaza, y también uno desconocido', async () => {
    await app('b-ana', async (c) => {
      await rechaza(c, "SELECT labden.registrar_evento('acompanamiento_inicio', NULL, NULL, '{}')", [], '42501');
      await rechaza(c, "SELECT labden.registrar_evento('sesion_laboratorio_elegida', NULL, NULL, '{}')", [], '42501');
      await rechaza(c, "SELECT labden.registrar_evento('no_existe', NULL, NULL, '{}')", [], '22023');
    });
  });

  it('AUD-005 una clave de detalle fuera de la lista del tipo se rechaza (sin correos, tokens ni IP), en la función y en la tabla', async () => {
    await app('b-ana', async (c) => {
      await rechaza(
        c,
        'SELECT labden.registrar_evento(\'prueba_consulta\', NULL, NULL, \'{"correo": "a@b.c"}\')',
        [],
        '22023',
      );
      await rechaza(c, "SELECT labden.registrar_evento('prueba_consulta', NULL, NULL, '[1]')", [], '22023');
    });
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        "INSERT INTO labden.bitacora (laboratorio_id, autor_persona_id, es_operador, modo, accion, detalle) VALUES ($1, $2, false, 'normal', 'prueba_consulta', '{\"ip\": \"1.2.3.4\"}')",
        [ID.labA, ID.ana],
        '23514',
      ),
    );
  });

  it('Q22 un sobre_id de otro laboratorio o inexistente se rechaza igual; el propio entra', async () => {
    const relacionBeto = (
      await filas<{ id: string }>(
        base.admin,
        'SELECT id FROM labden.persona_laboratorio WHERE persona_id = $1 AND laboratorio_id = $2',
        [ID.beto, ID.labB],
      )
    )[0]?.id;
    const relacionAna = (
      await filas<{ id: string }>(
        base.admin,
        'SELECT id FROM labden.persona_laboratorio WHERE persona_id = $1 AND laboratorio_id = $2',
        [ID.ana, ID.labA],
      )
    )[0]?.id;
    await app('b-ana', async (c) => {
      const errores: { code?: string; message?: string }[] = [];
      for (const id of [relacionBeto, '99999999-9999-4999-8999-999999999999']) {
        await c.query('SAVEPOINT s');
        try {
          await c.query("SELECT labden.registrar_evento('prueba_consulta', 'relacion', $1, '{}')", [id]);
          errores.push({});
        } catch (e) {
          errores.push(e as { code?: string; message?: string });
        }
        await c.query('ROLLBACK TO SAVEPOINT s');
      }
      expect(errores[0]?.code).toBe('P0002');
      expect(errores[1]?.code).toBe('P0002');
      expect(errores[0]?.message).toBe(errores[1]?.message);
      await c.query("SELECT labden.registrar_evento('prueba_consulta', 'relacion', $1, '{}')", [relacionAna]);
      // Un tipo de objeto que la función no conoce y una pareja incompleta tampoco entran.
      await rechaza(c, "SELECT labden.registrar_evento('prueba_consulta', 'cosa', $1, '{}')", [relacionAna], '22023');
      await rechaza(c, "SELECT labden.registrar_evento('prueba_consulta', 'relacion', NULL, '{}')", [], '22023');
    });
  });
});

describe('lo que escribe la propia base: elección de laboratorio y acompañamiento (AUD-012, AUD-021, D-AUD-11)', () => {
  it('AUD-021 elegir laboratorio deja un registro; renovar el identificador en el mismo laboratorio no deja otro', async () => {
    await abrirSesion(base, 'e-dora', { persona: ID.dora, laboratorio: ID.labB });
    const deDora =
      "SELECT 1 FROM labden.bitacora WHERE accion = 'sesion_laboratorio_elegida' AND autor_persona_id = $1";
    expect(await contar(base.admin, deDora, [ID.dora])).toBe(1);
    await renovarSesion(base, 'e-dora-2', 'e-dora', { estado: 'sin_factor', laboratorio: ID.labB });
    expect(await contar(base.admin, deDora, [ID.dora])).toBe(1);
    // Cambiar de laboratorio con la misma cadena sí es elegir.
    await renovarSesion(base, 'e-dora-3', 'e-dora-2', { estado: 'sin_factor', laboratorio: ID.labA });
    const f = await leer(
      "SELECT laboratorio_id, es_operador, modo, autor_relacion_id IS NOT NULL AS con_relacion FROM labden.bitacora WHERE accion = 'sesion_laboratorio_elegida' AND autor_persona_id = $1 ORDER BY creada_en",
      [ID.dora],
    );
    expect(f).toEqual([
      { laboratorio_id: ID.labB, es_operador: false, modo: 'normal', con_relacion: true },
      { laboratorio_id: ID.labA, es_operador: false, modo: 'normal', con_relacion: true },
    ]);
  });

  it('GEN-110 AUD-012 D-AUD-11 el inicio, la renovación y el fin del acompañamiento traen su vencimiento y los escribe la base', async () => {
    await abrirSesion(base, 'ac-o', {
      persona: ID.oscar,
      laboratorio: ID.labA,
      estado: 'pasado',
      modo: 'acompanamiento',
    });
    await base.transaccion('labden_auth', (c) =>
      c.query(
        "UPDATE labden.sesiones SET modo_vence = clock_timestamp() + interval '14 minutes' WHERE token_hash = sha256(convert_to('ac-o', 'UTF8'))",
      ),
    );
    await base.transaccion('labden_auth', (c) =>
      c.query("DELETE FROM labden.sesiones WHERE token_hash = sha256(convert_to('ac-o', 'UTF8'))"),
    );
    const f = await leer(
      "SELECT accion, detalle, es_operador FROM labden.bitacora WHERE accion LIKE 'acompanamiento\\_%' ORDER BY creada_en, id",
    );
    expect(f.map((x) => x['accion'])).toEqual([
      'acompanamiento_inicio',
      'acompanamiento_renovacion',
      'acompanamiento_fin',
    ]);
    expect(Object.keys(f[0]?.['detalle'] as object)).toEqual(['vence']);
    expect(Object.keys(f[1]?.['detalle'] as object)).toEqual(['vence']);
    expect(f.every((x) => x['es_operador'] === true)).toBe(true);
  });

  it('GEN-110 si la bitácora no se puede escribir, la sesión de acompañamiento no se crea (no queda nada a medias)', async () => {
    const antes = await contar(base.admin, 'SELECT 1 FROM labden.sesiones');
    await base.admin.query('ALTER TABLE labden.bitacora DISABLE TRIGGER USER');
    await base.admin.query(
      "ALTER TABLE labden.bitacora ADD CONSTRAINT rompe CHECK (accion <> 'acompanamiento_inicio') NOT VALID",
    );
    try {
      await expect(
        abrirSesion(base, 'ac-fallida', {
          persona: ID.oscar,
          laboratorio: ID.labA,
          estado: 'pasado',
          modo: 'acompanamiento',
        }),
      ).rejects.toThrow();
    } finally {
      await base.admin.query('ALTER TABLE labden.bitacora DROP CONSTRAINT rompe');
      await base.admin.query('ALTER TABLE labden.bitacora ENABLE TRIGGER USER');
    }
    expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones')).toBe(antes);
  });

  it('GEN-120 la bitácora tiene los índices de la consulta de P9 (AUD 7c.4)', async () => {
    const r = await filas<{ indexdef: string }>(
      base.admin,
      "SELECT indexdef FROM pg_indexes WHERE schemaname = 'labden' AND tablename = 'bitacora' AND indexname NOT LIKE '%pkey'",
    );
    const defs = r.map((x) => x.indexdef.replace(/^.*\(/, '('));
    expect(defs).toEqual(
      expect.arrayContaining([
        '(laboratorio_id, creada_en DESC, id DESC)',
        '(laboratorio_id, autor_relacion_id, creada_en)',
        '(laboratorio_id, sobre_id)',
        '(laboratorio_id, accion, creada_en)',
      ]),
    );
  });
});

describe('renovar el acompañamiento con una fila nueva también deja rastro (GEN-110, AUD-012; auditor-fable, condición 1)', () => {
  const renovarAcompanamiento = (nuevo: string, anterior: string, minutos: number) =>
    base.transaccion('labden_auth', (c) =>
      c.query(
        `INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, modo, modo_vence, autenticada_en, vence,
           estado_factor, factor_pasado_en, renovada_de, cadena_id)
         SELECT sha256(convert_to($1::text, 'UTF8')), p.persona_id, p.laboratorio_id, 'acompanamiento',
                clock_timestamp() + make_interval(mins => $3), p.autenticada_en, clock_timestamp() + interval '1 hour',
                'pasado', p.factor_pasado_en, p.token_hash, p.cadena_id
         FROM labden.sesiones p WHERE p.token_hash = sha256(convert_to($2::text, 'UTF8'))`,
        [nuevo, anterior, minutos],
      ),
    );
  const deOscar = (accion: string) =>
    contar(base.admin, 'SELECT 1 FROM labden.bitacora WHERE accion = $1 AND autor_persona_id = $2', [accion, ID.oscar]);

  it('una fila nueva que alarga el vencimiento escribe la renovación con el vencimiento nuevo', async () => {
    await abrirSesion(base, 'acr-1', {
      persona: ID.oscar,
      laboratorio: ID.labA,
      estado: 'pasado',
      modo: 'acompanamiento',
      modoVence: '5 minutes',
    });
    const inicios = await deOscar('acompanamiento_inicio');
    const renovaciones = await deOscar('acompanamiento_renovacion');
    await renovarAcompanamiento('acr-2', 'acr-1', 14);
    expect(await deOscar('acompanamiento_inicio')).toBe(inicios);
    expect(await deOscar('acompanamiento_renovacion')).toBe(renovaciones + 1);
  });

  it('una fila nueva sobre un acompañamiento ya vencido es un inicio nuevo, no una renovación silenciosa', async () => {
    await abrirSesion(base, 'acr-3', {
      persona: ID.oscar,
      laboratorio: ID.labA,
      estado: 'pasado',
      modo: 'acompanamiento',
    });
    await base.admin.query(
      "UPDATE labden.sesiones SET modo_vence = clock_timestamp() - interval '1 minute' WHERE token_hash = sha256(convert_to('acr-3', 'UTF8'))",
    );
    const inicios = await deOscar('acompanamiento_inicio');
    const renovaciones = await deOscar('acompanamiento_renovacion');
    await renovarAcompanamiento('acr-4', 'acr-3', 15);
    expect(await deOscar('acompanamiento_inicio')).toBe(inicios + 1);
    expect(await deOscar('acompanamiento_renovacion')).toBe(renovaciones);
  });

  it('reanimar con UPDATE un acompañamiento ya vencido es un inicio, no una renovación (revisor-seguridad, ronda 2, menor 4)', async () => {
    await abrirSesion(base, 'acr-5', {
      persona: ID.oscar,
      laboratorio: ID.labA,
      estado: 'pasado',
      modo: 'acompanamiento',
    });
    await base.admin.query(
      "UPDATE labden.sesiones SET modo_vence = clock_timestamp() - interval '1 minute' WHERE token_hash = sha256(convert_to('acr-5', 'UTF8'))",
    );
    const inicios = await deOscar('acompanamiento_inicio');
    const renovaciones = await deOscar('acompanamiento_renovacion');
    await base.transaccion('labden_auth', (c) =>
      c.query(
        "UPDATE labden.sesiones SET modo_vence = clock_timestamp() + interval '10 minutes' WHERE token_hash = sha256(convert_to('acr-5', 'UTF8'))",
      ),
    );
    expect(await deOscar('acompanamiento_inicio')).toBe(inicios + 1);
    expect(await deOscar('acompanamiento_renovacion')).toBe(renovaciones);
  });
});
