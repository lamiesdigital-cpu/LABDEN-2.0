// Freno por origen de las acciones de P5b sin contador por cuenta (GEN-033 b; plan de P5, T6, T6b y sección 23.2;
// D-P5-2 de David, 2026-12-13, y D-P5-14, 2026-12-15): recuperar, canjear, aceptar y ver una invitación.
// Regla: igual que en «entrar». La petición reserva el intento en su propia transacción antes de hacer nada; pasado el
// tope (60 en 15 minutos), toma el siguiente turno de su dirección y, si le toca esperar, revisa los topes de espera
// antes de confirmar y duerme sin conexión; sin turno, `429 DEMASIADOS_INTENTOS` con `Retry-After`; con el tope global
// de espera lleno, `503`. Nunca se le cierra la puerta a una dirección. Quien llama decide si el intento se devuelve
// (`devolverOrigen`, en su propia transacción de trabajo): ver y aceptar lo devuelven cuando la invitación sirve,
// canjear cuando el enlace sirve, y recuperar nunca (cada petición cuenta).
import { errorServicioSaturado } from '../contrasenas/cola-de-calculo.ts';
import { enTransaccion, type GrupoDeConexiones } from '../datos/transaccion.ts';
import { ErrorEsperaCancelada, type Espera, type LugarDeEspera } from './espera.ts';
import { claveDeOrigen } from './freno.logica.ts';
import { devolverOrigen, reservarOrigen, type AccionDelFreno } from './freno.repositorio.ts';
import { errorDemasiadosIntentos } from '../sesion/sesion.logica.ts';

export interface DependenciasFrenoDeOrigen {
  grupo: GrupoDeConexiones;
  llaveFreno: Buffer;
  turno: { intervaloMs: number; retrasoMaximoMs: number };
  espera: Espera;
}

type Reserva =
  { tipo: 'rechazada'; error: Error } | { tipo: 'reservada'; esperaMs: number; lugar: LugarDeEspera | null };

export function crearFrenoDeOrigen(d: DependenciasFrenoDeOrigen) {
  const segundosDeTurno = () => Math.ceil(d.turno.intervaloMs / 1000);

  /** Reserva el intento de `accion` para la dirección y espera su turno si le toca. Devuelve la clave del origen. */
  async function reservar(accion: AccionDelFreno, origen: string, senal?: AbortSignal): Promise<Buffer> {
    const clave = claveDeOrigen(origen, d.llaveFreno);
    let apartado: LugarDeEspera | null = null;
    let reserva: Reserva;
    try {
      reserva = await enTransaccion<Reserva>(
        d.grupo,
        async (e) => {
          const o = await reservarOrigen(e, accion, clave, d.turno);
          if (o.tipo === 'sin_turno') return { tipo: 'rechazada', error: errorDemasiadosIntentos(o.segundos) };
          if (o.esperaMs <= 0) return { tipo: 'reservada', esperaMs: 0, lugar: null };
          apartado = d.espera.apartar(origen);
          if (apartado.tipo === 'cupo_lleno') {
            return { tipo: 'rechazada', error: errorDemasiadosIntentos(segundosDeTurno()) };
          }
          if (apartado.tipo === 'tope_lleno')
            return { tipo: 'rechazada', error: errorServicioSaturado(segundosDeTurno()) };
          return { tipo: 'reservada', esperaMs: o.esperaMs, lugar: apartado };
        },
        { confirmar: (r) => r.tipo === 'reservada' },
      );
    } catch (e) {
      // Recuperación: si la reserva no se confirmó, el lugar de espera apartado se suelta y el error sigue.
      const lugar = apartado as LugarDeEspera | null;
      if (lugar?.tipo === 'tomado') lugar.soltar();
      throw e;
    }
    if (reserva.tipo === 'rechazada') {
      const lugar = apartado as LugarDeEspera | null;
      if (lugar?.tipo === 'tomado') lugar.soltar();
      throw reserva.error;
    }
    if (reserva.lugar?.tipo === 'tomado') {
      // Recuperación: una petición cancelada mientras duerme no se evaluó; el intento se devuelve y responde saturado.
      try {
        await reserva.lugar.dormir(reserva.esperaMs, senal);
      } catch (e) {
        await enTransaccion(d.grupo, (ej) => devolverOrigen(ej, accion, clave));
        if (e instanceof ErrorEsperaCancelada) throw errorServicioSaturado(segundosDeTurno());
        throw e;
      }
    }
    return clave;
  }

  return { reservar };
}

export type FrenoDeOrigen = ReturnType<typeof crearFrenoDeOrigen>;
