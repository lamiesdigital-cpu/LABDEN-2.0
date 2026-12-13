#!/usr/bin/env node
// Dice qué suites de navegador corresponden a los archivos que cambió una rama, según el mapa `suitesPorCambio` de
// kit.config.json. Si el cambio toca el núcleo (`suitesDelNucleo.rutas`), agrega las suites de humo. Avisa si se pasan
// los límites del verificador. Solo lee: no ejecuta pruebas.
//
// Uso, desde la raíz:  node scripts/kit/suites-por-cambio.mjs [--base origin/dev] [--json]
import { execFileSync } from 'node:child_process';
import { leerConfig, raizDelRepositorio } from './config.mjs';

const args = process.argv.slice(2);
const indiceBase = args.indexOf('--base');
const base = indiceBase >= 0 ? args[indiceBase + 1] : 'origin/dev';
const comoJson = args.includes('--json');

const raiz = raizDelRepositorio();
const config = leerConfig(raiz);
if (!config) {
  process.stderr.write('No hay kit.config.json en la raíz del repositorio.\n');
  process.exit(1);
}

const git = (...a) => execFileSync('git', a, { cwd: raiz, encoding: 'utf8' });
let cambiados;
try {
  // Separados por NUL (-z): un nombre con acento, tabulador, comilla o salto de línea no llega citado ni partido.
  const deRama = git('diff', '-z', '--name-only', '--no-renames', `${base}...HEAD`);
  const sinConfirmar = git('diff', '-z', '--name-only', '--no-renames', 'HEAD');
  const nuevos = git('ls-files', '-z', '-o', '--exclude-standard');
  cambiados = [...new Set(`${deRama}\0${sinConfirmar}\0${nuevos}`.split('\0').filter(Boolean))];
} catch (error) {
  process.stderr.write(`No se pudo comparar contra ${base}: ${error.message.split('\n')[0]}\n`);
  process.exit(1);
}

const tocaAlguna = (rutas) => cambiados.some((archivo) => rutas.some((ruta) => archivo === ruta || archivo.startsWith(ruta)));
const suites = new Set();
const motivos = [];
for (const regla of config.suitesPorCambio ?? []) {
  if (!Array.isArray(regla.rutas) || !Array.isArray(regla.suites)) continue;
  if (tocaAlguna(regla.rutas)) {
    regla.suites.forEach((s) => suites.add(s));
    motivos.push(`${regla.rutas.join(', ')} → ${regla.suites.join(', ')}`);
  }
}
const nucleo = config.suitesDelNucleo;
const tocaNucleo = Boolean(nucleo?.rutas && tocaAlguna(nucleo.rutas));
if (tocaNucleo) (nucleo.suites ?? []).forEach((s) => suites.add(s));

const limite = config.limitesVerificador?.suites ?? 12;
const resultado = {
  base,
  archivosCambiados: cambiados.length,
  tocaNucleo,
  suites: [...suites].sort(),
  motivos,
  pasaElLimite: suites.size > limite,
  limiteDeSuites: limite,
};

if (comoJson) {
  process.stdout.write(JSON.stringify(resultado, null, 2) + '\n');
} else {
  process.stdout.write(`Archivos cambiados contra ${base}: ${cambiados.length}\n`);
  if (tocaNucleo) process.stdout.write('Toca el núcleo: se agregan las suites de humo.\n');
  for (const m of motivos) process.stdout.write(`  ${m}\n`);
  process.stdout.write(resultado.suites.length ? `Suites:\n${resultado.suites.map((s) => `  ${s}`).join('\n')}\n` : 'Ninguna suite de navegador asociada.\n');
  if (resultado.pasaElLimite) {
    process.stdout.write(
      `Son más de ${limite} suites: se corre de una vez la suite completa con base (comandos.ciCompleto), si cabe en ` +
        `${config.limitesVerificador?.minutos ?? 15} minutos; si no, decide David.\n`,
    );
  }
  process.stdout.write('Las suites que agregues por búsqueda también cuentan para el límite (una por archivo).\n');
}
