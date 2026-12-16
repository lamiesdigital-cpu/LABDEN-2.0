// Configuración de las pantallas. Las cabeceras de seguridad y la política de contenido las pone src/proxy.ts
// (ADR-0007), porque el nonce cambia en cada respuesta.
// Reenvío local (plan de P5, sección 7; ADR-0008 §5): `/auth/*` al servicio de inicio de sesión y `/api/*` a la API,
// conservando el prefijo, para ver las pantallas con los dos servicios en local. Nada reenvía `/interno/*`: la ruta
// interna vive fuera de `/auth/` y solo se alcanza por la red interna con identidad (prueba 50). En el build de
// producción no hay reenvío (revisores, ronda 1 de P5c): reparte el balanceador (carril D), y si algún día le llegara
// `/auth/*` o `/api/*` a Next.js, responde 404 en vez de saltarse el balanceador. El reenvío no conserva la IP real: en
// local el origen es siempre `127.0.0.1` y el freno por origen se prueba directo contra `apps/auth`.
import type { NextConfig } from 'next';

const AUTH_LOCAL = 'http://127.0.0.1:4100';
const API_LOCAL = 'http://127.0.0.1:4000';

const configuracion: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  rewrites: () =>
    Promise.resolve(
      process.env['NODE_ENV'] === 'production'
        ? []
        : [
            { source: '/auth/:path*', destination: `${AUTH_LOCAL}/auth/:path*` },
            { source: '/api/:path*', destination: `${API_LOCAL}/api/:path*` },
          ],
    ),
};

export default configuracion;
