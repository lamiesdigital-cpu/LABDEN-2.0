// Cambiar la propia contraseña (P5b) contra Postgres real con la cuenta `labden_auth` (plan de P5, sección 8): prueba 36,
// la parte de P5b de la 55 y el evento `entrada_fallida` cuando la contraseña cambió mientras se calculaba (David,
// 2026-12-14). GEN-014, GEN-034, GEN-040, GEN-042; ACC-011; F5.
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashearContrasena } from '../../../apps/auth/src/contrasenas/contrasenas.logica.ts';
import {
  fijarContrasena,
  levantarAuth,
  renovacionEnVuelo,
  tokenDeLaRespuesta,
  type AuthDePrueba,
} from '../apoyo/auth.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { contar } from '../apoyo/comprobar.ts';
import { ID, sembrarMundo } from '../apoyo/escenario.ts';

let base: BaseDePrueba;
let auth: AuthDePrueba;

const hash = (t: string) => createHash('sha256').update(t, 'utf8').digest();
const CLAVE = 'la frase de beto para entrar hoy';

async function entrarBeto(contrasena = CLAVE, direccion = '203.0.113.50'): Promise<string> {
  const r = await auth.pedir('/auth/entrar', { cuerpo: { correo: 'beto@ejemplo.test', contrasena }, direccion });
  expect(r.status).toBe(200);
  const token = tokenDeLaRespuesta(r);
  if (!token) throw new Error('sin token');
  return token;
}
const cambiar = (token: string | null, actual: string, nueva: string) =>
  auth.pedir('/auth/contrasena', { cuerpo: { actual, nueva }, token, direccion: '203.0.113.51' });
const eventos = (persona: string, evento: string) =>
  contar(base.admin, 'SELECT 1 FROM labden.bitacora_cuentas WHERE persona_id = $1 AND evento = $2', [persona, evento]);

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  auth = levantarAuth(base);
});
afterAll(async () => {
  await auth.cerrar();
  await base.destruir();
});

describe('36 cambiar la propia contraseña (GEN-040; ACC-011; GEN-014)', () => {
  it('exige la actual; sus fallos van a un contador por sesión y no al de la cuenta', async () => {
    await fijarContrasena(base, ID.beto, CLAVE);
    const token = await entrarBeto();
    const mal = await cambiar(token, 'no es la actual de beto', 'una frase nueva para beto bien larga');
    expect(mal.status).toBe(401);
    expect(((await mal.json()) as { error: { codigo: string } }).error.codigo).toBe('CREDENCIALES_INVALIDAS');
    expect(
      await contar(
        base.admin,
        "SELECT 1 FROM labden.intentos WHERE accion = 'cambiar_contrasena' AND tipo_clave = 'sesion'",
      ),
    ).toBe(1);
    expect(
      await contar(
        base.admin,
        "SELECT 1 FROM labden.intentos WHERE accion = 'entrar' AND tipo_clave = 'identificador'",
      ),
    ).toBe(0);
    // Pasados 5 fallos, la sesión espera (429) aunque traiga la actual correcta.
    for (let i = 0; i < 4; i += 1)
      await cambiar(token, 'tampoco es la actual de beto', 'una frase nueva para beto bien larga');
    const frenado = await cambiar(token, CLAVE, 'una frase nueva para beto bien larga');
    expect(frenado.status).toBe(429);
    expect(frenado.headers.get('retry-after')).toMatch(/^\d+$/);
    await base.admin.query("DELETE FROM labden.intentos WHERE accion = 'cambiar_contrasena'");
  });

  it('sin sesión responde 401; una contraseña nueva que no cumple GEN-034 responde 400 y no cambia nada', async () => {
    await fijarContrasena(base, ID.beto, CLAVE);
    expect((await cambiar(null, CLAVE, 'una frase nueva para beto bien larga')).status).toBe(401);
    const token = await entrarBeto();
    const corta = await cambiar(token, CLAVE, 'corta');
    expect(corta.status).toBe(400);
    expect(((await corta.json()) as { error: { codigo: string } }).error.codigo).toBe('CONTRASENA_RECHAZADA');
    const contexto = await cambiar(token, CLAVE, 'mi correo es beto@ejemplo.test y ya');
    expect(contexto.status).toBe(400);
    expect((await entrarBeto()).length).toBe(43);
  });

  it('cumple GEN-034, cierra las demás sesiones y deja la actual con identificador renovado', async () => {
    await fijarContrasena(base, ID.beto, CLAVE);
    const otra = await entrarBeto(CLAVE, '203.0.113.52');
    const actual = await entrarBeto();
    const r = await cambiar(actual, CLAVE, 'ya tengo otra frase muy larga y nueva');
    expect(r.status).toBe(200);
    const renovado = tokenDeLaRespuesta(r);
    expect(renovado).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(renovado).not.toBe(actual);
    const filas = await base.admin.query<{ token_hash: Buffer; retirada_en: Date | null }>(
      'SELECT token_hash, retirada_en FROM labden.sesiones WHERE persona_id = $1',
      [ID.beto],
    );
    const vivas = filas.rows.filter((f) => f.retirada_en === null);
    expect(vivas).toHaveLength(1);
    expect(vivas[0]?.token_hash.equals(hash(renovado ?? ''))).toBe(true);
    expect(filas.rows.some((f) => f.token_hash.equals(hash(otra)))).toBe(false);
    expect(await eventos(ID.beto, 'contrasena_cambiada')).toBe(1);
    expect(
      (await auth.pedir('/auth/entrar', { cuerpo: { correo: 'beto@ejemplo.test', contrasena: CLAVE } })).status,
    ).toBe(401);
    await entrarBeto('ya tengo otra frase muy larga y nueva');
  });

  it('con el servicio de filtradas caído la acepta y anota el evento (prueba 4)', async () => {
    const caido = levantarAuth(base, { filtradas: () => Promise.resolve('sin_respuesta') });
    try {
      await fijarContrasena(base, ID.beto, CLAVE);
      const e = await caido.pedir('/auth/entrar', { cuerpo: { correo: 'beto@ejemplo.test', contrasena: CLAVE } });
      const token = tokenDeLaRespuesta(e);
      const antes = await eventos(ID.beto, 'contrasena_sin_revision_de_filtradas');
      const r = await caido.pedir('/auth/contrasena', {
        cuerpo: { actual: CLAVE, nueva: 'una frase que hoy no se pudo revisar' },
        token,
      });
      expect(r.status).toBe(200);
      expect(await eventos(ID.beto, 'contrasena_sin_revision_de_filtradas')).toBe(antes + 1);
    } finally {
      await caido.cerrar();
    }
  });
});

describe('55 (P5b) con un identificador retirado fuera de la gracia (F5; GEN-042)', () => {
  it('cambiar la contraseña y aceptar una invitación responden 401 como sin sesión y cierran todo', async () => {
    for (const intento of [
      (t: string) => cambiar(t, CLAVE, 'una frase nueva para beto bien larga'),
      (t: string) => auth.pedir('/auth/invitacion/aceptar', { cuerpo: { token: 'x'.repeat(43) }, token: t }),
    ]) {
      await fijarContrasena(base, ID.beto, CLAVE);
      const viejo = await entrarBeto();
      const renovada = await auth.pedir('/auth/sesion/renovar', { cuerpo: {}, token: viejo });
      const nuevo = tokenDeLaRespuesta(renovada);
      await base.transaccionAdmin(async (a) => {
        await a.query('SET LOCAL session_replication_role = replica');
        await a.query(
          "UPDATE labden.sesiones SET retirada_en = clock_timestamp() - interval '31 seconds' WHERE token_hash = $1",
          [hash(viejo)],
        );
      });
      const r = await intento(viejo);
      expect(r.status).toBe(401);
      const sinSesion = await intento('y'.repeat(43));
      expect(await r.text()).toBe(await sinSesion.text());
      await auth.esperarTrabajoPendiente();
      expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE token_hash = $1', [hash(nuevo ?? '')])).toBe(
        0,
      );
    }
  });
});

describe('entrada_fallida cuando la contraseña cambió mientras se calculaba (David, 2026-12-14)', () => {
  it('responde 401 y deja el evento en el registro de la cuenta', async () => {
    await fijarContrasena(base, ID.ana, 'la frase de ana antes del cambio');
    const otro = levantarAuth(base, {
      antesDeVerificar: async () => {
        const nuevo = await hashearContrasena('la frase de ana después del cambio');
        await base.admin.query('UPDATE labden.credenciales SET hash = $2 WHERE persona_id = $1', [ID.ana, nuevo]);
      },
    });
    try {
      const antes = await eventos(ID.ana, 'entrada_fallida');
      const r = await otro.pedir('/auth/entrar', {
        cuerpo: { correo: 'ana@ejemplo.test', contrasena: 'la frase de ana antes del cambio' },
      });
      expect(r.status).toBe(401);
      await otro.esperarTrabajoPendiente();
      expect(await eventos(ID.ana, 'entrada_fallida')).toBe(antes + 1);
    } finally {
      await otro.cerrar();
    }
  });
});

describe('F7 cambiar calcula Argon2id sin transacción abierta (plan de P5, P4)', () => {
  it('ninguna transacción de labden_auth sigue abierta mientras se calcula el hash nuevo', async () => {
    const vigilado = levantarAuth(base, { vigilarTransacciones: true });
    try {
      await fijarContrasena(base, ID.beto, CLAVE);
      const e = await vigilado.pedir('/auth/entrar', {
        cuerpo: { correo: 'beto@ejemplo.test', contrasena: CLAVE },
        direccion: '203.0.113.58',
      });
      expect(e.status).toBe(200);
      const r = await vigilado.pedir('/auth/contrasena', {
        cuerpo: { actual: CLAVE, nueva: 'una frase vigilada para el cambio' },
        token: tokenDeLaRespuesta(e),
        direccion: '203.0.113.58',
      });
      expect(r.status).toBe(200);
      expect(vigilado.abiertasAlHashear).toEqual([0]);
    } finally {
      await vigilado.cerrar();
    }
  });
});

describe('36 un 503 de la cola no cuenta contra la sesión (auditor-fable, recomendación 4)', () => {
  it('si no hay lugar para calcular, el intento no se evaluó y el contador por sesión no sube', async () => {
    let abrir: () => void = () => undefined;
    const puerta = new Promise<void>((ok) => {
      abrir = ok;
    });
    let avisar: () => void = () => undefined;
    const llego = new Promise<void>((ok) => {
      avisar = ok;
    });
    let retener = false;
    const estrecho = levantarAuth(base, {
      cola: { cupoPorOrigen: 1 },
      antesDeVerificar: async () => {
        if (!retener) return;
        avisar();
        await puerta;
      },
    });
    try {
      await fijarContrasena(base, ID.beto, CLAVE);
      const e = await estrecho.pedir('/auth/entrar', {
        cuerpo: { correo: 'beto@ejemplo.test', contrasena: CLAVE },
        direccion: '203.0.113.57',
      });
      const sesion = tokenDeLaRespuesta(e);
      retener = true;
      const ocupa = estrecho.pedir('/auth/entrar', {
        cuerpo: { correo: 'beto@ejemplo.test', contrasena: CLAVE },
        direccion: '203.0.113.57',
      });
      await llego;
      const r = await estrecho.pedir('/auth/contrasena', {
        cuerpo: { actual: CLAVE, nueva: 'una frase que espera su lugar' },
        token: sesion,
        direccion: '203.0.113.57',
      });
      expect(r.status).toBe(503);
      abrir();
      expect((await ocupa).status).toBe(200);
      const filas = await base.admin.query<{ fallos: number }>(
        "SELECT fallos FROM labden.intentos WHERE accion = 'cambiar_contrasena' AND tipo_clave = 'sesion'",
      );
      expect(filas.rows.map((x) => x.fallos).filter((n) => n > 0)).toEqual([]);
    } finally {
      abrir();
      await estrecho.cerrar();
    }
  });
});

describe('B1 cambiar cierra también la sesión que se renovaba a la vez (GEN-040; auditor-fable, 2026-12-15)', () => {
  it('una renovación sin confirmar cuando llega el cambio no deja viva la sesión renovada', async () => {
    await fijarContrasena(base, ID.beto, CLAVE);
    const robada = await entrarBeto(CLAVE, '203.0.113.53');
    const actual = await entrarBeto(CLAVE, '203.0.113.54');
    const renovacion = await renovacionEnVuelo(base, robada);
    const cambio = cambiar(actual, CLAVE, 'otra frase distinta tras la carrera');
    await base.esperarBloqueo();
    await renovacion.confirmar();
    const r = await cambio;
    expect(r.status).toBe(200);
    expect(
      await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE token_hash = $1', [hash(renovacion.nuevo)]),
    ).toBe(0);
    const renovado = tokenDeLaRespuesta(r) ?? '';
    expect(
      await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1 AND retirada_en IS NULL', [
        ID.beto,
      ]),
    ).toBe(1);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE token_hash = $1', [hash(renovado)])).toBe(1);
  });

  it('renovar y cambiar a la vez, una y otra vez: nunca un 500 ni una sesión ajena viva', async () => {
    await fijarContrasena(base, ID.beto, CLAVE);
    let clave = CLAVE;
    let actual = await entrarBeto(clave, '203.0.113.55');
    for (let i = 0; i < 8; i++) {
      const ajena = await entrarBeto(clave, '203.0.113.56');
      const nueva = `la frase número ${String(i)} de la carrera`;
      const [renovada, cambio] = await Promise.all([
        auth.pedir('/auth/sesion/renovar', { metodo: 'POST', token: ajena, direccion: '203.0.113.56' }),
        cambiar(actual, clave, nueva),
      ]);
      expect([200, 401]).toContain(renovada.status);
      expect(cambio.status).toBe(200);
      clave = nueva;
      actual = tokenDeLaRespuesta(cambio) ?? '';
      expect(
        await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1 AND retirada_en IS NULL', [
          ID.beto,
        ]),
      ).toBe(1);
    }
  });
});
