// Último titular del permiso protegido (plan de P3, 6.4; GEN-020, ACC-047, LAB-006, LAB-013 b): la base impide, con
// un bloqueo por laboratorio, quitar el permiso, suspender o dar de baja al último titular con relación activa, también
// con dos transacciones a la vez. Las quitas las hace el administrador del arnés: en P3b ninguna cuenta de servicio
// tiene permiso para hacerlas (las funciones llegan con P8); los disparadores valen para cualquier cuenta.
import type { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { codigoDe, contar, rechaza } from './apoyo/comprobar.ts';
import { ID, sembrarMundo } from './apoyo/escenario.ts';
import { darProtegido, relacionDe } from './apoyo/permisos.ts';

let base: BaseDePrueba;

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
});
afterAll(async () => {
  await base.destruir();
});

const quitar = (c: Client, laboratorio: string, relacion: string) =>
  c.query('DELETE FROM labden.permiso_protegido WHERE laboratorio_id = $1 AND relacion_id = $2', [
    laboratorio,
    relacion,
  ]);

describe('último titular (GEN-020, ACC-047)', () => {
  it('LAB-006 un laboratorio sin ningún titular puede existir (hasta que el dueño acepta)', async () => {
    expect(
      await contar(base.admin, 'SELECT 1 FROM labden.permiso_protegido WHERE laboratorio_id = $1', [ID.labB]),
    ).toBe(0);
    // Suspender a alguien que no es titular, en un laboratorio sin titular, funciona.
    await base.admin.query(
      "UPDATE labden.persona_laboratorio SET estado = 'suspendida' WHERE laboratorio_id = $1 AND persona_id = $2",
      [ID.labB, ID.beto],
    );
    await base.admin.query(
      "UPDATE labden.persona_laboratorio SET estado = 'activa' WHERE laboratorio_id = $1 AND persona_id = $2",
      [ID.labB, ID.beto],
    );
  });

  it('GEN-020 quitar el permiso al último titular se rechaza', async () => {
    await darProtegido(base, ID.labA, ID.ana);
    const ana = await relacionDe(base, ID.labA, ID.ana);
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        'DELETE FROM labden.permiso_protegido WHERE laboratorio_id = $1 AND relacion_id = $2',
        [ID.labA, ana],
        '23514',
      ),
    );
  });

  it('ACC-047 suspender o dar de baja al último titular se rechaza', async () => {
    for (const estado of ['suspendida', 'baja']) {
      await base.transaccionAdmin((a) =>
        rechaza(
          a,
          'UPDATE labden.persona_laboratorio SET estado = $3 WHERE laboratorio_id = $1 AND persona_id = $2',
          [ID.labA, ID.ana, estado],
          '23514',
        ),
      );
    }
  });

  it('GEN-020 con dos titulares, quitarle el permiso a uno funciona y al otro ya no', async () => {
    await darProtegido(base, ID.labA, ID.dora);
    const dora = await relacionDe(base, ID.labA, ID.dora);
    await quitar(base.admin, ID.labA, dora);
    const ana = await relacionDe(base, ID.labA, ID.ana);
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        'DELETE FROM labden.permiso_protegido WHERE laboratorio_id = $1 AND relacion_id = $2',
        [ID.labA, ana],
        '23514',
      ),
    );
  });

  it('ACC-047 dos transacciones que quitan a los dos únicos titulares a la vez: una falla', async () => {
    await darProtegido(base, ID.labA, ID.dora);
    const ana = await relacionDe(base, ID.labA, ID.ana);
    const dora = await relacionDe(base, ID.labA, ID.dora);
    const t1 = await base.clienteAdmin();
    const t2 = await base.clienteAdmin();
    await t1.query('BEGIN');
    await t2.query('BEGIN');
    await quitar(t1, ID.labA, ana);
    const segunda = quitar(t2, ID.labA, dora).then(
      () => null,
      (e: unknown) => codigoDe(e),
    );
    await base.esperarBloqueo();
    await t1.query('COMMIT');
    expect(await segunda).toBe('23514');
    await t2.query('ROLLBACK');
    expect(
      await contar(base.admin, 'SELECT 1 FROM labden.permiso_protegido WHERE laboratorio_id = $1', [ID.labA]),
    ).toBe(1);
  });

  it('ACC-047 quitar el permiso a uno y suspender al otro a la vez: una falla', async () => {
    await darProtegido(base, ID.labA, ID.ana);
    const ana = await relacionDe(base, ID.labA, ID.ana);
    const t1 = await base.clienteAdmin();
    const t2 = await base.clienteAdmin();
    await t1.query('BEGIN');
    await t2.query('BEGIN');
    await quitar(t1, ID.labA, ana);
    const segunda = t2
      .query(
        "UPDATE labden.persona_laboratorio SET estado = 'suspendida' WHERE laboratorio_id = $1 AND persona_id = $2",
        [ID.labA, ID.dora],
      )
      .then(
        () => null,
        (e: unknown) => codigoDe(e),
      );
    await base.esperarBloqueo();
    await t1.query('COMMIT');
    expect(await segunda).toBe('23514');
    await t2.query('ROLLBACK');
  });
});

describe('la regla del último titular exige READ COMMITTED (revisor-seguridad, P3b ronda 1)', () => {
  it('ACC-047 quitar o suspender a un titular en REPEATABLE READ o SERIALIZABLE se rechaza', async () => {
    const t = await base.clienteAdmin();
    for (const nivel of ['REPEATABLE READ', 'SERIALIZABLE']) {
      await t.query(`BEGIN ISOLATION LEVEL ${nivel}`);
      const r = await t
        .query(
          "UPDATE labden.persona_laboratorio SET estado = 'suspendida' WHERE laboratorio_id = $1 AND persona_id = $2",
          [ID.labA, ID.dora],
        )
        .then(
          () => null,
          (e: unknown) => codigoDe(e),
        );
      await t.query('ROLLBACK');
      expect(r, nivel).toBe('25001');
    }
  });
});

describe('LAB-013 (b): el correo de rescate nunca es el de un titular', () => {
  it('LAB-013 dar el protegido a una cuenta cuyo correo equivale al de rescate se rechaza (alias + y mayúsculas)', async () => {
    await base.admin.query(
      "INSERT INTO labden.contactos_rescate (laboratorio_id, correo, telefono) VALUES ($1, 'beto+rescate@ejemplo.test', '5500000000')",
      [ID.labB],
    );
    const beto = await relacionDe(base, ID.labB, ID.beto);
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        "INSERT INTO labden.permiso_protegido (laboratorio_id, relacion_id, origen) VALUES ($1, $2, 'titular')",
        [ID.labB, beto],
        '23514',
      ),
    );
    // Dora, con otro correo, sí lo recibe.
    await darProtegido(base, ID.labB, ID.dora);
  });
});
