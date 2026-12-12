// Correo en archivo, solo para local (plan de P3, sección 12): mientras no haya proveedor de correo (D7, plan de
// despliegue), el enlace del primer operador se escribe en un archivo 0600, dentro de una carpeta 0700, fuera del
// repositorio. Una línea JSON por mensaje. Nunca escribe en la consola ni en un registro: el texto lleva enlaces de un
// solo uso. Se niega a existir fuera de `LABDEN_ENTORNO=local` o con `NODE_ENV=production`.
import { appendFile, chmod, lstat, mkdir, open } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname } from 'node:path';
import type { MensajeCorreo, PuertoCorreo } from './index.ts';

export const MENSAJE_SOLO_LOCAL =
  'el correo en archivo solo existe con LABDEN_ENTORNO=local y fuera de NODE_ENV=production';

export class CorreoEnArchivoLocal implements PuertoCorreo {
  readonly ruta: string;

  constructor(ruta: string, entorno: Record<string, string | undefined> = process.env) {
    if (entorno['LABDEN_ENTORNO'] !== 'local' || entorno['NODE_ENV'] === 'production') {
      throw new Error(MENSAJE_SOLO_LOCAL);
    }
    this.ruta = ruta;
  }

  async enviar(mensaje: MensajeCorreo): Promise<void> {
    await mkdir(dirname(this.ruta), { recursive: true, mode: 0o700 });
    // O_NOFOLLOW: si la ruta es un enlace simbólico, falla en vez de escribir en otro archivo.
    const archivo = await open(
      this.ruta,
      constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_NOFOLLOW,
      0o600,
    );
    try {
      const info = await lstat(this.ruta);
      if (!info.isFile()) throw new Error('la ruta del correo local no es un archivo');
      await chmod(this.ruta, 0o600);
      await appendFile(archivo, `${JSON.stringify({ ...mensaje, enviado_en: new Date().toISOString() })}\n`);
    } finally {
      await archivo.close();
    }
  }
}
