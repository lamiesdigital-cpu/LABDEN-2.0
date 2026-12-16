// Sentencias de recuperar, canjear y cambiar la contraseña (plan de P5, T12b, T12c y T13; ADR-0008 §4; GEN-036,
// GEN-040; ACC-011, ACC-012, ACC-041). Única capa de apps/auth que escribe `enlaces` y las credenciales nuevas.
// Las horas las pone la base (`clock_timestamp()`); los enlaces guardan solo el `sha256` del token y vencen a los 15
// minutos (el CHECK de 0002 lo impone). Un enlace solo cambia al usarse (disparador de 0002): invalidar los anteriores
// es marcarlos usados, igual que hace la instalación del primer operador (0010).
import type { Ejecutor } from '../datos/transaccion.ts';

/** GEN-036 y guion 7: como máximo un correo de recuperación cada 5 minutos por cuenta. */
export const ESPERA_ENTRE_RECUPERACIONES = '5 minutes';
export const VIGENCIA_DEL_ENLACE = '15 minutes';

export interface CuentaActiva {
  id: string;
  correo: string;
}

/** La cuenta activa con ese correo, bloqueada: dos pedidos a la vez no mandan dos correos. */
export async function tomarCuentaActiva(e: Ejecutor, correo: string): Promise<CuentaActiva | undefined> {
  const [fila] = await e.consultar<{ id: string; correo: string }>(
    'SELECT id, correo FROM labden.cuentas WHERE correo = $1 AND activa FOR UPDATE',
    [correo],
  );
  return fila;
}

export async function recuperacionReciente(e: Ejecutor, persona: string): Promise<boolean> {
  const [fila] = await e.consultar<{ hay: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM labden.enlaces WHERE cuenta_id = $1 AND tipo = 'recuperacion'
                      AND creado_en > clock_timestamp() - interval '${ESPERA_ENTRE_RECUPERACIONES}') AS hay`,
    [persona],
  );
  return fila?.hay === true;
}

/** ADR-0008 §4: un enlace nuevo invalida los anteriores del mismo tipo. */
export async function emitirRecuperacion(e: Ejecutor, persona: string, hash: Buffer): Promise<void> {
  await e.consultar(
    `UPDATE labden.enlaces SET usado_en = clock_timestamp()
      WHERE cuenta_id = $1 AND tipo = 'recuperacion' AND usado_en IS NULL`,
    [persona],
  );
  await e.consultar(
    `INSERT INTO labden.enlaces (hash, tipo, cuenta_id, vence)
     VALUES ($1, 'recuperacion', $2, clock_timestamp() + interval '${VIGENCIA_DEL_ENLACE}')`,
    [hash, persona],
  );
}

/** El enlace de recuperación vivo con ese hash y su cuenta activa, sin consumirlo (no bloquea). */
export async function leerRecuperacion(e: Ejecutor, hash: Buffer): Promise<CuentaActiva | undefined> {
  const [fila] = await e.consultar<{ id: string; correo: string }>(
    `SELECT c.id, c.correo FROM labden.enlaces en JOIN labden.cuentas c ON c.id = en.cuenta_id
      WHERE en.hash = $1 AND en.tipo = 'recuperacion' AND en.usado_en IS NULL AND en.vence > clock_timestamp()
        AND c.activa`,
    [hash],
  );
  return fila;
}

/** Consume el enlace en una sola sentencia (ADR-0008 §4): de dos canjes simultáneos, solo uno lo marca. */
export async function consumirRecuperacion(e: Ejecutor, hash: Buffer, persona: string): Promise<boolean> {
  const filas = await e.consultar(
    `UPDATE labden.enlaces SET usado_en = clock_timestamp()
      WHERE hash = $1 AND cuenta_id = $2 AND tipo = 'recuperacion' AND usado_en IS NULL AND vence > clock_timestamp()
      RETURNING id`,
    [hash, persona],
  );
  return filas.length === 1;
}

/** Escribe la credencial nueva (o la reemplaza); el hash es siempre de la versión nueva (ADR-0005). */
export async function fijarCredencial(e: Ejecutor, persona: string, hash: string): Promise<void> {
  await e.consultar(
    `INSERT INTO labden.credenciales (persona_id, hash, origen) VALUES ($1, $2, 'nueva')
     ON CONFLICT (persona_id) DO UPDATE SET hash = EXCLUDED.hash, origen = 'nueva', actualizada_en = clock_timestamp()`,
    [persona, hash],
  );
}

export interface CredencialParaCambiar {
  correo: string;
  hash: string | null;
}

export async function credencialParaCambiar(e: Ejecutor, persona: string): Promise<CredencialParaCambiar> {
  const [fila] = await e.consultar<{ correo: string; hash: string | null }>(
    `SELECT c.correo, cr.hash FROM labden.cuentas c
       LEFT JOIN labden.credenciales cr ON cr.persona_id = c.id AND cr.origen = 'nueva'
      WHERE c.id = $1`,
    [persona],
  );
  return fila ?? { correo: '', hash: null };
}

/** GEN-040: cambiar la contraseña cierra las demás sesiones de la persona (las de otras cadenas). */
export async function borrarOtrasSesiones(e: Ejecutor, persona: string, cadena: string): Promise<void> {
  await e.consultar('DELETE FROM labden.sesiones WHERE persona_id = $1 AND cadena_id <> $2', [persona, cadena]);
}
