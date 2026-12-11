// Regla pura de version-node.mjs (D5: Node 24 en todas partes; David, 2026-12-10). «24» acepta cualquier 24.x.y;
// «24.21» o «24.21.0» exigen ese prefijo exacto; un valor que no es numérico (como «lts/*») o vacío es inválido.
export function compararVersion(requerida, actual, fuente = '.nvmrc') {
  const pedida = requerida.trim().replace(/^v/, '');
  const corriendo = actual.trim().replace(/^v/, '');
  if (!/^\d+(\.\d+){0,2}$/.test(pedida)) {
    return { tipo: 'invalida', mensaje: `${fuente} dice «${requerida.trim()}», que no es una versión numérica de Node.` };
  }
  const coincide = corriendo === pedida || corriendo.startsWith(`${pedida}.`);
  return coincide
    ? { tipo: 'coincide', mensaje: `Node ${corriendo} cumple ${fuente} (${pedida}).` }
    : {
        tipo: 'distinta',
        mensaje: `Node ${corriendo} no es el que pide ${fuente} (${pedida}). Cambia de versión (nvm use) y vuelve a intentar.`,
      };
}
