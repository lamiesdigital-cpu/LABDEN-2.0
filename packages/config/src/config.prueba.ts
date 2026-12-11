// GEN-150: la aplicación no arranca si falta un secreto o es débil, y el error nunca muestra el valor.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { cargarConfiguracion, ErrorDeConfiguracion, secretoFuerte } from './index.ts';

const esquema = z.object({ LABDEN_SECRETO: secretoFuerte(), LABDEN_ORIGEN: z.url() });
const FUERTE = 'secreto-de-prueba-con-mas-de-treinta-y-dos-caracteres';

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

  it('devuelve la configuración tipada si todo está bien', () => {
    const c = cargarConfiguracion(esquema, { LABDEN_SECRETO: FUERTE, LABDEN_ORIGEN: 'http://localhost:3000' });
    expect(c.LABDEN_ORIGEN).toBe('http://localhost:3000');
  });
});
