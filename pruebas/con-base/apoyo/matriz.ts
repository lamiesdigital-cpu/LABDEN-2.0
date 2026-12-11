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

/** Las cuentas cuyo privilegio se anota. La dueña de las tablas (`labden_dueno`) se comprueba aparte, por regla. */
export const CUENTAS_ANOTADAS = ['labden_app', 'labden_auth', 'labden_funciones', 'labden_respaldo', 'PUBLIC'] as const;

type Cliente = import('pg').Client;

/** Lo que dice el catálogo ahora: la misma forma que la matriz esperada, para compararlas tal cual. */
export async function leerCatalogo(admin: Cliente): Promise<Pick<Matriz, 'tablas' | 'funciones'>> {
  const t = await admin.query<{ tabla: string; cuenta: string; privilegios: string[] }>(
    `SELECT c.relname AS tabla, CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS cuenta,
            array_agg(a.privilege_type::text ORDER BY a.privilege_type) AS privilegios
       FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
      WHERE c.relnamespace = 'labden'::regnamespace AND c.relkind = 'r' AND a.grantee <> c.relowner
      GROUP BY 1, 2`,
  );
  const col = await admin.query<{ tabla: string; cuenta: string; privilegio: string; columnas: string[] }>(
    `SELECT c.relname AS tabla, CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS cuenta,
            a.privilege_type::text AS privilegio, array_agg(t.attname::text ORDER BY t.attnum) AS columnas
       FROM pg_class c JOIN pg_attribute t ON t.attrelid = c.oid AND t.attnum > 0 AND NOT t.attisdropped,
            aclexplode(t.attacl) a
      WHERE c.relnamespace = 'labden'::regnamespace AND c.relkind = 'r' AND a.grantee <> c.relowner
      GROUP BY 1, 2, 3`,
  );
  const tablas: Matriz['tablas'] = {};
  const ref = (tabla: string, cuenta: string): PrivilegiosDeCuenta => {
    const porTabla = (tablas[`labden.${tabla}`] ??= {});
    return (porTabla[cuenta] ??= { tabla: [], columnas: {} });
  };
  for (const f of t.rows) ref(f.tabla, f.cuenta).tabla = f.privilegios;
  for (const f of col.rows) ref(f.tabla, f.cuenta).columnas[f.privilegio] = f.columnas;

  const fn = await admin.query<{
    firma: string;
    dueno: string;
    definer: boolean;
    search_path: string | null;
    ejecutan: string[];
  }>(
    `SELECT format('labden.%s(%s)', p.proname, pg_get_function_identity_arguments(p.oid)) AS firma,
            pg_get_userbyid(p.proowner)::text AS dueno, p.prosecdef AS definer,
            (SELECT substr(cfg, length('search_path=') + 1) FROM unnest(coalesce(p.proconfig, '{}')) cfg
              WHERE cfg LIKE 'search_path=%') AS search_path,
            coalesce((SELECT array_agg(DISTINCT (CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END))
                        FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                       WHERE a.privilege_type = 'EXECUTE' AND a.grantee <> p.proowner), '{}') AS ejecutan
       FROM pg_proc p WHERE p.pronamespace = 'labden'::regnamespace AND p.prokind = 'f'`,
  );
  const funciones: Matriz['funciones'] = {};
  for (const f of fn.rows.sort((a, b) => a.firma.localeCompare(b.firma))) {
    funciones[f.firma] = {
      dueno: f.dueno,
      ejecutan: [...f.ejecutan].sort(),
      definer: f.definer,
      searchPath: f.search_path ?? '',
    };
  }
  const ordenado: Matriz['tablas'] = {};
  for (const nombre of Object.keys(tablas).sort()) {
    const cuentas = tablas[nombre] ?? {};
    ordenado[nombre] = Object.fromEntries(
      Object.keys(cuentas)
        .sort()
        .map((c) => [c, cuentas[c] as PrivilegiosDeCuenta]),
    );
  }
  return { tablas: ordenado, funciones };
}
