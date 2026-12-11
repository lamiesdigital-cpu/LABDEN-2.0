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
