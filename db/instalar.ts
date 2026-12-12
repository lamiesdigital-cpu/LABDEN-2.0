// Instalación (plan de P3, 5.2), en este orden y repetible: 1. roles y esquema (conexión de administración);
// 2. migraciones (como `labden_dueno`); 3. primer operador (solo en el camino de instalación real y solo si llegan sus
// datos; mientras no haya proveedor de correo, D7, solo en local, y el enlace queda en un archivo 0600 fuera del
// repositorio). Todo el entorno se valida antes de tocar la base.
// Uso: LABDEN_BD_ADMIN_URL=… LABDEN_CLAVE_DUENO=… LABDEN_CLAVE_APP=… LABDEN_CLAVE_AUTH=… LABDEN_CLAVE_RESPALDO=… \
//      [LABDEN_ENTORNO=local LABDEN_ORIGEN=… LABDEN_PRIMER_OPERADOR_CORREO=… LABDEN_PRIMER_OPERADOR_NOMBRE=… \
//       LABDEN_CORREO_ARCHIVO=…] node db/instalar.ts
import { join } from 'node:path';
import pg from 'pg';
import { CorreoEnArchivoLocal } from '@labden/correo';
import { aplicarMigraciones } from './ejecutor.ts';
import { cargarEntornoInstalacion, cargarEntornoPrimerOperador, urlComo, type EntornoInstalacion } from './entorno.ts';
import { instalarPrimerOperador } from './primer-operador.ts';
import { crearRoles, prepararBase } from './roles.ts';

export const CARPETA_MIGRACIONES = join(import.meta.dirname, 'migraciones');

export async function instalar(entorno: EntornoInstalacion, carpeta: string = CARPETA_MIGRACIONES): Promise<number[]> {
  const admin = new pg.Client({ connectionString: entorno.adminUrl });
  await admin.connect();
  try {
    // `pg_unicode_fast` (el CHECK del correo, 0001) solo existe en una base UTF8: se comprueba antes de tocar nada
    // (auditor-fable, recomendación 5 de la ronda 2 de P3a).
    const codificacion = await admin.query<{ c: string }>(
      'SELECT pg_encoding_to_char(encoding) AS c FROM pg_database WHERE datname = current_database()',
    );
    if (codificacion.rows[0]?.c !== 'UTF8') {
      throw new Error('la base debe estar en UTF8 (créala con ENCODING UTF8); no se instaló nada');
    }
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
    const entorno = cargarEntornoInstalacion();
    const operador = cargarEntornoPrimerOperador(process.env, entorno.adminUrl);
    const buzon = operador ? new CorreoEnArchivoLocal(operador.archivoCorreo) : null;
    const aplicadas = await instalar(entorno);
    console.info(
      `[INSTALAR] migraciones aplicadas: ${aplicadas.length === 0 ? 'ninguna (ya estaba al día)' : aplicadas.join(', ')}`,
    );
    if (operador && buzon) {
      const dueno = new pg.Client({
        connectionString: urlComo(entorno.adminUrl, 'labden_dueno', entorno.claves.labden_dueno),
      });
      await dueno.connect();
      try {
        const r = await instalarPrimerOperador(dueno, operador, buzon);
        // Ni el token, ni el enlace, ni el correo de la persona: solo dónde quedó el mensaje (A11).
        console.info(
          `[INSTALAR] primer operador ${r.tipo === 'creado' ? 'creado' : 'con enlace nuevo'}; el enlace quedó en ${operador.archivoCorreo}`,
        );
      } finally {
        await dueno.end();
      }
    }
  } catch (e) {
    console.error(`[INSTALAR] ${e instanceof Error ? e.message : 'falló la instalación'}`);
    process.exit(1);
  }
}
