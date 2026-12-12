// Alta de un laboratorio (plan de P3, 6.4 y 7.2, 8.1 grupo 6 y 8.3; GEN-008, GEN-038, GEN-039, GEN-122, LAB-001 a
// LAB-007, LAB-011, LAB-013 a, LAB-014, A3, A4, Q3): solo el operador, en modo normal, con el factor pasado y con un
// sello de reconfirmación vigente, de su misma sesión, de esa operación y de ese destino (nombre y correo del dueño).
import type { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { codigoDe, contar, filas, rechaza, valor } from './apoyo/comprobar.ts';
import { abrirSesion, estadoEfectivo, ID, renovarSesion, sembrarMundo } from './apoyo/escenario.ts';
import { crearSello, destinoAlta, hashDe } from './apoyo/permisos.ts';

let base: BaseDePrueba;
const RESCATE = 'rescate@ejemplo.test';
const TELEFONO = '5512345678';
const OPERADOR_SIN_FACTOR = '02000000-0000-4000-8000-000000000000';

interface Alta {
  nombre: string;
  zona?: string | null;
  rescate?: string;
  telefono?: string;
  dueno: string;
  invitacion?: string;
}

const crear = (c: Client, a: Alta) =>
  c.query<{ id: string }>('SELECT labden.crear_laboratorio($1, $2, $3, $4, $5, $6) AS id', [
    a.nombre,
    a.zona === undefined ? 'America/Mexico_City' : a.zona,
    a.rescate ?? RESCATE,
    a.telefono ?? TELEFONO,
    a.dueno,
    hashDe(a.invitacion ?? `inv-${a.nombre}`),
  ]);

/** Crea con la cuenta real de la aplicación; devuelve el id o el SQLSTATE del rechazo. */
async function intentar(token: string, a: Alta): Promise<string> {
  try {
    const r = await base.conSesion(token, 'labden_app', (c) => crear(c, a));
    return r.rows[0]?.id ?? 'sin-fila';
  } catch (e) {
    return `error:${codigoDe(e) ?? '?'}`;
  }
}

const laboratorios = () => contar(base.admin, 'SELECT 1 FROM labden.laboratorios');

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await base.admin.query(
    "INSERT INTO labden.cuentas (id, correo, nombre) VALUES ($1, 'otro.operador@ejemplo.test', 'Otro')",
    [OPERADOR_SIN_FACTOR],
  );
  await base.admin.query('INSERT INTO labden.operadores (persona_id) VALUES ($1)', [OPERADOR_SIN_FACTOR]);
  await abrirSesion(base, 'c-oscar', { persona: ID.oscar, estado: 'pasado' });
  await abrirSesion(base, 'c-ana', { persona: ID.ana, laboratorio: ID.labA });
  await abrirSesion(base, 'c-oscar-acomp', {
    persona: ID.oscar,
    laboratorio: ID.labA,
    estado: 'pasado',
    modo: 'acompanamiento',
  });
  await abrirSesion(base, 'c-otro', { persona: OPERADOR_SIN_FACTOR });
});
afterAll(async () => {
  await base.destruir();
});

describe('prueba de concepto, grupo 6: solo el operador crea laboratorios (GEN-008)', () => {
  it('LAB-001 Ana no puede crear laboratorios', async () => {
    const antes = await laboratorios();
    expect(await intentar('c-ana', { nombre: 'Laboratorio C', dueno: 'duena.c@ejemplo.test' })).toBe('error:42501');
    expect(await laboratorios()).toBe(antes);
  });

  it('LAB-001 el operador crea un laboratorio', async () => {
    await crearSello(
      base,
      'c-oscar',
      'crear_laboratorio',
      destinoAlta('Laboratorio C', 'duena.c@ejemplo.test', RESCATE, TELEFONO),
    );
    const id = await intentar('c-oscar', { nombre: 'Laboratorio C', dueno: 'duena.c@ejemplo.test' });
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(
      await filas(base.admin, 'SELECT nombre, zona_horaria, creado_por FROM labden.laboratorios WHERE id = $1', [id]),
    ).toEqual([{ nombre: 'Laboratorio C', zona_horaria: 'America/Mexico_City', creado_por: ID.oscar }]);
  });
});

describe('lo que crea el alta (LAB-003 a LAB-007, LAB-013)', () => {
  let lab = '';
  beforeAll(async () => {
    await crearSello(
      base,
      'c-oscar',
      'crear_laboratorio',
      destinoAlta('Laboratorio D', 'Duena.D@Ejemplo.test', 'Rescate.D@ejemplo.test', TELEFONO),
    );
    lab = await intentar('c-oscar', {
      nombre: 'Laboratorio D',
      dueno: 'Duena.D@Ejemplo.test',
      invitacion: 'inv-d',
      rescate: 'Rescate.D@ejemplo.test',
    });
  });

  it('LAB-003 el laboratorio nace con exactamente los 7 roles de partida y ninguno con el protegido', async () => {
    expect(await contar(base.admin, 'SELECT 1 FROM labden.roles WHERE laboratorio_id = $1', [lab])).toBe(7);
    expect(
      await contar(
        base.admin,
        "SELECT 1 FROM labden.roles_permisos WHERE laboratorio_id = $1 AND permiso_codigo = 'administrar_accesos'",
        [lab],
      ),
    ).toBe(0);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.permiso_protegido WHERE laboratorio_id = $1', [lab])).toBe(0);
  });

  it('LAB-004 al dueño le llega una invitación de 72 horas, con el rol Administrador y el permiso protegido', async () => {
    const r = await filas<{
      correo: string;
      horas: number;
      roles: string[];
      otorga_protegido: boolean;
      origen: string;
      estado: string;
    }>(
      base.admin,
      `SELECT correo, round(extract(epoch FROM vence - creada_en) / 3600) AS horas, roles_propuestos::text[] AS roles,
              otorga_protegido, origen, estado FROM labden.invitaciones WHERE laboratorio_id = $1 AND token_hash = $2`,
      [lab, hashDe('inv-d')],
    );
    expect(r.length).toBe(1);
    expect(r[0]).toMatchObject({
      correo: 'duena.d@ejemplo.test',
      otorga_protegido: true,
      origen: 'operador',
      estado: 'pendiente',
    });
    expect(Number(r[0]?.horas)).toBe(72);
    const admin = await valor<string>(
      base.admin,
      "SELECT id FROM labden.roles WHERE laboratorio_id = $1 AND clave_partida = 'administrador'",
      [lab],
    );
    expect(r[0]?.roles).toEqual([admin]);
  });

  it('LAB-013 los contactos de rescate se guardan normalizados y la aplicación no los lee', async () => {
    expect(
      await filas(base.admin, 'SELECT correo, telefono FROM labden.contactos_rescate WHERE laboratorio_id = $1', [lab]),
    ).toEqual([{ correo: 'rescate.d@ejemplo.test', telefono: '5512345678' }]);
    await base.conSesion('c-oscar', 'labden_app', (c) =>
      rechaza(c, 'SELECT * FROM labden.contactos_rescate', [], '42501'),
    );
  });

  it('LAB-007 el alta y la invitación quedan en la bitácora del laboratorio, con el operador', async () => {
    const r = await filas<{ accion: string; autor_persona_id: string; es_operador: boolean; modo: string }>(
      base.admin,
      'SELECT accion, autor_persona_id, es_operador, modo FROM labden.bitacora WHERE laboratorio_id = $1 ORDER BY creada_en, accion',
      [lab],
    );
    expect(r.map((f) => f.accion).sort()).toEqual(['invitacion_creada', 'laboratorio_creado']);
    for (const f of r) expect(f).toMatchObject({ autor_persona_id: ID.oscar, es_operador: true, modo: 'normal' });
  });

  it('LAB-006 el laboratorio recién creado no tiene titular hasta que el dueño acepta', async () => {
    expect(await contar(base.admin, 'SELECT 1 FROM labden.persona_laboratorio WHERE laboratorio_id = $1', [lab])).toBe(
      0,
    );
  });
});

describe('el sello de reconfirmación (A3, A4, Q3, GEN-039)', () => {
  const ALTA = { nombre: 'Laboratorio E', dueno: 'duena.e@ejemplo.test' };
  const destino = destinoAlta(ALTA.nombre, ALTA.dueno, RESCATE, TELEFONO);

  it('GEN-039 sin sello se rechaza y no se crea nada', async () => {
    const antes = await laboratorios();
    expect(await intentar('c-oscar', ALTA)).toBe('error:42501');
    expect(await laboratorios()).toBe(antes);
  });

  it('A4 el sello de otra sesión, o de un identificador anterior de la misma, no vale', async () => {
    await abrirSesion(base, 'c-oscar-2', { persona: ID.oscar, estado: 'pasado' });
    await crearSello(base, 'c-oscar-2', 'crear_laboratorio', destino);
    expect(await intentar('c-oscar', ALTA)).toBe('error:42501');
    await renovarSesion(base, 'c-oscar-2b', 'c-oscar-2', { estado: 'pasado' });
    // Control positivo: la sesión renovada vale; lo que falla es el sello, que era del identificador anterior.
    expect(await estadoEfectivo(base, 'c-oscar-2b')).toBe('pasado');
    expect(await intentar('c-oscar-2b', ALTA)).toBe('error:42501');
  });

  it('A3 el sello de otra operación no vale', async () => {
    await base.admin.query(
      "INSERT INTO labden.operaciones_criticas (codigo, descripcion, destino_obligatorio) VALUES ('prueba_otra', 'De prueba', false)",
    );
    await crearSello(base, 'c-oscar', 'prueba_otra', destino);
    expect(await intentar('c-oscar', ALTA)).toBe('error:42501');
  });

  it('Q3 el mismo sello con otro nombre, otro correo del dueño u otro contacto de rescate se rechaza; con los mismos, funciona una vez', async () => {
    await crearSello(base, 'c-oscar', 'crear_laboratorio', destino);
    expect(await intentar('c-oscar', { ...ALTA, nombre: 'Laboratorio F' })).toBe('error:42501');
    expect(await intentar('c-oscar', { ...ALTA, dueno: 'otra@ejemplo.test' })).toBe('error:42501');
    // D-P3-4: el sello ata también el contacto de rescate que se vio al reconfirmar.
    expect(await intentar('c-oscar', { ...ALTA, rescate: 'intruso@ejemplo.test' })).toBe('error:42501');
    expect(await intentar('c-oscar', { ...ALTA, telefono: '5599999999' })).toBe('error:42501');
    expect(await intentar('c-oscar', ALTA)).toMatch(/^[0-9a-f-]{36}$/);
    expect(await intentar('c-oscar', { ...ALTA, invitacion: 'inv-e-2' })).toBe('error:42501');
  });

  it('GEN-039 un sello vencido no vale', async () => {
    // El sello ya nace vencido: un sello no se cambia después de escrito (lo impide su disparador).
    await crearSello(
      base,
      'c-oscar',
      'crear_laboratorio',
      destinoAlta('Laboratorio G', 'g@ejemplo.test', RESCATE, TELEFONO),
      '-1 second',
    );
    expect(await intentar('c-oscar', { nombre: 'Laboratorio G', dueno: 'g@ejemplo.test' })).toBe('error:42501');
  });

  it('GEN-039 el sello dura 5 minutos como máximo y no se crea para una sesión pendiente', async () => {
    await expect(crearSello(base, 'c-oscar', 'crear_laboratorio', destino, '6 minutes')).rejects.toMatchObject({
      code: '23514',
    });
    await abrirSesion(base, 'c-oscar-pend', { persona: ID.oscar, estado: 'pendiente' });
    await expect(crearSello(base, 'c-oscar-pend', 'crear_laboratorio', destino)).rejects.toMatchObject({
      code: '42501',
    });
  });

  it('GEN-039 crear_laboratorio exige el destino: sin él el sello no se crea', async () => {
    await expect(crearSello(base, 'c-oscar', 'crear_laboratorio', null)).rejects.toMatchObject({ code: '23514' });
  });

  it('A3 un sello usado no se reanima ni cambia de destino, ni siquiera por la dueña de las tablas', async () => {
    const alta = { nombre: 'Laboratorio U', dueno: 'u@ejemplo.test' };
    await crearSello(base, 'c-oscar', 'crear_laboratorio', destinoAlta(alta.nombre, alta.dueno, RESCATE, TELEFONO));
    expect(await intentar('c-oscar', alta)).toMatch(/^[0-9a-f-]{36}$/);
    // Un sello sin usar propio de esta prueba, para que el segundo UPDATE no dependa de lo que dejaron las anteriores.
    await crearSello(
      base,
      'c-oscar',
      'crear_laboratorio',
      destinoAlta('Laboratorio U2', 'u2@ejemplo.test', RESCATE, TELEFONO),
    );
    await base.transaccionAdmin(async (a) => {
      await rechaza(
        a,
        'UPDATE labden.sellos_reconfirmacion SET usado_en = NULL WHERE usado_en IS NOT NULL',
        [],
        '42501',
      );
      await rechaza(
        a,
        'UPDATE labden.sellos_reconfirmacion SET destino = $1 WHERE usado_en IS NULL',
        [destinoAlta('X', 'x@ejemplo.test', RESCATE, TELEFONO)],
        ['42501'],
      );
    });
  });

  it('A3 labden_auth no cambia un sello ni lo marca usado; la aplicación no los lee', async () => {
    await base.transaccion('labden_auth', (c) =>
      rechaza(c, 'UPDATE labden.sellos_reconfirmacion SET usado_en = NULL', [], '42501'),
    );
    await base.conSesion('c-oscar', 'labden_app', (c) =>
      rechaza(c, 'SELECT * FROM labden.sellos_reconfirmacion', [], '42501'),
    );
  });

  it('A3 dos llamadas a la vez con el mismo sello: una falla', async () => {
    const alta = { nombre: 'Laboratorio H', dueno: 'h@ejemplo.test' };
    await crearSello(base, 'c-oscar', 'crear_laboratorio', destinoAlta(alta.nombre, alta.dueno, RESCATE, TELEFONO));
    const t1 = await base.cliente('labden_app');
    const t2 = await base.cliente('labden_app');
    for (const t of [t1, t2]) {
      await t.query('BEGIN');
      await t.query("SELECT set_config('app.sesion', $1, true)", ['c-oscar']);
    }
    await crear(t1, { ...alta, invitacion: 'inv-h-1' });
    const segunda = crear(t2, { ...alta, invitacion: 'inv-h-2' }).then(
      () => null,
      (e: unknown) => codigoDe(e),
    );
    await base.esperarBloqueo();
    await t1.query('COMMIT');
    expect(await segunda).toBe('42501');
    await t2.query('ROLLBACK');
    expect(await contar(base.admin, "SELECT 1 FROM labden.laboratorios WHERE nombre = 'Laboratorio H'")).toBe(1);
  });
});

describe('quién puede (GEN-008, GEN-038, C7)', () => {
  const ALTA = { nombre: 'Laboratorio I', dueno: 'i@ejemplo.test' };

  it('C7 desde un acompañamiento se rechaza', async () => {
    await crearSello(
      base,
      'c-oscar-acomp',
      'crear_laboratorio',
      destinoAlta(ALTA.nombre, ALTA.dueno, RESCATE, TELEFONO),
    );
    expect(await estadoEfectivo(base, 'c-oscar-acomp')).toBe('pasado');
    expect(await intentar('c-oscar-acomp', ALTA)).toBe('error:42501');
  });

  it('LAB-002 un operador sin el factor pasado no crea', async () => {
    await crearSello(base, 'c-otro', 'crear_laboratorio', destinoAlta(ALTA.nombre, ALTA.dueno, RESCATE, TELEFONO));
    expect(await intentar('c-otro', ALTA)).toBe('error:42501');
  });

  it('LAB-001 sin sesión o con un token inventado se rechaza', async () => {
    expect(await intentar('', ALTA)).toBe('error:42501');
    expect(await intentar('no-existe', ALTA)).toBe('error:42501');
  });

  it('LAB-001 la aplicación no inserta en laboratorios directamente', async () => {
    await base.conSesion('c-oscar', 'labden_app', (c) =>
      rechaza(
        c,
        "INSERT INTO labden.laboratorios (nombre, zona_horaria) VALUES ('X', 'America/Mexico_City')",
        [],
        '42501',
      ),
    );
  });
});

describe('datos del alta (LAB-004, LAB-011, LAB-013, LAB-014, GEN-122)', () => {
  async function conSello(a: Alta): Promise<string> {
    await crearSello(
      base,
      'c-oscar',
      'crear_laboratorio',
      destinoAlta(a.nombre, a.dueno, a.rescate ?? RESCATE, a.telefono ?? TELEFONO),
    );
    return intentar('c-oscar', a);
  }

  it('LAB-004 la respuesta es igual exista o no una cuenta con el correo del dueño', async () => {
    const conCuenta = await conSello({ nombre: 'Laboratorio J', dueno: 'ana@ejemplo.test' });
    const sinCuenta = await conSello({ nombre: 'Laboratorio K', dueno: 'nadie@ejemplo.test' });
    expect(conCuenta).toMatch(/^[0-9a-f-]{36}$/);
    expect(sinCuenta).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('LAB-011 el nombre repetido se acepta', async () => {
    expect(await conSello({ nombre: 'Laboratorio J', dueno: 'otra.j@ejemplo.test', invitacion: 'inv-j-2' })).toMatch(
      /^[0-9a-f-]{36}$/,
    );
  });

  it('LAB-014 una zona inválida o vacía se rechaza', async () => {
    expect(await conSello({ nombre: 'Laboratorio L', dueno: 'l@ejemplo.test', zona: 'XYZ5' })).toBe('error:23514');
    expect(await conSello({ nombre: 'Laboratorio M', dueno: 'm@ejemplo.test', zona: null })).toMatch(
      /^error:(23514|23502)$/,
    );
  });

  it('LAB-013 el correo de rescate no puede equivaler al del dueño: mayúsculas, espacios, NFC y alias +', async () => {
    const variantes = ['DUENA.N@ejemplo.test', '  duena.n@ejemplo.test ', 'duena.n+rescate@ejemplo.test'];
    for (const [i, rescate] of variantes.entries()) {
      expect(
        await conSello({
          nombre: `Laboratorio N${i}`,
          dueno: 'duena.n@ejemplo.test',
          rescate,
          invitacion: `inv-n-${i}`,
        }),
        rescate,
      ).toBe('error:23514');
    }
    // NFC: «é» compuesta y descompuesta son el mismo correo.
    expect(
      await conSello({
        nombre: 'Laboratorio N9',
        dueno: 'josé@ejemplo.test',
        rescate: 'josé@ejemplo.test',
        invitacion: 'inv-n-9',
      }),
    ).toBe('error:23514');
  });

  it('LAB-007 si la bitácora falla, no queda nada a medias (GEN-122)', async () => {
    await base.admin.query(`CREATE FUNCTION labden_prueba.romper_bitacora() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.accion = 'laboratorio_creado' THEN RAISE EXCEPTION 'bitácora rota a propósito'; END IF; RETURN NEW; END $$`);
    // La bitácora la escribe `labden_funciones`: necesita llegar a la función de prueba para que falle por ella y no por permisos.
    await base.admin.query('GRANT USAGE ON SCHEMA labden_prueba TO labden_funciones');
    await base.admin.query('GRANT EXECUTE ON FUNCTION labden_prueba.romper_bitacora() TO labden_funciones');
    await base.admin.query(
      'CREATE TRIGGER romper BEFORE INSERT ON labden.bitacora FOR EACH ROW EXECUTE FUNCTION labden_prueba.romper_bitacora()',
    );
    try {
      const antes = await laboratorios();
      const invitaciones = await contar(base.admin, 'SELECT 1 FROM labden.invitaciones');
      expect(await conSello({ nombre: 'Laboratorio O', dueno: 'o@ejemplo.test' })).toBe('error:P0001');
      expect(await laboratorios()).toBe(antes);
      expect(await contar(base.admin, 'SELECT 1 FROM labden.invitaciones')).toBe(invitaciones);
      expect(
        await contar(
          base.admin,
          "SELECT 1 FROM labden.roles r JOIN labden.laboratorios l ON l.id = r.laboratorio_id WHERE l.nombre = 'Laboratorio O'",
        ),
      ).toBe(0);
    } finally {
      await base.admin.query('DROP TRIGGER romper ON labden.bitacora');
    }
  });
});

describe('correos_equivalentes (LAB-013, D-LAB-13)', () => {
  const eq = (a: string, b: string) => valor<boolean>(base.admin, 'SELECT labden.correos_equivalentes($1, $2)', [a, b]);
  it('D-LAB-13 mayúsculas, espacios, NFC y alias + son el mismo correo; otro usuario no', async () => {
    expect(await eq('Ana@Ejemplo.test', 'ana@ejemplo.test')).toBe(true);
    expect(await eq(' ana@ejemplo.test', 'ana@ejemplo.test ')).toBe(true);
    expect(await eq('josé@ejemplo.test', 'josé@ejemplo.test')).toBe(true);
    expect(await eq('ana+rescate@ejemplo.test', 'ana@ejemplo.test')).toBe(true);
    expect(await eq('ana@ejemplo.test', 'anita@ejemplo.test')).toBe(false);
    expect(await eq('ana@ejemplo.test', 'ana@otro.test')).toBe(false);
  });
  it('GEN-015 ninguna cuenta de servicio la ejecuta (es interna)', async () => {
    for (const cuenta of ['labden_app', 'labden_auth'] as const) {
      await base.transaccion(cuenta, (c) =>
        rechaza(c, "SELECT labden.correos_equivalentes('a@b.c', 'a@b.c')", [], '42501'),
      );
    }
  });
});
