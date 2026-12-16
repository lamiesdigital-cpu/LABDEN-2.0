// Cola de cálculo de Argon2id (ADR-0008 §1; plan de P5, T4 y sección 14).
// Regla: como máximo N cálculos a la vez (propuesta: 50, ajustada al tamaño del servidor) y como máximo `cupoPorOrigen`
// lugares por origen (propuesta: 5), para que un origen solo no la llene. El orden de un intento es (1) lugar en la cola,
// (2) reserva del intento, (3) cálculo: `conLugarEnLaCola` toma el lugar y después corre el trabajo, que hace la reserva
// y el cálculo. Sin lugar en el tiempo límite (propuesta: 2 s) responde 503 con `Retry-After` **sin haber corrido el
// trabajo**, así que ningún contador sube.
// Excepción solo para cambiar la contraseña (ADR-0008 §3, punto 4, nota de David del 2026-12-16; plan de P5, 24.4):
// revisa la sesión y reserva antes de pedir lugar, y si no hay lugar devuelve la reserva entera antes del 503.
// Al arrancar: `UV_THREADPOOL_SIZE` debe valer N + 4 (libuv la lee una sola vez; con N justo no quedaría hilo libre para
// DNS, archivos y la demás criptografía) y N × 46 MiB no puede pasar del 80 % de la memoria disponible (números de la
// sección 14: propuesta del agente aceptada por David el 2026-12-14 como punto de partida para medir).
// Casos límite: un trabajo que falla suelta su lugar y su cupo; los que esperan entran en orden de llegada; uno que se
// rinde por tiempo sale de la fila sin ocupar nada.
import { ErrorNegocio } from '@labden/servidor';

export const MENSAJE_SERVICIO_SATURADO = 'Hay muchas solicitudes en este momento. Intenta de nuevo en unos segundos.';
export const TAMANO_DE_LA_COLA = 50;
export const ESPERA_MAXIMA_EN_COLA_MS = 2000;
export const CUPO_POR_ORIGEN = 5;
export const HILOS_EXTRA = 4;
export const MEMORIA_POR_CALCULO = 46 * 1024 * 1024;
export const TECHO_DE_MEMORIA = 0.8;

export const errorServicioSaturado = (segundos: number) =>
  new ErrorNegocio('SERVICIO_SATURADO', MENSAJE_SERVICIO_SATURADO, 503, { 'Retry-After': String(segundos) });

export interface OpcionesCola {
  tamano: number;
  esperaMaximaMs: number;
  cupoPorOrigen: number;
}

interface Espera {
  origen: string;
  entrar: () => void;
}

export interface ColaDeCalculo {
  readonly opciones: Readonly<OpcionesCola>;
  ocupados(): number;
  /** Toma un lugar para `origen` o lanza 503. Devuelve la función que lo suelta (llamarla dos veces no hace nada). */
  tomar(origen: string): Promise<() => void>;
}

export function crearColaDeCalculo(opciones: OpcionesCola): ColaDeCalculo {
  let ocupados = 0;
  const porOrigen = new Map<string, number>();
  const fila: Espera[] = [];

  const cuenta = (origen: string) => porOrigen.get(origen) ?? 0;
  const ocupar = (origen: string) => {
    ocupados += 1;
    porOrigen.set(origen, cuenta(origen) + 1);
  };
  const liberar = (origen: string) => {
    ocupados -= 1;
    const n = cuenta(origen) - 1;
    if (n > 0) porOrigen.set(origen, n);
    else porOrigen.delete(origen);
    // Entra el primero de la fila que todavía cabe en su cupo.
    const i = fila.findIndex((e) => cuenta(e.origen) < opciones.cupoPorOrigen);
    if (i >= 0 && ocupados < opciones.tamano) {
      const [siguiente] = fila.splice(i, 1);
      siguiente?.entrar();
    }
  };
  const soltador = (origen: string) => {
    let suelto = false;
    return () => {
      if (suelto) return;
      suelto = true;
      liberar(origen);
    };
  };
  const reintentar = () => errorServicioSaturado(Math.max(1, Math.ceil(opciones.esperaMaximaMs / 1000)));

  return {
    opciones,
    ocupados: () => ocupados,
    tomar(origen) {
      // El cupo cuenta los lugares tomados y los que esperan: así un origen no llena la fila de espera tampoco.
      const esperandoDelOrigen = fila.filter((e) => e.origen === origen).length;
      if (cuenta(origen) + esperandoDelOrigen >= opciones.cupoPorOrigen) return Promise.reject(reintentar());
      if (ocupados < opciones.tamano && fila.length === 0) {
        ocupar(origen);
        return Promise.resolve(soltador(origen));
      }
      return new Promise((resolver, rechazar) => {
        const espera: Espera = {
          origen,
          entrar: () => {
            clearTimeout(reloj);
            ocupar(origen);
            resolver(soltador(origen));
          },
        };
        const reloj = setTimeout(() => {
          const i = fila.indexOf(espera);
          if (i >= 0) fila.splice(i, 1);
          rechazar(reintentar());
        }, opciones.esperaMaximaMs);
        fila.push(espera);
      });
    },
  };
}

/** Toma lugar, corre `trabajo` (reserva y cálculo) y suelta el lugar al terminar, también si falla. */
export async function conLugarEnLaCola<T>(cola: ColaDeCalculo, origen: string, trabajo: () => Promise<T>): Promise<T> {
  const soltar = await cola.tomar(origen);
  try {
    return await trabajo();
  } finally {
    soltar();
  }
}

export interface EntradaHilosYMemoria {
  tamano: number;
  uvThreadpoolSize: string | undefined;
  /** Bytes que puede usar el proceso: `process.constrainedMemory()` o, si no hay límite, la memoria del equipo. */
  memoriaDisponible: number;
}

/** Motivos por los que el servicio no debe arrancar con esta cola (vacía si puede). */
export function motivosDeHilosYMemoria(e: EntradaHilosYMemoria): string[] {
  const motivos: string[] = [];
  const esperado = String(e.tamano + HILOS_EXTRA);
  if (e.uvThreadpoolSize !== esperado) {
    motivos.push(
      `UV_THREADPOOL_SIZE debe valer ${esperado} (la cola de ${String(e.tamano)} cálculos más ${String(HILOS_EXTRA)})`,
    );
  }
  if (e.tamano * MEMORIA_POR_CALCULO > TECHO_DE_MEMORIA * e.memoriaDisponible) {
    motivos.push(
      `la cola de ${String(e.tamano)} cálculos de 46 MiB pasa del 80 % de la memoria disponible: baja LABDEN_COLA_CALCULOS`,
    );
  }
  return motivos;
}
