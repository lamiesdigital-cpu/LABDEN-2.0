// Prueba 74 (plan de P5, sección 24.3; decisión 6 de David del 2026-12-15): la purga y los borrados de sesiones de una
// persona no se interbloquean. Dos conexiones contra Postgres real con la cuenta `labden_auth`: una hace lo que hace
// una petición (bloquea la cuenta, como manda el orden único de candados B1, y después borra sesiones de la persona) y
// la otra corre la purga real (`purgarVencidos`). Si la purga tomara filas de la persona sin respetar ese orden, una de
// las dos recibiría `40P01` (interbloqueo) o `55P03` (lock_timeout), que hoy responden 500.
// Casos: (a) sesión de acompañamiento, cuyo borrado escribe en la bitácora y toma la cuenta por la llave foránea;
// (b) cadena de renovación, cuyo borrado pone a nulo `renovada_de` de la hija; (d) dos filas vencidas de la persona
// borradas por el mismo lote. Además, un lote lleno con una sola cuenta ocupada no se detiene: salta esa cuenta, sigue
// con las demás y la purga en la vuelta siguiente.
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { crearRegistro } from '@labden/servidor';
import { crearGrupoAuth } from '../../../apps/auth/src/datos/grupo.ts';
import { purgarVencidos, type ResultadoPurga } from '../../../apps/auth/src/purga/purga.servicio.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { urlDeCuenta } from '../apoyo/entorno.ts';
import { abrirSesion, HASH_TOKEN, ID, renovarSesion, sembrarMundo } from '../apoyo/escenario.ts';
import { nuevoToken } from '../apoyo/api.ts';

let base: BaseDePrueba;
let grupo: pg.Pool;

const hay = async (token: string) =>
  (await base.admin.query(`SELECT 1 FROM labden.sesiones WHERE token_hash = ${HASH_TOKEN('$1')}`, [token])).rowCount ===
  1;
/** Baja el vencimiento a mano (sin disparadores): en P5 una fila no vence sola dentro de la prueba. */
const vencerHace = (token: string, intervalo: string) =>
  base.transaccionAdmin(async (a) => {
    await a.query('SET LOCAL session_replication_role = replica');
    await a.query(
      `UPDATE labden.sesiones SET vence = clock_timestamp() - $2::interval WHERE token_hash = ${HASH_TOKEN('$1')}`,
      [token, intervalo],
    );
  });

/** Lo que hace una petición de la persona: bloquea su cuenta primero (B1) y, si se pide, la fila presentada. */
async function peticion(persona: string, presentada?: string): Promise<pg.Client> {
  const c = await base.cliente('labden_auth');
  await c.query('BEGIN');
  await c.query('SELECT 1 FROM labden.cuentas WHERE id = $1 FOR UPDATE', [persona]);
  if (presentada) {
    await c.query(`SELECT 1 FROM labden.sesiones WHERE token_hash = ${HASH_TOKEN('$1')} FOR UPDATE`, [presentada]);
  }
  return c;
}

/** Corre la purga y anota si terminó, sin esperar a que termine. */
function purgaEnCurso(lote?: number) {
  const estado: { hecha?: ResultadoPurga; error?: unknown } = {};
  const promesa = purgarVencidos(grupo, lote ? { lote } : {}).then(
    (r) => {
      estado.hecha = r;
    },
    (e: unknown) => {
      estado.error = e;
    },
  );
  return { estado, promesa };
}

/** Si la purga quedó esperando un bloqueo, lo devuelve; si terminó antes, no espera de más. */
async function esperarBloqueoOFin(estado: { hecha?: unknown; error?: unknown }): Promise<void> {
  const hasta = Date.now() + 5000;
  while (Date.now() < hasta) {
    if (estado.hecha !== undefined || estado.error !== undefined) return;
    const r = await base.admin.query(
      "SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
    );
    if (r.rowCount) return;
    await new Promise((ok) => setTimeout(ok, 20));
  }
  throw new Error('la purga ni terminó ni llegó a esperar un bloqueo');
}

/** El código de error de Postgres, o «ninguno». */
const codigo = (e: unknown) => (e as { code?: string } | undefined)?.code ?? (e === undefined ? 'ninguno' : 'otro');

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  grupo = crearGrupoAuth(
    { url: urlDeCuenta(base.entorno, 'labden_auth', base.nombre), local: true },
    crearRegistro('AUTH', { info: () => {}, warn: () => {}, error: () => {} }),
  );
});
beforeEach(async () => {
  await base.admin.query('DELETE FROM labden.sesiones');
});
afterAll(async () => {
  await grupo.end();
  await base.destruir();
});

describe('prueba 74: la purga no se interbloquea con los borrados de sesiones (24.3; B1)', () => {
  it('(d) dos filas vencidas de la misma persona: «salir de todos lados» con una tomada y la purga a la vez', async () => {
    // El orden de inserción fija el del barrido de la purga: primero la que la petición no tiene tomada.
    const otra = nuevoToken();
    const presentada = nuevoToken();
    await abrirSesion(base, otra, { persona: ID.ana, laboratorio: ID.labA });
    await abrirSesion(base, presentada, { persona: ID.ana, laboratorio: ID.labA });
    await vencerHace(otra, '25 hours');
    await vencerHace(presentada, '25 hours');

    const c = await peticion(ID.ana, presentada);
    const purga = purgaEnCurso();
    await esperarBloqueoOFin(purga.estado);
    let errorPeticion: unknown;
    try {
      await c.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.ana]);
      await c.query('COMMIT');
    } catch (e) {
      errorPeticion = e;
      await c.query('ROLLBACK');
    }
    await purga.promesa;
    expect({ peticion: codigo(errorPeticion), purga: codigo(purga.estado.error) }).toEqual({
      peticion: 'ninguno',
      purga: 'ninguno',
    });
    expect(await hay(otra)).toBe(false);
    expect(await hay(presentada)).toBe(false);
  });

  it('(b) cadena de renovación: borrar la madre vencida pone a nulo `renovada_de` de la hija tomada', async () => {
    const madre = nuevoToken();
    const hija = nuevoToken();
    await abrirSesion(base, madre, { persona: ID.ana, laboratorio: ID.labA });
    await renovarSesion(base, hija, madre, { estado: 'sin_factor', laboratorio: ID.labA });
    // En P5 la hija copia el vencimiento de la madre; aquí la madre se baja a mano para que la hija siga viva.
    await vencerHace(madre, '25 hours');

    const c = await peticion(ID.ana, hija);
    const purga = purgaEnCurso();
    await esperarBloqueoOFin(purga.estado);
    let errorPeticion: unknown;
    try {
      await c.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.ana]);
      await c.query('COMMIT');
    } catch (e) {
      errorPeticion = e;
      await c.query('ROLLBACK');
    }
    await purga.promesa;
    expect({ peticion: codigo(errorPeticion), purga: codigo(purga.estado.error) }).toEqual({
      peticion: 'ninguno',
      purga: 'ninguno',
    });
    expect(await hay(madre)).toBe(false);
    expect(await hay(hija)).toBe(false);
  });

  it('(a) acompañamiento: el borrado escribe `acompanamiento_fin` y toma la cuenta por la llave foránea', async () => {
    const acompanamiento = nuevoToken();
    await abrirSesion(base, acompanamiento, {
      persona: ID.oscar,
      laboratorio: ID.labA,
      estado: 'pasado',
      modo: 'acompanamiento',
    });
    await vencerHace(acompanamiento, '25 hours');

    const c = await peticion(ID.oscar);
    const purga = purgaEnCurso();
    await esperarBloqueoOFin(purga.estado);
    let errorPeticion: unknown;
    try {
      await c.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.oscar]);
      await c.query('COMMIT');
    } catch (e) {
      errorPeticion = e;
      await c.query('ROLLBACK');
    }
    await purga.promesa;
    expect({ peticion: codigo(errorPeticion), purga: codigo(purga.estado.error) }).toEqual({
      peticion: 'ninguno',
      purga: 'ninguno',
    });
    expect(await hay(acompanamiento)).toBe(false);
  });

  it('un lote lleno de una cuenta ocupada no detiene la purga: salta esa cuenta, sigue y la purga después', async () => {
    const deAna = [nuevoToken(), nuevoToken(), nuevoToken()];
    const deBeto = nuevoToken();
    for (const t of deAna) await abrirSesion(base, t, { persona: ID.ana, laboratorio: ID.labA });
    await abrirSesion(base, deBeto, { persona: ID.beto });
    for (const t of [...deAna, deBeto]) await vencerHace(t, '25 hours');

    const c = await peticion(ID.ana);
    try {
      const inicio = Date.now();
      const r = await purgarVencidos(grupo, { lote: 2 });
      // No esperó a la petición (que sigue con la cuenta tomada) y no tocó las filas de Ana.
      expect(Date.now() - inicio).toBeLessThan(2000);
      expect(r).toEqual({ tipo: 'hecha', sesiones: 1, intentos: 0, avisos: 0, enlaces: 0, correos: 0 });
      expect(await hay(deBeto)).toBe(false);
      for (const t of deAna) expect(await hay(t)).toBe(true);
    } finally {
      await c.query('COMMIT');
    }
    const despues = await purgarVencidos(grupo, { lote: 2 });
    expect(despues).toEqual({ tipo: 'hecha', sesiones: 3, intentos: 0, avisos: 0, enlaces: 0, correos: 0 });
    for (const t of deAna) expect(await hay(t)).toBe(false);
  });
});
