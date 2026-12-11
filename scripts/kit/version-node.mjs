#!/usr/bin/env node
// Comprueba que el Node que corre es el que pide .nvmrc (D5: Node 24 en todas partes; David, 2026-12-10). Lo llama el
// gancho .githooks/pre-push antes de verificar, porque `engine-strict` de npm solo actúa al instalar, no al correr
// `npm run`. Regla: .nvmrc con «24» acepta cualquier 24.x.y; con «24.21» o «24.21.0» exige ese prefijo exacto. Un
// .nvmrc que no es un número (como «lts/*») o vacío se rechaza, porque no se puede comprobar. Sin .nvmrc, avisa y deja
// pasar (el kit sirve también a proyectos que no lo tienen).
// Uso: node scripts/kit/version-node.mjs   (sale con 1 si no coincide)
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function compararVersion(requerida, actual) {
  const pedida = requerida.trim().replace(/^v/, '');
  const corriendo = actual.trim().replace(/^v/, '');
  if (!/^\d+(\.\d+){0,2}$/.test(pedida)) {
    return { tipo: 'invalida', mensaje: `.nvmrc dice «${requerida.trim()}», que no es una versión numérica de Node.` };
  }
  const coincide = corriendo === pedida || corriendo.startsWith(`${pedida}.`);
  return coincide
    ? { tipo: 'coincide', mensaje: `Node ${corriendo} cumple .nvmrc (${pedida}).` }
    : {
        tipo: 'distinta',
        mensaje: `Node ${corriendo} no es el que pide .nvmrc (${pedida}). Cambia de versión (nvm use) y vuelve a intentar.`,
      };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const archivo = join(process.cwd(), '.nvmrc');
  if (!existsSync(archivo)) {
    console.warn('[version-node] No hay .nvmrc: no se comprobó la versión de Node.');
    process.exit(0);
  }
  const r = compararVersion(readFileSync(archivo, 'utf8'), process.version);
  (r.tipo === 'coincide' ? console.info : console.error)(`[version-node] ${r.mensaje}`);
  process.exit(r.tipo === 'coincide' ? 0 : 1);
}
