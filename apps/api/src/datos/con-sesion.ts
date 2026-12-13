// Envoltorio de transacción con sesión (plan de P4, T1 y T2; ADR-0002 C1, «un solo envoltorio de transacción»).
// Regla: es la única pieza de la API que llama a `set_config`. El token viaja siempre como parámetro enlazado de
// `set_config('app.sesion', $1, true)`, nunca escrito en el texto de la consulta, y vive solo en su transacción
// (`true` = local a la transacción: tras COMMIT o ROLLBACK la conexión ya no lo tiene).
// Casos límite (revisor-seguridad, ronda 1 del plan, detalle 1):
// - el ejecutor lanza si alguien lo usa después de cerrar la transacción (un `await` olvidado no consulta en una conexión
//   que ya tomó otra petición, con la sesión de otra);
// - si al cerrar quedan consultas en vuelo, o si falla el COMMIT o el ROLLBACK, la conexión se destruye en vez de volver
//   al grupo con una transacción abierta o con el token fijado;
// - mientras la conexión está prestada, `pg-pool` le quita su oyente de errores: si el servidor la corta entre dos
//   consultas (tiempo máximo de inactividad, reinicio), el evento `error` sin oyente tumbaría el proceso. El envoltorio
//   pone el suyo, que marca la conexión para destruirla; la siguiente consulta falla por su cuenta.
import type pg from 'pg';

/** Lo único que ven los repositorios: consultas parametrizadas dentro de la transacción de la petición. */
export interface Ejecutor {
  consultar<F extends Record<string, unknown> = Record<string, unknown>>(
    texto: string,
    valores?: readonly unknown[],
  ): Promise<F[]>;
}

/** El grupo de conexiones visto por el envoltorio (un `pg.Pool`, o un doble en las pruebas sin base). */
export interface GrupoDeConexiones {
  connect(): Promise<pg.PoolClient>;
}

export const MENSAJE_EJECUTOR_CERRADO = 'el ejecutor se usó fuera de su transacción';

export class ErrorTransaccionAbortada extends Error {
  override readonly name = 'ErrorTransaccionAbortada';
  constructor() {
    super('la transacción estaba abortada: no se confirmó nada');
  }
}

export class ErrorEjecutorCerrado extends Error {
  override readonly name = 'ErrorEjecutorCerrado';
  constructor() {
    super(MENSAJE_EJECUTOR_CERRADO);
  }
}

/**
 * Corre `trabajo` en una transacción con el token de la sesión fijado. Confirma si `debeConfirmar` (por omisión, siempre)
 * devuelve `true` al terminar `trabajo`; si no, o si `trabajo` lanza, deshace. Libera la conexión siempre.
 */
export async function conSesion<T>(
  grupo: GrupoDeConexiones,
  token: string,
  trabajo: (ejecutor: Ejecutor) => Promise<T>,
  debeConfirmar: (resultado: T) => boolean = () => true,
): Promise<T> {
  const cliente = await grupo.connect();
  let cerrado = false;
  let enVuelo = 0;
  let abierta = false;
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
  try {
    await cliente.query('BEGIN');
    abierta = true;
    await cliente.query("SELECT set_config('app.sesion', $1, true)", [token]);
    const resultado = await trabajo(ejecutor);
    cerrado = true;
    // Una consulta que sigue en vuelo al terminar el trabajo (lanzada sin esperar) no se confirma: se deshace, la
    // conexión se destruye y, si se iba a confirmar, es un error, para que la respuesta no sea un éxito con nada guardado
    // (auditor-fable, recomendación 2; revisor-seguridad, ronda 2 de P4).
    const quedanEnVuelo = enVuelo > 0;
    const confirmar = !quedanEnVuelo && debeConfirmar(resultado);
    if (quedanEnVuelo) destruir = true;
    abierta = false;
    try {
      const cierre = await cliente.query(confirmar ? 'COMMIT' : 'ROLLBACK');
      // PostgreSQL responde a un COMMIT de una transacción abortada con la etiqueta ROLLBACK y sin error: si el
      // manejador atrapó un error de base y devolvió 200, nada quedó guardado y la respuesta no puede ser un éxito
      // (revisor-seguridad, ronda 1 de P4, menor 2).
      if (confirmar && cierre.command !== 'COMMIT') throw new ErrorTransaccionAbortada();
      if (quedanEnVuelo && debeConfirmar(resultado)) throw new ErrorTransaccionAbortada();
    } catch (e) {
      destruir = true;
      throw e;
    }
    return resultado;
  } finally {
    cerrado = true;
    if (abierta) {
      try {
        await cliente.query('ROLLBACK');
      } catch {
        // La conexión ya no es confiable: se destruye abajo y el error original sigue su camino.
        destruir = true;
      }
    }
    if (enVuelo > 0) destruir = true;
    // Si vuelve al grupo, el grupo pone su oyente y el nuestro se quita (no se acumula uno por petición). Si se destruye,
    // el nuestro se queda para el error que pueda llegar mientras se cierra.
    if (!destruir) cliente.removeListener('error', alFallar);
    cliente.release(destruir ? true : undefined);
  }
}
