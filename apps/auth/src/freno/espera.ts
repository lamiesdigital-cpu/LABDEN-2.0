// Espera de una dirección pasada del tope (D-P5-2 de David, 2026-12-13; plan de P5, T6b punto 2).
// Regla: quien obtiene un turno que obliga a esperar duerme sin lugar en la cola de cálculo y sin conexión de la base, y
// cuenta contra dos topes en memoria de esta instancia: el cupo por dirección (propuesta: 5; la sexta recibe 429) y el
// tope global (propuesta: 200; al llenarse, la siguiente que necesitaría esperar recibe 503). Los dos se revisan **antes**
// de confirmar la reserva, así que un rechazo no cambia ni el turno ni los contadores.
// Números: propuesta del agente aceptada por David el 2026-12-14 como punto de partida para medir.
// Casos límite: una petición cancelada mientras duerme suelta su cupo al momento; soltar dos veces no hace nada.
export const CUPO_DE_ESPERA_POR_DIRECCION = 5;
export const TOPE_DE_ESPERA_GLOBAL = 200;

export interface OpcionesEspera {
  porDireccion: number;
  global: number;
}

export type LugarDeEspera =
  | { tipo: 'tomado'; dormir: (ms: number, senal?: AbortSignal) => Promise<void>; soltar: () => void }
  | { tipo: 'cupo_lleno' }
  | { tipo: 'tope_lleno' };

export interface Espera {
  apartar(direccion: string): LugarDeEspera;
  enEspera(): number;
}

export class ErrorEsperaCancelada extends Error {
  override readonly name = 'ErrorEsperaCancelada';
  constructor() {
    super('la petición se canceló mientras esperaba su turno');
  }
}

export function crearEspera(opciones: OpcionesEspera): Espera {
  let total = 0;
  const porDireccion = new Map<string, number>();
  const cuenta = (d: string) => porDireccion.get(d) ?? 0;

  return {
    enEspera: () => total,
    apartar(direccion) {
      if (cuenta(direccion) >= opciones.porDireccion) return { tipo: 'cupo_lleno' };
      if (total >= opciones.global) return { tipo: 'tope_lleno' };
      total += 1;
      porDireccion.set(direccion, cuenta(direccion) + 1);
      let suelto = false;
      const soltar = () => {
        if (suelto) return;
        suelto = true;
        total -= 1;
        const n = cuenta(direccion) - 1;
        if (n > 0) porDireccion.set(direccion, n);
        else porDireccion.delete(direccion);
      };
      const dormir = (ms: number, senal?: AbortSignal) =>
        new Promise<void>((resolver, rechazar) => {
          if (senal?.aborted) {
            soltar();
            rechazar(new ErrorEsperaCancelada());
            return;
          }
          const alCancelar = () => {
            clearTimeout(reloj);
            soltar();
            rechazar(new ErrorEsperaCancelada());
          };
          const reloj = setTimeout(() => {
            senal?.removeEventListener('abort', alCancelar);
            soltar();
            resolver();
          }, ms);
          senal?.addEventListener('abort', alCancelar, { once: true });
        });
      return { tipo: 'tomado', dormir, soltar };
    },
  };
}
