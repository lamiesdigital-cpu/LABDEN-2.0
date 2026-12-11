// Configuración de las pantallas. Las cabeceras de seguridad y la política de contenido las pone src/proxy.ts
// (ADR-0007), porque el nonce cambia en cada respuesta.
import type { NextConfig } from 'next';

const configuracion: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
};

export default configuracion;
