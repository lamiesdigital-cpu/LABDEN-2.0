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
