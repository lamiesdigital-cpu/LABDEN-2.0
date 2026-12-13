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
    const d = crearDespachador(p.puerto, registro, 2);
    for (let i = 0; i < 50; i++) d.encolar(TOKEN_A);
    d.encolar(TOKEN_B);
    expect(p.llamadas).toEqual([TOKEN_A, TOKEN_B]);
    expect(d.enVuelo).toBe(2);
    p.soltar();
    await vaciar();
    expect(d.enVuelo).toBe(0);
  });

  it('GEN-042 al pasar del tope el aviso se registra como perdido, sin el token', () => {
    const p = puertoQueEspera();
    const { registro, lineas } = registroQueGuarda();
    const d = crearDespachador(p.puerto, registro, 1);
    d.encolar(TOKEN_A);
    d.encolar(TOKEN_B);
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
        crearDespachador(puerto, registro).encolar(TOKEN_A);
      }).not.toThrow();
    }
    await vaciar();
    expect(lineas.filter((l) => l.includes('aviso de reutilización fallido'))).toHaveLength(3);
    expect(lineas.join('\n')).not.toContain(TOKEN_A);
  });
});
