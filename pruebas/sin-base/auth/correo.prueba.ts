// Prueba 22 del plan de P5, parte sin base (ADR-0008 §1): el correo en mayúsculas es la misma cuenta y
// `normalizarCorreo` (packages/contratos) es la única función que lo normaliza. La parte con base (entrar con el correo
// en mayúsculas) está en pruebas/con-base/auth/.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalizarCorreo } from '@labden/contratos';
import { claveDeCuenta } from '../../../apps/auth/src/freno/freno.logica.ts';

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (n === 'node_modules' || n === 'dist' || n === '.next') return [];
    return statSync(p).isDirectory() ? archivos(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

describe('prueba 22: un solo normalizador del correo (ADR-0008 §1)', () => {
  it('ADR-0008 §1 el correo en mayúsculas, con espacios o en NFD es el mismo identificador', () => {
    expect(normalizarCorreo('  Ana.Lopez@Ejemplo.TEST ')).toBe('ana.lopez@ejemplo.test');
    expect(normalizarCorreo('JOSÉ@ejemplo.test')).toBe(normalizarCorreo('josé@ejemplo.test'));
  });

  it('ADR-0008 §3 la clave del freno por cuenta sale de normalizarCorreo', () => {
    const secreto = Buffer.alloc(32, 1);
    expect(claveDeCuenta('ANA@ejemplo.test', secreto)).toEqual(claveDeCuenta(' ana@EJEMPLO.test', secreto));
    expect(claveDeCuenta('ana@ejemplo.test', secreto)).not.toEqual(claveDeCuenta('ana2@ejemplo.test', secreto));
  });

  it('ADR-0008 §1 ningún archivo de apps/ ni packages/ define otro normalizador del correo', () => {
    const encontrados = [...archivos('apps'), ...archivos('packages')].filter((p) => {
      if (p.endsWith('.prueba.ts')) return false;
      if (p === join('packages', 'contratos', 'src', 'correo.ts')) return false;
      const t = readFileSync(p, 'utf8');
      return /function\s+normalizarCorreo|normalizarCorreo\s*=|correo[\w.]*\.(trim|toLowerCase)\(/i.test(t);
    });
    expect(encontrados).toEqual([]);
  });
});
