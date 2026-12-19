// Purga de sesiones e intentos vencidos con la cuenta real `labden_auth` (plan de P5, T9; prueba 26 y 27 de purga).
// ADR-0005 (los identificadores retirados se conservan hasta que vencería su sesión, más 24 h: D-P5-9 de David,
// 2026-12-13); plan de P4 §16. Dos instancias no la repiten: candado consultivo.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CANDADO_DE_PURGA, purgarVencidos } from '../../../apps/auth/src/purga/purga.servicio.ts';
import { crearGrupoAuth } from '../../../apps/auth/src/datos/grupo.ts';
import { crearRegistro } from '@labden/servidor';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { urlDeCuenta } from '../apoyo/entorno.ts';
import { abrirSesion, darFactor, HASH_TOKEN, ID, sembrarMundo } from '../apoyo/escenario.ts';
import { nuevoToken } from '../apoyo/api.ts';
import type pg from 'pg';

let base: BaseDePrueba;
let grupo: pg.Pool;
const lineas: string[] = [];

const hay = async (token: string) =>
  (await base.admin.query(`SELECT 1 FROM labden.sesiones WHERE token_hash = ${HASH_TOKEN('$1')}`, [token])).rowCount ===
  1;
const mover = (token: string, asignacion: string) =>
  base.admin.query(`UPDATE labden.sesiones SET ${asignacion} WHERE token_hash = ${HASH_TOKEN('$1')}`, [token]);
const intento = (clave: string, vence: string) =>
  base.admin.query(
    `INSERT INTO labden.intentos (accion, tipo_clave, clave_hash, fallos, vence)
     VALUES ('entrar', 'origen', sha256(convert_to($1, 'UTF8')), 1, clock_timestamp() + $2::interval)`,
    [clave, vence],
  );
const hayIntento = async (clave: string) =>
  (await base.admin.query("SELECT 1 FROM labden.intentos WHERE clave_hash = sha256(convert_to($1, 'UTF8'))", [clave]))
    .rowCount === 1;

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  const guardar = (t: string) => {
    lineas.push(t);
  };
  grupo = crearGrupoAuth(
    { url: urlDeCuenta(base.entorno, 'labden_auth', base.nombre), local: true },
    crearRegistro('AUTH', { info: guardar, warn: guardar, error: guardar }),
  );
});
afterAll(async () => {
  // Prueba 27 (purga): ni tokens, ni correos, ni la cadena de conexión en el registro.
  expect(lineas.join('\n')).not.toMatch(/@ejemplo\.test|postgres(ql)?:\/\//);
  await grupo.end();
  await base.destruir();
});

describe('prueba 26: purga de lo vencido (ADR-0005; T9)', () => {
  it('ADR-0005 borra lo vencido hace más de 24 h, las pendiente vencidas y los intentos vencidos; no toca lo vigente', async () => {
    const vigente = nuevoToken();
    const vencidaReciente = nuevoToken();
    const vencidaVieja = nuevoToken();
    const retiradaVieja = nuevoToken();
    const pendienteVencida = nuevoToken();
    const pendienteViva = nuevoToken();
    for (const t of [vigente, vencidaReciente, vencidaVieja, retiradaVieja]) {
      await abrirSesion(base, t, { persona: ID.ana, laboratorio: ID.labA });
    }
    await darFactor(base, ID.beto);
    await abrirSesion(base, pendienteVencida, { persona: ID.beto, estado: 'pendiente' });
    await abrirSesion(base, pendienteViva, { persona: ID.beto, estado: 'pendiente' });
    await mover(vencidaReciente, "vence = clock_timestamp() - interval '23 hours'");
    await mover(vencidaVieja, "vence = clock_timestamp() - interval '25 hours'");
    await mover(
      retiradaVieja,
      "retirada_en = clock_timestamp() - interval '26 hours', vence = clock_timestamp() - interval '25 hours'",
    );
    await mover(pendienteVencida, "vence = clock_timestamp() - interval '1 second'");
    await intento('intento-vencido', '-1 second');
    await intento('intento-vivo', '1 hour');

    const r = await purgarVencidos(grupo);
    expect(r).toEqual({ tipo: 'hecha', sesiones: 3, intentos: 1, avisos: 0, enlaces: 0, correos: 0 });
    expect(await hay(vigente)).toBe(true);
    expect(await hay(vencidaReciente)).toBe(true);
    expect(await hay(pendienteViva)).toBe(true);
    expect(await hay(vencidaVieja)).toBe(false);
    expect(await hay(retiradaVieja)).toBe(false);
    expect(await hay(pendienteVencida)).toBe(false);
    expect(await hayIntento('intento-vencido')).toBe(false);
    expect(await hayIntento('intento-vivo')).toBe(true);
  });

  it('plan de P4 §16 trabaja por lotes: con lotes de 2 borra todo igual', async () => {
    const tokens = Array.from({ length: 5 }, nuevoToken);
    for (const t of tokens) {
      await abrirSesion(base, t, { persona: ID.dora, laboratorio: ID.labA });
      await mover(t, "vence = clock_timestamp() - interval '25 hours'");
    }
    expect(await purgarVencidos(grupo, { lote: 2 })).toEqual({
      tipo: 'hecha',
      sesiones: 5,
      intentos: 0,
      avisos: 0,
      enlaces: 0,
      correos: 0,
    });
    for (const t of tokens) expect(await hay(t)).toBe(false);
  });

  it('T9 dos instancias no la repiten: con el candado tomado por otra, no borra nada', async () => {
    const t = nuevoToken();
    await abrirSesion(base, t, { persona: ID.ana, laboratorio: ID.labA });
    await mover(t, "vence = clock_timestamp() - interval '25 hours'");
    const otra = await base.clienteAdmin();
    await otra.query('SELECT pg_advisory_lock($1)', [CANDADO_DE_PURGA]);
    try {
      expect(await purgarVencidos(grupo)).toEqual({ tipo: 'otra_instancia' });
      expect(await hay(t)).toBe(true);
    } finally {
      await otra.query('SELECT pg_advisory_unlock($1)', [CANDADO_DE_PURGA]);
    }
    const [a, b] = await Promise.all([purgarVencidos(grupo), purgarVencidos(grupo)]);
    const hechas = [a, b].flatMap((x) => (x.tipo === 'hecha' ? [x.sesiones] : []));
    expect(hechas.length).toBeGreaterThanOrEqual(1);
    expect(hechas.reduce((s, n) => s + n, 0)).toBe(1);
    expect(await hay(t)).toBe(false);
  });
});
