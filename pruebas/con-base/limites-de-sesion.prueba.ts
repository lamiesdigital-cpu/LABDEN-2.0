// Comprobaciones 66 a 81 de la prueba de concepto de ADR-0002 (ronda 3): retiro con gracia, inactividad, tope de 12 horas
// y límite del laboratorio, el reloj no se reinicia ni se des-retira, el rastro de sesiones, un operador quitado corta su
// acompañamiento y el fin queda en la bitácora (GEN-037, GEN-042, GEN-110, AUD-012). Más las pruebas del límite del
// laboratorio de LAB-020 a LAB-022: el de inactividad también cuenta y vale sin pasar por `tocar_sesion`.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, filas, rechaza, valor } from './apoyo/comprobar.ts';
import { abrirSesion, HASH_TOKEN, ID, sembrarMundo } from './apoyo/escenario.ts';

let base: BaseDePrueba;
const app = <T>(token: string, fn: (c: import('pg').Client) => Promise<T>) => base.conSesion(token, 'labden_app', fn);
const veOrdenes = (token: string) => app(token, (c) => contar(c, 'SELECT 1 FROM labden_prueba.ordenes'));
const sesion = (token: string) => HASH_TOKEN(`'${token}'`);

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await base.admin.query("UPDATE labden.laboratorios SET limite_maximo = interval '1 hour' WHERE id = $1", [ID.labB]);
  await abrirSesion(base, 'tok-ana', { persona: ID.ana, laboratorio: ID.labA });
  await abrirSesion(base, 'tok-beto-b', { persona: ID.beto, laboratorio: ID.labB });
  await abrirSesion(base, 'tok-ana-larga', { persona: ID.ana, laboratorio: ID.labA, vence: '48 hours' });
  await abrirSesion(base, 'tok-ana-retirada', { persona: ID.ana, laboratorio: ID.labA });
  await abrirSesion(base, 'tok-ana-en-gracia', { persona: ID.ana, laboratorio: ID.labA });
  await abrirSesion(base, 'tok-ana-inactiva', { persona: ID.ana, laboratorio: ID.labA });
  await abrirSesion(base, 'tok-dora-b', { persona: ID.dora, laboratorio: ID.labB });
  await abrirSesion(base, 'tok-oscar-acomp', {
    persona: ID.oscar,
    laboratorio: ID.labA,
    estado: 'pasado',
    modo: 'acompanamiento',
  });
  // Un identificador retirado hace un minuto (fuera de la gracia) y otro retirado ahora (dentro de la gracia).
  await base.transaccion('labden_auth', async (c) => {
    await c.query(
      `UPDATE labden.sesiones SET retirada_en = clock_timestamp() - interval '1 minute' WHERE token_hash = ${sesion('tok-ana-retirada')}`,
    );
    await c.query(
      `UPDATE labden.sesiones SET retirada_en = clock_timestamp() WHERE token_hash = ${sesion('tok-ana-en-gracia')}`,
    );
  });
  // 31 minutos sin uso: lo mueve el administrador del arnés (la aplicación solo lo mueve con tocar_sesion).
  await base.admin.query(
    `UPDATE labden.sesiones SET ultimo_uso = clock_timestamp() - interval '31 minutes' WHERE token_hash = ${sesion('tok-ana-inactiva')}`,
  );
});
afterAll(async () => {
  await base.destruir();
});

describe('POC 7b. ronda 3: límites de la sesión que impone la base (GEN-037, GEN-042, GEN-110, AUD-012)', () => {
  it('POC 66 · GEN-037 la base recorta una sesión a 12 h desde la autenticación original', async () => {
    expect(
      await valor<boolean>(
        base.admin,
        `SELECT vence <= autenticada_en + interval '12 hours' FROM labden.sesiones WHERE token_hash = ${sesion('tok-ana-larga')}`,
      ),
    ).toBe(true);
  });

  it('POC 67 · LAB-020 la base aplica el límite más estricto del laboratorio B (1 hora)', async () => {
    expect(
      await valor<boolean>(
        base.admin,
        `SELECT vence <= autenticada_en + interval '1 hour' FROM labden.sesiones WHERE token_hash = ${sesion('tok-beto-b')}`,
      ),
    ).toBe(true);
  });

  it('POC 68 · GEN-037 el módulo de inicio de sesión no puede alargar una sesión', async () => {
    await base.transaccion('labden_auth', (c) =>
      rechaza(
        c,
        `UPDATE labden.sesiones SET vence = vence + interval '1 hour' WHERE token_hash = ${sesion('tok-ana')}`,
        [],
        '42501',
      ),
    );
  });

  it('GEN-037 tampoco la alarga poniendo el vencimiento en nulo (revisor-seguridad, hallazgo 1)', async () => {
    await abrirSesion(base, 'tok-ana-nula', { persona: ID.ana, laboratorio: ID.labA, vence: '1 minute' });
    await base.transaccion('labden_auth', (c) =>
      rechaza(c, `UPDATE labden.sesiones SET vence = NULL WHERE token_hash = ${sesion('tok-ana-nula')}`, [], '42501'),
    );
  });

  it('POC 69 · GEN-037 el módulo de inicio de sesión no puede reiniciar el reloj de la autenticación original', async () => {
    await base.transaccion('labden_auth', (c) =>
      rechaza(
        c,
        `UPDATE labden.sesiones SET autenticada_en = now() WHERE token_hash = ${sesion('tok-ana')}`,
        [],
        '42501',
      ),
    );
    // Defensa en profundidad: ni quien tuviera el permiso de columna, porque lo impide el disparador.
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        `UPDATE labden.sesiones SET autenticada_en = clock_timestamp() WHERE token_hash = ${sesion('tok-ana')}`,
        [],
        '42501',
      ),
    );
  });

  it('POC 70 · GEN-042 un identificador retirado no se puede des-retirar', async () => {
    await base.transaccion('labden_auth', (c) =>
      rechaza(
        c,
        `UPDATE labden.sesiones SET retirada_en = NULL WHERE token_hash = ${sesion('tok-ana-retirada')}`,
        [],
        '42501',
      ),
    );
  });

  it('POC 71 · ADR-0002 el módulo de inicio de sesión no lee el rastro de sesiones', async () => {
    await base.transaccion('labden_auth', (c) =>
      rechaza(c, 'SELECT count(*) FROM labden.registro_sesiones', [], '42501'),
    );
  });

  it('POC 72 · ADR-0002 el módulo de inicio de sesión no borra el rastro de sesiones', async () => {
    await base.transaccion('labden_auth', (c) => rechaza(c, 'DELETE FROM labden.registro_sesiones', [], '42501'));
  });

  it('POC 73 · ADR-0002 toda sesión creada quedó en el rastro', async () => {
    const sesiones = await contar(base.admin, 'SELECT 1 FROM labden.sesiones');
    const rastro = await contar(base.admin, "SELECT 1 FROM labden.registro_sesiones WHERE operacion = 'alta'");
    expect(rastro).toBe(sesiones);
    expect(rastro).toBeGreaterThan(5);
  });

  it('POC 74 · GEN-042 identificador retirado fuera de la gracia: no ve nada', async () => {
    expect(await veOrdenes('tok-ana-retirada')).toBe(0);
  });

  it('POC 75 · GEN-042 identificador retirado dentro de la gracia: sigue viendo (dos pestañas)', async () => {
    expect(await veOrdenes('tok-ana-en-gracia')).toBeGreaterThan(0);
  });

  it('POC 76 · GEN-037 sesión inactiva más de 30 min: no ve nada', async () => {
    expect(await veOrdenes('tok-ana-inactiva')).toBe(0);
  });

  it('POC 77 · GEN-102 la aplicación sigue sin poder escribir sesiones directamente', () =>
    app('tok-ana', (c) => rechaza(c, 'UPDATE labden.sesiones SET ultimo_uso = now()', [], '42501')));

  it('POC 78 · GEN-037 tocar_sesion movió el último uso sin escribir «renovación» en la bitácora', async () => {
    await base.admin.query(
      `UPDATE labden.sesiones SET ultimo_uso = clock_timestamp() - interval '10 minutes' WHERE token_hash = ${sesion('tok-ana')}`,
    );
    const antes = await valor<Date>(
      base.admin,
      `SELECT ultimo_uso FROM labden.sesiones WHERE token_hash = ${sesion('tok-ana')}`,
    );
    await app('tok-ana', (c) => c.query('SELECT labden.tocar_sesion()'));
    const despues = await valor<Date>(
      base.admin,
      `SELECT ultimo_uso FROM labden.sesiones WHERE token_hash = ${sesion('tok-ana')}`,
    );
    expect(despues.getTime()).toBeGreaterThan(antes.getTime() + 5 * 60_000);
    expect(await contar(base.admin, "SELECT 1 FROM labden.bitacora WHERE accion = 'acompanamiento_renovacion'")).toBe(
      0,
    );
  });

  it('POC 79 · GEN-011 quitar a un operador corta su acompañamiento', async () => {
    expect(await veOrdenes('tok-oscar-acomp')).toBeGreaterThan(0);
    await base.admin.query('DELETE FROM labden.operadores WHERE persona_id = $1', [ID.oscar]);
    expect(await veOrdenes('tok-oscar-acomp')).toBe(0);
    await base.admin.query('INSERT INTO labden.operadores (persona_id) VALUES ($1)', [ID.oscar]);
    expect(await veOrdenes('tok-oscar-acomp')).toBeGreaterThan(0);
  });

  it('POC 80 · GEN-014 C2: borrar o dar de baja la pertenencia corta la sesión de Dora en B (una relación con bitácora no se borra)', async () => {
    expect(await veOrdenes('tok-dora-b')).toBeGreaterThan(0);
    // La elección de laboratorio dejó rastro en la bitácora: la relación no se puede borrar (AUD-003); la baja la corta.
    await base.transaccionAdmin((a) =>
      rechaza(
        a,
        'DELETE FROM labden.persona_laboratorio WHERE persona_id = $1 AND laboratorio_id = $2',
        [ID.dora, ID.labB],
        '23503',
      ),
    );
    await base.admin.query(
      "UPDATE labden.persona_laboratorio SET estado = 'baja' WHERE persona_id = $1 AND laboratorio_id = $2",
      [ID.dora, ID.labB],
    );
    expect(await veOrdenes('tok-dora-b')).toBe(0);
  });

  it('POC 81 · GEN-110 cerrar el acompañamiento deja su fin en la bitácora', async () => {
    await base.transaccion('labden_auth', (c) =>
      c.query(`DELETE FROM labden.sesiones WHERE token_hash = ${sesion('tok-oscar-acomp')}`),
    );
    const f = await base.transaccion('labden_respaldo', (c) =>
      filas(c, "SELECT modo, es_operador FROM labden.bitacora WHERE accion = 'acompanamiento_fin'"),
    );
    expect(f).toEqual([{ modo: 'acompanamiento', es_operador: true }]);
  });
});

describe('LAB-020 a LAB-022. el límite del laboratorio también acorta lo que ya está abierto', () => {
  it('LAB-020 un límite fuera del rango de la SPEC no entra: 10 a 30 minutos sin uso y 1 a 12 horas de duración', async () => {
    for (const [col, valor] of [
      ['limite_sin_uso', '5 minutes'],
      ['limite_sin_uso', '31 minutes'],
      ['limite_maximo', '30 minutes'],
      ['limite_maximo', '13 hours'],
    ]) {
      await base.transaccionAdmin((a) =>
        rechaza(a, `UPDATE labden.laboratorios SET ${col} = $1::interval WHERE id = $2`, [valor, ID.labA], '23514'),
      );
    }
    for (const [col, valor] of [
      ['limite_sin_uso', '10 minutes'],
      ['limite_sin_uso', '30 minutes'],
      ['limite_maximo', '1 hour'],
      ['limite_maximo', '12 hours'],
    ]) {
      await base.admin.query(`UPDATE labden.laboratorios SET ${col} = $1::interval WHERE id = $2`, [valor, ID.labA]);
    }
    await base.admin.query('UPDATE labden.laboratorios SET limite_sin_uso = NULL, limite_maximo = NULL WHERE id = $1', [
      ID.labA,
    ]);
  });

  it('LAB-021 endurecer el límite máximo corta una sesión abierta en su siguiente consulta, sin pasar por tocar_sesion', async () => {
    await abrirSesion(base, 'tok-ana-vieja', { persona: ID.ana, laboratorio: ID.labA, autenticadaHace: '90 minutes' });
    expect(await veOrdenes('tok-ana-vieja')).toBeGreaterThan(0);
    await base.admin.query("UPDATE labden.laboratorios SET limite_maximo = interval '1 hour' WHERE id = $1", [ID.labA]);
    expect(await veOrdenes('tok-ana-vieja')).toBe(0);
    await base.admin.query('UPDATE labden.laboratorios SET limite_maximo = NULL WHERE id = $1', [ID.labA]);
  });

  it('LAB-021 el límite de inactividad del laboratorio (10 minutos) corta una sesión sin uso, sin pasar por tocar_sesion', async () => {
    await abrirSesion(base, 'tok-ana-quieta', { persona: ID.ana, laboratorio: ID.labA });
    await base.admin.query(
      `UPDATE labden.sesiones SET ultimo_uso = clock_timestamp() - interval '15 minutes' WHERE token_hash = ${sesion('tok-ana-quieta')}`,
    );
    expect(await veOrdenes('tok-ana-quieta')).toBeGreaterThan(0); // con el límite de la plataforma (30 min), sigue viva
    await base.admin.query("UPDATE labden.laboratorios SET limite_sin_uso = interval '10 minutes' WHERE id = $1", [
      ID.labA,
    ]);
    expect(await veOrdenes('tok-ana-quieta')).toBe(0);
    await base.admin.query('UPDATE labden.laboratorios SET limite_sin_uso = NULL WHERE id = $1', [ID.labA]);
  });

  it('LAB-022 la zona horaria del laboratorio debe existir en pg_timezone_names', async () => {
    for (const mala of ['XYZ5', 'EST5EDT', 'est5edt', '', 'Mexico/Inventada']) {
      await base.transaccionAdmin((a) =>
        rechaza(
          a,
          "INSERT INTO labden.laboratorios (nombre, zona_horaria) VALUES ('Z', $1)",
          [mala],
          ['23514', '23502'],
        ),
      );
    }
    for (const buena of ['America/New_York', 'America/Mexico_City', 'UTC']) {
      await base.admin.query("INSERT INTO labden.laboratorios (nombre, zona_horaria) VALUES ('Z', $1)", [buena]);
    }
  });
});
