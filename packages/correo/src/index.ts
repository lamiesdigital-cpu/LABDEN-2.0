// Puerto de envío de correos (decisión D7 del plan de los cimientos, David 2026-12-10). En los cimientos solo existe
// la implementación local falsa; el proveedor real lo decide David en el plan de despliegue (servicio pagado).
// Regla: el contenido de un correo (enlaces de un solo uso, direcciones) nunca se escribe en un registro.

export interface MensajeCorreo {
  readonly para: string;
  readonly asunto: string;
  readonly texto: string;
}

export interface PuertoCorreo {
  enviar(mensaje: MensajeCorreo): Promise<void>;
  /**
   * `false` si el puerto no puede mandar nada (fuera de local sin proveedor; David, 2026-12-15): quien pide un correo
   * no escribe nada (plan de P5, 24.1, punto 7). Opcional: si falta, vale `true`.
   */
  readonly disponible?: boolean;
}

/** Guarda los mensajes en memoria para que las pruebas los lean. No escribe nada en consola ni en registros. */
export class CorreoFalsoLocal implements PuertoCorreo {
  #enviados: MensajeCorreo[] = [];

  enviar(mensaje: MensajeCorreo): Promise<void> {
    this.#enviados.push({ ...mensaje });
    return Promise.resolve();
  }

  enviados(): MensajeCorreo[] {
    return this.#enviados.map((m) => ({ ...m }));
  }
}

export { CorreoEnArchivoLocal, MENSAJE_SOLO_LOCAL } from './archivo-local.ts';
export * from './plantillas.ts';
