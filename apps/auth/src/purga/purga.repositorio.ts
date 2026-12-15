// Sentencias de la purga (plan de P5, T9; ADR-0005; plan de P4 §16). Única capa que borra en bloque `sesiones` e
// `intentos`. Por lotes de tamaño fijo, para no tener un borrado largo con bloqueos.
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

export async function borrarLoteDeSesiones(e: Ejecutor, lote: number): Promise<number> {
  const filas = await e.consultar(
    `DELETE FROM labden.sesiones WHERE token_hash IN (
       SELECT token_hash FROM labden.sesiones
        WHERE vence < clock_timestamp() - interval '${RETENCION_TRAS_VENCER}'
           OR (estado_factor = 'pendiente' AND vence <= clock_timestamp())
        LIMIT $1)
     RETURNING 1`,
    [lote],
  );
  return filas.length;
}

export async function borrarLoteDeIntentos(e: Ejecutor, lote: number): Promise<number> {
  const filas = await e.consultar(
    `DELETE FROM labden.intentos WHERE (accion, tipo_clave, clave_hash) IN (
       SELECT accion, tipo_clave, clave_hash FROM labden.intentos WHERE vence <= clock_timestamp() LIMIT $1)
     RETURNING 1`,
    [lote],
  );
  return filas.length;
}
