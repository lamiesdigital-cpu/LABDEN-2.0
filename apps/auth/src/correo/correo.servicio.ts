// Envío de los correos de cuenta con «guardar primero» (plan de P5, sección 24.1; D-P5-15, opción A, de David,
// 2026-12-16; T12b; decisión 3 de David del 2026-12-15).
// - `pedir`: dentro de la transacción del pedido (la cuenta ya bloqueada). Sin proveedor (`disponible: false`) no
//   escribe nada y deja un registro técnico sin datos; pasado el tope de filas vivas, tampoco, y registra el descarte.
// - `atender`: el camino rápido, justo después de confirmar el pedido. `vaciar`: la vuelta periódica, con su candado
//   consultivo (una instancia a la vez), que elige sin bloquear y toma solo tantas como lugares libres queden.
// - Cada envío va en dos transacciones cortas y el correo sale entre las dos, **sin ninguna transacción abierta**:
//   tomar, mandar (con el tope de 8 s) y cerrar. Si el cierre falla (por ejemplo `55P03` con la cuenta tomada), se
//   reintenta una vez; si vuelve a fallar, la fila se retoma al vencer su plazo y sale otro correo (24.6).
// - Como máximo 5 envíos en vuelo por instancia. Nada que se registre lleva el destinatario, el texto ni el token (D7).
import { ASUNTO_RECUPERACION, textoRecuperacion, type PuertoCorreo } from '@labden/correo';
import type { Registro } from '@labden/servidor';
import { conConexion, enTransaccion, type Ejecutor, type GrupoDeConexiones } from '../datos/transaccion.ts';
import { soltarCandado, tomarCandado } from '../purga/purga.repositorio.ts';
import {
  candidatasDeCorreo,
  cerrarCorreo,
  correosVivos,
  enlaceDeLaToma,
  pedirCorreo,
  tomarCorreo,
  TOPE_DE_CORREOS_VIVOS,
  type Candidata,
  type Toma,
} from './correo.repositorio.ts';

/** Números de partida (David, 2026-12-16: propuesta aceptada para medir). */
export const INTERVALO_DE_LOS_CORREOS_MS = 5000;
export const LOTE_DE_LOS_CORREOS = 50;
export const ENVIOS_EN_VUELO = 5;
/** Tiempo máximo de un envío (el de P5b). */
export const TIEMPO_MAXIMO_DEL_CORREO_MS = 8000;
export const CANDADO_DE_LOS_CORREOS = 5_000_503;

export type ResultadoCorreos = { tipo: 'hecho'; atendidos: number } | { tipo: 'otra_instancia' };

export interface BandejaDeCorreos {
  /** Dentro de la transacción del pedido; devuelve la fila escrita o `null`. */
  pedir(e: Ejecutor, cuentaId: string): Promise<Candidata | null>;
  /** El camino rápido: manda esa fila si queda lugar; si no, la deja para el vaciado. */
  atender(c: Candidata): Promise<void>;
  vaciar(o?: { lote?: number }): Promise<ResultadoCorreos>;
  readonly enVuelo: number;
}

const tipoDe = (e: unknown) => (e instanceof Error ? e.name : typeof e);

function conTiempoMaximo<T>(promesa: Promise<T>, ms: number): Promise<T> {
  let reloj: NodeJS.Timeout | undefined;
  const vencido = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => {
      rechazar(new Error('el correo no salió a tiempo'));
    }, ms);
  });
  return Promise.race([promesa, vencido]).finally(() => {
    clearTimeout(reloj);
  });
}

export function crearBandejaDeCorreos(d: {
  grupo: GrupoDeConexiones;
  correo: PuertoCorreo;
  /** Origen público (`LABDEN_ORIGEN`), donde vive la página del enlace. */
  origenPublico: string;
  registro: Registro;
  tiempoMaximoMs?: number;
}): BandejaDeCorreos {
  const tiempoMaximoMs = d.tiempoMaximoMs ?? TIEMPO_MAXIMO_DEL_CORREO_MS;
  let enVuelo = 0;

  async function cerrar(t: Extract<Toma, { tipo: 'tomada' }>, salio: boolean): Promise<void> {
    for (let i = 0; i < 2; i += 1) {
      try {
        const r = await enTransaccion(d.grupo, (e) => cerrarCorreo(e, t, salio));
        // Ajena tras un envío: otra vuelta ya retomó la fila; si quedaba intento, la persona recibe un segundo correo, y si
        // no, este fue el único (auditor-fable, rondas 1 y 2).
        if (r === 'ajena' && salio) d.registro.warn('el correo de recuperación salió con su toma ya retomada');
        return;
      } catch (e) {
        // Recuperación: se reintenta una vez; si no, la fila se retoma al vencer su plazo.
        d.registro.error('el cierre del correo de recuperación falló', { tipo: tipoDe(e), intento: i + 1 });
      }
    }
  }

  async function enviar(c: Candidata): Promise<void> {
    enVuelo += 1;
    try {
      const t = await enTransaccion(d.grupo, (e) => tomarCorreo(e, c));
      if (t.tipo !== 'tomada') return;
      let salio = false;
      try {
        await conTiempoMaximo(
          d.correo.enviar({
            para: t.para,
            asunto: ASUNTO_RECUPERACION,
            texto: textoRecuperacion(enlaceDeLaToma(d.origenPublico, t)),
          }),
          tiempoMaximoMs,
        );
        salio = true;
      } catch (e) {
        // Recuperación: el enlace de este intento deja de servir al cerrar y la fila se reintenta.
        d.registro.error('el correo de recuperación no salió', { tipo: tipoDe(e), intento: t.intentos });
      }
      await cerrar(t, salio);
    } finally {
      enVuelo -= 1;
    }
  }

  return {
    async pedir(e, cuentaId) {
      if (d.correo.disponible === false) {
        d.registro.warn('correo de recuperación sin proveedor: no sale (D7)');
        return null;
      }
      if ((await correosVivos(e)) >= TOPE_DE_CORREOS_VIVOS) {
        d.registro.error('bandeja de correos llena; pedido descartado');
        return null;
      }
      const id = await pedirCorreo(e, cuentaId);
      return id ? { id, cuentaId } : null;
    },

    async atender(c) {
      if (enVuelo >= ENVIOS_EN_VUELO) return;
      await enviar(c);
    },

    vaciar(o = {}) {
      return conConexion(d.grupo, async (e) => {
        if (!(await tomarCandado(e, CANDADO_DE_LOS_CORREOS))) return { tipo: 'otra_instancia' } as const;
        try {
          const libres = Math.min(o.lote ?? LOTE_DE_LOS_CORREOS, ENVIOS_EN_VUELO - enVuelo);
          if (libres <= 0) return { tipo: 'hecho', atendidos: 0 } as const;
          // Se recorta con los lugares libres de ahora: durante la consulta pudo entrar un camino rápido (auditor-fable).
          const candidatas = (await candidatasDeCorreo(e, libres)).slice(0, Math.max(0, ENVIOS_EN_VUELO - enVuelo));
          for (const r of await Promise.allSettled(candidatas.map((c) => enviar(c)))) {
            // Recuperación: la fila sigue donde estaba y vuelve en la vuelta siguiente.
            if (r.status === 'rejected')
              d.registro.error('un envío de la bandeja de correos falló', { tipo: tipoDe(r.reason) });
          }
          return { tipo: 'hecho', atendidos: candidatas.length } as const;
        } finally {
          await soltarCandado(e, CANDADO_DE_LOS_CORREOS);
        }
      });
    },

    get enVuelo() {
      return enVuelo;
    },
  };
}
