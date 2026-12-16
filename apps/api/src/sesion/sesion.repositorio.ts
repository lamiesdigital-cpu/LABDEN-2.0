// Lo que la API pregunta a la base sobre la sesión de la petición (plan de P4, T1, T4 y sección 4). Solo usa funciones
// que `labden_app` ya ejecuta, más `sesion_retirada` (0011): nunca `sesion_vigente()` ni `sesion_actual()` (ADR-0002,
// D-P3-2) y nunca lee `sesiones` (ADR-0008 2.6).
import type { Ejecutor } from '../datos/con-sesion.ts';

/** `modo_actual()` devuelve `'normal'` también en una sesión sin laboratorio, y nulo sin sesión válida (0003). */
export async function haySesion(ejecutor: Ejecutor): Promise<boolean> {
  const [fila] = await ejecutor.consultar<{ hay: boolean }>('SELECT labden.modo_actual() IS NOT NULL AS hay');
  return fila?.hay === true;
}

/** GEN-037: mueve el último uso de la sesión (ADR-0002, «el último uso lo mueve la aplicación»). */
export async function tocarSesion(ejecutor: Ejecutor): Promise<void> {
  await ejecutor.consultar('SELECT labden.tocar_sesion()');
}

/** GEN-042: ¿es el token de una sesión retirada fuera de la gracia? Solo sí o no (D-P4-4 a). */
export async function sesionRetirada(ejecutor: Ejecutor): Promise<boolean> {
  const [fila] = await ejecutor.consultar<{ retirada: boolean }>('SELECT labden.sesion_retirada() AS retirada');
  return fila?.retirada === true;
}

/** GEN-042 (0014): anota el hash del token de la transacción en la bandeja, solo si está retirado fuera de la gracia. */
export async function anotarReutilizacion(e: Ejecutor): Promise<void> {
  await e.consultar('SELECT labden.anotar_reutilizacion()');
}
