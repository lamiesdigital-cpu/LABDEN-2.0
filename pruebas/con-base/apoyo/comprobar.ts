// Comprobaciones compartidas de las pruebas con base. Toda aserción de seguridad corre con la cuenta real; el
// administrador solo siembra y lee el catálogo.
import type { Client, QueryResultRow } from 'pg';
import { expect } from 'vitest';

export function codigoDe(e: unknown): string | undefined {
  return typeof e === 'object' && e !== null && 'code' in e ? String(e.code) : undefined;
}

/**
 * La sentencia debe fallar (permiso, política, disparador, restricción). Corre dentro de un punto de guardado para que
 * la transacción de la prueba siga viva. Si la base la permitió, deshace el efecto y la prueba falla.
 */
export async function rechaza(
  c: Client,
  sql: string,
  params: unknown[] = [],
  sqlstate?: string | readonly string[],
): Promise<void> {
  await c.query('SAVEPOINT rechaza');
  let error: unknown;
  let permitida = false;
  try {
    await c.query(sql, params);
    permitida = true;
  } catch (e) {
    error = e;
  }
  await c.query('ROLLBACK TO SAVEPOINT rechaza');
  await c.query('RELEASE SAVEPOINT rechaza');
  expect(permitida, `la base permitió: ${sql}`).toBe(false);
  if (sqlstate !== undefined) {
    const esperados = typeof sqlstate === 'string' ? [sqlstate] : sqlstate;
    expect(esperados, `SQLSTATE obtenido ${codigoDe(error) ?? 'ninguno'} para: ${sql}`).toContain(codigoDe(error));
  }
}

export async function filas<T extends QueryResultRow = Record<string, unknown>>(
  c: Client,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return (await c.query<T>(sql, params)).rows;
}

export async function valor<T = unknown>(c: Client, sql: string, params: unknown[] = []): Promise<T> {
  const r = await c.query(sql, params);
  const fila = r.rows[0] as Record<string, unknown> | undefined;
  expect(fila, `la consulta no devolvió filas: ${sql}`).toBeDefined();
  return Object.values(fila ?? {})[0] as T;
}

/** Cuenta con `count(*)` (devuelve bigint como texto) y lo entrega como número. */
export async function contar(c: Client, sql: string, params: unknown[] = []): Promise<number> {
  return Number(await valor<string>(c, `SELECT count(*) FROM (${sql}) t`, params));
}

/** Una escritura que la seguridad por filas filtra no da error: afecta cero filas. */
export async function cerosFilas(c: Client, sql: string, params: unknown[] = []): Promise<void> {
  await c.query('SAVEPOINT ceros');
  const r = await c.query(sql, params);
  await c.query('ROLLBACK TO SAVEPOINT ceros');
  await c.query('RELEASE SAVEPOINT ceros');
  expect(r.rowCount, `se esperaban 0 filas afectadas: ${sql}`).toBe(0);
}

export function igual<T>(obtenido: T, esperado: T): void {
  expect(obtenido).toEqual(esperado);
}
