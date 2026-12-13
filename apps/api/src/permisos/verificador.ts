// Verificador real de permisos (plan de P4, T5; GEN-014, GEN-015): pregunta a `labden.tiene_permiso` dentro de la
// transacción de la petición, en cada petición y sin caché, así que quitar un permiso vale desde la siguiente. La función
// ya exige modo normal y el estado del factor (P3b).
import type { Ejecutor } from '../datos/con-sesion.ts';

export async function tienePermiso(ejecutor: Ejecutor, permiso: string): Promise<boolean> {
  const [fila] = await ejecutor.consultar<{ concedido: boolean | null }>(
    'SELECT labden.tiene_permiso($1) AS concedido',
    [permiso],
  );
  return fila?.concedido === true;
}
