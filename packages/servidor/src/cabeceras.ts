// Cabeceras de ADR-0007 en toda respuesta de la API y del servicio de inicio de sesión (GEN-133).
// Estas aplicaciones solo responden JSON, así que su política de contenido es la más cerrada posible
// (default-src 'none'): no sirven scripts, estilos ni imágenes. La política con nonce de ADR-0007 la pone
// el proxy de las pantallas (apps/web/src/proxy.ts).
import type { MiddlewareHandler } from 'hono';

export const CABECERAS_API: Readonly<Record<string, string>> = {
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Cache-Control': 'no-store',
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export const cabecerasDeSeguridad: MiddlewareHandler = async (c, siguiente) => {
  await siguiente();
  for (const [nombre, valor] of Object.entries(CABECERAS_API)) c.res.headers.set(nombre, valor);
};
