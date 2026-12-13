// Registro de la cuenta (plan de P3, 6.5, 7.3 y 8.4; ACC-081, AUD-002, AUD-003, AUD-040, AUD-041, SPEC de AUD 7c.1 y
// 7c.4): lo que no es de ningún laboratorio queda en un registro de la cuenta, que ningún laboratorio ve. Lo escribe solo
// `labden_auth` por `registrar_evento_cuenta`, con un evento de la lista cerrada; lo lee la propia persona por
// `mi_registro_de_cuenta`, que la toma de la sesión. Nadie lo cambia ni lo borra.
import type { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, filas, rechaza } from './apoyo/comprobar.ts';
import { abrirSesion, ID, sembrarMundo } from './apoyo/escenario.ts';

let base: BaseDePrueba;
const CUENTAS = ['labden_dueno', 'labden_app', 'labden_auth', 'labden_respaldo'] as const;
const app = <T>(token: string, fn: (c: Client) => Promise<T>) => base.conSesion(token, 'labden_app', fn);
const registrar = (persona: string, evento: string) =>
  base.transaccion('labden_auth', (c) => c.query('SELECT labden.registrar_evento_cuenta($1, $2)', [persona, evento]));
const leerMio = (token: string, limite = 50, antesEn: string | null = null, antesId: string | null = null) =>
  app(token, (c) =>
    filas<{ id: string; creada_en: Date; evento: string }>(
      c,
      'SELECT * FROM labden.mi_registro_de_cuenta($1, $2, $3)',
      [limite, antesEn, antesId],
    ),
  );

/** La hora del cursor como texto, con sus microsegundos: un `Date` de JavaScript la corta a milisegundos (7c.4). */
const horaExacta = async (id: string | undefined): Promise<string | null> =>
  id === undefined
    ? null
    : ((
        await filas<{ h: string }>(
          base.admin,
          'SELECT creada_en::text AS h FROM labden.bitacora_cuentas WHERE id = $1',
          [id],
        )
      )[0]?.h ?? null);

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await abrirSesion(base, 'rc-ana', { persona: ID.ana, laboratorio: ID.labA });
  await abrirSesion(base, 'rc-ana-sin-lab', { persona: ID.ana });
  await abrirSesion(base, 'rc-beto', { persona: ID.beto, laboratorio: ID.labB });
  await abrirSesion(base, 'rc-oscar-acomp', {
    persona: ID.oscar,
    laboratorio: ID.labA,
    estado: 'pasado',
    modo: 'acompanamiento',
  });
  await abrirSesion(base, 'rc-oscar-pendiente', { persona: ID.oscar, estado: 'pendiente' });
  await abrirSesion(base, 'rc-oscar-normal', { persona: ID.oscar, estado: 'pasado' });
  // Tres entradas de Ana, una de Beto y una de Óscar, escritas por la cuenta real del inicio de sesión.
  for (let i = 0; i < 3; i++) await registrar(ID.ana, 'recuperacion_pedida');
  await registrar(ID.beto, 'recuperacion_pedida');
  await registrar(ID.oscar, 'recuperacion_pedida');
});
afterAll(async () => {
  await base.destruir();
});

describe('la tabla (AUD-003, AUD-041, 7c.1)', () => {
  it('AUD-041 no tiene columnas de IP, dispositivo ni lugar', async () => {
    const r = await filas<{ column_name: string }>(
      base.admin,
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'labden' AND table_name = 'bitacora_cuentas' ORDER BY ordinal_position",
    );
    expect(r.map((x) => x.column_name)).toEqual(['id', 'persona_id', 'creada_en', 'evento']);
  });

  it('AUD-003 nace con seguridad por filas forzada y la aplicación no la lee ni la escribe directo (7c.1)', async () => {
    const r = await filas<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      base.admin,
      "SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE oid = 'labden.bitacora_cuentas'::regclass",
    );
    expect(r[0]).toEqual({ relrowsecurity: true, relforcerowsecurity: true });
    await app('rc-ana', async (c) => {
      await rechaza(c, 'SELECT * FROM labden.bitacora_cuentas', [], '42501');
      await rechaza(
        c,
        "INSERT INTO labden.bitacora_cuentas (persona_id, evento) VALUES ($1, 'recuperacion_pedida')",
        [ID.ana],
        '42501',
      );
    });
    // labden_auth tampoco la lee ni la escribe directo: solo por su función.
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(c, 'SELECT * FROM labden.bitacora_cuentas', [], '42501');
      await rechaza(
        c,
        "INSERT INTO labden.bitacora_cuentas (persona_id, evento) VALUES ($1, 'recuperacion_pedida')",
        [ID.ana],
        '42501',
      );
    });
  });

  it('AUD-003 UPDATE, DELETE y TRUNCATE fallan con cada cuenta de servicio, el dueño incluido, y también como administrador', async () => {
    const sentencias = [
      "UPDATE labden.bitacora_cuentas SET evento = 'recuperacion_pedida'",
      'DELETE FROM labden.bitacora_cuentas',
      'TRUNCATE labden.bitacora_cuentas',
    ];
    for (const cuenta of CUENTAS) {
      for (const s of sentencias) await base.transaccion(cuenta, (c) => rechaza(c, s, [], ['42501', '23514']));
    }
    for (const s of sentencias) await base.transaccionAdmin((a) => rechaza(a, s, [], ['42501', '23514']));
    expect(await contar(base.admin, 'SELECT 1 FROM labden.bitacora_cuentas')).toBe(5);
  });

  it('AUD-003 nadie tiene UPDATE, DELETE ni TRUNCATE de tabla, y ninguna función los hace', async () => {
    for (const cuenta of ['labden_dueno', 'labden_funciones', 'labden_app', 'labden_auth', 'labden_respaldo']) {
      for (const privilegio of ['UPDATE', 'DELETE', 'TRUNCATE']) {
        const r = await filas<{ tiene: boolean }>(
          base.admin,
          'SELECT has_table_privilege($1, $2::regclass, $3) AS tiene',
          [cuenta, 'labden.bitacora_cuentas', privilegio],
        );
        expect(r[0]?.tiene, `${cuenta} ${privilegio}`).toBe(false);
      }
    }
    const r = await filas(
      base.admin,
      `SELECT proname FROM pg_proc WHERE pronamespace = 'labden'::regnamespace
         AND prosrc ~* '(update\\s+(only\\s+)?(labden\\.)?bitacora_cuentas\\y|delete\\s+from\\s+(only\\s+)?(labden\\.)?bitacora_cuentas\\y|truncate\\s+(table\\s+)?(labden\\.)?bitacora_cuentas\\y)'`,
    );
    expect(r).toEqual([]);
  });

  it('AUD-003 ninguna llave foránea con borrado en cascada va hacia el registro ni sale de él', async () => {
    const r = await filas(
      base.admin,
      `SELECT conname FROM pg_constraint WHERE contype = 'f'
         AND (confrelid = 'labden.bitacora_cuentas'::regclass OR conrelid = 'labden.bitacora_cuentas'::regclass)
         AND confdeltype IN ('c', 'n', 'd')`,
    );
    expect(r).toEqual([]);
  });

  it('AUD-003 borrar una cuenta con registro falla por la llave, no por permiso (la salvedad del dueño, como en la bitácora)', async () => {
    // Una cuenta cuyo único rastro es su registro: sin la salvedad, el error sería «permiso denegado» (42501).
    const eva = 'e1000000-0000-4000-8000-000000000000';
    await base.admin.query("INSERT INTO labden.cuentas (id, correo, nombre) VALUES ($1, 'eva@ejemplo.test', 'Eva')", [
      eva,
    ]);
    await registrar(eva, 'recuperacion_pedida');
    await base.transaccionAdmin((a) => rechaza(a, 'DELETE FROM labden.cuentas WHERE id = $1', [eva], '23503'));
  });

  it('el respaldo lo lee entero (7c.1)', async () => {
    const n = await base.transaccion('labden_respaldo', (c) => contar(c, 'SELECT 1 FROM labden.bitacora_cuentas'));
    expect(n).toBeGreaterThanOrEqual(5);
    expect(n).toBe(await contar(base.admin, 'SELECT 1 FROM labden.bitacora_cuentas'));
  });

  it('7c.4 tiene el índice por persona y hora para la lectura por cursor', async () => {
    const r = await filas<{ indexdef: string }>(
      base.admin,
      "SELECT indexdef FROM pg_indexes WHERE schemaname = 'labden' AND tablename = 'bitacora_cuentas' AND indexname NOT LIKE '%pkey'",
    );
    expect(r.map((x) => x.indexdef.replace(/^.*\(/, '('))).toContain('(persona_id, creada_en DESC, id DESC)');
  });
});

describe('registrar_evento_cuenta (ACC-081, AUD-002)', () => {
  it('ACC-081 un evento fuera de la lista cerrada falla y no deja nada', async () => {
    const antes = await contar(base.admin, 'SELECT 1 FROM labden.bitacora_cuentas');
    await base.transaccion('labden_auth', (c) =>
      rechaza(c, 'SELECT labden.registrar_evento_cuenta($1, $2)', [ID.ana, 'inventado'], ['23503', '22023']),
    );
    expect(await contar(base.admin, 'SELECT 1 FROM labden.bitacora_cuentas')).toBe(antes);
  });

  it('ACC-081 AUD-002 no hay forma de elegir laboratorio: la función no lo recibe y la tabla no lo tiene', async () => {
    const r = await filas<{ args: string }>(
      base.admin,
      "SELECT pg_get_function_identity_arguments('labden.registrar_evento_cuenta'::regproc) AS args",
    );
    expect(r[0]?.args).toBe('p_persona uuid, p_evento text');
    expect(
      await contar(
        base.admin,
        "SELECT 1 FROM information_schema.columns WHERE table_schema = 'labden' AND table_name = 'bitacora_cuentas' AND column_name = 'laboratorio_id'",
      ),
    ).toBe(0);
  });

  it('ACC-081 AUD-002 un evento de cuenta no aparece en la bitácora de ningún laboratorio', async () => {
    const antes = await contar(base.admin, 'SELECT 1 FROM labden.bitacora');
    await registrar(ID.dora, 'recuperacion_pedida');
    expect(await contar(base.admin, 'SELECT 1 FROM labden.bitacora')).toBe(antes);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.bitacora_cuentas WHERE persona_id = $1', [ID.dora])).toBe(1);
  });

  it('la hora la pone la base y nadie más ejecuta la función: ni la aplicación ni el respaldo', async () => {
    for (const cuenta of ['labden_app', 'labden_respaldo', 'labden_dueno'] as const) {
      await base.transaccion(cuenta, (c) =>
        rechaza(c, 'SELECT labden.registrar_evento_cuenta($1, $2)', [ID.ana, 'recuperacion_pedida'], '42501'),
      );
    }
  });
});

describe('mi_registro_de_cuenta (AUD-040, AUD-041)', () => {
  it('AUD-040 Ana ve el suyo, del más nuevo al más viejo, sin IP ni dispositivo, y sin persona en la respuesta', async () => {
    const mio = await leerMio('rc-ana');
    expect(mio).toHaveLength(3);
    expect(Object.keys(mio[0] ?? {}).sort()).toEqual(['creada_en', 'evento', 'id']);
    const horas = mio.map((x) => x.creada_en.getTime());
    expect([...horas].sort((a, b) => b - a)).toEqual(horas);
  });

  it('AUD-040 también sin laboratorio elegido: es de la cuenta, no del laboratorio', async () => {
    expect(await leerMio('rc-ana-sin-lab')).toHaveLength(3);
  });

  it('AUD-040 no hay argumento para pedir el de otra persona: Beto ve solo el suyo', async () => {
    const r = await filas<{ args: string }>(
      base.admin,
      "SELECT pg_get_function_identity_arguments('labden.mi_registro_de_cuenta'::regproc) AS args",
    );
    expect(r[0]?.args).not.toMatch(/persona|laboratorio/);
    expect(await leerMio('rc-beto')).toHaveLength(1);
  });

  it('AUD-040 sin sesión, con un token inventado, en acompañamiento o con la sesión pendiente no devuelve nada', async () => {
    const sinSesion = await base.transaccion('labden_app', (c) =>
      filas(c, 'SELECT * FROM labden.mi_registro_de_cuenta(50, NULL, NULL)'),
    );
    expect(sinSesion).toEqual([]);
    expect(await leerMio('token-que-no-existe')).toEqual([]);
    // Control: Óscar sí tiene registro, y lo ve en su sesión normal; no en acompañamiento ni con la sesión pendiente.
    expect(await leerMio('rc-oscar-normal')).toHaveLength(1);
    expect(await leerMio('rc-oscar-acomp')).toEqual([]);
    expect(await leerMio('rc-oscar-pendiente')).toEqual([]);
  });

  it('AUD-040 7c.4 pagina por cursor (hora e identificador), sin repetir ni saltar entradas', async () => {
    const todas = await leerMio('rc-ana');
    const primera = await leerMio('rc-ana', 2);
    expect(primera).toEqual(todas.slice(0, 2));
    const ultima = primera[1];
    const segunda = await leerMio('rc-ana', 2, await horaExacta(ultima?.id), ultima?.id ?? null);
    expect(segunda).toEqual(todas.slice(2));
  });

  it('AUD-040 7c.4 dos entradas con la misma hora exacta no se saltan: el identificador desempata', async () => {
    const fede = 'f1000000-0000-4000-8000-000000000000';
    await base.admin.query("INSERT INTO labden.cuentas (id, correo, nombre) VALUES ($1, 'fede@ejemplo.test', 'Fede')", [
      fede,
    ]);
    // Dos entradas con la misma hora, al microsegundo (las siembra el administrador: la función pone siempre la hora).
    await base.admin.query(
      `INSERT INTO labden.bitacora_cuentas (persona_id, evento, creada_en)
       SELECT $1, 'recuperacion_pedida', h FROM (SELECT clock_timestamp() AS h) t, generate_series(1, 2)`,
      [fede],
    );
    await abrirSesion(base, 'rc-fede', { persona: fede });
    const primera = await leerMio('rc-fede', 1);
    const segunda = await leerMio('rc-fede', 1, await horaExacta(primera[0]?.id), primera[0]?.id ?? null);
    expect(primera).toHaveLength(1);
    expect(segunda).toHaveLength(1);
    expect(segunda[0]?.id).not.toBe(primera[0]?.id);
    expect(await leerMio('rc-fede', 1, await horaExacta(segunda[0]?.id), segunda[0]?.id ?? null)).toEqual([]);
  });

  it('AUD-040 un cursor a medias o un límite fuera de 1 a 100 se rechaza', async () => {
    await app('rc-ana', async (c) => {
      for (const args of [
        [0, null, null],
        [101, null, null],
        [10, new Date().toISOString(), null],
        [10, null, ID.ana],
      ]) {
        await rechaza(c, 'SELECT * FROM labden.mi_registro_de_cuenta($1, $2, $3)', args, '22023');
      }
    });
  });

  it('AUD-040 solo la ejecuta la aplicación', async () => {
    for (const cuenta of ['labden_auth', 'labden_respaldo', 'labden_dueno'] as const) {
      await base.transaccion(cuenta, (c) =>
        rechaza(c, 'SELECT * FROM labden.mi_registro_de_cuenta(10, NULL, NULL)', [], '42501'),
      );
    }
  });
});
