// Ruta interna de GEN-042 (plan de P5, sección 6 y T17; ADR-0008 §6; D-P4-4 (b); A1 y A2) contra Postgres real con
// la cuenta `labden_auth`. Prueba 44: `POST /interno/reutilizacion` cierra todas las sesiones de la persona solo si el
// token está retirado **fuera** de la gracia; inventado, vigente, dentro de la gracia, vencido sin retirar y borrado
// por cerrar sesión no cierran nada, y un token de otra persona no cierra las de esta. La respuesta es la misma (204) en
// todos los casos y la ruta es idempotente. Parte de base de las pruebas 42 y 43: sin identidad o con otra clave, 401.
// También el vaciado de la bandeja (0014) con el mismo procedimiento y la purga de los avisos procesados.
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { vaciarBandejaDeAvisos } from '../../../apps/auth/src/interno/reutilizacion.servicio.ts';
import { purgarVencidos } from '../../../apps/auth/src/purga/purga.servicio.ts';
import { levantarAuth, type AuthDePrueba } from '../apoyo/auth.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { contar } from '../apoyo/comprobar.ts';
import { abrirSesion, HASH_TOKEN, ID, sembrarMundo } from '../apoyo/escenario.ts';
import { nuevoToken } from '../apoyo/api.ts';

let base: BaseDePrueba;
let auth: AuthDePrueba;

const hash = (t: string) => createHash('sha256').update(t, 'utf8').digest();
const sesionesDe = (persona: string) =>
  contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [persona]);
const cierres = (persona: string) =>
  contar(
    base.admin,
    "SELECT 1 FROM labden.bitacora_cuentas WHERE persona_id = $1 AND evento = 'cierre_por_reutilizacion'",
    [persona],
  );
/** Simula el paso del tiempo sin disparadores. */
const moverSesion = (token: string, asignacion: string) =>
  base.transaccionAdmin(async (a) => {
    await a.query('SET LOCAL session_replication_role = replica');
    await a.query(`UPDATE labden.sesiones SET ${asignacion} WHERE token_hash = ${HASH_TOKEN('$1')}`, [token]);
  });
const avisar = (token: string) => auth.pedirInterno('/interno/reutilizacion', { token });

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  auth = levantarAuth(base);
});
beforeEach(async () => {
  await base.admin.query('DELETE FROM labden.sesiones');
  await base.admin.query('DELETE FROM labden.avisos_reutilizacion');
});
afterAll(async () => {
  await auth.cerrar();
  await base.destruir();
});

describe('pruebas 42 y 43 (parte con base): la ruta interna exige la identidad', () => {
  it('sin identidad o con otra clave, 401 y no cierra nada; con la clave de local, 204', async () => {
    const fuera = nuevoToken();
    await abrirSesion(base, fuera, { persona: ID.ana, laboratorio: ID.labA });
    await moverSesion(fuera, "retirada_en = clock_timestamp() - interval '1 minute'");
    expect((await auth.pedirInterno('/interno/reutilizacion', { token: fuera }, null)).status).toBe(401);
    expect((await auth.pedirInterno('/interno/reutilizacion', { token: fuera }, `${auth.claveInterna}x`)).status).toBe(
      401,
    );
    expect(await sesionesDe(ID.ana)).toBe(1);
    expect((await avisar(fuera)).status).toBe(204);
    expect(await sesionesDe(ID.ana)).toBe(0);
  });

  it('la ruta interna no existe bajo /auth/ (el reenvío del navegador no la alcanza)', async () => {
    // Como llegaría del navegador por el reenvío de Next.js: con Origin y antifalsificación.
    expect((await auth.pedir('/auth/interno/reutilizacion', { cuerpo: { token: 'x' } })).status).toBe(404);
  });

  it('un cuerpo que no es el esperado responde 400, no 500', async () => {
    expect((await auth.pedirInterno('/interno/reutilizacion', { otro: 1 })).status).toBe(400);
    expect((await auth.pedirInterno('/interno/reutilizacion', { token: 'x'.repeat(300) })).status).toBe(400);
  });
});

describe('prueba 44: la ruta cierra todo solo con un token retirado fuera de la gracia (GEN-042; D-P4-4 (b); A1)', () => {
  it('GEN-042 fuera de la gracia: cierra todas las sesiones de la persona, las de otra siguen, y deja el evento', async () => {
    const fuera = nuevoToken();
    const otraDeAna = nuevoToken();
    const sinLaboratorio = nuevoToken();
    const deBeto = nuevoToken();
    await abrirSesion(base, fuera, { persona: ID.ana, laboratorio: ID.labA });
    await abrirSesion(base, otraDeAna, { persona: ID.ana, laboratorio: ID.labA });
    await abrirSesion(base, sinLaboratorio, { persona: ID.ana, laboratorio: null });
    await abrirSesion(base, deBeto, { persona: ID.beto });
    await moverSesion(fuera, "retirada_en = clock_timestamp() - interval '1 minute'");
    const antes = await cierres(ID.ana);
    const r = await avisar(fuera);
    expect(r.status).toBe(204);
    expect(await r.text()).toBe('');
    expect(await sesionesDe(ID.ana)).toBe(0);
    expect(await sesionesDe(ID.beto)).toBe(1);
    expect(await cierres(ID.ana)).toBe(antes + 1);
    // Idempotente: el mismo aviso otra vez no cierra nada más ni repite el evento.
    expect((await avisar(fuera)).status).toBe(204);
    expect(await cierres(ID.ana)).toBe(antes + 1);
  });

  it('A1 inventado, vigente, dentro de la gracia, vencido sin retirar y borrado no cierran nada; misma respuesta', async () => {
    const vigente = nuevoToken();
    const dentro = nuevoToken();
    const vencido = nuevoToken();
    const borrado = nuevoToken();
    for (const t of [vigente, dentro, vencido, borrado]) {
      await abrirSesion(base, t, { persona: ID.ana, laboratorio: ID.labA });
    }
    await moverSesion(dentro, "retirada_en = clock_timestamp() - interval '5 seconds'");
    await moverSesion(vencido, "vence = clock_timestamp() - interval '1 minute'");
    await base.admin.query(`DELETE FROM labden.sesiones WHERE token_hash = ${HASH_TOKEN('$1')}`, [borrado]);
    const antes = await cierres(ID.ana);
    const respuestas: string[] = [];
    for (const t of [nuevoToken(), vigente, dentro, vencido, borrado]) {
      const r = await avisar(t);
      respuestas.push(`${String(r.status)}:${await r.text()}`);
    }
    expect(new Set(respuestas)).toEqual(new Set(['204:']));
    expect(await sesionesDe(ID.ana)).toBe(3);
    expect(await cierres(ID.ana)).toBe(antes);
  });

  it('el token retirado de otra persona cierra solo las de esa persona', async () => {
    const deBeto = nuevoToken();
    const deAna = nuevoToken();
    await abrirSesion(base, deBeto, { persona: ID.beto });
    await abrirSesion(base, deAna, { persona: ID.ana, laboratorio: ID.labA });
    await moverSesion(deBeto, "retirada_en = clock_timestamp() - interval '1 minute'");
    expect((await avisar(deBeto)).status).toBe(204);
    expect(await sesionesDe(ID.beto)).toBe(0);
    expect(await sesionesDe(ID.ana)).toBe(1);
  });
});

describe('bandeja de avisos (0014): el vaciado usa el mismo procedimiento y la purga borra las procesadas', () => {
  it('D-P5-1 el vaciado cierra lo del hash anotado y marca procesado; lo que no aplica también queda procesado', async () => {
    const fuera = nuevoToken();
    const vigente = nuevoToken();
    await abrirSesion(base, fuera, { persona: ID.ana, laboratorio: ID.labA });
    await abrirSesion(base, vigente, { persona: ID.beto });
    await moverSesion(fuera, "retirada_en = clock_timestamp() - interval '1 minute'");
    await base.admin.query('INSERT INTO labden.avisos_reutilizacion (token_hash) VALUES ($1), ($2)', [
      hash(fuera),
      hash(vigente),
    ]);
    const r = await vaciarBandejaDeAvisos(auth.grupo);
    expect(r).toEqual({ tipo: 'hecho', procesados: 2 });
    expect(await sesionesDe(ID.ana)).toBe(0);
    expect(await sesionesDe(ID.beto)).toBe(1);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.avisos_reutilizacion WHERE procesado_en IS NULL')).toBe(0);
    expect(await vaciarBandejaDeAvisos(auth.grupo)).toEqual({ tipo: 'hecho', procesados: 0 });
  });

  it('la purga borra los avisos procesados hace más de 7 días y no toca los demás', async () => {
    await base.admin.query(
      `INSERT INTO labden.avisos_reutilizacion (token_hash, procesado_en) VALUES
         ($1, clock_timestamp() - interval '8 days'), ($2, clock_timestamp() - interval '6 days'), ($3, NULL)`,
      [hash('viejo'), hash('reciente'), hash('pendiente')],
    );
    await purgarVencidos(auth.grupo);
    const quedan = await base.admin.query<{ token_hash: Buffer }>('SELECT token_hash FROM labden.avisos_reutilizacion');
    expect(quedan.rows.map((x) => x.token_hash.toString('hex')).sort()).toEqual(
      [hash('reciente'), hash('pendiente')].map((x) => x.toString('hex')).sort(),
    );
  });
});
