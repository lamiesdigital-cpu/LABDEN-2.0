// Ejecutor de migraciones (plan de P3, 5.1; decisión T1 con su comparativo en el PR de P3a).
// SQL numerado a mano en db/migraciones/NNNN_tema.sql, una transacción por archivo, sin migraciones «hacia abajo»: se
// corrige hacia adelante. Lo que registra y verifica:
// - nombres y números consecutivos desde 0001, sin repetidos;
// - la suma sha256 de cada migración ya aplicada: si el archivo cambió, la corrida se detiene (inmutabilidad,
//   AGENTS.md §4);
// - un solo ejecutor a la vez (bloqueo consultivo de PostgreSQL);
// - los mensajes de error dicen número, nombre y código SQLSTATE, nunca valores.
// Corre como `labden_dueno` (T2): no es superusuario y es el dueño de las tablas.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Client } from 'pg';

export class ErrorDeMigraciones extends Error {
  override readonly name = 'ErrorDeMigraciones';
}

export interface ArchivoMigracion {
  numero: number;
  nombre: string;
  archivo: string;
  sql: string;
  suma: string;
}

export interface MigracionAplicada {
  numero: number;
  nombre: string;
  suma_sha256: string;
}

const PATRON_NOMBRE = /^(\d{4})_([a-z0-9]+(?:_[a-z0-9]+)*)\.sql$/;
/** Propuesta (plan 5.1): una corrida que espera más de esto por otra o por un bloqueo de tabla se rinde. */
export const LOCK_TIMEOUT = '10s';
/** Clave del bloqueo consultivo: una sola corrida del ejecutor a la vez. */
const CLAVE_BLOQUEO = '7302611210001';

export function sumaSha256(texto: string): string {
  return createHash('sha256').update(texto, 'utf8').digest('hex');
}

export function validarNombres(nombres: readonly string[]): { numero: number; nombre: string; archivo: string }[] {
  const validos = nombres.map((archivo) => {
    const m = PATRON_NOMBRE.exec(archivo);
    if (!m) {
      throw new ErrorDeMigraciones(
        `Nombre de migración inválido: «${archivo}». Formato: NNNN_tema.sql, cuatro dígitos, minúsculas y guion bajo.`,
      );
    }
    return { numero: Number(m[1]), nombre: m[2] ?? '', archivo };
  });
  validos.sort((a, b) => a.numero - b.numero);
  validos.forEach((m, i) => {
    const anterior = validos[i - 1];
    if (anterior && anterior.numero === m.numero) {
      throw new ErrorDeMigraciones(
        `Número de migración repetido: ${m.numero} en «${anterior.archivo}» y «${m.archivo}».`,
      );
    }
    if (i === 0 && m.numero !== 1) {
      throw new ErrorDeMigraciones('Las migraciones deben empezar en 0001.');
    }
    if (anterior && m.numero !== anterior.numero + 1) {
      throw new ErrorDeMigraciones(
        `Los números deben ser consecutivos: hay un hueco entre ${anterior.numero} y ${m.numero}.`,
      );
    }
  });
  return validos;
}

/** El ejecutor envuelve cada archivo en su transacción, y no admite lo que no cabe en una (plan 5.1). */
export function rechazarTransaccionPropia(archivo: string, sql: string): void {
  // Sin comentarios ni cuerpos entre signos de dólar (un BEGIN … END de PL/pgSQL no abre una transacción).
  const sinComentarios = sql.replace(/--[^\n]*/g, '').replace(/(\$[A-Za-z_]*\$)[\s\S]*?\1/g, '$1$1');
  if (/^\s*(begin|commit|rollback|start\s+transaction|end)\b/im.test(sinComentarios)) {
    throw new ErrorDeMigraciones(
      `La migración «${archivo}» abre o cierra su propia transacción: el ejecutor ya lo hace.`,
    );
  }
  if (/create\s+(unique\s+)?index\s+concurrently/i.test(sinComentarios)) {
    throw new ErrorDeMigraciones(
      `La migración «${archivo}» usa CREATE INDEX CONCURRENTLY, que no cabe en una transacción: el ejecutor no lo admite.`,
    );
  }
}

export function leerMigraciones(carpeta: string): ArchivoMigracion[] {
  const nombres = readdirSync(carpeta).filter((f) => !f.startsWith('.'));
  return validarNombres(nombres).map((m) => {
    const sql = readFileSync(join(carpeta, m.archivo), 'utf8');
    rechazarTransaccionPropia(m.archivo, sql);
    return { ...m, sql, suma: sumaSha256(sql) };
  });
}

/** Devuelve lo que falta por aplicar y se detiene si lo ya aplicado no coincide con los archivos. */
export function pendientes(
  archivos: readonly ArchivoMigracion[],
  aplicadas: readonly MigracionAplicada[],
): ArchivoMigracion[] {
  const porNumero = new Map(archivos.map((a) => [a.numero, a]));
  for (const registrada of aplicadas) {
    const archivo = porNumero.get(registrada.numero);
    const etiqueta = String(registrada.numero).padStart(4, '0');
    if (!archivo) {
      throw new ErrorDeMigraciones(`Falta el archivo de la migración ya aplicada ${etiqueta} (${registrada.nombre}).`);
    }
    if (archivo.nombre !== registrada.nombre) {
      throw new ErrorDeMigraciones(`La migración ${etiqueta} cambió de nombre (registrada: ${registrada.nombre}).`);
    }
    if (archivo.suma !== registrada.suma_sha256) {
      throw new ErrorDeMigraciones(
        `La migración ${etiqueta} (${registrada.nombre}) ya aplicada fue editada: las migraciones son inmutables, se corrige con una nueva.`,
      );
    }
  }
  const ultima = aplicadas.reduce((m, a) => Math.max(m, a.numero), 0);
  const aplicadasSet = new Set(aplicadas.map((a) => a.numero));
  const fueraDeOrden = archivos.find((a) => a.numero < ultima && !aplicadasSet.has(a.numero));
  if (fueraDeOrden) {
    throw new ErrorDeMigraciones(
      `La migración ${String(fueraDeOrden.numero).padStart(4, '0')} (${fueraDeOrden.nombre}) apareció fuera de orden: ya hay aplicadas hasta la ${String(ultima).padStart(4, '0')}.`,
    );
  }
  return archivos.filter((a) => !aplicadasSet.has(a.numero));
}

const CREAR_REGISTRO = `
  CREATE TABLE IF NOT EXISTS labden.migraciones_aplicadas (
    numero integer PRIMARY KEY,
    nombre text NOT NULL,
    suma_sha256 text NOT NULL,
    aplicada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    aplicada_por name NOT NULL DEFAULT current_user
  );
  REVOKE ALL ON labden.migraciones_aplicadas FROM PUBLIC;
  GRANT SELECT ON labden.migraciones_aplicadas TO labden_respaldo;`;

function describirFallo(e: unknown): string {
  const codigo = typeof e === 'object' && e !== null && 'code' in e ? String(e.code) : 'desconocido';
  const detalle = process.env['LABDEN_MIGRACIONES_DETALLE'] === '1' && e instanceof Error ? ` (${e.message})` : '';
  return `SQLSTATE ${codigo}${detalle}`;
}

/**
 * Aplica las migraciones pendientes de `carpeta` con la conexión de `labden_dueno`. Devuelve los números aplicados.
 * Una migración que falla se deshace entera, no deja registro y detiene la corrida.
 */
export async function aplicarMigraciones(cliente: Client, carpeta: string): Promise<number[]> {
  const archivos = leerMigraciones(carpeta);
  await cliente.query(`SET lock_timeout = '${LOCK_TIMEOUT}'`);
  try {
    await cliente.query('SELECT pg_advisory_lock($1::bigint)', [CLAVE_BLOQUEO]);
  } catch (e) {
    throw new ErrorDeMigraciones(
      `No se obtuvo el bloqueo del ejecutor: otra corrida está en curso (${describirFallo(e)}).`,
    );
  }
  const hechas: number[] = [];
  try {
    await cliente.query(CREAR_REGISTRO);
    const registro = await cliente.query<MigracionAplicada>(
      'SELECT numero, nombre, suma_sha256 FROM labden.migraciones_aplicadas ORDER BY numero',
    );
    for (const m of pendientes(archivos, registro.rows)) {
      try {
        await cliente.query('BEGIN');
        await cliente.query(m.sql);
        await cliente.query(
          'INSERT INTO labden.migraciones_aplicadas (numero, nombre, suma_sha256) VALUES ($1, $2, $3)',
          [m.numero, m.nombre, m.suma],
        );
        await cliente.query('COMMIT');
        hechas.push(m.numero);
      } catch (e) {
        await cliente.query('ROLLBACK').catch(() => undefined);
        throw new ErrorDeMigraciones(`La migración ${m.archivo} falló y se deshizo: ${describirFallo(e)}.`);
      }
    }
  } finally {
    await cliente.query('SELECT pg_advisory_unlock($1::bigint)', [CLAVE_BLOQUEO]).catch(() => undefined);
  }
  return hechas;
}
