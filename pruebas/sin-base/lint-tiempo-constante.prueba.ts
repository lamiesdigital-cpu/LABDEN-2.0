// La regla de lint de tiempo constante (ronda 3 de revisión de P5a; David, 2026-12-14): hashes, tokens y firmas se
// comparan con `timingSafeEqual`. Se prueba con la configuración real (`reglasDeCapaDeDatos`), en cada bloque que
// define `no-restricted-syntax`, porque un bloque posterior reemplaza la regla de los anteriores.
import { ESLint, type Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

const ruta = new URL('../../eslint.config.js', import.meta.url).href;
const { reglasDeCapaDeDatos } = (await import(ruta)) as { reglasDeCapaDeDatos: Linter.Config[] };

const eslint = new ESLint({
  cwd: process.cwd(),
  overrideConfigFile: true,
  overrideConfig: [{ files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } }, ...reglasDeCapaDeDatos],
});

async function marcadas(codigo: string, archivo: string): Promise<number> {
  const [r] = await eslint.lintText(codigo, { filePath: archivo });
  return (r?.messages ?? []).filter((m) => m.message.includes('timingSafeEqual')).length;
}

const ARCHIVOS = [
  'apps/auth/src/sesion/x.servicio.ts',
  'apps/auth/src/datos/x.ts',
  'apps/auth/src/datos/transaccion.ts',
  'apps/api/src/sesion/x.ts',
  'apps/api/src/datos/x.ts',
  'apps/api/src/datos/con-sesion.ts',
  'packages/servidor/src/x.ts',
];

describe('regla de lint: comparar secretos en tiempo constante (ronda 3 de P5a)', () => {
  it('rechaza equals, Buffer.compare y === o !== sobre hashes, tokens y firmas, en todos los bloques', async () => {
    const casos = [
      'export const f = (a: { hash: Buffer }, b: { hash: Buffer }) => a.hash === b.hash;\n',
      'export const f = (x: string, fila: { token: string }) => x !== fila.token;\n',
      'declare const g: (x: string) => string;\nexport const f = (x: string, hash: string) => g(x) === hash;\n',
      'export const f = (hashA: string, b: string) => hashA === b;\n',
      'export const f = (buf: Buffer, o: Buffer) => buf.equals(o);\n',
      'export const f = (a: Buffer, b: Buffer) => Buffer.compare(a, b) === 0;\n',
    ];
    for (const archivo of ARCHIVOS) {
      for (const codigo of casos) expect(await marcadas(codigo, archivo), `${archivo}: ${codigo}`).toBeGreaterThan(0);
    }
  });

  it('deja pasar comparaciones con literales, con undefined y de nombres que no son secretos', async () => {
    const casos = [
      'export const f = (hash: string | null) => hash === null;\n',
      "export const f = (token: string) => token === 'x';\n",
      'export const f = (token?: string) => token === undefined;\n',
      'export const f = (a: { tipo: string }, b: { tipo: string }) => a.tipo === b.tipo;\n',
      'export const f = (x: { largo: number }) => x.largo !== 32;\n',
    ];
    for (const archivo of ARCHIVOS) {
      for (const codigo of casos) expect(await marcadas(codigo, archivo), `${archivo}: ${codigo}`).toBe(0);
    }
  });
});
