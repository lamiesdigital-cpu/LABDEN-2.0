// Armado común de una aplicación Hono de LABDEN 2.0 (API y servicio de inicio de sesión), en este orden:
// cabeceras de ADR-0007, antifalsificación (GEN-043), registro de permisos por ruta (GEN-015) y manejador central de
// errores (estilo reglas 10 a 13). Trae la ruta pública de salud.
import { Hono } from 'hono';
import { antifalsificacion } from './antifalsificacion.ts';
import { cabecerasDeSeguridad } from './cabeceras.ts';
import { crearManejadorErrores, manejarNoEncontrado } from './errores.ts';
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
}

export function crearAplicacion(opciones: OpcionesAplicacion) {
  const registro = crearRegistro(opciones.modulo, opciones.salidaRegistro);
  const app = new Hono();
  const { ruta, guardia, intermedio } = crearRegistroDePermisos(
    app,
    opciones.verificarPermiso ?? verificadorQueNiega,
    opciones.pasoProtegido,
  );
  app.use(intermedio(cabecerasDeSeguridad));
  app.use(intermedio(antifalsificacion(opciones.origenPermitido, opciones.secretoAntifalsificacion)));
  app.use(guardia);
  app.onError(crearManejadorErrores(registro));
  app.notFound(manejarNoEncontrado);
  ruta.get('/salud', PUBLICA, (c) => c.json({ estado: 'ok' as const }));
  return { app, ruta, intermedio, registro };
}
