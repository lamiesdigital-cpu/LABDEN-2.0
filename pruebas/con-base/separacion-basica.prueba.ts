// Comprobaciones 4 a 41 de la prueba de concepto de ADR-0002 (pruebas/poc/adr-0002/pruebas.sql), con las cuentas reales:
// cuentas de base, separación básica, B1, B2 y B3. «POC n» es el número de la comprobación en esa prueba (la lista está
// en el PR). Cambios al portar: la aplicación ya no lee `cuentas` (T5) y las tablas de órdenes son `labden_prueba.*`.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { leerMatriz } from './apoyo/matriz.ts';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { cerosFilas, contar, filas, rechaza, valor } from './apoyo/comprobar.ts';
import { abrirSesion, ID, sembrarMundo } from './apoyo/escenario.ts';

let base: BaseDePrueba;
const app = <T>(token: string, fn: (c: import('pg').Client) => Promise<T>) => base.conSesion(token, 'labden_app', fn);

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await abrirSesion(base, 'tok-ana', { persona: ID.ana, laboratorio: ID.labA });
  await abrirSesion(base, 'tok-beto', { persona: ID.beto, laboratorio: ID.labB });
  await abrirSesion(base, 'tok-dora', { persona: ID.dora });
  await abrirSesion(base, 'tok-oscar', { persona: ID.oscar, estado: 'pasado' });
});
afterAll(async () => {
  await base.destruir();
});

describe('POC 0. cuentas de base (GEN-100, GEN-103)', () => {
  it('POC 4 · GEN-103 ninguna cuenta de servicio es superusuario ni tiene BYPASSRLS', async () => {
    expect(
      await contar(base.admin, "SELECT 1 FROM pg_roles WHERE rolname LIKE 'labden\\_%' AND (rolsuper OR rolbypassrls)"),
    ).toBe(0);
  });

  it('POC 5 · GEN-100 toda tabla de labden tiene la seguridad por filas forzada, salvo las globales listadas', async () => {
    const sinForce = await filas<{ relname: string }>(
      base.admin,
      "SELECT relname FROM pg_class WHERE relnamespace = 'labden'::regnamespace AND relkind = 'r' AND NOT relforcerowsecurity ORDER BY relname",
    );
    expect(sinForce.map((r) => r.relname)).toEqual(leerMatriz().tablasGlobales);
  });
});

describe('POC 1. separación básica (GEN-100, GEN-101, GEN-104, GEN-004)', () => {
  it('POC 6 · GEN-100 Ana ve solo las órdenes de A', () =>
    app('tok-ana', async (c) => {
      const f = await filas<{ folio: string }>(c, 'SELECT folio FROM labden_prueba.ordenes');
      expect(f.map((x) => x.folio)).toEqual(['A-1']);
    }));

  it('POC 7 · GEN-104 Ana no ve la orden de B ni buscándola por id (igual que inexistente)', () =>
    app('tok-ana', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes WHERE id = $1', [ID.ordenB])).toBe(0);
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes WHERE id = gen_random_uuid()')).toBe(0);
    }));

  it('POC 8 · GEN-100 Ana no puede cambiar la orden de B', () =>
    app('tok-ana', (c) =>
      cerosFilas(c, "UPDATE labden_prueba.ordenes SET descripcion = 'x' WHERE id = $1", [ID.ordenB]),
    ));

  it('POC 9 · GEN-100 Ana no puede borrar la orden de B', () =>
    app('tok-ana', (c) => cerosFilas(c, 'DELETE FROM labden_prueba.ordenes WHERE id = $1', [ID.ordenB])));

  it('POC 10 · GEN-100 Ana no puede crear una orden en B', () =>
    app('tok-ana', (c) =>
      rechaza(
        c,
        "INSERT INTO labden_prueba.ordenes (laboratorio_id, folio, descripcion) VALUES ($1, 'B-9', 'x')",
        [ID.labB],
        '42501',
      ),
    ));

  it('POC 11 · GEN-100 Ana no puede mover su orden al laboratorio B', () =>
    app('tok-ana', (c) =>
      rechaza(c, "UPDATE labden_prueba.ordenes SET laboratorio_id = $1 WHERE folio = 'A-1'", [ID.labB], '42501'),
    ));

  it('POC 12 · GEN-101 un pago de A no puede apuntar a la orden de B (llave compuesta)', () =>
    app('tok-ana', (c) =>
      rechaza(
        c,
        'INSERT INTO labden_prueba.pagos (laboratorio_id, orden_id, importe) VALUES ($1, $2, 10.00)',
        [ID.labA, ID.ordenB],
        '23503',
      ),
    ));

  it('POC 13 · GEN-004 el folio B-1 se puede repetir en A (la unicidad incluye laboratorio_id, sin revelar a B)', () =>
    app('tok-ana', async (c) => {
      await c.query("INSERT INTO labden_prueba.ordenes (laboratorio_id, folio, descripcion) VALUES ($1, 'B-1', 'x')", [
        ID.labA,
      ]);
      expect(await contar(c, "SELECT 1 FROM labden_prueba.ordenes WHERE folio = 'B-1'")).toBe(1);
    }));

  it('POC 14 · GEN-045 sin token no se ve nada (falla cerrada)', async () => {
    await base.transaccion('labden_app', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes')).toBe(0);
    });
  });

  it('POC 15 · GEN-045 token vacío: no se ve nada', () =>
    app('', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes')).toBe(0);
    }));

  it('POC 16 · GEN-045 token inventado: no se ve nada', () =>
    app('token-inventado', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes')).toBe(0);
    }));

  it('POC 17 · GEN-102 fijar a mano una variable de laboratorio no da acceso a nada', () =>
    app('', async (c) => {
      await c.query("SELECT set_config('app.laboratorio_id', $1, true)", [ID.labB]);
      expect(await contar(c, 'SELECT 1 FROM labden_prueba.ordenes')).toBe(0);
    }));
});

describe('POC 2. B1: la aplicación no crea ni cambia sesiones ni cuentas (GEN-102, GEN-103, GEN-006)', () => {
  it('POC 18 · GEN-102 B1: la aplicación no puede cambiar su sesión al laboratorio B', () =>
    app('tok-ana', (c) => rechaza(c, 'UPDATE labden.sesiones SET laboratorio_id = $1', [ID.labB], '42501')));

  it('POC 19 · GEN-102 B1: la aplicación no puede crear una sesión para Beto', () =>
    app('tok-ana', (c) =>
      rechaza(
        c,
        `INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, vence, cadena_id, estado_factor)
         VALUES (sha256(convert_to('falsa', 'UTF8')), $1, $2, now() + interval '1 hour', gen_random_uuid(), 'sin_factor')`,
        [ID.beto, ID.labB],
        '42501',
      ),
    ));

  it('POC 20 · GEN-102 B1: la aplicación no puede leer las sesiones', () =>
    app('tok-ana', (c) => rechaza(c, 'SELECT count(*) FROM labden.sesiones', [], '42501')));

  it('POC 21 · GEN-103 B1: la aplicación no puede cambiar el correo de una cuenta (secuestro por recuperación)', () =>
    app('tok-ana', (c) =>
      rechaza(c, "UPDATE labden.cuentas SET correo = 'atacante@ejemplo.test' WHERE id = $1", [ID.beto], '42501'),
    ));

  it('POC 22 · GEN-011 B1: la aplicación no puede hacerse operador', () =>
    app('tok-ana', (c) => rechaza(c, 'INSERT INTO labden.operadores (persona_id) VALUES ($1)', [ID.ana], '42501')));

  it('POC 23 · GEN-006 B1: ni el módulo de inicio de sesión puede poner a Ana en el laboratorio B', async () => {
    await base.transaccion('labden_auth', async (c) => {
      // Cambiar el laboratorio de una fila existente: sin permiso de columna y, aunque lo tuviera, lo rechaza el disparador.
      await rechaza(
        c,
        "UPDATE labden.sesiones SET laboratorio_id = $1 WHERE token_hash = sha256(convert_to('tok-ana', 'UTF8'))",
        [ID.labB],
        '42501',
      );
      // Y abrir una sesión nueva para Ana en B tampoco: Ana no pertenece a B.
      await rechaza(
        c,
        `INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, vence, cadena_id, estado_factor)
         VALUES (sha256(convert_to('ana-en-b', 'UTF8')), $1, $2, now() + interval '1 hour', gen_random_uuid(), 'sin_factor')`,
        [ID.ana, ID.labB],
        '42501',
      );
    });
  });

  it('POC 24 · GEN-110 B1: ni el módulo de inicio de sesión puede abrir acompañamiento para quien no es operador', async () => {
    await expect(
      abrirSesion(base, 'x', {
        persona: ID.ana,
        laboratorio: ID.labA,
        modo: 'acompanamiento',
        modoVence: '10 minutes',
      }),
    ).rejects.toThrow(/operador/);
  });

  it('POC 25 · GEN-110 B1: un acompañamiento no puede durar más de 15 minutos', async () => {
    await expect(
      abrirSesion(base, 'y', {
        persona: ID.oscar,
        laboratorio: ID.labB,
        estado: 'pasado',
        modo: 'acompanamiento',
        modoVence: '2 hours',
      }),
    ).rejects.toThrow(/15 minutos/);
  });

  it('POC 26 · GEN-006 C3: una sesión no cambia de laboratorio en su misma fila (ni de nulo a B)', async () => {
    await base.transaccion('labden_auth', (c) =>
      rechaza(
        c,
        "UPDATE labden.sesiones SET laboratorio_id = $1 WHERE token_hash = sha256(convert_to('tok-dora', 'UTF8'))",
        [ID.labB],
        '42501',
      ),
    );
  });

  it('POC 27 · GEN-006 C3: una sesión no cambia de persona', async () => {
    await base.transaccion('labden_auth', (c) =>
      rechaza(
        c,
        "UPDATE labden.sesiones SET persona_id = $1 WHERE token_hash = sha256(convert_to('tok-dora', 'UTF8'))",
        [ID.beto],
        '42501',
      ),
    );
  });

  it('POC 28 · GEN-102 Dora abre una sesión nueva para B porque trabaja con B', async () => {
    await abrirSesion(base, 'tok-dora-b', { persona: ID.dora, laboratorio: ID.labB });
    expect(
      await contar(
        base.admin,
        "SELECT 1 FROM labden.sesiones WHERE token_hash = sha256(convert_to('tok-dora-b', 'UTF8'))",
      ),
    ).toBe(1);
  });

  it('POC 29 · GEN-011 el módulo de inicio de sesión no puede hacer operador a nadie', async () => {
    await base.transaccion('labden_auth', (c) =>
      rechaza(c, 'INSERT INTO labden.operadores (persona_id) VALUES ($1)', [ID.ana], '42501'),
    );
  });
});

describe('POC 3. B2: solo el módulo de inicio de sesión lee hashes; ese módulo no ve datos de laboratorio', () => {
  it('POC 30 · ADR-0002 B2: la aplicación no puede leer hashes', () =>
    app('tok-ana', (c) => rechaza(c, 'SELECT hash FROM labden.credenciales', [], '42501')));

  it('POC 31 · ADR-0002 B2: la aplicación no puede leer correos', () =>
    app('tok-ana', (c) => rechaza(c, 'SELECT correo FROM labden.cuentas', [], '42501')));

  it('POC 32 · GEN-006 T5: la aplicación ya no lee cuentas ni ve el identificador global de la persona', () =>
    app('tok-ana', async (c) => {
      await rechaza(c, 'SELECT id, nombre FROM labden.cuentas', [], '42501');
      await rechaza(c, 'SELECT persona_id FROM labden.persona_laboratorio', [], '42501');
      // Lo que sí ve: su propia relación, con un identificador opaco por laboratorio.
      const f = await filas<{ nombre: string }>(c, 'SELECT nombre FROM labden.persona_laboratorio');
      expect(f.map((x) => x.nombre)).toEqual(['Ana']);
    }));

  it('POC 33 · ADR-0002 B2: el módulo de inicio de sesión sí lee el hash para comprobar la contraseña en la API', async () => {
    await base.transaccion('labden_auth', async (c) => {
      expect(await valor(c, 'SELECT hash FROM labden.credenciales WHERE persona_id = $1', [ID.ana])).toMatch(
        /^\$argon2id\$/,
      );
    });
  });

  it('POC 34 · ADR-0002 B2: el módulo de inicio de sesión no lee órdenes', async () => {
    await base.transaccion('labden_auth', (c) => rechaza(c, 'SELECT count(*) FROM labden_prueba.ordenes', [], '42501'));
  });

  it('POC 35 · ADR-0002 B2: el módulo de inicio de sesión no lee la relación persona–laboratorio', async () => {
    await base.transaccion('labden_auth', (c) =>
      rechaza(c, 'SELECT count(*) FROM labden.persona_laboratorio', [], '42501'),
    );
  });
});

describe('POC 4. B3: elegir laboratorio sin recibir a la persona como dato (GEN-006, ACC-002, ACC-004, ACC-005)', () => {
  it('POC 36 · ACC-004 B3: Óscar (sin laboratorios) no ve ninguno', () =>
    app('tok-oscar', async (c) => {
      expect(await contar(c, 'SELECT * FROM labden.mis_laboratorios()')).toBe(0);
    }));

  it('POC 37 · ACC-002 B3: Ana ve solo el suyo', () =>
    app('tok-ana', async (c) => {
      const f = await filas<{ nombre: string }>(c, 'SELECT nombre FROM labden.mis_laboratorios()');
      expect(f.map((x) => x.nombre)).toEqual(['Laboratorio A']);
    }));

  it('POC 38 · GEN-045 B3: sin sesión no se ve ninguno', async () => {
    await base.transaccion('labden_app', async (c) => {
      expect(await contar(c, 'SELECT * FROM labden.mis_laboratorios()')).toBe(0);
    });
  });

  it('POC 39 · GEN-006 B3: la función no acepta a una persona como dato', () =>
    app('tok-ana', (c) => rechaza(c, 'SELECT * FROM labden.mis_laboratorios($1::uuid)', [ID.dora], '42883')));

  it('POC 40 · GEN-006 B3: con la sesión de Ana no se descubre que Dora también trabaja con B', () =>
    app('tok-ana', async (c) => {
      expect(await contar(c, 'SELECT 1 FROM labden.persona_laboratorio WHERE laboratorio_id = $1', [ID.labB])).toBe(0);
    }));

  it('POC 41 · ADR-0002 B3: la aplicación no ejecuta las funciones de labden_auth ni las internas (la de invitaciones llega en P3b)', () =>
    app('tok-ana', async (c) => {
      for (const llamada of [
        'SELECT * FROM labden.sesion_pendiente()',
        'SELECT * FROM labden.sesion_vigente_para_alta()',
        'SELECT * FROM labden.sesion_vigente()',
        'SELECT * FROM labden.sesion_actual()',
        'SELECT labden.tiene_factor(gen_random_uuid())',
      ]) {
        await rechaza(c, llamada, [], '42501');
      }
    }));
});
