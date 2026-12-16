// Recuperar la contraseña, canjear el enlace y cambiar la propia contraseña (plan de P5, T12b, T12c, T13 y T15;
// ADR-0008 §4; GEN-032, GEN-033 b, GEN-034, GEN-036, GEN-040; ACC-011, ACC-012, ACC-041; F3, F7 y P4).
// - Recuperar: la respuesta sale después de reservar el freno por origen (igual exista o no la cuenta). Después de
//   responder, una transacción corta bloquea la cuenta, comprueba el tope de un correo cada 5 minutos y **guarda el
//   pedido** en la bandeja (P5c, sección 24.1; D-P5-15 opción A, David 2026-12-16); el enlace se emite y el correo sale
//   después, sin transacción abierta (`correo/correo.servicio.ts`). Si el correo no sale, el enlace de ese intento no
//   sirve y no queda evento.
// - Canjear: primero se lee el enlace sin consumirlo, se revisa la contraseña (regla y filtradas) y se calcula
//   Argon2id fuera de toda transacción; después, en una sola transacción, se consume el enlace, se escribe la
//   credencial, se cierran todas las sesiones, se reinicia el freno de la cuenta y se anotan los eventos (F7). Una
//   contraseña rechazada no consume el enlace. No crea sesión: hay que entrar.
// - Cambiar la propia: exige la actual, con un contador de fallos **por sesión** (la cadena), no el de la cuenta;
//   cierra las demás sesiones y renueva el identificador de la actual (GEN-014).
// El correo nunca se registra: ni su destinatario ni su texto (D7). La bandeja guarda el estado técnico del envío, sin
// contenido; no se declara cumplido NOT-011, que es del módulo NOT (David, 2026-12-15).
import { normalizarCorreo } from '@labden/contratos';
import { ErrorNegocio } from '@labden/servidor';
import type { ColaDeCalculo } from '../contrasenas/cola-de-calculo.ts';
import type { BandejaDeCorreos } from '../correo/correo.servicio.ts';
import type { RevisionDeFiltradas } from '../contrasenas/filtradas.ts';
import { revisarNueva } from '../contrasenas/nueva-contrasena.ts';
import { enTransaccion, type GrupoDeConexiones } from '../datos/transaccion.ts';
import { claveDeCuenta, claveDeSesion } from '../freno/freno.logica.ts';
import {
  devolverOrigen,
  devolverReservaDeSesion,
  reiniciarCuenta,
  reservarCuenta,
} from '../freno/freno.repositorio.ts';
import type { FrenoDeOrigen } from '../freno/freno.servicio.ts';
import type { crearApoyoDeSesion } from '../sesion/presentada.ts';
import {
  errorCredencialesInvalidas,
  errorDemasiadosIntentos,
  hashDeToken,
  nuevoTokenDeSesion,
} from '../sesion/sesion.logica.ts';
import {
  bloquearCuenta,
  borrarSesionesDePersona,
  credencialSigue,
  insertarRenovacion,
  registrarEvento,
  retirarSesion,
  sesionActiva,
} from '../sesion/sesion.repositorio.ts';
import type { PuertoContrasenas } from '../sesion/sesion.servicio.ts';
import {
  borrarOtrasSesiones,
  consumirRecuperacion,
  credencialParaCambiar,
  fijarCredencial,
  leerRecuperacion,
  recuperacionReciente,
  tomarCuentaActiva,
} from './cuenta.repositorio.ts';

export const MENSAJE_ENLACE_INVALIDO = 'Este enlace ya no sirve. Pide uno nuevo.';
export const errorEnlaceInvalido = () => new ErrorNegocio('ENLACE_INVALIDO', MENSAJE_ENLACE_INVALIDO, 400);

export interface DependenciasCuenta {
  grupo: GrupoDeConexiones;
  llaveFreno: Buffer;
  freno: FrenoDeOrigen;
  cola: ColaDeCalculo;
  contrasenas: PuertoContrasenas;
  filtradas: RevisionDeFiltradas;
  /** La bandeja de correos de cuenta (P5c, 24.1). */
  bandeja: BandejaDeCorreos;
  apoyo: ReturnType<typeof crearApoyoDeSesion>;
}

/** Calcula Argon2id con un lugar de la cola, fuera de toda transacción (T4, T12c). */
async function calcular(d: DependenciasCuenta, origen: string, texto: string): Promise<string> {
  const soltar = await d.cola.tomar(origen);
  try {
    return await d.contrasenas.hashear(texto);
  } finally {
    soltar();
  }
}

export function crearServicioDeCuenta(d: DependenciasCuenta) {
  const { fuera, conPresentada } = d.apoyo;

  return {
    /** GEN-032, GEN-036: responde lo mismo exista o no la cuenta; todo lo demás va después de responder. */
    async recuperar(entrada: { correo: string; origen: string; senal?: AbortSignal }): Promise<void> {
      const correo = normalizarCorreo(entrada.correo);
      await d.freno.reservar('recuperar', entrada.origen, entrada.senal);
      fuera('correo de recuperación', async () => {
        const pedido = await enTransaccion(d.grupo, async (e) => {
          const cuenta = await tomarCuentaActiva(e, correo);
          if (!cuenta || (await recuperacionReciente(e, cuenta.id))) return null;
          return d.bandeja.pedir(e, cuenta.id);
        });
        // El camino rápido, ya sin transacción abierta; si no queda lugar, lo manda el vaciado.
        if (pedido) await d.bandeja.atender(pedido);
      });
    },

    /** T12c y F7: fija la contraseña con el enlace en una sola operación; no crea sesión. */
    async canjear(entrada: { token: string; contrasena: string; origen: string; senal?: AbortSignal }): Promise<void> {
      const origenClave = await d.freno.reservar('canjear', entrada.origen, entrada.senal);
      const hash = hashDeToken(entrada.token);
      const cuenta = await enTransaccion(d.grupo, (e) => leerRecuperacion(e, hash));
      if (!cuenta) throw errorEnlaceInvalido();
      const nueva = await revisarNueva(entrada.contrasena, { correo: cuenta.correo }, d.filtradas);
      const calculado = await calcular(d, entrada.origen, nueva.texto);
      const hecho = await enTransaccion(
        d.grupo,
        async (e) => {
          // B1: la cuenta antes que el enlace, la credencial y las sesiones (orden único de candados).
          await bloquearCuenta(e, cuenta.id);
          if (!(await consumirRecuperacion(e, hash, cuenta.id))) return false;
          await fijarCredencial(e, cuenta.id, calculado);
          await borrarSesionesDePersona(e, cuenta.id);
          await reiniciarCuenta(e, claveDeCuenta(cuenta.correo, d.llaveFreno));
          await registrarEvento(e, cuenta.id, 'enlace_usado');
          await registrarEvento(e, cuenta.id, 'contrasena_recuperada');
          if (nueva.sinRevision) await registrarEvento(e, cuenta.id, 'contrasena_sin_revision_de_filtradas');
          await devolverOrigen(e, 'canjear', origenClave);
          return true;
        },
        { confirmar: (r) => r },
      );
      if (!hecho) throw errorEnlaceInvalido();
    },

    /** GEN-040, ACC-011: exige la actual; devuelve el identificador renovado de la sesión. */
    async cambiar(entrada: { token: string | null; actual: string; nueva: string; origen: string }): Promise<string> {
      type Leida =
        | { tipo: 'frenada'; segundos: number }
        | {
            tipo: 'leida';
            persona: string;
            cadena: string;
            correo: string;
            hash: string | null;
            esperaHasta: string | null;
          };
      // Primero la sesión y su reserva, después la cola (excepción a ADR-0008 §3, punto 4, solo para cambiar: David,
      // 2026-12-16; plan de P5, 24.4). Una cookie que no sirve responde 401 sin ocupar un lugar de su dirección; un 503
      // por falta de lugar devuelve entera la reserva, así que no cuenta contra la sesión (recomendación 4 de Fable).
      const leida = await conPresentada<Leida>(entrada.token, false, async (e, p) => {
        const activa = await sesionActiva(e);
        if (activa?.modo !== 'normal') return { tipo: 'sin_sesion', reutilizada: false };
        const r = await reservarCuenta(e, claveDeSesion(p.cadenaId, d.llaveFreno), 'cambiar_contrasena', 'sesion');
        if (r.tipo === 'en_espera') return { tipo: 'ok', valor: { tipo: 'frenada', segundos: r.segundos } };
        const c = await credencialParaCambiar(e, p.personaId);
        return {
          tipo: 'ok',
          valor: {
            tipo: 'leida',
            persona: p.personaId,
            cadena: p.cadenaId,
            correo: c.correo,
            hash: c.hash,
            esperaHasta: r.esperaHasta,
          },
        };
      });
      if (leida.tipo === 'frenada') throw errorDemasiadosIntentos(leida.segundos);
      const claveSesion = claveDeSesion(leida.cadena, d.llaveFreno);
      let soltar: () => void;
      try {
        soltar = await d.cola.tomar(entrada.origen);
      } catch (e) {
        // Recuperación: sin lugar no se evaluó nada; la reserva se devuelve y el 503 sigue.
        await enTransaccion(d.grupo, (ej) => devolverReservaDeSesion(ej, claveSesion, leida));
        throw e;
      }
      let anterior: string;
      let calculado: string;
      let sinRevision: boolean;
      try {
        const v = await d.contrasenas.verificar(entrada.actual, leida.hash, entrada.origen);
        if (v.tipo === 'invalida' || !leida.hash) throw errorCredencialesInvalidas();
        anterior = leida.hash;
        let nueva;
        try {
          nueva = await revisarNueva(entrada.nueva, { correo: leida.correo }, d.filtradas);
        } catch (e) {
          // Recuperación: la actual era correcta; el fallo es de la nueva y no cuenta contra la sesión. El error sigue.
          await enTransaccion(d.grupo, (ej) => reiniciarCuenta(ej, claveSesion, 'cambiar_contrasena', 'sesion'));
          throw e;
        }
        sinRevision = nueva.sinRevision;
        calculado = await d.contrasenas.hashear(nueva.texto);
      } finally {
        soltar();
      }
      return conPresentada(entrada.token, false, async (e, p) => {
        if (!(await sesionActiva(e))) return { tipo: 'sin_sesion', reutilizada: false };
        // ADR-0008 §2.1: si la contraseña cambió mientras se calculaba, la actual que se verificó ya no vale.
        if (!(await credencialSigue(e, p.personaId, anterior))) throw errorCredencialesInvalidas();
        await fijarCredencial(e, p.personaId, calculado);
        await borrarOtrasSesiones(e, p.personaId, p.cadenaId);
        const nuevo = nuevoTokenDeSesion();
        await insertarRenovacion(e, hashDeToken(nuevo), p.hash, { tipo: 'mismo' });
        await retirarSesion(e, p.hash);
        await reiniciarCuenta(e, claveSesion, 'cambiar_contrasena', 'sesion');
        await registrarEvento(e, p.personaId, 'contrasena_cambiada');
        if (sinRevision) await registrarEvento(e, p.personaId, 'contrasena_sin_revision_de_filtradas');
        return { tipo: 'ok', valor: nuevo };
      });
    },
  };
}

export type ServicioDeCuenta = ReturnType<typeof crearServicioDeCuenta>;
