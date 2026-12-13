// El gancho .githooks/pre-push no da un verde parcial (David, 2026-12-12): si lo que se sube toca código
// (`rutasDeCodigo` de kit.config.json), además de `comandos.verificar` corre `comandos.ciCompleto`, que en este
// proyecto son las pruebas con base de datos, y si falla o no está configurado, el push se bloquea. Un push que solo
// cambia documentos no necesita la base.
// Cada caso arma un repositorio temporal con una copia del gancho y comandos falsos que dejan una marca al correr.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const raizDelProyecto = fileURLToPath(new URL('../../', import.meta.url));
const CERO = '0000000000000000000000000000000000000000';
const temporales: string[] = [];

interface Opciones {
  ciCompleto?: string;
  verificar?: string;
}

function armarRepositorio(o: Opciones = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'labden-pre-push-'));
  temporales.push(dir);
  // Sin las variables de Git del proceso que corre las pruebas: si llegan, los comandos operan sobre este repositorio.
  const entorno = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', env: entorno }).trim();
  git('init', '-q', '-b', 'dev');
  git('config', 'user.email', 'prueba@ejemplo.invalid');
  git('config', 'user.name', 'prueba');
  mkdirSync(join(dir, '.githooks'));
  mkdirSync(join(dir, 'scripts/kit'), { recursive: true });
  copyFileSync(join(raizDelProyecto, '.githooks/pre-push'), join(dir, '.githooks/pre-push'));
  for (const f of ['version-node.mjs', 'comparar-version-node.mjs']) {
    copyFileSync(join(raizDelProyecto, 'scripts/kit', f), join(dir, 'scripts/kit', f));
  }
  copyFileSync(join(raizDelProyecto, '.nvmrc'), join(dir, '.nvmrc'));
  writeFileSync(
    join(dir, 'kit.config.json'),
    JSON.stringify({
      directorio: '.',
      comandos: {
        verificar: o.verificar ?? 'echo v >> marca-verificar',
        ciCompleto: o.ciCompleto ?? 'echo c >> marca-ci',
      },
      rutasDeCodigo: ['apps', 'package.json'],
      rutasIgnoradas: ['docs'],
    }),
  );
  writeFileSync(join(dir, '.gitignore'), 'marca-*\n');
  mkdirSync(join(dir, 'apps'));
  mkdirSync(join(dir, 'docs'));
  writeFileSync(join(dir, 'apps/a.ts'), 'export const a = 1;\n');
  writeFileSync(join(dir, 'docs/a.md'), 'uno\n');
  git('add', '.');
  git('commit', '-q', '-m', 'base');
  const base = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/dev', base);
  git('switch', '-q', '-c', 'tema');
  const confirmar = (archivo: string, texto: string) => {
    writeFileSync(join(dir, archivo), texto);
    git('add', archivo);
    git('commit', '-q', '-m', `cambia ${archivo}`);
    return git('rev-parse', 'HEAD');
  };
  const empujar = (sha: string, remoto = CERO) => {
    const r = spawnSync('sh', ['.githooks/pre-push', 'origin', 'url'], {
      cwd: dir,
      encoding: 'utf8',
      env: entorno,
      input: `refs/heads/tema ${sha} refs/heads/tema ${remoto}\n`,
    });
    return {
      codigo: r.status,
      salida: r.stdout + r.stderr,
      corrioVerificar: existsSync(join(dir, 'marca-verificar')),
      corrioCi: existsSync(join(dir, 'marca-ci')),
    };
  };
  return { dir, git, base, confirmar, empujar };
}

afterEach(() => {
  for (const d of temporales.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('gancho pre-push: sin verde parcial (David, 2026-12-12)', () => {
  it('un push que toca código corre verificar y las pruebas con base, y sube si las dos pasan', () => {
    const r = armarRepositorio();
    const res = r.empujar(r.confirmar('apps/a.ts', 'export const a = 2;\n'));
    expect(res.codigo, res.salida).toBe(0);
    expect(res.corrioVerificar).toBe(true);
    expect(res.corrioCi).toBe(true);
  });

  it('si las pruebas con base fallan, el push se bloquea aunque verificar pase', () => {
    const r = armarRepositorio({ ciCompleto: 'echo c >> marca-ci; exit 1' });
    const res = r.empujar(r.confirmar('apps/a.ts', 'export const a = 2;\n'));
    expect(res.codigo).not.toBe(0);
    expect(res.corrioVerificar).toBe(true);
    expect(res.corrioCi).toBe(true);
  });

  it('si verificar falla, no corre lo demás y bloquea', () => {
    const r = armarRepositorio({ verificar: 'exit 1' });
    const res = r.empujar(r.confirmar('apps/a.ts', 'export const a = 2;\n'));
    expect(res.codigo).not.toBe(0);
    expect(res.corrioCi).toBe(false);
  });

  it('si el código cambia y ciCompleto está vacío, bloquea en lugar de dar un verde parcial', () => {
    const r = armarRepositorio({ ciCompleto: '' });
    const res = r.empujar(r.confirmar('apps/a.ts', 'export const a = 2;\n'));
    expect(res.codigo).not.toBe(0);
    expect(res.salida).toMatch(/ciCompleto/);
  });

  it('un push que solo cambia documentos no corre las pruebas con base', () => {
    const r = armarRepositorio();
    const res = r.empujar(r.confirmar('docs/a.md', 'dos\n'));
    expect(res.codigo, res.salida).toBe(0);
    expect(res.corrioVerificar).toBe(true);
    expect(res.corrioCi).toBe(false);
  });

  it('compara contra lo que ya está en el remoto: un push de solo documentos encima de código ya subido no corre la base', () => {
    const r = armarRepositorio();
    const conCodigo = r.confirmar('apps/a.ts', 'export const a = 2;\n');
    const res = r.empujar(r.confirmar('docs/a.md', 'dos\n'), conCodigo);
    expect(res.codigo, res.salida).toBe(0);
    expect(res.corrioCi).toBe(false);
  });

  it('una rama nueva se compara contra origin/dev: cuenta el código de todos sus commits, no solo el último', () => {
    const r = armarRepositorio();
    r.confirmar('apps/a.ts', 'export const a = 2;\n');
    const res = r.empujar(r.confirmar('docs/a.md', 'dos\n'));
    expect(res.codigo, res.salida).toBe(0);
    expect(res.corrioCi).toBe(true);
  });

  it('sin origin/dev no puede saber qué cambió y corre las pruebas con base', () => {
    const r = armarRepositorio();
    r.git('update-ref', '-d', 'refs/remotes/origin/dev');
    const res = r.empujar(r.confirmar('docs/a.md', 'dos\n'));
    expect(res.codigo, res.salida).toBe(0);
    expect(res.corrioCi).toBe(true);
  });
});
