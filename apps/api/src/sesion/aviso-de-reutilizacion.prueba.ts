// Despachador del aviso de reutilización (plan de P4, T9; prueba 13; GEN-042, D-P4-1, D-P4-2).
import { describe, expect, it } from 'vitest';
import { crearRegistro } from '@labden/servidor';
import { avisoNoConfigurado, crearDespachador, type AvisoDeReutilizacion } from './aviso-de-reutilizacion.ts';

const TOKEN_A = 'A'.repeat(43);
const TOKEN_B = 'B'.repeat(43);

function registroQueGuarda() {
  const lineas: string[] = [];
  const guardar = (t: string) => {
    lineas.push(t);
  };
  return { lineas, registro: crearRegistro('API', { info: guardar, warn: guardar, error: guardar }) };
}

/** Un puerto que se queda esperando hasta que la prueba lo suelta. */
function puertoQueEspera() {
  const llamadas: string[] = [];
  let soltar: () => void = () => undefined;
  const espera = new Promise<void>((ok) => (soltar = ok));
  const puerto: AvisoDeReutilizacion = {
    avisar: (token) => {
      llamadas.push(token);
      return espera;
    },
  };
  return {
    puerto,
    llamadas,
    soltar: () => {
      soltar();
    },
  };
}

const vaciar = () => new Promise((ok) => setTimeout(ok, 0));

describe('prueba 13: despachador del aviso (T9)', () => {
  it('GEN-042 una ráfaga del mismo token deja un solo aviso en vuelo y no impide el de otro token', async () => {
    const p = puertoQueEspera();
    const { registro } = registroQueGuarda();
    const d = crearDespachador(p.puerto, registro, { tope: 2 });
    for (let i = 0; i < 50; i++) d.encolar(TOKEN_A);
    d.encolar(TOKEN_B);
    await vaciar();
    expect(p.llamadas).toEqual([TOKEN_A, TOKEN_B]);
    expect(d.enVuelo).toBe(2);
    p.soltar();
    await vaciar();
    expect(d.enVuelo).toBe(0);
  });

  it('GEN-042 al pasar del tope el aviso se registra como perdido, sin el token', async () => {
    const p = puertoQueEspera();
    const { registro, lineas } = registroQueGuarda();
    const d = crearDespachador(p.puerto, registro, { tope: 1 });
    d.encolar(TOKEN_A);
    d.encolar(TOKEN_B);
    await vaciar();
    expect(p.llamadas).toEqual([TOKEN_A]);
    expect(lineas.join('\n')).toMatch(/perdido/);
    expect(lineas.join('\n')).not.toContain(TOKEN_B);
  });

  it('D-P4-2 si el puerto falla, lanza o no está configurado, encolar no lanza y el error se registra sin el token', async () => {
    const { registro, lineas } = registroQueGuarda();
    const fallan: AvisoDeReutilizacion[] = [
      { avisar: () => Promise.reject(new Error(`falló con ${TOKEN_A}`)) },
      {
        avisar: () => {
          throw new Error('lanzó');
        },
      },
      avisoNoConfigurado,
    ];
    for (const puerto of fallan) {
      expect(() => {
        crearDespachador(puerto, registro, { reintentos: 1 }).encolar(TOKEN_A);
      }).not.toThrow();
    }
    await vaciar();
    expect(lineas.filter((l) => l.includes('aviso de reutilización fallido'))).toHaveLength(3);
    expect(lineas.join('\n')).not.toContain(TOKEN_A);
  });
});

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

// Pruebas 46 y 47 (parte sin base; plan de P5, sección 6; D-P5-1, opción A; recomendación 3 de auditor-fable): la
// bandeja se escribe primero y la llamada HTTP es el camino rápido, con tiempo máximo por intento y reintentos.
describe('pruebas 46 y 47: bandeja primero, tiempo máximo y reintentos (D-P5-1; D-P4-2)', () => {
  it('D-P5-1 anota en la bandeja antes del primer intento HTTP', async () => {
    const orden: string[] = [];
    const { registro } = registroQueGuarda();
    const d = crearDespachador(
      {
        avisar: (t) => {
          orden.push(`http:${t}`);
          return Promise.resolve();
        },
      },
      registro,
      {
        anotar: async (t) => {
          await esperar(5);
          orden.push(`bandeja:${t}`);
        },
      },
    );
    d.encolar(TOKEN_A);
    await esperar(30);
    expect(orden).toEqual([`bandeja:${TOKEN_A}`, `http:${TOKEN_A}`]);
    expect(d.enVuelo).toBe(0);
  });

  it('D-P4-2 si la bandeja falla, igual intenta por HTTP y registra el fallo sin el token', async () => {
    const llamadas: string[] = [];
    const { registro, lineas } = registroQueGuarda();
    const d = crearDespachador(
      {
        avisar: (t) => {
          llamadas.push(t);
          return Promise.resolve();
        },
      },
      registro,
      { anotar: () => Promise.reject(new Error(`sin base para ${TOKEN_A}`)) },
    );
    d.encolar(TOKEN_A);
    await esperar(20);
    expect(llamadas).toEqual([TOKEN_A]);
    expect(lineas.join('\n')).toMatch(/bandeja/);
    expect(lineas.join('\n')).not.toContain(TOKEN_A);
  });

  it('47 un servicio que no responde libera el lugar al vencer el tiempo y la señal queda abortada', async () => {
    const senales: AbortSignal[] = [];
    const { registro, lineas } = registroQueGuarda();
    const d = crearDespachador(
      {
        avisar: (_t, senal) => {
          if (senal) senales.push(senal);
          return new Promise(() => undefined);
        },
      },
      registro,
      { tiempoMaximoMs: 40, reintentos: 1 },
    );
    d.encolar(TOKEN_A);
    await esperar(5);
    expect(d.enVuelo).toBe(1);
    await esperar(80);
    expect(d.enVuelo).toBe(0);
    expect(senales[0]?.aborted).toBe(true);
    expect(lineas.join('\n')).toMatch(/tiempo máximo/);
    expect(lineas.join('\n')).not.toContain(TOKEN_A);
  });

  it('D-P4-2 reintenta con espera creciente hasta el tope de intentos', async () => {
    const momentos: number[] = [];
    const { registro } = registroQueGuarda();
    const inicio = Date.now();
    const d = crearDespachador(
      {
        avisar: () => {
          momentos.push(Date.now() - inicio);
          return momentos.length < 3 ? Promise.reject(new Error('caído')) : Promise.resolve();
        },
      },
      registro,
      { reintentos: 3, esperaInicialMs: 20 },
    );
    d.encolar(TOKEN_A);
    await esperar(150);
    expect(momentos).toHaveLength(3);
    const [a = 0, b = 0, c = 0] = momentos;
    expect(b - a).toBeGreaterThanOrEqual(15);
    expect(c - b).toBeGreaterThanOrEqual(35);
    expect(d.enVuelo).toBe(0);
  });

  it('sin camino rápido (fuera de local hasta el carril D), solo anota en la bandeja', async () => {
    const anotados: string[] = [];
    const { registro, lineas } = registroQueGuarda();
    const d = crearDespachador(null, registro, {
      anotar: (t) => {
        anotados.push(t);
        return Promise.resolve();
      },
    });
    d.encolar(TOKEN_A);
    await esperar(10);
    expect(anotados).toEqual([TOKEN_A]);
    expect(lineas).toEqual([]);
    expect(d.enVuelo).toBe(0);
  });
});
