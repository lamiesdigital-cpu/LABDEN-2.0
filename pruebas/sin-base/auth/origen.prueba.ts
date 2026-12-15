// Prueba 6 del plan de P5, parte sin base (GEN-033; ADR-0008 §3.1; T7): la dirección de origen sale de un número fijo
// de saltos de confianza contados desde la derecha de X-Forwarded-For; nunca de lo que está a su izquierda.
import { describe, expect, it } from 'vitest';
import { obtenerOrigen } from '../../../apps/auth/src/origen/origen.logica.ts';

describe('prueba 6: dirección de origen (ADR-0008 §3.1)', () => {
  it('GEN-033 con 0 saltos usa el socket e ignora la cabecera', () => {
    expect(obtenerOrigen({ saltos: 0, cabecera: '9.9.9.9', socket: '127.0.0.1' })).toEqual({
      tipo: 'valido',
      clave: '127.0.0.1',
    });
    expect(obtenerOrigen({ saltos: 0, cabecera: undefined, socket: '::1' })).toEqual({
      tipo: 'valido',
      clave: '0:0:0:0::/64',
    });
  });

  it('GEN-033 con N saltos usa la entrada N desde la derecha', () => {
    const cabecera = '6.6.6.6, 203.0.113.7, 10.0.0.1';
    expect(obtenerOrigen({ saltos: 1, cabecera, socket: '10.9.9.9' })).toEqual({ tipo: 'valido', clave: '10.0.0.1' });
    expect(obtenerOrigen({ saltos: 2, cabecera, socket: '10.9.9.9' })).toEqual({
      tipo: 'valido',
      clave: '203.0.113.7',
    });
  });

  it('GEN-033 un X-Forwarded-For inventado a la izquierda no cambia la clave', () => {
    const real = obtenerOrigen({ saltos: 2, cabecera: '203.0.113.7, 10.0.0.1', socket: '10.9.9.9' });
    for (const inventada of ['1.1.1.1', '1.1.1.1, 2.2.2.2', 'basura, 3.3.3.3']) {
      expect(
        obtenerOrigen({ saltos: 2, cabecera: `${inventada}, 203.0.113.7, 10.0.0.1`, socket: '10.9.9.9' }),
        inventada,
      ).toEqual(real);
    }
  });

  it('ADR-0008 §3.1 menos entradas que saltos, o una entrada inválida en el tramo usado: inválido (400)', () => {
    expect(obtenerOrigen({ saltos: 2, cabecera: '10.0.0.1', socket: '10.9.9.9' })).toEqual({ tipo: 'invalido' });
    expect(obtenerOrigen({ saltos: 1, cabecera: undefined, socket: '10.9.9.9' })).toEqual({ tipo: 'invalido' });
    expect(obtenerOrigen({ saltos: 1, cabecera: '', socket: '10.9.9.9' })).toEqual({ tipo: 'invalido' });
    for (const mala of ['no-es-ip', '1.2.3.4:80', '[::1]:443', '1.2.3', '999.1.1.1', 'fe80::1%eth0', ' ', 'unknown']) {
      expect(obtenerOrigen({ saltos: 1, cabecera: `1.1.1.1, ${mala}`, socket: '10.9.9.9' }), mala).toEqual({
        tipo: 'invalido',
      });
    }
    // Entradas vacías por comas seguidas también son inválidas.
    expect(obtenerOrigen({ saltos: 2, cabecera: '1.1.1.1,,10.0.0.1', socket: '10.9.9.9' })).toEqual({
      tipo: 'invalido',
    });
  });

  it('ADR-0008 §3.1 ::ffff:a.b.c.d cuenta como esa IPv4', () => {
    expect(obtenerOrigen({ saltos: 1, cabecera: '::ffff:203.0.113.7', socket: 'x' })).toEqual({
      tipo: 'valido',
      clave: '203.0.113.7',
    });
    expect(obtenerOrigen({ saltos: 0, cabecera: undefined, socket: '::ffff:127.0.0.1' })).toEqual({
      tipo: 'valido',
      clave: '127.0.0.1',
    });
    expect(obtenerOrigen({ saltos: 1, cabecera: '::FFFF:cb00:7107', socket: 'x' })).toEqual({
      tipo: 'valido',
      clave: '203.0.113.7',
    });
  });

  it('ADR-0008 §3.1 IPv6 cuenta por su /64, escrito de una sola forma', () => {
    const a = obtenerOrigen({ saltos: 1, cabecera: '2001:db8:1:2:aaaa::1', socket: 'x' });
    const b = obtenerOrigen({ saltos: 1, cabecera: '2001:0DB8:0001:0002:ffff:ffff:ffff:ffff', socket: 'x' });
    expect(a).toEqual({ tipo: 'valido', clave: '2001:db8:1:2::/64' });
    expect(b).toEqual(a);
    expect(obtenerOrigen({ saltos: 1, cabecera: '2001:db8:1:3::1', socket: 'x' })).not.toEqual(a);
  });

  it('ADR-0008 §3.1 un socket que no es una dirección válida es inválido', () => {
    expect(obtenerOrigen({ saltos: 0, cabecera: undefined, socket: '' })).toEqual({ tipo: 'invalido' });
    expect(obtenerOrigen({ saltos: 0, cabecera: undefined, socket: undefined })).toEqual({ tipo: 'invalido' });
  });
});
