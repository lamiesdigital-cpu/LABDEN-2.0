// Gancho PreToolUse (Write|Edit|MultiEdit): impide que Claude escriba archivos .env o contenido con secretos.
// Usa gitleaks con .gitleaks.toml si está instalado (brew install gitleaks). Sin gitleaks solo bloquea los .env y deja un
// aviso, para no detener el trabajo; el pre-commit y el CI sí exigen gitleaks.
import { spawnSync } from 'node:child_process';
import { basename, join } from 'node:path';
import { existsSync } from 'node:fs';
import { raizDelRepositorio } from '../../scripts/kit/config.mjs';

let entrada = '';
for await (const trozo of process.stdin) entrada += trozo;
let datos;
try {
  datos = JSON.parse(entrada);
} catch {
  process.exit(0);
}
const herramienta = datos?.tool_input ?? {};
const ruta = String(herramienta.file_path ?? '');
const nombre = basename(ruta);

if (/^\.env(\..+)?$/.test(nombre) && nombre !== '.env.example') {
  process.stderr.write(
    `Bloqueado: los secretos no los escribe Claude en ${nombre}. Viven en el proveedor o en el .env local que maneja David; ` +
      'documenta la variable en .env.example con un valor de relleno.\n',
  );
  process.exit(2);
}

const ediciones = Array.isArray(herramienta.edits) ? herramienta.edits.map((e) => e?.new_string ?? '') : [];
const contenido = [herramienta.content, herramienta.new_string, ...ediciones].filter(Boolean).join('\n');
if (!contenido) process.exit(0);

const disponible = spawnSync('gitleaks', ['version'], { stdio: 'ignore' }).status === 0;
if (!disponible) process.exit(0);

const raiz = raizDelRepositorio();
const argumentos = ['stdin', '--no-banner', '--redact', '--log-level', 'error'];
if (existsSync(join(raiz, '.gitleaks.toml'))) argumentos.push('--config', join(raiz, '.gitleaks.toml'));
const resultado = spawnSync('gitleaks', argumentos, { input: contenido, encoding: 'utf8' });
if (resultado.status !== 0) {
  process.stderr.write(`${resultado.stdout ?? ''}${resultado.stderr ?? ''}`);
  process.stderr.write(`Bloqueado: gitleaks detectó un posible secreto en ${ruta}. Usa una variable de entorno.\n`);
  process.exit(2);
}
process.exit(0);
