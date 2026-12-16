// Cascarón técnico de las páginas del enlace y de la invitación (plan de P5, T16; D-P5-6 de David, 2026-12-13: JSON y
// el cascarón; el diseño va a P10). Lo que el servidor puede garantizar, y prueba la 39: un GET no gasta nada (no toca
// la base), `Referrer-Policy: no-referrer` y `Cache-Control: no-store`. El token viaja en el fragmento, que nunca llega
// al servidor. Leer el fragmento, quitarlo con `history.replaceState`, el botón y la consulta de ver al abrir (D-P5-14)
// son de la pantalla de P10: pendiente declarado, no hecho.
import { PUBLICA, type DeclararRuta } from '@labden/servidor';
import { sinCache } from '../cuenta/cuenta.rutas.ts';

const pagina = (titulo: string) =>
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer">` +
  `<title>${titulo}</title></head><body><main><h1>${titulo}</h1>` +
  `<p>Página en construcción: su diseño llega con las pantallas de los cimientos.</p></main></body></html>`;

export function rutasDePaginas(ruta: DeclararRuta): void {
  ruta.get('/auth/enlace', PUBLICA, (c) => {
    sinCache(c);
    return c.html(pagina('Elige tu contraseña'));
  });
  ruta.get('/auth/invitacion', PUBLICA, (c) => {
    sinCache(c);
    return c.html(pagina('Tu invitación'));
  });
}
