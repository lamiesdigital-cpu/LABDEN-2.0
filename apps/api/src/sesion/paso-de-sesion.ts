// Paso de sesión de las rutas con permiso (plan de P4, T1; GEN-014, GEN-016, GEN-042, GEN-045; ADR-0002).
// Regla: dos transacciones por petición, solo en rutas con permiso (las públicas no llegan aquí):
// 1. Corta: fija el token, comprueba que hay sesión con `modo_actual()`, mueve el último uso con `tocar_sesion()` y
//    confirma enseguida, para que el bloqueo de la fila de `sesiones` no dure toda la petición (Fable, condición 3). Sin
//    sesión, pregunta por `sesion_retirada()`, cierra y responde 401; si estaba retirada, encola el aviso después de
//    devolver la conexión y sin esperarlo (D-P4-1).
// 2. De la petición: vuelve a fijar el token y a comprobar la sesión (si se fue entre los dos pasos, 401 y no 403),
//    consulta cada permiso, ata el ejecutor y llama al manejador. Confirma solo si `c.error` está vacío y el status es
//    menor que 400: Hono atrapa el error del manejador y no lo relanza (las dos auditorías, condición 2).
// Orden de GEN-016: sin sesión, 401; sin permiso, 403; ajeno o inexistente, 404 (lo decide la seguridad por filas).
// Si la base no responde antes del manejador, 503 sin detalles y el manejador no corre (GEN-045, T7). Si falla el COMMIT
// después del manejador, el error sigue hasta el manejador central: la respuesta es un error, nunca el 200 (prueba 21).
import type { Context } from 'hono';
import {
  ErrorNegocio,
  errorProhibido,
  errorServicioNoDisponible,
  errorSinSesion,
  type PasoProtegido,
  type Registro,
} from '@labden/servidor';
import { conSesion, type GrupoDeConexiones } from '../datos/con-sesion.ts';
import { atarEjecutor } from '../datos/ejecutor-de-peticion.ts';
import { tienePermiso } from '../permisos/verificador.ts';
import type { Despachador } from './aviso-de-reutilizacion.ts';
import { leerToken } from './cookie.ts';
import { haySesion, sesionRetirada, tocarSesion } from './sesion.repositorio.ts';

export interface OpcionesPasoDeSesion {
  grupo: GrupoDeConexiones;
  despachador: Despachador;
  registro: Registro;
  /** Solo para las pruebas: corre entre las dos transacciones (prueba 25). */
  entrePasos?: (() => Promise<void>) | undefined;
}

/** Un error de la base antes del manejador se vuelve 503 sin detalles; uno de negocio (401, 403) sigue como está. */
function comoServicioNoDisponible(registro: Registro, e: unknown): never {
  if (e instanceof ErrorNegocio) throw e;
  const codigo = (e as { code?: unknown } | null)?.code;
  registro.error('la base no respondió al resolver la sesión', {
    tipo: e instanceof Error ? e.name : typeof e,
    codigo: typeof codigo === 'string' ? codigo : undefined,
  });
  throw errorServicioNoDisponible();
}

export function crearPasoDeSesion(o: OpcionesPasoDeSesion): PasoProtegido {
  return async (c: Context, permisos, siguiente) => {
    const token = leerToken(c);
    if (token === null) throw errorSinSesion();

    // Paso 1: transacción corta de sesión.
    let estado: 'valida' | 'sin_sesion' | 'retirada';
    try {
      estado = await conSesion(o.grupo, token, async (ejecutor) => {
        if (await haySesion(ejecutor)) {
          await tocarSesion(ejecutor);
          return 'valida' as const;
        }
        return (await sesionRetirada(ejecutor)) ? ('retirada' as const) : ('sin_sesion' as const);
      });
    } catch (e) {
      comoServicioNoDisponible(o.registro, e);
    }
    if (estado !== 'valida') {
      // La conexión ya volvió al grupo: el aviso sale fuera de la transacción y la respuesta no lo espera (D-P4-1).
      if (estado === 'retirada') o.despachador.encolar(token);
      throw errorSinSesion();
    }

    await o.entrePasos?.();

    // Paso 2: transacción de la petición.
    // Objeto y no variable suelta: la marca se cambia dentro del trabajo y se lee en el catch.
    const marca = { manejadorCorrio: false };
    try {
      await conSesion(
        o.grupo,
        token,
        async (ejecutor) => {
          if (!(await haySesion(ejecutor))) throw errorSinSesion();
          for (const permiso of permisos) if (!(await tienePermiso(ejecutor, permiso))) throw errorProhibido();
          atarEjecutor(c, ejecutor);
          marca.manejadorCorrio = true;
          await siguiente();
        },
        // `finalized`: un manejador que no devuelve respuesta deja un 200 fabricado por Hono (auditor-fable, rec. 1).
        () => c.finalized && c.error === undefined && c.res.status < 400,
      );
    } catch (e) {
      if (marca.manejadorCorrio) throw e;
      comoServicioNoDisponible(o.registro, e);
    }
  };
}
