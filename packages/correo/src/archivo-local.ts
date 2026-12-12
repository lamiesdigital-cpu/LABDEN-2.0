// Correo en archivo, solo para local (plan de P3, sección 12): mientras no haya proveedor de correo (D7, plan de
// despliegue), el enlace del primer operador se escribe en un archivo 0600, dentro de una carpeta 0700 de quien corre
// el proceso, fuera del repositorio. Los permisos se comprueban sobre el archivo ya abierto, no sobre la ruta. Una línea JSON por mensaje. Nunca escribe en la consola ni en un registro: el texto lleva enlaces de un
// solo uso. Se niega a existir fuera de `LABDEN_ENTORNO=local` o con `NODE_ENV=production`.
import { lstat, mkdir, open } from 'node:fs/promises';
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
    const carpeta = dirname(this.ruta);
    await mkdir(carpeta, { recursive: true, mode: 0o700 });
    // La carpeta tiene que ser de quien corre el proceso y nadie más debe poder entrar: si otra persona la creó antes
    // (por ejemplo en una carpeta compartida), podría leer el enlace (revisor-seguridad, menor 2).
    const infoCarpeta = await lstat(carpeta);
    const yo = process.getuid?.();
    if (
      !infoCarpeta.isDirectory() ||
      (yo !== undefined && infoCarpeta.uid !== yo) ||
      (infoCarpeta.mode & 0o077) !== 0
    ) {
      throw new Error('la carpeta del correo local debe ser tuya y con permisos 0700');
    }
    // O_NOFOLLOW: si la ruta es un enlace simbólico, falla en vez de escribir en otro archivo.
    const archivo = await open(
      this.ruta,
      constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_NOFOLLOW,
      0o600,
    );
    try {
      const info = await archivo.stat();
      if (!info.isFile() || (yo !== undefined && info.uid !== yo)) {
        throw new Error('la ruta del correo local no es un archivo tuyo');
      }
      await archivo.chmod(0o600);
      await archivo.appendFile(`${JSON.stringify({ ...mensaje, enviado_en: new Date().toISOString() })}\n`);
    } finally {
      await archivo.close();
    }
  }
}
