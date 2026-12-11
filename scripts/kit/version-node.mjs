#!/usr/bin/env node
// Comprueba que el Node que corre es el que pide el proyecto (D5: Node 24 en todas partes; David, 2026-12-10). Lo llama
// el gancho .githooks/pre-push antes de verificar, porque `engine-strict` de npm solo actúa al instalar. La regla está
// en comparar-version-node.mjs; este archivo siempre se ejecuta (no tiene guarda de «módulo principal», para que nunca
// salga con 0 sin comprobar).
// - Con .nvmrc: el Node debe cumplirlo; si kit.config.json declara «node», las dos fuentes deben ser compatibles (una
//   prefijo de la otra) y manda la más específica.
// - Sin .nvmrc: manda «node» de kit.config.json. Sin ninguno de los dos, avisa y deja pasar (proyectos del kit sin
//   versión fijada).
// Uso, desde la raíz: node scripts/kit/version-node.mjs   (sale con 1 si no cumple)
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compararVersion } from './comparar-version-node.mjs';

const raiz = process.cwd();
const archivoNvmrc = join(raiz, '.nvmrc');
const archivoKit = join(raiz, 'kit.config.json');
const nvmrc = existsSync(archivoNvmrc) ? readFileSync(archivoNvmrc, 'utf8') : undefined;
let nodeKit;
if (existsSync(archivoKit)) {
  try {
    const valor = JSON.parse(readFileSync(archivoKit, 'utf8')).node;
    if (valor !== undefined) nodeKit = String(valor);
  } catch {
    console.error('[version-node] kit.config.json no es JSON válido: no se puede comprobar la versión de Node.');
    process.exit(1);
  }
}

function salir(r) {
  (r.tipo === 'coincide' ? console.info : console.error)(`[version-node] ${r.mensaje}`);
  process.exit(r.tipo === 'coincide' ? 0 : 1);
}

if (nvmrc === undefined && nodeKit === undefined) {
  console.warn('[version-node] No hay .nvmrc ni «node» en kit.config.json: no se comprobó la versión de Node.');
  process.exit(0);
}
if (nvmrc !== undefined && nodeKit !== undefined) {
  const pedida = nvmrc.trim().replace(/^v/, '');
  const cruce = compararVersion(nodeKit, pedida);
  const alReves = compararVersion(pedida, nodeKit);
  if (cruce.tipo !== 'coincide' && alReves.tipo !== 'coincide') {
    console.error(
      `[version-node] .nvmrc (${pedida}) y kit.config.json («node»: ${nodeKit}) piden versiones distintas: corrige una.`,
    );
    process.exit(1);
  }
}
const fuentes = [];
if (nvmrc !== undefined) fuentes.push({ valor: nvmrc.trim().replace(/^v/, ''), nombre: '.nvmrc' });
if (nodeKit !== undefined) fuentes.push({ valor: nodeKit.trim().replace(/^v/, ''), nombre: 'kit.config.json' });
const masEspecifica = fuentes.reduce((a, b) => (b.valor.split('.').length > a.valor.split('.').length ? b : a));
salir(compararVersion(masEspecifica.valor, process.version, masEspecifica.nombre));
