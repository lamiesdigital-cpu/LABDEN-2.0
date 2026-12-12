// Los dos caminos desde cero (AGENTS.md §4; plan de P3, 8.4; A9, A10, A11), cada uno sobre una base nueva sin migrar:
// - desarrollo: cuentas de base, migraciones y semillas (2 laboratorios de prueba con sus 7 roles, personas sin
//   contraseña y un operador);
// - instalación real: cuentas de base, migraciones y primer operador, sin ningún dato de ejemplo.
// En los dos, la matriz de permisos coincide con la anotada y toda tabla con `laboratorio_id` tiene su seguridad por filas
// forzada y su lectura del respaldo (A9). La evidencia de BD de los dos caminos se pega en el PR (A10).
import { CorreoFalsoLocal } from '@labden/correo';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { instalar } from '../../db/instalar.ts';
import { instalarPrimerOperador } from '../../db/primer-operador.ts';
import { exigirSemillasLocales, sembrarDesarrollo } from '../../db/semillas/sembrar.ts';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, filas } from './apoyo/comprobar.ts';
import { urlDeAdmin } from './apoyo/entorno.ts';
import { leerCatalogo, leerMatriz } from './apoyo/matriz.ts';

let desarrollo: BaseDePrueba;
let instalacion: BaseDePrueba;

const entornoDe = (b: BaseDePrueba) => ({ adminUrl: urlDeAdmin(b.entorno, b.nombre), claves: b.entorno.claves });

async function tablasConLaboratorio(b: BaseDePrueba): Promise<string[]> {
  const r = await filas<{ tabla: string }>(
    b.admin,
    `SELECT c.relname AS tabla FROM pg_class c
       JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'laboratorio_id' AND NOT a.attisdropped
      WHERE c.relnamespace = 'labden'::regnamespace AND c.relkind = 'r' ORDER BY 1`,
  );
  return r.map((x) => x.tabla);
}

async function comprobarA9yMatriz(b: BaseDePrueba): Promise<void> {
  const esperada = leerMatriz();
  const actual = await leerCatalogo(b.admin);
  expect(actual.tablas).toEqual(esperada.tablas);
  expect(actual.funciones).toEqual(esperada.funciones);
  const sinForzar = await filas(
    b.admin,
    `SELECT c.relname FROM pg_class c
       JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'laboratorio_id' AND NOT a.attisdropped
      WHERE c.relnamespace = 'labden'::regnamespace AND c.relkind = 'r'
        AND NOT (c.relrowsecurity AND c.relforcerowsecurity)
        AND c.relname <> ALL ($1)`,
    [['sesiones', 'registro_sesiones']],
  );
  expect(sinForzar).toEqual([]);
  const sinRespaldo = await filas(
    b.admin,
    `SELECT c.relname FROM pg_class c
       JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'laboratorio_id' AND NOT a.attisdropped
      WHERE c.relnamespace = 'labden'::regnamespace AND c.relkind = 'r' AND c.relrowsecurity
        AND NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polcmd = 'r'
                          AND 'labden_respaldo'::regrole = ANY (p.polroles))`,
  );
  expect(sinRespaldo).toEqual([]);
}

beforeAll(async () => {
  desarrollo = await crearBase({ migrada: false });
  instalacion = await crearBase({ migrada: false });
});
afterAll(async () => {
  await desarrollo.destruir();
  await instalacion.destruir();
});

describe('camino de desarrollo: base nueva, migraciones y semillas', () => {
  it('A9 las migraciones aplican sobre una base nueva y las semillas siembran 2 laboratorios con 7 roles cada uno', async () => {
    const aplicadas = await instalar(entornoDe(desarrollo));
    expect(aplicadas.length).toBeGreaterThanOrEqual(10);
    await sembrarDesarrollo(desarrollo.admin);
    expect(await contar(desarrollo.admin, 'SELECT 1 FROM labden.laboratorios')).toBe(2);
    const roles = await filas<{ n: string }>(
      desarrollo.admin,
      'SELECT count(*) AS n FROM labden.roles GROUP BY laboratorio_id',
    );
    expect(roles.map((r) => Number(r.n))).toEqual([7, 7]);
    expect(await contar(desarrollo.admin, 'SELECT 1 FROM labden.operadores')).toBe(1);
    // Personas sin contraseña: entran con el enlace de recuperación (P5), nunca con una clave escrita en el repositorio.
    expect(await contar(desarrollo.admin, 'SELECT 1 FROM labden.credenciales')).toBe(0);
    // Cada laboratorio tiene su titular del permiso protegido y su contacto de rescate.
    expect(await contar(desarrollo.admin, 'SELECT 1 FROM labden.permiso_protegido')).toBe(2);
    expect(await contar(desarrollo.admin, 'SELECT 1 FROM labden.contactos_rescate')).toBe(2);
  });

  it('las semillas solo usan correos de ejemplo y no corren dos veces', async () => {
    const correos = await filas<{ correo: string }>(desarrollo.admin, 'SELECT correo FROM labden.cuentas');
    for (const { correo } of correos) expect(correo).toMatch(/@ejemplo\.test$/);
    await expect(sembrarDesarrollo(desarrollo.admin)).rejects.toThrow('ya tiene laboratorios');
  });

  it('A9 la matriz de permisos y la seguridad por filas quedan como en la base de las pruebas', async () => {
    await comprobarA9yMatriz(desarrollo);
  });
});

describe('camino de instalación real: base nueva, migraciones y primer operador, sin datos de ejemplo', () => {
  it('A11 deja una sola cuenta y un solo operador, y cero filas en toda tabla con laboratorio_id', async () => {
    await instalar(entornoDe(instalacion));
    const dueno = await instalacion.cliente('labden_dueno');
    await instalarPrimerOperador(
      dueno,
      { correo: 'operadora@ejemplo.test', nombre: 'Operadora', origen: 'http://localhost:3000' },
      new CorreoFalsoLocal(),
    );
    expect(await contar(instalacion.admin, 'SELECT 1 FROM labden.cuentas')).toBe(1);
    expect(await contar(instalacion.admin, 'SELECT 1 FROM labden.operadores')).toBe(1);
    expect(await contar(instalacion.admin, 'SELECT 1 FROM labden.credenciales')).toBe(0);
    const tablas = await tablasConLaboratorio(instalacion);
    expect(tablas.length).toBeGreaterThanOrEqual(12);
    for (const tabla of tablas) {
      expect(await contar(instalacion.admin, `SELECT 1 FROM labden.${tabla}`), tabla).toBe(0);
    }
  });

  it('trae el catálogo: permisos, plantilla de 7 roles, tipos de bitácora, eventos de cuenta y operaciones críticas', async () => {
    expect(await contar(instalacion.admin, 'SELECT 1 FROM labden.plantilla_roles')).toBe(7);
    for (const tabla of [
      'permisos',
      'plantilla_roles_permisos',
      'tipos_accion',
      'eventos_cuenta',
      'operaciones_criticas',
    ]) {
      expect(await contar(instalacion.admin, `SELECT 1 FROM labden.${tabla}`), tabla).toBeGreaterThan(0);
    }
  });

  it('A9 la matriz de permisos y la seguridad por filas quedan como en la base de las pruebas', async () => {
    await comprobarA9yMatriz(instalacion);
  });
});

describe('instalar exige una base UTF8 (auditor-fable, recomendación 5 de P3a)', () => {
  it('sobre una base SQL_ASCII se niega antes de crear nada', async () => {
    const raiz = desarrollo.admin;
    const nombre = `${desarrollo.nombre}_ascii`;
    await raiz.query(`CREATE DATABASE ${nombre} ENCODING 'SQL_ASCII' LC_COLLATE 'C' LC_CTYPE 'C' TEMPLATE template0`);
    try {
      const url = new URL(urlDeAdmin(desarrollo.entorno, nombre));
      await expect(instalar({ adminUrl: url.toString(), claves: desarrollo.entorno.claves })).rejects.toThrow('UTF8');
    } finally {
      await raiz.query(`DROP DATABASE IF EXISTS ${nombre} WITH (FORCE)`);
    }
  });
});

describe('las semillas se niegan a correr fuera de local (plan de P3, 8.4)', () => {
  const LOCAL = 'postgres://u:c@127.0.0.1:5432/labden';
  it('sin LABDEN_ENTORNO=local, con NODE_ENV=production, en una plataforma gestionada o con una base que no es local, se niegan', () => {
    expect(() => {
      exigirSemillasLocales({ LABDEN_ENTORNO: 'local' }, LOCAL);
    }).not.toThrow();
    for (const [entorno, url] of [
      [{}, LOCAL],
      [{ LABDEN_ENTORNO: 'produccion' }, LOCAL],
      [{ LABDEN_ENTORNO: 'local', NODE_ENV: 'production' }, LOCAL],
      [{ LABDEN_ENTORNO: 'local', K_SERVICE: 'x' }, LOCAL],
      [{ LABDEN_ENTORNO: 'local' }, 'postgres://u:c@10.0.0.5:5432/labden?sslmode=verify-full'],
      [{ LABDEN_ENTORNO: 'local' }, 'no es una url'],
      [{ LABDEN_ENTORNO: 'local' }, 'postgres://u:c@localhost:5432/labden?host=bd.remota.example'],
      [{ LABDEN_ENTORNO: 'local' }, 'postgres://u:c@127.0.0.1:5432/labden?hostaddr=10.0.0.5'],
    ] as const) {
      expect(
        () => {
          exigirSemillasLocales(entorno, url);
        },
        JSON.stringify([entorno, url]),
      ).toThrow();
    }
  });
});
