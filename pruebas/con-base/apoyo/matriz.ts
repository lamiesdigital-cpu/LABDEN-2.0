// Lectura de la matriz de permisos esperada (T11). El JSON es la lista de lo que cada cuenta puede hacer: cualquier
// privilegio nuevo falla las pruebas hasta que se anote aquí, y cada PR revisa ese cambio.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface PrivilegiosDeCuenta {
  /** Privilegios de tabla (ACL explícita de la tabla). */
  tabla: string[];
  /** Privilegios por columna: privilegio -> columnas. */
  columnas: Record<string, string[]>;
}

export interface Matriz {
  tablasGlobales: string[];
  /** `esquema.tabla` -> cuenta (o PUBLIC) -> privilegios. */
  tablas: Record<string, Record<string, PrivilegiosDeCuenta>>;
  /** `esquema.funcion(argumentos)` -> quién la ejecuta (dueño aparte) y sus atributos. */
  funciones: Record<string, { dueno: string; ejecutan: string[]; definer: boolean; searchPath: string }>;
}

export function leerMatriz(): Matriz {
  return JSON.parse(readFileSync(join(import.meta.dirname, 'matriz-esperada.json'), 'utf8')) as Matriz;
}
