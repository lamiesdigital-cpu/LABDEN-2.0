import { randomBytes } from 'node:crypto';
// GEN-150: la aplicación no arranca si falta un secreto o es débil, y el error nunca muestra el valor.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { cargarConfiguracion, ErrorDeConfiguracion, origen, secretoFuerte } from './index.ts';

const esquema = z.object({
  LABDEN_SECRETO: secretoFuerte(),
  LABDEN_ORIGEN: origen(),
  LABDEN_PUERTO: z.coerce.number().int(),
});
const FUERTE = randomBytes(32).toString('base64url');

describe('cargarConfiguracion', () => {
  it('falla si falta un secreto', () => {
    expect(() => cargarConfiguracion(esquema, { LABDEN_ORIGEN: 'http://localhost:3000' })).toThrow(
      ErrorDeConfiguracion,
    );
  });

  it('falla si el secreto es débil, sin mostrar su valor', () => {
    const debil = 'contrasena-corta';
    let mensaje = '';
    try {
      cargarConfiguracion(esquema, { LABDEN_SECRETO: debil, LABDEN_ORIGEN: 'http://localhost:3000' });
    } catch (e) {
      expect(e).toBeInstanceOf(ErrorDeConfiguracion);
      mensaje = (e as Error).message;
    }
    expect(mensaje).toContain('LABDEN_SECRETO');
    expect(mensaje).not.toContain(debil);
  });

  it('falla si el secreto repite un solo carácter aunque sea largo', () => {
    expect(() =>
      cargarConfiguracion(esquema, { LABDEN_SECRETO: 'a'.repeat(40), LABDEN_ORIGEN: 'http://localhost:3000' }),
    ).toThrow(ErrorDeConfiguracion);
  });

  it.each(['https://app.ejemplo.mx/', 'https://app.ejemplo.mx/ruta'])('rechaza un origen con barra o ruta: %s', (v) => {
    expect(() =>
      cargarConfiguracion(esquema, { LABDEN_SECRETO: FUERTE, LABDEN_ORIGEN: v, LABDEN_PUERTO: '1' }),
    ).toThrow(/LABDEN_ORIGEN: debe ser solo el origen/);
  });

  it('distingue un valor inválido de uno que falta', () => {
    expect(() =>
      cargarConfiguracion(esquema, {
        LABDEN_SECRETO: FUERTE,
        LABDEN_ORIGEN: 'http://localhost:3000',
        LABDEN_PUERTO: 'abc',
      }),
    ).toThrow(/LABDEN_PUERTO: (?!falta)/);
  });

  it('devuelve la configuración tipada si todo está bien', () => {
    const c = cargarConfiguracion(esquema, {
      LABDEN_SECRETO: FUERTE,
      LABDEN_ORIGEN: 'http://localhost:3000',
      LABDEN_PUERTO: '1',
    });
    expect(c.LABDEN_ORIGEN).toBe('http://localhost:3000');
  });

  it.each([
    ['una secuencia del alfabeto', 'abcdefghijklmnopqrstuvwxyz012345'],
    ['una secuencia descendente', 'zyxwvutsrqponmlkjihgfedcba987654'],
    ['un teclado en fila', 'qwertyuiopasdfghjklzxcvbnm-qwert'],
  ])('rechaza %s', (_caso, valor) => {
    expect(() =>
      cargarConfiguracion(esquema, { LABDEN_SECRETO: valor, LABDEN_ORIGEN: 'https://app.example', LABDEN_PUERTO: '1' }),
    ).toThrow(/LABDEN_SECRETO: debe/);
  });
});
