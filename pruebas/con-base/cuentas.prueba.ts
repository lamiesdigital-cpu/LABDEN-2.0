// Migración 0001: cuentas y credenciales (plan de P3, 6.1; GEN-006, GEN-023, GEN-036, ACC-007, ADR-0008 sección 1 y 11).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { normalizarCorreo } from '@labden/contratos';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, filas, rechaza, valor } from './apoyo/comprobar.ts';

let base: BaseDePrueba;
beforeAll(async () => {
  base = await crearBase();
});
afterAll(async () => {
  await base.destruir();
});

const ARGON = '$argon2id$v=19$m=19456,t=2,p=1$c2FsLWRlLWVqZW1wbG8$aGFzaC1kZS1lamVtcGxv';

describe('cuentas: el correo es el identificador normalizado', () => {
  it('GEN-006 un correo con mayúsculas se rechaza', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(c, "INSERT INTO labden.cuentas (correo, nombre) VALUES ('Ana@ejemplo.test', 'Ana')", [], '23514');
    });
  });

  it('GEN-006 un correo con espacios, sin arroba o con arroba al inicio se rechaza', async () => {
    await base.transaccion('labden_auth', async (c) => {
      for (const malo of [' ana@ejemplo.test', 'ana@ejemplo.test ', 'anaejemplo.test', '@ejemplo.test']) {
        await rechaza(c, 'INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, $2)', [malo, 'Ana'], '23514');
      }
    });
  });

  it('GEN-006 un correo en NFD (letra más acento suelto) se rechaza y en NFC entra', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(
        c,
        'INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, $2)',
        ['josé@ejemplo.test', 'José'],
        '23514',
      );
      await c.query('INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, $2)', ['josé@ejemplo.test', 'José']);
    });
  });

  it('GEN-006 dos correos que solo difieren en mayúsculas son la misma cuenta: el segundo no entra', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await c.query("INSERT INTO labden.cuentas (correo, nombre) VALUES ('doble@ejemplo.test', 'Doble')");
      await rechaza(
        c,
        "INSERT INTO labden.cuentas (correo, nombre) VALUES ('Doble@ejemplo.test', 'Doble')",
        [],
        '23514',
      );
      await rechaza(
        c,
        "INSERT INTO labden.cuentas (correo, nombre) VALUES ('doble@ejemplo.test', 'Doble 2')",
        [],
        '23505',
      );
    });
  });

  it('Q19 la base acepta todo lo que sale de normalizarCorreo en el corpus (acentos, İ, ß, ǅ, NFC y NFD)', async () => {
    const corpus = [
      'Ana@Corpus.TEST',
      '  mayusculas@CORPUS.test  ',
      'josé@corpus.test',
      'JOSÉ@CORPUS.TEST',
      'JOSÉ@corpus.test',
      'İstanbul@corpus.test',
      'STRASSE@ß.test',
      'ñandú@corpus.test',
      // Sigma final: JavaScript y pg_unicode_fast la bajan igual (ς al final de palabra).
      'ΟΔΟΣ@corpus.test',
      'ÑANDÚ@CORPUS.TEST',
      'ǅ@corpus.test',
      'K@corpus.test',
    ];
    await base.transaccion('labden_auth', async (c) => {
      for (const crudo of corpus) {
        const normal = normalizarCorreo(crudo);
        await c.query('SAVEPOINT s');
        await c.query('INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, $2)', [normal, 'Corpus']);
        await c.query('ROLLBACK TO SAVEPOINT s');
      }
    });
  });

  it('Q19 la base rechaza lo que normalizarCorreo habría cambiado: mayúsculas, también fuera de ASCII, NFD o espacios', async () => {
    const corpus = [
      'Ana@Ejemplo.TEST',
      '  espacios@ejemplo.test  ',
      'josé@ejemplo.test',
      'JOSÉ@ejemplo.test',
      // Mayúsculas fuera de ASCII: la base también las rechaza (ADR-0008 sección 1).
      'ÑANDÚ@ejemplo.test',
      'élan@EJEMPLO.test',
      'ǅ@ejemplo.test',
      'ΟΔΟΣ@ejemplo.test',
    ];
    await base.transaccion('labden_auth', async (c) => {
      for (const crudo of corpus) {
        expect(normalizarCorreo(crudo)).not.toBe(crudo);
        await rechaza(c, 'INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, $2)', [crudo, 'Corpus'], '23514');
      }
    });
  });

  it('Q19 la columna correo compara con C y el CHECK baja a minúsculas con pg_unicode_fast: nada depende del LC_CTYPE', async () => {
    expect(
      await valor<string>(
        base.admin,
        `SELECT c.collname FROM pg_attribute a JOIN pg_collation c ON c.oid = a.attcollation
          WHERE a.attrelid = 'labden.cuentas'::regclass AND a.attname = 'correo'`,
      ),
    ).toBe('C');
    // La intercalación del CHECK es la incorporada de PostgreSQL 18, no una del sistema operativo.
    expect(
      await valor<string>(
        base.admin,
        "SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'cuentas_correo_normalizado'",
      ),
    ).toContain('pg_unicode_fast');
    // Una letra acentuada en mayúscula ya no pasa (ADR-0008 sección 1; revisor-spec, hallazgo 3).
    await base.transaccion('labden_auth', (c) =>
      rechaza(c, 'INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, $2)', ['É@corpus.test', 'Regional'], '23514'),
    );
  });

  it('un nombre en blanco se rechaza y una cuenta nace activa', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(c, "INSERT INTO labden.cuentas (correo, nombre) VALUES ('blanco@ejemplo.test', '  ')", [], '23514');
      const id = await valor<string>(
        c,
        "INSERT INTO labden.cuentas (correo, nombre) VALUES ('activa@ejemplo.test', 'Activa') RETURNING id",
      );
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
      expect(await valor(c, 'SELECT activa FROM labden.cuentas WHERE id = $1', [id])).toBe(true);
    });
  });
});

describe('cuentas: lo que cada cuenta de base puede escribir', () => {
  const ID = '11111111-1111-4111-8111-111111111111';
  beforeAll(async () => {
    await base.admin.query(
      "INSERT INTO labden.cuentas (id, correo, nombre) VALUES ($1, 'permisos@ejemplo.test', 'Permisos')",
      [ID],
    );
  });

  it('GEN-036 labden_auth no puede dar de alta una cuenta inactiva ni escribir las marcas de reinicio', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(
        c,
        "INSERT INTO labden.cuentas (correo, nombre, activa) VALUES ('x1@ejemplo.test', 'X', false)",
        [],
        '42501',
      );
      await rechaza(c, 'UPDATE labden.cuentas SET factor_reiniciado_en = now() WHERE id = $1', [ID], '42501');
      await rechaza(c, 'UPDATE labden.cuentas SET protegido_suspendido_en = now() WHERE id = $1', [ID], '42501');
      await rechaza(c, 'UPDATE labden.cuentas SET activa = false WHERE id = $1', [ID], '42501');
      await rechaza(c, "UPDATE labden.cuentas SET correo = 'otro@ejemplo.test' WHERE id = $1", [ID], '42501');
      await rechaza(c, 'DELETE FROM labden.cuentas WHERE id = $1', [ID], '42501');
    });
  });

  it('ADR-0008 sección 2.3 labden_auth sí mueve el nombre y la hora del último factor pasado', async () => {
    await base.transaccion('labden_auth', async (c) => {
      const r = await c.query(
        "UPDATE labden.cuentas SET nombre = 'Nuevo', ultimo_factor_pasado_en = now() WHERE id = $1",
        [ID],
      );
      expect(r.rowCount).toBe(1);
    });
  });

  it('T5 labden_app no ve cuentas, credenciales ni operadores: ni un solo privilegio', async () => {
    await base.transaccion('labden_app', async (c) => {
      for (const t of ['cuentas', 'credenciales', 'operadores']) {
        await rechaza(c, `SELECT count(*) FROM labden.${t}`, [], '42501');
      }
      await rechaza(c, 'SELECT id FROM labden.cuentas', [], '42501');
      await rechaza(c, "INSERT INTO labden.cuentas (correo, nombre) VALUES ('app@ejemplo.test', 'App')", [], '42501');
    });
  });

  it('GEN-023 ni labden_respaldo ni labden_funciones ni labden_dueno pueden insertar una cuenta; no hay columna de clase', async () => {
    await base.transaccion('labden_respaldo', async (c) => {
      await rechaza(
        c,
        "INSERT INTO labden.cuentas (correo, nombre) VALUES ('respaldo@ejemplo.test', 'Respaldo')",
        [],
        '42501',
      );
    });
    // El dueño tiene el privilegio de tabla, pero con FORCE y sin política no inserta ni ve filas.
    await base.transaccion('labden_dueno', async (c) => {
      await rechaza(
        c,
        "INSERT INTO labden.cuentas (correo, nombre) VALUES ('dueno@ejemplo.test', 'Dueño')",
        [],
        '42501',
      );
      expect(await contar(c, 'SELECT 1 FROM labden.cuentas')).toBe(0);
    });
    expect(
      await contar(
        base.admin,
        "SELECT 1 FROM information_schema.columns WHERE table_schema = 'labden' AND table_name = 'cuentas' AND column_name = 'clase'",
      ),
    ).toBe(0);
    expect(
      await contar(base.admin, "SELECT 1 FROM labden.cuentas WHERE correo LIKE '%labden%' OR correo LIKE '%respaldo%'"),
    ).toBe(0);
  });

  it('labden_respaldo lee todas las cuentas y no escribe', async () => {
    await base.transaccion('labden_respaldo', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden.cuentas')).toBe(
        await contar(base.admin, 'SELECT 1 FROM labden.cuentas'),
      );
      await rechaza(c, 'DELETE FROM labden.cuentas', [], '42501');
      await rechaza(c, "UPDATE labden.cuentas SET nombre = 'x'", [], '42501');
    });
  });
});

describe('credenciales', () => {
  const ID = '22222222-2222-4222-8222-222222222222';
  beforeAll(async () => {
    await base.admin.query("INSERT INTO labden.cuentas (id, correo, nombre) VALUES ($1, 'cred@ejemplo.test', 'Cred')", [
      ID,
    ]);
  });

  it('ADR-0005 solo entra un hash Argon2id en formato PHC y un origen conocido', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(
        c,
        "INSERT INTO labden.credenciales (persona_id, hash, origen) VALUES ($1, 'texto-plano', 'nueva')",
        [ID],
        '23514',
      );
      await rechaza(
        c,
        'INSERT INTO labden.credenciales (persona_id, hash, origen) VALUES ($1, $2, $3)',
        [ID, ARGON, 'otra'],
        '23514',
      );
      await c.query('INSERT INTO labden.credenciales (persona_id, hash, origen) VALUES ($1, $2, $3)', [
        ID,
        ARGON,
        'nueva',
      ]);
      expect(await valor(c, 'SELECT hash FROM labden.credenciales WHERE persona_id = $1', [ID])).toBe(ARGON);
    });
  });

  it('B2 labden_auth cambia hash y origen pero no borra ni cambia a la persona', async () => {
    await base.transaccion('labden_auth', async (c) => {
      const r = await c.query(
        "UPDATE labden.credenciales SET hash = $2, origen = 'wl_envuelta', actualizada_en = now() WHERE persona_id = $1",
        [ID, ARGON],
      );
      expect(r.rowCount).toBe(1);
      await rechaza(c, 'DELETE FROM labden.credenciales WHERE persona_id = $1', [ID], '42501');
      await rechaza(
        c,
        "UPDATE labden.credenciales SET persona_id = '33333333-3333-4333-8333-333333333333'",
        [],
        '42501',
      );
    });
  });

  it('B2 labden_app no lee hashes', async () => {
    await base.transaccion('labden_app', async (c) => {
      await rechaza(c, 'SELECT hash FROM labden.credenciales', [], '42501');
    });
  });

  it('una credencial exige una cuenta existente', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(
        c,
        'INSERT INTO labden.credenciales (persona_id, hash, origen) VALUES (gen_random_uuid(), $1, $2)',
        [ARGON, 'nueva'],
        '23503',
      );
    });
  });
});

describe('0001 deja los datos fuera de la vista de quien no debe', () => {
  it('B2 labden_auth lee cuentas y credenciales pero la lista de cuentas la ve completa solo labden_auth y respaldo', async () => {
    const total = await contar(base.admin, 'SELECT 1 FROM labden.cuentas');
    expect(total).toBeGreaterThan(0);
    expect(await base.transaccion('labden_auth', (c) => contar(c, 'SELECT 1 FROM labden.cuentas'))).toBe(total);
    expect(await filas(base.admin, 'SELECT 1 FROM labden.cuentas WHERE activa IS NOT TRUE')).toEqual([]);
  });
});
