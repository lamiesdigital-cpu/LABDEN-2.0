// Sentencias de las invitaciones en el servicio de inicio de sesión (plan de P5, T14 y sección 23; GEN-031; ACC-051;
// F2; D-P5-14 de David, 2026-12-15). `labden_auth` no lee `invitaciones`: solo ejecuta `ver_invitacion(hash)` (0013) y
// `aceptar_invitacion(hash, persona)` (0006), y crea la cuenta y la credencial de una persona nueva.
import type { Ejecutor } from '../datos/transaccion.ts';

/** El nombre del laboratorio si la invitación sirve; `null` en cualquier otro caso (una sola sentencia). */
export async function verInvitacion(e: Ejecutor, hash: Buffer): Promise<string | null> {
  const [fila] = await e.consultar<{ nombre: string | null }>('SELECT labden.ver_invitacion($1) AS nombre', [hash]);
  return fila?.nombre ?? null;
}

/**
 * F2: crea la cuenta y su credencial en **una** sentencia si el correo no tiene cuenta; si ya la tiene, no crea nada y
 * devuelve `null`. Así, con o sin cuenta, el servicio hace las mismas sentencias y `aceptar_invitacion` con una persona
 * nula responde el mismo error que una invitación que no sirve.
 */
export async function crearCuentaSiNoExiste(
  e: Ejecutor,
  cuenta: { correo: string; nombre: string; hash: string },
): Promise<string | null> {
  const [fila] = await e.consultar<{ id: string }>(
    `WITH c AS (
       INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, $2) ON CONFLICT (correo) DO NOTHING RETURNING id
     ), cr AS (
       INSERT INTO labden.credenciales (persona_id, hash, origen) SELECT id, $3, 'nueva' FROM c RETURNING persona_id
     )
     SELECT persona_id AS id FROM cr`,
    [cuenta.correo, cuenta.nombre, cuenta.hash],
  );
  return fila?.id ?? null;
}

/** Acepta la invitación para la persona; devuelve el laboratorio. Lanza P0002 si no sirve (0006). */
export async function aceptarInvitacion(e: Ejecutor, hash: Buffer, persona: string | null): Promise<string> {
  const [fila] = await e.consultar<{ laboratorio: string }>('SELECT labden.aceptar_invitacion($1, $2) AS laboratorio', [
    hash,
    persona,
  ]);
  if (!fila) throw new Error('aceptar_invitacion no devolvió el laboratorio');
  return fila.laboratorio;
}
