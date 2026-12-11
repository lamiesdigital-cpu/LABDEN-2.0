// Registro con etiqueta de módulo (`[API] …`) que borra datos personales antes de escribir (GEN-130; estilo regla 9).
// Casos límite: un correo dentro de un texto (también con acentos), un token portador, tokens sueltos largos (JWT,
// llaves), números de teléfono con espacios o guiones, campos sensibles por su nombre (cookie, contraseña, nombre…),
// saltos de línea (no se puede falsificar una línea) y textos enormes (se recortan antes de buscar, para que una
// entrada larga no vuelva lento el registro).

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

const LARGO_MAXIMO = 2048;
const CORREO = /[\p{L}\p{N}._%+-]{1,64}@[\p{L}\p{N}.-]{1,255}\.\p{L}{2,63}/gu;
const PORTADOR = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{1,4096}/gi;
const TOKEN_LARGO = /[A-Za-z0-9_-]{20,}(?:\.[A-Za-z0-9_-]{8,}){1,2}|[A-Za-z0-9+/_=-]{40,}/g;
const NUMERO_LARGO = /\+?\d[\d\s().-]{6,40}\d/g;
// La raíz se busca en cualquier parte de la clave (pacienteNombre, accessToken, idSesion…).
const CAMPO_SENSIBLE =
  /token|secret|contrase(n|ñ)a|password|cookie|authorization|correo|email|nombre|apellido|tel(e|é)fono|rfc|curp|clave|llave|sesi(o|ó)n|session|jwt/i;

export function borrarDatosPersonales(texto: string): string {
  // Al recortar se descarta también la última palabra: un correo o token cortado a la mitad ya no lo reconocerían
  // las expresiones de abajo.
  const recortado =
    texto.length > LARGO_MAXIMO ? `${texto.slice(0, LARGO_MAXIMO).replace(/\S*$/u, '')}…[recortado]` : texto;
  return recortado
    .replace(CORREO, '[correo]')
    .replace(PORTADOR, '$1 [token]')
    .replace(TOKEN_LARGO, '[token]')
    .replace(NUMERO_LARGO, '[número]')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
}

function serializar(datos: unknown): string {
  if (datos === undefined) return '';
  try {
    return (
      ' ' +
      JSON.stringify(datos, (clave, valor: unknown) =>
        clave !== '' && CAMPO_SENSIBLE.test(clave) ? '[borrado]' : valor,
      )
    );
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
