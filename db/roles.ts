// Cuentas de base y esquema (plan de P3, 5.2, T2 y T3). Las crea `instalar` con una conexión de administración y no las
// migraciones: las contraseñas no pueden vivir en SQL versionado. Todo es idempotente (se puede repetir).
import type { Client } from 'pg';
import { CUENTAS_DE_SERVICIO, type ClavesDeCuentas, type CuentaConClave, type CuentaDeServicio } from './entorno.ts';

const ATRIBUTOS = 'NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION';
const CON_LOGIN: ReadonlySet<CuentaDeServicio> = new Set([
  'labden_dueno',
  'labden_app',
  'labden_auth',
  'labden_respaldo',
]);
const VARIABLE_CLAVE: Record<CuentaConClave, string> = {
  labden_dueno: 'labden.clave_dueno',
  labden_app: 'labden.clave_app',
  labden_auth: 'labden.clave_auth',
  labden_respaldo: 'labden.clave_respaldo',
};

/**
 * Roles del clúster: atributos, contraseñas y pertenencias. Las contraseñas entran como parámetro enlazado de
 * `set_config(…, true)` y un bloque DO ejecuta `ALTER ROLE … PASSWORD` con `format('%L')`: el texto de la sentencia que
 * ve el registro del servidor no lleva el valor.
 */
export async function crearRoles(admin: Client, claves: ClavesDeCuentas): Promise<void> {
  for (const cuenta of CUENTAS_DE_SERVICIO) {
    const existe = await admin.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [cuenta]);
    const acceso = CON_LOGIN.has(cuenta) ? 'LOGIN' : 'NOLOGIN';
    // Los nombres salen de una lista fija, no de la entrada de nadie.
    if (existe.rowCount === 0) await admin.query(`CREATE ROLE ${cuenta} ${acceso} ${ATRIBUTOS}`);
    else await admin.query(`ALTER ROLE ${cuenta} ${acceso} ${ATRIBUTOS}`);
  }
  await admin.query('BEGIN');
  try {
    const cuentas = Object.keys(VARIABLE_CLAVE) as CuentaConClave[];
    await admin.query(
      `SELECT ${cuentas.map((_, i) => `set_config($${2 * i + 1}, $${2 * i + 2}, true)`).join(', ')}`,
      cuentas.flatMap((c) => [VARIABLE_CLAVE[c], claves[c]]),
    );
    await admin.query(`DO $$ BEGIN
      ${cuentas
        .map((c) => `EXECUTE format('ALTER ROLE ${c} PASSWORD %L', current_setting('${VARIABLE_CLAVE[c]}'));`)
        .join('\n      ')}
    END $$`);
    await admin.query('COMMIT');
  } catch (e) {
    await admin.query('ROLLBACK');
    throw e;
  }
  // T3: el dueño puede hacerse `labden_funciones` solo para crear funciones, sin heredar sus privilegios.
  await admin.query('GRANT labden_funciones TO labden_dueno WITH INHERIT FALSE, SET TRUE, ADMIN FALSE');
  // ADR-0002 C6 (propuestas que se miden): una transacción no se queda abierta para estirar una sesión.
  await admin.query("ALTER ROLE labden_app SET transaction_timeout = '30s'");
  await admin.query("ALTER ROLE labden_app SET idle_in_transaction_session_timeout = '10s'");
  // Una espera de bloqueo no retiene una conexión del grupo de la API hasta el tope de 30 s (plan de P4, riesgos;
  // revisor-seguridad, ronda 1 del plan, detalle 4). La API se niega a arrancar sin él (T8).
  await admin.query("ALTER ROLE labden_app SET lock_timeout = '5s'");
  // `validar_sesion` bloquea la fila de la cuenta: una transacción olvidada de `labden_auth` no debe detener los inicios
  // de sesión de esa persona (revisor-seguridad, menor 4).
  await admin.query("ALTER ROLE labden_auth SET idle_in_transaction_session_timeout = '10s'");
  await admin.query("ALTER ROLE labden_auth SET lock_timeout = '5s'");
  await admin.query("ALTER ROLE labden_auth SET transaction_timeout = '30s'");
  await comprobarPertenencias(admin);
}

/**
 * La única pertenencia permitida entre las cuentas es `labden_funciones` → `labden_dueno` (T3), con sus opciones exactas. Cualquier otra, puesta a
 * mano o por una instalación vieja (por ejemplo `pg_read_all_data` a `labden_app`), detiene la instalación: no se
 * quita sola, porque alguien la puso y debe revisarla una persona (revisor-seguridad, menor 3).
 */
export async function comprobarPertenencias(admin: Client): Promise<void> {
  const r = await admin.query<{ rol: string; miembro: string }>(
    `SELECT r.rolname AS rol, m.rolname AS miembro
       FROM pg_auth_members a JOIN pg_roles r ON r.oid = a.roleid JOIN pg_roles m ON m.oid = a.member
      WHERE (r.rolname = ANY($1) OR m.rolname = ANY($1))
        -- T3 exacta: SET sí, INHERIT no, ADMIN no.
        AND NOT (r.rolname = 'labden_funciones' AND m.rolname = 'labden_dueno'
                 AND a.set_option AND NOT a.inherit_option AND NOT a.admin_option)
        -- En un servidor administrado (Cloud SQL), quien crea un rol sin ser superusuario queda con ADMIN sobre él, sin
        -- INHERIT ni SET (PostgreSQL 16+): no le da acceso a lo del rol. Solo se exime al propio instalador.
        AND NOT (m.rolname = current_user AND a.admin_option AND NOT a.inherit_option AND NOT a.set_option)
      ORDER BY 1, 2`,
    [[...CUENTAS_DE_SERVICIO]],
  );
  if (r.rows.length > 0) {
    const lista = r.rows.map((f) => `${f.miembro} es miembro de ${f.rol}`).join('; ');
    throw new Error(`pertenencias no permitidas entre cuentas de base: ${lista}. Revísalas y quítalas a mano.`);
  }
}

/**
 * Permisos de la base actual y el esquema `labden`. Se reaplica tras cada `CREATE DATABASE … TEMPLATE`, porque los
 * permisos de la base no viajan con la copia (Q21).
 */
export async function prepararBase(admin: Client): Promise<void> {
  const servicio = CUENTAS_DE_SERVICIO.join(', ');
  await admin.query(`DO $$ BEGIN
    EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database());
    EXECUTE format('REVOKE CREATE, TEMPORARY ON DATABASE %I FROM ${servicio}', current_database());
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO labden_dueno, labden_app, labden_auth, labden_respaldo', current_database());
  END $$`);
  await admin.query('REVOKE ALL ON SCHEMA public FROM PUBLIC');
  await admin.query('CREATE SCHEMA IF NOT EXISTS labden AUTHORIZATION labden_dueno');
  await admin.query('REVOKE ALL ON SCHEMA labden FROM PUBLIC');
  await admin.query('GRANT USAGE ON SCHEMA labden TO labden_funciones, labden_app, labden_auth, labden_respaldo');
  // Las funciones de `labden_funciones` no nacen ejecutables por todos (ADR-0002).
  await admin.query('ALTER DEFAULT PRIVILEGES FOR ROLE labden_funciones REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC');
}
