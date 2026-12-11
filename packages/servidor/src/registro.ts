// Registro con etiqueta de módulo (`[API] …`) que borra datos personales antes de escribir (GEN-130; estilo regla 9).
// Casos límite: un correo dentro de un texto, un token portador y números de teléfono con espacios o guiones.

export interface Registro {
  info(mensaje: string, datos?: unknown): void;
  warn(mensaje: string, datos?: unknown): void;
  error(mensaje: string, datos?: unknown): void;
}

export interface SalidaRegistro {
  info(texto: string): unknown;
  warn(texto: string): unknown;
  error(texto: string): unknown;
}

const CORREO = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PORTADOR = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi;
const NUMERO_LARGO = /\+?\d[\d\s().-]{6,}\d/g;

export function borrarDatosPersonales(texto: string): string {
  return texto.replace(CORREO, '[correo]').replace(PORTADOR, '$1 [token]').replace(NUMERO_LARGO, '[número]');
}

function serializar(datos: unknown): string {
  if (datos === undefined) return '';
  try {
    return ' ' + JSON.stringify(datos);
  } catch {
    return ' [datos no serializables]';
  }
}

export function crearRegistro(modulo: string, salida: SalidaRegistro = console): Registro {
  const escribir = (nivel: keyof SalidaRegistro) => (mensaje: string, datos?: unknown) => {
    salida[nivel](borrarDatosPersonales(`[${modulo}] ${mensaje}${serializar(datos)}`));
  };
  return { info: escribir('info'), warn: escribir('warn'), error: escribir('error') };
}
