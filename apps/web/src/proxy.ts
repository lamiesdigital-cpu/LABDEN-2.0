// Política de contenido estricta con un nonce nuevo por respuesta y las demás cabeceras de ADR-0007 (GEN-133).
// Fuente: guía de CSP de Next.js 16 (node_modules/next/dist/docs/app/guides/content-security-policy.md), ajustada a
// ADR-0007: base-uri 'none' y sin 'self' en script-src. En desarrollo React necesita 'unsafe-eval'; en producción no.
import { NextResponse, type NextRequest } from 'next/server';

export const CABECERAS_PANTALLAS: Readonly<Record<string, string>> = {
  'Cache-Control': 'no-store',
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export function politicaDeContenido(nonce: string, desarrollo: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'nonce-${nonce}' 'strict-dynamic'${desarrollo ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; ');
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64');
  const csp = politicaDeContenido(nonce, process.env.NODE_ENV === 'development');
  const cabecerasPeticion = new Headers(request.headers);
  cabecerasPeticion.set('x-nonce', nonce);
  cabecerasPeticion.set('Content-Security-Policy', csp);
  const respuesta = NextResponse.next({ request: { headers: cabecerasPeticion } });
  respuesta.headers.set('Content-Security-Policy', csp);
  for (const [nombre, valor] of Object.entries(CABECERAS_PANTALLAS)) respuesta.headers.set(nombre, valor);
  return respuesta;
}

export const config = {
  matcher: [{ source: '/((?!_next/static|_next/image|favicon.ico).*)' }],
};
