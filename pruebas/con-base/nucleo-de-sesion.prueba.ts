// Núcleo de sesión (plan de P3, 8.2): `retirada_en` solo es de la renovación y cerrar sesión borra la fila (A1), lo fijo de
// `sesiones` no cambia por dentro, una cuenta no activa no recibe sesión (GEN-036), las relaciones persona–laboratorio
// (ACC-006, ACC-050, ACC-053), el bloqueo cruzado entre operadores y relaciones (Q20) y la función obligatoria de cada
// resolutor (sin sesión, sesión ajena, acompañamiento, pendiente).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, filas, rechaza, valor } from './apoyo/comprobar.ts';
import {
  abrirSesion,
  darFactor,
  estadoEfectivo,
  HASH_TOKEN,
  ID,
  renovarSesion,
  sembrarMundo,
  sembrarTipoDePrueba,
} from './apoyo/escenario.ts';

let base: BaseDePrueba;
const sesion = (token: string) => HASH_TOKEN(`'${token}'`);
const app = <T>(token: string, fn: (c: import('pg').Client) => Promise<T>) => base.conSesion(token, 'labden_app', fn);

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await sembrarTipoDePrueba(base);
});
afterAll(async () => {
  await base.destruir();
});

describe('A1 y lo fijo de sesiones', () => {
  it('GEN-042 A1 cerrar sesión borra la fila: tras borrar la de A, el token viejo no vale y la de B sigue', async () => {
    await abrirSesion(base, 'a1-a', { persona: ID.ana, laboratorio: ID.labA });
    await renovarSesion(base, 'a1-b', 'a1-a', { estado: 'sin_factor', laboratorio: ID.labA });
    await base.transaccion('labden_auth', (c) =>
      c.query(`DELETE FROM labden.sesiones WHERE token_hash = ${sesion('a1-a')}`),
    );
    expect(await estadoEfectivo(base, 'a1-a')).toBeNull();
    expect(await estadoEfectivo(base, 'a1-b')).toBe('sin_factor');
    // Cerrar con el token viejo no toca la de B: ya no hay fila que borrar.
    const r = await base.transaccion('labden_auth', (c) =>
      c.query(`DELETE FROM labden.sesiones WHERE token_hash = ${sesion('a1-a')}`),
    );
    expect(r.rowCount).toBe(0);
    expect(await estadoEfectivo(base, 'a1-b')).toBe('sin_factor');
  });

  it('GEN-006 sesiones por dentro no deja cambiar nada de lo fijo, ni siquiera a quien tuviera el permiso', async () => {
    await abrirSesion(base, 'fijo', { persona: ID.ana, laboratorio: ID.labA });
    const cambios: [string, string][] = [
      ['token_hash', "'\\x" + '00'.repeat(32) + "'::bytea"],
      ['persona_id', `'${ID.beto}'::uuid`],
      ['laboratorio_id', `'${ID.labB}'::uuid`],
      ['modo', "'acompanamiento'"],
      ['autenticada_en', "clock_timestamp() - interval '1 minute'"],
      ['estado_factor', "'pasado'"],
      ['factor_pasado_en', 'clock_timestamp()'],
      ['cadena_id', 'gen_random_uuid()'],
      ['creada_en', "clock_timestamp() - interval '1 minute'"],
    ];
    for (const [columna, valorNuevo] of cambios) {
      await base.transaccionAdmin((a) =>
        rechaza(
          a,
          `UPDATE labden.sesiones SET ${columna} = ${valorNuevo} WHERE token_hash = ${sesion('fijo')}`,
          [],
          ['42501', '23514'],
        ),
      );
    }
    // Lo que sí se mueve: ultimo_uso por tocar_sesion (probado aparte) y los vencimientos hacia abajo.
    await base.transaccionAdmin(async (a) => {
      const r = await a.query(
        `UPDATE labden.sesiones SET vence = vence - interval '1 minute' WHERE token_hash = ${sesion('fijo')}`,
      );
      expect(r.rowCount).toBe(1);
    });
  });

  it('GEN-036 una cuenta no activa no recibe sesión y la que tenía deja de valer', async () => {
    const quien = await valor<string>(
      base.admin,
      "INSERT INTO labden.cuentas (correo, nombre) VALUES ('inactiva@ejemplo.test', 'Inactiva') RETURNING id",
    );
    await base.admin.query(
      "INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre) VALUES ($1, $2, 'personal', 'Inactiva')",
      [ID.labA, quien],
    );
    await abrirSesion(base, 'viva', { persona: quien, laboratorio: ID.labA });
    expect(await estadoEfectivo(base, 'viva')).toBe('sin_factor');
    await base.admin.query('UPDATE labden.cuentas SET activa = false WHERE id = $1', [quien]);
    expect(await estadoEfectivo(base, 'viva')).toBeNull();
    await expect(abrirSesion(base, 'nueva-inactiva', { persona: quien, laboratorio: ID.labA })).rejects.toThrow(
      /activa/,
    );
  });

  it('ADR-0008 sección 11 borrar una sesión borra sus retos de llave de acceso en cascada', async () => {
    await abrirSesion(base, 'con-reto', { persona: ID.ana, laboratorio: ID.labA });
    await base.admin.query(
      `INSERT INTO labden.retos_webauthn (reto_hash, sesion_token_hash, proposito, vence)
       VALUES (sha256('reto'::bytea), ${sesion('con-reto')}, 'alta', now() + interval '5 minutes')`,
    );
    await base.transaccion('labden_auth', (c) =>
      c.query(`DELETE FROM labden.sesiones WHERE token_hash = ${sesion('con-reto')}`),
    );
    expect(await contar(base.admin, 'SELECT 1 FROM labden.retos_webauthn')).toBe(0);
  });

  it('GEN-110 cada sesión creada deja su fila en el rastro, con el estado del factor', async () => {
    const f = await filas<{ estado_factor: string }>(
      base.admin,
      'SELECT DISTINCT estado_factor FROM labden.registro_sesiones ORDER BY 1',
    );
    expect(f.map((x) => x.estado_factor)).toContain('sin_factor');
    await base.transaccionAdmin((a) => rechaza(a, 'UPDATE labden.registro_sesiones SET modo = modo', [], '42501'));
    await base.transaccionAdmin((a) => rechaza(a, 'DELETE FROM labden.registro_sesiones', [], '42501'));
    await base.transaccionAdmin((a) => rechaza(a, 'TRUNCATE labden.registro_sesiones', [], '42501'));
  });

  it('ADR-0002 cada sesión cambiada o borrada también deja su fila en el rastro, con la operación', async () => {
    await abrirSesion(base, 'rastro', { persona: ID.ana, laboratorio: ID.labA });
    const deAna = (op: string) =>
      contar(base.admin, 'SELECT 1 FROM labden.registro_sesiones WHERE persona_id = $1 AND operacion = $2', [
        ID.ana,
        op,
      ]);
    const [altas, cambios, bajas] = [await deAna('alta'), await deAna('cambio'), await deAna('baja')];
    await base.transaccion('labden_auth', async (c) => {
      await c.query(
        `UPDATE labden.sesiones SET retirada_en = clock_timestamp() WHERE token_hash = ${sesion('rastro')}`,
      );
      await c.query(`DELETE FROM labden.sesiones WHERE token_hash = ${sesion('rastro')}`);
    });
    expect([await deAna('alta'), await deAna('cambio'), await deAna('baja')]).toEqual([altas, cambios + 1, bajas + 1]);
    // tocar_sesion solo mueve ultimo_uso: no llena el rastro con una fila por consulta.
    await abrirSesion(base, 'rastro-2', { persona: ID.ana, laboratorio: ID.labA });
    const cambiosAntes = await deAna('cambio');
    await app('rastro-2', (c) => c.query('SELECT labden.tocar_sesion()'));
    expect(await deAna('cambio')).toBe(cambiosAntes);
  });
});

describe('relaciones persona–laboratorio (ACC-006, ACC-050, ACC-053)', () => {
  it('ACC-050 persona, laboratorio, tipo e id de una relación no cambian nunca', async () => {
    for (const [columna, valorNuevo] of [
      ['persona_id', `'${ID.beto}'::uuid`],
      ['laboratorio_id', `'${ID.labB}'::uuid`],
      ['tipo', "'portal'"],
      ['id', 'gen_random_uuid()'],
    ]) {
      await base.transaccionAdmin((a) =>
        rechaza(
          a,
          `UPDATE labden.persona_laboratorio SET ${columna} = ${valorNuevo} WHERE persona_id = $1 AND laboratorio_id = $2`,
          [ID.ana, ID.labA],
          ['42501', '23514'],
        ),
      );
    }
  });

  it('ACC-053 una persona tiene una sola relación por laboratorio, en cualquier estado, y el estado es de la lista', async () => {
    await base.transaccionAdmin(async (a) => {
      await rechaza(
        a,
        "INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre) VALUES ($1, $2, 'portal', 'Otra vez')",
        [ID.labA, ID.ana],
        '23505',
      );
      await rechaza(
        a,
        "UPDATE labden.persona_laboratorio SET estado = 'inventado' WHERE persona_id = $1 AND laboratorio_id = $2",
        [ID.ana, ID.labA],
        '23514',
      );
      await rechaza(
        a,
        "UPDATE labden.persona_laboratorio SET nombre = ' ' WHERE persona_id = $1 AND laboratorio_id = $2",
        [ID.ana, ID.labA],
        '23514',
      );
    });
  });

  it('ACC-006 un operador no puede tener relación con un laboratorio, ni una persona con relación puede ser operador', async () => {
    await base.transaccionAdmin(async (a) => {
      await rechaza(
        a,
        "INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre) VALUES ($1, $2, 'personal', 'Óscar')",
        [ID.labA, ID.oscar],
        '23514',
      );
      await rechaza(a, 'INSERT INTO labden.operadores (persona_id) VALUES ($1)', [ID.ana], '23514');
    });
  });

  it('GEN-006 T5 la aplicación ve solo su propia relación, con su identificador opaco, sin el identificador global', async () => {
    await abrirSesion(base, 'rel-ana', { persona: ID.ana, laboratorio: ID.labA });
    await app('rel-ana', async (c) => {
      const f = await filas<{ id: string; tipo: string; estado: string; nombre: string }>(
        c,
        'SELECT id, tipo, estado, nombre FROM labden.persona_laboratorio',
      );
      expect(f).toHaveLength(1);
      expect(f[0]).toMatchObject({ tipo: 'personal', estado: 'activa', nombre: 'Ana' });
      expect(await valor(c, 'SELECT labden.relacion_actual()')).toBe(f[0]?.id);
      await rechaza(c, 'SELECT persona_id FROM labden.persona_laboratorio', [], '42501');
      await rechaza(
        c,
        "INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre) VALUES ($1, $2, 'personal', 'x')",
        [ID.labA, ID.beto],
        '42501',
      );
      await rechaza(c, "UPDATE labden.persona_laboratorio SET nombre = 'x'", [], '42501');
    });
  });

  it('Q20 dos conexiones: una hace operador a una persona y otra le da relación; una de las dos falla, nunca las dos', async () => {
    for (const operadorPrimero of [true, false]) {
      const quien = await valor<string>(
        base.admin,
        'INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, $2) RETURNING id',
        [`cruce${operadorPrimero ? 1 : 2}@ejemplo.test`, 'Cruce'],
      );
      const x = await base.clienteAdmin();
      const y = await base.clienteAdmin();
      const hacerOperador = (c: import('pg').Client) =>
        c.query('INSERT INTO labden.operadores (persona_id) VALUES ($1)', [quien]);
      const darRelacion = (c: import('pg').Client) =>
        c.query(
          "INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre) VALUES ($1, $2, 'personal', 'Cruce')",
          [ID.labA, quien],
        );
      const primero = operadorPrimero ? hacerOperador : darRelacion;
      const segundo = operadorPrimero ? darRelacion : hacerOperador;
      await x.query('BEGIN');
      await y.query('BEGIN');
      await primero(x);
      const resultado = segundo(y).then(
        () => 'entro',
        () => 'fallo',
      );
      await base.esperarBloqueo();
      await x.query('COMMIT');
      expect(await resultado).toBe('fallo');
      await y.query('ROLLBACK');
      const operadores = await contar(base.admin, 'SELECT 1 FROM labden.operadores WHERE persona_id = $1', [quien]);
      const relaciones = await contar(base.admin, 'SELECT 1 FROM labden.persona_laboratorio WHERE persona_id = $1', [
        quien,
      ]);
      expect(operadores + relaciones).toBe(1);
    }
  });
});

describe('funciones de la aplicación: la prueba obligatoria de cada una (ADR-0002, «Antes de tener laboratorio»)', () => {
  beforeAll(async () => {
    await abrirSesion(base, 'fo-ana', { persona: ID.ana, laboratorio: ID.labA });
    await abrirSesion(base, 'fo-beto', { persona: ID.beto, laboratorio: ID.labB });
    await abrirSesion(base, 'fo-oscar-acomp', {
      persona: ID.oscar,
      laboratorio: ID.labA,
      estado: 'pasado',
      modo: 'acompanamiento',
    });
    await abrirSesion(base, 'fo-vencida', { persona: ID.ana, laboratorio: ID.labA, vence: '-1 minute' });
    // Una pendiente: Dora con factor.
    await darFactor(base, ID.dora);
    await base.transaccion('labden_auth', (c) =>
      c.query(
        `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor, cadena_id)
         VALUES (${sesion('fo-pendiente')}, $1, now() + interval '5 minutes', 'pendiente', gen_random_uuid())`,
        [ID.dora],
      ),
    );
  });

  const SIN_DATOS = ['', 'inventado', 'fo-vencida', 'fo-pendiente'];

  it('GEN-045 sin sesión, con token inventado, vencido o de una pendiente, nada devuelve datos', async () => {
    for (const t of SIN_DATOS) {
      await app(t, async (c) => {
        expect(await valor(c, 'SELECT labden.laboratorio_actual()'), t).toBeNull();
        expect(await valor(c, 'SELECT labden.modo_actual()'), t).toBeNull();
        expect(await valor(c, 'SELECT labden.relacion_actual()'), t).toBeNull();
        expect(await contar(c, 'SELECT * FROM labden.mis_laboratorios()'), t).toBe(0);
      });
    }
  });

  it('GEN-045 sin sesión, vencida o pendiente, tocar_sesion no mueve nada y registrar_evento se rechaza', async () => {
    const antes = await valor<string>(base.admin, 'SELECT max(ultimo_uso)::text FROM labden.sesiones');
    const bitacoraAntes = await contar(base.admin, 'SELECT 1 FROM labden.bitacora');
    for (const t of SIN_DATOS) {
      await app(t, async (c) => {
        await c.query('SELECT labden.tocar_sesion()');
        await rechaza(c, "SELECT labden.registrar_evento('prueba_consulta', NULL, NULL, '{}')", [], ['42501', '22023']);
      });
    }
    expect(await valor<string>(base.admin, 'SELECT max(ultimo_uso)::text FROM labden.sesiones')).toBe(antes);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.bitacora')).toBe(bitacoraAntes);
  });

  it('GEN-006 con la sesión de otra persona solo se ve lo de esa persona: Ana y Beto no se cruzan', async () => {
    await app('fo-beto', async (c) => {
      const lab = await filas<{ nombre: string }>(c, 'SELECT nombre FROM labden.mis_laboratorios()');
      expect(lab.map((x) => x.nombre)).toEqual(['Laboratorio B']);
      expect(await valor(c, 'SELECT labden.laboratorio_actual()')).toBe(ID.labB);
    });
    const relAna = await app('fo-ana', (c) => valor<string>(c, 'SELECT labden.relacion_actual()'));
    const relBeto = await app('fo-beto', (c) => valor<string>(c, 'SELECT labden.relacion_actual()'));
    expect(relAna).not.toBe(relBeto);
  });

  it('GEN-011 en acompañamiento el operador no tiene relación ni laboratorios propios, y sí laboratorio y modo de la sesión', async () => {
    await app('fo-oscar-acomp', async (c) => {
      expect(await valor(c, 'SELECT labden.relacion_actual()')).toBeNull();
      expect(await contar(c, 'SELECT * FROM labden.mis_laboratorios()')).toBe(0);
      expect(await valor(c, 'SELECT labden.laboratorio_actual()')).toBe(ID.labA);
      expect(await valor(c, 'SELECT labden.modo_actual()')).toBe('acompanamiento');
    });
  });

  it('ADR-0008 2.2 sesion_pendiente solo resuelve filas pendiente y sesion_vigente_para_alta no resuelve las pendientes ni las ajenas', async () => {
    const auth = <T>(t: string, fn: (c: import('pg').Client) => Promise<T>) => base.conSesion(t, 'labden_auth', fn);
    // Dora tiene factor (la pendiente de arriba); una sin_factor de Ana sirve para el canje de enlaces de alta.
    await auth('fo-pendiente', async (c) => {
      const f = await filas<{ persona_id: string; estado_efectivo: string }>(
        c,
        'SELECT * FROM labden.sesion_pendiente()',
      );
      expect(f).toEqual([expect.objectContaining({ persona_id: ID.dora, estado_efectivo: 'pendiente' })]);
      expect(await contar(c, 'SELECT * FROM labden.sesion_vigente_para_alta()')).toBe(0);
    });
    await auth('fo-ana', async (c) => {
      expect(await contar(c, 'SELECT * FROM labden.sesion_pendiente()')).toBe(0);
      const f = await filas<{ persona_id: string; estado_efectivo: string }>(
        c,
        'SELECT * FROM labden.sesion_vigente_para_alta()',
      );
      expect(f).toEqual([expect.objectContaining({ persona_id: ID.ana, estado_efectivo: 'sin_factor' })]);
    });
    for (const t of ['', 'inventado', 'fo-vencida']) {
      await auth(t, async (c) => {
        expect(await contar(c, 'SELECT * FROM labden.sesion_pendiente()'), t).toBe(0);
        expect(await contar(c, 'SELECT * FROM labden.sesion_vigente_para_alta()'), t).toBe(0);
      });
    }
  });

  it('GEN-037 tocar_sesion mueve el último uso de la sesión vigente y de ninguna otra', async () => {
    await base.admin.query(
      "UPDATE labden.sesiones SET ultimo_uso = clock_timestamp() - interval '5 minutes' WHERE token_hash IN (" +
        sesion('fo-ana') +
        ',' +
        sesion('fo-beto') +
        ')',
    );
    await app('fo-ana', (c) => c.query('SELECT labden.tocar_sesion()'));
    const f = await filas<{ viejo: boolean }>(
      base.admin,
      `SELECT ultimo_uso < clock_timestamp() - interval '4 minutes' AS viejo FROM labden.sesiones WHERE token_hash IN (${sesion('fo-ana')}, ${sesion('fo-beto')}) ORDER BY persona_id`,
    );
    expect(f).toEqual([{ viejo: false }, { viejo: true }]);
  });
});
