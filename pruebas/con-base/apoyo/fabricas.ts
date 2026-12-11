// Fábricas de la cobertura de seguridad por filas (A9; plan de P3, 8.2). Toda tabla con la columna `laboratorio_id` debe
// aparecer aquí, con lo que la aplicación puede hacer sobre ella, o en la lista cerrada de excepciones, o la prueba falla.
// Cada módulo nuevo agrega su fila en el mismo PR que su migración.
import { ID } from './escenario.ts';

export interface Fabrica {
  /** Lo que la aplicación puede hacer sobre la tabla: ni una acción más ni una menos (se compara con el catálogo). */
  app: { SELECT: boolean; INSERT: boolean; UPDATE: boolean; DELETE: boolean };
  /** Una fila válida para el laboratorio dado, si la aplicación inserta en la tabla. */
  insertar?: (laboratorio: string) => { sql: string; params: unknown[] };
  /** Un cambio válido para cualquier fila visible, si la aplicación actualiza la tabla. */
  actualizar?: string;
  /** Un borrado de toda fila visible, si la aplicación borra de la tabla. */
  borrar?: string;
}

export const FABRICAS: Record<string, Fabrica> = {
  'labden.persona_laboratorio': { app: { SELECT: true, INSERT: false, UPDATE: false, DELETE: false } },
  // Q2: sin lectura hasta que exista `tiene_permiso` (P3b); nunca escritura directa.
  'labden.bitacora': { app: { SELECT: false, INSERT: false, UPDATE: false, DELETE: false } },
  'labden_prueba.ordenes': {
    app: { SELECT: true, INSERT: true, UPDATE: true, DELETE: true },
    insertar: (laboratorio) => ({
      sql: "INSERT INTO labden_prueba.ordenes (laboratorio_id, folio, descripcion) VALUES ($1, 'COB-' || gen_random_uuid(), 'cobertura')",
      params: [laboratorio],
    }),
    actualizar: "UPDATE labden_prueba.ordenes SET descripcion = 'cambiada'",
    // Solo las órdenes que insertó la propia prueba: las demás tienen pagos que las referencian.
    borrar: "DELETE FROM labden_prueba.ordenes WHERE folio LIKE 'COB-%'",
  },
  'labden_prueba.pagos': {
    app: { SELECT: true, INSERT: true, UPDATE: false, DELETE: false },
    insertar: (laboratorio) => ({
      sql: 'INSERT INTO labden_prueba.pagos (laboratorio_id, orden_id, importe) VALUES ($1, $2, 5.00)',
      params: [laboratorio, laboratorio === ID.labB ? ID.ordenB : ID.ordenA],
    }),
  },
};

/**
 * Lista cerrada de excepciones: tablas con la columna `laboratorio_id` que son globales (sin seguridad por filas) y que la
 * aplicación no lee ni escribe. Para cada una, la prueba afirma que `labden_app` no tiene ningún privilegio.
 */
export const EXCEPCIONES_SIN_APP = ['labden.sesiones', 'labden.registro_sesiones'] as const;
