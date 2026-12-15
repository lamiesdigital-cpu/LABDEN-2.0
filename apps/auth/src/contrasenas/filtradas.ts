// Revisión de contraseñas filtradas por rango con Have I Been Pwned (ASVS 6.2.12, desviación aceptada; ADR-0005; plan
// de P5, T13). Puerto con implementación real por `fetch` (sin dependencia) y falsa en las pruebas.
// Regla: solo viajan los 5 primeros caracteres del SHA-1 del texto en NFC (anonimato por rango) y se pide relleno
// (`Add-Padding: true`): las filas con cuenta 0 son relleno y no cuentan. Hay un tiempo máximo. Si el servicio no
// responde a tiempo, falla la red o el status no es 200, el resultado es `sin_respuesta`: quien llama acepta la
// contraseña con la lista local y anota el evento `contrasena_sin_revision_de_filtradas` (David, 2026-12-10).
// La dirección es fija en el código, con HTTPS; no se configura por entorno.
import { createHash } from 'node:crypto';

export const URL_DE_RANGO = 'https://api.pwnedpasswords.com/range/';
/** Propuesta del agente: tiempo máximo de la consulta. */
export const TIEMPO_MAXIMO_FILTRADAS_MS = 2000;

export type ResultadoFiltradas = 'filtrada' | 'limpia' | 'sin_respuesta';
export type RevisionDeFiltradas = (texto: string) => Promise<ResultadoFiltradas>;

export interface OpcionesFiltradas {
  fetch?: (url: string, init?: RequestInit) => Promise<Response>;
  tiempoMaximoMs?: number;
}

export function crearRevisionDeFiltradas(o: OpcionesFiltradas = {}): RevisionDeFiltradas {
  const pedir = o.fetch ?? ((url: string, init?: RequestInit) => fetch(url, init));
  const tiempo = o.tiempoMaximoMs ?? TIEMPO_MAXIMO_FILTRADAS_MS;
  return async (texto) => {
    const sha1 = createHash('sha1').update(texto.normalize('NFC'), 'utf8').digest('hex').toUpperCase();
    const prefijo = sha1.slice(0, 5);
    const sufijo = sha1.slice(5);
    let cuerpo: string;
    try {
      const r = await pedir(`${URL_DE_RANGO}${prefijo}`, {
        headers: { 'Add-Padding': 'true' },
        signal: AbortSignal.timeout(tiempo),
        redirect: 'error',
      });
      if (r.status !== 200) return 'sin_respuesta';
      cuerpo = await r.text();
    } catch {
      // Red caída, tiempo vencido o redirección: no se sabe, y quien llama lo anota (no es un error tragado).
      return 'sin_respuesta';
    }
    for (const linea of cuerpo.split(/\r?\n/)) {
      const [resto, cuenta] = linea.trim().split(':');
      if (resto?.toUpperCase() === sufijo && Number(cuenta) > 0) return 'filtrada';
    }
    return 'limpia';
  };
}
