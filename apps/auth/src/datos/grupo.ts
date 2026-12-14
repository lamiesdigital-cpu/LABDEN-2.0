// Grupo de conexiones de `labden_auth` y su comprobación al arrancar (plan de P5, T2; GEN-132, GEN-150; ADR-0002 C1 y
// C6). Es, con el envoltorio de transacción de esta carpeta, lo único de apps/auth que importa `pg`.
// Reglas (las mismas de apps/api/src/datos/grupo.ts, compartidas en @labden/config):
// - la URL no lleva `sslmode`, `host`, `hostaddr` ni `options`, y el grupo recibe los campos ya separados;
// - fuera de local, TLS con verificación del certificado y la CA del servidor por variable, y `pg_stat_ssl` confirma
//   que la conexión va cifrada;
// - el servicio no arranca si la cuenta no es `labden_auth`, si tiene `rolsuper` o `rolbypassrls`, si faltan sus
//   tiempos máximos (`db/roles.ts`: 30 s, 10 s y 5 s), si el servidor registra los valores de los parámetros o si
//   `pgaudit.log_parameter` está encendido: el servicio manda hashes de contraseñas y tokens como parámetros.
// Los mensajes nunca repiten la URL ni la clave.
import pg from 'pg';
import {
  CONSULTA_ESTADO_DE_LA_CONEXION,
  ErrorDeConfiguracion,
  motivosDeConexionDeServicio,
  motivoUrlDeServicio,
  type EstadoDeLaConexion,
} from '@labden/config';
import type { Registro } from '@labden/servidor';

export const CUENTA_AUTH = 'labden_auth';
/** Propuesta del agente: se ajusta al medir. */
export const TAMANO_DEL_GRUPO_AUTH = 10;
export const ESPERA_POR_CONEXION_AUTH_MS = 5000;

export interface DestinoDeBaseAuth {
  url: string;
  local: boolean;
  ca?: string | undefined;
}

export function motivoUrlAuth(url: string): string | null {
  return motivoUrlDeServicio(url, CUENTA_AUTH);
}

export function opcionesDelGrupoAuth(destino: DestinoDeBaseAuth): pg.PoolConfig {
  const motivo = motivoUrlAuth(destino.url);
  if (motivo) throw new ErrorDeConfiguracion(`LABDEN_BD_AUTH_URL: ${motivo}.`);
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
    max: TAMANO_DEL_GRUPO_AUTH,
    connectionTimeoutMillis: ESPERA_POR_CONEXION_AUTH_MS,
    application_name: 'labden-auth',
  };
}

/** El grupo, con su oyente de errores (GEN-045): registra solo el nombre y el código, nunca el objeto del error. */
export function crearGrupoAuth(destino: DestinoDeBaseAuth, registro: Registro): pg.Pool {
  const grupo = new pg.Pool(opcionesDelGrupoAuth(destino));
  grupo.on('error', (e: Error & { code?: unknown }) => {
    registro.error('una conexión libre del grupo falló', {
      tipo: e.name,
      codigo: typeof e.code === 'string' ? e.code : undefined,
    });
  });
  return grupo;
}

/** Se niega a seguir si la conexión no cumple T2. Lanza `ErrorDeConfiguracion` con todos los motivos. */
export async function comprobarConexionAuth(grupo: pg.Pool, local: boolean): Promise<void> {
  const cliente = await grupo.connect();
  try {
    const r = await cliente.query<EstadoDeLaConexion>(CONSULTA_ESTADO_DE_LA_CONEXION);
    const estado = r.rows[0];
    if (!estado) throw new ErrorDeConfiguracion('No se pudo leer el estado de la conexión del servicio.');
    const motivos = motivosDeConexionDeServicio(estado, local, CUENTA_AUTH);
    if (motivos.length > 0) {
      throw new ErrorDeConfiguracion(
        `La conexión del servicio de inicio de sesión no es segura: ${motivos.join('; ')}.`,
      );
    }
  } finally {
    cliente.release();
  }
}
