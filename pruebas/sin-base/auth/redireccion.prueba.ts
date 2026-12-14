// Prueba 24 del plan de P5 (GEN-044): después de entrar solo se regresa a rutas propias; lo que no es válido cae a una
// ruta fija.
import { describe, expect, it } from 'vitest';
import { destinoTrasEntrar, DESTINO_POR_OMISION } from '../../../apps/auth/src/sesion/redireccion.logica.ts';

describe('prueba 24: redirección tras entrar (GEN-044)', () => {
  it('GEN-044 acepta rutas propias con consulta y fragmento', () => {
    expect(destinoTrasEntrar('/ordenes')).toBe('/ordenes');
    expect(destinoTrasEntrar('/ordenes/12?vista=lista#nota')).toBe('/ordenes/12?vista=lista#nota');
  });

  it('GEN-044 rechaza otros sitios, esquemas, barras invertidas, saltos y lo que no es texto', () => {
    for (const malo of [
      '//malicioso.example',
      '///malicioso.example',
      '/\\malicioso.example',
      '\\\\malicioso.example',
      '\\/malicioso.example',
      'https://malicioso.example/',
      'http:/malicioso.example',
      'javascript:alert(1)',
      'data:text/html,hola',
      'ordenes',
      '/%2f%2fmalicioso.example',
      '/%5cmalicioso.example',
      '/ordenes/../../x',
      '/ordenes/%2e%2e/x',
      '/a\r\nLocation: https://malicioso.example',
      '/a\tb',
      ' /ordenes',
      '',
      '/' + 'a'.repeat(2048),
    ]) {
      expect(destinoTrasEntrar(malo), JSON.stringify(malo)).toBe(DESTINO_POR_OMISION);
    }
    for (const noTexto of [undefined, null, 3, ['/ordenes'], { a: 1 }]) {
      expect(destinoTrasEntrar(noTexto)).toBe(DESTINO_POR_OMISION);
    }
  });

  it('GEN-044 la ruta fija es la raíz de la aplicación', () => {
    expect(DESTINO_POR_OMISION).toBe('/');
  });
});
