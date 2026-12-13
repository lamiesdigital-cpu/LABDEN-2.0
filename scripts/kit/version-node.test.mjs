// Pruebas de version-node.mjs: el gancho pre-push rechaza un Node distinto del de .nvmrc (D5; David, 2026-12-10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compararVersion } from './comparar-version-node.mjs';

test('la misma versión mayor que pide .nvmrc pasa', () => {
  assert.equal(compararVersion('24', 'v24.21.0').tipo, 'coincide');
  assert.equal(compararVersion('v24\n', 'v24.0.0').tipo, 'coincide');
});

test('otra versión mayor se rechaza y el mensaje dice las dos', () => {
  const r = compararVersion('24', 'v22.12.0');
  assert.equal(r.tipo, 'distinta');
  assert.match(r.mensaje, /24/);
  assert.match(r.mensaje, /22\.12\.0/);
});

test('un prefijo no confunde 2 con 24', () => {
  assert.equal(compararVersion('2', 'v24.1.0').tipo, 'distinta');
});

test('una versión completa en .nvmrc exige esa versión exacta', () => {
  assert.equal(compararVersion('24.21.0', 'v24.21.0').tipo, 'coincide');
  assert.equal(compararVersion('24.21', 'v24.21.3').tipo, 'coincide');
  assert.equal(compararVersion('24.21.0', 'v24.22.3').tipo, 'distinta');
});

test('un .nvmrc que no es un número (lts/*) se rechaza: no se puede comprobar', () => {
  assert.equal(compararVersion('lts/*', 'v24.21.0').tipo, 'invalida');
  assert.equal(compararVersion('', 'v24.21.0').tipo, 'invalida');
});

// Pruebas de proceso: el script y el gancho, en un repositorio temporal con su propio .nvmrc y kit.config.json.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const actual = process.version.replace(/^v/, '');
const mayor = actual.split('.')[0];
const otra = String(Number(mayor) - 2);
const script = fileURLToPath(new URL('./version-node.mjs', import.meta.url));

function correr({ nvmrc, nodeKit }) {
  const dir = mkdtempSync(join(tmpdir(), 'version-node-'));
  try {
    if (nvmrc !== undefined) writeFileSync(join(dir, '.nvmrc'), nvmrc);
    if (nodeKit !== undefined) writeFileSync(join(dir, 'kit.config.json'), JSON.stringify({ node: nodeKit }));
    return spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('el script sale con 0 si .nvmrc coincide con el Node que corre', () => {
  assert.equal(correr({ nvmrc: `${mayor}\n`, nodeKit: mayor }).status, 0);
});

test('el script sale con 1 si .nvmrc pide otra versión', () => {
  const r = correr({ nvmrc: otra });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no es el que pide \.nvmrc/);
});

test('el script sale con 1 si .nvmrc no es numérico', () => {
  assert.equal(correr({ nvmrc: 'lts/*' }).status, 1);
});

test('el script sale con 1 si .nvmrc y kit.config.json piden versiones distintas', () => {
  const r = correr({ nvmrc: mayor, nodeKit: otra });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /kit\.config\.json/);
});

test('sin .nvmrc manda kit.config.json, y el mensaje lo nombra', () => {
  assert.equal(correr({ nodeKit: mayor }).status, 0);
  const r = correr({ nodeKit: otra });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /kit\.config\.json/);
  assert.doesNotMatch(r.stderr, /\.nvmrc/);
});

test('con dos fuentes compatibles manda la más específica', () => {
  assert.equal(correr({ nvmrc: mayor, nodeKit: `${mayor}.9999` }).status, 1);
  assert.equal(correr({ nvmrc: `${mayor}.9999`, nodeKit: mayor }).status, 1);
  assert.equal(correr({ nvmrc: mayor, nodeKit: actual }).status, 0);
});

test('sin .nvmrc ni kit.config.json avisa y deja pasar (proyectos del kit sin versión fijada)', () => {
  const r = correr({});
  assert.equal(r.status, 0);
  assert.match(r.stderr, /no se comprobó/);
});

test('el gancho pre-push bloquea con otra versión y falla si falta el script', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pre-push-'));
  try {
    // Sin las variables de Git del proceso que corre las pruebas: si llegan, los comandos operan sobre este repositorio.
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
    const git = (...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8', env });
    git('init', '-q');
    git('config', 'user.email', 'prueba@ejemplo.invalid');
    git('config', 'user.name', 'prueba');
    mkdirSync(join(dir, 'scripts/kit'), { recursive: true });
    mkdirSync(join(dir, '.githooks'));
    copyFileSync(fileURLToPath(new URL('../../.githooks/pre-push', import.meta.url)), join(dir, '.githooks/pre-push'));
    copyFileSync(script, join(dir, 'scripts/kit/version-node.mjs'));
    copyFileSync(fileURLToPath(new URL('./comparar-version-node.mjs', import.meta.url)), join(dir, 'scripts/kit/comparar-version-node.mjs'));
    writeFileSync(join(dir, 'kit.config.json'), JSON.stringify({ comandos: { verificar: 'true', ciCompleto: 'true' } }));
    // El gancho solo sube HEAD con el árbol limpio: .nvmrc y el script se cambian entre corridas, así que se ignoran.
    writeFileSync(join(dir, '.gitignore'), '.nvmrc\nscripts/kit/version-node.mjs\n');
    git('add', '.');
    git('commit', '-q', '-m', 'base');
    const cabeza = git('rev-parse', 'HEAD').stdout.trim();
    const entrada = `refs/heads/x ${cabeza} refs/heads/x ${'0'.repeat(40)}\n`;
    const gancho = () => spawnSync('sh', ['.githooks/pre-push'], { cwd: dir, input: entrada, encoding: 'utf8', env });
    writeFileSync(join(dir, '.nvmrc'), otra);
    const conOtra = gancho();
    assert.equal(conOtra.status, 1);
    assert.match(conOtra.stderr, /Versión de Node distinta/);
    writeFileSync(join(dir, '.nvmrc'), mayor);
    const conLaMisma = gancho();
    assert.equal(conLaMisma.status, 0, conLaMisma.stderr);
    rmSync(join(dir, 'scripts/kit/version-node.mjs'));
    const sinScript = gancho();
    assert.equal(sinScript.status, 1);
    assert.match(sinScript.stderr, /falta scripts\/kit\/version-node\.mjs/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
