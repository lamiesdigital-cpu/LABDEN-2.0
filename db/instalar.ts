// Instalación (plan de P3, 5.2), en este orden y repetible: 1. roles y esquema (conexión de administración);
// 2. migraciones (como `labden_dueno`). El paso 3, el primer operador, llega con P3c.
// Uso: LABDEN_BD_ADMIN_URL=… LABDEN_CLAVE_DUENO=… LABDEN_CLAVE_APP=… LABDEN_CLAVE_AUTH=… LABDEN_CLAVE_RESPALDO=… \
//      node db/instalar.ts
import { join } from 'node:path';
import pg from 'pg';
import { aplicarMigraciones } from './ejecutor.ts';
import { cargarEntornoInstalacion, urlComo, type EntornoInstalacion } from './entorno.ts';
import { crearRoles, prepararBase } from './roles.ts';

export const CARPETA_MIGRACIONES = join(import.meta.dirname, 'migraciones');

export async function instalar(entorno: EntornoInstalacion, carpeta: string = CARPETA_MIGRACIONES): Promise<number[]> {
  const admin = new pg.Client({ connectionString: entorno.adminUrl });
  await admin.connect();
  try {
    await crearRoles(admin, entorno.claves);
    await prepararBase(admin);
  } finally {
    await admin.end();
  }
  const dueno = new pg.Client({
    connectionString: urlComo(entorno.adminUrl, 'labden_dueno', entorno.claves.labden_dueno),
  });
  await dueno.connect();
  try {
    return await aplicarMigraciones(dueno, carpeta);
  } finally {
    await dueno.end();
  }
}

if (import.meta.main) {
  try {
    const aplicadas = await instalar(cargarEntornoInstalacion());
    console.info(
      `[INSTALAR] migraciones aplicadas: ${aplicadas.length === 0 ? 'ninguna (ya estaba al día)' : aplicadas.join(', ')}`,
    );
  } catch (e) {
    console.error(`[INSTALAR] ${e instanceof Error ? e.message : 'falló la instalación'}`);
    process.exit(1);
  }
}
