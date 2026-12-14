// Grupo de conexiones de `labden_app` y su comprobación al arrancar (plan de P4, T8; GEN-132, GEN-150; ADR-0002 C1 y C6).
// Reglas:
// - La URL no lleva `sslmode`, `host`, `hostaddr` ni `options`: `pg` deja que la cadena de conexión gane sobre el objeto
//   `ssl` y sobre los ajustes de la cuenta (`pg/lib/connection-parameters.js`), así que una URL con `sslmode=disable`
//   anularía la verificación y una con `options` pisaría los tiempos máximos (revisor-seguridad, ronda 1 del plan,
//   detalle 2). Por eso el grupo no recibe la cadena: recibe los campos ya separados y el TLS lo decide la API.
// - Fuera de local: TLS con verificación del certificado y la CA del servidor por variable; ya conectada, la API confirma
//   en `pg_stat_ssl` que la conexión va cifrada.
// - La API se niega a arrancar si la cuenta no es `labden_app` (en la URL o en `current_user`), si tiene `rolsuper` o
//   `rolbypassrls`, si faltan los tiempos máximos de la cuenta, si el servidor registra los valores de los parámetros
//   (`log_parameter_max_length` o `..._on_error` distintos de 0) o si `pgaudit.log_parameter` está encendido: el token
//   viaja como parámetro y quedaría en el registro (C1; `docs/AMENAZAS.md`, defensa 3).
// Los mensajes nunca repiten la URL ni la clave.
import pg from 'pg';
import {
  CONSULTA_ESTADO_DE_LA_CONEXION,
  ErrorDeConfiguracion,
  motivoNoLocal,
  motivosDeConexionDeServicio,
  motivoUrlDeServicio,
  type EstadoDeLaConexion,
} from '@labden/config';
import type { Registro } from '@labden/servidor';

export const CUENTA_APP = 'labden_app';
/** Propuesta del plan de P4 (sección 12): se ajustan al medir. */
export const TAMANO_DEL_GRUPO = 10;
export const ESPERA_POR_CONEXION_MS = 5000;

export interface DestinoDeBase {
  url: string;
  /** Si la corrida es local (`motivoNoLocal`); fuera de local se exige TLS verificado. */
  local: boolean;
  /** CA del servidor (PEM). Obligatoria fuera de local. */
  ca?: string | undefined;
}

/** Por qué la URL no sirve para la API, o `null` si sirve. Nunca repite la URL. */
export function motivoUrlInvalida(url: string): string | null {
  return motivoUrlDeServicio(url, CUENTA_APP);
}

/** ¿La corrida es local? El mismo criterio de P3c (ADR-0008 sección 3.1). */
export function esLocal(entorno: Record<string, string | undefined>, url: string): boolean {
  return motivoNoLocal(entorno, url) === null;
}

/** Opciones del grupo, con los campos separados (nunca `connectionString`) y el TLS de la API. */
export function opcionesDelGrupo(destino: DestinoDeBase): pg.PoolConfig {
  const motivo = motivoUrlInvalida(destino.url);
  if (motivo) throw new ErrorDeConfiguracion(`LABDEN_BD_APP_URL: ${motivo}.`);
  const u = new URL(destino.url);
  let ssl: pg.PoolConfig['ssl'] = false;
  if (!destino.local) {
    if (!destino.ca) throw new ErrorDeConfiguracion('LABDEN_BD_CA: fuera de local hace falta la CA del servidor.');
    ssl = { rejectUnauthorized: true, ca: destino.ca, servername: u.hostname };
  }
  return {
    host: u.hostname.replace(/^\[(.*)\]$/, '$1'),
    port: u.port ? Number(u.port) : 5432,
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.slice(1)),
    ssl,
    max: TAMANO_DEL_GRUPO,
    connectionTimeoutMillis: ESPERA_POR_CONEXION_MS,
    application_name: 'labden-api',
  };
}

/**
 * El grupo, con su oyente de errores: si el servidor corta una conexión libre (reinicio, failover, tiempo máximo),
 * `pg-pool` la reemite en el grupo y, sin oyente, la excepción tumbaría el proceso (GEN-045; revisor-spec, ronda 1 de
 * P4). Se registra solo el nombre y el código: el objeto del error trae el cliente, con la clave de la cuenta.
 */
export function crearGrupo(destino: DestinoDeBase, registro: Registro): pg.Pool {
  const grupo = new pg.Pool(opcionesDelGrupo(destino));
  grupo.on('error', (e: Error & { code?: unknown }) => {
    registro.error('una conexión libre del grupo falló', {
      tipo: e.name,
      codigo: typeof e.code === 'string' ? e.code : undefined,
    });
  });
  return grupo;
}

/** Lista de motivos por los que la conexión no es segura para la API (vacía si lo es). Exportada para las pruebas. */
export function motivosDeConexionInsegura(e: EstadoDeLaConexion, local: boolean): string[] {
  return motivosDeConexionDeServicio(e, local, CUENTA_APP);
}

/** Se niega a seguir si la conexión no cumple T8. Lanza `ErrorDeConfiguracion` con todos los motivos. */
export async function comprobarConexion(grupo: pg.Pool, local: boolean): Promise<void> {
  const cliente = await grupo.connect();
  try {
    const r = await cliente.query<EstadoDeLaConexion>(CONSULTA_ESTADO_DE_LA_CONEXION);
    const estado = r.rows[0];
    if (!estado) throw new ErrorDeConfiguracion('No se pudo leer el estado de la conexión de la API.');
    const motivos = motivosDeConexionInsegura(estado, local);
    if (motivos.length > 0) {
      throw new ErrorDeConfiguracion(`La conexión de la API no es segura: ${motivos.join('; ')}.`);
    }
  } finally {
    cliente.release();
  }
}
