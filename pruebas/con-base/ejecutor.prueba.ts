// Ejecutor de migraciones contra Postgres real (plan de P3, 5.1 y 8.2), con la cuenta real `labden_dueno`.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { aplicarMigraciones, ErrorDeMigraciones } from '../../db/ejecutor.ts';
import { CARPETA_MIGRACIONES } from '../../db/instalar.ts';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, filas, valor } from './apoyo/comprobar.ts';

let base: BaseDePrueba;
const carpetas: string[] = [];

function carpeta(archivos: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'labden-mig-'));
  carpetas.push(dir);
  for (const [nombre, sql] of Object.entries(archivos)) writeFileSync(join(dir, nombre), sql);
  return dir;
}

beforeAll(async () => {
  base = await crearBase({ migrada: false });
});
afterAll(async () => {
  await base.destruir();
  for (const d of carpetas) rmSync(d, { recursive: true, force: true });
});

describe('ejecutor de migraciones con base', () => {
  const m1 = 'CREATE TABLE labden.e_uno (x int);';
  const m2 = 'CREATE TABLE labden.e_dos (x int);';

  it('aplica en orden, registra con suma y autor, y corre como labden_dueno sin superusuario', async () => {
    const dir = carpeta({ '0001_uno.sql': m1, '0002_dos.sql': m2 });
    const dueno = await base.cliente('labden_dueno');
    expect(await aplicarMigraciones(dueno, dir)).toEqual([1, 2]);
    const reg = await filas<{ numero: number; nombre: string; suma_sha256: string; aplicada_por: string }>(
      base.admin,
      'SELECT numero, nombre, suma_sha256, aplicada_por FROM labden.migraciones_aplicadas ORDER BY numero',
    );
    expect(reg.map((r) => [r.numero, r.nombre, r.aplicada_por])).toEqual([
      [1, 'uno', 'labden_dueno'],
      [2, 'dos', 'labden_dueno'],
    ]);
    expect(reg[0]?.suma_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(await valor(base.admin, "SELECT rolsuper FROM pg_roles WHERE rolname = 'labden_dueno'")).toBe(false);
  });

  it('una segunda corrida no hace nada', async () => {
    const dir = carpeta({ '0001_uno.sql': m1, '0002_dos.sql': m2 });
    const dueno = await base.cliente('labden_dueno');
    expect(await aplicarMigraciones(dueno, dir)).toEqual([]);
  });

  it('un archivo ya aplicado que cambió detiene la corrida y no aplica nada nuevo', async () => {
    const dir = carpeta({
      '0001_uno.sql': `${m1} -- editada`,
      '0002_dos.sql': m2,
      '0003_tres.sql': 'CREATE TABLE labden.e_tres (x int);',
    });
    const dueno = await base.cliente('labden_dueno');
    await expect(aplicarMigraciones(dueno, dir)).rejects.toThrow(/inmutables/);
    expect(await contar(base.admin, "SELECT 1 FROM pg_class WHERE relname = 'e_tres'")).toBe(0);
  });

  it('un archivo faltante detiene la corrida', async () => {
    const dir = carpeta({ '0001_uno.sql': m1 });
    const dueno = await base.cliente('labden_dueno');
    await expect(aplicarMigraciones(dueno, dir)).rejects.toThrow(/Falta el archivo/);
  });

  it('un número fuera de orden detiene la corrida', async () => {
    // La 0001 y la 0002 ya están; una carpeta cuya serie salta no pasa ni la validación de nombres.
    const dir = carpeta({ '0001_uno.sql': m1, '0002_dos.sql': m2, '0004_cuatro.sql': 'SELECT 1;' });
    const dueno = await base.cliente('labden_dueno');
    await expect(aplicarMigraciones(dueno, dir)).rejects.toThrow(/consecutivos/);
  });

  it('una migración que falla se deshace entera, no deja registro y su error no trae valores', async () => {
    const dir = carpeta({
      '0001_uno.sql': m1,
      '0002_dos.sql': m2,
      '0003_mala.sql': "CREATE TABLE labden.e_mala (x int);\nSELECT 'valor-secreto-xyz'::uuid;",
    });
    const dueno = await base.cliente('labden_dueno');
    const error = await aplicarMigraciones(dueno, dir).then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ErrorDeMigraciones);
    const mensaje = (error as Error).message;
    expect(mensaje).toContain('0003_mala.sql');
    expect(mensaje).toContain('22P02');
    expect(mensaje).not.toContain('valor-secreto-xyz');
    expect(await contar(base.admin, "SELECT 1 FROM pg_class WHERE relname = 'e_mala'")).toBe(0);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.migraciones_aplicadas WHERE numero = 3')).toBe(0);
  });

  it('dos corridas simultáneas no se pisan: cada migración se aplica una sola vez', async () => {
    const dir = carpeta({
      '0001_uno.sql': m1,
      '0002_dos.sql': m2,
      '0003_lenta.sql': 'CREATE TABLE labden.e_lenta (x int); SELECT pg_sleep(1);',
    });
    const a = await base.cliente('labden_dueno');
    const b = await base.cliente('labden_dueno');
    const [ra, rb] = await Promise.all([aplicarMigraciones(a, dir), aplicarMigraciones(b, dir)]);
    expect([...ra, ...rb]).toEqual([3]);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.migraciones_aplicadas WHERE numero = 3')).toBe(1);
  });

  it('una carpeta vacía no aplica nada ni falla', async () => {
    const dir = carpeta({});
    mkdirSync(dir, { recursive: true });
    const base2 = await crearBase({ migrada: false });
    try {
      const dueno = await base2.cliente('labden_dueno');
      expect(await aplicarMigraciones(dueno, dir)).toEqual([]);
    } finally {
      await base2.destruir();
    }
  });
});

describe('las migraciones reales no dependen de los privilegios por defecto (revisor-spec, hallazgo 2)', () => {
  it('ADR-0002 aunque falte la entrada de privilegios por defecto, ninguna función queda ejecutable por PUBLIC', async () => {
    const base2 = await crearBase({ migrada: false });
    try {
      // Una base donde la entrada que pone `prepararBase` se perdió: las funciones nacerían ejecutables por todos.
      await base2.admin.query(
        'ALTER DEFAULT PRIVILEGES FOR ROLE labden_funciones GRANT EXECUTE ON FUNCTIONS TO PUBLIC',
      );
      const dueno = await base2.cliente('labden_dueno');
      await aplicarMigraciones(dueno, CARPETA_MIGRACIONES);
      const abiertas = await filas<{ proname: string }>(
        base2.admin,
        `SELECT p.proname FROM pg_proc p
          WHERE p.pronamespace = 'labden'::regnamespace
            AND (p.proacl IS NULL OR EXISTS (SELECT 1 FROM aclexplode(p.proacl) a
                                              WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE'))
          ORDER BY 1`,
      );
      expect(abiertas.map((f) => f.proname)).toEqual([]);
    } finally {
      await base2.destruir();
    }
  });
});
