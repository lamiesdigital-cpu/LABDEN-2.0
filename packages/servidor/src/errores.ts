// Errores de negocio y manejador central (docs/reglas/estilo.md, reglas 10 a 13; David, 2026-12-10).
// Regla: las rutas no arman respuestas de error. Todo error llega aquí, que decide el status y responde siempre
// { error: { codigo, mensaje } }. Un error de cliente (<500) conserva su status; cualquier otro responde 500 sin
// detalles. Al registrar, nunca se escribe el mensaje crudo de un error desconocido (puede traer la consulta o sus
// valores): solo su nombre y su código, y pasa por el borrado de datos personales.
import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { Registro } from './registro.ts';

export class ErrorNegocio extends Error {
  override readonly name = 'ErrorNegocio';
  readonly codigo: string;
  readonly status: ContentfulStatusCode;
  /** Cabeceras que acompañan la respuesta (por ejemplo `Retry-After` en 429 y 503; plan de P5, T4 y T6). */
  readonly cabeceras: Readonly<Record<string, string>>;

  constructor(
    codigo: string,
    mensaje: string,
    status: ContentfulStatusCode,
    cabeceras: Readonly<Record<string, string>> = {},
  ) {
    super(mensaje);
    this.codigo = codigo;
    this.status = status;
    this.cabeceras = cabeceras;
  }
}

export const MENSAJE_ERROR_INTERNO = 'Ocurrió un error inesperado. Intenta de nuevo más tarde.';
export const MENSAJE_NO_ENCONTRADO = 'No encontrado.';
export const MENSAJE_PROHIBIDO = 'No tienes permiso para esta acción.';

export const errorProhibido = () => new ErrorNegocio('PROHIBIDO', MENSAJE_PROHIBIDO, 403);

// Plan de P4, T6 y T7: sin sesión válida el mensaje es siempre el mismo (no dice si el token era inventado, vencido o
// retirado), y si la base no responde se niega el acceso sin detalles (GEN-045).
export const MENSAJE_SIN_SESION = 'Inicia sesión para continuar.';
export const MENSAJE_SERVICIO_NO_DISPONIBLE = 'El servicio no está disponible. Intenta de nuevo en unos minutos.';

export const errorSinSesion = () => new ErrorNegocio('SIN_SESION', MENSAJE_SIN_SESION, 401);
export const errorServicioNoDisponible = () =>
  new ErrorNegocio('SERVICIO_NO_DISPONIBLE', MENSAJE_SERVICIO_NO_DISPONIBLE, 503);
/** Un recurso ajeno responde igual que uno que no existe (AGENTS.md §4): el repositorio no encuentra la fila. */
export const errorNoEncontrado = () => new ErrorNegocio('NO_ENCONTRADO', MENSAJE_NO_ENCONTRADO, 404);

function respuesta(
  c: Context,
  codigo: string,
  mensaje: string,
  status: ContentfulStatusCode,
  cabeceras: Readonly<Record<string, string>> = {},
) {
  return c.json({ error: { codigo, mensaje } }, status, { ...cabeceras });
}

export function crearManejadorErrores(registro: Registro) {
  return (err: Error, c: Context) => {
    if (err instanceof ErrorNegocio) {
      if (err.status >= 500) registro.error(`error de negocio ${err.codigo}`);
      return respuesta(c, err.codigo, err.message, err.status, err.cabeceras);
    }
    if (err instanceof HTTPException && err.status < 500) {
      return respuesta(c, 'SOLICITUD_INVALIDA', 'La solicitud no es válida.', err.status);
    }
    const codigo = (err as { code?: unknown }).code;
    registro.error('error no controlado', { tipo: err.name, codigo: typeof codigo === 'string' ? codigo : undefined });
    return respuesta(c, 'ERROR_INTERNO', MENSAJE_ERROR_INTERNO, 500);
  };
}

export function manejarNoEncontrado(c: Context) {
  return respuesta(c, 'NO_ENCONTRADO', MENSAJE_NO_ENCONTRADO, 404);
}
