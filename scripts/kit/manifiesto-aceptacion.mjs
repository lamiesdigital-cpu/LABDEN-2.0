#!/usr/bin/env node
// Manifiesto de aceptación (matriz C04): cruza los ID de requisito de la SPEC con las pruebas que los citan. Un requisito
// solo cuenta como cubierto si al menos una prueba menciona su ID (en el nombre o en un comentario).
//
// Uso, desde la raíz:
//   node scripts/kit/manifiesto-aceptacion.mjs              informe; nunca falla
//   node scripts/kit/manifiesto-aceptacion.mjs --estricto   falla si un ID no tiene prueba o una prueba cita un ID que no existe
//   node scripts/kit/manifiesto-aceptacion.mjs --json       salida en JSON
//
// Los ID se toman de las filas de tablas de la SPEC (líneas que empiezan con «|») y de los encabezados, con el patrón de
// kit.config.json (spec.patronId). Un requisito marcado «pendiente» o «fuera de alcance» en su fila no se exige.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { leerConfig, raizDelRepositorio } from './config.mjs';

const args = process.argv.slice(2);
const estricto = args.includes('--estricto');
const comoJson = args.includes('--json');
const raiz = raizDelRepositorio();
const config = leerConfig(raiz) ?? {};
const spec = config.spec ?? {};
const patron = new RegExp(spec.patronId ?? '\\b[A-Z]{2,5}-\\d{3}\\b', 'g');
const carpetaSpec = join(raiz, spec.carpeta ?? 'docs/specs');
const carpetasPruebas = (spec.carpetasDePruebas ?? ['pruebas', 'tests']).map((c) => join(raiz, c)).filter(existsSync);
const extensionesPrueba = /\.(test|spec|prueba|e2e)\.(m?[jt]sx?)$|\.sql$/;
const ignorar = new Set(['node_modules', 'dist', 'build', 'coverage', 'test-results', 'plantillas']);

function archivos(dir, filtro) {
  const salida = [];
  for (const nombre of readdirSync(dir)) {
    if (ignorar.has(nombre)) continue;
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) salida.push(...archivos(ruta, filtro));
    else if (filtro(nombre)) salida.push(ruta);
  }
  return salida;
}

const requisitos = new Map(); // id → { archivo, exigido }
if (existsSync(carpetaSpec)) {
  for (const archivo of archivos(carpetaSpec, (n) => n.endsWith('.md') && !n.includes('plantilla'))) {
    for (const linea of readFileSync(archivo, 'utf8').split('\n')) {
      if (!/^\s*(\||#)/.test(linea)) continue;
      const exigido = !/pendiente|fuera de alcance/i.test(linea);
      for (const [id] of linea.matchAll(patron)) {
        const previo = requisitos.get(id);
        if (!previo) requisitos.set(id, { archivo: relative(raiz, archivo), exigido });
        else previo.exigido = previo.exigido && exigido;
      }
    }
  }
}

const citas = new Map(); // id → [archivos de prueba]
for (const carpeta of carpetasPruebas) {
  for (const archivo of archivos(carpeta, (n) => extensionesPrueba.test(n))) {
    const texto = readFileSync(archivo, 'utf8');
    for (const id of new Set([...texto.matchAll(patron)].map((m) => m[0]))) {
      if (!citas.has(id)) citas.set(id, []);
      citas.get(id).push(relative(raiz, archivo));
    }
  }
}

const sinPrueba = [...requisitos].filter(([id, r]) => r.exigido && !citas.has(id)).map(([id, r]) => ({ id, spec: r.archivo }));
const cubiertos = [...requisitos.keys()].filter((id) => citas.has(id));
const idsDesconocidos = [...citas.keys()].filter((id) => !requisitos.has(id)).map((id) => ({ id, pruebas: citas.get(id) }));
const resultado = {
  requisitos: requisitos.size,
  cubiertos: cubiertos.length,
  sinPrueba,
  idsDesconocidos,
};

if (comoJson) {
  process.stdout.write(JSON.stringify(resultado, null, 2) + '\n');
} else {
  process.stdout.write(`Requisitos en la SPEC: ${requisitos.size}. Con prueba que los cita: ${cubiertos.length}.\n`);
  if (sinPrueba.length) process.stdout.write(`Sin prueba (${sinPrueba.length}):\n${sinPrueba.map((s) => `  ${s.id} (${s.spec})`).join('\n')}\n`);
  if (idsDesconocidos.length) process.stdout.write(`Pruebas que citan un ID que no está en la SPEC:\n${idsDesconocidos.map((d) => `  ${d.id} en ${d.pruebas.join(', ')}`).join('\n')}\n`);
}
if (estricto && (sinPrueba.length || idsDesconocidos.length)) process.exit(1);
