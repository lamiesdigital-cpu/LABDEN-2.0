// Sentencias del freno de intentos sobre `labden.intentos` (GEN-033; ADR-0008 §3; plan de P5, T6 y T6b; D-P5-2 de
// David, 2026-12-13). Única capa que escribe esa tabla. Todo corre dentro de la transacción de reserva que abre el
// servicio, en el orden origen y después cuenta, y con la hora de la base (`clock_timestamp()`), nunca la del proceso.
// Regla por origen (T6b): ventana de 15 minutos y tope de 60 fallos. Pasado el tope, cada intento toma el siguiente
// turno (`turno_hasta`), que avanza `intervalo` a la vez, y solo si cabe dentro de `ahora + retraso máximo`; si no cabe
// no hay fila y la reserva se rechaza (ni el turno ni `fallos` cambian, porque el servicio deshace la transacción).
// Regla por cuenta (T6): con 5 o más fallos la cuenta espera `least(15 min, 15 s × 2^(fallos − 5))`; mientras espera, la
// reserva no devuelve fila. El exponente se acota a 6 (15 s × 64 ya pasa de 15 min): sin la cota, con unos 45 fallos el
// producto no cabe en un `interval` y la sentencia falla (ronda 1 de revisión, 2026-12-14). `espera_hasta` es anulable: la condición cubre el nulo (F8). La fila vence 24 h después de
// su última espera o fallo (propuesta del agente; D-P5-9 aceptó las 24 h como punto de partida). Una fila vencida empieza
// de cero.
// Números: propuesta del agente aceptada por David el 2026-12-14 como punto de partida para medir.
// Cada acción lleva sus propios contadores (P5b; D-P5-14 de David, 2026-12-15): `entrar`, `recuperar`, `canjear`,
// `invitacion` (aceptar), `ver_invitacion` y `cambiar_contrasena` (por sesión), con las mismas reglas.
import type { Ejecutor } from '../datos/transaccion.ts';

export type AccionDelFreno =
  'entrar' | 'recuperar' | 'canjear' | 'invitacion' | 'ver_invitacion' | 'cambiar_contrasena';
export const ACCION_ENTRAR: AccionDelFreno = 'entrar';
/** El contador «por cuenta» va por el correo; el de cambiar la contraseña, por la cadena de la sesión (prueba 36). */
export type TipoDeClave = 'identificador' | 'sesion';
export const VENTANA_POR_ORIGEN = '15 minutes';
export const TOPE_POR_ORIGEN = 60;
export const TOPE_POR_CUENTA = 5;
export const VIGENCIA_POR_CUENTA = '24 hours';

const MS = "$%::double precision * interval '1 millisecond'";
const ms = (n: number) => MS.replace('%', String(n));

export type ReservaDeOrigen =
  { tipo: 'reservada'; fallos: number; esperaMs: number } | { tipo: 'sin_turno'; segundos: number };
/**
 * `esperaHasta`: la espera que fijó esta reserva (texto de la base, para compararla exacta), o `null` si no fijó
 * ninguna. Sirve para devolverla sin pisar una que haya fijado otra petición (24.4).
 */
export type ReservaDeCuenta =
  { tipo: 'reservada'; fallos: number; esperaHasta: string | null } | { tipo: 'en_espera'; segundos: number };

export async function reservarOrigen(
  e: Ejecutor,
  accion: AccionDelFreno,
  clave: Buffer,
  turno: { intervaloMs: number; retrasoMaximoMs: number },
): Promise<ReservaDeOrigen> {
  const [fila] = await e.consultar<{ fallos: number; espera_ms: number }>(
    `INSERT INTO labden.intentos AS i (accion, tipo_clave, clave_hash, fallos, vence)
     VALUES ($1, 'origen', $2, 1, clock_timestamp() + interval '${VENTANA_POR_ORIGEN}')
     ON CONFLICT (accion, tipo_clave, clave_hash) DO UPDATE SET
       fallos = CASE WHEN i.vence <= clock_timestamp() THEN 1 ELSE i.fallos + 1 END,
       vence = CASE WHEN i.vence <= clock_timestamp() THEN clock_timestamp() + interval '${VENTANA_POR_ORIGEN}'
                    ELSE i.vence END,
       turno_hasta = CASE WHEN i.vence > clock_timestamp() AND i.fallos >= $3
                          THEN greatest(clock_timestamp(), coalesce(i.turno_hasta, clock_timestamp())) + ${ms(4)}
                     END
     WHERE i.vence <= clock_timestamp() OR i.fallos < $3
        OR greatest(clock_timestamp(), coalesce(i.turno_hasta, clock_timestamp())) + ${ms(4)}
           <= clock_timestamp() + ${ms(5)}
     RETURNING i.fallos,
       greatest(0, coalesce(extract(epoch FROM i.turno_hasta - clock_timestamp()) * 1000, 0))::float8 AS espera_ms`,
    [accion, clave, TOPE_POR_ORIGEN, turno.intervaloMs, turno.retrasoMaximoMs],
  );
  if (fila) return { tipo: 'reservada', fallos: fila.fallos, esperaMs: fila.espera_ms };
  return { tipo: 'sin_turno', segundos: Math.max(1, Math.ceil(turno.intervaloMs / 1000)) };
}

export async function reservarCuenta(
  e: Ejecutor,
  clave: Buffer,
  accion: AccionDelFreno = ACCION_ENTRAR,
  tipo: TipoDeClave = 'identificador',
): Promise<ReservaDeCuenta> {
  // Todo sale de la fila ya bloqueada (`i.*`): una lectura previa vería un valor viejo con intentos simultáneos.
  const nuevos = 'CASE WHEN i.vence <= clock_timestamp() THEN 1 ELSE i.fallos + 1 END';
  const hastaCuando = `CASE WHEN ${nuevos} >= $3 THEN clock_timestamp()
      + least(interval '15 minutes', interval '15 seconds' * power(2, least(${nuevos} - $3, 6))) END`;
  const [fila] = await e.consultar<{ fallos: number; espera_hasta: string | null }>(
    `INSERT INTO labden.intentos AS i (accion, tipo_clave, clave_hash, fallos, espera_hasta, vence)
     VALUES ($1, $4, $2, 1, NULL, clock_timestamp() + interval '${VIGENCIA_POR_CUENTA}')
     ON CONFLICT (accion, tipo_clave, clave_hash) DO UPDATE SET
       fallos = ${nuevos},
       espera_hasta = ${hastaCuando},
       vence = coalesce(${hastaCuando}, clock_timestamp()) + interval '${VIGENCIA_POR_CUENTA}'
     WHERE i.vence <= clock_timestamp() OR i.espera_hasta IS NULL OR i.espera_hasta <= clock_timestamp()
     RETURNING i.fallos, i.espera_hasta::text AS espera_hasta`,
    [accion, clave, TOPE_POR_CUENTA, tipo],
  );
  if (fila) return { tipo: 'reservada', fallos: fila.fallos, esperaHasta: fila.espera_hasta };
  const [espera] = await e.consultar<{ segundos: number }>(
    `SELECT greatest(1, ceil(extract(epoch FROM espera_hasta - clock_timestamp())))::int AS segundos
       FROM labden.intentos WHERE accion = $1 AND tipo_clave = $3 AND clave_hash = $2`,
    [accion, clave, tipo],
  );
  return { tipo: 'en_espera', segundos: espera?.segundos ?? 1 };
}

/**
 * Acierto: el intento vuelve al origen y la cuenta empieza de cero (T6). En el mismo orden que la reserva, origen y
 * después cuenta: al revés, un acierto y un fallo simultáneos de la misma dirección y cuenta se interbloquean.
 */
export async function reiniciarTrasAcierto(e: Ejecutor, origen: Buffer, cuenta: Buffer): Promise<void> {
  await devolverOrigen(e, ACCION_ENTRAR, origen);
  await reiniciarCuenta(e, cuenta);
}

/** La cuenta (o la sesión) empieza de cero: al fijar una contraseña nueva (prueba 34) o al cambiarla (prueba 36). */
export async function reiniciarCuenta(
  e: Ejecutor,
  clave: Buffer,
  accion: AccionDelFreno = ACCION_ENTRAR,
  tipo: TipoDeClave = 'identificador',
): Promise<void> {
  await e.consultar('DELETE FROM labden.intentos WHERE accion = $1 AND tipo_clave = $3 AND clave_hash = $2', [
    accion,
    clave,
    tipo,
  ]);
}

/**
 * Devuelve el intento reservado (sin lugar en la cola al despertar, T6b): resta 1 en origen y en cuenta sin tocar
 * `espera_hasta`. No es la operación del acierto, que dejaría a un atacante borrar los fallos de la víctima.
 */
export async function devolverIntento(e: Ejecutor, origen: Buffer, cuenta: Buffer): Promise<void> {
  await devolverOrigen(e, ACCION_ENTRAR, origen);
  await e.consultar(
    `UPDATE labden.intentos SET fallos = greatest(0, fallos - 1)
      WHERE accion = $1 AND tipo_clave = 'identificador' AND clave_hash = $2`,
    [ACCION_ENTRAR, cuenta],
  );
}

/**
 * Resta `cuanto` (0 o 1) al contador de origen de la acción, sin reiniciarlo. Con 0 la sentencia corre igual: así el
 * caso que devuelve y el que no hacen las mismas sentencias (prueba 65, D-P5-14).
 */
export async function devolverOrigen(e: Ejecutor, accion: AccionDelFreno, origen: Buffer, cuanto = 1): Promise<void> {
  await e.consultar(
    `UPDATE labden.intentos SET fallos = greatest(0, fallos - $3)
      WHERE accion = $1 AND tipo_clave = 'origen' AND clave_hash = $2`,
    [accion, origen, cuanto],
  );
}

/**
 * Devuelve la reserva de la sesión al cambiar la contraseña cuando no hubo lugar en la cola (503; plan de P5, 24.4;
 * excepción a ADR-0008 §3, punto 4, de David, 2026-12-16). Relativa y atómica sobre la fila: el contador baja en 1
 * (restaurar el valor leído al reservar borraría los fallos de una petición paralela; revisor-seguridad 1) y la espera
 * vuelve a nulo solo si es exactamente la que fijó esta reserva. Antes de una reserva que pasa, la espera era nula o
 * ya había vencido, así que nulo equivale a lo que había.
 */
export async function devolverReservaDeSesion(
  e: Ejecutor,
  clave: Buffer,
  reserva: { esperaHasta: string | null },
): Promise<void> {
  await e.consultar(
    `UPDATE labden.intentos SET fallos = greatest(0, fallos - 1),
       espera_hasta = CASE WHEN espera_hasta = $2::timestamptz THEN NULL ELSE espera_hasta END
      WHERE accion = 'cambiar_contrasena' AND tipo_clave = 'sesion' AND clave_hash = $1`,
    [clave, reserva.esperaHasta],
  );
}
