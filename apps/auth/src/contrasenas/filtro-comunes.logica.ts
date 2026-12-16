// Filtro de la lista local de contraseñas comunes (GEN-034). Decisión de David (2026-12-14 y 2026-12-15): SecLists
// filtrada a 15 caracteres o más, sin las entradas que llevan «@» (podrían ser correos reales filtrados). Lo usa
// scripts/generar-comunes.mjs al generar comunes.ts, y la prueba lo aplica a cada entrada ya generada.
// Casos límite: el largo se cuenta en puntos de código (un emoji cuenta uno), como la regla de GEN-034; la forma es la
// misma con la que compara regla-contrasena.logica.ts: NFC y minúsculas.

export const LARGO_MINIMO_COMUN = 15;
export const LARGO_MAXIMO_COMUN = 256;
const CONTROLES = /[\u0000-\u001f\u007f-\u009f]/u;

// Cuenta puntos de código igual que regla-contrasena.logica.ts.
function largo(t: string): number {
  let n = 0;
  for (const _ of t) n += 1;
  return n;
}

function forma(entrada: string): string {
  return entrada.normalize('NFC').toLowerCase().normalize('NFC');
}

/** Si una entrada ya normalizada puede estar en la lista. */
export function cumpleFiltro(entrada: string): boolean {
  const n = largo(entrada);
  return (
    n >= LARGO_MINIMO_COMUN &&
    n <= LARGO_MAXIMO_COMUN &&
    !entrada.includes('@') &&
    !CONTROLES.test(entrada) &&
    entrada === forma(entrada)
  );
}

/** Normaliza, filtra, quita repetidas y ordena por unidades de código (el mismo orden en cualquier máquina). */
export function filtrarComunes(entradas: Iterable<string>): string[] {
  const salida = new Set<string>();
  for (const cruda of entradas) {
    const normal = forma(cruda);
    if (cumpleFiltro(normal)) salida.add(normal);
  }
  return [...salida].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Cuántas entradas distintas quedan fuera solo por llevar «@»: el dato que el encabezado declara. */
export function contarConArroba(entradas: Iterable<string>): number {
  const fuera = new Set<string>();
  for (const cruda of entradas) {
    const normal = forma(cruda);
    if (normal.includes('@') && cumpleFiltro(normal.replaceAll('@', 'a'))) fuera.add(normal);
  }
  return fuera.size;
}
