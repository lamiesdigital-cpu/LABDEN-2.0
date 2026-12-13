// Cuentas de base, permisos de la base y del esquema, y contraseñas sin rastro (plan de P3, 5.2 y 8.2; GEN-103,
// GEN-150; ADR-0002 «Cuentas de base»). Se prueba sobre una base clonada: los permisos de base no viajan en la plantilla.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pg from 'pg';
import { CARPETA_MIGRACIONES, instalar } from '../../db/instalar.ts';
import { comprobarPertenencias } from '../../db/roles.ts';
import { urlDeAdmin } from './apoyo/entorno.ts';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { filas, valor } from './apoyo/comprobar.ts';
import { ajustarServidor, registroDelServidor, restablecerServidor } from './apoyo/servidor.ts';

const CUENTAS = ['labden_dueno', 'labden_funciones', 'labden_app', 'labden_auth', 'labden_respaldo'];
let base: BaseDePrueba;

beforeAll(async () => {
  base = await crearBase({ migrada: false });
});
afterAll(async () => {
  await restablecerServidor(base.admin, [
    'log_statement',
    'log_parameter_max_length',
    'log_parameter_max_length_on_error',
  ]).catch(() => undefined);
  await base.destruir();
});

describe('cuentas de base', () => {
  it('GEN-103 las cinco existen, ninguna es superusuario ni tiene BYPASSRLS, CREATEDB, CREATEROLE ni REPLICATION', async () => {
    const r = await filas(
      base.admin,
      `SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolreplication, rolcanlogin
       FROM pg_roles WHERE rolname LIKE 'labden\\_%' ORDER BY rolname`,
    );
    expect(r.map((x) => x['rolname'])).toEqual([...CUENTAS].sort());
    for (const x of r) {
      expect([x['rolsuper'], x['rolbypassrls'], x['rolcreatedb'], x['rolcreaterole'], x['rolreplication']]).toEqual([
        false,
        false,
        false,
        false,
        false,
      ]);
    }
  });

  it('solo labden_funciones no entra por la red', async () => {
    const r = await filas<{ rolname: string; rolcanlogin: boolean }>(
      base.admin,
      "SELECT rolname, rolcanlogin FROM pg_roles WHERE rolname LIKE 'labden\\_%' ORDER BY rolname",
    );
    expect(r.filter((x) => !x.rolcanlogin).map((x) => x.rolname)).toEqual(['labden_funciones']);
  });

  it('T3 la única pertenencia entre roles es labden_dueno en labden_funciones, solo con SET', async () => {
    const r = await filas(
      base.admin,
      `SELECT m.rolname AS miembro, r.rolname AS rol, a.inherit_option, a.set_option, a.admin_option
       FROM pg_auth_members a JOIN pg_roles r ON r.oid = a.roleid JOIN pg_roles m ON m.oid = a.member
       WHERE r.rolname LIKE 'labden\\_%' OR m.rolname LIKE 'labden\\_%'`,
    );
    expect(r).toEqual([
      {
        miembro: 'labden_dueno',
        rol: 'labden_funciones',
        inherit_option: false,
        set_option: true,
        admin_option: false,
      },
    ]);
  });

  it('cada cuenta con inicio de sesión entra con su contraseña, y una contraseña ajena no sirve', async () => {
    for (const cuenta of ['labden_dueno', 'labden_app', 'labden_auth', 'labden_respaldo'] as const) {
      const c = await base.cliente(cuenta);
      expect(await valor(c, 'SELECT current_user')).toBe(cuenta);
    }
    const mal = new pg.Client({
      connectionString: `postgres://labden_app:${base.entorno.claves.labden_auth}@${new URL(base.entorno.adminUrl).host}/${base.nombre}`,
    });
    await expect(mal.connect()).rejects.toThrow();
    await mal.end().catch(() => undefined);
  });

  it('GEN-103 la base no da nada a PUBLIC y solo CONNECT a las cuentas con inicio de sesión', async () => {
    const r = await filas<{ grantee: string; privilege_type: string }>(
      base.admin,
      `SELECT CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS grantee, a.privilege_type
       FROM pg_database d, aclexplode(d.datacl) a WHERE d.datname = current_database()
       AND (a.grantee = 0 OR a.grantee::regrole::text LIKE 'labden\\_%') ORDER BY 1, 2`,
    );
    expect(r).toEqual([
      { grantee: 'labden_app', privilege_type: 'CONNECT' },
      { grantee: 'labden_auth', privilege_type: 'CONNECT' },
      { grantee: 'labden_dueno', privilege_type: 'CONNECT' },
      { grantee: 'labden_respaldo', privilege_type: 'CONNECT' },
    ]);
  });

  it('GEN-103 el esquema public no da nada a PUBLIC y labden solo da USAGE a las cinco (el dueño lo tiene todo)', async () => {
    const publico = await filas(
      base.admin,
      `SELECT 1 FROM pg_namespace n, aclexplode(n.nspacl) a WHERE n.nspname = 'public' AND a.grantee = 0`,
    );
    expect(publico).toEqual([]);
    const labden = await filas<{ grantee: string; privilege_type: string }>(
      base.admin,
      `SELECT CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS grantee, a.privilege_type
       FROM pg_namespace n, aclexplode(n.nspacl) a WHERE n.nspname = 'labden' ORDER BY 1, 2`,
    );
    expect(labden.filter((x) => x.grantee !== 'labden_dueno')).toEqual([
      { grantee: 'labden_app', privilege_type: 'USAGE' },
      { grantee: 'labden_auth', privilege_type: 'USAGE' },
      { grantee: 'labden_funciones', privilege_type: 'USAGE' },
      { grantee: 'labden_respaldo', privilege_type: 'USAGE' },
    ]);
    expect(await valor(base.admin, "SELECT nspowner::regrole::text FROM pg_namespace WHERE nspname = 'labden'")).toBe(
      'labden_dueno',
    );
  });

  it('GEN-103 ninguna cuenta de servicio crea objetos ni tablas temporales', async () => {
    for (const cuenta of ['labden_app', 'labden_auth', 'labden_respaldo'] as const) {
      const c = await base.cliente(cuenta);
      await expect(c.query('CREATE TABLE labden.intrusa (x int)')).rejects.toThrow();
      await expect(c.query('CREATE TEMP TABLE intrusa (x int)')).rejects.toThrow();
      await expect(c.query('CREATE TABLE public.intrusa (x int)')).rejects.toThrow();
    }
  });

  it('ADR-0002 pg_default_acl no da permisos a PUBLIC ni a una cuenta de servicio distinta del dueño del objeto', async () => {
    const r = await filas<{ dueno: string; grantee: string }>(
      base.admin,
      `SELECT d.defaclrole::regrole::text AS dueno, CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS grantee
       FROM pg_default_acl d, aclexplode(d.defaclacl) a
       WHERE a.grantee = 0 OR (a.grantee::regrole::text LIKE 'labden\\_%' AND a.grantee <> d.defaclrole)`,
    );
    expect(r).toEqual([]);
    // Y la de las funciones de labden_funciones existe: sin ella nacerían ejecutables por todos.
    const f = await valor<string>(
      base.admin,
      "SELECT count(*) FROM pg_default_acl WHERE defaclrole = 'labden_funciones'::regrole AND defaclobjtype = 'f'",
    );
    expect(Number(f)).toBe(1);
  });

  // P4: más `lock_timeout`, para que una espera de bloqueo no retenga una conexión del grupo de la API (plan de P4,
  // riesgos; revisor-seguridad, ronda 1 del plan, detalle 4).
  it('ADR-0002 C6 labden_app lleva sus tiempos máximos de transacción y de espera de bloqueo', async () => {
    const r = await valor<string[]>(
      base.admin,
      "SELECT setconfig FROM pg_db_role_setting WHERE setrole = 'labden_app'::regrole AND setdatabase = 0",
    );
    expect([...r].sort()).toEqual([
      'idle_in_transaction_session_timeout=10s',
      'lock_timeout=5s',
      'transaction_timeout=30s',
    ]);
  });

  it('ADR-0008 2.1 labden_auth lleva tiempo máximo de transacción inactiva y de espera de bloqueo', async () => {
    const r = await valor<string[]>(
      base.admin,
      "SELECT setconfig FROM pg_db_role_setting WHERE setrole = 'labden_auth'::regrole AND setdatabase = 0",
    );
    expect([...r].sort()).toEqual([
      'idle_in_transaction_session_timeout=10s',
      'lock_timeout=5s',
      'transaction_timeout=30s',
    ]);
  });

  it('ADR-0002 instalar se detiene si una cuenta tiene una pertenencia que no es la de T3', async () => {
    const entorno = { adminUrl: urlDeAdmin(base.entorno, base.nombre), claves: base.entorno.claves };
    await base.admin.query('GRANT pg_read_all_data TO labden_app');
    try {
      await expect(instalar(entorno, CARPETA_MIGRACIONES)).rejects.toThrow(/labden_app es miembro de pg_read_all_data/);
    } finally {
      await base.admin.query('REVOKE pg_read_all_data FROM labden_app');
    }
    // Quitada la pertenencia, la instalación sigue.
    await expect(instalar(entorno, CARPETA_MIGRACIONES)).resolves.toBeInstanceOf(Array);
  });

  it('ADR-0002 la pertenencia de T3 queda con sus opciones exactas; la de solo administrar del instalador no detiene', async () => {
    const entorno = { adminUrl: urlDeAdmin(base.entorno, base.nombre), claves: base.entorno.claves };
    // T3 con INHERIT: el dueño heredaría los privilegios de las funciones. instalar la deja otra vez exacta (la misma
    // concesión se reescribe) y la comprobación, que exige las opciones exactas, ya no la ve.
    await base.admin.query('GRANT labden_funciones TO labden_dueno WITH INHERIT TRUE');
    await instalar(entorno, CARPETA_MIGRACIONES);
    const t3 = await filas<{ inherit_option: boolean; set_option: boolean; admin_option: boolean }>(
      base.admin,
      `SELECT a.inherit_option, a.set_option, a.admin_option FROM pg_auth_members a
        WHERE a.roleid = 'labden_funciones'::regrole AND a.member = 'labden_dueno'::regrole`,
    );
    expect(t3).toEqual([{ inherit_option: false, set_option: true, admin_option: false }]);
    // En un servidor administrado (Cloud SQL), quien crea un rol queda con ADMIN sin INHERIT ni SET: no da acceso.
    await base.admin.query('GRANT labden_app TO CURRENT_USER WITH ADMIN TRUE, INHERIT FALSE, SET FALSE');
    try {
      await expect(instalar(entorno, CARPETA_MIGRACIONES)).resolves.toBeInstanceOf(Array);
    } finally {
      await base.admin.query('REVOKE labden_app FROM CURRENT_USER');
    }
  });

  it('ADR-0002 comprobarPertenencias detecta una T3 con INHERIT dada por otro otorgante (la que instalar no reescribe)', async () => {
    await base.admin.query('CREATE ROLE labden_prueba_otorgante NOLOGIN');
    try {
      await base.admin.query(
        'GRANT labden_funciones TO labden_prueba_otorgante WITH ADMIN TRUE, INHERIT FALSE, SET FALSE',
      );
      await base.admin.query(
        'GRANT labden_funciones TO labden_dueno WITH INHERIT TRUE, SET TRUE GRANTED BY labden_prueba_otorgante',
      );
      await expect(comprobarPertenencias(base.admin)).rejects.toThrow(/labden_dueno es miembro de labden_funciones/);
    } finally {
      await base.admin.query('REVOKE labden_funciones FROM labden_dueno GRANTED BY labden_prueba_otorgante');
      await base.admin.query('REVOKE labden_funciones FROM labden_prueba_otorgante');
      await base.admin.query('DROP ROLE labden_prueba_otorgante');
    }
    await expect(comprobarPertenencias(base.admin)).resolves.toBeUndefined();
  });

  it('instalar dos veces no falla y deja lo mismo', async () => {
    const entorno = { adminUrl: urlDeAdmin(base.entorno, base.nombre), claves: base.entorno.claves };
    const primera = await instalar(entorno, CARPETA_MIGRACIONES);
    const segunda = await instalar(entorno, CARPETA_MIGRACIONES);
    expect(segunda).toEqual([]);
    expect(primera.length).toBeGreaterThanOrEqual(0);
  });

  it('GEN-150 las contraseñas no aparecen en el registro del servidor ni con todas las sentencias registradas', async () => {
    await ajustarServidor(base.admin, {
      log_statement: 'all',
      log_parameter_max_length: '0',
      log_parameter_max_length_on_error: '0',
    });
    const entorno = { adminUrl: urlDeAdmin(base.entorno, base.nombre), claves: base.entorno.claves };
    await instalar(entorno, CARPETA_MIGRACIONES);
    await new Promise((r) => setTimeout(r, 500));
    const registro = registroDelServidor(base.entorno);
    // Control: el registro sí está encendido y ve la sentencia, solo que sin el valor.
    expect(registro).toContain('ALTER ROLE labden_app PASSWORD %L');
    for (const clave of Object.values(base.entorno.claves)) expect(registro).not.toContain(clave);
  });

  it('Q21 los ajustes globales de la prueba anterior se restablecen y los valores vuelven a los de fábrica', async () => {
    await restablecerServidor(base.admin, [
      'log_statement',
      'log_parameter_max_length',
      'log_parameter_max_length_on_error',
    ]);
    const r = await filas<{ name: string; setting: string; source: string }>(
      base.admin,
      "SELECT name, setting, source FROM pg_settings WHERE name IN ('log_statement','log_parameter_max_length','log_parameter_max_length_on_error')",
    );
    for (const x of r) expect(x.source, x.name).not.toBe('configuration file');
    expect(r.find((x) => x.name === 'log_statement')?.setting).toBe('none');
  });
});
