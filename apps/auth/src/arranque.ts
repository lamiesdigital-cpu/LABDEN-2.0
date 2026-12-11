// Punto de entrada: valida la configuración y, si falta un secreto o es débil, no arranca (GEN-150).
import { serve } from '@hono/node-server';
import { ErrorDeConfiguracion } from '@labden/config';
import { cargarConfiguracionAuth, crearAplicacionAuth } from './aplicacion.ts';

try {
  const config = cargarConfiguracionAuth(process.env);
  serve({ fetch: crearAplicacionAuth(config).fetch, port: config.LABDEN_PUERTO }, (info) => {
    console.info(`[AUTH] escuchando en el puerto ${String(info.port)}`);
  });
} catch (e) {
  if (e instanceof ErrorDeConfiguracion) {
    console.error(`[AUTH] ${e.message}`);
    process.exit(1);
  }
  throw e;
}
