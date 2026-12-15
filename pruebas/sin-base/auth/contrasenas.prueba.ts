// Pruebas 1 y 2 del plan de P5 (ADR-0008 §1; ADR-0005): el envoltorio de Argon2id y el formato PHC estricto.
import { describe, expect, it } from 'vitest';
import {
  calcularArgon2id,
  escribirPhc,
  hashearContrasena,
  leerPhc,
  PARAMETROS_VIGENTES,
  verificarContrasena,
} from '../../../apps/auth/src/contrasenas/contrasenas.logica.ts';

const sinRelleno = (b: Buffer) => b.toString('base64').replace(/=+$/, '');

describe('prueba 1: Argon2id por el envoltorio propio (ADR-0008 §1)', () => {
  it('ASVS 6.2 el vector de Argon2id de RFC 9106 (sección 5.3) pasa por calcularArgon2id', async () => {
    const etiqueta = await calcularArgon2id({
      mensaje: Buffer.alloc(32, 0x01),
      sal: Buffer.alloc(16, 0x02),
      secreto: Buffer.alloc(8, 0x03),
      datosAsociados: Buffer.alloc(12, 0x04),
      memoria: 32,
      pasadas: 3,
      paralelismo: 4,
      largo: 32,
    });
    expect(etiqueta.toString('hex')).toBe('0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659');
  });

  it('ADR-0005 el hash nuevo usa los parámetros vigentes, sal de 16 bytes y etiqueta de 32, en PHC', async () => {
    const phc = await hashearContrasena('una frase de prueba bastante larga');
    const leido = leerPhc(phc);
    expect(leido).not.toBeNull();
    expect(leido?.memoria).toBe(PARAMETROS_VIGENTES.memoria);
    expect(leido?.pasadas).toBe(PARAMETROS_VIGENTES.pasadas);
    expect(leido?.paralelismo).toBe(PARAMETROS_VIGENTES.paralelismo);
    expect(leido?.sal.length).toBe(16);
    expect(leido?.hash.length).toBe(32);
    expect(phc).toMatch(/^\$argon2id\$v=19\$m=47104,t=1,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
  });

  it('ADR-0005 escribir y leer el PHC son inversos', () => {
    const sal = Buffer.alloc(16, 7);
    const hash = Buffer.alloc(32, 9);
    const texto = escribirPhc({ memoria: 47104, pasadas: 1, paralelismo: 1, sal, hash });
    expect(texto).toBe(`$argon2id$v=19$m=47104,t=1,p=1$${sinRelleno(sal)}$${sinRelleno(hash)}`);
    expect(leerPhc(texto)).toEqual({ memoria: 47104, pasadas: 1, paralelismo: 1, sal, hash });
  });

  it('ADR-0008 §1 verifica la buena y rechaza la mala; la comparación es por NFC', async () => {
    const phc = await hashearContrasena('café con pan dulce de la mañana');
    expect(await verificarContrasena('café con pan dulce de la mañana', phc)).toEqual({
      tipo: 'valida',
      rehacer: false,
    });
    // La misma frase en NFD es la misma contraseña nueva (ADR-0008 §1: se verifica con el texto en NFC).
    expect((await verificarContrasena('café con pan dulce de la mañana', phc)).tipo).toBe('valida');
    expect(await verificarContrasena('cafe con pan dulce de la mañana', phc)).toEqual({ tipo: 'invalida' });
  });
});

describe('prueba 2: PHC estricto y rehacer el hash (ADR-0005)', () => {
  const sal = sinRelleno(Buffer.alloc(16, 1));
  const hash = sinRelleno(Buffer.alloc(32, 2));

  it('ADR-0005 rechaza formatos ajenos, otra versión, campos de más y base64 con relleno', () => {
    for (const malo of [
      '',
      'texto plano',
      `$argon2i$v=19$m=47104,t=1,p=1$${sal}$${hash}`,
      `$argon2d$v=19$m=47104,t=1,p=1$${sal}$${hash}`,
      `$argon2id$v=16$m=47104,t=1,p=1$${sal}$${hash}`,
      `$argon2id$m=47104,t=1,p=1$${sal}$${hash}`,
      `$argon2id$v=19$t=1,m=47104,p=1$${sal}$${hash}`,
      `$argon2id$v=19$m=47104,t=1,p=1,keyid=AAAA$${sal}$${hash}`,
      `$argon2id$v=19$m=47104,t=1,p=1$${sal}==$${hash}`,
      `$argon2id$v=19$m=47104,t=1,p=1$${sal}$${hash}=`,
      `$argon2id$v=19$m=47104,t=1,p=1$${sal}$${hash}$extra`,
      `$argon2id$v=19$m=047104,t=1,p=1$${sal}$${hash}`,
      ` $argon2id$v=19$m=47104,t=1,p=1$${sal}$${hash}`,
      `$argon2id$v=19$m=47104,t=1,p=1$${sal.slice(0, -2)}$${hash}`,
      `$argon2id$v=19$m=47104,t=1,p=1$${sal}$${hash.slice(0, -2)}`,
    ]) {
      expect(leerPhc(malo), malo).toBeNull();
    }
  });

  it('ADR-0005 rechaza parámetros fuera del rango fijo (un hash guardado no pide memoria sin límite)', () => {
    for (const parametros of ['m=4096,t=1,p=1', 'm=4194304,t=1,p=1', 'm=47104,t=0,p=1', 'm=47104,t=11,p=1']) {
      expect(leerPhc(`$argon2id$v=19$${parametros}$${sal}$${hash}`), parametros).toBeNull();
    }
    for (const parametros of ['m=47104,t=1,p=0', 'm=47104,t=1,p=5']) {
      expect(leerPhc(`$argon2id$v=19$${parametros}$${sal}$${hash}`), parametros).toBeNull();
    }
  });

  it('ADR-0005 un hash inválido no verifica nada', async () => {
    expect(await verificarContrasena('lo que sea, de quince o más', 'no es un hash')).toEqual({ tipo: 'invalida' });
  });

  it('ADR-0005 un hash con parámetros menores que los vigentes pide rehacerse al entrar bien', async () => {
    const texto = 'una contraseña vieja pero válida';
    const salBytes = Buffer.alloc(16, 5);
    const etiqueta = await calcularArgon2id({
      mensaje: Buffer.from(texto.normalize('NFC'), 'utf8'),
      sal: salBytes,
      memoria: 19456,
      pasadas: 1,
      paralelismo: 1,
      largo: 32,
    });
    const viejo = escribirPhc({ memoria: 19456, pasadas: 1, paralelismo: 1, sal: salBytes, hash: etiqueta });
    expect(await verificarContrasena(texto, viejo)).toEqual({ tipo: 'valida', rehacer: true });
    expect(await verificarContrasena('otra contraseña distinta, mala', viejo)).toEqual({ tipo: 'invalida' });
  });
});
