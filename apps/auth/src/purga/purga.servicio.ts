// Purga de sesiones, intentos y enlaces vencidos, de los avisos de reutilización ya procesados y de los correos de
// cuenta terminados (P5c) (plan de P5, T9, 24.1 y 24.2; ADR-0005). Corre dentro del servicio cada cierto tiempo
// (arranque.ts) y con un candado consultivo de sesión, para que dos instancias no la repitan: la que no lo obtiene no
// hace nada. Trabaja por lotes hasta que no queda nada que borrar.
// Depende de que el servicio esté vivo: con escala a cero no corre (plan de despliegue, sección 12 del plan de P5).
import { conConexion, type GrupoDeConexiones } from '../datos/transaccion.ts';
import {
  borrarLoteDeAvisos,
  borrarLoteDeCorreos,
  borrarLoteDeEnlaces,
  borrarLoteDeIntentos,
  borrarLoteDeSesiones,
  soltarCandado,
  tomarCandado,
  type Lote,
} from './purga.repositorio.ts';

/** Identificador fijo del candado consultivo de la purga (propuesta del agente). */
export const CANDADO_DE_PURGA = 5_000_501;
export const LOTE_DE_PURGA = 500;
/** Cada cuánto corre (propuesta del agente: se ajusta al medir). */
export const INTERVALO_DE_PURGA_MS = 15 * 60 * 1000;

export type ResultadoPurga =
  | { tipo: 'hecha'; sesiones: number; intentos: number; avisos: number; enlaces: number; correos: number }
  | { tipo: 'otra_instancia' };

/**
 * Repite el lote mientras salga lleno y devuelve el total borrado. Cuenta las filas **elegidas**, no las borradas
 * (auditor-de-plan 2, 24.3): una fila que otra transacción borró a la vez no corta la vuelta antes de tiempo.
 */
async function hastaVaciar(borrarLote: () => Promise<Lote>, lote: number): Promise<number> {
  let total = 0;
  for (;;) {
    const { elegidas, borradas } = await borrarLote();
    total += borradas;
    if (elegidas < lote) return total;
  }
}

export function purgarVencidos(grupo: GrupoDeConexiones, o: { lote?: number } = {}): Promise<ResultadoPurga> {
  const lote = o.lote ?? LOTE_DE_PURGA;
  return conConexion(grupo, async (e) => {
    if (!(await tomarCandado(e, CANDADO_DE_PURGA))) return { tipo: 'otra_instancia' };
    try {
      const sesiones = await hastaVaciar(() => borrarLoteDeSesiones(e, lote), lote);
      const intentos = await hastaVaciar(() => borrarLoteDeIntentos(e, lote), lote);
      const avisos = await hastaVaciar(() => borrarLoteDeAvisos(e, lote), lote);
      const enlaces = await hastaVaciar(() => borrarLoteDeEnlaces(e, lote), lote);
      const correos = await hastaVaciar(() => borrarLoteDeCorreos(e, lote), lote);
      return { tipo: 'hecha', sesiones, intentos, avisos, enlaces, correos };
    } finally {
      await soltarCandado(e, CANDADO_DE_PURGA);
    }
  });
}
