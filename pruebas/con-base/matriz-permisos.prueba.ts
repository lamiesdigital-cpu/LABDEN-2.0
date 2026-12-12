// Matriz de permisos (T11; plan de P3, 8.2): lo que cada cuenta puede hacer, de tabla, de columna y de función, contra la
// lista escrita en `apoyo/matriz-esperada.json`. Cualquier privilegio nuevo, de más o de menos, falla hasta que se
// anota ahí, y el PR que lo anota lo muestra. La lista se escribió a mano contra la sección 6 y 7 del plan; el catálogo
// solo la compara. `LABDEN_REGENERAR_MATRIZ=1` escribe el catálogo actual para revisarlo línea a línea con `git diff`, y
// esa corrida siempre falla: una corrida que regenera nunca puede salir en verde (revisor-seguridad, menor 5).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { filas, valor } from './apoyo/comprobar.ts';
import { leerCatalogo, leerMatriz } from './apoyo/matriz.ts';

let base: BaseDePrueba;
beforeAll(async () => {
  base = await crearBase();
});
afterAll(async () => {
  await base.destruir();
});

describe('matriz de permisos contra el catálogo (T11)', () => {
  it('regenerar (solo con LABDEN_REGENERAR_MATRIZ=1)', async () => {
    if (process.env['LABDEN_REGENERAR_MATRIZ'] !== '1') return;
    const { tablasGlobales } = leerMatriz();
    const actual = await leerCatalogo(base.admin);
    writeFileSync(
      join(import.meta.dirname, 'apoyo', 'matriz-esperada.json'),
      JSON.stringify({ tablasGlobales, ...actual }, null, 2) + '\n',
    );
    expect.fail('matriz regenerada: revisa el diff y vuelve a correr sin LABDEN_REGENERAR_MATRIZ');
  });

  it('los privilegios de tabla y de columna de cada cuenta son exactamente los anotados', async () => {
    const esperada = leerMatriz().tablas;
    const actual = (await leerCatalogo(base.admin)).tablas;
    expect(Object.keys(actual)).toEqual(Object.keys(esperada));
    for (const tabla of Object.keys(esperada)) expect(actual[tabla], tabla).toEqual(esperada[tabla]);
  });

  it('las funciones, su dueña, quién las ejecuta, SECURITY DEFINER y search_path son exactamente los anotados', async () => {
    const esperada = leerMatriz().funciones;
    const actual = (await leerCatalogo(base.admin)).funciones;
    expect(Object.keys(actual)).toEqual(Object.keys(esperada));
    for (const f of Object.keys(esperada)) expect(actual[f], f).toEqual(esperada[f]);
  });

  it('toda función de labden es de labden_funciones, SECURITY DEFINER, con search_path fijo y sin EXECUTE para PUBLIC', async () => {
    const funciones = (await leerCatalogo(base.admin)).funciones;
    expect(Object.keys(funciones).length).toBeGreaterThan(15);
    for (const [firma, f] of Object.entries(funciones)) {
      expect(f.dueno, firma).toBe('labden_funciones');
      expect(f.definer, firma).toBe(true);
      expect(f.searchPath, firma).toBe('pg_catalog, pg_temp');
      expect(f.ejecutan, firma).not.toContain('PUBLIC');
    }
  });

  it('ninguna tabla de labden tiene privilegios para PUBLIC', async () => {
    for (const [tabla, cuentas] of Object.entries((await leerCatalogo(base.admin)).tablas)) {
      expect(Object.keys(cuentas), tabla).not.toContain('PUBLIC');
    }
  });

  it('T5 labden_app no tiene privilegio alguno, de tabla ni de columna, sobre ninguna tabla global sin RLS', async () => {
    const { tablasGlobales } = leerMatriz();
    const tablas = (await leerCatalogo(base.admin)).tablas;
    for (const global of tablasGlobales) {
      expect(tablas[`labden.${global}`]?.['labden_app'], global).toBeUndefined();
    }
  });

  it('T8 labden_auth no escribe confirmado_en, factor_reiniciado_en ni protegido_suspendido_en, ni activa', async () => {
    const tablas = (await leerCatalogo(base.admin)).tablas;
    const prohibidas: Record<string, string[]> = {
      'labden.factores_totp': ['confirmado_en'],
      'labden.llaves_acceso': ['confirmado_en'],
      'labden.cuentas': ['factor_reiniciado_en', 'protegido_suspendido_en', 'activa'],
    };
    for (const [tabla, columnas] of Object.entries(prohibidas)) {
      const p = tablas[tabla]?.['labden_auth'];
      for (const columna of columnas) {
        for (const privilegio of ['INSERT', 'UPDATE']) {
          expect(p?.columnas[privilegio] ?? [], `${tabla} ${privilegio}`).not.toContain(columna);
        }
        expect(p?.tabla ?? [], tabla).not.toContain('UPDATE');
        expect(p?.tabla ?? [], tabla).not.toContain('INSERT');
      }
    }
  });

  it('Q2 labden_app solo lee la bitácora por columnas, sin el identificador global del autor (P3b, GEN-006)', async () => {
    expect((await leerCatalogo(base.admin)).tablas['labden.bitacora']?.['labden_app']).toEqual({
      tabla: [],
      columnas: {
        SELECT: [
          'laboratorio_id',
          'id',
          'creada_en',
          'autor_relacion_id',
          'es_operador',
          'modo',
          'accion',
          'sobre_tipo',
          'sobre_id',
          'detalle',
        ],
      },
    });
  });

  it('AUD-003 la dueña tiene todos los privilegios de tabla, salvo UPDATE, DELETE y TRUNCATE en las tres tablas de solo agregar', async () => {
    const todas = ['DELETE', 'INSERT', 'REFERENCES', 'SELECT', 'TRIGGER', 'TRUNCATE', 'UPDATE'];
    const soloAgregar = ['bitacora', 'bitacora_cuentas', 'registro_sesiones'];
    const tablas = await filas<{ relname: string }>(
      base.admin,
      "SELECT relname FROM pg_class WHERE relnamespace = 'labden'::regnamespace AND relkind = 'r' ORDER BY 1",
    );
    for (const { relname } of tablas) {
      const tiene: string[] = [];
      for (const p of todas) {
        const si = await valor<boolean>(base.admin, 'SELECT has_table_privilege($1, $2::regclass, $3)', [
          'labden_dueno',
          `labden.${relname}`,
          p,
        ]);
        if (si) tiene.push(p);
      }
      const esperado = soloAgregar.includes(relname)
        ? todas.filter((p) => !['UPDATE', 'DELETE', 'TRUNCATE'].includes(p))
        : todas;
      expect(tiene, relname).toEqual(esperado);
    }
  });
});
