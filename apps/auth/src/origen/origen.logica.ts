// Dirección de origen de una petición (GEN-033 b; ADR-0008 §3.1; plan de P5, T7). Una sola función: el límite por
// dirección de P7 (fila 5 de docs/LISTA-ARRANQUE.md) debe llamar a esta misma, para que la dirección nunca salga de una
// cabecera cualquiera.
// Regla: con 0 saltos de confianza se usa la dirección del socket y la cabecera se ignora; con N > 0 se usa la entrada
// N-ésima desde la derecha de X-Forwarded-For. Lo que está a la izquierda nunca se usa.
// Casos límite: menos entradas que saltos, una entrada vacía o una que no es una dirección (con puerto, con zona IPv6,
// «unknown») en el tramo usado: inválido (la ruta responde 400), sin caer al socket ni a la primera entrada.
// `::ffff:a.b.c.d` cuenta como esa IPv4. IPv6 cuenta por su /64, escrito de una sola forma.
import { isIPv4, isIPv6 } from 'node:net';

export type ResultadoOrigen = { tipo: 'valido'; clave: string } | { tipo: 'invalido' };

export interface EntradaOrigen {
  saltos: number;
  /** Valor de X-Forwarded-For (las cabeceras repetidas llegan unidas por comas). */
  cabecera: string | undefined;
  /** Dirección del socket. */
  socket: string | undefined;
}

/** Los 8 grupos de 16 bits de una IPv6 ya validada. */
function grupos(ip: string): number[] {
  let texto = ip.toLowerCase();
  // Una IPv4 incrustada al final se pasa a dos grupos.
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(texto);
  if (v4?.[1]) {
    const [a = 0, b = 0, c = 0, d = 0] = v4[1].split('.').map(Number);
    texto = `${texto.slice(0, -v4[1].length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [izq = '', der] = texto.split('::');
  const partes = (s: string) => (s === '' ? [] : s.split(':').map((g) => parseInt(g, 16)));
  const a = partes(izq);
  if (der === undefined) return a;
  const b = partes(der);
  return [...a, ...Array<number>(8 - a.length - b.length).fill(0), ...b];
}

/** La clave de una dirección, o `null` si no es una dirección válida. */
export function claveDeDireccion(texto: string): string | null {
  if (isIPv4(texto)) return texto;
  if (!isIPv6(texto) || texto.includes('%')) return null;
  const g = grupos(texto);
  // ::ffff:a.b.c.d (también escrita en hexadecimal) es esa IPv4.
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) {
    const alto = g[6] ?? 0;
    const bajo = g[7] ?? 0;
    return [alto >> 8, alto & 0xff, bajo >> 8, bajo & 0xff].join('.');
  }
  return `${g
    .slice(0, 4)
    .map((x) => x.toString(16))
    .join(':')}::/64`;
}

export function obtenerOrigen(e: EntradaOrigen): ResultadoOrigen {
  let elegida: string | undefined;
  if (e.saltos === 0) {
    elegida = e.socket;
  } else {
    if (e.cabecera === undefined) return { tipo: 'invalido' };
    const entradas = e.cabecera.split(',').map((s) => s.trim());
    if (entradas.length < e.saltos) return { tipo: 'invalido' };
    // Solo el tramo de confianza (las N de la derecha) tiene que ser válido; la izquierda la escribe cualquiera.
    const tramo = entradas.slice(entradas.length - e.saltos);
    if (tramo.some((t) => claveDeDireccion(t) === null)) return { tipo: 'invalido' };
    elegida = tramo[0];
  }
  const clave = elegida ? claveDeDireccion(elegida.trim()) : null;
  return clave === null ? { tipo: 'invalido' } : { tipo: 'valido', clave };
}
