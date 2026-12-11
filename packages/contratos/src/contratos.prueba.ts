// Forma común de las respuestas de error (estilo regla 11).
import { describe, expect, it } from 'vitest';
import { esquemaRespuestaError, esquemaSalud } from './index.ts';

describe('contratos', () => {
  it('acepta la forma { error: { codigo, mensaje } } y rechaza otra', () => {
    expect(esquemaRespuestaError.safeParse({ error: { codigo: 'PROHIBIDO', mensaje: 'Prohibido.' } }).success).toBe(
      true,
    );
    expect(esquemaRespuestaError.safeParse({ error: 'Prohibido' }).success).toBe(false);
  });

  it('describe la respuesta de salud', () => {
    expect(esquemaSalud.parse({ estado: 'ok' })).toEqual({ estado: 'ok' });
  });
});
