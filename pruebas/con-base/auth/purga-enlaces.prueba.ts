// Purga de enlaces vencidos y de la bandeja de correos terminados (plan de P5, 24.2 y 24.1; decisión 5 de David del
// 2026-12-15 y retención de 24 h de David del 2026-12-16) con la cuenta real `labden_auth`.
// - 72: borra los enlaces de cualquier tipo cuyo `vence` pasó hace más de 24 h, usados o no; no toca los vigentes ni
//   los vencidos hace menos.
// - 73: borra las filas terminadas de la bandeja con más de 24 h; las vivas y las terminadas hace menos no se tocan.
// - 74 (c): con una petición que tiene la cuenta y los enlaces de la persona (recuperar los marca usados; canjear los
//   bloquea), la purga no espera: los salta y los borra en la vuelta siguiente.
// El paso del tiempo se simula moviendo las fechas con el administrador del arnés, sin disparadores.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { crearRegistro } from '@labden/servidor';
import { crearGrupoAuth } from '../../../apps/auth/src/datos/grupo.ts';
import { purgarVencidos } from '../../../apps/auth/src/purga/purga.servicio.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { contar } from '../apoyo/comprobar.ts';
import { urlDeCuenta } from '../apoyo/entorno.ts';
import { ID, sembrarMundo } from '../apoyo/escenario.ts';

let base: BaseDePrueba;
let grupo: pg.Pool;

/** Un enlace que venció hace `horas` (negativo: vigente), con su `creado_en` 10 minutos antes del vencimiento. */
async function enlace(o: {
  tipo?: string;
  venceHaceHoras: number;
  usado?: boolean;
  persona?: string;
}): Promise<string> {
  const hash = randomBytes(32);
  await base.transaccionAdmin(async (a) => {
    await a.query('SET LOCAL session_replication_role = replica');
    await a.query(
      `INSERT INTO labden.enlaces (hash, tipo, cuenta_id, cadena_id, vence, creado_en, usado_en)
       VALUES ($1, $2, $3, CASE WHEN $2 IN ('acc033', 'primera_alta') THEN gen_random_uuid() END,
               clock_timestamp() - $4::float8 * interval '1 hour',
               clock_timestamp() - $4::float8 * interval '1 hour' - interval '10 minutes',
               CASE WHEN $5 THEN clock_timestamp() - $4::float8 * interval '1 hour' END)`,
      [hash, o.tipo ?? 'recuperacion', o.persona ?? ID.ana, o.venceHaceHoras, o.usado === true],
    );
  });
  return hash.toString('hex');
}
const hayEnlace = async (hash: string) =>
  (await contar(base.admin, "SELECT 1 FROM labden.enlaces WHERE hash = decode($1, 'hex')", [hash])) === 1;

/** Una fila de la bandeja; terminada hace `horas` si se da, viva si no. */
async function correo(o: { terminadaHaceHoras?: number; persona: string }): Promise<string> {
  const r = await base.admin.query<{ id: string }>(
    `INSERT INTO labden.correos_de_cuenta (cuenta_id, tipo, estado, terminada_en, creado_en)
     VALUES ($1, 'recuperacion', CASE WHEN $2::int IS NULL THEN 'pendiente' ELSE 'enviada' END,
             clock_timestamp() - make_interval(hours => $2::int), clock_timestamp() - interval '25 hours')
     RETURNING id`,
    [o.persona, o.terminadaHaceHoras ?? null],
  );
  return r.rows[0]?.id ?? '';
}
const hayCorreo = async (id: string) =>
  (await contar(base.admin, 'SELECT 1 FROM labden.correos_de_cuenta WHERE id = $1', [id])) === 1;

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  grupo = crearGrupoAuth(
    { url: urlDeCuenta(base.entorno, 'labden_auth', base.nombre), local: true },
    crearRegistro('AUTH', { info: () => undefined, warn: () => undefined, error: () => undefined }),
  );
});
beforeEach(async () => {
  await base.admin.query('DELETE FROM labden.enlaces');
  await base.admin.query('DELETE FROM labden.correos_de_cuenta');
});
afterAll(async () => {
  await grupo.end();
  await base.destruir();
});

describe('prueba 72: purga de enlaces (revisor-seguridad M4; decisión 5 de David)', () => {
  it('borra los vencidos hace más de 24 h de cualquier tipo, usados o no; no toca los vigentes ni los recientes', async () => {
    const viejos = [
      await enlace({ venceHaceHoras: 25 }),
      await enlace({ venceHaceHoras: 25, usado: true }),
      await enlace({ tipo: 'acc033', venceHaceHoras: 30 }),
      await enlace({ tipo: 'acc033_primero', venceHaceHoras: 26, persona: ID.oscar }),
    ];
    const quedan = [
      await enlace({ venceHaceHoras: 23 }),
      await enlace({ venceHaceHoras: 23, usado: true }),
      await enlace({ venceHaceHoras: -0.1 }),
    ];
    const r = await purgarVencidos(grupo);
    expect(r).toMatchObject({ tipo: 'hecha', enlaces: 4, correos: 0 });
    for (const h of viejos) expect(await hayEnlace(h)).toBe(false);
    for (const h of quedan) expect(await hayEnlace(h)).toBe(true);
  });

  it('trabaja por lotes: con lotes de 2 borra todo igual', async () => {
    for (let i = 0; i < 5; i += 1) await enlace({ venceHaceHoras: 25 });
    expect(await purgarVencidos(grupo, { lote: 2 })).toMatchObject({ tipo: 'hecha', enlaces: 5 });
    expect(await contar(base.admin, 'SELECT 1 FROM labden.enlaces')).toBe(0);
  });
});

describe('prueba 73: purga de la bandeja de correos (24.1)', () => {
  it('borra las terminadas hace más de 24 h; las vivas y las terminadas hace menos se quedan', async () => {
    const vieja = await correo({ persona: ID.ana, terminadaHaceHoras: 25 });
    const reciente = await correo({ persona: ID.beto, terminadaHaceHoras: 23 });
    const viva = await correo({ persona: ID.dora });
    expect(await purgarVencidos(grupo)).toMatchObject({ tipo: 'hecha', correos: 1 });
    expect(await hayCorreo(vieja)).toBe(false);
    expect(await hayCorreo(reciente)).toBe(true);
    expect(await hayCorreo(viva)).toBe(true);
  });
});

describe('prueba 74 (c): la purga de enlaces y de la bandeja no espera a una petición (24.3)', () => {
  /** Una petición de la persona: bloquea su cuenta primero (B1) y después lo que se pida. */
  async function peticion(sentencias: [string, unknown[]][]): Promise<pg.Client> {
    const c = await base.cliente('labden_auth');
    await c.query('BEGIN');
    await c.query('SELECT 1 FROM labden.cuentas WHERE id = $1 FOR UPDATE', [ID.ana]);
    for (const [sql, params] of sentencias) await c.query(sql, params);
    return c;
  }
  const purgaRapida = async () => {
    const inicio = performance.now();
    const r = await purgarVencidos(grupo);
    expect(performance.now() - inicio).toBeLessThan(1000);
    return r;
  };

  it('recuperar marca usados los abiertos con la cuenta tomada: la purga los salta y los borra después', async () => {
    const abierto = await enlace({ venceHaceHoras: 25 });
    const c = await peticion([
      [
        `UPDATE labden.enlaces SET usado_en = clock_timestamp()
          WHERE cuenta_id = $1 AND tipo = 'recuperacion' AND usado_en IS NULL`,
        [ID.ana],
      ],
    ]);
    try {
      expect(await purgaRapida()).toMatchObject({ tipo: 'hecha', enlaces: 0 });
      expect(await hayEnlace(abierto)).toBe(true);
      await c.query('COMMIT');
    } finally {
      await c.end();
    }
    expect(await purgarVencidos(grupo)).toMatchObject({ tipo: 'hecha', enlaces: 1 });
    expect(await hayEnlace(abierto)).toBe(false);
  });

  it('canjear bloquea el enlace con la cuenta tomada; tomar y cerrar bloquean la fila de la bandeja: la purga no espera', async () => {
    const bloqueado = await enlace({ venceHaceHoras: 25 });
    const terminado = await correo({ persona: ID.ana, terminadaHaceHoras: 25 });
    const c = await peticion([
      ["SELECT 1 FROM labden.enlaces WHERE hash = decode($1, 'hex') FOR UPDATE", [bloqueado]],
      ['SELECT 1 FROM labden.correos_de_cuenta WHERE id = $1 FOR UPDATE', [terminado]],
    ]);
    try {
      expect(await purgaRapida()).toMatchObject({ tipo: 'hecha', enlaces: 0, correos: 0 });
      await c.query('COMMIT');
    } finally {
      await c.end();
    }
    expect(await purgarVencidos(grupo)).toMatchObject({ tipo: 'hecha', enlaces: 1, correos: 1 });
  });
});
