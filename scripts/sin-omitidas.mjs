// Falla la corrida con base si alguna prueba se omitió o quedó pendiente, o si no corrió ninguna (plan de los
// cimientos, P1): la plantilla de aislamiento usa skipIf cuando falta la base, y una omisión no debe dar un verde.
// Lee el informe JSON de Vitest. Uso: node scripts/sin-omitidas.mjs test-results/con-base.json
import { readFileSync } from 'node:fs';

const ruta = process.argv[2];
if (!ruta) {
  console.error('[PRUEBAS] Falta la ruta del informe JSON de Vitest.');
  process.exit(2);
}
const informe = JSON.parse(readFileSync(ruta, 'utf8'));
const omitidas = (informe.numPendingTests ?? 0) + (informe.numTodoTests ?? 0);
const corridas = informe.numTotalTests ?? 0;
if (corridas === 0) {
  console.error('[PRUEBAS] No corrió ninguna prueba con base: eso no es un verde.');
  process.exit(1);
}
if (omitidas > 0) {
  console.error(`[PRUEBAS] ${omitidas} prueba(s) con base omitidas o pendientes: la corrida falla.`);
  process.exit(1);
}
console.info(`[PRUEBAS] ${corridas} pruebas con base, ninguna omitida.`);
