// Punto de entrada: valida la configuración y, si falta un secreto o es débil, no arranca (GEN-150).
import { serve } from '@hono/node-server';
import { ErrorDeConfiguracion } from '@labden/config';
import { cargarConfiguracionApi, crearAplicacionApi } from './aplicacion.ts';

try {
  const config = cargarConfiguracionApi(process.env);
  serve({ fetch: crearAplicacionApi(config).fetch, port: config.LABDEN_PUERTO }, (info) => {
    console.info(`[API] escuchando en el puerto ${String(info.port)}`);
  });
} catch (e) {
  if (e instanceof ErrorDeConfiguracion) {
    console.error(`[API] ${e.message}`);
    process.exit(1);
  }
  throw e;
}
