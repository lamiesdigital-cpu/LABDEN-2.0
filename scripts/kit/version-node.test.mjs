// Pruebas de version-node.mjs: el gancho pre-push rechaza un Node distinto del de .nvmrc (D5; David, 2026-12-10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compararVersion } from './version-node.mjs';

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
