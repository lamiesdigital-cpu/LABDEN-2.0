// Invitaciones (plan de P3, 6.4 y 7.2, 8.1 grupo 7 y 8.3; GEN-031, ACC-006, ACC-050 a ACC-052, ACC-070, ACC-071,
// LAB-005, LAB-013 b, D-ACC-14, D-ACC-16, T13): `aceptar_invitacion` la ejecuta solo `labden_auth`, con el hash del
// token (la base nunca ve el token). Toda invitación que no sirve responde igual. Las invitaciones de un titular se
// siembran con el administrador: la función que las crea llega con P8.
import type { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { codigoDe, contar, filas, rechaza } from './apoyo/comprobar.ts';
import { ID, sembrarMundo } from './apoyo/escenario.ts';
import { darProtegido, darRol, hashDe, instanciarRoles, relacionDe, rolDe } from './apoyo/permisos.ts';

let base: BaseDePrueba;
const NUEVA = 'e1000000-0000-4000-8000-000000000000';
const LAB_C = 'c0000000-0000-4000-8000-000000000000';
const NO_VALE = 'P0002';

interface Invitacion {
  token: string;
  laboratorio: string;
  correo: string;
  tipo?: 'personal' | 'portal';
  roles?: string[];
  protegido?: boolean;
  origen?: 'operador' | 'titular';
  invitadaPor?: string | null;
  vence?: string;
}

async function invitar(i: Invitacion): Promise<string> {
  const r = await base.admin.query<{ id: string }>(
    `INSERT INTO labden.invitaciones (laboratorio_id, token_hash, correo, tipo_relacion, roles_propuestos, otorga_protegido,
                                      origen, invitada_por_relacion_id, vence, estado)
     VALUES ($1, $2, $3, $4, $5::uuid[], $6, $7, $8, clock_timestamp() + $9::interval, 'pendiente') RETURNING id`,
    [
      i.laboratorio,
      hashDe(i.token),
      i.correo,
      i.tipo ?? 'personal',
      i.roles ?? [],
      i.protegido ?? false,
      i.origen ?? 'operador',
      i.invitadaPor ?? null,
      i.vence ?? '72 hours',
    ],
  );
  const id = r.rows[0]?.id;
  if (!id) throw new Error('no se creó la invitación');
  return id;
}

const aceptar = (c: Client, token: string, persona: string) =>
  c.query<{ laboratorio: string }>('SELECT labden.aceptar_invitacion($1, $2) AS laboratorio', [hashDe(token), persona]);

/** Acepta con la cuenta real y devuelve el laboratorio, o el SQLSTATE del rechazo. */
async function intentar(token: string, persona: string): Promise<string> {
  try {
    const r = await base.transaccion('labden_auth', (c) => aceptar(c, token, persona));
    return r.rows[0]?.laboratorio ?? 'sin-fila';
  } catch (e) {
    return `error:${codigoDe(e) ?? '?'}`;
  }
}

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await instanciarRoles(base, ID.labA);
  await instanciarRoles(base, ID.labB);
  await base.admin.query("INSERT INTO labden.cuentas (id, correo, nombre) VALUES ($1, 'nueva@ejemplo.test', 'Nueva')", [
    NUEVA,
  ]);
  await base.admin.query(
    "INSERT INTO labden.contactos_rescate (laboratorio_id, correo, telefono) VALUES ($1, 'rescate-b@ejemplo.test', '5500000000'), ($2, 'rescate-a@ejemplo.test', '5500000001')",
    [ID.labB, ID.labA],
  );
  // Beto es titular en B: puede invitar personal (sus invitaciones se siembran a mano).
  await darProtegido(base, ID.labB, ID.beto);
  await darRol(base, ID.labB, ID.beto, 'gerente');
});
afterAll(async () => {
  await base.destruir();
});

describe('prueba de concepto, grupo 7: aceptar_invitacion (GEN-031)', () => {
  beforeAll(async () => {
    await invitar({
      token: 'inv-b-ana',
      laboratorio: ID.labB,
      correo: 'ana@ejemplo.test',
      roles: [await rolDe(base, ID.labB, 'recepcion')],
      origen: 'titular',
      invitadaPor: await relacionDe(base, ID.labB, ID.beto),
    });
  });

  it('ACC-050 la invitación es personal: Beto no puede usar la de Ana', async () => {
    expect(await intentar('inv-b-ana', ID.beto)).toBe(`error:${NO_VALE}`);
  });

  it('ACC-050 una cuenta sin relación ni nada más que la descarte tampoco usa la de Ana: solo cuenta el correo', async () => {
    // Nueva no tiene relación con B ni es operadora: el único motivo de rechazo es que el correo no es el suyo.
    expect(await intentar('inv-b-ana', NUEVA)).toBe(`error:${NO_VALE}`);
  });

  it('ACC-006 un operador no puede aceptar invitaciones, ni la dirigida a su propio correo', async () => {
    expect(await intentar('inv-b-ana', ID.oscar)).toBe(`error:${NO_VALE}`);
    await invitar({ token: 'inv-b-oscar', laboratorio: ID.labB, correo: 'oscar@ejemplo.test' });
    expect(await intentar('inv-b-oscar', ID.oscar)).toBe(`error:${NO_VALE}`);
    await base.admin.query("UPDATE labden.invitaciones SET estado = 'revocada' WHERE token_hash = $1", [
      hashDe('inv-b-oscar'),
    ]);
  });

  it('GEN-031 el módulo de inicio de sesión acepta la invitación de B para Ana', async () => {
    expect(await intentar('inv-b-ana', ID.ana)).toBe(ID.labB);
    const r = await filas(
      base.admin,
      'SELECT tipo, estado, nombre FROM labden.persona_laboratorio WHERE laboratorio_id = $1 AND persona_id = $2',
      [ID.labB, ID.ana],
    );
    expect(r).toEqual([{ tipo: 'personal', estado: 'activa', nombre: 'Ana' }]);
    expect(
      await contar(base.admin, 'SELECT 1 FROM labden.roles_personas WHERE relacion_id = $1', [
        await relacionDe(base, ID.labB, ID.ana),
      ]),
    ).toBe(1);
    expect(
      await contar(
        base.admin,
        "SELECT 1 FROM labden.bitacora WHERE laboratorio_id = $1 AND accion = 'invitacion_aceptada' AND autor_persona_id = $2",
        [ID.labB, ID.ana],
      ),
    ).toBe(1);
  });

  it('GEN-031 una invitación no se usa dos veces', async () => {
    expect(await intentar('inv-b-ana', ID.ana)).toBe(`error:${NO_VALE}`);
  });
});

describe('rechazos uniformes (GEN-006, GEN-031, ACC-052)', () => {
  it('GEN-006 un token inexistente responde igual que uno usado', async () => {
    expect(await intentar('no-existe', ID.ana)).toBe(`error:${NO_VALE}`);
  });

  it('GEN-031 una invitación vencida no se acepta', async () => {
    // Nace vencida: una invitación no cambia sus fechas después de escrita (lo impide su disparador).
    await invitar({ token: 'inv-vencida', laboratorio: ID.labA, correo: 'nueva@ejemplo.test', vence: '-1 second' });
    expect(await intentar('inv-vencida', NUEVA)).toBe(`error:${NO_VALE}`);
  });

  it('ACC-052 una invitación revocada o reemplazada no se acepta', async () => {
    await base.admin.query("UPDATE labden.invitaciones SET estado = 'revocada' WHERE token_hash = $1", [
      hashDe('inv-vencida'),
    ]);
    for (const estado of ['revocada', 'reemplazada']) {
      const token = `inv-${estado}`;
      await invitar({ token, laboratorio: ID.labA, correo: 'nueva@ejemplo.test' });
      await base.admin.query('UPDATE labden.invitaciones SET estado = $2 WHERE token_hash = $1', [
        hashDe(token),
        estado,
      ]);
      expect(await intentar(token, NUEVA)).toBe(`error:${NO_VALE}`);
    }
  });

  it('D-ACC-16 quien ya tiene relación con el laboratorio, en cualquier estado, no acepta otra', async () => {
    await invitar({ token: 'inv-a-dora', laboratorio: ID.labA, correo: 'dora@ejemplo.test' });
    expect(await intentar('inv-a-dora', ID.dora)).toBe(`error:${NO_VALE}`);
    for (const estado of ['suspendida', 'baja']) {
      await base.admin.query(
        'UPDATE labden.persona_laboratorio SET estado = $3 WHERE laboratorio_id = $1 AND persona_id = $2',
        [ID.labA, ID.dora, estado],
      );
      expect(await intentar('inv-a-dora', ID.dora), estado).toBe(`error:${NO_VALE}`);
    }
    await base.admin.query(
      "UPDATE labden.persona_laboratorio SET estado = 'activa' WHERE laboratorio_id = $1 AND persona_id = $2",
      [ID.labA, ID.dora],
    );
  });

  it('ACC-052 una invitación aceptada, revocada o reemplazada no vuelve a pendiente, ni cambia de correo', async () => {
    await base.transaccionAdmin(async (a) => {
      await rechaza(
        a,
        "UPDATE labden.invitaciones SET estado = 'pendiente', relacion_id = NULL, aceptada_en = NULL WHERE token_hash = $1",
        [hashDe('inv-b-ana')],
        '42501',
      );
      await rechaza(
        a,
        "UPDATE labden.invitaciones SET estado = 'pendiente' WHERE token_hash = $1",
        [hashDe('inv-revocada')],
        '42501',
      );
      await rechaza(
        a,
        "UPDATE labden.invitaciones SET correo = 'otro@ejemplo.test' WHERE token_hash = $1",
        [hashDe('inv-a-dora')],
        '42501',
      );
    });
  });
});

describe('restricciones de la tabla (GEN-031, ACC-052, ACC-070, ACC-071)', () => {
  it('GEN-031 una invitación no puede vencer después de 72 horas', async () => {
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        `INSERT INTO labden.invitaciones (laboratorio_id, token_hash, correo, tipo_relacion, origen, vence, estado)
                  VALUES ($1, $2, 'x@ejemplo.test', 'personal', 'operador', clock_timestamp() + interval '73 hours', 'pendiente')`,
        [ID.labA, hashDe('inv-73')],
        '23514',
      ),
    );
  });

  it('ACC-071 la invitación al portal no lleva roles ni el permiso protegido: lo impide la base', async () => {
    const rol = await rolDe(base, ID.labA, 'recepcion');
    await base.transaccionAdmin(async (a) => {
      await rechaza(
        a,
        `INSERT INTO labden.invitaciones (laboratorio_id, token_hash, correo, tipo_relacion, roles_propuestos, origen, vence, estado)
                        VALUES ($1, $2, 'x@ejemplo.test', 'portal', ARRAY[$3::uuid], 'operador', clock_timestamp() + interval '1 hour', 'pendiente')`,
        [ID.labA, hashDe('inv-p1'), rol],
        '23514',
      );
      await rechaza(
        a,
        `INSERT INTO labden.invitaciones (laboratorio_id, token_hash, correo, tipo_relacion, otorga_protegido, origen, vence, estado)
                        VALUES ($1, $2, 'x@ejemplo.test', 'portal', true, 'operador', clock_timestamp() + interval '1 hour', 'pendiente')`,
        [ID.labA, hashDe('inv-p2')],
        '23514',
      );
    });
  });

  it('GEN-020 solo una invitación del operador otorga el permiso protegido', async () => {
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        `INSERT INTO labden.invitaciones (laboratorio_id, token_hash, correo, tipo_relacion, otorga_protegido, origen, invitada_por_relacion_id, vence, estado)
                  VALUES ($1, $2, 'x@ejemplo.test', 'personal', true, 'titular', $3, clock_timestamp() + interval '1 hour', 'pendiente')`,
        [ID.labB, hashDe('inv-p3'), ID.beto],
        ['23514', '23503'],
      ),
    );
  });

  it('ACC-052 un solo pendiente por laboratorio y correo', async () => {
    await invitar({ token: 'inv-unica-1', laboratorio: ID.labB, correo: 'unica@ejemplo.test' });
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        `INSERT INTO labden.invitaciones (laboratorio_id, token_hash, correo, tipo_relacion, origen, vence, estado)
                  VALUES ($1, $2, 'unica@ejemplo.test', 'personal', 'operador', clock_timestamp() + interval '1 hour', 'pendiente')`,
        [ID.labB, hashDe('inv-unica-2')],
        '23505',
      ),
    );
  });

  it('ACC-050 el correo se guarda normalizado: en mayúsculas se rechaza', async () => {
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        `INSERT INTO labden.invitaciones (laboratorio_id, token_hash, correo, tipo_relacion, origen, vence, estado)
                  VALUES ($1, $2, 'Mayus@Ejemplo.test', 'personal', 'operador', clock_timestamp() + interval '1 hour', 'pendiente')`,
        [ID.labB, hashDe('inv-mayus')],
        '23514',
      ),
    );
  });

  it('ACC-071 una invitación al portal crea una relación de portal sin roles', async () => {
    await invitar({ token: 'inv-portal', laboratorio: ID.labA, correo: 'nueva@ejemplo.test', tipo: 'portal' });
    expect(await intentar('inv-portal', NUEVA)).toBe(ID.labA);
    const r = await filas(
      base.admin,
      'SELECT tipo FROM labden.persona_laboratorio WHERE laboratorio_id = $1 AND persona_id = $2',
      [ID.labA, NUEVA],
    );
    expect(r).toEqual([{ tipo: 'portal' }]);
  });
});

describe('D-ACC-14: al aceptar se vuelve a comprobar a quien invitó (ACC-045, ACC-050)', () => {
  it('ACC-045 si quien invitó ya no tiene un permiso del rol propuesto, no se acepta', async () => {
    // Beto es Gerente: no tiene «consultar la bitácora», que trae el Administrador. Su titularidad le da
    // `consultar_bitacora` (D-AUD-1), así que la prueba usa un rol con un permiso que Beto no tiene.
    const rol = await base.admin.query<{ id: string }>(
      "INSERT INTO labden.roles (laboratorio_id, nombre) VALUES ($1, 'Con dinero') RETURNING id",
      [ID.labB],
    );
    await base.admin.query(
      "INSERT INTO labden.permisos (codigo, descripcion, modulo, exige_segundo_factor) VALUES ('prueba_borrar_pagos', 'Permiso de prueba', 'prueba', true)",
    );
    await base.admin.query(
      "INSERT INTO labden.roles_permisos (laboratorio_id, rol_id, permiso_codigo) VALUES ($1, $2, 'prueba_borrar_pagos')",
      [ID.labB, rol.rows[0]?.id],
    );
    await invitar({
      token: 'inv-sin-permiso',
      laboratorio: ID.labB,
      correo: 'nueva@ejemplo.test',
      roles: [rol.rows[0]?.id ?? ''],
      origen: 'titular',
      invitadaPor: await relacionDe(base, ID.labB, ID.beto),
    });
    expect(await intentar('inv-sin-permiso', NUEVA)).toBe(`error:${NO_VALE}`);
    await base.admin.query("UPDATE labden.invitaciones SET estado = 'revocada' WHERE token_hash = $1", [
      hashDe('inv-sin-permiso'),
    ]);
  });

  it('D-ACC-14 si quien invitó perdió el permiso protegido o salió, no se acepta', async () => {
    const beto = await relacionDe(base, ID.labB, ID.beto);
    await invitar({
      token: 'inv-de-beto',
      laboratorio: ID.labB,
      correo: 'nueva@ejemplo.test',
      roles: [await rolDe(base, ID.labB, 'recepcion')],
      origen: 'titular',
      invitadaPor: beto,
    });
    // Dora entra como titular de B para que Beto pueda perder el suyo sin dejar al laboratorio sin titular.
    await darProtegido(base, ID.labB, ID.dora);
    await base.admin.query('DELETE FROM labden.permiso_protegido WHERE laboratorio_id = $1 AND relacion_id = $2', [
      ID.labB,
      beto,
    ]);
    expect(await intentar('inv-de-beto', NUEVA)).toBe(`error:${NO_VALE}`);
    // Con el permiso de vuelta pero dado de baja, tampoco.
    await darProtegido(base, ID.labB, ID.beto);
    await base.admin.query("UPDATE labden.persona_laboratorio SET estado = 'baja' WHERE id = $1", [beto]);
    expect(await intentar('inv-de-beto', NUEVA)).toBe(`error:${NO_VALE}`);
    await base.admin.query("UPDATE labden.persona_laboratorio SET estado = 'activa' WHERE id = $1", [beto]);
    expect(await intentar('inv-de-beto', NUEVA)).toBe(ID.labB);
  });
});

describe('invitación del dueño (LAB-005, ACC-051, LAB-013 b)', () => {
  it('LAB-005 el dueño recibe el permiso protegido y el rol Administrador, solo en ese laboratorio; su contraseña no cambia', async () => {
    await base.admin.query(
      "INSERT INTO labden.laboratorios (id, nombre, zona_horaria) VALUES ($1, 'Laboratorio C', 'America/Mexico_City')",
      [LAB_C],
    );
    await instanciarRoles(base, LAB_C);
    const antes = await filas(
      base.admin,
      'SELECT hash, actualizada_en FROM labden.credenciales WHERE persona_id = $1',
      [ID.ana],
    );
    await invitar({
      token: 'inv-dueno-c',
      laboratorio: LAB_C,
      correo: 'ana@ejemplo.test',
      roles: [await rolDe(base, LAB_C, 'administrador')],
      protegido: true,
    });
    expect(await intentar('inv-dueno-c', ID.ana)).toBe(LAB_C);
    const rel = await relacionDe(base, LAB_C, ID.ana);
    expect(
      await contar(
        base.admin,
        "SELECT 1 FROM labden.permiso_protegido WHERE relacion_id = $1 AND origen = 'invitacion'",
        [rel],
      ),
    ).toBe(1);
    expect(
      await contar(
        base.admin,
        'SELECT 1 FROM labden.permiso_protegido p JOIN labden.persona_laboratorio pl ON pl.id = p.relacion_id WHERE pl.persona_id = $1',
        [ID.ana],
      ),
    ).toBe(1);
    expect(
      await contar(base.admin, 'SELECT 1 FROM labden.roles_personas WHERE relacion_id = $1 AND rol_id = $2', [
        rel,
        await rolDe(base, LAB_C, 'administrador'),
      ]),
    ).toBe(1);
    expect(
      await filas(base.admin, 'SELECT hash, actualizada_en FROM labden.credenciales WHERE persona_id = $1', [ID.ana]),
    ).toEqual(antes);
  });

  it('LAB-013 si el correo del dueño equivale al de rescate, no se acepta (alias +)', async () => {
    await invitar({ token: 'inv-dueno-b', laboratorio: ID.labB, correo: 'beto2@ejemplo.test', protegido: true });
    await base.admin.query(
      "INSERT INTO labden.cuentas (id, correo, nombre) VALUES ('f1000000-0000-4000-8000-000000000000', 'beto2@ejemplo.test', 'Beto Dos')",
    );
    await base.admin.query(
      "UPDATE labden.contactos_rescate SET correo = 'beto2+x@ejemplo.test' WHERE laboratorio_id = $1",
      [ID.labB],
    );
    expect(await intentar('inv-dueno-b', 'f1000000-0000-4000-8000-000000000000')).toBe('error:23514');
  });
});

describe('GEN-122: la aceptación y su bitácora van juntas', () => {
  it('GEN-122 si la bitácora falla, no queda relación, rol ni invitación aceptada', async () => {
    // Su propia cuenta: no depende de lo que siembran otras pruebas.
    const ROTA = 'f2000000-0000-4000-8000-000000000000';
    await base.admin.query("INSERT INTO labden.cuentas (id, correo, nombre) VALUES ($1, 'rota@ejemplo.test', 'Rota')", [
      ROTA,
    ]);
    await invitar({
      token: 'inv-rota',
      laboratorio: ID.labA,
      correo: 'rota@ejemplo.test',
      roles: [await rolDe(base, ID.labA, 'recepcion')],
    });
    await base.admin.query(`CREATE FUNCTION labden_prueba.romper_aceptacion() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.accion = 'invitacion_aceptada' THEN RAISE EXCEPTION 'bitácora rota a propósito'; END IF; RETURN NEW; END $$`);
    await base.admin.query('GRANT USAGE ON SCHEMA labden_prueba TO labden_funciones');
    await base.admin.query('GRANT EXECUTE ON FUNCTION labden_prueba.romper_aceptacion() TO labden_funciones');
    await base.admin.query(
      'CREATE TRIGGER romper BEFORE INSERT ON labden.bitacora FOR EACH ROW EXECUTE FUNCTION labden_prueba.romper_aceptacion()',
    );
    try {
      expect(await intentar('inv-rota', ROTA)).toBe('error:P0001');
      expect(await contar(base.admin, 'SELECT 1 FROM labden.persona_laboratorio WHERE persona_id = $1', [ROTA])).toBe(
        0,
      );
      expect(
        await filas(base.admin, 'SELECT estado FROM labden.invitaciones WHERE token_hash = $1', [hashDe('inv-rota')]),
      ).toEqual([{ estado: 'pendiente' }]);
    } finally {
      await base.admin.query('DROP TRIGGER romper ON labden.bitacora');
    }
  });
});

describe('quién ejecuta aceptar_invitacion (B3)', () => {
  it('ACC-050 la aplicación no puede aceptar invitaciones por su cuenta', async () => {
    await invitar({ token: 'inv-app', laboratorio: ID.labA, correo: 'beto@ejemplo.test' });
    await base.transaccion('labden_app', (c) =>
      rechaza(c, 'SELECT labden.aceptar_invitacion($1, $2)', [hashDe('inv-app'), ID.beto], '42501'),
    );
  });
});
