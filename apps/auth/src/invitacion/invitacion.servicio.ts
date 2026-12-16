// Ver y aceptar una invitación (plan de P5, T14 y sección 23; GEN-006, GEN-031, GEN-033 b; ACC-050, ACC-051; F2;
// P-PAN-11; D-P5-14 de David, 2026-12-15).
// - Ver: reserva el freno por origen de `ver_invitacion`, consulta una sola vez y, en la misma transacción, devuelve el
//   intento si la invitación sirve (resta 1, sin reiniciar). La sentencia de devolver corre siempre (resta 0 si no
//   sirve): todas las causas, y la que sirve, hacen las mismas sentencias (prueba 65). No consume, no escribe más que
//   el freno y no lee la sesión.
// - Aceptar con persona nueva: la contraseña se revisa antes de tocar la base (no depende de ninguna cuenta); el
//   Argon2id se calcula fuera de la transacción, siempre; en una transacción se crea la cuenta con su credencial si el
//   correo no tiene cuenta, se acepta y se abre la sesión en el laboratorio. Si algo rechaza, se deshace todo y la
//   respuesta es la misma para toda invitación que no sirve, tenga o no cuenta el correo (F2).
// - Aceptar con la cuenta que ya existe: exige una sesión vigente y no `pendiente`; no toca su contraseña ni su factor.
// El freno de aceptar (`invitacion`) cuenta solo las que no sirven: el intento se devuelve al aceptar.
import { normalizarCorreo } from '@labden/contratos';
import { ErrorNegocio } from '@labden/servidor';
import type { ColaDeCalculo } from '../contrasenas/cola-de-calculo.ts';
import type { RevisionDeFiltradas } from '../contrasenas/filtradas.ts';
import { revisarNueva, revisarRegla } from '../contrasenas/nueva-contrasena.ts';
import { enTransaccion, type GrupoDeConexiones } from '../datos/transaccion.ts';
import { devolverOrigen } from '../freno/freno.repositorio.ts';
import type { FrenoDeOrigen } from '../freno/freno.servicio.ts';
import { codigoDe, type crearApoyoDeSesion } from '../sesion/presentada.ts';
import { hashDeToken, nuevoTokenDeSesion } from '../sesion/sesion.logica.ts';
import {
  borrarSesion,
  insertarRenovacion,
  insertarSesion,
  registrarEvento,
  sesionActiva,
} from '../sesion/sesion.repositorio.ts';
import type { PuertoContrasenas } from '../sesion/sesion.servicio.ts';
import { aceptarInvitacion, crearCuentaSiNoExiste, verInvitacion } from './invitacion.repositorio.ts';

export const MENSAJE_INVITACION_INVALIDA = 'Esta invitación ya no sirve. Pide que te envíen una nueva.';
/** Las cabeceras de la ruta van en el propio error: lo responde el manejador central (prueba 65). */
export const errorInvitacionInvalida = () =>
  new ErrorNegocio('INVITACION_INVALIDA', MENSAJE_INVITACION_INVALIDA, 404, {
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  });

/**
 * Lo que la base responde cuando la invitación no sirve: P0002 (`aceptar_invitacion`), 23514 (el correo equivale al de
 * rescate, LAB-013 b) y 23505 (dos personas nuevas con el mismo correo a la vez).
 */
const NO_SIRVE = new Set(['P0002', '23514', '23505']);

export interface DependenciasInvitacion {
  grupo: GrupoDeConexiones;
  freno: FrenoDeOrigen;
  cola: ColaDeCalculo;
  contrasenas: PuertoContrasenas;
  filtradas: RevisionDeFiltradas;
  apoyo: ReturnType<typeof crearApoyoDeSesion>;
}

export function crearServicioDeInvitacion(d: DependenciasInvitacion) {
  const traducir = (e: unknown): never => {
    const codigo = codigoDe(e);
    if (codigo !== undefined && NO_SIRVE.has(codigo)) throw errorInvitacionInvalida();
    throw e;
  };

  return {
    /** D-P5-14: el nombre del laboratorio si la invitación sirve. */
    async ver(entrada: { token: string; origen: string; senal?: AbortSignal }): Promise<string> {
      const clave = await d.freno.reservar('ver_invitacion', entrada.origen, entrada.senal);
      const nombre = await enTransaccion(d.grupo, async (e) => {
        const n = await verInvitacion(e, hashDeToken(entrada.token));
        await devolverOrigen(e, 'ver_invitacion', clave, n === null ? 0 : 1);
        return n;
      });
      if (nombre === null) throw errorInvitacionInvalida();
      return nombre;
    },

    /** Persona nueva: crea la cuenta, la credencial, la relación y la sesión, o nada. Devuelve el token de sesión. */
    async aceptarNueva(entrada: {
      token: string;
      correo: string;
      nombre: string;
      contrasena: string;
      origen: string;
      senal?: AbortSignal;
    }): Promise<string> {
      const correo = normalizarCorreo(entrada.correo);
      // La regla local, barata, responde 400 antes de todo; la consulta de filtradas sale a internet y va después del
      // freno por origen (M1, revisor-seguridad, 2026-12-15).
      revisarRegla(entrada.contrasena, { correo });
      const clave = await d.freno.reservar('invitacion', entrada.origen, entrada.senal);
      const nueva = await revisarNueva(entrada.contrasena, { correo }, d.filtradas);
      const soltar = await d.cola.tomar(entrada.origen);
      let calculado: string;
      try {
        calculado = await d.contrasenas.hashear(nueva.texto);
      } finally {
        soltar();
      }
      const intermedio = nuevoTokenDeSesion();
      const final = nuevoTokenDeSesion();
      try {
        await enTransaccion(d.grupo, async (e) => {
          // M2 (revisor-seguridad, 2026-12-15): con una invitación que no sirve no se intenta crear la cuenta, así el
          // correo del cuerpo no cambia el trabajo de la base. `aceptar_invitacion` vuelve a decidir con la fila bloqueada.
          if ((await verInvitacion(e, hashDeToken(entrada.token))) === null) throw errorInvitacionInvalida();
          const persona = await crearCuentaSiNoExiste(e, { correo, nombre: entrada.nombre.trim(), hash: calculado });
          const laboratorio = await aceptarInvitacion(e, hashDeToken(entrada.token), persona);
          if (!persona) throw new Error('aceptar_invitacion aceptó sin persona');
          await insertarSesion(e, { tokenHash: hashDeToken(intermedio), persona, estado: 'sin_factor' });
          await insertarRenovacion(e, hashDeToken(final), hashDeToken(intermedio), { tipo: 'otro', id: laboratorio });
          await borrarSesion(e, hashDeToken(intermedio));
          await registrarEvento(e, persona, 'entrada');
          if (nueva.sinRevision) await registrarEvento(e, persona, 'contrasena_sin_revision_de_filtradas');
          await devolverOrigen(e, 'invitacion', clave);
        });
      } catch (e) {
        traducir(e);
      }
      return final;
    },

    /** Cuenta que ya existe (ACC-051): con su sesión; no toca su contraseña ni su factor. */
    async aceptarConSesion(entrada: {
      sesion: string | null;
      token: string;
      origen: string;
      senal?: AbortSignal;
    }): Promise<void> {
      const clave = await d.freno.reservar('invitacion', entrada.origen, entrada.senal);
      try {
        await d.apoyo.conPresentada(entrada.sesion, false, async (e, p) => {
          const activa = await sesionActiva(e);
          if (activa?.modo !== 'normal') return { tipo: 'sin_sesion', reutilizada: false };
          await aceptarInvitacion(e, hashDeToken(entrada.token), p.personaId);
          await devolverOrigen(e, 'invitacion', clave);
          return { tipo: 'ok', valor: undefined };
        });
      } catch (e) {
        traducir(e);
      }
    },
  };
}

export type ServicioDeInvitacion = ReturnType<typeof crearServicioDeInvitacion>;
