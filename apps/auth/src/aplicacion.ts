// Aplicación auth de LABDEN 2.0. Lee su configuración del entorno y arma el servidor común (packages/servidor).
import { z } from 'zod';
import { cargarConfiguracion, origen, secretoFuerte } from '@labden/config';
import { crearAplicacion } from '@labden/servidor';

export const esquemaConfiguracionAuth = z.object({
  /** Único origen de la aplicación en el navegador (ADR-0007). */
  LABDEN_ORIGEN: origen(),
  LABDEN_SECRETO_ANTIFALSIFICACION: secretoFuerte(),
  LABDEN_PUERTO: z.coerce.number().int().min(1).max(65535).default(4100),
});
export type ConfiguracionAuth = z.infer<typeof esquemaConfiguracionAuth>;

export function cargarConfiguracionAuth(entorno: Record<string, string | undefined>): ConfiguracionAuth {
  return cargarConfiguracion(esquemaConfiguracionAuth, entorno);
}

export function crearAplicacionAuth(config: ConfiguracionAuth) {
  const { app } = crearAplicacion({
    modulo: 'AUTH',
    origenPermitido: config.LABDEN_ORIGEN,
    secretoAntifalsificacion: config.LABDEN_SECRETO_ANTIFALSIFICACION,
  });
  return app;
}
