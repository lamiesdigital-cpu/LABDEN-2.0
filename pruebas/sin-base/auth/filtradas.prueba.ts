// Prueba 4 del plan de P5, parte sin base (ASVS 6.2.12, desviación aceptada; ADR-0005; T13): la revisión de filtradas
// por rango con Have I Been Pwned. La consulta manda solo los 5 primeros caracteres del SHA-1, con relleno, y tiene un
// tiempo máximo; si el servicio no responde, la contraseña se acepta con la lista local y se anota (el evento es cb).
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  crearRevisionDeFiltradas,
  URL_DE_RANGO,
} from '../../../apps/auth/src/contrasenas/filtradas.ts';

const sha1 = (t: string) => createHash('sha1').update(t, 'utf8').digest('hex').toUpperCase();

function fetchFalso(cuerpo: (prefijo: string) => string, opciones: { status?: number; demora?: number } = {}) {
  const llamadas: { url: string; cabeceras: Headers }[] = [];
  const f = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const texto = typeof url === 'string' ? url : url instanceof URL ? url.href : url.url;
    llamadas.push({ url: texto, cabeceras: new Headers(init?.headers) });
    if (opciones.demora) {
      await new Promise((ok, mal) => {
        const t = setTimeout(ok, opciones.demora);
        init?.signal?.addEventListener('abort', () => {
          clearTimeout(t);
          mal(new DOMException('abortada', 'AbortError'));
        });
      });
    }
    return new Response(cuerpo(texto.slice(-5)), { status: opciones.status ?? 200 });
  };
  return { f, llamadas };
}

describe('prueba 4: contraseñas filtradas (ASVS 6.2.12)', () => {
  const texto = 'una frase que ya se filtró antes';
  const hash = sha1(texto);

  it('ASVS 6.2.12 una contraseña que aparece en el rango se rechaza; solo viaja el prefijo de 5', async () => {
    const { f, llamadas } = fetchFalso(() => `0000000000000000000000000000000000A:0\r\n${hash.slice(5)}:42\r\n`);
    const revisar = crearRevisionDeFiltradas({ fetch: f, tiempoMaximoMs: 1000 });
    expect(await revisar(texto)).toBe('filtrada');
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0]?.url).toBe(`${URL_DE_RANGO}${hash.slice(0, 5)}`);
    expect(llamadas[0]?.url).not.toContain(hash.slice(5));
    expect(llamadas[0]?.cabeceras.get('add-padding')).toBe('true');
  });

  it('ASVS 6.2.12 una que no aparece, o que aparece con cuenta 0 (relleno), es limpia', async () => {
    const { f } = fetchFalso(() => `${hash.slice(5)}:0\r\nFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF:3\r\n`);
    expect(await crearRevisionDeFiltradas({ fetch: f, tiempoMaximoMs: 1000 })(texto)).toBe('limpia');
  });

  it('ASVS 6.2.12 sin respuesta a tiempo, con error de red o con status distinto de 200: sin_respuesta', async () => {
    const lento = fetchFalso(() => '', { demora: 500 });
    expect(await crearRevisionDeFiltradas({ fetch: lento.f, tiempoMaximoMs: 50 })(texto)).toBe('sin_respuesta');
    const caido = crearRevisionDeFiltradas({
      fetch: () => Promise.reject(new TypeError('fetch failed')),
      tiempoMaximoMs: 1000,
    });
    expect(await caido(texto)).toBe('sin_respuesta');
    const error = fetchFalso(() => 'x', { status: 503 });
    expect(await crearRevisionDeFiltradas({ fetch: error.f, tiempoMaximoMs: 1000 })(texto)).toBe('sin_respuesta');
  });

  it('ADR-0005 la consulta usa el texto en NFC', async () => {
    const { f, llamadas } = fetchFalso(() => '');
    await crearRevisionDeFiltradas({ fetch: f, tiempoMaximoMs: 1000 })('café con leche y pan dulce');
    expect(llamadas[0]?.url.slice(-5)).toBe(sha1('café con leche y pan dulce').slice(0, 5));
  });

  it('ADR-0005 la dirección es fija, con HTTPS', () => {
    expect(URL_DE_RANGO).toBe('https://api.pwnedpasswords.com/range/');
  });
});
