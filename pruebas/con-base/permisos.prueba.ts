// Permisos y roles (plan de P3, 6.4 y 7.2, 8.3; GEN-012 a GEN-020, GEN-038, ACC-030, ACC-034, ACC-042 a ACC-047,
// ACC-071, LAB-003, D-AUD-1, A3, A8, Q2, Q4, T13): los permisos se calculan en la base desde la sesión, con el estado
// efectivo del factor; la aplicación no escribe ni lee las tablas de roles y permisos.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, filas, rechaza, valor } from './apoyo/comprobar.ts';
import { abrirSesion, darFactor, ID, sembrarMundo } from './apoyo/escenario.ts';
import { darProtegido, darRol, instanciarRoles, relacionDe, rolDe, sembrarPermisoDeDinero } from './apoyo/permisos.ts';

let base: BaseDePrueba;
const app = <T>(token: string, fn: (c: import('pg').Client) => Promise<T>) => base.conSesion(token, 'labden_app', fn);
const tiene = (token: string, codigo: string) =>
  app(token, (c) => valor<boolean>(c, 'SELECT labden.tiene_permiso($1)', [codigo]));
const mios = (token: string) =>
  app(token, async (c) =>
    (await filas<{ codigo: string }>(c, 'SELECT * FROM labden.mis_permisos() AS codigo')).map((f) => f.codigo).sort(),
  );

const PORTAL = 'c1000000-0000-4000-8000-000000000000';

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await sembrarPermisoDeDinero(base);
  await instanciarRoles(base, ID.labA);
  await instanciarRoles(base, ID.labB);
  // Ana: Recepción en A. Dora: Administrador en A y titular en B. Beto: Gerente en B.
  await darRol(base, ID.labA, ID.ana, 'recepcion');
  await darRol(base, ID.labA, ID.dora, 'administrador');
  await darRol(base, ID.labB, ID.beto, 'gerente');
  await darProtegido(base, ID.labB, ID.dora);
  await base.admin.query("INSERT INTO labden.cuentas (id, correo, nombre) VALUES ($1, 'carla@ejemplo.test', 'Carla')", [
    PORTAL,
  ]);
  await base.admin.query(
    "INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre) VALUES ($1, $2, 'portal', 'Carla')",
    [ID.labA, PORTAL],
  );
  await abrirSesion(base, 'p-ana', { persona: ID.ana, laboratorio: ID.labA });
  await abrirSesion(base, 'p-dora-a', { persona: ID.dora, laboratorio: ID.labA });
  await abrirSesion(base, 'p-dora-b', { persona: ID.dora, laboratorio: ID.labB });
  await abrirSesion(base, 'p-beto', { persona: ID.beto, laboratorio: ID.labB });
  await abrirSesion(base, 'p-carla', { persona: PORTAL, laboratorio: ID.labA });
  await abrirSesion(base, 'p-oscar', { persona: ID.oscar, estado: 'pasado' });
  await abrirSesion(base, 'p-oscar-acomp', {
    persona: ID.oscar,
    laboratorio: ID.labA,
    estado: 'pasado',
    modo: 'acompanamiento',
  });
});
afterAll(async () => {
  await base.destruir();
});

describe('catálogo y plantilla de roles (Q4, GEN-013, LAB-003)', () => {
  it('GEN-013 la plantilla de partida es exactamente la del plan, ni una fila más (Q4)', async () => {
    const r = await filas<{ clave: string; permiso: string }>(
      base.admin,
      'SELECT clave, permiso_codigo AS permiso FROM labden.plantilla_roles_permisos ORDER BY 1, 2',
    );
    expect(r.map((f) => `${f.clave}:${f.permiso}`)).toEqual([
      'administrador:configurar_laboratorio',
      'administrador:consultar_bitacora',
      'administrador:gestionar_clientes_portal',
      'administrador:gestionar_equipo',
      'gerente:configurar_laboratorio',
      'gerente:gestionar_clientes_portal',
      'gerente:gestionar_equipo',
      'recepcion:gestionar_clientes_portal',
      'recepcion_aprobacion:gestionar_clientes_portal',
    ]);
    const roles = await filas<{ clave: string; nombre: string }>(
      base.admin,
      'SELECT clave, nombre FROM labden.plantilla_roles ORDER BY orden',
    );
    expect(roles.map((f) => f.nombre)).toEqual([
      'Administrador',
      'Gerente',
      'Producción',
      'Ver finanzas',
      'Recepción',
      'Recepción y aprobación',
      'Contabilidad',
    ]);
  });

  it('ACC-044 el catálogo de partida es exactamente este; solo el protegido exige el factor y no se asigna', async () => {
    const r = await filas(
      base.admin,
      "SELECT codigo, exige_segundo_factor, asignable_a_rol FROM labden.permisos WHERE modulo <> 'prueba' ORDER BY codigo",
    );
    expect(r).toEqual([
      { codigo: 'administrar_accesos', exige_segundo_factor: true, asignable_a_rol: false },
      { codigo: 'configurar_laboratorio', exige_segundo_factor: false, asignable_a_rol: true },
      { codigo: 'consultar_bitacora', exige_segundo_factor: false, asignable_a_rol: true },
      { codigo: 'gestionar_clientes_portal', exige_segundo_factor: false, asignable_a_rol: true },
      { codigo: 'gestionar_equipo', exige_segundo_factor: false, asignable_a_rol: true },
    ]);
  });

  it('GEN-020 el permiso protegido está en el catálogo, no se asigna a un rol y exige el segundo factor', async () => {
    const r = await filas(
      base.admin,
      "SELECT asignable_a_rol, exige_segundo_factor FROM labden.permisos WHERE codigo = 'administrar_accesos'",
    );
    expect(r).toEqual([{ asignable_a_rol: false, exige_segundo_factor: true }]);
  });

  it('LAB-003 instanciar la plantilla da exactamente 7 roles con su origen, y ninguno trae el protegido', async () => {
    expect(await contar(base.admin, 'SELECT 1 FROM labden.roles WHERE laboratorio_id = $1', [ID.labA])).toBe(7);
    expect(
      await contar(base.admin, 'SELECT 1 FROM labden.roles WHERE laboratorio_id = $1 AND clave_partida IS NULL', [
        ID.labA,
      ]),
    ).toBe(0);
    expect(
      await contar(base.admin, "SELECT 1 FROM labden.roles_permisos WHERE permiso_codigo = 'administrar_accesos'"),
    ).toBe(0);
  });

  it('ACC-043 ningún rol puede contener el permiso protegido: lo impide una llave foránea', async () => {
    const rol = await rolDe(base, ID.labA, 'gerente');
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        "INSERT INTO labden.roles_permisos (laboratorio_id, rol_id, permiso_codigo) VALUES ($1, $2, 'administrar_accesos')",
        [ID.labA, rol],
        '23503',
      ),
    );
  });

  it('ACC-071 un usuario del portal no recibe roles ni el permiso protegido: lo impide la base', async () => {
    const rel = await relacionDe(base, ID.labA, PORTAL);
    const rol = await rolDe(base, ID.labA, 'recepcion');
    await base.transaccionAdmin(async (a) => {
      await rechaza(
        a,
        'INSERT INTO labden.roles_personas (laboratorio_id, relacion_id, rol_id) VALUES ($1, $2, $3)',
        [ID.labA, rel, rol],
        '23503',
      );
      await rechaza(
        a,
        "INSERT INTO labden.permiso_protegido (laboratorio_id, relacion_id, origen) VALUES ($1, $2, 'titular')",
        [ID.labA, rel],
        '23503',
      );
    });
  });

  it('GEN-004 un rol de otro laboratorio no se puede dar: la llave es compuesta', async () => {
    const rel = await relacionDe(base, ID.labA, ID.ana);
    const rolB = await rolDe(base, ID.labB, 'gerente');
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        'INSERT INTO labden.roles_personas (laboratorio_id, relacion_id, rol_id) VALUES ($1, $2, $3)',
        [ID.labA, rel, rolB],
        '23503',
      ),
    );
  });
});

describe('cálculo de permisos (ACC-042, GEN-012, GEN-014)', () => {
  it('ACC-042 los permisos son la unión de los roles de la persona en el laboratorio de la sesión', async () => {
    expect(await mios('p-ana')).toEqual(['gestionar_clientes_portal']);
    expect(await mios('p-beto')).toEqual(['configurar_laboratorio', 'gestionar_clientes_portal', 'gestionar_equipo']);
    expect(await tiene('p-ana', 'gestionar_clientes_portal')).toBe(true);
    expect(await tiene('p-ana', 'gestionar_equipo')).toBe(false);
  });

  it('ACC-042 sumar un rol vale desde la siguiente consulta', async () => {
    await darRol(base, ID.labA, ID.ana, 'gerente');
    expect(await tiene('p-ana', 'gestionar_equipo')).toBe(true);
    await base.admin.query('DELETE FROM labden.roles_personas WHERE relacion_id = $1 AND rol_id = $2', [
      await relacionDe(base, ID.labA, ID.ana),
      await rolDe(base, ID.labA, 'gerente'),
    ]);
    expect(await tiene('p-ana', 'gestionar_equipo')).toBe(false);
  });

  it('ACC-043 borrar un rol quita sus permisos en la siguiente consulta', async () => {
    const c = await base.admin.query<{ id: string }>(
      "INSERT INTO labden.roles (laboratorio_id, nombre) VALUES ($1, 'Rol temporal') RETURNING id",
      [ID.labA],
    );
    const rol = c.rows[0]?.id;
    await base.admin.query(
      "INSERT INTO labden.roles_permisos (laboratorio_id, rol_id, permiso_codigo) VALUES ($1, $2, 'configurar_laboratorio')",
      [ID.labA, rol],
    );
    await base.admin.query(
      'INSERT INTO labden.roles_personas (laboratorio_id, relacion_id, rol_id) VALUES ($1, $2, $3)',
      [ID.labA, await relacionDe(base, ID.labA, ID.ana), rol],
    );
    expect(await tiene('p-ana', 'configurar_laboratorio')).toBe(true);
    await base.admin.query('DELETE FROM labden.roles WHERE laboratorio_id = $1 AND id = $2', [ID.labA, rol]);
    expect(await tiene('p-ana', 'configurar_laboratorio')).toBe(false);
  });

  it('GEN-006 los permisos de un laboratorio no valen en otro: Dora es Administradora en A y titular en B', async () => {
    expect(await tiene('p-dora-a', 'administrar_accesos')).toBe(false);
    expect(await tiene('p-dora-a', 'configurar_laboratorio')).toBe(true);
    expect(await tiene('p-dora-b', 'configurar_laboratorio')).toBe(false);
  });

  it('D-P3-5 lo que llega por ser titular exige el factor: sin él, Dora no usa ni el protegido ni la bitácora en B', async () => {
    // Dora no tiene factor: su sesión es `sin_factor`. En B es titular y nada le llega por un rol (D-AUD-1, D-P3-5).
    // Control positivo: la sesión vale en B, así que la lista vacía no sale de una sesión muerta.
    expect(await app('p-dora-b', (c) => valor(c, 'SELECT labden.laboratorio_actual()'))).toBe(ID.labB);
    expect(await mios('p-dora-b')).toEqual([]);
    expect(await tiene('p-dora-b', 'consultar_bitacora')).toBe(false);
  });

  it('D-P3-5 quien trae «consultar la bitácora» por su rol (Administrador) la usa sin factor, como antes', async () => {
    expect(await tiene('p-dora-a', 'consultar_bitacora')).toBe(true);
  });

  it('ACC-071 el usuario del portal no tiene ningún permiso interno', async () => {
    expect(await mios('p-carla')).toEqual([]);
  });

  it('GEN-011 el operador no tiene permisos de laboratorio, ni fuera ni dentro de un acompañamiento', async () => {
    expect(await mios('p-oscar')).toEqual([]);
    expect(await mios('p-oscar-acomp')).toEqual([]);
    expect(await tiene('p-oscar-acomp', 'consultar_bitacora')).toBe(false);
  });

  it('GEN-045 sin sesión, con un token inventado o con una sesión pendiente no hay permisos', async () => {
    expect(await tiene('', 'gestionar_equipo')).toBe(false);
    expect(await tiene('no-existe', 'gestionar_equipo')).toBe(false);
    expect(await app('no-existe', (c) => contar(c, 'SELECT * FROM labden.mis_permisos()'))).toBe(0);
    await darFactor(base, ID.beto);
    await abrirSesion(base, 'p-beto-pend', { persona: ID.beto, estado: 'pendiente' });
    expect(await tiene('p-beto-pend', 'gestionar_equipo')).toBe(false);
  });

  it('GEN-014 un código desconocido responde false', async () => {
    expect(await tiene('p-ana', 'no_existe')).toBe(false);
  });

  it('ACC-054 una relación suspendida o dada de baja no usa ningún permiso', async () => {
    await abrirSesion(base, 'p-ana-2', { persona: ID.ana, laboratorio: ID.labA });
    await base.admin.query(
      "UPDATE labden.persona_laboratorio SET estado = 'suspendida' WHERE laboratorio_id = $1 AND persona_id = $2",
      [ID.labA, ID.ana],
    );
    expect(await tiene('p-ana-2', 'gestionar_clientes_portal')).toBe(false);
    await base.admin.query(
      "UPDATE labden.persona_laboratorio SET estado = 'activa' WHERE laboratorio_id = $1 AND persona_id = $2",
      [ID.labA, ID.ana],
    );
    expect(await tiene('p-ana-2', 'gestionar_clientes_portal')).toBe(true);
  });
});

describe('A8: el permiso que exige factor solo vale con el factor pasado (ACC-030, GEN-038)', () => {
  it('ACC-030 un permiso de dinero dado después de abrir una sesión sin factor no se usa; uno que no lo exige, sí', async () => {
    await abrirSesion(base, 'p-ana-a8', { persona: ID.ana, laboratorio: ID.labA });
    const rol = await rolDe(base, ID.labA, 'ver_finanzas');
    await base.admin.query(
      "INSERT INTO labden.roles_permisos (laboratorio_id, rol_id, permiso_codigo) VALUES ($1, $2, 'prueba_ver_saldos')",
      [ID.labA, rol],
    );
    await darRol(base, ID.labA, ID.ana, 'ver_finanzas');
    expect(await tiene('p-ana-a8', 'prueba_ver_saldos')).toBe(false);
    expect(await tiene('p-ana-a8', 'gestionar_clientes_portal')).toBe(true);
    expect(await mios('p-ana-a8')).not.toContain('prueba_ver_saldos');
  });

  it('ACC-030 con su factor, la sesión sin factor deja de valer y una sesión pasado nueva sí usa el permiso', async () => {
    await darFactor(base, ID.ana);
    expect(await tiene('p-ana-a8', 'gestionar_clientes_portal')).toBe(false);
    await abrirSesion(base, 'p-ana-pasado', { persona: ID.ana, laboratorio: ID.labA, estado: 'pasado' });
    expect(await tiene('p-ana-pasado', 'prueba_ver_saldos')).toBe(true);
  });

  it('GEN-038 el protegido dado a una persona con factor después de abrir sesión vale solo con el factor pasado', async () => {
    await abrirSesion(base, 'p-beto-pasado', { persona: ID.beto, laboratorio: ID.labB, estado: 'pasado' });
    expect(await tiene('p-beto-pasado', 'administrar_accesos')).toBe(false);
    await darProtegido(base, ID.labB, ID.beto);
    expect(await tiene('p-beto-pasado', 'administrar_accesos')).toBe(true);
    // Tras un reinicio del factor (la marca la pone el arnés), la misma sesión vale `sin_factor` y no lo usa.
    await base.admin.query('UPDATE labden.cuentas SET factor_reiniciado_en = clock_timestamp() WHERE id = $1', [
      ID.beto,
    ]);
    expect(await tiene('p-beto-pasado', 'administrar_accesos')).toBe(false);
  });
});

describe('ACC-034: el protegido suspendido por un reinicio', () => {
  const TOKEN = 'p-dora-b-pasado';
  beforeAll(async () => {
    await darFactor(base, ID.dora);
    await abrirSesion(base, TOKEN, { persona: ID.dora, laboratorio: ID.labB, estado: 'pasado' });
  });

  it('ACC-034 con la marca de la cuenta, el protegido otorgado antes no vale; un levantamiento posterior lo devuelve', async () => {
    expect(await tiene(TOKEN, 'administrar_accesos')).toBe(true);
    await base.admin.query('UPDATE labden.cuentas SET protegido_suspendido_en = clock_timestamp() WHERE id = $1', [
      ID.dora,
    ]);
    expect(await tiene(TOKEN, 'administrar_accesos')).toBe(false);
    expect(await tiene(TOKEN, 'consultar_bitacora')).toBe(false);
    await base.admin.query(
      'INSERT INTO labden.levantamientos_suspension (laboratorio_id, relacion_id, levantado_por_relacion_id) VALUES ($1, $2, $3)',
      [ID.labB, await relacionDe(base, ID.labB, ID.dora), await relacionDe(base, ID.labB, ID.beto)],
    );
    expect(await tiene(TOKEN, 'administrar_accesos')).toBe(true);
  });

  it('ACC-034 dos reinicios seguidos suspenden dos veces: el levantamiento del primero no vale para el segundo', async () => {
    await base.admin.query('UPDATE labden.cuentas SET protegido_suspendido_en = clock_timestamp() WHERE id = $1', [
      ID.dora,
    ]);
    expect(await tiene(TOKEN, 'administrar_accesos')).toBe(false);
  });

  it('ACC-034 un protegido otorgado después de la marca no queda suspendido', async () => {
    const r = await relacionDe(base, ID.labB, ID.dora);
    await base.admin.query('DELETE FROM labden.levantamientos_suspension WHERE relacion_id = $1', [r]);
    // Beto es titular en B: quitarle el protegido a Dora no deja al laboratorio sin titular.
    await base.admin.query('DELETE FROM labden.permiso_protegido WHERE laboratorio_id = $1 AND relacion_id = $2', [
      ID.labB,
      r,
    ]);
    await darProtegido(base, ID.labB, ID.dora);
    expect(await tiene(TOKEN, 'administrar_accesos')).toBe(true);
  });
});

describe('A3: la aplicación no escribe roles, permisos, pertenencias, invitaciones ni sellos', () => {
  const TABLAS = [
    'roles',
    'roles_permisos',
    'roles_personas',
    'permiso_protegido',
    'persona_laboratorio',
    'invitaciones',
    'contactos_rescate',
    'solicitudes_reinicio_factor',
    'levantamientos_suspension',
    'sellos_reconfirmacion',
    'permisos',
    'plantilla_roles',
    'plantilla_roles_permisos',
    'operaciones_criticas',
  ];

  it('GEN-015 labden_app no tiene INSERT, UPDATE ni DELETE sobre ninguna de ellas, ni por columna', async () => {
    for (const t of TABLAS) {
      for (const p of ['INSERT', 'UPDATE', 'DELETE']) {
        const porColumna = p === 'DELETE' ? '' : " OR has_any_column_privilege('labden_app', $1::regclass, $2)";
        expect(
          await valor<boolean>(base.admin, `SELECT has_table_privilege('labden_app', $1::regclass, $2)${porColumna}`, [
            `labden.${t}`,
            p,
          ]),
          `${t} ${p}`,
        ).toBe(false);
      }
    }
  });

  it('GEN-100 las tablas de sellos y de permisos por laboratorio nacen con FORCE', async () => {
    for (const t of [
      'sellos_reconfirmacion',
      'roles',
      'roles_permisos',
      'roles_personas',
      'permiso_protegido',
      'invitaciones',
      'contactos_rescate',
      'solicitudes_reinicio_factor',
      'levantamientos_suspension',
    ]) {
      const r = await filas(
        base.admin,
        'SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE oid = $1::regclass',
        [`labden.${t}`],
      );
      expect(r[0], t).toEqual({ relrowsecurity: true, relforcerowsecurity: true });
    }
  });

  it('T13 ninguna función que ejecutan labden_app o labden_auth recibe un token en claro', async () => {
    const r = await filas<{ firma: string }>(
      base.admin,
      `SELECT p.oid::regprocedure::text AS firma
         FROM pg_proc p, unnest(coalesce(p.proargnames, '{}'), p.proargtypes::oid[]) WITH ORDINALITY a(nombre, tipo, n)
        WHERE p.pronamespace = 'labden'::regnamespace AND a.tipo = 'text'::regtype AND a.nombre ILIKE '%token%'
          AND (has_function_privilege('labden_app', p.oid, 'EXECUTE') OR has_function_privilege('labden_auth', p.oid, 'EXECUTE'))`,
    );
    expect(r).toEqual([]);
  });
});

describe('bitácora: lectura con «consultar la bitácora» (Q2, AUD-030, D-AUD-1, D-P3-3)', () => {
  beforeAll(async () => {
    await base.admin.query(
      `INSERT INTO labden.bitacora (laboratorio_id, autor_persona_id, es_operador, modo, accion)
       VALUES ($1, $2, false, 'normal', 'sesion_laboratorio_elegida'), ($3, $4, false, 'normal', 'sesion_laboratorio_elegida')`,
      [ID.labA, ID.ana, ID.labB, ID.beto],
    );
    // Dora ya tiene factor (bloque anterior): su sesión sin factor dejó de valer (Q16).
    await abrirSesion(base, 'p-dora-a-pasado', { persona: ID.dora, laboratorio: ID.labA, estado: 'pasado' });
  });

  it('AUD-030 el Administrador lee la bitácora de su laboratorio y ninguna fila de otro', async () => {
    await app('p-dora-a-pasado', async (c) => {
      expect(await contar(c, 'SELECT id FROM labden.bitacora')).toBeGreaterThan(0);
      expect(await contar(c, 'SELECT id FROM labden.bitacora WHERE laboratorio_id <> $1', [ID.labA])).toBe(0);
    });
  });

  it('D-AUD-1 D-P3-5 el titular con el factor pasado la lee aunque no tenga un rol que la traiga', async () => {
    await app(TOKEN_TITULAR, async (c) => {
      expect(await contar(c, 'SELECT id FROM labden.bitacora')).toBeGreaterThan(0);
    });
  });

  it('AUD-030 quien no tiene el permiso (Recepción) ve cero filas, con una sesión que sí vale', async () => {
    // `p-ana-pasado` vale (control positivo): las cero filas salen de la falta del permiso, no de una sesión muerta.
    await app('p-ana-pasado', async (c) => {
      expect(await valor(c, 'SELECT labden.laboratorio_actual()')).toBe(ID.labA);
      expect(await valor(c, "SELECT labden.tiene_permiso('consultar_bitacora')")).toBe(false);
      expect(await contar(c, 'SELECT id FROM labden.bitacora')).toBe(0);
    });
  });

  it('D-P3-3 el operador en acompañamiento no la lee', async () => {
    await app('p-oscar-acomp', async (c) => {
      expect(await valor(c, 'SELECT labden.laboratorio_actual()')).toBe(ID.labA);
      expect(await contar(c, 'SELECT id FROM labden.bitacora')).toBe(0);
    });
  });

  it('GEN-006 la aplicación no lee el identificador global del autor', async () => {
    await app('p-dora-a-pasado', (c) => rechaza(c, 'SELECT autor_persona_id FROM labden.bitacora', [], '42501'));
  });
});

const TOKEN_TITULAR = 'p-dora-b-pasado';
