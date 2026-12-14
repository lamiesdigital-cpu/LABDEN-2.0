// Prueba 3 del plan de P5: la regla única de contraseña (GEN-034; ADR-0008 §1 y §8; ASVS 6.2.1 a 6.2.7, 6.2.9 a 6.2.11).
import { describe, expect, it } from 'vitest';
import {
  evaluarContrasena,
  LARGO_MAXIMO,
  LARGO_MINIMO,
  MENSAJES_REGLA,
} from '../../../apps/auth/src/contrasenas/regla-contrasena.logica.ts';

const contexto = { correo: 'ana.lopez@ejemplo.test' };

describe('prueba 3: regla GEN-034', () => {
  it('GEN-034 mínimo 15 puntos de código y máximo 256 (ASVS 6.2.1, 6.2.9)', () => {
    expect(LARGO_MINIMO).toBe(15);
    expect(LARGO_MAXIMO).toBe(256);
    expect(evaluarContrasena('nubes y montes', contexto)).toEqual({ tipo: 'rechazada', motivo: 'corta' });
    expect(evaluarContrasena('río verde claro', contexto).tipo).toBe('aceptada');
    expect(evaluarContrasena('x'.repeat(256), contexto).tipo).toBe('aceptada');
    expect(evaluarContrasena('x'.repeat(257), contexto)).toEqual({ tipo: 'rechazada', motivo: 'larga' });
  });

  it('GEN-034 cuenta puntos de código en NFC, no unidades de UTF-16 ni bytes (ASVS 6.2.8)', () => {
    // 14 emojis son 28 unidades de UTF-16 pero 14 puntos de código: corta.
    expect(evaluarContrasena('🦷'.repeat(14), contexto)).toEqual({ tipo: 'rechazada', motivo: 'corta' });
    expect(evaluarContrasena('🦷'.repeat(15), contexto).tipo).toBe('aceptada');
    // En NFD «é» son dos puntos de código; en NFC, uno. 14 «é» en NFD siguen siendo cortos.
    expect(evaluarContrasena('é'.repeat(14), contexto)).toEqual({ tipo: 'rechazada', motivo: 'corta' });
    const aceptada = evaluarContrasena('é'.repeat(15), contexto);
    expect(aceptada).toEqual({ tipo: 'aceptada', texto: 'é'.repeat(15) });
  });

  it('GEN-034 frases de 64 o más se aceptan; sin reglas de composición (ASVS 6.2.5, 6.2.6)', () => {
    expect(
      evaluarContrasena('el perro de san roque no tiene rabo porque ramón ramírez se lo ha cortado', contexto).tipo,
    ).toBe('aceptada');
    expect(evaluarContrasena('todoenminusculassinnumeros', contexto).tipo).toBe('aceptada');
    expect(evaluarContrasena('            espacios  dentro    ', contexto).tipo).toBe('aceptada');
  });

  it('GEN-034 rechaza las comunes de la lista local, sin importar mayúsculas (ASVS 6.2.4)', () => {
    for (const comun of ['123456789012345', 'qwertyuiopasdfghjkl', 'Contraseña123456', 'PASSWORD1234567890']) {
      expect(evaluarContrasena(comun, contexto), comun).toEqual({ tipo: 'rechazada', motivo: 'comun' });
    }
  });

  it('ADR-0008 §8 rechaza las palabras del contexto: labden, laboratorio, dental, el correo y su parte local (ASVS 6.2.11)', () => {
    for (const mala of [
      'mi clave de LabDen para siempre',
      'el laboratorio de la esquina 42',
      'clinica DENTAL de la colonia roma',
      'ana.lopez@ejemplo.test y algo más',
      'soy ANA.LOPEZ y esta es mi clave',
    ]) {
      expect(evaluarContrasena(mala, contexto), mala).toEqual({ tipo: 'rechazada', motivo: 'contexto' });
    }
    expect(evaluarContrasena('el laboratorio de la esquina 42', {}).tipo).toBe('rechazada');
  });

  it('ADR-0008 §8 una parte local de menos de 4 puntos de código no se busca (propuesta del agente)', () => {
    expect(evaluarContrasena('una casa azul con ventanas', { correo: 'ana@ejemplo.test' }).tipo).toBe('aceptada');
  });

  it('ADR-0008 §8 el nombre del laboratorio cuenta como contexto cuando se conoce', () => {
    const conLab = { correo: 'beto@ejemplo.test', nombreLaboratorio: 'Sonrisas del Norte' };
    expect(evaluarContrasena('vivan las sonrisas del norte siempre', conLab)).toEqual({
      tipo: 'rechazada',
      motivo: 'contexto',
    });
    expect(evaluarContrasena('vivan las sonrisas del sur siempre', conLab).tipo).toBe('aceptada');
  });

  it('GEN-034 cada motivo tiene su mensaje constante en español, sin repetir la contraseña', () => {
    for (const motivo of ['corta', 'larga', 'comun', 'contexto'] as const) {
      expect(MENSAJES_REGLA[motivo]).toMatch(/\S/);
    }
  });
});
