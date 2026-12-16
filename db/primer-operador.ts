// Paso 3 de `instalar` (plan de P3, 5.2, 7.3 y sección 12; A11, Q9; GEN-036; ADR-0008 sección 4): el primer operador.
// Genera el token del enlace con `randomBytes(32)`, manda a la base solo su `sha256` y envía el enlace por el puerto de
// correo. La función de la base y el envío van en la misma transacción: si el correo no sale, no queda nada escrito.
// El token y el enlace nunca se escriben en la consola ni en un registro; el mensaje de error tampoco repite el correo.
import { createHash, randomBytes } from 'node:crypto';
import {
  ASUNTO_ACTIVACION_OPERADOR,
  enlaceDeUnSoloUso,
  textoActivacionOperador,
  type PuertoCorreo,
} from '@labden/correo';
import type pg from 'pg';

export interface DatosPrimerOperador {
  correo: string;
  nombre: string;
  /** Origen público del sistema (`LABDEN_ORIGEN`), donde vive la página del enlace. */
  origen: string;
}

export type ResultadoPrimerOperador = { tipo: 'creado' } | { tipo: 'reemitido' };

// El texto es M-7.20 del guion 7 (provisional, sin aprobar: `@labden/correo`, plantillas.ts). La página que canjea
// el enlace es la de ADR-0008 sección 4 (P5b).

export async function instalarPrimerOperador(
  dueno: pg.Client,
  datos: DatosPrimerOperador,
  correo: PuertoCorreo,
): Promise<ResultadoPrimerOperador> {
  const token = randomBytes(32).toString('base64url');
  const hash = createHash('sha256').update(token, 'utf8').digest();
  const enlace = enlaceDeUnSoloUso(datos.origen, token);
  await dueno.query('BEGIN');
  try {
    const r = await dueno.query<{ resultado: string }>(
      'SELECT labden.instalar_primer_operador($1, $2, $3) AS resultado',
      [datos.correo, datos.nombre, hash],
    );
    const resultado = r.rows[0]?.resultado;
    if (resultado !== 'creado' && resultado !== 'reemitido') {
      throw new Error('la base devolvió un resultado inesperado al instalar el primer operador');
    }
    await correo.enviar({
      para: datos.correo,
      asunto: ASUNTO_ACTIVACION_OPERADOR,
      texto: textoActivacionOperador(enlace),
    });
    await dueno.query('COMMIT');
    return { tipo: resultado };
  } catch (e) {
    await dueno.query('ROLLBACK').catch(() => undefined);
    throw e;
  }
}
