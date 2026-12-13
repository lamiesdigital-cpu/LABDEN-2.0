// Gancho PreToolUse (Bash) del subagente verificador, declarado en su frontmatter (.claude/agents/verificador.md).
// Bloquea los comandos que modifican fuentes, Git o la base de trabajo, o que corren suites con base o navegador fuera del
// arnés aislado de kit.config.json (AGENTS.md §6). Es una lista de exclusión: reduce el riesgo, no lo elimina; el agente
// además compara `git status --porcelain` al principio y al final. Salida 2 = bloqueado, con el motivo en stderr.
import { leerConfig } from '../../scripts/kit/config.mjs';

let entrada = '';
for await (const trozo of process.stdin) entrada += trozo;
let comando = '';
try {
  comando = String(JSON.parse(entrada)?.tool_input?.command ?? '');
} catch {
  process.exit(0);
}

const reglas = [
  [/\b(sed|perl)\s+(-\w*\s+)*-\w*i/, 'edición en sitio (sed -i / perl -i)'],
  [/(^|[;&|(]\s*|\s)(rm|mv|cp|rsync|truncate|chmod|chown|ln|touch|mkdir|tee|patch|dd)\s/, 'escritura o borrado de archivos'],
  [/\bgit\s+(-{1,2}[\w-]+(=\S+|\s+[^-\s]\S*)?\s+)*(checkout|switch|reset|restore|commit|push|pull|merge|rebase|stash|clean|add|rm|mv|apply|am|cherry-pick|revert|branch|tag|worktree|config|update-ref|fetch)\b/, 'operación de Git que cambia el repositorio'],
  [/\bgh\s/, 'GitHub CLI'],
  [/\b(npm|pnpm|yarn)\s+(ci|install|i|add|remove|uninstall|update|version|publish)\b/, 'instala o cambia dependencias'],
  [/\b(npm|pnpm|yarn)\s+(run\s+)?(db:\S*|migrate\S*|deploy\S*|seed\S*)\b/, 'toca la base o un despliegue'],
  [/\b(docker(-compose)?\s+(compose\s+)?(down|rm|stop|kill|restart|volume|system|exec|run|prune)|dropdb|createdb|psql|pg_restore|pg_dump|supabase\s+(db\s+(push|reset)|link))\b/, 'Docker o base de datos fuera del arnés'],
  [/\b(railway|vercel|wrangler|gcloud|kill|pkill|killall)\b/, 'despliegue o procesos de otras sesiones'],
];
for (const [patron, motivo] of reglas) {
  if (patron.test(comando)) bloquear(motivo);
}

// Suites con base o navegador: solo a través del arnés aislado, si el proyecto lo declaró. `--project` va fuera del
// `\b`, que no casa entre un espacio y un guion (antes, `--project con-base` pasaba sin arnés). Las de pruebas/con-base
// cuentan cuando el comando corre vitest o un gestor de paquetes; leer esa carpeta no.
let config = null;
try { config = leerConfig(); } catch { /* sin configuración legible: se aplican solo las reglas fijas */ }
const arnes = config?.arnesAislado?.trim();
const pareceSuiteConBase =
  /\b(playwright\s+test|test:(api|db|e2e|integracion)|e2e\/|navegador\/)|--project[=\s]+\S*(e2e|con-base)/.test(comando) ||
  (/\b(vitest|npm|npx|pnpm|yarn)\b/.test(comando) && /con-base/.test(comando));
if (arnes && pareceSuiteConBase && !comando.includes(arnes)) {
  bloquear(`suite con base o navegador fuera del arnés aislado (${arnes})`);
}

// Redirecciones: solo a /dev/null, a descriptores o a temporales.
for (const [, destino] of comando.matchAll(/(?<![<>&\d])\d?>>?\s*([^\s;&|]+)/g)) {
  const limpio = destino.replace(/^["']|["']$/g, '');
  if (!limpio.includes('..') && /^&\d$|^\/dev\/null$|^(\/private)?\/tmp\/|^\/var\/folders\/|^\$\{?TMPDIR|^(\.\/)?test-results\//.test(limpio)) continue;
  bloquear(`redirección a ${limpio}`);
}
process.exit(0);

function bloquear(motivo) {
  process.stderr.write(
    `[guardia-verificador] Bloqueado: ${motivo}. El verificador no modifica fuentes, Git ni la base de trabajo, y corre ` +
      'las suites con base o navegador solo en el arnés aislado (AGENTS.md §6). Si la prueba lo necesita, repórtalo como ' +
      '«no ejecutada» con el motivo.\n',
  );
  process.exit(2);
}
