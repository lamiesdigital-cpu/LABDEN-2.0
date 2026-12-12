// Solicitudes de reinicio del segundo factor (plan de P3, 6.4 y 7.2; ACC-032, ACC-080, D-ACC-19; ADR-0008 2.3): solo
// desde una sesión `pendiente` (la que pasó la contraseña y no el factor), en un laboratorio donde la persona tiene
// relación activa; una abierta por persona y laboratorio; vence a las 72 horas y termina si la persona pasa su factor.
// Las ejecuta `labden_auth`; nadie lee ni escribe la tabla directamente.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { codigoDe, contar, filas, rechaza } from './apoyo/comprobar.ts';
import { abrirSesion, darFactor, ID, sembrarMundo } from './apoyo/escenario.ts';

let base: BaseDePrueba;
const NO_ENCONTRADO = 'P0002';

async function solicitar(token: string, laboratorio: string): Promise<string> {
  try {
    const r = await base.conSesion(token, 'labden_auth', (c) =>
      c.query<{ creada: boolean }>('SELECT labden.solicitar_reinicio_factor($1) AS creada', [laboratorio]),
    );
    return r.rows[0]?.creada ? 'creada' : 'abierta';
  } catch (e) {
    return `error:${codigoDe(e) ?? '?'}`;
  }
}

const abiertas = (laboratorio: string, persona: string) =>
  contar(
    base.admin,
    `SELECT 1 FROM labden.solicitudes_reinicio_factor s JOIN labden.persona_laboratorio pl
        ON pl.laboratorio_id = s.laboratorio_id AND pl.id = s.relacion_id
      WHERE s.laboratorio_id = $1 AND pl.persona_id = $2 AND s.atendida_en IS NULL AND s.cancelada_en IS NULL`,
    [laboratorio, persona],
  );

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  // Dora (A y B) y Beto (B) tienen factor y solo pasaron la contraseña.
  await darFactor(base, ID.dora);
  await darFactor(base, ID.beto);
  await abrirSesion(base, 's-dora', { persona: ID.dora, estado: 'pendiente' });
  await abrirSesion(base, 's-beto', { persona: ID.beto, estado: 'pendiente' });
  await abrirSesion(base, 's-beto-pasado', { persona: ID.beto, laboratorio: ID.labB, estado: 'pasado' });
});
afterAll(async () => {
  await base.destruir();
});

describe('laboratorios_de_sesion_pendiente (ADR-0008 2.3, función 1)', () => {
  it('ACC-032 devuelve solo laboratorio y nombre de las relaciones activas de la persona', async () => {
    const r = await base.conSesion('s-dora', 'labden_auth', (c) =>
      filas(c, 'SELECT * FROM labden.laboratorios_de_sesion_pendiente() ORDER BY nombre'),
    );
    expect(r).toEqual([
      { laboratorio_id: ID.labA, nombre: 'Laboratorio A' },
      { laboratorio_id: ID.labB, nombre: 'Laboratorio B' },
    ]);
  });

  it('ACC-032 una sesión que ya pasó el factor no la usa', async () => {
    expect(
      await base.conSesion('s-beto-pasado', 'labden_auth', (c) =>
        contar(c, 'SELECT * FROM labden.laboratorios_de_sesion_pendiente()'),
      ),
    ).toBe(0);
  });
});

describe('solicitar_reinicio_factor (ACC-032, D-ACC-19)', () => {
  it('ACC-032 Dora pide el reinicio en A: queda una solicitud abierta y la entrada en la bitácora de A', async () => {
    expect(await solicitar('s-dora', ID.labA)).toBe('creada');
    expect(await abiertas(ID.labA, ID.dora)).toBe(1);
    expect(await abiertas(ID.labB, ID.dora)).toBe(0);
    const r = await filas(
      base.admin,
      "SELECT autor_persona_id, modo FROM labden.bitacora WHERE laboratorio_id = $1 AND accion = 'reinicio_factor_solicitado'",
      [ID.labA],
    );
    expect(r).toEqual([{ autor_persona_id: ID.dora, modo: 'normal' }]);
  });

  it('ACC-032 pedirla otra vez responde igual y no abre una segunda', async () => {
    // El servicio sabe que no la creó (no manda otro aviso, ACC-032); a la persona le responde lo mismo.
    expect(await solicitar('s-dora', ID.labA)).toBe('abierta');
    expect(await abiertas(ID.labA, ID.dora)).toBe(1);
  });

  it('ACC-032 en un laboratorio ajeno, o con la relación suspendida o dada de baja, responde «no encontrado»', async () => {
    expect(await solicitar('s-beto', ID.labA)).toBe(`error:${NO_ENCONTRADO}`);
    for (const estado of ['suspendida', 'baja']) {
      await base.admin.query(
        'UPDATE labden.persona_laboratorio SET estado = $3 WHERE laboratorio_id = $1 AND persona_id = $2',
        [ID.labB, ID.beto, estado],
      );
      expect(await solicitar('s-beto', ID.labB), estado).toBe(`error:${NO_ENCONTRADO}`);
    }
    await base.admin.query(
      "UPDATE labden.persona_laboratorio SET estado = 'activa' WHERE laboratorio_id = $1 AND persona_id = $2",
      [ID.labB, ID.beto],
    );
    expect(await abiertas(ID.labB, ID.beto)).toBe(0);
  });

  it('ACC-032 desde una sesión que no es pendiente no se crea nada', async () => {
    expect(await solicitar('s-beto-pasado', ID.labB)).toBe('error:42501');
    expect(await solicitar('no-existe', ID.labB)).toBe('error:42501');
    expect(await abiertas(ID.labB, ID.beto)).toBe(0);
  });

  it('ACC-032 la solicitud vence a las 72 horas: la vencida se cierra y se abre otra', async () => {
    // Una solicitud de hace 73 horas, sembrada así: una solicitud no cambia su fecha después de escrita.
    await base.admin.query(
      `INSERT INTO labden.solicitudes_reinicio_factor (laboratorio_id, relacion_id, creada_en)
       SELECT $1, pl.id, clock_timestamp() - interval '73 hours' FROM labden.persona_laboratorio pl
        WHERE pl.laboratorio_id = $1 AND pl.persona_id = $2`,
      [ID.labB, ID.beto],
    );
    expect(await abiertas(ID.labB, ID.beto)).toBe(1);
    expect(await solicitar('s-beto', ID.labB)).toBe('creada');
    expect(await abiertas(ID.labB, ID.beto)).toBe(1);
    expect(
      await contar(
        base.admin,
        'SELECT 1 FROM labden.solicitudes_reinicio_factor WHERE laboratorio_id = $1 AND cancelada_en IS NOT NULL',
        [ID.labB],
      ),
    ).toBe(1);
  });

  it('D-ACC-19 pasar el factor termina la solicitud: la siguiente abre una nueva', async () => {
    await base.admin.query('UPDATE labden.cuentas SET ultimo_factor_pasado_en = clock_timestamp() WHERE id = $1', [
      ID.beto,
    ]);
    expect(await solicitar('s-beto', ID.labB)).toBe('creada');
    expect(await abiertas(ID.labB, ID.beto)).toBe(1);
    expect(
      await contar(
        base.admin,
        'SELECT 1 FROM labden.solicitudes_reinicio_factor WHERE laboratorio_id = $1 AND cancelada_en IS NOT NULL',
        [ID.labB],
      ),
    ).toBe(2);
  });

  it('D-ACC-19 la persona cancela su solicitud y queda en la bitácora (ACC-080)', async () => {
    await base.conSesion('s-beto', 'labden_auth', (c) =>
      c.query('SELECT labden.cancelar_solicitud_reinicio($1)', [ID.labB]),
    );
    expect(await abiertas(ID.labB, ID.beto)).toBe(0);
    expect(
      await contar(
        base.admin,
        "SELECT 1 FROM labden.bitacora WHERE laboratorio_id = $1 AND accion = 'reinicio_factor_cancelado'",
        [ID.labB],
      ),
    ).toBe(1);
  });

  it('D-ACC-19 tras cancelar se puede volver a pedir; una cerrada no se reabre', async () => {
    expect(await solicitar('s-beto', ID.labB)).toBe('creada');
    expect(await abiertas(ID.labB, ID.beto)).toBe(1);
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        'UPDATE labden.solicitudes_reinicio_factor SET cancelada_en = NULL WHERE cancelada_en IS NOT NULL',
        [],
        '42501',
      ),
    );
  });
});

describe('quién toca las solicitudes (A3, GEN-015)', () => {
  it('GEN-015 la aplicación no ejecuta las funciones de la sesión pendiente', async () => {
    for (const sql of [
      'SELECT labden.solicitar_reinicio_factor($1)',
      'SELECT labden.cancelar_solicitud_reinicio($1)',
    ]) {
      await base.conSesion('s-dora', 'labden_app', (c) => rechaza(c, sql, [ID.labA], '42501'));
    }
    await base.conSesion('s-dora', 'labden_app', (c) =>
      rechaza(c, 'SELECT * FROM labden.laboratorios_de_sesion_pendiente()', [], '42501'),
    );
  });

  it('GEN-015 labden_auth y la aplicación no leen ni escriben la tabla', async () => {
    for (const cuenta of ['labden_auth', 'labden_app'] as const) {
      await base.transaccion(cuenta, (c) =>
        rechaza(c, 'SELECT * FROM labden.solicitudes_reinicio_factor', [], '42501'),
      );
    }
  });
});
