// Registro con etiqueta de módulo y borrado de datos personales (GEN-130; estilo regla 9).
import { describe, expect, it } from 'vitest';
import { borrarDatosPersonales, crearRegistro } from './index.ts';

describe('registro', () => {
  it('no deja pasar un correo', () => {
    const lineas: string[] = [];
    const registro = crearRegistro('PRUEBA', { info: (t) => lineas.push(t), warn: () => 0, error: () => 0 });
    registro.info('alta de ana.lopez+lab@ejemplo.com.mx', { contacto: 'Ana <ana@ejemplo.com>' });
    const todo = lineas.join('\n');
    expect(todo).toContain('[PRUEBA]');
    expect(todo).not.toMatch(/ana(\.lopez\+lab)?@ejemplo/);
  });

  it('borra tokens portadores y números largos', () => {
    const limpio = borrarDatosPersonales('Authorization: Bearer abc.def-123_XYZ tel 55 1234 5678');
    expect(limpio).not.toContain('abc.def-123_XYZ');
    expect(limpio).not.toContain('1234 5678');
  });
});
