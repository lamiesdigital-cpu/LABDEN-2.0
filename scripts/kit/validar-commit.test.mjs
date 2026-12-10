// Pruebas del validador de encabezados (node --test "scripts/kit/*.test.mjs").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encabezadoDe, validarEncabezado } from './validar-commit.mjs';

const tabla = JSON.parse(readFileSync(new URL('../../docs/reglas/tipos-commit.json', import.meta.url), 'utf8'));
const valida = (texto) => validarEncabezado(texto, tabla);

test('acepta los formatos correctos', () => {
  assert.deepEqual(valida('corrige(ordenes): evita guardar la orden dos veces'),
    { ok: true, tipo: 'corrige', ambito: 'ordenes', rompe: false });
  assert.equal(valida('documenta: guía de pantallas').ok, true);
  assert.equal(valida('mantenimiento(ci): fija la versión de gitleaks').ok, true);
  assert.equal(valida('agrega(catálogo): precios por segmento').ok, true);
  assert.deepEqual(valida('cambia(api)!: las órdenes ya no aceptan dentista vacío'),
    { ok: true, tipo: 'cambia', ambito: 'api', rompe: true });
  assert.equal(valida('publica: entrega del 10 de diciembre').ok, true);
});

test('rechaza tipos en inglés o fuera de la tabla', () => {
  assert.match(valida('fix(ordenes): algo').error, /no es un tipo permitido/);
  assert.match(valida('feat: algo').error, /no es un tipo permitido/);
  assert.match(valida('arregla: algo').error, /no es un tipo permitido/);
});

test('rechaza formatos mal armados', () => {
  assert.equal(valida('Corrige la orden').ok, false);
  assert.equal(valida('corrige(Ordenes): algo').ok, false);
  assert.equal(valida('corrige:algo').ok, false);
  assert.equal(valida('corrige: ').ok, false);
  assert.match(valida('corrige: termina en punto.').error, /punto/);
  assert.match(valida(`corrige: ${'a'.repeat(80)}`).error, /máximo es 72/);
  assert.match(valida('').error, /vacío/);
});

test('deja pasar los mensajes que arma git', () => {
  assert.equal(valida("Merge branch 'dev' into agrega/x").ok, true);
  assert.equal(valida('Revert "agrega: algo"').ok, true);
  assert.equal(valida('fixup! corrige: algo').ok, true);
});

test('toma la primera línea real del mensaje', () => {
  assert.equal(encabezadoDe('# comentario\n\ncorrige: algo\n\ncuerpo'), 'corrige: algo');
  assert.equal(encabezadoDe('agrega: x  \r\ncuerpo'), 'agrega: x');
});
