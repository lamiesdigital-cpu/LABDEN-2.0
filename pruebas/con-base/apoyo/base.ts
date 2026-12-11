// Una base nueva por archivo de prueba (clon de la plantilla del arnés) y una conexión por cada cuenta real: nunca
// `SET ROLE` (plan de P3, 5.4). El administrador del arnés solo siembra datos y lee el catálogo.
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { prepararBase } from '../../../db/roles.ts';
import {
  entornoDePrueba,
  PLANTILLA_MIGRADA,
  PLANTILLA_VACIA,
  urlDeAdmin,
  urlDeCuenta,
  type EntornoDePrueba,
} from './entorno.ts';

export type CuentaLogin = 'labden_dueno' | 'labden_app' | 'labden_auth' | 'labden_respaldo';

export class BaseDePrueba {
  readonly clientes: pg.Client[] = [];
  private readonly persistentes = new Map<CuentaLogin, pg.Client>();

  readonly nombre: string;
  readonly entorno: EntornoDePrueba;
  readonly admin: pg.Client;

  constructor(nombre: string, entorno: EntornoDePrueba, admin: pg.Client) {
    this.nombre = nombre;
    this.entorno = entorno;
    this.admin = admin;
  }

  /** Conexión nueva con la cuenta real; se cierra al destruir la base. Sirve para pruebas con dos conexiones. */
  async cliente(cuenta: CuentaLogin): Promise<pg.Client> {
    const c = new pg.Client({ connectionString: urlDeCuenta(this.entorno, cuenta, this.nombre) });
    await c.connect();
    this.clientes.push(c);
    return c;
  }

  /** Otra conexión de administración (pruebas de bloqueos con dos transacciones abiertas a la vez). */
  async clienteAdmin(): Promise<pg.Client> {
    const c = new pg.Client({ connectionString: urlDeAdmin(this.entorno, this.nombre) });
    await c.connect();
    this.clientes.push(c);
    return c;
  }

  /** Espera, sin dormir a ciegas, a que alguna conexión de la base esté detenida esperando un bloqueo. */
  async esperarBloqueo(limiteMs = 5000): Promise<void> {
    const hasta = Date.now() + limiteMs;
    while (Date.now() < hasta) {
      const r = await this.admin.query(
        "SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock' AND pid <> pg_backend_pid()",
      );
      if (r.rowCount) return;
      await new Promise((ok) => setTimeout(ok, 20));
    }
    throw new Error('ninguna conexión llegó a esperar un bloqueo');
  }

  private async persistente(cuenta: CuentaLogin): Promise<pg.Client> {
    let c = this.persistentes.get(cuenta);
    if (!c) {
      c = await this.cliente(cuenta);
      this.persistentes.set(cuenta, c);
    }
    return c;
  }

  /** Una transacción con la cuenta real; confirma si `fn` termina y deshace si lanza. */
  async transaccion<T>(cuenta: CuentaLogin, fn: (c: pg.Client) => Promise<T>, token?: string): Promise<T> {
    const c = await this.persistente(cuenta);
    await c.query('BEGIN');
    try {
      // C1: el token viaja siempre como parámetro enlazado, nunca escrito dentro del texto de la consulta.
      if (token !== undefined) await c.query("SELECT set_config('app.sesion', $1, true)", [token]);
      const r = await fn(c);
      await c.query('COMMIT');
      return r;
    } catch (e) {
      await c.query('ROLLBACK').catch(() => undefined);
      throw e;
    }
  }

  /** Una transacción con la conexión de administración (solo para sembrar o para comprobar un rechazo del dueño). */
  async transaccionAdmin<T>(fn: (c: pg.Client) => Promise<T>): Promise<T> {
    await this.admin.query('BEGIN');
    try {
      const r = await fn(this.admin);
      await this.admin.query('COMMIT');
      return r;
    } catch (e) {
      await this.admin.query('ROLLBACK').catch(() => undefined);
      throw e;
    }
  }

  /** El mismo envoltorio que usará la capa de datos de la API (P4): fija `app.sesion` y corre. */
  conSesion<T>(token: string, cuenta: CuentaLogin, fn: (c: pg.Client) => Promise<T>): Promise<T> {
    return this.transaccion(cuenta, fn, token);
  }

  async destruir(): Promise<void> {
    await Promise.all(this.clientes.map((c) => c.end().catch(() => undefined)));
    await this.admin.end().catch(() => undefined);
    const raiz = new pg.Client({ connectionString: this.entorno.adminUrl });
    await raiz.connect();
    try {
      await raiz.query(`DROP DATABASE IF EXISTS ${this.nombre} WITH (FORCE)`);
    } finally {
      await raiz.end();
    }
  }
}

export async function crearBase(opciones: { migrada?: boolean } = {}): Promise<BaseDePrueba> {
  const entorno = entornoDePrueba();
  const nombre = `labden_t_${randomBytes(5).toString('hex')}`;
  const plantilla = opciones.migrada === false ? PLANTILLA_VACIA : PLANTILLA_MIGRADA;
  const raiz = new pg.Client({ connectionString: entorno.adminUrl });
  await raiz.connect();
  try {
    await raiz.query(`CREATE DATABASE ${nombre} TEMPLATE ${plantilla}`);
  } finally {
    await raiz.end();
  }
  const admin = new pg.Client({ connectionString: urlDeAdmin(entorno, nombre) });
  await admin.connect();
  // Los permisos de la base no viajan con la copia: se reaplican (Q21).
  await prepararBase(admin);
  return new BaseDePrueba(nombre, entorno, admin);
}
