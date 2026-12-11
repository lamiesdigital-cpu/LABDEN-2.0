// Aplicación api de LABDEN 2.0. Lee su configuración del entorno y arma el servidor común (packages/servidor).
import { z } from 'zod';
import { cargarConfiguracion, origen, secretoFuerte } from '@labden/config';
import { crearAplicacion } from '@labden/servidor';

export const esquemaConfiguracionApi = z.object({
  /** Único origen de la aplicación en el navegador (ADR-0007). */
  LABDEN_ORIGEN: origen(),
  LABDEN_SECRETO_ANTIFALSIFICACION: secretoFuerte(),
  LABDEN_PUERTO: z.coerce.number().int().min(1).max(65535).default(4000),
});
export type ConfiguracionApi = z.infer<typeof esquemaConfiguracionApi>;

export function cargarConfiguracionApi(entorno: Record<string, string | undefined>): ConfiguracionApi {
  return cargarConfiguracion(esquemaConfiguracionApi, entorno);
}

export function crearAplicacionApi(config: ConfiguracionApi) {
  const { app } = crearAplicacion({
    modulo: 'API',
    origenPermitido: config.LABDEN_ORIGEN,
    secretoAntifalsificacion: config.LABDEN_SECRETO_ANTIFALSIFICACION,
  });
  return app;
}
