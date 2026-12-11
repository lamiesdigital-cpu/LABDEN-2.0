import { randomBytes } from 'node:crypto';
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

  it('borra correos con acentos', () => {
    expect(borrarDatosPersonales('de josé.muñoz@ejemplo.mx')).not.toMatch(/jos|muñoz/);
  });

  it('borra tokens sueltos largos (por ejemplo un JWT o el token antifalsificación)', () => {
    const parte = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const jwt = `${parte({ alg: 'HS256' })}.${parte({ sub: 'persona-de-prueba' })}.${randomBytes(32).toString('base64url')}`;
    expect(borrarDatosPersonales(`token ${jwt}`)).toBe('token [token]');
  });

  it('borra por nombre de campo los datos sensibles', () => {
    const lineas: string[] = [];
    const registro = crearRegistro('PRUEBA', { info: (t) => lineas.push(t), warn: () => 0, error: () => 0 });
    registro.info('petición', {
      cookie: 'sid=abc',
      authorization: 'x',
      nombre: 'Ana',
      contrasena: 'y',
      ruta: '/salud',
    });
    const todo = lineas.join('');
    for (const fuga of ['sid=abc', '"Ana"', '"y"']) expect(todo).not.toContain(fuga);
    expect(todo).toContain('/salud');
  });

  it('escapa los saltos de línea para que nadie falsifique una línea del registro', () => {
    const lineas: string[] = [];
    const registro = crearRegistro('PRUEBA', { info: (t) => lineas.push(t), warn: () => 0, error: () => 0 });
    registro.info('uno\n[OTRO] línea falsa');
    expect(lineas[0]).not.toContain('\n');
  });

  it('recorta textos enormes y responde rápido', () => {
    const inicio = performance.now();
    const limpio = borrarDatosPersonales('a'.repeat(200_000));
    expect(performance.now() - inicio).toBeLessThan(200);
    expect(limpio.length).toBeLessThan(3000);
  });

  it('no deja ver un correo cortado a la mitad por el recorte', () => {
    const limpio = borrarDatosPersonales(`${'x '.repeat(1020)}maria.lopez@ejemplo.mx y más`);
    expect(limpio).not.toContain('maria');
    expect(limpio).toContain('[recortado]');
  });

  it('borra un campo sensible aunque su nombre esté dentro de la clave', () => {
    const lineas: string[] = [];
    const registro = crearRegistro('PRUEBA', { info: (t) => lineas.push(t), warn: () => 0, error: () => 0 });
    registro.info('x', {
      pacienteNombre: 'Ana Pérez',
      accessToken: 'abc',
      usuarioEmail: 'e',
      rfcCliente: 'XAXX',
      idSesion: 's1',
      ruta: '/a',
    });
    const todo = lineas.join('');
    for (const fuga of ['Ana Pérez', '"abc"', '"e"', 'XAXX', '"s1"']) expect(todo).not.toContain(fuga);
    expect(todo).toContain('/a');
  });
});
