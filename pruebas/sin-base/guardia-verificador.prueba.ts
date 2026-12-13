// La guardia del verificador (.claude/hooks/guardia-verificador.mjs) obliga a correr las suites con base dentro del
// arnés aislado de kit.config.json (AGENTS.md §6). Las suites con base de este proyecto viven en pruebas/con-base y se
// eligen con `--project con-base`; la guardia tiene que reconocer las dos formas. `npm run pruebas:base` ya envuelve
// la corrida en el arnés y es la forma de correrlas todas de una vez (David, 2026-12-12: agruparlas).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const raiz = fileURLToPath(new URL('../../', import.meta.url));
const ARNES = 'node scripts/arnes-aislado.mjs --';

function guardia(comando: string) {
  const r = spawnSync('node', ['.claude/hooks/guardia-verificador.mjs'], {
    cwd: raiz,
    encoding: 'utf8',
    input: JSON.stringify({ tool_input: { command: comando } }),
  });
  return { codigo: r.status, motivo: r.stderr };
}

describe('guardia del verificador: las suites con base solo en el arnés', () => {
  it.each([
    'npx vitest run --project con-base',
    'npx vitest run --project=con-base pruebas/con-base/api/capa-de-datos.prueba.ts',
    'npx vitest run pruebas/con-base/bitacora.prueba.ts',
    'npx vitest run pruebas/con-base',
    'npx vitest run con-base',
    'npx vitest run --project  con-base',
    'npm run pruebas -- --project con-base',
    'npm run pruebas -- pruebas/con-base/bitacora.prueba.ts',
  ])('bloquea «%s» fuera del arnés', (comando) => {
    const r = guardia(comando);
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/arnés aislado/);
  });

  it.each([
    `${ARNES} npx vitest run --project con-base pruebas/con-base/bitacora.prueba.ts`,
    'npm run pruebas:base',
    'npx vitest run --project sin-base apps/api',
    'ls pruebas/con-base',
    'wc -l pruebas/con-base/api/capa-de-datos.prueba.ts',
  ])('deja pasar «%s»', (comando) => {
    expect(guardia(comando).codigo).toBe(0);
  });
});
