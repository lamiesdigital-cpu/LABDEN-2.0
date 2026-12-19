// Aviso de reutilización de un identificador retirado (plan de P4, T9 y sección 4; plan de P5, sección 6; GEN-042;
// D-P4-1, D-P4-2 y D-P5-1, opción A, de David, 2026-12-13).
// Reglas:
// - La guardia no espera el aviso: lo entrega al despachador y responde 401 enseguida, para que el tiempo de la
//   respuesta no delate la detección (D-P4-1). Si el aviso falla, la respuesta ya fue la misma (D-P4-2).
// - **La bandeja se escribe primero** (P5c; `auditor-fable` F6, `auditor-de-plan` P2): fuera de la petición, antes de
//   cualquier intento HTTP, `anotar` escribe el hash en `labden.avisos_reutilizacion` con una transacción propia de
//   `labden_app`; si la API se reinicia, `apps/auth` lo vacía igual. Ventana que queda: el proceso puede morir entre la
//   respuesta 401 y esa escritura (declarada en la sección 6 del plan).
// - La llamada HTTP es el camino rápido: cada intento tiene tiempo máximo (propuesta: 5 s; recomendación 3 de
//   `auditor-fable`) y se reintenta con espera creciente (propuesta: 3 intentos). Al vencer, el lugar del despachador
//   se libera: un servicio colgado no lo ocupa para siempre.
// - Cada fallo se registra sin el token. Tope de avisos en vuelo (diseño del agente, no decisión de David) y un solo
//   aviso en vuelo por token, contado por su huella: quien reutiliza en ráfaga su propio token retirado no tapa el aviso
//   de otro (revisor-seguridad, ronda 1 del plan de P4, detalle 3). Lo que pasa del tope se registra como perdido.
import { createHash } from 'node:crypto';
import type { Registro } from '@labden/servidor';

/** El puerto hacia el servicio de inicio de sesión (cliente HTTP real en `cliente-de-aviso.ts`). */
export interface AvisoDeReutilizacion {
  avisar(token: string, senal?: AbortSignal): Promise<void>;
}

export interface Despachador {
  /** Entrega el aviso sin esperarlo. Nunca lanza. */
  encolar(token: string): void;
  /** Cuántos avisos siguen en vuelo (para las pruebas y el cierre ordenado). */
  readonly enVuelo: number;
}

/** Propuestas del agente: se miden con el puerto real. */
export const TOPE_DE_AVISOS_EN_VUELO = 100;
export const TIEMPO_MAXIMO_POR_AVISO_MS = 5000;
export const INTENTOS_DE_AVISO = 3;
export const ESPERA_INICIAL_ENTRE_INTENTOS_MS = 500;

export interface OpcionesDespachador {
  /** Escribe el aviso en la bandeja durable (0014). Sin ella, solo el camino rápido (pruebas sin base). */
  anotar?: (token: string) => Promise<void>;
  tope?: number;
  tiempoMaximoMs?: number;
  reintentos?: number;
  esperaInicialMs?: number;
}

const huella = (token: string) => createHash('sha256').update(token, 'utf8').digest('hex');
const tipoDe = (e: unknown) => (e instanceof Error ? e.name : typeof e);
const dormir = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

class ErrorTiempoMaximoDelAviso extends Error {
  override readonly name = 'ErrorTiempoMaximoDelAviso';
  constructor() {
    super('el aviso de reutilización pasó su tiempo máximo');
  }
}

/** Un intento con tiempo máximo: al vencer se aborta y se rechaza aunque el puerto no atienda la señal. */
async function intento(puerto: AvisoDeReutilizacion, token: string, tiempoMaximoMs: number): Promise<void> {
  const control = new AbortController();
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const vence = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => {
      control.abort();
      rechazar(new ErrorTiempoMaximoDelAviso());
    }, tiempoMaximoMs);
  });
  try {
    let llamada: Promise<void>;
    try {
      llamada = puerto.avisar(token, control.signal);
    } catch (e) {
      llamada = Promise.reject(e instanceof Error ? e : new Error('el puerto de aviso lanzó'));
    }
    // Si vence primero, el rechazo tardío de la llamada ya no le importa a nadie: no queda como rechazo sin atender.
    llamada.catch(() => undefined);
    await Promise.race([llamada, vence]);
  } finally {
    clearTimeout(reloj);
  }
}

export function crearDespachador(
  puerto: AvisoDeReutilizacion | null,
  registro: Registro,
  o: OpcionesDespachador = {},
): Despachador {
  const tope = o.tope ?? TOPE_DE_AVISOS_EN_VUELO;
  const tiempoMaximoMs = o.tiempoMaximoMs ?? TIEMPO_MAXIMO_POR_AVISO_MS;
  const reintentos = o.reintentos ?? INTENTOS_DE_AVISO;
  const esperaInicialMs = o.esperaInicialMs ?? ESPERA_INICIAL_ENTRE_INTENTOS_MS;
  const enVuelo = new Set<string>();

  async function entregar(token: string): Promise<void> {
    if (o.anotar) {
      try {
        await o.anotar(token);
      } catch (e) {
        // Recuperación: sin bandeja queda el camino rápido; el fallo se registra sin el token.
        registro.error('aviso de reutilización sin anotar en la bandeja', { tipo: tipoDe(e) });
      }
    }
    if (!puerto) return;
    for (let i = 0; i < reintentos; i++) {
      try {
        await intento(puerto, token, tiempoMaximoMs);
        return;
      } catch (e) {
        registro.error(
          e instanceof ErrorTiempoMaximoDelAviso
            ? 'aviso de reutilización fallido: pasó el tiempo máximo'
            : 'aviso de reutilización fallido',
          { tipo: tipoDe(e), intento: i + 1 },
        );
        if (i + 1 < reintentos) await dormir(esperaInicialMs * 2 ** i);
      }
    }
  }

  return {
    encolar(token: string) {
      const h = huella(token);
      if (enVuelo.has(h)) return;
      if (enVuelo.size >= tope) {
        registro.error('aviso de reutilización perdido: tope de avisos en vuelo');
        return;
      }
      enVuelo.add(h);
      // entregar nunca rechaza: cada fallo ya se registró adentro.
      void entregar(token).finally(() => enVuelo.delete(h));
    },
    get enVuelo() {
      return enVuelo.size;
    },
  };
}

export class ErrorAvisoNoConfigurado extends Error {
  override readonly name = 'ErrorAvisoNoConfigurado';
  constructor() {
    super('el aviso de reutilización no está configurado');
  }
}

/** Un puerto que siempre falla (pruebas del registro de fallos). */
export const avisoNoConfigurado: AvisoDeReutilizacion = {
  avisar: () => Promise.reject(new ErrorAvisoNoConfigurado()),
};
