// Pruebas de suites-por-cambio.mjs: un archivo con un nombre que Git cita (acento, tabulador, comilla o salto de
// línea) también cuenta (revisor-seguridad, ronda 3 de mantenimiento/verificacion-con-base, 2026-12-13). Si se parte
// por salto de línea sin -z, el nombre llega citado y no se asocia con su suite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = fileURLToPath(new URL('.', import.meta.url));

function correr(archivo, { confirmado }) {
  const dir = mkdtempSync(join(tmpdir(), 'labden-suites-'));
  try {
    const entorno = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
    const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', env: entorno });
    git('init', '-q', '-b', 'dev');
    git('config', 'user.email', 'prueba@ejemplo.invalid');
    git('config', 'user.name', 'prueba');
    mkdirSync(join(dir, 'scripts/kit'), { recursive: true });
    for (const f of ['suites-por-cambio.mjs', 'config.mjs']) copyFileSync(join(aqui, f), join(dir, 'scripts/kit', f));
    writeFileSync(
      join(dir, 'kit.config.json'),
      JSON.stringify({
        suitesPorCambio: [{ rutas: ['apps/'], suites: ['pruebas/con-base/a.prueba.ts'] }],
        suitesDelNucleo: { rutas: ['apps/'], suites: ['pruebas/con-base/nucleo.prueba.ts'] },
      }),
    );
    mkdirSync(join(dir, 'apps'));
    git('add', '.');
    git('commit', '-q', '-m', 'base');
    git('update-ref', 'refs/remotes/origin/dev', 'HEAD');
    git('switch', '-q', '-c', 'tema');
    writeFileSync(join(dir, archivo), 'export const a = 1;\n');
    if (confirmado) {
      git('add', '.');
      git('commit', '-q', '-m', 'cambia');
    }
    const salida = execFileSync('node', ['scripts/kit/suites-por-cambio.mjs', '--json'], {
      cwd: dir,
      encoding: 'utf8',
      env: entorno,
    });
    return JSON.parse(salida);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

for (const archivo of ['apps/año.ts', 'apps/con\ttab.ts', 'apps/con"comilla.ts', 'apps/con\nsalto.ts']) {
  for (const confirmado of [true, false]) {
    test(`${JSON.stringify(archivo)} ${confirmado ? 'confirmado' : 'sin seguir'} cuenta para su suite y el núcleo`, () => {
      const r = correr(archivo, { confirmado });
      assert.equal(r.tocaNucleo, true);
      assert.deepEqual(r.suites, ['pruebas/con-base/a.prueba.ts', 'pruebas/con-base/nucleo.prueba.ts']);
    });
  }
}
