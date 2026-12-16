// Sentencias de la sesión del servicio de inicio de sesión (plan de P5, T5, T8 y T12; ADR-0008 §1 y §2; ADR-0005).
// Única capa de apps/auth que habla con `cuentas`, `credenciales`, `sesiones` y el registro de la cuenta. Recibe el
// ejecutor de la transacción que abre el servicio; el token nunca va en el texto de una consulta, solo su `sha256`
// como parámetro (o fijado por el envoltorio para las funciones de la base que leen `app.sesion`).
// Las vigencias las impone la base: `validar_sesion` recorta `vence` y valida cada fila nueva, y las funciones
// `sesion_vigente_para_alta()` y `mis_laboratorios()` aplican la inactividad, el máximo y los límites del laboratorio.
import type { Ejecutor } from '../datos/transaccion.ts';

export const GRACIA_DE_RETIRO = '30 seconds';
export const VIGENCIA_PENDIENTE = '10 minutes';
export const VIGENCIA_SESION = '12 hours';

export type EventoDeCuenta =
  | 'entrada'
  | 'entrada_fallida'
  | 'salida'
  | 'salida_de_todos'
  | 'cierre_por_reutilizacion'
  | 'recuperacion_pedida'
  | 'contrasena_cambiada'
  | 'contrasena_recuperada'
  | 'enlace_usado'
  | 'contrasena_sin_revision_de_filtradas';

export interface CuentaParaEntrar {
  id: string;
  activa: boolean;
  hash: string | null;
  origen: string | null;
}

export async function buscarCuentaParaEntrar(e: Ejecutor, correo: string): Promise<CuentaParaEntrar | undefined> {
  const [fila] = await e.consultar<{ id: string; activa: boolean; hash: string | null; origen: string | null }>(
    `SELECT c.id, c.activa, cr.hash, cr.origen
       FROM labden.cuentas c LEFT JOIN labden.credenciales cr ON cr.persona_id = c.id
      WHERE c.correo = $1`,
    [correo],
  );
  return fila;
}

/**
 * ¿La credencial sigue siendo la que se verificó? Bloquea la fila hasta el final de la transacción que abre la sesión:
 * un cambio de contraseña mientras se calculaba (o mientras el intento dormía su turno) no deja entrar con la vieja.
 */
export async function credencialSigue(e: Ejecutor, persona: string, hash: string): Promise<boolean> {
  const filas = await e.consultar(
    "SELECT 1 FROM labden.credenciales WHERE persona_id = $1 AND origen = 'nueva' AND hash = $2 FOR UPDATE",
    [persona, hash],
  );
  return filas.length === 1;
}

/** Rehace el hash solo si sigue siendo el que se verificó: un cambio de contraseña simultáneo no se pisa (ADR-0005). */
export async function actualizarHash(e: Ejecutor, persona: string, anterior: string, hash: string): Promise<void> {
  await e.consultar(
    `UPDATE labden.credenciales SET hash = $3, actualizada_en = clock_timestamp()
      WHERE persona_id = $1 AND origen = 'nueva' AND hash = $2`,
    [persona, anterior, hash],
  );
}

/** Lo mismo que `labden.tiene_factor`, que `labden_auth` no ejecuta: un TOTP o una llave de acceso confirmados. */
export async function tieneFactor(e: Ejecutor, persona: string): Promise<boolean> {
  const [fila] = await e.consultar<{ tiene: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM labden.factores_totp WHERE cuenta_id = $1 AND confirmado_en IS NOT NULL)
         OR EXISTS (SELECT 1 FROM labden.llaves_acceso WHERE cuenta_id = $1 AND confirmado_en IS NOT NULL) AS tiene`,
    [persona],
  );
  return fila?.tiene === true;
}

export async function insertarSesion(
  e: Ejecutor,
  s: { tokenHash: Buffer; persona: string; estado: 'pendiente' | 'sin_factor' },
): Promise<void> {
  const vigencia = s.estado === 'pendiente' ? VIGENCIA_PENDIENTE : VIGENCIA_SESION;
  await e.consultar(
    `INSERT INTO labden.sesiones (token_hash, persona_id, vence, estado_factor)
     VALUES ($1, $2, clock_timestamp() + interval '${vigencia}', $3)`,
    [s.tokenHash, s.persona, s.estado],
  );
}

/**
 * Fila nueva que renueva a `anterior` (A7): misma persona, `autenticada_en`, `cadena_id`, `vence`, modo y estado del
 * factor; `laboratorio` cambia solo al elegir. La base valida que la anterior siga vigente y la relación con el laboratorio.
 */
export async function insertarRenovacion(
  e: Ejecutor,
  nueva: Buffer,
  anterior: Buffer,
  laboratorio: { tipo: 'mismo' } | { tipo: 'otro'; id: string },
): Promise<void> {
  await e.consultar(
    `INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, modo, modo_vence, autenticada_en, vence,
                                  estado_factor, factor_pasado_en, renovada_de, cadena_id, agente_usuario)
     SELECT $1, s.persona_id, CASE WHEN $3::boolean THEN s.laboratorio_id ELSE $4::uuid END, s.modo, s.modo_vence,
            s.autenticada_en, s.vence, s.estado_factor, s.factor_pasado_en, s.token_hash, s.cadena_id, s.agente_usuario
       FROM labden.sesiones s WHERE s.token_hash = $2`,
    [nueva, anterior, laboratorio.tipo === 'mismo', laboratorio.tipo === 'otro' ? laboratorio.id : null],
  );
}

export async function borrarSesion(e: Ejecutor, tokenHash: Buffer): Promise<void> {
  await e.consultar('DELETE FROM labden.sesiones WHERE token_hash = $1', [tokenHash]);
}

export async function retirarSesion(e: Ejecutor, tokenHash: Buffer): Promise<void> {
  await e.consultar('UPDATE labden.sesiones SET retirada_en = clock_timestamp() WHERE token_hash = $1', [tokenHash]);
}

export interface SesionPresentada {
  personaId: string;
  cadenaId: string;
  retirada: 'no' | 'en_gracia' | 'fuera_de_gracia';
}

/**
 * Orden único de candados (B1, auditor-fable, 2026-12-15): toda transacción que crea, renueva o borra sesiones de una
 * persona, o cambia su credencial, bloquea antes que nada la fila de su cuenta, el mismo candado que toma el disparador
 * de la base al insertar una sesión (0003). Así, un `DELETE … WHERE persona_id` que corre después ve también la sesión
 * que otra transacción renovaba a la vez (en READ COMMITTED cada sentencia ve lo confirmado al empezar), y dos
 * transacciones de la misma persona nunca se bloquean en orden cruzado.
 */
export async function bloquearCuenta(e: Ejecutor, persona: string): Promise<void> {
  await e.consultar('SELECT 1 FROM labden.cuentas WHERE id = $1 FOR UPDATE', [persona]);
}

/** Lo mismo, a partir del token presentado; si el token no existe no bloquea nada. */
export async function bloquearCuentaDelToken(e: Ejecutor, tokenHash: Buffer): Promise<void> {
  await e.consultar(
    `SELECT 1 FROM labden.cuentas
      WHERE id = (SELECT persona_id FROM labden.sesiones WHERE token_hash = $1) FOR UPDATE`,
    [tokenHash],
  );
}

/** La fila del token presentado, bloqueada hasta el fin de la transacción (F4: dos renovaciones no ganan las dos). */
export async function tomarSesionPresentada(e: Ejecutor, tokenHash: Buffer): Promise<SesionPresentada | undefined> {
  const [fila] = await e.consultar<{ persona_id: string; cadena_id: string; retirada: SesionPresentada['retirada'] }>(
    `SELECT persona_id, cadena_id,
            CASE WHEN retirada_en IS NULL THEN 'no'
                 WHEN retirada_en > clock_timestamp() - interval '${GRACIA_DE_RETIRO}' THEN 'en_gracia'
                 ELSE 'fuera_de_gracia' END AS retirada
       FROM labden.sesiones WHERE token_hash = $1 FOR UPDATE`,
    [tokenHash],
  );
  return fila ? { personaId: fila.persona_id, cadenaId: fila.cadena_id, retirada: fila.retirada } : undefined;
}

export interface SesionActiva {
  personaId: string;
  modo: string;
  estado: string;
}

/**
 * La sesión del token fijado en la transacción, si está vigente y no es `pendiente`. Si la persona tiene factor, una
 * fila `sin_factor` ya no vale (la de la base lo admite solo en el alta).
 */
export async function sesionActiva(e: Ejecutor): Promise<SesionActiva | undefined> {
  const [fila] = await e.consultar<{ persona_id: string; modo: string; estado_efectivo: string }>(
    'SELECT persona_id, modo, estado_efectivo FROM labden.sesion_vigente_para_alta()',
  );
  if (!fila) return undefined;
  if (fila.estado_efectivo === 'sin_factor' && (await tieneFactor(e, fila.persona_id))) return undefined;
  return { personaId: fila.persona_id, modo: fila.modo, estado: fila.estado_efectivo };
}

export interface LaboratorioDeLaPersona {
  id: string;
  nombre: string;
}

export async function misLaboratorios(e: Ejecutor): Promise<LaboratorioDeLaPersona[]> {
  const filas = await e.consultar<{ laboratorio_id: string; nombre: string }>(
    'SELECT laboratorio_id, nombre FROM labden.mis_laboratorios()',
  );
  return filas.map((f) => ({ id: f.laboratorio_id, nombre: f.nombre }));
}

export async function borrarCadena(e: Ejecutor, cadena: string): Promise<void> {
  await e.consultar('DELETE FROM labden.sesiones WHERE cadena_id = $1', [cadena]);
}

export async function borrarSesionesDePersona(e: Ejecutor, persona: string): Promise<void> {
  await e.consultar('DELETE FROM labden.sesiones WHERE persona_id = $1', [persona]);
}

/** La persona de un token retirado fuera de la gracia (para cerrar todo fuera de la respuesta, F5 y GEN-042). */
export async function personaDeRetiradaFueraDeGracia(e: Ejecutor, tokenHash: Buffer): Promise<string | undefined> {
  const [fila] = await e.consultar<{ persona_id: string }>(
    `SELECT persona_id FROM labden.sesiones
      WHERE token_hash = $1 AND retirada_en <= clock_timestamp() - interval '${GRACIA_DE_RETIRO}'`,
    [tokenHash],
  );
  return fila?.persona_id;
}

export async function registrarEvento(e: Ejecutor, persona: string, evento: EventoDeCuenta): Promise<void> {
  await e.consultar('SELECT labden.registrar_evento_cuenta($1, $2)', [persona, evento]);
}
