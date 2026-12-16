// Servicio de sesión de apps/auth (plan de P5, T4 a T8, T12 y T6b; ADR-0008 §1 a §3; ADR-0005; GEN-006, GEN-032,
// GEN-033, GEN-041, GEN-042, GEN-120; D-P5-2, D-P5-3, D-P5-10 y D-P5-13 de David, 2026-12-13).
// Orden de entrar: (1) lugar en la cola de cálculo; (2) transacción de reserva: origen, cuenta y la cuenta con su
// credencial; (3) si el origen pasó del tope y le toca esperar su turno, se revisan los topes de espera antes de
// confirmar, se suelta el lugar y la conexión, se duerme y al despertar se vuelve a pedir lugar (sin lugar: 503 y el
// intento se devuelve); (4) Argon2id fuera de toda transacción, contra el hash de relleno si la cuenta no puede entrar;
// (5) si falla: 401 y el evento se escribe fuera de la respuesta; si acierta: una transacción que reinicia el freno,
// rehace el hash si hace falta, abre la sesión y registra la entrada.
// Orden único de candados (B1, auditor-fable, 2026-12-15): toda transacción que toca sesiones o la credencial de una
// persona ya existente bloquea primero su fila de `labden.cuentas` (`bloquearCuenta`, `bloquearCuentaDelToken`).
// Renovar y elegir laboratorio toman la fila presentada con `FOR UPDATE` y no aceptan una fila retirada, ni dentro de
// la gracia (D-P5-13). Un identificador retirado fuera de la gracia en una ruta con cookie responde 401 como sin sesión
// y cierra todo lo de la persona fuera de la respuesta (F5, GEN-042). Salir borra la cadena; salir de todos lados, todas
// las sesiones de la persona.
import { normalizarCorreo } from '@labden/contratos';
import type { ErrorNegocio, Registro } from '@labden/servidor';
import type { ResultadoVerificacion } from '../contrasenas/contrasenas.logica.ts';
import { errorServicioSaturado, type ColaDeCalculo } from '../contrasenas/cola-de-calculo.ts';
import { enTransaccion, type GrupoDeConexiones } from '../datos/transaccion.ts';
import { ErrorEsperaCancelada, type Espera, type LugarDeEspera } from '../freno/espera.ts';
import { claveDeCuenta, claveDeOrigen } from '../freno/freno.logica.ts';
import {
  ACCION_ENTRAR,
  devolverIntento,
  reiniciarTrasAcierto,
  reservarCuenta,
  reservarOrigen,
} from '../freno/freno.repositorio.ts';
import { codigoDe, crearApoyoDeSesion } from './presentada.ts';
import {
  errorCredencialesInvalidas,
  errorDemasiadosIntentos,
  hashDeToken,
  nuevoTokenDeSesion,
  MENSAJE_BASE_CUENTA_INACTIVA,
  MENSAJE_BASE_TOPE_DE_PENDIENTES,
  SEGUNDOS_TRAS_PENDIENTES,
  siguienteTrasEntrar,
  type SiguientePaso,
} from './sesion.logica.ts';
import {
  actualizarHash,
  bloquearCuenta,
  borrarCadena,
  borrarSesion,
  borrarSesionesDePersona,
  buscarCuentaParaEntrar,
  credencialSigue,
  insertarRenovacion,
  insertarSesion,
  misLaboratorios,
  registrarEvento,
  retirarSesion,
  sesionActiva,
  tieneFactor,
  type CuentaParaEntrar,
  type LaboratorioDeLaPersona,
} from './sesion.repositorio.ts';

export interface PuertoContrasenas {
  hashear(texto: string): Promise<string>;
  verificar(texto: string, guardado: string | null, origen: string): Promise<ResultadoVerificacion>;
}

export type { FueraDeLaRespuesta } from './presentada.ts';
import type { FueraDeLaRespuesta } from './presentada.ts';

export interface DependenciasSesion {
  grupo: GrupoDeConexiones;
  llaveFreno: Buffer;
  turno: { intervaloMs: number; retrasoMaximoMs: number };
  cola: ColaDeCalculo;
  espera: Espera;
  contrasenas: PuertoContrasenas;
  fueraDeLaRespuesta: FueraDeLaRespuesta;
  registro: Registro;
}

export interface ResultadoEntrar {
  token: string;
  siguiente: SiguientePaso;
  laboratorios?: LaboratorioDeLaPersona[];
}

/** La regla de la base que rechazó (23514 lo usan varias reglas de `validar_sesion`; se distinguen por su texto). */
const reglaDe = (e: unknown) => (codigoDe(e) === '23514' && e instanceof Error ? e.message : undefined);

type Reserva =
  | { tipo: 'rechazada'; error: ErrorNegocio }
  | { tipo: 'reservada'; esperaMs: number; cuenta: CuentaParaEntrar | undefined; lugar: LugarDeEspera | null };

export function crearServicioDeSesion(d: DependenciasSesion) {
  const { evento, conPresentada } = crearApoyoDeSesion(d);

  async function reservar(origen: string, origenClave: Buffer, cuentaClave: Buffer, correo: string): Promise<Reserva> {
    let apartado: LugarDeEspera | null = null;
    try {
      return await enTransaccion<Reserva>(
        d.grupo,
        async (e) => {
          const o = await reservarOrigen(e, ACCION_ENTRAR, origenClave, d.turno);
          if (o.tipo === 'sin_turno') return { tipo: 'rechazada', error: errorDemasiadosIntentos(o.segundos) };
          const c = await reservarCuenta(e, cuentaClave);
          if (c.tipo === 'en_espera') return { tipo: 'rechazada', error: errorDemasiadosIntentos(c.segundos) };
          const cuenta = await buscarCuentaParaEntrar(e, correo);
          if (o.esperaMs <= 0) return { tipo: 'reservada', esperaMs: 0, cuenta, lugar: null };
          // T6b: los topes de espera se revisan antes de confirmar; un rechazo deshace la reserva entera.
          apartado = d.espera.apartar(origen);
          if (apartado.tipo === 'cupo_lleno') {
            return { tipo: 'rechazada', error: errorDemasiadosIntentos(d.turno.intervaloMs / 1000) };
          }
          if (apartado.tipo === 'tope_lleno') {
            return { tipo: 'rechazada', error: errorServicioSaturado(Math.ceil(d.turno.intervaloMs / 1000)) };
          }
          return { tipo: 'reservada', esperaMs: o.esperaMs, cuenta, lugar: apartado };
        },
        { confirmar: (r) => r.tipo === 'reservada' },
      );
    } catch (e) {
      // Recuperación: si la reserva no se confirmó, el lugar de espera apartado se suelta y el error sigue.
      const lugar = apartado as LugarDeEspera | null;
      if (lugar?.tipo === 'tomado') lugar.soltar();
      throw e;
    }
  }

  async function abrirSesion(
    cuenta: CuentaParaEntrar,
    origenClave: Buffer,
    cuentaClave: Buffer,
    verificado: string,
    rehecho: { anterior: string; nuevo: string } | null,
  ): Promise<ResultadoEntrar> {
    const token = nuevoTokenDeSesion();
    const credencial = { cambio: false };
    try {
      return await enTransaccion(
        d.grupo,
        async (e) => {
          // B1: la cuenta antes que la credencial y las sesiones (orden único de candados).
          await bloquearCuenta(e, cuenta.id);
          // ADR-0008 §2.1: si la contraseña cambió desde que se leyó, la que se verificó ya no vale.
          if (!(await credencialSigue(e, cuenta.id, verificado))) {
            credencial.cambio = true;
            throw errorCredencialesInvalidas();
          }
          await reiniciarTrasAcierto(e, origenClave, cuentaClave);
          if (rehecho) await actualizarHash(e, cuenta.id, rehecho.anterior, rehecho.nuevo);
          const conFactor = await tieneFactor(e, cuenta.id);
          await insertarSesion(e, {
            tokenHash: hashDeToken(token),
            persona: cuenta.id,
            estado: conFactor ? 'pendiente' : 'sin_factor',
          });
          await registrarEvento(e, cuenta.id, 'entrada');
          if (conFactor) return { token, siguiente: siguienteTrasEntrar(true, 0) };
          const laboratorios = await misLaboratorios(e);
          const siguiente = siguienteTrasEntrar(false, laboratorios.length);
          const [unico] = laboratorios;
          if (siguiente === 'listo' && unico) {
            // La fila intermedia nunca salió del servidor: se renueva con el laboratorio y se borra.
            const final = nuevoTokenDeSesion();
            await insertarRenovacion(e, hashDeToken(final), hashDeToken(token), { tipo: 'otro', id: unico.id });
            await borrarSesion(e, hashDeToken(token));
            return { token: final, siguiente };
          }
          return siguiente === 'elegir_laboratorio' ? { token, siguiente, laboratorios } : { token, siguiente };
        },
        { token },
      );
    } catch (e) {
      // F9: la sexta fila pendiente viva la rechaza la base; responde como un intento frenado. Una cuenta desactivada
      // mientras se calculaba responde como credencial inválida (GEN-032), igual que si ya lo estuviera al entrar.
      // David, 2026-12-14: el intento con una contraseña que cambió mientras se calculaba deja `entrada_fallida`.
      if (credencial.cambio) evento(cuenta.id, 'entrada_fallida');
      const regla = reglaDe(e);
      if (regla === MENSAJE_BASE_TOPE_DE_PENDIENTES) throw errorDemasiadosIntentos(SEGUNDOS_TRAS_PENDIENTES);
      if (regla === MENSAJE_BASE_CUENTA_INACTIVA) throw errorCredencialesInvalidas();
      throw e;
    }
  }

  return {
    async entrar(entrada: {
      correo: string;
      contrasena: string;
      origen: string;
      senal?: AbortSignal;
    }): Promise<ResultadoEntrar> {
      const correo = normalizarCorreo(entrada.correo);
      const origenClave = claveDeOrigen(entrada.origen, d.llaveFreno);
      const cuentaClave = claveDeCuenta(correo, d.llaveFreno);
      let soltarLugar = await d.cola.tomar(entrada.origen);
      let verificacion: ResultadoVerificacion;
      let cuenta: CuentaParaEntrar | undefined;
      let rehecho: { anterior: string; nuevo: string } | null = null;
      try {
        const reserva = await reservar(entrada.origen, origenClave, cuentaClave, correo);
        if (reserva.tipo === 'rechazada') throw reserva.error;
        cuenta = reserva.cuenta;
        if (reserva.lugar?.tipo === 'tomado') {
          // Duerme sin lugar en la cola y sin conexión (T6b); al despertar vuelve a pedir lugar.
          soltarLugar();
          // Recuperación: si la petición se cancela mientras duerme o no hay lugar al despertar, el intento no se
          // evaluó y se devuelve; el error sigue (cancelada: el cliente ya no escucha; se responde como saturado).
          try {
            await reserva.lugar.dormir(reserva.esperaMs, entrada.senal);
            soltarLugar = await d.cola.tomar(entrada.origen);
          } catch (e) {
            soltarLugar = () => undefined;
            await enTransaccion(d.grupo, (ej) => devolverIntento(ej, origenClave, cuentaClave));
            if (e instanceof ErrorEsperaCancelada) throw errorServicioSaturado(Math.ceil(d.turno.intervaloMs / 1000));
            throw e;
          }
        }
        const puede = cuenta?.activa === true && cuenta.origen === 'nueva' ? cuenta.hash : null;
        verificacion = await d.contrasenas.verificar(entrada.contrasena, puede, entrada.origen);
        // Rehacer el hash cuenta como un cálculo más: corre con el mismo lugar de la cola (T4).
        if (verificacion.tipo === 'valida' && verificacion.rehacer && puede) {
          rehecho = { anterior: puede, nuevo: await d.contrasenas.hashear(entrada.contrasena) };
        }
      } finally {
        soltarLugar();
      }
      if (verificacion.tipo === 'invalida' || !cuenta?.hash) {
        if (cuenta) evento(cuenta.id, 'entrada_fallida');
        throw errorCredencialesInvalidas();
      }
      return abrirSesion(cuenta, origenClave, cuentaClave, cuenta.hash, rehecho);
    },

    /** D-P5-3: los laboratorios con relación activa de la persona de la sesión. */
    laboratorios(token: string | null): Promise<LaboratorioDeLaPersona[]> {
      return conPresentada(token, false, async (e) => {
        const activa = await sesionActiva(e);
        if (activa?.modo !== 'normal') return { tipo: 'sin_sesion', reutilizada: false };
        return { tipo: 'ok', valor: await misLaboratorios(e) };
      });
    },

    elegirLaboratorio(token: string | null, laboratorioId: string): Promise<string> {
      return conPresentada(token, false, async (e, p) => {
        const activa = await sesionActiva(e);
        if (activa?.modo !== 'normal') return { tipo: 'sin_sesion', reutilizada: false };
        const laboratorios = await misLaboratorios(e);
        if (!laboratorios.some((l) => l.id === laboratorioId)) return { tipo: 'no_encontrado' };
        const nuevo = nuevoTokenDeSesion();
        await insertarRenovacion(e, hashDeToken(nuevo), p.hash, { tipo: 'otro', id: laboratorioId });
        await retirarSesion(e, p.hash);
        return { tipo: 'ok', valor: nuevo };
      });
    },

    renovar(token: string | null): Promise<string> {
      return conPresentada(token, false, async (e, p) => {
        if (!(await sesionActiva(e))) return { tipo: 'sin_sesion', reutilizada: false };
        const nuevo = nuevoTokenDeSesion();
        await insertarRenovacion(e, hashDeToken(nuevo), p.hash, { tipo: 'mismo' });
        await retirarSesion(e, p.hash);
        return { tipo: 'ok', valor: nuevo };
      });
    },

    salir(token: string | null): Promise<void> {
      return conPresentada(token, true, async (e, p) => {
        await borrarCadena(e, p.cadenaId);
        await registrarEvento(e, p.personaId, 'salida');
        return { tipo: 'ok', valor: undefined };
      });
    },

    salirDeTodos(token: string | null): Promise<void> {
      return conPresentada(token, true, async (e, p) => {
        if (!(await sesionActiva(e))) return { tipo: 'sin_sesion', reutilizada: false };
        await borrarSesionesDePersona(e, p.personaId);
        await registrarEvento(e, p.personaId, 'salida_de_todos');
        return { tipo: 'ok', valor: undefined };
      });
    },
  };
}

export type ServicioDeSesion = ReturnType<typeof crearServicioDeSesion>;
