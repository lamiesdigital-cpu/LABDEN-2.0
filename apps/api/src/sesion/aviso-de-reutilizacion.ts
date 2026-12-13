// Aviso de reutilización de un identificador retirado (plan de P4, T9 y sección 4; GEN-042; D-P4-1 y D-P4-2).
// Reglas:
// - La guardia no espera el aviso: lo entrega al despachador y responde 401 enseguida, para que el tiempo de la
//   respuesta no delate la detección (D-P4-1). Si el aviso falla, la respuesta ya fue la misma (D-P4-2).
// - Cada fallo se registra sin el token. P4 no tiene cola durable: un aviso en vuelo se pierde si el proceso se
//   reinicia; la cola de reintentos es de P5 (D-P4-2).
// - Tope de avisos en vuelo (diseño del agente, no decisión de David) y un solo aviso en vuelo por token, contado por su
//   huella: quien reutiliza en ráfaga su propio token retirado no tapa el aviso de otro (revisor-seguridad, ronda 1 del
//   plan, detalle 3). Lo que pasa del tope se registra como perdido.
import { createHash } from 'node:crypto';
import type { Registro } from '@labden/servidor';

/** El puerto hacia el servicio de inicio de sesión. La implementación real (cliente HTTP) llega en P5. */
export interface AvisoDeReutilizacion {
  avisar(token: string): Promise<void>;
}

export interface Despachador {
  /** Entrega el aviso sin esperarlo. Nunca lanza. */
  encolar(token: string): void;
  /** Cuántos avisos siguen en vuelo (para las pruebas y el cierre ordenado). */
  readonly enVuelo: number;
}

/** Propuesta del agente: se mide en P5 con el puerto real. */
export const TOPE_DE_AVISOS_EN_VUELO = 100;

const huella = (token: string) => createHash('sha256').update(token, 'utf8').digest('hex');

export function crearDespachador(
  puerto: AvisoDeReutilizacion,
  registro: Registro,
  tope: number = TOPE_DE_AVISOS_EN_VUELO,
): Despachador {
  const enVuelo = new Set<string>();
  return {
    encolar(token: string) {
      const h = huella(token);
      if (enVuelo.has(h)) return;
      if (enVuelo.size >= tope) {
        registro.error('aviso de reutilización perdido: tope de avisos en vuelo');
        return;
      }
      enVuelo.add(h);
      let promesa: Promise<void>;
      try {
        promesa = puerto.avisar(token);
      } catch (e) {
        promesa = Promise.reject(e instanceof Error ? e : new Error('el puerto de aviso lanzó'));
      }
      promesa
        .catch((e: unknown) => {
          registro.error('aviso de reutilización fallido', { tipo: e instanceof Error ? e.name : typeof e });
        })
        .finally(() => enVuelo.delete(h));
    },
    get enVuelo() {
      return enVuelo.size;
    },
  };
}

export class ErrorAvisoNoConfigurado extends Error {
  override readonly name = 'ErrorAvisoNoConfigurado';
  constructor() {
    super('el aviso de reutilización no está configurado (llega en P5)');
  }
}

/** Mientras no exista la ruta interna de P5: cada aviso falla y el despachador registra el error. */
export const avisoNoConfigurado: AvisoDeReutilizacion = {
  avisar: () => Promise.reject(new ErrorAvisoNoConfigurado()),
};
