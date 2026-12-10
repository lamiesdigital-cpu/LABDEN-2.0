// Gancho Stop (matriz V19, decisión de David): al terminar cada turno revisa si los mapas de docs/mapas/ quedaron viejos.
// Un mapa envejece cuando, desde el commit de su encabezado, se agregaron, borraron o renombraron archivos de código o
// migraciones (cambios de estructura; editar el contenido de un archivo no cuenta). Avisa al agente una sola vez por
// estado del código y NUNCA bloquea: devuelve el aviso como contexto adicional y deja terminar.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { raizDelRepositorio, leerConfig } from '../../scripts/kit/config.mjs';

const raiz = raizDelRepositorio();
const carpeta = join(raiz, 'docs', 'mapas');
if (!existsSync(carpeta)) process.exit(0);

let config = null;
try { config = leerConfig(raiz); } catch { process.exit(0); }
const git = (...a) => execFileSync('git', a, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const rutas = (config?.rutasDeCodigo ?? ['src']).filter((r) => existsSync(join(raiz, r)));
if (rutas.length === 0) process.exit(0);

// El commit más viejo entre los encabezados de los mapas.
const commits = [];
for (const nombre of readdirSync(carpeta).filter((n) => n.endsWith('.md'))) {
  const m = readFileSync(join(carpeta, nombre), 'utf8').match(/<!--\s*mapa:.*?commit\s+([0-9a-f]{7,40})/i);
  if (m) commits.push(m[1]);
}
if (commits.length === 0) process.exit(0);

let base = commits[0];
try {
  for (const c of commits.slice(1)) {
    // Si `base` es ancestro de `c`, `base` es más viejo y se queda.
    try { git('merge-base', '--is-ancestor', base, c); } catch { base = c; }
  }
} catch { process.exit(0); }

let cambios = '';
try {
  // Archivos agregados, borrados o renombrados desde el mapa, en lo confirmado y en lo que aún no se confirma.
  const confirmados = git('diff', '--name-status', '--diff-filter=ADR', `${base}`, 'HEAD', '--', ...rutas);
  const pendientes = git('diff', '--name-status', '--diff-filter=ADR', 'HEAD', '--', ...rutas);
  const nuevos = git('ls-files', '-o', '--exclude-standard', '--', ...rutas).split('\n').filter(Boolean).map((a) => `A\t${a}`).join('\n');
  cambios = [confirmados, pendientes, nuevos].join('\n').split('\n').filter(Boolean).join('\n');
} catch {
  process.exit(0); // El commit del mapa no existe en este clon: no se puede comparar.
}
if (!cambios) process.exit(0);

const huella = execFileSync('git', ['hash-object', '--stdin'], { cwd: raiz, input: cambios, encoding: 'utf8' }).trim();
const estado = join(git('rev-parse', '--absolute-git-dir').trim(), 'claude-vigilar-mapas');
if (existsSync(estado) && readFileSync(estado, 'utf8').trim() === huella) process.exit(0);
writeFileSync(estado, huella + '\n');

const lineas = cambios.split('\n');
const muestra = lineas.slice(0, 15).join('\n') + (lineas.length > 15 ? `\n… y ${lineas.length - 15} más` : '');
const aviso =
  `Los mapas de docs/mapas/ se generaron en el commit ${base.slice(0, 7)} y desde entonces cambió la estructura del ` +
  `código (A = agregado, D = borrado, R = renombrado):\n${muestra}\n` +
  'Los mapas ya no describen el código actual. La skill mapas-codigo los actualiza en esta misma rama.';
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'Stop', additionalContext: aviso } }));
process.exit(0);
