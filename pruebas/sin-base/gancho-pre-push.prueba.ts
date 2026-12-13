// El gancho .githooks/pre-push no da un verde parcial (David, 2026-12-12): además de `comandos.verificar` corre
// `comandos.ciCompleto`, que en este proyecto son las pruebas con base de datos, y si falla o no está configurado, el
// push se bloquea. Solo se salta la base si todo lo que se sube es claramente un documento, por lista blanca (David,
// 2026-12-13: el salto falla del lado seguro): un `.md` dentro de `docs/` o en la raíz. Cualquier otro archivo la corre,
// diga lo que diga `rutasDeCodigo`.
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
  rutasDeCodigo?: unknown;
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
      rutasDeCodigo: o.rutasDeCodigo ?? ['apps', 'package.json'],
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
  const empujar = (sha: string, remoto = CERO, otrasRefs: string[] = []) => {
    const r = spawnSync('sh', ['.githooks/pre-push', 'origin', 'url'], {
      cwd: dir,
      encoding: 'utf8',
      env: entorno,
      input: [...otrasRefs, `refs/heads/tema ${sha} refs/heads/tema ${remoto}`].join('\n') + '\n',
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

  it('la decisión no depende de rutasDeCodigo: con la lista vacía, un archivo de código corre las pruebas con base', () => {
    const r = armarRepositorio({ rutasDeCodigo: [] });
    const res = r.empujar(r.confirmar('apps/a.ts', 'export const a = 2;\n'));
    expect(res.codigo, res.salida).toBe(0);
    expect(res.corrioCi).toBe(true);
  });

  it.each([
    'infra/main.tf',
    'vitest.setup.ts',
    'scripts/otro.mjs',
    '.claude/agents/otro.md',
    'docs/plantillas/consulta.sql',
    'docs/reglas/tipos.json',
    'docs/MAYUSCULAS.MD',
    'docs/sin-extension',
    'docs/año.ts',
  ])('lista blanca: %j no es claramente un documento y corre las pruebas con base', (archivo) => {
    const r = armarRepositorio();
    mkdirSync(join(r.dir, archivo, '..'), { recursive: true });
    const res = r.empujar(r.confirmar(archivo, 'x\n'));
    expect(res.codigo, res.salida).toBe(0);
    expect(res.corrioCi).toBe(true);
  });

  it.each(['README.md', 'docs/sesión ñ.md', 'docs/sub/carpeta/b.md'])(
    'lista blanca: %j es un documento y, solo, no corre las pruebas con base',
    (archivo) => {
      const r = armarRepositorio();
      mkdirSync(join(r.dir, archivo, '..'), { recursive: true });
      const res = r.empujar(r.confirmar(archivo, 'x\n'));
      expect(res.codigo, res.salida).toBe(0);
      expect(res.corrioVerificar).toBe(true);
      expect(res.corrioCi).toBe(false);
    },
  );

  it('documentos más un archivo de código con acento en el mismo push: corre las pruebas con base', () => {
    const r = armarRepositorio();
    r.confirmar('docs/a.md', 'dos\n');
    const res = r.empujar(r.confirmar('apps/año.ts', 'export const b = 1;\n'));
    expect(res.codigo, res.salida).toBe(0);
    expect(res.corrioCi).toBe(true);
  });

  it.each(['apps/sesión.ts', 'apps/con\nsalto.ts', 'apps/con\ttab.ts', 'apps/con"comilla.ts'])(
    'un nombre de código con caracteres que Git cita (%j) también corre las pruebas con base',
    (archivo) => {
      const r = armarRepositorio();
      const res = r.empujar(r.confirmar(archivo, 'export const b = 1;\n'));
      expect(res.codigo, res.salida).toBe(0);
      expect(res.corrioCi).toBe(true);
    },
  );

  it.each(['kit.config.json', '.githooks/otro', '.nvmrc'])(
    'cambiar %s corre las pruebas con base aunque no esté en rutasDeCodigo',
    (archivo) => {
      const r = armarRepositorio();
      const texto = archivo === 'kit.config.json' ? null : archivo === '.nvmrc' ? 'v24\n' : '#!/bin/sh\n';
      if (texto === null) {
        r.git('config', 'core.autocrlf', 'false');
        const actual = JSON.parse(execFileSync('cat', ['kit.config.json'], { cwd: r.dir, encoding: 'utf8' })) as object;
        const res = r.empujar(r.confirmar('kit.config.json', JSON.stringify({ ...actual, otro: 1 })));
        expect(res.codigo, res.salida).toBe(0);
        expect(res.corrioCi).toBe(true);
        return;
      }
      const res = r.empujar(r.confirmar(archivo, texto));
      expect(res.codigo, res.salida).toBe(0);
      expect(res.corrioCi).toBe(true);
    },
  );

  it('si verificar está vacío y el push toca código, bloquea', () => {
    const r = armarRepositorio({ verificar: '' });
    const res = r.empujar(r.confirmar('apps/a.ts', 'export const a = 2;\n'));
    expect(res.codigo).not.toBe(0);
  });

  it('si lo que se sube no es HEAD, bloquea: lo que se verificó no sería lo que se sube', () => {
    const r = armarRepositorio();
    const anterior = r.confirmar('apps/a.ts', 'export const a = 2;\n');
    r.confirmar('apps/a.ts', 'export const a = 3;\n');
    const res = r.empujar(anterior);
    expect(res.codigo).not.toBe(0);
    expect(res.corrioVerificar).toBe(false);
  });

  it('si hay cambios sin confirmar en archivos seguidos, bloquea', () => {
    const r = armarRepositorio();
    const sha = r.confirmar('apps/a.ts', 'export const a = 2;\n');
    writeFileSync(join(r.dir, 'apps/a.ts'), 'export const a = 99;\n');
    const res = r.empujar(sha);
    expect(res.codigo).not.toBe(0);
    expect(res.corrioVerificar).toBe(false);
  });

  it('si hay archivos nuevos sin seguir (y sin ignorar), bloquea: la verificación los vería y el push no', () => {
    const r = armarRepositorio();
    const sha = r.confirmar('apps/a.ts', 'export const a = 2;\n');
    writeFileSync(join(r.dir, 'apps/nuevo.ts'), 'export const n = 1;\n');
    const res = r.empujar(sha);
    expect(res.codigo).not.toBe(0);
    expect(res.corrioVerificar).toBe(false);
  });

  it('con varias refs en un mismo push, basta que una toque código', () => {
    const r = armarRepositorio();
    const sha = r.confirmar('apps/a.ts', 'export const a = 2;\n');
    const res = r.empujar(sha, CERO, [`refs/heads/solo-docs ${r.base} refs/heads/solo-docs ${r.base}`]);
    expect(res.codigo, res.salida).toBe(0);
    expect(res.corrioCi).toBe(true);
  });

  it('un sha remoto que no existe en local se compara contra origin/dev', () => {
    const r = armarRepositorio();
    const res = r.empujar(
      r.confirmar('apps/a.ts', 'export const a = 2;\n'),
      '1234567890123456789012345678901234567890',
    );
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
