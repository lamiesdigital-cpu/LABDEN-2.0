// Sentencias de la purga (plan de P5, T9; ADR-0005; plan de P4 §16). Única capa que borra en bloque `sesiones`,
// `intentos`, `enlaces`, la bandeja de avisos y la de correos. Por lotes de tamaño fijo, para no tener un borrado largo
// con bloqueos.
// Qué se borra: las sesiones cuyo `vence` pasó hace más de 24 h (retiradas o no: un identificador retirado se conserva
// hasta que vencería su sesión, y la retención de 24 h la aceptó David el 2026-12-13, D-P5-9), las `pendiente` ya
// vencidas y las filas de `intentos` vencidas. Lo vigente no se toca.
import type { Ejecutor } from '../datos/transaccion.ts';

export const RETENCION_TRAS_VENCER = '24 hours';

export async function tomarCandado(e: Ejecutor, candado: number): Promise<boolean> {
  const [fila] = await e.consultar<{ tomado: boolean }>('SELECT pg_try_advisory_lock($1) AS tomado', [candado]);
  return fila?.tomado === true;
}

export async function soltarCandado(e: Ejecutor, candado: number): Promise<void> {
  await e.consultar('SELECT pg_advisory_unlock($1)', [candado]);
}

/** Lo que hizo un lote: cuántas filas eligió (las de cuentas ocupadas no entran) y cuántas borró. */
export interface Lote {
  elegidas: number;
  borradas: number;
}

const purgable = (ahora: string) => `(s.vence < ${ahora} - interval '${RETENCION_TRAS_VENCER}'
   OR (s.estado_factor = 'pendiente' AND s.vence <= ${ahora}))`;
/** Para elegir el lote: `now()` es estable y deja usar el índice de `vence` (con `clock_timestamp()` se recorría la
 * tabla entera: 88 ms por lote con un millón de vigentes; revisor-seguridad, ronda 1). */
const SESION_DEL_LOTE = purgable('now()');
/** Para borrar: la hora real, como antes. */
const SESION_PURGABLE = purgable('clock_timestamp()');

/**
 * Orden único de candados (B1; plan de P5, 24.3): en la misma sentencia, primero la fila de la cuenta de cada persona
 * del lote y después sus sesiones. `SKIP LOCKED` deja fuera, sin esperar, a las personas cuya cuenta tiene tomada una
 * petición: se purgan en la vuelta siguiente. `FOR NO KEY UPDATE` choca con el `FOR UPDATE` de `bloquearCuenta`, pero
 * no con el `FOR KEY SHARE` de las llaves foráneas (la bitácora de `labden_app` no se frena). Se borran solo las filas
 * elegidas, con su predicado de vencimiento, nunca todas las de la persona. La prueba 74 vio el interbloqueo (`40P01`)
 * con la versión anterior, que borraba sin tomar la cuenta.
 */
export async function borrarLoteDeSesiones(e: Ejecutor, lote: number): Promise<Lote> {
  const [fila] = await e.consultar<{ elegidas: number; borradas: number }>(
    `WITH lote AS (
       SELECT s.token_hash FROM labden.sesiones s JOIN labden.cuentas c ON c.id = s.persona_id
        WHERE ${SESION_DEL_LOTE}
        LIMIT $1
        FOR NO KEY UPDATE OF c SKIP LOCKED),
     borradas AS (
       DELETE FROM labden.sesiones s WHERE s.token_hash IN (SELECT token_hash FROM lote) AND ${SESION_PURGABLE}
       RETURNING 1)
     SELECT (SELECT count(*) FROM lote)::int AS elegidas, (SELECT count(*) FROM borradas)::int AS borradas`,
    [lote],
  );
  return { elegidas: fila?.elegidas ?? 0, borradas: fila?.borradas ?? 0 };
}

export async function borrarLoteDeIntentos(e: Ejecutor, lote: number): Promise<Lote> {
  const filas = await e.consultar(
    `DELETE FROM labden.intentos WHERE (accion, tipo_clave, clave_hash) IN (
       SELECT accion, tipo_clave, clave_hash FROM labden.intentos WHERE vence <= clock_timestamp() LIMIT $1)
     RETURNING 1`,
    [lote],
  );
  return { elegidas: filas.length, borradas: filas.length };
}

/** Propuesta del agente (plan de P5, sección 5): los avisos de reutilización procesados se guardan 7 días. */
export const RETENCION_DE_AVISOS = '7 days';

export async function borrarLoteDeAvisos(e: Ejecutor, lote: number): Promise<Lote> {
  const filas = await e.consultar(
    `DELETE FROM labden.avisos_reutilizacion WHERE token_hash IN (
       SELECT token_hash FROM labden.avisos_reutilizacion
        WHERE procesado_en < clock_timestamp() - interval '${RETENCION_DE_AVISOS}'
        LIMIT $1 FOR UPDATE SKIP LOCKED)
     RETURNING 1`,
    [lote],
  );
  return { elegidas: filas.length, borradas: filas.length };
}

/**
 * Enlaces de cualquier tipo vencidos hace más de 24 h, usados o no (plan de P5, 24.2; David, 2026-12-16). Elige con
 * `FOR UPDATE SKIP LOCKED`: un enlace que una petición tiene (recuperar lo marca usado; canjear lo bloquea, las dos con
 * la cuenta tomada) se salta sin esperar y se borra en la vuelta siguiente (24.3, caso c). No toca la cuenta.
 * Con `now()` y no `clock_timestamp()`: es estable y deja usar el índice sobre `vence` (0016); cada lote es una
 * sentencia aparte, así que `now()` es la hora de ese lote.
 */
export async function borrarLoteDeEnlaces(e: Ejecutor, lote: number): Promise<Lote> {
  const filas = await e.consultar(
    `DELETE FROM labden.enlaces WHERE id IN (
       SELECT id FROM labden.enlaces WHERE vence < now() - interval '${RETENCION_TRAS_VENCER}'
        LIMIT $1 FOR UPDATE SKIP LOCKED)
     RETURNING 1`,
    [lote],
  );
  return { elegidas: filas.length, borradas: filas.length };
}

/** Filas terminadas de la bandeja de correos con más de 24 h (24.1); las vivas no se tocan. Con `now()`, igual que arriba. */
export async function borrarLoteDeCorreos(e: Ejecutor, lote: number): Promise<Lote> {
  const filas = await e.consultar(
    `DELETE FROM labden.correos_de_cuenta WHERE id IN (
       SELECT id FROM labden.correos_de_cuenta
        WHERE terminada_en < now() - interval '${RETENCION_TRAS_VENCER}'
        LIMIT $1 FOR UPDATE SKIP LOCKED)
     RETURNING 1`,
    [lote],
  );
  return { elegidas: filas.length, borradas: filas.length };
}
