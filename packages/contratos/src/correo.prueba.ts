// ADR-0008 sección 1, «Correo como identificador»: una sola función, recorta, NFC y minúsculas.
import { describe, expect, it } from 'vitest';
import { normalizarCorreo } from './correo.ts';

describe('normalizarCorreo', () => {
  it('ACC-001 recorta, pasa a minúsculas y deja el correo en NFC', () => {
    expect(normalizarCorreo('  Ana@Ejemplo.TEST ')).toBe('ana@ejemplo.test');
    // «é» descompuesta (e + acento) pasa a la forma compuesta.
    expect(normalizarCorreo('josé@ejemplo.test')).toBe('josé@ejemplo.test');
  });

  it('es idempotente', () => {
    for (const c of ['A@B.C', 'İ@ejemplo.test', 'STRASSE@ß.test', ' Ñandú@Ejemplo.TEST']) {
      expect(normalizarCorreo(normalizarCorreo(c))).toBe(normalizarCorreo(c));
    }
  });
});
