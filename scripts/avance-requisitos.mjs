#!/usr/bin/env node
// Medida 3 de docs/AVANCE.md: requisitos de cada SPEC de módulo aprobada que ya tienen una prueba que los cita, con el
// mismo criterio que scripts/kit/manifiesto-aceptacion.mjs: las carpetas de pruebas y el patrón de ID de
// kit.config.json («spec»), y las mismas extensiones de archivo de prueba. Que la prueba pase lo dice el CI del commit.
// No se usa la lista «sinPrueba» del manifiesto porque deja fuera los ID que alguna línea marca «pendiente», y eso
// los haría pasar por probados.
// Requisitos de un módulo = los ID de su prefijo que abren una fila de tabla en su propia SPEC (la primera celda), sin
// los marcados «pendiente» o «fuera de alcance» (mismo criterio que el manifiesto). Una SPEC cuenta solo si su fila de
// la tabla de módulos de la SPEC general (§5) dice «aprobada…» en la columna «Estado»; si no, sus requisitos no entran
// en el total aprobado. Esa tabla la mantiene la sesión principal (AGENTS.md §1, carriles de documentos).
// Uso, desde la raíz: node scripts/avance-requisitos.mjs   (imprime una tabla en Markdown)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MODULOS = [
  ['GEN', 'docs/specs/SPEC-GENERAL.md'],
  ['LAB', 'docs/specs/SPEC-LABORATORIO.md'],
  ['ACC', 'docs/specs/SPEC-ACCESO.md'],
  ['AUD', 'docs/specs/SPEC-AUDITORIA.md'],
  ['NOT', 'docs/specs/SPEC-NOTIFICACIONES.md'],
  ['ARC', 'docs/specs/SPEC-ARCHIVOS.md'],
  ['CLI', 'docs/specs/SPEC-CLIENTES.md'],
  ['CAT', 'docs/specs/SPEC-CATALOGO.md'],
  ['ORD', 'docs/specs/SPEC-ORDENES.md'],
];

// Estado de cada módulo según la tabla §5 de la SPEC general: fila «| nombre | PREFIJO | SPEC | … | Estado |».
const estados = new Map();
for (const linea of readFileSync('docs/specs/SPEC-GENERAL.md', 'utf8').split('\n')) {
  const celdas = linea.split('|').map((c) => c.trim());
  if (celdas.length >= 8 && /^[A-Z]{2,5}$/.test(celdas[2] ?? '')) estados.set(celdas[2], celdas[6] ?? '');
}

const config = JSON.parse(readFileSync('kit.config.json', 'utf8')).spec ?? {};
const patron = new RegExp(config.patronId ?? '\\b[A-Z]{2,5}-\\d{3}\\b', 'g');
const extensionesPrueba = /\.(test|spec|prueba|e2e)\.(m?[jt]sx?)$|\.sql$/;
const ignorar = new Set(['node_modules', 'dist', 'build', 'coverage', 'test-results', 'plantillas']);
function archivos(dir) {
  const salida = [];
  for (const nombre of readdirSync(dir)) {
    if (ignorar.has(nombre)) continue;
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) salida.push(...archivos(ruta));
    else if (extensionesPrueba.test(nombre)) salida.push(ruta);
  }
  return salida;
}
const citados = new Set();
for (const carpeta of (config.carpetasDePruebas ?? ['pruebas', 'tests']).filter((c) => existsSync(c))) {
  for (const archivo of archivos(carpeta))
    for (const [id] of readFileSync(archivo, 'utf8').matchAll(patron)) citados.add(id);
}

const filas = [];
let totalAprobados = 0;
let totalProbados = 0;
for (const [prefijo, archivo] of MODULOS) {
  if (!existsSync(archivo)) continue;
  const texto = readFileSync(archivo, 'utf8');
  const aprobada = /^aprobada/i.test(estados.get(prefijo) ?? '');
  const ids = new Set();
  for (const linea of texto.split('\n')) {
    const m = linea.match(new RegExp(`^\\|\\s*\\**(${prefijo}-\\d{3})\\**\\s*\\|`));
    if (m?.[1] && !/pendiente|fuera de alcance/i.test(linea)) ids.add(m[1]);
  }
  const probados = [...ids].filter((id) => citados.has(id)).length;
  const porcentaje = aprobada && ids.size ? ((100 * probados) / ids.size).toFixed(1) : '—';
  if (aprobada) {
    totalAprobados += ids.size;
    totalProbados += probados;
  }
  filas.push(`| ${prefijo} | ${aprobada ? 'aprobada' : 'no aprobada'} | ${probados} / ${ids.size} | ${porcentaje} % |`);
}
const total = totalAprobados ? ((100 * totalProbados) / totalAprobados).toFixed(1) : '0.0';
process.stdout.write(
  [
    '| Módulo | SPEC | Citados por una prueba / requisitos | % |',
    '|---|---|---|---|',
    ...filas,
    `| **Total (solo SPEC aprobadas)** | | **${totalProbados} / ${totalAprobados}** | **${total} %** |`,
    '',
  ].join('\n'),
);
