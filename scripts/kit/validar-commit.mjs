#!/usr/bin/env node
// Valida el encabezado de un commit o el título de un PR contra docs/reglas/tipos-commit.json (AGENTS.md §8).
// Formato: tipo(ámbito): descripción   — ámbito opcional; "!" antes de ":" marca un cambio que rompe compatibilidad.
// Sin dependencias: solo Node.
//
// Uso:
//   node scripts/kit/validar-commit.mjs --archivo .git/COMMIT_EDITMSG   (gancho .githooks/commit-msg)
//   node scripts/kit/validar-commit.mjs --texto "corrige(ordenes): …"   (CI: título del PR)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { raizDelRepositorio } from './config.mjs';

export function leerTabla(raiz = raizDelRepositorio()) {
  return JSON.parse(readFileSync(join(raiz, 'docs/reglas/tipos-commit.json'), 'utf8'));
}

// Primera línea con contenido, sin las líneas de comentario que agrega git.
export function encabezadoDe(mensaje) {
  for (const linea of mensaje.split(/\r?\n/)) {
    if (linea.startsWith('#')) continue;
    if (linea.trim() !== '') return linea.trimEnd();
  }
  return '';
}

// Devuelve { ok: true, tipo, ambito, rompe } o { ok: false, error }.
export function validarEncabezado(encabezado, tabla) {
  if (encabezado === '') return { ok: false, error: 'el mensaje está vacío.' };
  if ((tabla.permitidosSinFormato ?? []).some((prefijo) => encabezado.startsWith(prefijo))) {
    return { ok: true, tipo: null, ambito: null, rompe: false };
  }
  const tipos = tabla.tipos.map((t) => t.tipo);
  const coincide = /^([a-záéíóúñ]+)(?:\(([a-z0-9áéíóúñ][a-z0-9áéíóúñ_-]*)\))?(!)?: (\S.*)$/u.exec(encabezado);
  if (!coincide) {
    return { ok: false, error: 'el formato es «tipo(ámbito): descripción» (ámbito opcional, en minúsculas).' };
  }
  const [, tipo, ambito = null, rompe, descripcion] = coincide;
  if (!tipos.includes(tipo)) {
    return { ok: false, error: `«${tipo}» no es un tipo permitido. Tipos: ${tipos.join(', ')}.` };
  }
  if (descripcion.endsWith('.')) return { ok: false, error: 'la descripción no termina en punto.' };
  const maximo = tabla.longitudMaxima ?? 72;
  if ([...encabezado].length > maximo) {
    return { ok: false, error: `el encabezado mide ${[...encabezado].length} caracteres; el máximo es ${maximo}.` };
  }
  return { ok: true, tipo, ambito, rompe: rompe === '!' };
}

function principal(argumentos) {
  const [modo, valor] = argumentos;
  let mensaje;
  if (modo === '--archivo' && valor) mensaje = readFileSync(valor, 'utf8');
  else if (modo === '--texto' && valor !== undefined) mensaje = valor;
  else {
    process.stderr.write('Uso: validar-commit.mjs --archivo <ruta> | --texto "<encabezado>"\n');
    return 2;
  }
  const encabezado = encabezadoDe(mensaje);
  const resultado = validarEncabezado(encabezado, leerTabla());
  if (resultado.ok) return 0;
  process.stderr.write(
    `Encabezado no válido: ${resultado.error}\n  «${encabezado}»\n` +
      '  Ejemplo: corrige(ordenes): evita guardar la orden dos veces\n' +
      '  Tabla de tipos: docs/reglas/tipos-commit.json (AGENTS.md §8)\n',
  );
  return 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit(principal(process.argv.slice(2)));
}
