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

  constructor(codigo: string, mensaje: string, status: ContentfulStatusCode) {
    super(mensaje);
    this.codigo = codigo;
    this.status = status;
  }
}

export const MENSAJE_ERROR_INTERNO = 'Ocurrió un error inesperado. Intenta de nuevo más tarde.';
export const MENSAJE_NO_ENCONTRADO = 'No encontrado.';
export const MENSAJE_PROHIBIDO = 'No tienes permiso para esta acción.';

export const errorProhibido = () => new ErrorNegocio('PROHIBIDO', MENSAJE_PROHIBIDO, 403);

function respuesta(c: Context, codigo: string, mensaje: string, status: ContentfulStatusCode) {
  return c.json({ error: { codigo, mensaje } }, status);
}

export function crearManejadorErrores(registro: Registro) {
  return (err: Error, c: Context) => {
    if (err instanceof ErrorNegocio) {
      if (err.status >= 500) registro.error(`error de negocio ${err.codigo}`);
      return respuesta(c, err.codigo, err.message, err.status);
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
