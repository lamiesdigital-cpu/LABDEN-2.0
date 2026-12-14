// Redirección después de entrar (GEN-044): solo a rutas de la propia aplicación.
// Regla: se acepta un texto que empieza con una sola «/» y que, resuelto contra un origen ficticio, queda en ese mismo
// origen con la misma ruta (sin cambios por normalización). Todo lo demás cae a la ruta fija `/`.
// Casos límite: `//host`, `/\host` y `\\host` (los navegadores tratan «\» como «/»), esquemas, escapes de «/», «\» o
// «.» (`%2f`, `%5c`, `%2e`), segmentos `..`, caracteres de control (saltos de línea, tabuladores), espacios al inicio,
// textos de más de 2048 caracteres y lo que no es texto.
export const DESTINO_POR_OMISION = '/';
const LARGO_MAXIMO = 2048;
const BASE = 'https://destino.invalid';

export function destinoTrasEntrar(valor: unknown): string {
  if (typeof valor !== 'string' || valor.length === 0 || valor.length > LARGO_MAXIMO) return DESTINO_POR_OMISION;
  if (!valor.startsWith('/') || valor.startsWith('//')) return DESTINO_POR_OMISION;
  if (/[\\\u0000-\u001f\u007f\s]/.test(valor)) return DESTINO_POR_OMISION;
  if (/%(2f|5c|2e)/i.test(valor)) return DESTINO_POR_OMISION;
  if (/(^|\/)\.\.?(\/|$|\?|#)/.test(valor)) return DESTINO_POR_OMISION;
  if (!URL.canParse(valor, BASE)) return DESTINO_POR_OMISION;
  const u = new URL(valor, BASE);
  if (u.origin !== BASE) return DESTINO_POR_OMISION;
  const ruta = `${u.pathname}${u.search}${u.hash}`;
  return ruta === valor ? valor : DESTINO_POR_OMISION;
}
