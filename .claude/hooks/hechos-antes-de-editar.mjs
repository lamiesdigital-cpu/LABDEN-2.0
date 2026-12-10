// Gancho PreToolUse (Edit|Write|MultiEdit), matriz V22 opción 1: versión de gateguard de ECC que NO bloquea.
// La primera vez que la sesión edita un archivo de código, junta hechos del repositorio y se los entrega al agente como
// contexto adicional: qué archivos importan a ese archivo, si tiene pruebas, y si es una zona delicada (dinero, permisos,
// migraciones). Nunca niega la edición. Se escriben hechos, no órdenes. Un aviso por archivo y por sesión.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join, relative } from 'node:path';
import { raizDelRepositorio } from '../../scripts/kit/config.mjs';

let entrada = '';
for await (const trozo of process.stdin) entrada += trozo;
let datos;
try { datos = JSON.parse(entrada); } catch { process.exit(0); }

const raiz = raizDelRepositorio();
const ruta = String(datos?.tool_input?.file_path ?? '');
if (!ruta) process.exit(0);
const relativa = relative(raiz, ruta).split('\\').join('/');
if (relativa.startsWith('..') || !/\.(m?[jt]sx?|sql)$/.test(relativa) || /(^|\/)(node_modules|dist|build)\//.test(relativa)) {
  process.exit(0);
}
if (!existsSync(ruta)) process.exit(0); // Archivo nuevo: nadie lo importa todavía.

// Un aviso por archivo y por sesión.
let gitDir;
try {
  gitDir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], { cwd: raiz, encoding: 'utf8' }).trim();
} catch { process.exit(0); }
const sesion = String(datos?.session_id ?? 'sin-sesion').replace(/[^\w-]/g, '');
const estado = join(gitDir, `claude-hechos-${sesion}`);
const vistos = existsSync(estado) ? readFileSync(estado, 'utf8').split('\n') : [];
if (vistos.includes(relativa)) process.exit(0);
writeFileSync(estado, [...vistos, relativa].filter(Boolean).join('\n') + '\n');

const hechos = [];

// Quién lo importa (búsqueda rápida por nombre de módulo con git grep).
const modulo = basename(relativa, extname(relativa));
if (modulo !== 'index') {
  try {
    const salida = execFileSync('git', ['grep', '-l', '-E', `from ['"][^'"]*/${modulo}(\\.[a-z]+)?['"]|require\\(['"][^'"]*/${modulo}(\\.[a-z]+)?['"]\\)`, '--', '*.ts', '*.tsx', '*.js', '*.jsx', '*.mjs'], { cwd: raiz, encoding: 'utf8', timeout: 4000 });
    const importadores = salida.split('\n').filter((a) => a && a !== relativa);
    if (importadores.length) {
      hechos.push(`Archivos que importan ${relativa} (${importadores.length}): ${importadores.slice(0, 12).join(', ')}${importadores.length > 12 ? ', …' : ''}.`);
    } else {
      hechos.push(`Ningún archivo importa ${relativa} por su nombre de módulo.`);
    }
  } catch {
    hechos.push(`Ningún archivo importa ${relativa} por su nombre de módulo.`);
  }
}

// Si tiene pruebas con su nombre.
try {
  const pruebas = execFileSync('git', ['ls-files', `*${modulo}*.test.*`, `*${modulo}*.spec.*`], { cwd: raiz, encoding: 'utf8', timeout: 3000 }).split('\n').filter(Boolean);
  hechos.push(pruebas.length ? `Pruebas con su nombre: ${pruebas.slice(0, 6).join(', ')}.` : `No hay pruebas con el nombre ${modulo}.`);
} catch { /* sin información de pruebas */ }

// Zona delicada.
if (/migra|migration/i.test(relativa)) {
  hechos.push('Es una migración: AGENTS.md §4 la trata como inmutable una vez fusionada y pide compatibilidad con la versión anterior de la app.');
} else if (/precio|cobro|pago|descuento|saldo|factur|finanz|dinero|price|payment|billing|invoice/i.test(relativa)) {
  hechos.push('El archivo trata con dinero: AGENTS.md §2 lo considera cambio de riesgo (plan auditado) y §4 prohíbe montos en flotante.');
} else if (/auth|permis|rol|sesion|session|login|acceso/i.test(relativa)) {
  hechos.push('El archivo trata con permisos o sesión: AGENTS.md §2 lo considera cambio de riesgo (plan auditado).');
}

if (hechos.length === 0) process.exit(0);
process.stdout.write(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: 'PreToolUse',
    additionalContext: `Hechos del repositorio sobre ${relativa} (primera edición en esta sesión):\n- ${hechos.join('\n- ')}`,
  },
}));
process.exit(0);
