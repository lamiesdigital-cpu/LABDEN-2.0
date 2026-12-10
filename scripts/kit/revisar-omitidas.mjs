#!/usr/bin/env node
// Revisa que ninguna prueba se haya omitido fuera de pruebas/omitidas-permitidas.json (AGENTS.md §6).
// Lee el informe JSON de Vitest (--reporter=json --outputFile=...) o de Playwright (--reporter=json). Falla si:
//   - una prueba omitida (skip, todo, pendiente) no está en la lista;
//   - una entrada de la lista no coincide con ninguna prueba omitida (quedó vieja);
//   - una entrada de la lista coincide con más de una prueba.
//
// Uso, desde la raíz:  node scripts/kit/revisar-omitidas.mjs test-results/vitest.json [otro-informe.json ...]
import { readFileSync, existsSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { raizDelRepositorio } from './config.mjs';

const raiz = raizDelRepositorio();
const informes = process.argv.slice(2);
if (informes.length === 0) {
  process.stderr.write('Uso: node scripts/kit/revisar-omitidas.mjs <informe.json> [...]\n');
  process.exit(1);
}

const rutaLista = resolve(raiz, 'pruebas/omitidas-permitidas.json');
const lista = existsSync(rutaLista) ? JSON.parse(readFileSync(rutaLista, 'utf8')).entradas ?? [] : [];

const omitidas = [];
const normalizar = (archivo) => relative(raiz, resolve(raiz, archivo)).split('\\').join('/');

for (const informe of informes) {
  const datos = JSON.parse(readFileSync(resolve(raiz, informe), 'utf8'));
  if (Array.isArray(datos.testResults)) {
    // Vitest (formato compatible con Jest).
    for (const archivo of datos.testResults) {
      for (const prueba of archivo.assertionResults ?? []) {
        if (['skipped', 'pending', 'todo', 'disabled'].includes(prueba.status)) {
          omitidas.push({ archivo: normalizar(archivo.name), nombre: prueba.fullName ?? prueba.title });
        }
      }
    }
  } else if (Array.isArray(datos.suites)) {
    // Playwright: recorre suites anidadas.
    const recorrer = (suite, titulos) => {
      const actuales = suite.title ? [...titulos, suite.title] : titulos;
      for (const spec of suite.specs ?? []) {
        for (const prueba of spec.tests ?? []) {
          if (prueba.status === 'skipped' || prueba.expectedStatus === 'skipped') {
            omitidas.push({ archivo: normalizar(spec.file ?? suite.file ?? ''), nombre: [...actuales, spec.title].join(' › ') });
          }
        }
      }
      for (const hija of suite.suites ?? []) recorrer(hija, actuales);
    };
    for (const suite of datos.suites) recorrer(suite, []);
  } else {
    process.stderr.write(`${informe}: no se reconoce como informe de Vitest ni de Playwright.\n`);
    process.exit(1);
  }
}

const problemas = [];
const usadas = new Map();
for (const o of omitidas) {
  const coincide = lista.filter((e) => normalizar(e.archivo) === o.archivo && e.nombre === o.nombre);
  if (coincide.length === 0) problemas.push(`Omitida sin permiso: ${o.archivo} — «${o.nombre}»`);
  for (const e of coincide) usadas.set(e, (usadas.get(e) ?? 0) + 1);
}
for (const e of lista) {
  const veces = usadas.get(e) ?? 0;
  if (veces === 0) problemas.push(`Entrada vieja en la lista (no coincide con ninguna prueba omitida): ${e.archivo} — «${e.nombre}»`);
  if (veces > 1) problemas.push(`Entrada ambigua (coincide con ${veces} pruebas): ${e.archivo} — «${e.nombre}»`);
}

process.stdout.write(`Pruebas omitidas encontradas: ${omitidas.length}. Permitidas en la lista: ${lista.length}.\n`);
if (problemas.length) {
  process.stderr.write(problemas.join('\n') + '\n');
  process.stderr.write('Una prueba solo se omite con su entrada en pruebas/omitidas-permitidas.json y el OK de David.\n');
  process.exit(1);
}
