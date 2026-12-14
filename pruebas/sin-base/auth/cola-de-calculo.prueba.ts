// Prueba 5 del plan de P5 (ADR-0008 §1; T4; sección 14): la cola de cálculo de Argon2id.
// Orden: (1) lugar en la cola; (2) reserva del intento; (3) cálculo. Sin lugar en el tiempo límite responde 503 con
// Retry-After sin haber tocado ningún contador. El cupo por origen impide que uno solo la llene.
import { describe, expect, it } from 'vitest';
import { ErrorNegocio } from '@labden/servidor';
import {
  conLugarEnLaCola,
  crearColaDeCalculo,
  MEMORIA_POR_CALCULO,
  motivosDeHilosYMemoria,
} from '../../../apps/auth/src/contrasenas/cola-de-calculo.ts';

const nunca = () => new Promise<never>(() => undefined);

describe('prueba 5: cola de cálculo (ADR-0008 §1)', () => {
  it('ADR-0008 §1 orden lugar → reserva → cálculo, y suelta el lugar al terminar', async () => {
    const cola = crearColaDeCalculo({ tamano: 1, esperaMaximaMs: 50, cupoPorOrigen: 1 });
    const orden: string[] = [];
    const r = await conLugarEnLaCola(cola, 'origen-a', async () => {
      orden.push('reserva');
      await Promise.resolve();
      orden.push('calculo');
      return 7;
    });
    expect(r).toBe(7);
    expect(orden).toEqual(['reserva', 'calculo']);
    expect(cola.ocupados()).toBe(0);
  });

  it('ADR-0008 §1 sin lugar a tiempo: 503 SERVICIO_SATURADO con Retry-After y el trabajo nunca corre', async () => {
    const cola = crearColaDeCalculo({ tamano: 1, esperaMaximaMs: 30, cupoPorOrigen: 5 });
    void conLugarEnLaCola(cola, 'origen-a', nunca);
    let corrio = false;
    const error = await conLugarEnLaCola(cola, 'origen-b', () => {
      corrio = true;
      return Promise.resolve();
    }).catch((e: unknown) => e);
    expect(corrio).toBe(false);
    expect(error).toBeInstanceOf(ErrorNegocio);
    expect((error as ErrorNegocio).codigo).toBe('SERVICIO_SATURADO');
    expect((error as ErrorNegocio).status).toBe(503);
    expect((error as ErrorNegocio).cabeceras['Retry-After']).toMatch(/^\d+$/);
  });

  it('ADR-0008 §1 el cupo por origen impide que un origen llene la cola; los demás siguen entrando', async () => {
    const cola = crearColaDeCalculo({ tamano: 10, esperaMaximaMs: 30, cupoPorOrigen: 2 });
    void conLugarEnLaCola(cola, 'atacante', nunca);
    void conLugarEnLaCola(cola, 'atacante', nunca);
    const tercera = await conLugarEnLaCola(cola, 'atacante', () => Promise.resolve('no')).catch((e: unknown) => e);
    expect((tercera as ErrorNegocio).codigo).toBe('SERVICIO_SATURADO');
    expect(await conLugarEnLaCola(cola, 'otro', () => Promise.resolve('sí'))).toBe('sí');
  });

  it('ADR-0008 §1 un trabajo que falla también suelta su lugar y su cupo', async () => {
    const cola = crearColaDeCalculo({ tamano: 1, esperaMaximaMs: 30, cupoPorOrigen: 1 });
    await expect(conLugarEnLaCola(cola, 'a', () => Promise.reject(new Error('x')))).rejects.toThrow('x');
    expect(cola.ocupados()).toBe(0);
    expect(await conLugarEnLaCola(cola, 'a', () => Promise.resolve(1))).toBe(1);
  });

  it('ADR-0008 §1 los que esperan entran en orden cuando se libera un lugar', async () => {
    const cola = crearColaDeCalculo({ tamano: 1, esperaMaximaMs: 500, cupoPorOrigen: 5 });
    let soltar: () => void = () => undefined;
    const primero = conLugarEnLaCola(cola, 'a', () => new Promise<void>((ok) => (soltar = ok)));
    const orden: string[] = [];
    const segundo = conLugarEnLaCola(cola, 'b', () => {
      orden.push('b');
      return Promise.resolve();
    });
    const tercero = conLugarEnLaCola(cola, 'c', () => {
      orden.push('c');
      return Promise.resolve();
    });
    await new Promise((ok) => setTimeout(ok, 10));
    soltar();
    await Promise.all([primero, segundo, tercero]);
    expect(orden).toEqual(['b', 'c']);
  });
});

describe('prueba 5: hilos y memoria al arrancar (T4; sección 14, propuesta aceptada para medir)', () => {
  it('ADR-0008 §1 UV_THREADPOOL_SIZE debe valer N + 4', () => {
    const memoria = 8 * 1024 ** 3;
    expect(motivosDeHilosYMemoria({ tamano: 50, uvThreadpoolSize: '54', memoriaDisponible: memoria })).toEqual([]);
    expect(motivosDeHilosYMemoria({ tamano: 50, uvThreadpoolSize: undefined, memoriaDisponible: memoria })[0]).toMatch(
      /UV_THREADPOOL_SIZE/,
    );
    expect(motivosDeHilosYMemoria({ tamano: 50, uvThreadpoolSize: '50', memoriaDisponible: memoria })[0]).toMatch(
      /UV_THREADPOOL_SIZE/,
    );
    expect(motivosDeHilosYMemoria({ tamano: 50, uvThreadpoolSize: '54 ', memoriaDisponible: memoria })[0]).toMatch(
      /UV_THREADPOOL_SIZE/,
    );
  });

  it('ADR-0005 N × 46 MiB por encima del 80 % de la memoria disponible impide arrancar', () => {
    expect(MEMORIA_POR_CALCULO).toBe(46 * 1024 * 1024);
    const gib = 1024 ** 3;
    // Sección 14: con 1 GiB, N = 17 cabe y 18 no; con 2 GiB, 35 cabe y 36 no.
    expect(motivosDeHilosYMemoria({ tamano: 17, uvThreadpoolSize: '21', memoriaDisponible: gib })).toEqual([]);
    expect(motivosDeHilosYMemoria({ tamano: 18, uvThreadpoolSize: '22', memoriaDisponible: gib })[0]).toMatch(
      /memoria/,
    );
    expect(motivosDeHilosYMemoria({ tamano: 35, uvThreadpoolSize: '39', memoriaDisponible: 2 * gib })).toEqual([]);
    expect(motivosDeHilosYMemoria({ tamano: 36, uvThreadpoolSize: '40', memoriaDisponible: 2 * gib })[0]).toMatch(
      /memoria/,
    );
    expect(
      motivosDeHilosYMemoria({ tamano: 50, uvThreadpoolSize: '54', memoriaDisponible: 512 * 1024 ** 2 })[0],
    ).toMatch(/memoria/);
  });
});
