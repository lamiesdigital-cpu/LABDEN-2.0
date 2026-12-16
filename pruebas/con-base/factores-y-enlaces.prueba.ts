// Migración 0002: factores, enlaces y las cuatro tablas de P5 y P6 (plan de P3, 6.2; ADR-0008 secciones 2.1, 4 y 11;
// GEN-036; condiciones Q12, Q17 y Q23). Las tablas de P5 y P6 nacen cerradas: nadie las escribe hasta que haya código.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, rechaza, valor } from './apoyo/comprobar.ts';

let base: BaseDePrueba;
const ANA = '11111111-1111-4111-8111-111111111111';
const BETO = '22222222-2222-4222-8222-222222222222';
const HASH = (t: string) => `sha256(convert_to('${t}', 'UTF8'))`;

beforeAll(async () => {
  base = await crearBase();
  await base.admin.query(
    "INSERT INTO labden.cuentas (id, correo, nombre) VALUES ($1, 'ana@ejemplo.test', 'Ana'), ($2, 'beto@ejemplo.test', 'Beto')",
    [ANA, BETO],
  );
});
afterAll(async () => {
  await base.destruir();
});

describe('tiene_factor (ADR-0008 sección 2, «tener factor»)', () => {
  const tiene = (persona: string) => valor<boolean>(base.admin, 'SELECT labden.tiene_factor($1)', [persona]);

  it('ACC-036 sin factores, no tiene; un TOTP sin confirmar tampoco', async () => {
    expect(await tiene(ANA)).toBe(false);
    await base.admin.query(
      "INSERT INTO labden.factores_totp (cuenta_id, secreto_cifrado, version_llave) VALUES ($1, '\\x01', 1)",
      [ANA],
    );
    expect(await tiene(ANA)).toBe(false);
  });

  it('ACC-036 un TOTP confirmado cuenta', async () => {
    await base.admin.query('UPDATE labden.factores_totp SET confirmado_en = now() WHERE cuenta_id = $1', [ANA]);
    expect(await tiene(ANA)).toBe(true);
  });

  it('ACC-036 una llave de acceso confirmada cuenta y sin confirmar no', async () => {
    await base.admin.query(
      "INSERT INTO labden.llaves_acceso (cuenta_id, credencial_id, llave_publica) VALUES ($1, '\\x0a', '\\x0b')",
      [BETO],
    );
    expect(await tiene(BETO)).toBe(false);
    await base.admin.query('UPDATE labden.llaves_acceso SET confirmado_en = now() WHERE cuenta_id = $1', [BETO]);
    expect(await tiene(BETO)).toBe(true);
  });

  it('ADR-0008 sección 2 los códigos de respaldo solos no cuentan como factor', async () => {
    const SOLA = '33333333-3333-4333-8333-333333333333';
    await base.admin.query("INSERT INTO labden.cuentas (id, correo, nombre) VALUES ($1, 'sola@ejemplo.test', 'Sola')", [
      SOLA,
    ]);
    await base.admin.query("INSERT INTO labden.codigos_respaldo (cuenta_id, hash) VALUES ($1, '\\x01')", [SOLA]);
    expect(await tiene(SOLA)).toBe(false);
  });

  it('nadie más que labden_funciones ejecuta tiene_factor', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(c, 'SELECT labden.tiene_factor($1)', [ANA], '42501');
    });
    await base.transaccion('labden_app', async (c) => {
      await rechaza(c, 'SELECT labden.tiene_factor($1)', [ANA], '42501');
    });
  });
});

describe('factores_totp y llaves_acceso: lo que labden_auth puede escribir', () => {
  it('ADR-0008 sección 2.1 labden_auth da de alta un factor sin confirmarlo y no puede confirmarlo', async () => {
    const SIN = '44444444-4444-4444-8444-444444444444';
    await base.admin.query(
      "INSERT INTO labden.cuentas (id, correo, nombre) VALUES ($1, 'nuevo@ejemplo.test', 'Nuevo')",
      [SIN],
    );
    await base.transaccion('labden_auth', async (c) => {
      await c.query(
        "INSERT INTO labden.factores_totp (cuenta_id, secreto_cifrado, version_llave) VALUES ($1, '\\x0102', 1)",
        [SIN],
      );
      await rechaza(
        c,
        "INSERT INTO labden.factores_totp (cuenta_id, secreto_cifrado, version_llave, confirmado_en) VALUES ($1, '\\x01', 1, now())",
        [SIN],
        '42501',
      );
      await rechaza(c, 'UPDATE labden.factores_totp SET confirmado_en = now() WHERE cuenta_id = $1', [SIN], '42501');
      expect(
        (await c.query('UPDATE labden.factores_totp SET ultimo_paso = 7 WHERE cuenta_id = $1', [SIN])).rowCount,
      ).toBe(1);
      expect((await c.query('DELETE FROM labden.factores_totp WHERE cuenta_id = $1', [SIN])).rowCount).toBe(1);
    });
  });

  it('ADR-0008 sección 2.1 labden_auth no puede confirmar una llave de acceso (confirmado_en es de la función de P6)', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(
        c,
        "INSERT INTO labden.llaves_acceso (cuenta_id, credencial_id, llave_publica, confirmado_en) VALUES ($1, '\\x99', '\\x98', now())",
        [ANA],
        '42501',
      );
      await rechaza(c, 'UPDATE labden.llaves_acceso SET confirmado_en = now()', [], '42501');
    });
  });

  it('Q23 el contador de una llave nunca baja; credencial_id, llave_publica y cuenta_id no cambian jamás', async () => {
    const credencial = "'\\xc0c0'";
    await base.transaccion('labden_auth', async (c) => {
      await c.query(
        `INSERT INTO labden.llaves_acceso (cuenta_id, credencial_id, llave_publica) VALUES ($1, ${credencial}, '\\x01')`,
        [ANA],
      );
      expect(
        (await c.query(`UPDATE labden.llaves_acceso SET contador = 5 WHERE credencial_id = ${credencial}`)).rowCount,
      ).toBe(1);
      await rechaza(c, `UPDATE labden.llaves_acceso SET contador = 4 WHERE credencial_id = ${credencial}`, [], '23514');
      expect(
        (await c.query(`UPDATE labden.llaves_acceso SET contador = 5 WHERE credencial_id = ${credencial}`)).rowCount,
      ).toBe(1);
      expect(
        (await c.query(`UPDATE labden.llaves_acceso SET contador = 9 WHERE credencial_id = ${credencial}`)).rowCount,
      ).toBe(1);
      // Sin privilegio de columna: lo rechaza el permiso.
      await rechaza(
        c,
        `UPDATE labden.llaves_acceso SET credencial_id = '\\x77' WHERE credencial_id = ${credencial}`,
        [],
        '42501',
      );
      await rechaza(
        c,
        `UPDATE labden.llaves_acceso SET llave_publica = '\\x77' WHERE credencial_id = ${credencial}`,
        [],
        '42501',
      );
      await rechaza(
        c,
        `UPDATE labden.llaves_acceso SET cuenta_id = $1 WHERE credencial_id = ${credencial}`,
        [BETO],
        '42501',
      );
    });
    // Defensa en profundidad: aunque alguien con más permisos lo intente, el disparador lo rechaza.
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        `UPDATE labden.llaves_acceso SET llave_publica = '\\x55' WHERE credencial_id = ${credencial}`,
        [],
        '23514',
      ),
    );
    await base.transaccionAdmin((a) =>
      rechaza(a, `UPDATE labden.llaves_acceso SET contador = 0 WHERE credencial_id = ${credencial}`, [], '23514'),
    );
  });

  it('Q23 el id de credencial de una llave es único', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(
        c,
        "INSERT INTO labden.llaves_acceso (cuenta_id, credencial_id, llave_publica) VALUES ($1, '\\xc0c0', '\\x02')",
        [BETO],
        '23505',
      );
    });
  });
});

describe('enlaces (ADR-0008 sección 4, GEN-036, Q17)', () => {
  const nuevo = (
    c: import('pg').Client,
    t: string,
    tipo = 'recuperacion',
    extra = '',
    vence = "now() + interval '14 minutes'",
  ) =>
    c.query(
      `INSERT INTO labden.enlaces (hash, tipo, cuenta_id, vence${extra ? ', cadena_id' : ''}) VALUES (${HASH(t)}, $1, $2, ${vence}${extra ? `, ${extra}` : ''})`,
      [tipo, ANA],
    );

  it('GEN-036 un enlace vence a los 15 minutos como máximo: a 16 se rechaza y a 14 entra', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await nuevo(c, 'ok-14');
      await rechaza(
        c,
        `INSERT INTO labden.enlaces (hash, tipo, cuenta_id, vence) VALUES (${HASH('mal-16')}, 'recuperacion', $1, now() + interval '16 minutes')`,
        [ANA],
        '23514',
      );
    });
  });

  it('Q17 labden_auth no escribe creado_en (lo pone la base) ni puede alargar vence', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(
        c,
        `INSERT INTO labden.enlaces (hash, tipo, cuenta_id, vence, creado_en) VALUES (${HASH('creado')}, 'recuperacion', $1, now(), now() + interval '1 day')`,
        [ANA],
        '42501',
      );
      await rechaza(
        c,
        `UPDATE labden.enlaces SET vence = vence + interval '1 minute' WHERE hash = ${HASH('ok-14')}`,
        [],
        '42501',
      );
    });
  });

  it('ADR-0008 sección 4 el hash mide 32 bytes y es único', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(
        c,
        "INSERT INTO labden.enlaces (hash, tipo, cuenta_id, vence) VALUES ('\\x0102', 'recuperacion', $1, now() + interval '1 minute')",
        [ANA],
        '23514',
      );
      await rechaza(
        c,
        `INSERT INTO labden.enlaces (hash, tipo, cuenta_id, vence) VALUES (${HASH('ok-14')}, 'recuperacion', $1, now() + interval '1 minute')`,
        [ANA],
        '23505',
      );
    });
  });

  it('ADR-0008 sección 4 el tipo es de la lista y solo recuperación y el primer enlace de ACC-033 pueden nacer sin cadena', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(
        c,
        `INSERT INTO labden.enlaces (hash, tipo, cuenta_id, vence) VALUES (${HASH('t1')}, 'inventado', $1, now() + interval '1 minute')`,
        [ANA],
        '23514',
      );
      await rechaza(
        c,
        `INSERT INTO labden.enlaces (hash, tipo, cuenta_id, vence) VALUES (${HASH('t2')}, 'acc033', $1, now() + interval '1 minute')`,
        [ANA],
        '23514',
      );
      await rechaza(
        c,
        `INSERT INTO labden.enlaces (hash, tipo, cuenta_id, vence) VALUES (${HASH('t3')}, 'primera_alta', $1, now() + interval '1 minute')`,
        [ANA],
        '23514',
      );
      await nuevo(c, 't4', 'acc033_primero');
      await nuevo(c, 't5', 'acc033', 'gen_random_uuid()');
      await nuevo(c, 't6', 'primera_alta', 'gen_random_uuid()');
    });
  });

  it('Q17 el primer enlace de ACC-033 no puede quedar usado sin cadena', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await rechaza(c, `UPDATE labden.enlaces SET usado_en = now() WHERE hash = ${HASH('t4')}`, [], '23514');
      expect(
        (
          await c.query(
            `UPDATE labden.enlaces SET usado_en = now(), cadena_id = gen_random_uuid() WHERE hash = ${HASH('t4')}`,
          )
        ).rowCount,
      ).toBe(1);
    });
  });

  it('Q17 un enlace usado no vuelve a quedar sin usar ni cambia su hora, y su cadena no cambia', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await nuevo(c, 'uso-unico');
      await c.query(`UPDATE labden.enlaces SET usado_en = now() WHERE hash = ${HASH('uso-unico')}`);
      await rechaza(c, `UPDATE labden.enlaces SET usado_en = NULL WHERE hash = ${HASH('uso-unico')}`, [], '23514');
      await rechaza(
        c,
        `UPDATE labden.enlaces SET usado_en = now() + interval '1 second' WHERE hash = ${HASH('uso-unico')}`,
        [],
        '23514',
      );
      await rechaza(
        c,
        `UPDATE labden.enlaces SET cadena_id = gen_random_uuid() WHERE hash = ${HASH('t5')}`,
        [],
        '23514',
      );
    });
  });

  // Cambiada a propósito en P5c (0016; plan de P5, 24.2): labden_auth gana solo DELETE, para la purga de los vencidos.
  it('labden_auth borra enlaces (solo para la purga, 0016) y labden_app no los ve', async () => {
    await base.transaccion('labden_auth', async (c) => {
      await c.query('DELETE FROM labden.enlaces WHERE false');
    });
    await base.transaccion('labden_app', async (c) => {
      await rechaza(c, 'SELECT count(*) FROM labden.enlaces', [], '42501');
    });
  });
});

describe('las cuatro tablas de P5 y P6 nacen cerradas (T8, Q12)', () => {
  const TABLAS = ['intentos', 'retos_webauthn', 'codigos_respaldo', 'concesiones_alta'];
  // Plan de P5, sección 5: 0012 abre `intentos` a labden_auth (pruebas/con-base/auth/permisos-p5a.prueba.ts); las otras
  // tres siguen cerradas hasta P6. Se edita a propósito.
  const cerradasPara = (cuenta: string) => (cuenta === 'labden_auth' ? TABLAS.filter((t) => t !== 'intentos') : TABLAS);

  it('ADR-0008 sección 11 existen y ni labden_app ni labden_auth tienen ningún privilegio, de tabla ni de columna', async () => {
    for (const cuenta of ['labden_app', 'labden_auth']) {
      for (const tabla of cerradasPara(cuenta)) {
        const r = await valor<string>(
          base.admin,
          `SELECT count(*) FROM (
             SELECT 1 FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
              WHERE c.oid = $1::regclass AND a.grantee = $2::regrole
             UNION ALL
             SELECT 1 FROM pg_attribute t, aclexplode(t.attacl) a
              WHERE t.attrelid = $1::regclass AND a.grantee = $2::regrole) x`,
          [`labden.${tabla}`, cuenta],
        );
        expect(Number(r), `${cuenta} en ${tabla}`).toBe(0);
      }
    }
  });

  it('ADR-0008 sección 11 sin privilegios, cada intento de leer o escribir falla con la cuenta real', async () => {
    for (const cuenta of ['labden_app', 'labden_auth'] as const) {
      for (const tabla of cerradasPara(cuenta)) {
        await base.transaccion(cuenta, async (c) => {
          await rechaza(c, `SELECT count(*) FROM labden.${tabla}`, [], '42501');
          await rechaza(c, `DELETE FROM labden.${tabla}`, [], '42501');
        });
      }
    }
  });

  it('ADR-0002 pieza 7 labden_respaldo las lee y no las escribe', async () => {
    await base.admin.query(
      "INSERT INTO labden.intentos (accion, tipo_clave, clave_hash, vence) VALUES ('entrar', 'origen', '\\x01', now() + interval '1 hour')",
    );
    await base.transaccion('labden_respaldo', async (c) => {
      for (const tabla of TABLAS) expect(await contar(c, `SELECT 1 FROM labden.${tabla}`)).toBeGreaterThanOrEqual(0);
      expect(await contar(c, 'SELECT 1 FROM labden.intentos')).toBe(1);
      await rechaza(c, 'DELETE FROM labden.intentos', [], '42501');
    });
  });

  it('ADR-0008 sección 3 intentos tiene una sola fila por acción, tipo de clave y clave', async () => {
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        "INSERT INTO labden.intentos (accion, tipo_clave, clave_hash, vence) VALUES ('entrar', 'origen', '\\x01', now())",
        [],
        '23505',
      ),
    );
  });
});
