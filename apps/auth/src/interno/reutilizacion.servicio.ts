// GEN-042 entre servicios (plan de P5, sección 6 y T17; ADR-0008 §6; D-P4-4 (b); D-P5-1 opción A de David,
// 2026-12-13).
// - `avisar(token)`: lo que hace `POST /interno/reutilizacion`. Calcula el hash y, en una transacción, cierra todo lo
//   de la persona solo si el identificador está retirado fuera de la gracia (`cerrarSiReutilizada`). Un token
//   inventado, vigente, dentro de la gracia, vencido sin retirar o ya borrado no cierra nada. No pasa por el freno por
//   origen (ADR-0008 §6) y la ruta responde igual en todos los casos.
// - `vaciarBandejaDeAvisos`: cada `INTERVALO_DE_LA_BANDEJA_MS`, con su candado consultivo (una sola instancia a la
//   vez), toma lo que la API anotó en la bandeja y aplica el mismo procedimiento desde el hash, cada aviso en su
//   transacción, y lo marca procesado (aplique o no). Un aviso que falla se queda sin procesar y vuelve en la vuelta
//   siguiente.
import { conConexion, enTransaccion, type GrupoDeConexiones } from '../datos/transaccion.ts';
import { soltarCandado, tomarCandado } from '../purga/purga.repositorio.ts';
import { hashDeToken } from '../sesion/sesion.logica.ts';
import { cerrarSiReutilizada } from '../sesion/presentada.ts';
import { avisosSinProcesar, marcarAvisoProcesado } from './reutilizacion.repositorio.ts';

/** Propuesta del agente (sección 6 del plan): cada 5 s, en lotes de 50. */
export const INTERVALO_DE_LA_BANDEJA_MS = 5000;
export const LOTE_DE_LA_BANDEJA = 50;
export const CANDADO_DE_LA_BANDEJA = 5_000_502;

export function crearServicioDeReutilizacion(d: { grupo: GrupoDeConexiones }) {
  return {
    async avisar(token: string): Promise<void> {
      const hash = hashDeToken(token);
      await enTransaccion(d.grupo, (e) => cerrarSiReutilizada(e, hash));
    },
  };
}
export type ServicioDeReutilizacion = ReturnType<typeof crearServicioDeReutilizacion>;

export type ResultadoBandeja = { tipo: 'hecho'; procesados: number } | { tipo: 'otra_instancia' };

export function vaciarBandejaDeAvisos(grupo: GrupoDeConexiones, o: { lote?: number } = {}): Promise<ResultadoBandeja> {
  const lote = o.lote ?? LOTE_DE_LA_BANDEJA;
  return conConexion(grupo, async (e) => {
    if (!(await tomarCandado(e, CANDADO_DE_LA_BANDEJA))) return { tipo: 'otra_instancia' };
    try {
      let procesados = 0;
      for (const hash of await avisosSinProcesar(e, lote)) {
        await enTransaccion(grupo, async (t) => {
          await cerrarSiReutilizada(t, hash);
          await marcarAvisoProcesado(t, hash);
        });
        procesados += 1;
      }
      return { tipo: 'hecho', procesados };
    } finally {
      await soltarCandado(e, CANDADO_DE_LA_BANDEJA);
    }
  });
}
