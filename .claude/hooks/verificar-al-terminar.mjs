// Gancho Stop de Claude Code (.claude/settings.json). Antes de que una sesión dé por terminado su turno, corre los comandos
// lint, tipos, build y pruebas de kit.config.json si el código cambió desde la última vez que pasaron. Si uno falla,
// devuelve su salida a Claude (código 2) para que corrija o lo reporte. No sustituye la verificación del gancho pre-push.
//
// - Solo mira las rutas de código de kit.config.json (rutasDeCodigo, menos rutasIgnoradas). Un cambio solo documental no
//   corre nada.
// - Guarda la huella del último resultado en el directorio de Git de este worktree (no se versiona).
// - Sobre una misma huella avisa una sola vez: si Claude termina de nuevo sin cambiar código, lo deja terminar. Así una
//   sesión de revisión, o una falla ajena a la tarea, se reporta en lugar de entrar en bucle.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { raizDelRepositorio, leerConfig } from '../../scripts/kit/config.mjs';

const raiz = raizDelRepositorio();
let config;
try {
  config = leerConfig(raiz);
} catch (error) {
  process.stderr.write(`[verificar-al-terminar] ${error.message}\n`);
  process.exit(2);
}
if (!config) process.exit(0); // Proyecto sin kit.config.json: nada que verificar.

const git = (...args) => execFileSync('git', args, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
// En un repositorio sin commits todavía, ls-tree y diff contra HEAD fallan: cuentan como vacíos.
const gitSeguro = (...args) => { try { return git(...args); } catch { return ''; } };
const directorio = join(raiz, config.directorio ?? '.');
const rutas = (config.rutasDeCodigo ?? []).filter((r) => existsSync(join(raiz, r)));
if (rutas.length === 0) process.exit(0);
const exclusiones = (config.rutasIgnoradas ?? []).map((r) => `:(exclude)${r}`);
const especificacion = ['--', ...rutas, ...exclusiones];

// Las pruebas pueden crear repositorios desechables: sin variables de Git heredadas.
for (const nombre of git('rev-parse', '--local-env-vars').split('\n').filter(Boolean)) delete process.env[nombre];

const nodeMayor = process.versions.node.split('.')[0];
const lock = join(directorio, 'node_modules', '.package-lock.json');
const partes = [
  `node ${nodeMayor}`,
  existsSync(lock) ? git('hash-object', lock) : 'sin-dependencias',
  gitSeguro('ls-tree', '-r', 'HEAD', ...especificacion),
  gitSeguro('diff', 'HEAD', ...especificacion),
];
for (const archivo of git('ls-files', '-o', '--exclude-standard', ...especificacion).split('\n').filter(Boolean)) {
  let hash = 'borrado';
  try { hash = git('hash-object', '--', archivo).trim(); } catch { /* se borró mientras tanto */ }
  partes.push(`${archivo} ${hash}`);
}
const huella = execFileSync('git', ['hash-object', '--stdin'], { cwd: raiz, input: partes.join('\n'), encoding: 'utf8' }).trim();

const estado = join(git('rev-parse', '--absolute-git-dir').trim(), 'claude-verificar-al-terminar');
const lineas = existsSync(estado) ? readFileSync(estado, 'utf8').split('\n').filter(Boolean) : [];
if (lineas.includes(`ok ${huella}`) || lineas.includes(`aviso ${huella}`)) process.exit(0);

function anotar(tipo) {
  const otras = lineas.filter((l) => !l.startsWith(`${tipo} `));
  writeFileSync(estado, [...otras, `${tipo} ${huella}`].join('\n') + '\n');
}

function avisar(motivo) {
  anotar('aviso');
  process.stderr.write(
    `[verificar-al-terminar] ${motivo}\n` +
      'Si la falla viene de tu cambio, corrígela sin desactivar pruebas ni rebajar reglas (AGENTS.md §6).\n' +
      'Si ya fallaba antes, o corregirla queda fuera de tu tarea o de tu rol, no la corrijas: repórtala a David como\n' +
      'fallida o no ejecutada, con esta salida. Este aviso no se repite mientras el código no cambie.\n',
  );
  process.exit(2);
}

if (config.node && nodeMayor !== String(config.node)) {
  avisar(`No ejecutada: el proyecto pide Node ${config.node} y la sesión tiene Node ${nodeMayor}.`);
}
if (existsSync(join(directorio, 'package.json')) && !existsSync(join(directorio, 'node_modules'))) {
  avisar('No ejecutada: faltan dependencias. Instálalas con el comando del proyecto (por ejemplo npm ci).');
}

const pasos = ['lint', 'tipos', 'build', 'pruebas'];
for (const paso of pasos) {
  const comando = config.comandos?.[paso];
  if (!comando) continue; // Sin configurar: el proyecto no tiene ese paso.
  const resultado = spawnSync(comando, { cwd: directorio, shell: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (resultado.status !== 0) {
    const salida = `${resultado.stdout ?? ''}${resultado.stderr ?? ''}`.split('\n');
    process.stderr.write(salida.slice(-80).join('\n') + '\n');
    avisar(`Fallida: ${paso} (\`${comando}\`). Arriba, sus últimas 80 líneas.`);
  }
}
anotar('ok');
process.exit(0);
