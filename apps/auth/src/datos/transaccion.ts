// Envoltorio de transacción del servicio de inicio de sesión (plan de P5, T2 y sección 5; ADR-0002 C1, «un solo
// envoltorio de transacción»; misma idea que apps/api/src/datos/con-sesion.ts).
// Regla: es la única pieza de apps/auth que llama a `set_config`. El token, si hace falta (las funciones de la base que
// leen la sesión), viaja como parámetro enlazado de `set_config('app.sesion', $1, true)` y vive solo en su transacción.
// Casos límite (los mismos de la API):
// - el ejecutor lanza si alguien lo usa después de cerrar la transacción;
// - si al cerrar quedan consultas en vuelo, o si falla el COMMIT o el ROLLBACK, la conexión se destruye en vez de volver
//   al grupo con una transacción abierta o con el token fijado;
// - mientras la conexión está prestada el envoltorio pone su oyente de errores, que la marca para destruirla;
// - un COMMIT que PostgreSQL responde con la etiqueta ROLLBACK (transacción abortada) es un error: nada quedó guardado.
// `conConexion` presta una conexión sin transacción, para lo que necesita un candado de sesión (la purga, T9).
import type pg from 'pg';

export interface Ejecutor {
  consultar<F extends Record<string, unknown> = Record<string, unknown>>(
    texto: string,
    valores?: readonly unknown[],
  ): Promise<F[]>;
}

export interface GrupoDeConexiones {
  connect(): Promise<pg.PoolClient>;
}

export class ErrorTransaccionAbortada extends Error {
  override readonly name = 'ErrorTransaccionAbortada';
  constructor() {
    super('la transacción estaba abortada: no se confirmó nada');
  }
}

export class ErrorEjecutorCerrado extends Error {
  override readonly name = 'ErrorEjecutorCerrado';
  constructor() {
    super('el ejecutor se usó fuera de su transacción');
  }
}

export interface OpcionesTransaccion<T> {
  /** Token de la cookie de sesión, para las funciones de la base que leen `app.sesion`. */
  token?: string | null;
  /** Confirma si devuelve `true` (por omisión, siempre); si no, deshace y devuelve el resultado igual. */
  confirmar?: (resultado: T) => boolean;
}

async function conCliente<T>(
  grupo: GrupoDeConexiones,
  trabajo: (cliente: pg.PoolClient, ejecutor: Ejecutor, cerrar: () => number, destruirla: () => void) => Promise<T>,
): Promise<T> {
  const cliente = await grupo.connect();
  let cerrado = false;
  let enVuelo = 0;
  let destruir = false;
  const alFallar = () => {
    destruir = true;
  };
  cliente.on('error', alFallar);
  const ejecutor: Ejecutor = {
    async consultar<F extends Record<string, unknown>>(texto: string, valores?: readonly unknown[]) {
      if (cerrado) throw new ErrorEjecutorCerrado();
      enVuelo += 1;
      try {
        const r = await cliente.query<F>(texto, valores as unknown[] | undefined);
        return r.rows;
      } finally {
        enVuelo -= 1;
      }
    },
  };
  const cerrar = () => {
    cerrado = true;
    return enVuelo;
  };
  try {
    return await trabajo(cliente, ejecutor, cerrar, alFallar);
  } finally {
    cerrado = true;
    if (enVuelo > 0) destruir = true;
    if (!destruir) cliente.removeListener('error', alFallar);
    cliente.release(destruir ? true : undefined);
  }
}

/** Corre `trabajo` en una transacción. Confirma salvo que `confirmar` diga que no; si `trabajo` lanza, deshace. */
export function enTransaccion<T>(
  grupo: GrupoDeConexiones,
  trabajo: (ejecutor: Ejecutor) => Promise<T>,
  opciones: OpcionesTransaccion<T> = {},
): Promise<T> {
  return conCliente(grupo, async (cliente, ejecutor, cerrar, destruirla) => {
    let abierta = false;
    try {
      await cliente.query('BEGIN');
      abierta = true;
      if (opciones.token) await cliente.query("SELECT set_config('app.sesion', $1, true)", [opciones.token]);
      const resultado = await trabajo(ejecutor);
      const quedanEnVuelo = cerrar() > 0;
      const confirmar = !quedanEnVuelo && (opciones.confirmar ?? (() => true))(resultado);
      abierta = false;
      try {
        const cierre = await cliente.query(confirmar ? 'COMMIT' : 'ROLLBACK');
        if (confirmar && cierre.command !== 'COMMIT') throw new ErrorTransaccionAbortada();
        if (quedanEnVuelo) throw new ErrorTransaccionAbortada();
      } catch (e) {
        destruirla();
        throw e;
      }
      return resultado;
    } finally {
      cerrar();
      if (abierta) {
        try {
          await cliente.query('ROLLBACK');
        } catch {
          // La conexión ya no es confiable: se destruye y el error original sigue su camino.
          destruirla();
        }
      }
    }
  });
}

/**
 * Presta una conexión sin transacción (cada sentencia se confirma sola). Solo para candados de sesión: si `trabajo`
 * lanza, la conexión se destruye, porque podría volver al grupo con un candado de sesión puesto.
 */
export function conConexion<T>(grupo: GrupoDeConexiones, trabajo: (ejecutor: Ejecutor) => Promise<T>): Promise<T> {
  return conCliente(grupo, async (_cliente, ejecutor, cerrar, destruirla) => {
    try {
      return await trabajo(ejecutor);
    } catch (e) {
      destruirla();
      throw e;
    } finally {
      cerrar();
    }
  });
}
