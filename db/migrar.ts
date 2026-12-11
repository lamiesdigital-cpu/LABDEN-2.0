// Corre las migraciones pendientes como `labden_dueno` (plan de P3, 5.1). No crea roles: eso lo hace `instalar`.
// Uso: LABDEN_BD_DUENO_URL=postgres://labden_dueno:…@servidor/base node db/migrar.ts
import pg from 'pg';
import { aplicarMigraciones } from './ejecutor.ts';
import { cargarEntornoMigrar } from './entorno.ts';
import { CARPETA_MIGRACIONES } from './instalar.ts';

if (import.meta.main) {
  let cliente: pg.Client | undefined;
  try {
    cliente = new pg.Client({ connectionString: cargarEntornoMigrar().duenoUrl });
    await cliente.connect();
    const aplicadas = await aplicarMigraciones(cliente, CARPETA_MIGRACIONES);
    console.info(`[MIGRAR] aplicadas: ${aplicadas.length === 0 ? 'ninguna (ya estaba al día)' : aplicadas.join(', ')}`);
  } catch (e) {
    console.error(`[MIGRAR] ${e instanceof Error ? e.message : 'falló la migración'}`);
    process.exitCode = 1;
  } finally {
    await cliente?.end().catch(() => undefined);
  }
}
