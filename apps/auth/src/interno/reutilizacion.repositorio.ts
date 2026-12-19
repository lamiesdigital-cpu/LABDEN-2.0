// Sentencias de la bandeja de avisos de reutilización (0014; plan de P5, sección 6; D-P5-1). Única capa de `apps/auth`
// que la lee o la cambia. La bandeja guarda solo hashes; `labden_auth` lee, marca `procesado_en` y borra.
import type { Ejecutor } from '../datos/transaccion.ts';

/** Las que faltan, de la más vieja a la más nueva, sin bloquearlas (el cierre bloquea primero la cuenta, B1). */
export async function avisosSinProcesar(e: Ejecutor, lote: number): Promise<Buffer[]> {
  const filas = await e.consultar<{ token_hash: Buffer }>(
    `SELECT token_hash FROM labden.avisos_reutilizacion WHERE procesado_en IS NULL ORDER BY recibido_en LIMIT $1`,
    [lote],
  );
  return filas.map((f) => f.token_hash);
}

export async function marcarAvisoProcesado(e: Ejecutor, tokenHash: Buffer): Promise<void> {
  await e.consultar(
    'UPDATE labden.avisos_reutilizacion SET procesado_en = clock_timestamp() WHERE token_hash = $1 AND procesado_en IS NULL',
    [tokenHash],
  );
}
