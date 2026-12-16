// Piezas comunes de las rutas con cookie del servicio de inicio de sesión (plan de P5, T8, T12 y F5; GEN-042;
// D-P5-10 y D-P5-13 de David, 2026-12-13). Las usan la sesión (P5a), cambiar la contraseña y aceptar una invitación con
// la cuenta que ya existe (P5b).
// - `fuera`: trabajo que corre después de responder; si falla, se registra sin datos personales.
// - `conPresentada`: abre la transacción con el token, bloquea la cuenta de esa sesión (B1, orden único de candados),
//   toma la fila presentada con `FOR UPDATE` y aplica el trabajo si
//   no está retirada (o, si se admite, dentro de la gracia). Un identificador retirado fuera de la gracia responde 401
//   como sin sesión y cierra todo lo de la persona fuera de la respuesta, con el evento `cierre_por_reutilizacion`.
import { errorNoEncontrado, errorSinSesion, type Registro } from '@labden/servidor';
import { enTransaccion, type Ejecutor, type GrupoDeConexiones } from '../datos/transaccion.ts';
import { hashDeToken } from './sesion.logica.ts';
import {
  bloquearCuenta,
  bloquearCuentaDelToken,
  borrarSesionesDePersona,
  personaDeRetiradaFueraDeGracia,
  registrarEvento,
  tomarSesionPresentada,
  type EventoDeCuenta,
} from './sesion.repositorio.ts';

/** Trabajo que corre después de responder (D-P5-10, F5); no se espera desde la petición. */
export type FueraDeLaRespuesta = (trabajo: () => Promise<void>) => void;

export const codigoDe = (e: unknown) => {
  const codigo = (e as { code?: unknown } | null)?.code;
  return typeof codigo === 'string' ? codigo : undefined;
};

export type Presentada<T> =
  { tipo: 'ok'; valor: T } | { tipo: 'sin_sesion'; reutilizada: boolean } | { tipo: 'no_encontrado' };

export interface SesionTomada {
  personaId: string;
  cadenaId: string;
  hash: Buffer;
}

export function crearApoyoDeSesion(d: {
  grupo: GrupoDeConexiones;
  registro: Registro;
  fueraDeLaRespuesta: FueraDeLaRespuesta;
}) {
  /** Corre fuera de la respuesta; si falla, se registra sin datos personales (no es acción crítica de GEN-122). */
  const fuera = (nombre: string, trabajo: () => Promise<void>) => {
    d.fueraDeLaRespuesta(async () => {
      try {
        await trabajo();
      } catch (e) {
        d.registro.error(`no se pudo completar: ${nombre}`, {
          tipo: e instanceof Error ? e.name : 'desconocido',
          codigo: codigoDe(e),
        });
      }
    });
  };

  const evento = (persona: string, cual: EventoDeCuenta) => {
    fuera(`evento ${cual}`, () => enTransaccion(d.grupo, (e) => registrarEvento(e, persona, cual)));
  };

  /** GEN-042 en las rutas con cookie: cierra todo lo de la persona y deja el evento, fuera de la respuesta. */
  const cerrarPorReutilizacion = (tokenHash: Buffer) => {
    fuera('cierre por reutilización', () =>
      enTransaccion(d.grupo, async (e) => {
        const persona = await personaDeRetiradaFueraDeGracia(e, tokenHash);
        if (!persona) return;
        await bloquearCuenta(e, persona);
        await borrarSesionesDePersona(e, persona);
        await registrarEvento(e, persona, 'cierre_por_reutilizacion');
      }),
    );
  };

  /**
   * Abre la transacción con el token, toma la fila presentada y aplica `trabajo` si no está retirada (o, con
   * `admiteGracia`, si está retirada dentro de la gracia). Traduce el resultado a error después de deshacer.
   */
  async function conPresentada<T>(
    token: string | null,
    admiteGracia: boolean,
    trabajo: (e: Ejecutor, presentada: SesionTomada) => Promise<Presentada<T>>,
  ): Promise<T> {
    if (!token) throw errorSinSesion();
    const hash = hashDeToken(token);
    const r = await enTransaccion<Presentada<T>>(
      d.grupo,
      async (e) => {
        // B1: la cuenta antes que la fila presentada (orden único de candados).
        await bloquearCuentaDelToken(e, hash);
        const p = await tomarSesionPresentada(e, hash);
        if (!p) return { tipo: 'sin_sesion', reutilizada: false };
        if (p.retirada === 'fuera_de_gracia') return { tipo: 'sin_sesion', reutilizada: true };
        if (p.retirada === 'en_gracia' && !admiteGracia) return { tipo: 'sin_sesion', reutilizada: false };
        return trabajo(e, { personaId: p.personaId, cadenaId: p.cadenaId, hash });
      },
      { token, confirmar: (x) => x.tipo === 'ok' },
    );
    if (r.tipo === 'ok') return r.valor;
    if (r.tipo === 'no_encontrado') throw errorNoEncontrado();
    if (r.reutilizada) cerrarPorReutilizacion(hash);
    throw errorSinSesion();
  }

  return { fuera, evento, conPresentada };
}
