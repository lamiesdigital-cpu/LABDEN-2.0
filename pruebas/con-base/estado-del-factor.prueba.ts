// El estado del segundo factor por sesión (ADR-0008 2.1, 2.2 y «Consecuencias»; plan de P3, 6.3 y 8.2), lo que cabe en
// la base. Toda aserción usa las cuentas reales; la excepción es la confirmación de un factor, que en producción hará
// la función de P6: aquí la simula el administrador del arnés y se anota (P6 la repite con la función real).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, rechaza, valor } from './apoyo/comprobar.ts';
import {
  abrirSesion,
  darFactor,
  estadoEfectivo,
  HASH_TOKEN,
  ID,
  renovarSesion,
  sembrarMundo,
} from './apoyo/escenario.ts';

let base: BaseDePrueba;
const sesion = (token: string) => HASH_TOKEN(`'${token}'`);
const veOrdenes = (token: string) =>
  base.conSesion(token, 'labden_app', (c) => contar(c, 'SELECT 1 FROM labden_prueba.ordenes'));
let n = 0;
const token = (prefijo: string) => `${prefijo}-${++n}`;

/** Una persona nueva con relación en el laboratorio A, para no mezclar casos. */
async function persona(nombre: string, conFactor: boolean): Promise<string> {
  const id = await valor<string>(
    base.admin,
    'INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, $2) RETURNING id',
    [`${nombre.toLowerCase()}${++n}@ejemplo.test`, nombre],
  );
  await base.admin.query(
    "INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre) VALUES ($1, $2, 'personal', $3)",
    [ID.labA, id, nombre],
  );
  if (conFactor) await darFactor(base, id);
  return id;
}

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
});
afterAll(async () => {
  await base.destruir();
});

describe('ADR-0008 2.1: el disparador valida el estado al insertar, no solo al cambiarlo', () => {
  it('ACC-036 una fila pendiente solo si la persona tiene factor', async () => {
    const sin = await persona('Sin', false);
    await expect(
      base.transaccion('labden_auth', (c) =>
        c.query(
          `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor, cadena_id)
           VALUES (${HASH_TOKEN('$1')}, $2, now() + interval '5 minutes', 'pendiente', gen_random_uuid())`,
          [token('p'), sin],
        ),
      ),
    ).rejects.toThrow(/factor/);
  });

  it('ACC-036 una fila sin_factor solo si la persona no tiene factor', async () => {
    const con = await persona('Con', true);
    await expect(abrirSesion(base, token('sf'), { persona: con, laboratorio: ID.labA })).rejects.toThrow(/factor/);
  });

  it('ACC-030 una fila pasado nunca nace sin una fila anterior válida', async () => {
    const con = await persona('Directa', true);
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(
        c,
        `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor, factor_pasado_en, cadena_id)
         VALUES (${HASH_TOKEN('$1')}, $2, now() + interval '1 hour', 'pasado', clock_timestamp(), gen_random_uuid())`,
        [token('pd'), con],
        '42501',
      );
    });
  });

  it('ACC-030 pasar el factor crea una fila pasado desde la pendiente: la hora de factor_pasado_en la pone la base', async () => {
    const con = await persona('Pasa', true);
    const t = token('pasa');
    await abrirSesion(base, t, { persona: con, laboratorio: ID.labA, estado: 'pasado' });
    expect(await estadoEfectivo(base, t)).toBe('pasado');
    const f = await valor<boolean>(
      base.admin,
      `SELECT s.factor_pasado_en >= p.creada_en AND s.factor_pasado_en <= clock_timestamp()
       FROM labden.sesiones s JOIN labden.sesiones p ON p.token_hash = s.renovada_de WHERE s.token_hash = ${sesion(t)}`,
    );
    expect(f).toBe(true);
  });

  it('ACC-030 factor_pasado_en nulo en una fila pasado se rechaza; uno forjado se sustituye por el verdadero', async () => {
    const con = await persona('Forja', true);
    const p = token('forja-p');
    await abrirSesion(base, p, { persona: con, estado: 'pasado' });
    const pendiente = `${p}#pendiente`;
    const insertar = (q: string, hora: string) =>
      base.transaccion('labden_auth', (c) =>
        c.query(
          `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor, factor_pasado_en, renovada_de, autenticada_en, cadena_id)
           SELECT ${HASH_TOKEN('$1')}, persona_id, now() + interval '1 hour', 'pasado', ${hora}, token_hash, autenticada_en, cadena_id
           FROM labden.sesiones WHERE token_hash = ${HASH_TOKEN('$2')}`,
          [q, pendiente],
        ),
      );
    await expect(insertar(token('forja-nula'), 'NULL')).rejects.toThrow();
    const q = token('forja-q');
    await insertar(q, "'2000-01-01'");
    expect(
      await valor<boolean>(
        base.admin,
        `SELECT factor_pasado_en > now() - interval '1 minute' FROM labden.sesiones WHERE token_hash = ${sesion(q)}`,
      ),
    ).toBe(true);
  });

  it('ADR-0008 2.1 una renovación con otra persona, otra autenticada_en u otra cadena se rechaza', async () => {
    const a = await persona('Ren1', false);
    const b = await persona('Ren2', false);
    const t = token('ren');
    await abrirSesion(base, t, { persona: a, laboratorio: ID.labA });
    for (const [columna, valorMalo] of [
      ['persona_id', `'${b}'`],
      ['autenticada_en', "clock_timestamp() - interval '1 second'"],
      ['cadena_id', 'gen_random_uuid()'],
    ] as const) {
      await base.transaccion('labden_auth', async (c) => {
        await rechaza(
          c,
          `INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, autenticada_en, vence, estado_factor, renovada_de, cadena_id)
           SELECT ${HASH_TOKEN('$1')}, ${columna === 'persona_id' ? valorMalo : 'p.persona_id'}, $2,
                  ${columna === 'autenticada_en' ? valorMalo : 'p.autenticada_en'}, now() + interval '1 hour', 'sin_factor',
                  p.token_hash, ${columna === 'cadena_id' ? valorMalo : 'p.cadena_id'}
           FROM labden.sesiones p WHERE p.token_hash = ${HASH_TOKEN('$3')}`,
          [token('mala'), ID.labA, t],
          ['42501', '23514'],
        );
      });
    }
  });

  it('ACC-030 una cuenta sin reinicios (factor_reiniciado_en nulo) funciona: una pasado es efectiva', async () => {
    const con = await persona('SinMarca', true);
    const t = token('sm');
    await abrirSesion(base, t, { persona: con, laboratorio: ID.labA, estado: 'pasado' });
    expect(await valor(base.admin, 'SELECT factor_reiniciado_en FROM labden.cuentas WHERE id = $1', [con])).toBeNull();
    expect(await estadoEfectivo(base, t)).toBe('pasado');
  });

  it('ADR-0008 2.1 una sesión pendiente no lee ningún dato de laboratorio ni toma laboratorio', async () => {
    const con = await persona('Pend', true);
    const t = token('pend');
    await base.transaccion('labden_auth', (c) =>
      c.query(
        `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor, cadena_id)
         VALUES (${HASH_TOKEN('$1')}, $2, now() + interval '5 minutes', 'pendiente', gen_random_uuid())`,
        [t, con],
      ),
    );
    expect(await estadoEfectivo(base, t)).toBeNull();
    expect(await veOrdenes(t)).toBe(0);
    await base.conSesion(t, 'labden_app', async (c) => {
      expect(await valor(c, 'SELECT labden.laboratorio_actual()')).toBeNull();
      expect(await contar(c, 'SELECT * FROM labden.mis_laboratorios()')).toBe(0);
    });
    // Ni escribiendo la fila con laboratorio, ni por la ruta de cambio ni por la de renovación.
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(
        c,
        `INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, vence, estado_factor, cadena_id)
         VALUES (${HASH_TOKEN('$1')}, $2, $3, now() + interval '5 minutes', 'pendiente', gen_random_uuid())`,
        [token('pl'), con, ID.labA],
        '23514',
      );
      await rechaza(
        c,
        `UPDATE labden.sesiones SET laboratorio_id = $1 WHERE token_hash = ${sesion(t)}`,
        [ID.labA],
        '42501',
      );
      await rechaza(
        c,
        `UPDATE labden.sesiones SET estado_factor = 'pasado' WHERE token_hash = ${sesion(t)}`,
        [],
        '42501',
      );
    });
    await expect(renovarSesion(base, token('pr'), t, { estado: 'pendiente', laboratorio: ID.labA })).rejects.toThrow();
  });

  it('ADR-0008 2.4 una pendiente vence a los 10 minutos como máximo, y solo hay 5 vivas por cuenta (la sexta no expulsa a la primera)', async () => {
    const con = await persona('Cinco', true);
    const crear = (t: string, vence = "now() + interval '1 hour'") =>
      base.transaccion('labden_auth', (c) =>
        c.query(
          `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor, cadena_id)
           VALUES (${HASH_TOKEN('$1')}, $2, ${vence}, 'pendiente', gen_random_uuid())`,
          [t, con],
        ),
      );
    const primera = token('c');
    await crear(primera);
    expect(
      await valor<boolean>(
        base.admin,
        `SELECT vence <= creada_en + interval '10 minutes' FROM labden.sesiones WHERE token_hash = ${sesion(primera)}`,
      ),
    ).toBe(true);
    for (let i = 0; i < 4; i++) await crear(token('c'));
    await expect(crear(token('c-sexta'))).rejects.toThrow(/5/);
    expect(await contar(base.admin, `SELECT 1 FROM labden.sesiones WHERE token_hash = ${sesion(primera)}`)).toBe(1);
  });

  it('ADR-0008 2.4 las pendientes vencidas no cuentan para el tope de 5', async () => {
    const con = await persona('Vencidas', true);
    const crear = (t: string, vence: string) =>
      base.transaccion('labden_auth', (c) =>
        c.query(
          `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor, cadena_id)
           VALUES (${HASH_TOKEN('$1')}, $2, ${vence}, 'pendiente', gen_random_uuid())`,
          [t, con],
        ),
      );
    for (let i = 0; i < 5; i++) await crear(token('v'), "now() - interval '1 minute'");
    await crear(token('v-nueva'), "now() + interval '5 minutes'");
  });
});

describe('ADR-0008 2.2: el estado efectivo y el reinicio por otra persona (ACC-032, D-ACC-15)', () => {
  it('ACC-032 un reinicio simulado degrada una pasado abierta en otro laboratorio en su siguiente consulta', async () => {
    const dora = await persona('Reinicio', true);
    await base.admin.query(
      "INSERT INTO labden.laboratorios (id, nombre, zona_horaria) VALUES ('c0000000-0000-4000-8000-000000000000', 'Laboratorio C', 'UTC') ON CONFLICT DO NOTHING",
    );
    await base.admin.query(
      "INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre) VALUES ('c0000000-0000-4000-8000-000000000000', $1, 'personal', 'Reinicio')",
      [dora],
    );
    const enA = token('ra');
    const enC = token('rc');
    await abrirSesion(base, enA, { persona: dora, laboratorio: ID.labA, estado: 'pasado' });
    await abrirSesion(base, enC, {
      persona: dora,
      laboratorio: 'c0000000-0000-4000-8000-000000000000',
      estado: 'pasado',
    });
    expect(await estadoEfectivo(base, enA)).toBe('pasado');
    // El reinicio (P6) borra los factores y pone la marca; el arnés lo simula como administrador.
    await base.admin.query('DELETE FROM labden.factores_totp WHERE cuenta_id = $1', [dora]);
    await base.admin.query('UPDATE labden.cuentas SET factor_reiniciado_en = clock_timestamp() WHERE id = $1', [dora]);
    expect(await estadoEfectivo(base, enA)).toBe('sin_factor');
    expect(await estadoEfectivo(base, enC)).toBe('sin_factor');
  });

  it('ADR-0008 2.2 renovar o cambiar de laboratorio con una pasado degradada no devuelve el estado', async () => {
    const dora = await persona('Renueva', true);
    const original = token('rr');
    await abrirSesion(base, original, { persona: dora, laboratorio: ID.labA, estado: 'pasado' });
    await base.admin.query('UPDATE labden.cuentas SET factor_reiniciado_en = clock_timestamp() WHERE id = $1', [dora]);
    // La persona vuelve a dar de alta un factor: «tener factor» es verdad otra vez, pero la fila vieja ya no es efectiva.
    await darFactor(base, dora);
    // Q16 sobre el estado efectivo: la fila guardada dice `pasado`, pero vale `sin_factor` y la persona ya tiene factor,
    // así que la sesión deja de valer (auditor-fable, condición 2).
    expect(await estadoEfectivo(base, original)).toBeNull();
    await expect(
      renovarSesion(base, token('rr2'), original, { estado: 'pasado', laboratorio: ID.labA }),
    ).rejects.toThrow(/efectiva|reinici/);
    await expect(renovarSesion(base, token('rr3'), original, { estado: 'pasado', laboratorio: null })).rejects.toThrow(
      /efectiva|reinici/,
    );
  });

  it('ADR-0008 2.2 quien no tiene factor puede renovar una degradada como sin_factor', async () => {
    const dora = await persona('Sigue', true);
    const original = token('rs');
    await abrirSesion(base, original, { persona: dora, laboratorio: ID.labA, estado: 'pasado' });
    await base.admin.query('DELETE FROM labden.factores_totp WHERE cuenta_id = $1', [dora]);
    await base.admin.query('UPDATE labden.cuentas SET factor_reiniciado_en = clock_timestamp() WHERE id = $1', [dora]);
    const nueva = token('rs2');
    await renovarSesion(base, nueva, original, { estado: 'sin_factor', laboratorio: ID.labA });
    expect(await estadoEfectivo(base, nueva)).toBe('sin_factor');
  });

  it('GEN-038 el acompañamiento y las funciones del operador exigen pasado efectivo: una sin_factor no los usa', async () => {
    const operador = await valor<string>(
      base.admin,
      "INSERT INTO labden.cuentas (correo, nombre) VALUES ('operador2@ejemplo.test', 'Operador 2') RETURNING id",
    );
    await base.admin.query('INSERT INTO labden.operadores (persona_id) VALUES ($1)', [operador]);
    // Sin factor, no hay acompañamiento: la fila ni nace.
    await expect(
      abrirSesion(base, token('ac'), { persona: operador, laboratorio: ID.labA, modo: 'acompanamiento' }),
    ).rejects.toThrow(/pasado/);
    // Y un acompañamiento abierto deja de valer cuando su pasado deja de ser efectivo.
    const t = token('ac2');
    await darFactor(base, operador);
    await abrirSesion(base, t, { persona: operador, laboratorio: ID.labA, estado: 'pasado', modo: 'acompanamiento' });
    expect(await veOrdenes(t)).toBeGreaterThan(0);
    await base.admin.query('UPDATE labden.cuentas SET factor_reiniciado_en = clock_timestamp() WHERE id = $1', [
      operador,
    ]);
    expect(await veOrdenes(t)).toBe(0);
  });

  it('Q16 sesion_vigente() no devuelve una sin_factor de quien ya tiene factor: la sesión de antes del alta deja de valer', async () => {
    const ana = await persona('Alta', false);
    const t = token('alta');
    await abrirSesion(base, t, { persona: ana, laboratorio: ID.labA });
    expect(await estadoEfectivo(base, t)).toBe('sin_factor');
    expect(await veOrdenes(t)).toBeGreaterThan(0);
    await darFactor(base, ana);
    expect(await estadoEfectivo(base, t)).toBeNull();
    expect(await veOrdenes(t)).toBe(0);
  });
});

describe('ADR-0008 2.1: la carrera entre pasar el factor y un reinicio, con dos transacciones abiertas a la vez', () => {
  const pasar = (c: import('pg').Client, nuevo: string, pendiente: string) =>
    c.query(
      `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor, factor_pasado_en, renovada_de, autenticada_en, cadena_id)
       SELECT ${HASH_TOKEN('$1')}, persona_id, now() + interval '1 hour', 'pasado', clock_timestamp(), token_hash, autenticada_en, cadena_id
       FROM labden.sesiones WHERE token_hash = ${HASH_TOKEN('$2')}`,
      [nuevo, pendiente],
    );

  it('ACC-032 (i) el reinicio toma el bloqueo primero y pasar el factor después falla por «sin factor»', async () => {
    const quien = await persona('CarreraUno', true);
    const pendiente = token('cu-p');
    await base.transaccion('labden_auth', (c) =>
      c.query(
        `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor, cadena_id)
         VALUES (${HASH_TOKEN('$1')}, $2, now() + interval '5 minutes', 'pendiente', gen_random_uuid())`,
        [pendiente, quien],
      ),
    );
    const reinicio = await base.clienteAdmin();
    const auth = await base.cliente('labden_auth');
    await reinicio.query('BEGIN');
    await reinicio.query('SELECT 1 FROM labden.cuentas WHERE id = $1 FOR UPDATE', [quien]);
    await auth.query('BEGIN');
    const intento = pasar(auth, token('cu-pasado'), pendiente).then(
      () => 'entro',
      (e: unknown) => (e as Error).message,
    );
    await base.esperarBloqueo();
    await reinicio.query('DELETE FROM labden.factores_totp WHERE cuenta_id = $1', [quien]);
    await reinicio.query('UPDATE labden.cuentas SET factor_reiniciado_en = clock_timestamp() WHERE id = $1', [quien]);
    await reinicio.query('COMMIT');
    expect(await intento).toMatch(/factor/);
    await auth.query('ROLLBACK');
    expect(await estadoEfectivo(base, pendiente)).toBeNull();
  });

  it('ACC-032 (ii) pasar el factor primero y el reinicio después: la fila queda anterior a la marca y es sin_factor efectivo', async () => {
    const quien = await persona('CarreraDos', true);
    const pendiente = token('cd-p');
    await base.transaccion('labden_auth', (c) =>
      c.query(
        `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor, cadena_id)
         VALUES (${HASH_TOKEN('$1')}, $2, now() + interval '5 minutes', 'pendiente', gen_random_uuid())`,
        [pendiente, quien],
      ),
    );
    const nuevo = token('cd-pasado');
    const reinicio = await base.clienteAdmin();
    const auth = await base.cliente('labden_auth');
    await auth.query('BEGIN');
    await pasar(auth, nuevo, pendiente);
    await reinicio.query('BEGIN');
    const bloqueada = reinicio.query('SELECT 1 FROM labden.cuentas WHERE id = $1 FOR UPDATE', [quien]);
    await base.esperarBloqueo();
    await auth.query('COMMIT');
    await bloqueada;
    await reinicio.query('DELETE FROM labden.factores_totp WHERE cuenta_id = $1', [quien]);
    await reinicio.query('UPDATE labden.cuentas SET factor_reiniciado_en = clock_timestamp() WHERE id = $1', [quien]);
    await reinicio.query('COMMIT');
    expect(
      await valor<boolean>(
        base.admin,
        `SELECT s.factor_pasado_en < c.factor_reiniciado_en FROM labden.sesiones s JOIN labden.cuentas c ON c.id = s.persona_id WHERE s.token_hash = ${sesion(nuevo)}`,
      ),
    ).toBe(true);
    expect(await estadoEfectivo(base, nuevo)).toBe('sin_factor');
  });
});

describe('ADR-0008 2.1: la excepción del alta compara con la transacción que confirmó el factor (Q5)', () => {
  /** El administrador del arnés confirma el factor y, en la misma transacción, labden_auth inserta la fila pasado. */
  async function altaEnUnaTransaccion(quien: string, anterior: string, nuevo: string): Promise<void> {
    await base.transaccionAdmin(async (a) => {
      await a.query(
        "INSERT INTO labden.factores_totp (cuenta_id, secreto_cifrado, version_llave, confirmado_en) VALUES ($1, '\\x01', 1, now())",
        [quien],
      );
      // La única prueba que no usa solo cuentas reales: el actor de la confirmación es la función de P6.
      await a.query('SET LOCAL ROLE labden_auth');
      await renovarSesion(base, nuevo, anterior, { estado: 'pasado', cliente: a });
      await a.query('RESET ROLE');
    });
  }

  it('ACC-036 la fila pasado desde una sin_factor entra con un factor confirmado en la misma transacción', async () => {
    const quien = await persona('AltaUno', false);
    const s0 = token('alta1');
    await abrirSesion(base, s0, { persona: quien, laboratorio: ID.labA });
    const nueva = token('alta1-p');
    await altaEnUnaTransaccion(quien, s0, nueva);
    expect(await estadoEfectivo(base, nueva)).toBe('pasado');
  });

  it('ACC-036 un factor confirmado en otra transacción, aunque sea un instante antes, no deja pasar de sin_factor a pasado', async () => {
    const quien = await persona('AltaDos', false);
    const s0 = token('alta2');
    await abrirSesion(base, s0, { persona: quien, laboratorio: ID.labA });
    await darFactor(base, quien); // otra transacción, antes
    await expect(
      renovarSesion(base, token('alta2-p'), s0, { estado: 'pasado', laboratorio: ID.labA }),
    ).rejects.toThrow();
  });

  it('ACC-036 sin ningún factor tampoco hay excepción', async () => {
    const quien = await persona('AltaTres', false);
    const s0 = token('alta3');
    await abrirSesion(base, s0, { persona: quien, laboratorio: ID.labA });
    await expect(
      renovarSesion(base, token('alta3-p'), s0, { estado: 'pasado', laboratorio: ID.labA }),
    ).rejects.toThrow();
  });
});

describe('Q6 y Q7: renovada_de con SET NULL y la vigencia de la fila anterior', () => {
  it('Q6 borrar la fila anterior de una sesión renovada funciona y la nueva conserva su estado, su hora y su cadena', async () => {
    const quien = await persona('SetNull', true);
    const vieja = token('sn-v');
    await abrirSesion(base, vieja, { persona: quien, laboratorio: ID.labA, estado: 'pasado' });
    const nueva = token('sn-n');
    await renovarSesion(base, nueva, vieja, { estado: 'pasado', laboratorio: ID.labA });
    const antes = await base.admin.query(
      `SELECT estado_factor, factor_pasado_en, cadena_id FROM labden.sesiones WHERE token_hash = ${sesion(nueva)}`,
    );
    await base.transaccion('labden_auth', (c) =>
      c.query(`DELETE FROM labden.sesiones WHERE token_hash = ${sesion(vieja)}`),
    );
    const despues = await base.admin.query(
      `SELECT estado_factor, factor_pasado_en, cadena_id, renovada_de FROM labden.sesiones WHERE token_hash = ${sesion(nueva)}`,
    );
    expect(despues.rows[0]).toMatchObject(antes.rows[0] as object);
    expect((despues.rows[0] as { renovada_de: unknown }).renovada_de).toBeNull();
    expect(await estadoEfectivo(base, nueva)).toBe('pasado');
  });

  it('Q6 cualquier otro cambio de renovada_de se rechaza: a otro valor, o a nulo junto con otro cambio', async () => {
    const quien = await persona('SetNull2', true);
    const a = token('sn2-a');
    const b = token('sn2-b');
    await abrirSesion(base, a, { persona: quien, laboratorio: ID.labA, estado: 'pasado' });
    await renovarSesion(base, b, a, { estado: 'pasado', laboratorio: ID.labA });
    await base.transaccionAdmin(async (x) => {
      await rechaza(
        x,
        `UPDATE labden.sesiones SET renovada_de = ${sesion('otro')} WHERE token_hash = ${sesion(b)}`,
        [],
        ['42501', '23503'],
      );
      await rechaza(
        x,
        `UPDATE labden.sesiones SET renovada_de = NULL, vence = vence - interval '1 minute' WHERE token_hash = ${sesion(b)}`,
        [],
        '42501',
      );
      await rechaza(
        x,
        `UPDATE labden.sesiones SET renovada_de = ${sesion(b)} WHERE token_hash = ${sesion(a)}`,
        [],
        '42501',
      );
    });
  });

  it('Q7 renovar desde una fila vencida, inactiva o retirada fuera de la gracia se rechaza en los tres estados', async () => {
    // pendiente vencida → pasado
    const quien = await persona('Vigencia', true);
    const pv = token('vg-p');
    await base.transaccion('labden_auth', (c) =>
      c.query(
        `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor, cadena_id)
         VALUES (${HASH_TOKEN('$1')}, $2, now() - interval '1 minute', 'pendiente', gen_random_uuid())`,
        [pv, quien],
      ),
    );
    await expect(renovarSesion(base, token('vg-p2'), pv, { estado: 'pasado' })).rejects.toThrow(/vigente|venc/);
    // sin_factor vencida → sin_factor
    const sinF = await persona('VigenciaSin', false);
    const sv = token('vg-s');
    await abrirSesion(base, sv, { persona: sinF, laboratorio: ID.labA, vence: '-1 minute' });
    await expect(
      renovarSesion(base, token('vg-s2'), sv, { estado: 'sin_factor', laboratorio: ID.labA }),
    ).rejects.toThrow(/vigente|venc/);
    // pasado inactiva → pasado
    const pi = token('vg-i');
    await abrirSesion(base, pi, { persona: quien, laboratorio: ID.labA, estado: 'pasado' });
    await base.admin.query(
      `UPDATE labden.sesiones SET ultimo_uso = clock_timestamp() - interval '31 minutes' WHERE token_hash = ${sesion(pi)}`,
    );
    await expect(renovarSesion(base, token('vg-i2'), pi, { estado: 'pasado', laboratorio: ID.labA })).rejects.toThrow(
      /vigente|inactiv/,
    );
    // sin_factor retirada hace un minuto (fuera de la gracia) y otra dentro de la gracia
    const retirada = token('vg-r');
    await abrirSesion(base, retirada, { persona: sinF, laboratorio: ID.labA });
    await base.transaccion('labden_auth', (c) =>
      c.query(
        `UPDATE labden.sesiones SET retirada_en = clock_timestamp() - interval '1 minute' WHERE token_hash = ${sesion(retirada)}`,
      ),
    );
    await expect(
      renovarSesion(base, token('vg-r2'), retirada, { estado: 'sin_factor', laboratorio: ID.labA }),
    ).rejects.toThrow(/vigente|retir/);
    const gracia = token('vg-g');
    await abrirSesion(base, gracia, { persona: sinF, laboratorio: ID.labA });
    await base.transaccion('labden_auth', (c) =>
      c.query(`UPDATE labden.sesiones SET retirada_en = clock_timestamp() WHERE token_hash = ${sesion(gracia)}`),
    );
    await renovarSesion(base, token('vg-g2'), gracia, { estado: 'sin_factor', laboratorio: ID.labA });
  });
});

describe('los vencimientos se miden con la hora real, también dentro de una sentencia larga (auditor-fable, condición 3)', () => {
  it('GEN-037 una sesión que vence a mitad de un bloque deja de valer dentro del mismo bloque', async () => {
    const ana = await persona('Reloj', false);
    const t = token('reloj');
    await abrirSesion(base, t, { persona: ana, laboratorio: ID.labA, vence: '2 seconds' });
    const fila = await base.conSesion(t, 'labden_app', async (c) => {
      await c.query(`DO $$ BEGIN
           PERFORM set_config('prueba.antes', ((SELECT labden.laboratorio_actual()) IS NOT NULL)::text, true);
           PERFORM pg_sleep(3);
           PERFORM set_config('prueba.despues', ((SELECT labden.laboratorio_actual()) IS NOT NULL)::text, true);
         END $$;`);
      const r = await c.query<{ antes: boolean; despues: boolean }>(
        "SELECT current_setting('prueba.antes')::boolean AS antes, current_setting('prueba.despues')::boolean AS despues",
      );
      return r.rows[0];
    });
    expect(fila).toEqual({ antes: true, despues: false });
  });

  it('ADR-0008 2.2 una pendiente que vence a mitad de un bloque deja de valer dentro del mismo bloque', async () => {
    const ana = await persona('RelojP', true);
    const t = token('relojp');
    await abrirSesion(base, t, { persona: ana, estado: 'pendiente', vence: '2 seconds' });
    const fila = await base.conSesion(t, 'labden_auth', async (c) => {
      await c.query(`DO $$ BEGIN
           PERFORM set_config('prueba.antes', (EXISTS (SELECT 1 FROM labden.sesion_pendiente()))::text, true);
           PERFORM pg_sleep(3);
           PERFORM set_config('prueba.despues', (EXISTS (SELECT 1 FROM labden.sesion_pendiente()))::text, true);
         END $$;`);
      const r = await c.query<{ antes: boolean; despues: boolean }>(
        "SELECT current_setting('prueba.antes')::boolean AS antes, current_setting('prueba.despues')::boolean AS despues",
      );
      return r.rows[0];
    });
    expect(fila).toEqual({ antes: true, despues: false });
  });
});

describe('intentos_factor solo sube (recomendación de auditor-fable)', () => {
  it('ACC-036 el módulo de inicio de sesión no puede bajar el contador de intentos de una pendiente', async () => {
    const ana = await persona('Intentos', true);
    const t = token('int');
    await abrirSesion(base, t, { persona: ana, estado: 'pendiente', vence: '5 minutes' });
    await base.transaccion('labden_auth', async (c) => {
      await c.query(`UPDATE labden.sesiones SET intentos_factor = 3 WHERE token_hash = ${HASH_TOKEN('$1')}`, [t]);
    });
    await base.transaccion('labden_auth', (c) =>
      rechaza(c, `UPDATE labden.sesiones SET intentos_factor = 0 WHERE token_hash = ${HASH_TOKEN('$1')}`, [t], '42501'),
    );
  });
});
