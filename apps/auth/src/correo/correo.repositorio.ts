// Bandeja de correos de cuenta (0015; plan de P5, sección 24.1; D-P5-15, opción A, de David, 2026-12-16). Única capa
// que habla con `labden.correos_de_cuenta`. Orden único de candados (B1): la fila de la cuenta antes que la de la
// bandeja y que los enlaces.
// - `pedirCorreo`: dentro de la transacción del pedido, con la cuenta ya bloqueada. Una sola fila viva por cuenta.
// - `candidatasDeCorreo`: las que ya toca mandar, **sin bloquear** ninguna fila.
// - `tomarCorreo`: bloquea la cuenta con `SKIP LOCKED` (si una petición de la persona la tiene, se salta) y luego la
//   fila; si le toca, la pasa a `tomada` con su plazo y emite el enlace (que invalida los anteriores). El token queda
//   solo en lo que devuelve.
// - `cerrarCorreo`: bloquea la cuenta (espera, con el `lock_timeout` de la cuenta) y luego la fila, **solo su propia
//   toma** (`intentos` igual al que tomó). Si salió, `enviada` y el evento; si no, el enlace de ese intento deja de
//   servir y la fila vuelve a `pendiente` o termina `fallida`.
// Números de partida (David, 2026-12-16: propuesta aceptada para medir, no valores finales).
import { enlaceDeUnSoloUso } from '@labden/correo';
import type { Ejecutor } from '../datos/transaccion.ts';
import { emitirRecuperacion } from '../cuenta/cuenta.repositorio.ts';
import { hashDeToken, nuevoTokenDeSesion } from '../sesion/sesion.logica.ts';
import { registrarEvento } from '../sesion/sesion.repositorio.ts';

export const INTENTOS_DEL_CORREO = 3;
export const ESPERA_ENTRE_INTENTOS_DEL_CORREO = '5 minutes';
/** Pasado esto desde el pedido no se intenta más: un enlace nuevo ya no sirve para ese pedido (vigencia de 15 min). */
export const VIGENCIA_DEL_PEDIDO = '15 minutes';
/** Más que el tope del correo (8 s) más el `lock_timeout` del cierre (5 s) más un margen. */
export const PLAZO_DE_LA_TOMA = '30 seconds';
export const TOPE_DE_CORREOS_VIVOS = 10_000;

// Alias y no interfaz: el ejecutor pide filas indexables por texto.
export type Candidata = { id: string; cuentaId: string };

export type Toma =
  | { tipo: 'tomada'; id: string; cuentaId: string; intentos: number; para: string; token: string }
  | { tipo: 'ocupada' }
  | { tipo: 'no_toca' }
  | { tipo: 'fallida' };

/** Cuántas filas vivas hay, hasta el tope y no más; cuenta sobre el índice único parcial. */
export async function correosVivos(e: Ejecutor): Promise<number> {
  const [fila] = await e.consultar<{ n: number }>(
    `SELECT count(*)::int AS n FROM (
       SELECT 1 FROM labden.correos_de_cuenta WHERE estado IN ('pendiente', 'tomada') LIMIT $1
     ) t`,
    [TOPE_DE_CORREOS_VIVOS],
  );
  return fila?.n ?? 0;
}

/** Escribe el pedido; `null` si ya hay una fila viva de la cuenta. La cuenta ya está bloqueada. */
export async function pedirCorreo(e: Ejecutor, cuentaId: string): Promise<string | null> {
  const [fila] = await e.consultar<{ id: string }>(
    `INSERT INTO labden.correos_de_cuenta (cuenta_id, tipo) VALUES ($1, 'recuperacion')
     ON CONFLICT (cuenta_id, tipo) WHERE estado IN ('pendiente', 'tomada') DO NOTHING
     RETURNING id`,
    [cuentaId],
  );
  return fila?.id ?? null;
}

/**
 * Las filas a las que ya les toca, sin bloquear ninguna: la fila se bloquea después de la cuenta, al tomar. Con `now()`
 * (estable) para que el plazo vaya como condición de los índices parciales; tomar lo vuelve a mirar con la hora real.
 */
export async function candidatasDeCorreo(e: Ejecutor, cuantas: number): Promise<Candidata[]> {
  return e.consultar<Candidata>(
    `SELECT id, cuenta_id AS "cuentaId" FROM (
       (SELECT id, cuenta_id, proximo_en AS desde FROM labden.correos_de_cuenta
         WHERE estado = 'pendiente' AND proximo_en <= now() ORDER BY proximo_en LIMIT $1)
       UNION ALL
       (SELECT id, cuenta_id, tomada_hasta AS desde FROM labden.correos_de_cuenta
         WHERE estado = 'tomada' AND tomada_hasta < now() ORDER BY tomada_hasta LIMIT $1)
     ) c ORDER BY desde LIMIT $1`,
    [cuantas],
  );
}

async function terminarFallida(e: Ejecutor, id: string): Promise<void> {
  await e.consultar(
    `UPDATE labden.correos_de_cuenta
        SET estado = 'fallida', tomada_hasta = NULL, terminada_en = clock_timestamp() WHERE id = $1`,
    [id],
  );
}

/** Deja sin servir los enlaces de recuperación abiertos de una cuenta desactivada. */
async function invalidarRecuperaciones(e: Ejecutor, cuentaId: string): Promise<void> {
  await e.consultar(
    `UPDATE labden.enlaces SET usado_en = clock_timestamp()
      WHERE cuenta_id = $1 AND tipo = 'recuperacion' AND usado_en IS NULL`,
    [cuentaId],
  );
}

export async function tomarCorreo(e: Ejecutor, c: Candidata): Promise<Toma> {
  const [cuenta] = await e.consultar<{ correo: string; activa: boolean }>(
    'SELECT correo, activa FROM labden.cuentas WHERE id = $1 FOR UPDATE SKIP LOCKED',
    [c.cuentaId],
  );
  if (!cuenta) return { tipo: 'ocupada' };
  const [fila] = await e.consultar<{ toca: boolean; vencido: boolean; intentos: number }>(
    `SELECT (estado = 'pendiente' AND proximo_en <= clock_timestamp())
              OR (estado = 'tomada' AND tomada_hasta < clock_timestamp()) AS toca,
            creado_en <= clock_timestamp() - interval '${VIGENCIA_DEL_PEDIDO}' AS vencido,
            intentos
       FROM labden.correos_de_cuenta WHERE id = $1 AND cuenta_id = $2 FOR UPDATE`,
    [c.id, c.cuentaId],
  );
  if (!fila?.toca) return { tipo: 'no_toca' };
  if (!cuenta.activa || fila.vencido || fila.intentos >= INTENTOS_DEL_CORREO) {
    // Con la cuenta activa no se toca ningún enlace: si era una toma vencida, su correo pudo haber salido y su cierre
    // no llegar (auditor-fable, ronda 1); si no salió, su token murió con el proceso. Un intento fallido ya invalidó
    // el suyo al cerrar. Solo una cuenta desactivada se queda sin enlaces abiertos.
    if (!cuenta.activa) await invalidarRecuperaciones(e, c.cuentaId);
    await terminarFallida(e, c.id);
    return { tipo: 'fallida' };
  }
  const intentos = fila.intentos + 1;
  await e.consultar(
    `UPDATE labden.correos_de_cuenta
        SET estado = 'tomada', intentos = $2, tomada_hasta = clock_timestamp() + interval '${PLAZO_DE_LA_TOMA}'
      WHERE id = $1`,
    [c.id, intentos],
  );
  const token = nuevoTokenDeSesion();
  await emitirRecuperacion(e, c.cuentaId, hashDeToken(token));
  return { tipo: 'tomada', id: c.id, cuentaId: c.cuentaId, intentos, para: cuenta.correo, token };
}

/** El texto del enlace del intento (no se guarda en ningún lado). */
export const enlaceDeLaToma = (origenPublico: string, t: Extract<Toma, { tipo: 'tomada' }>) =>
  enlaceDeUnSoloUso(origenPublico, t.token);

export async function cerrarCorreo(
  e: Ejecutor,
  t: Extract<Toma, { tipo: 'tomada' }>,
  salio: boolean,
): Promise<'cerrada' | 'ajena'> {
  await e.consultar('SELECT 1 FROM labden.cuentas WHERE id = $1 FOR UPDATE', [t.cuentaId]);
  const [fila] = await e.consultar<{ ultimo: boolean }>(
    `SELECT intentos >= $3 AS ultimo FROM labden.correos_de_cuenta
      WHERE id = $1 AND estado = 'tomada' AND intentos = $2 FOR UPDATE`,
    [t.id, t.intentos, INTENTOS_DEL_CORREO],
  );
  // Si no salió, el enlace de este intento deja de servir aunque la toma ya sea ajena: en la retoma final nadie más lo
  // invalida (ronda 2: auditor-fable y revisor-seguridad). Solo ese enlace, por su hash; la cuenta ya está bloqueada.
  if (!salio) {
    await e.consultar('UPDATE labden.enlaces SET usado_en = clock_timestamp() WHERE hash = $1 AND usado_en IS NULL', [
      hashDeToken(t.token),
    ]);
  }
  if (!fila) return 'ajena';
  if (salio) {
    await e.consultar(
      `UPDATE labden.correos_de_cuenta
          SET estado = 'enviada', tomada_hasta = NULL, terminada_en = clock_timestamp() WHERE id = $1`,
      [t.id],
    );
    await registrarEvento(e, t.cuentaId, 'recuperacion_pedida');
    return 'cerrada';
  }
  if (fila.ultimo) await terminarFallida(e, t.id);
  else {
    await e.consultar(
      `UPDATE labden.correos_de_cuenta
          SET estado = 'pendiente', tomada_hasta = NULL,
              proximo_en = clock_timestamp() + interval '${ESPERA_ENTRE_INTENTOS_DEL_CORREO}'
        WHERE id = $1`,
      [t.id],
    );
  }
  return 'cerrada';
}
