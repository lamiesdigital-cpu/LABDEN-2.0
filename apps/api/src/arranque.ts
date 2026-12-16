// Punto de entrada: valida la configuración y la conexión de la base y, si algo falta o no es seguro, no arranca
// (GEN-150; plan de P4, T8). Nunca monta rutas de prueba (T10).
import { serve } from '@hono/node-server';
import { ErrorDeConfiguracion } from '@labden/config';
import { crearRegistro } from '@labden/servidor';
import { avisoPorConfiguracion, cargarConfiguracionApi, crearAplicacionApi } from './aplicacion.ts';
import { comprobarConexion, crearGrupo } from './datos/grupo.ts';

try {
  const config = cargarConfiguracionApi(process.env);
  const grupo = crearGrupo(
    { url: config.LABDEN_BD_APP_URL, local: config.local, ca: config.LABDEN_BD_CA },
    crearRegistro('API'),
  );
  await comprobarConexion(grupo, config.local);
  const aviso = avisoPorConfiguracion(config);
  if (!aviso) console.info('[API] aviso de reutilización sin camino rápido: los avisos van solo por la bandeja');
  const { app } = crearAplicacionApi(config, { grupo, aviso });
  serve({ fetch: app.fetch, port: config.LABDEN_PUERTO }, (info) => {
    console.info(`[API] escuchando en el puerto ${String(info.port)}`);
  });
} catch (e) {
  if (e instanceof ErrorDeConfiguracion) {
    console.error(`[API] ${e.message}`);
    process.exit(1);
  }
  throw e;
}
