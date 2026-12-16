// Armado común de una aplicación Hono de LABDEN 2.0 (API y servicio de inicio de sesión), en este orden:
// cabeceras de ADR-0007, antifalsificación (GEN-043), registro de permisos por ruta (GEN-015) y manejador central de
// errores (estilo reglas 10 a 13). Trae la ruta pública de salud.
// Rutas internas (plan de P5, T18): antes de la antifalsificación, una petición a una ruta `INTERNA` necesita la
// identidad del servicio que llama (`identidadInterna`); sin ella, 401 y nada más corre. Con ella, la antifalsificación
// no aplica: la llamada no viene de un navegador. Sin verificador configurado, ninguna ruta interna pasa.
import { Hono, type Context } from 'hono';
import { antifalsificacion } from './antifalsificacion.ts';
import { cabecerasDeSeguridad } from './cabeceras.ts';
import { crearManejadorErrores, errorProhibido, ErrorNegocio, manejarNoEncontrado } from './errores.ts';
import {
  crearRegistroDePermisos,
  PUBLICA,
  verificadorQueNiega,
  type PasoProtegido,
  type VerificadorPermiso,
} from './permisos.ts';
import { crearRegistro, type SalidaRegistro } from './registro.ts';

export interface OpcionesAplicacion {
  /** Etiqueta del registro, en mayúsculas (`API`, `AUTH`). */
  modulo: string;
  /** Único origen desde el que se aceptan operaciones que cambian datos (ADR-0007). */
  origenPermitido: string;
  secretoAntifalsificacion: string;
  verificarPermiso?: VerificadorPermiso;
  /** Sesión y permisos de las rutas con permiso, en la base (plan de P4, T1). Si se da, manda sobre `verificarPermiso`. */
  pasoProtegido?: PasoProtegido;
  /** Dónde escribe el registro (por omisión, la consola). La etiqueta y el borrado de datos personales se aplican siempre. */
  salidaRegistro?: SalidaRegistro;
  /** Verifica la identidad del servicio que llama a una ruta interna (plan de P5, T17 y T18). */
  identidadInterna?: (c: Context) => Promise<boolean>;
}

export const MENSAJE_SIN_IDENTIDAD = 'Falta la identidad del servicio.';
export const errorSinIdentidad = () => new ErrorNegocio('SIN_IDENTIDAD', MENSAJE_SIN_IDENTIDAD, 401);

export function crearAplicacion(opciones: OpcionesAplicacion) {
  const registro = crearRegistro(opciones.modulo, opciones.salidaRegistro);
  const app = new Hono();
  const { ruta, guardia, intermedio, claseDe } = crearRegistroDePermisos(
    app,
    opciones.verificarPermiso ?? verificadorQueNiega,
    opciones.pasoProtegido,
  );
  app.use(intermedio(cabecerasDeSeguridad));
  const verificarIdentidad = opciones.identidadInterna;
  app.use(
    intermedio(async (c, siguiente) => {
      const clase = claseDe(c);
      if (clase === 'externa') {
        await siguiente();
        return;
      }
      if (!(verificarIdentidad && (await verificarIdentidad(c)))) throw errorSinIdentidad();
      if (clase === 'mixta') throw errorProhibido();
      await siguiente();
    }),
  );
  const af = antifalsificacion(opciones.origenPermitido, opciones.secretoAntifalsificacion);
  // Solo llega aquí una petición interna que ya pasó la identidad.
  app.use(intermedio((c, siguiente) => (claseDe(c) === 'interna' ? siguiente() : af(c, siguiente))));
  app.use(guardia);
  app.onError(crearManejadorErrores(registro));
  app.notFound(manejarNoEncontrado);
  ruta.get('/salud', PUBLICA, (c) => c.json({ estado: 'ok' as const }));
  return { app, ruta, intermedio, registro };
}
