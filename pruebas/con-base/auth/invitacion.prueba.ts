// Invitaciones en el servicio de inicio de sesión (P5b) contra Postgres real con la cuenta `labden_auth` (plan de P5,
// sección 8 y sección 23): pruebas 37, 38 y 62 a 65. GEN-002, GEN-031, GEN-033 (b); ACC-050, ACC-051; P-PAN-11,
// M-2.01; F2; D-P5-14 de David (2026-12-15).
import { createHash, randomBytes } from 'node:crypto';
import type { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { claveDeOrigen } from '../../../apps/auth/src/freno/freno.logica.ts';
import { fijarContrasena, levantarAuth, tokenDeLaRespuesta, type AuthDePrueba } from '../apoyo/auth.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { contar } from '../apoyo/comprobar.ts';
import { ID, sembrarMundo } from '../apoyo/escenario.ts';
import { darProtegido, darRol, instanciarRoles, relacionDe, rolDe } from '../apoyo/permisos.ts';

let base: BaseDePrueba;
let auth: AuthDePrueba;

const hash = (t: string) => createHash('sha256').update(t, 'utf8').digest();
const nuevoToken = () => randomBytes(32).toString('base64url');
/** Fallos que guarda el freno para una acción y una dirección; 0 si no hay fila. */
const fallosDelOrigen = async (accion: string, direccion: string): Promise<number> => {
  const clave = claveDeOrigen(direccion, Buffer.from(auth.secretoFreno, 'utf8'));
  const r = await base.admin.query<{ fallos: number }>(
    "SELECT fallos FROM labden.intentos WHERE accion = $1 AND tipo_clave = 'origen' AND clave_hash = $2",
    [accion, clave],
  );
  return r.rows[0]?.fallos ?? 0;
};
const ID_EMA = 'e2000000-0000-4000-8000-000000000000';
const ID_FITO = 'f3000000-0000-4000-8000-000000000000';
const ID_GINA = 'c3000000-0000-4000-8000-000000000000';
let n = 0;

interface Invitacion {
  laboratorio?: string;
  correo: string;
  tipo?: 'personal' | 'portal';
  roles?: string[];
  origen?: 'operador' | 'titular';
  invitadaPor?: string | null;
  vence?: string;
  estado?: 'pendiente' | 'revocada' | 'reemplazada';
}

async function invitar(i: Invitacion, token = nuevoToken()): Promise<string> {
  await base.admin.query(
    `INSERT INTO labden.invitaciones (laboratorio_id, token_hash, correo, tipo_relacion, roles_propuestos, origen,
                                      invitada_por_relacion_id, vence, estado)
     VALUES ($1, $2, $3, $4, $5::uuid[], $6, $7, clock_timestamp() + $8::interval, $9)`,
    [
      i.laboratorio ?? ID.labB,
      hash(token),
      i.correo,
      i.tipo ?? 'personal',
      i.roles ?? [],
      i.origen ?? 'operador',
      i.invitadaPor ?? null,
      i.vence ?? '72 hours',
      i.estado ?? 'pendiente',
    ],
  );
  return token;
}

const ver = (c: Client, token: string) =>
  c
    .query<{ nombre: string | null }>('SELECT labden.ver_invitacion($1) AS nombre', [hash(token)])
    .then((r) => r.rows[0]?.nombre ?? null);
const verComoAuth = (token: string) => base.transaccion('labden_auth', (c) => ver(c, token));

/** Una cuenta nueva sin relación con nadie, para aceptar con la persona correcta. */
async function personaNueva(): Promise<{ id: string; correo: string }> {
  n += 1;
  const correo = `persona${String(n)}@ejemplo.test`;
  const r = await base.admin.query<{ id: string }>(
    "INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, 'Persona') RETURNING id",
    [correo],
  );
  return { id: r.rows[0]?.id ?? '', correo };
}
async function aceptaComoAuth(token: string, persona: string): Promise<boolean> {
  try {
    await base.transaccion('labden_auth', (c) =>
      c.query('SELECT labden.aceptar_invitacion($1, $2)', [hash(token), persona]),
    );
    return true;
  } catch {
    return false;
  }
}

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await instanciarRoles(base, ID.labA);
  await instanciarRoles(base, ID.labB);
  await darProtegido(base, ID.labB, ID.beto);
  await darRol(base, ID.labB, ID.beto, 'gerente');
  // Gina: titular de B con gerente (invita en la paridad); Ema: gerente sin protegido; Fito: sin roles.
  await base.admin.query(
    `INSERT INTO labden.cuentas (id, correo, nombre) VALUES
       ($1, 'gina@ejemplo.test', 'Gina'), ($2, 'ema@ejemplo.test', 'Ema'), ($3, 'fito@ejemplo.test', 'Fito')`,
    [ID_GINA, ID_EMA, ID_FITO],
  );
  await base.admin.query(
    `INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre) VALUES
       ($1, $2, 'personal', 'Gina'), ($1, $3, 'personal', 'Ema'), ($1, $4, 'personal', 'Fito')`,
    [ID.labB, ID_GINA, ID_EMA, ID_FITO],
  );
  await darProtegido(base, ID.labB, ID_GINA);
  await darRol(base, ID.labB, ID_GINA, 'gerente');
  await darRol(base, ID.labB, ID_EMA, 'gerente');
  auth = levantarAuth(base);
});
afterAll(async () => {
  await auth.cerrar();
  await base.destruir();
});

describe('62 ver_invitacion (P-PAN-11, M-2.01; GEN-031; GEN-002)', () => {
  it('devuelve el nombre de una pendiente y vigente, sin cambiarla, y NULL para las que no sirven', async () => {
    const p = await personaNueva();
    const sirve = await invitar({ correo: p.correo });
    expect(await verComoAuth(sirve)).toBe('Laboratorio B');
    expect(
      await contar(base.admin, "SELECT 1 FROM labden.invitaciones WHERE token_hash = $1 AND estado = 'pendiente'", [
        hash(sirve),
      ]),
    ).toBe(1);
    expect(await aceptaComoAuth(sirve, p.id)).toBe(true);
    const correo = async () => (await personaNueva()).correo;
    const casos = [
      nuevoToken(),
      sirve,
      await invitar({ correo: await correo(), vence: '-1 second' }),
      await invitar({ correo: await correo(), estado: 'revocada' }),
      await invitar({ correo: await correo(), estado: 'reemplazada' }),
      await invitar({ correo: await correo(), roles: ['00000000-0000-4000-8000-00000000dead'] }),
      await invitar({
        correo: await correo(),
        origen: 'titular',
        invitadaPor: await relacionDe(base, ID.labB, ID_EMA),
      }),
    ];
    for (const t of casos) expect(await verComoAuth(t)).toBeNull();
  });

  it('dos laboratorios: el hash de A nunca devuelve el nombre de B', async () => {
    const tokenA = await invitar({ laboratorio: ID.labA, correo: 'alguien-a@ejemplo.test' });
    const tokenB = await invitar({ laboratorio: ID.labB, correo: 'alguien-b@ejemplo.test' });
    expect(await verComoAuth(tokenA)).toBe('Laboratorio A');
    expect(await verComoAuth(tokenB)).toBe('Laboratorio B');
  });

  it('la respuesta es idéntica tenga o no cuenta el correo invitado, sea de un operador o ya tenga relación', async () => {
    // En A: Ana ya tiene relación con A, Beto tiene cuenta, Óscar es operador.
    const correos = ['sin-cuenta@ejemplo.test', 'ana@ejemplo.test', 'oscar@ejemplo.test', 'beto@ejemplo.test'];
    const vistas: (string | null)[] = [];
    for (const correo of correos) vistas.push(await verComoAuth(await invitar({ laboratorio: ID.labA, correo })));
    expect(vistas).toEqual(correos.map(() => 'Laboratorio A'));
  });
});

describe('63 paridad entre ver y aceptar, causa por causa (D-P5-14)', () => {
  it('ver da NULL si y solo si aceptar con la persona correcta rechaza', async () => {
    const gina = await relacionDe(base, ID.labB, ID_GINA);
    const recepcion = await rolDe(base, ID.labB, 'recepcion');
    const conGina = { origen: 'titular' as const, invitadaPor: gina, roles: [recepcion] };
    const cambiarGina = (sql: string) =>
      base.transaccionAdmin(async (a) => {
        await a.query('SET LOCAL session_replication_role = replica');
        await a.query(sql, [ID.labB, ID_GINA]);
      });
    const estadoGina = (estado: string) =>
      cambiarGina(
        `UPDATE labden.persona_laboratorio SET estado = '${estado}' WHERE laboratorio_id = $1 AND persona_id = $2`,
      );
    // Un permiso asignable que ni el rol de Gina ni ser titular le dan (los del catálogo de partida ya los tiene).
    const permisoSinGina = await base.admin.query<{ codigo: string }>(
      `INSERT INTO labden.permisos (codigo, descripcion, modulo, exige_segundo_factor, asignable_a_rol)
       VALUES ('permiso_de_prueba_p5b', 'Solo para la prueba 63', 'acceso', false, true) RETURNING codigo`,
    );
    const casos: { nombre: string; preparar: (correo: string) => Promise<string>; deshacer?: () => Promise<void> }[] = [
      { nombre: 'sirve, del operador', preparar: (correo) => invitar({ correo }) },
      { nombre: 'sirve, de una titular', preparar: (correo) => invitar({ correo, ...conGina }) },
      { nombre: 'inexistente', preparar: () => Promise.resolve(nuevoToken()) },
      { nombre: 'vencida', preparar: (correo) => invitar({ correo, vence: '-1 second' }) },
      { nombre: 'revocada', preparar: (correo) => invitar({ correo, estado: 'revocada' }) },
      { nombre: 'reemplazada', preparar: (correo) => invitar({ correo, estado: 'reemplazada' }) },
      {
        nombre: 'rol propuesto borrado',
        preparar: (correo) => invitar({ correo, roles: ['00000000-0000-4000-8000-00000000beef'] }),
      },
      {
        nombre: 'relación de quien invitó suspendida',
        preparar: async (correo) => {
          const t = await invitar({ correo, ...conGina });
          await estadoGina('suspendida');
          return t;
        },
        deshacer: () => estadoGina('activa'),
      },
      {
        nombre: 'relación de quien invitó dada de baja',
        preparar: async (correo) => {
          const t = await invitar({ correo, ...conGina });
          await estadoGina('baja');
          return t;
        },
        deshacer: () => estadoGina('activa'),
      },
      {
        nombre: 'protegido de quien invitó suspendido',
        preparar: async (correo) => {
          const t = await invitar({ correo, ...conGina });
          await cambiarGina(
            'UPDATE labden.cuentas SET protegido_suspendido_en = clock_timestamp() WHERE $1::uuid IS NOT NULL AND id = $2',
          );
          return t;
        },
        deshacer: () =>
          cambiarGina(
            'UPDATE labden.cuentas SET protegido_suspendido_en = NULL WHERE $1::uuid IS NOT NULL AND id = $2',
          ),
      },
      {
        nombre: 'personal sin administrar_accesos',
        preparar: async (correo) =>
          invitar({ correo, origen: 'titular', invitadaPor: await relacionDe(base, ID.labB, ID_EMA) }),
      },
      {
        nombre: 'portal sin gestionar_clientes_portal',
        preparar: async (correo) =>
          invitar({ correo, tipo: 'portal', origen: 'titular', invitadaPor: await relacionDe(base, ID.labB, ID_FITO) }),
      },
      {
        nombre: 'portal con gestionar_clientes_portal',
        preparar: async (correo) =>
          invitar({ correo, tipo: 'portal', origen: 'titular', invitadaPor: await relacionDe(base, ID.labB, ID_EMA) }),
      },
      {
        nombre: 'el rol propuesto ganó un permiso que quien invitó no tiene',
        preparar: async (correo) => {
          const t = await invitar({ correo, ...conGina });
          await base.admin.query(
            'INSERT INTO labden.roles_permisos (laboratorio_id, rol_id, permiso_codigo) VALUES ($1, $2, $3)',
            [ID.labB, recepcion, permisoSinGina.rows[0]?.codigo],
          );
          return t;
        },
        deshacer: async () => {
          await base.admin.query(
            'DELETE FROM labden.roles_permisos WHERE laboratorio_id = $1 AND rol_id = $2 AND permiso_codigo = $3',
            [ID.labB, recepcion, permisoSinGina.rows[0]?.codigo],
          );
        },
      },
    ];
    expect(permisoSinGina.rows).toHaveLength(1);
    const resultado: Record<string, { ve: boolean; acepta: boolean }> = {};
    for (const caso of casos) {
      const p = await personaNueva();
      const token = await caso.preparar(p.correo);
      try {
        const ve = (await verComoAuth(token)) !== null;
        resultado[caso.nombre] = { ve, acepta: await aceptaComoAuth(token, p.id) };
      } finally {
        await caso.deshacer?.();
      }
    }
    for (const [nombre, r] of Object.entries(resultado)) expect({ nombre, ve: r.ve }).toEqual({ nombre, ve: r.acepta });
    expect(resultado['sirve, del operador']).toEqual({ ve: true, acepta: true });
    expect(resultado['sirve, de una titular']).toEqual({ ve: true, acepta: true });
    expect(resultado['portal con gestionar_clientes_portal']).toEqual({ ve: true, acepta: true });
    expect(Object.values(resultado).filter((r) => !r.ve)).toHaveLength(casos.length - 3);
  });
});

describe('64 permisos y catálogo de ver_invitacion (A9, A10; D-P5-14)', () => {
  it('solo labden_auth la ejecuta; definer, search_path fijo, STABLE, sin cuentas ni FOR UPDATE en su cuerpo', async () => {
    const firma = 'labden.ver_invitacion(bytea)';
    const puede = (rol: string) =>
      base.admin
        .query<{ si: boolean }>('SELECT has_function_privilege($1, $2, $3) AS si', [rol, firma, 'EXECUTE'])
        .then((r) => r.rows[0]?.si);
    expect(await puede('labden_auth')).toBe(true);
    expect(await puede('labden_app')).toBe(false);
    expect(await puede('labden_respaldo')).toBe(false);
    const f = await base.admin.query<{
      definer: boolean;
      vol: string;
      config: string[];
      src: string;
      acl: string | null;
    }>(
      `SELECT prosecdef AS definer, provolatile AS vol, proconfig AS config, prosrc AS src, proacl::text AS acl
         FROM pg_proc WHERE oid = $1::regprocedure`,
      [firma],
    );
    const fila = f.rows[0];
    expect(fila?.definer).toBe(true);
    expect(fila?.vol).toBe('s');
    expect(fila?.config).toEqual(['search_path=pg_catalog, pg_temp']);
    expect(fila?.src ?? '').not.toMatch(/\b(cuentas|credenciales|operadores)\b/i);
    expect(fila?.src ?? '').not.toMatch(/for\s+update/i);
    expect(fila?.acl ?? '').not.toMatch(/(^|[{,])=X/);
  });
});

describe('65 la ruta POST /auth/invitacion/ver (D-P5-14; GEN-033 b)', () => {
  const pedirVer = (token: unknown, o: { direccion?: string; sesion?: string | null } = {}) =>
    auth.pedir('/auth/invitacion/ver', {
      cuerpo: token === undefined ? {} : { token },
      direccion: o.direccion ?? '203.0.113.60',
      token: o.sesion ?? null,
    });
  const fallosDe = async (accion: string, direccion: string) => {
    const clave = claveDeOrigen(direccion, Buffer.from(auth.secretoFreno, 'utf8'));
    const r = await base.admin.query<{ fallos: number }>(
      "SELECT fallos FROM labden.intentos WHERE accion = $1 AND tipo_clave = 'origen' AND clave_hash = $2",
      [accion, clave],
    );
    return r.rows[0]?.fallos ?? 0;
  };

  it('misma respuesta y mismas sentencias para toda causa; el 200 trae solo el laboratorio', async () => {
    const p = await personaNueva();
    const sirve = await invitar({ correo: p.correo });
    const usada = await invitar({ correo: (await personaNueva()).correo });
    const persona = await base.admin.query<{ id: string }>(
      'SELECT c.id FROM labden.cuentas c JOIN labden.invitaciones i ON i.correo = c.correo WHERE i.token_hash = $1',
      [hash(usada)],
    );
    expect(await aceptaComoAuth(usada, persona.rows[0]?.id ?? '')).toBe(true);
    const causas = [
      nuevoToken(),
      usada,
      await invitar({ correo: 'vencida@ejemplo.test', vence: '-1 second' }),
      await invitar({ correo: 'revocada@ejemplo.test', estado: 'revocada' }),
      'forma-invalida',
    ];
    const medir = async (token: string) => {
      auth.reiniciarCuentas();
      const r = await pedirVer(token);
      return {
        sentencias: auth.consultas.n,
        status: r.status,
        cuerpo: await r.text(),
        cabeceras: ['content-type', 'cache-control', 'referrer-policy'].map((h) => r.headers.get(h)),
      };
    };
    const vistas = [];
    for (const t of causas) vistas.push(await medir(t));
    for (const v of vistas) expect(v).toEqual(vistas[0]);
    expect(vistas[0]?.status).toBe(404);
    expect(JSON.parse(vistas[0]?.cuerpo ?? '{}')).toMatchObject({ error: { codigo: 'INVITACION_INVALIDA' } });
    expect(vistas[0]?.cabeceras.slice(1)).toEqual(['no-store', 'no-referrer']);
    const ok = await medir(sirve);
    expect(ok.status).toBe(200);
    expect(JSON.parse(ok.cuerpo)).toEqual({ laboratorio: 'Laboratorio B' });
    expect(ok.sentencias).toBe(vistas[0]?.sentencias);
    expect(auth.lineas.join('\n')).not.toContain(sirve);
  });

  it('con y sin cookie de sesión, lo mismo', async () => {
    await fijarContrasena(base, ID.ana, 'la frase de ana para ver invitaciones');
    const e = await auth.pedir('/auth/entrar', {
      cuerpo: { correo: 'ana@ejemplo.test', contrasena: 'la frase de ana para ver invitaciones' },
    });
    const sesion = tokenDeLaRespuesta(e);
    const t = await invitar({ correo: 'con-cookie@ejemplo.test' });
    const sin = await pedirVer(t, { direccion: '203.0.113.61' });
    const con = await pedirVer(t, { direccion: '203.0.113.61', sesion });
    expect([sin.status, await sin.text()]).toEqual([con.status, await con.text()]);
  });

  it('solo las que no sirven gastan el freno de ver_invitacion; una que sirve no reinicia los fallos', async () => {
    const direccion = '203.0.113.62';
    await pedirVer(nuevoToken(), { direccion });
    await pedirVer(nuevoToken(), { direccion });
    expect(await fallosDe('ver_invitacion', direccion)).toBe(2);
    await pedirVer(await invitar({ correo: 'freno-ver@ejemplo.test' }), { direccion });
    expect(await fallosDe('ver_invitacion', direccion)).toBe(2);
    expect(await fallosDe('invitacion', direccion)).toBe(0);
    expect(await fallosDe('entrar', direccion)).toBe(0);
  });

  it('pasado el tope baja el ritmo con el turno, y sin turno responde 429 con Retry-After', async () => {
    const lento = levantarAuth(base, { freno: { intervaloMs: 200, retrasoMaximoMs: 400 } });
    try {
      const direccion = '203.0.113.63';
      const clave = claveDeOrigen(direccion, Buffer.from(lento.secretoFreno, 'utf8'));
      await base.admin.query(
        "INSERT INTO labden.intentos (accion, tipo_clave, clave_hash, fallos, vence) VALUES ('ver_invitacion', 'origen', $1, 60, clock_timestamp() + interval '15 minutes')",
        [clave],
      );
      const inicio = performance.now();
      const respuestas = await Promise.all(
        Array.from({ length: 5 }, () =>
          lento.pedir('/auth/invitacion/ver', { cuerpo: { token: nuevoToken() }, direccion }),
        ),
      );
      const status = respuestas.map((r) => r.status).sort();
      expect(status.filter((s) => s === 404).length).toBeGreaterThanOrEqual(1);
      expect(status.filter((s) => s === 404).length).toBeLessThanOrEqual(2);
      const frenada = respuestas.find((r) => r.status === 429);
      expect(frenada?.headers.get('retry-after')).toMatch(/^\d+$/);
      expect(performance.now() - inicio).toBeGreaterThanOrEqual(150);
    } finally {
      await lento.cerrar();
    }
  });

  it('cuerpo sin token, token que no es texto o de más de 256: 400 sin consultar', async () => {
    for (const malo of [undefined, 42, 'x'.repeat(257)]) {
      auth.reiniciarCuentas();
      const r = await pedirVer(malo);
      expect(r.status).toBe(400);
      expect(auth.consultas.n).toBe(0);
    }
  });
});

describe('37 aceptar con persona nueva (GEN-031; ACC-051; GEN-006; F2)', () => {
  const aceptarNueva = (token: string, correo: string, direccion = '203.0.113.70') =>
    auth.pedir('/auth/invitacion/aceptar', {
      cuerpo: { token, correo, nombre: 'Persona Nueva', contrasena: 'una frase larga para la persona nueva' },
      direccion,
    });

  it('token inválido con el correo de una cuenta existente frente a uno inexistente: mismo código, cuerpo, Argon2id y sentencias', async () => {
    const medir = async (correo: string) => {
      auth.reiniciarCuentas();
      const r = await aceptarNueva(nuevoToken(), correo);
      return {
        status: r.status,
        cuerpo: await r.text(),
        hashes: auth.hashes.n,
        sentencias: auth.consultas.n,
        // M2 (revisor-seguridad, 2026-12-15): con un token que no sirve no se intenta crear la cuenta.
        creaCuenta: auth.consultas.textos.some((t) => /INSERT INTO labden\.cuentas/i.test(t)),
      };
    };
    const existe = await medir('ana@ejemplo.test');
    const noExiste = await medir('nunca-existio@ejemplo.test');
    expect(existe).toEqual(noExiste);
    expect(existe.status).toBe(404);
    expect(existe.hashes).toBe(1);
    expect(existe.creaCuenta).toBe(false);
    expect(await contar(base.admin, "SELECT 1 FROM labden.cuentas WHERE correo = 'nunca-existio@ejemplo.test'")).toBe(
      0,
    );
  });

  it('crea cuenta, credencial, relación y sesión en una transacción', async () => {
    const correo = 'recien-llegada@ejemplo.test';
    const token = await invitar({ correo, roles: [await rolDe(base, ID.labB, 'recepcion')] });
    const r = await aceptarNueva(token, correo, '203.0.113.71');
    expect(r.status).toBe(200);
    // Una que sirve devuelve su intento (GEN-033 b).
    expect(await fallosDelOrigen('invitacion', '203.0.113.71')).toBe(0);
    const sesion = tokenDeLaRespuesta(r);
    expect(sesion).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const persona = await base.admin.query<{ id: string }>('SELECT id FROM labden.cuentas WHERE correo = $1', [correo]);
    const id = persona.rows[0]?.id ?? '';
    expect(await contar(base.admin, 'SELECT 1 FROM labden.credenciales WHERE persona_id = $1', [id])).toBe(1);
    expect(
      await contar(
        base.admin,
        'SELECT 1 FROM labden.persona_laboratorio WHERE persona_id = $1 AND laboratorio_id = $2',
        [id, ID.labB],
      ),
    ).toBe(1);
    expect(
      await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE token_hash = $1 AND laboratorio_id = $2', [
        hash(sesion ?? ''),
        ID.labB,
      ]),
    ).toBe(1);
  });

  it('toda invitación que no sirve responde lo mismo y no deja cuenta', async () => {
    const respuesta = async (token: string, correo: string) => {
      const r = await aceptarNueva(token, correo);
      return { status: r.status, cuerpo: await r.text() };
    };
    const correo = 'no-se-queda@ejemplo.test';
    const usada = await invitar({ correo: 'ya-la-uso@ejemplo.test' });
    expect((await aceptarNueva(usada, 'ya-la-uso@ejemplo.test')).status).toBe(200);
    // En fila: el cupo de la cola es de 5 por dirección (T4).
    const pendientes = [
      () => respuesta(nuevoToken(), correo),
      () => respuesta(usada, correo),
      async () => respuesta(await invitar({ correo, vence: '-1 second' }), correo),
      async () => respuesta(await invitar({ correo, estado: 'revocada' }), correo),
      async () => respuesta(await invitar({ correo: 'otra-persona@ejemplo.test' }), correo),
      async () => respuesta(await invitar({ correo: 'oscar@ejemplo.test' }), 'oscar@ejemplo.test'),
      async () => respuesta(await invitar({ correo: 'beto@ejemplo.test' }), 'beto@ejemplo.test'),
    ];
    const casos: { status: number; cuerpo: string }[] = [];
    for (const p of pendientes) casos.push(await p());
    for (const c of casos) expect(c).toEqual(casos[0]);
    expect(casos[0]?.status).toBe(404);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.cuentas WHERE correo = $1', [correo])).toBe(0);
  });

  it('el freno va antes de la consulta de filtradas: un intento frenado no sale a internet (M1, revisor-seguridad)', async () => {
    let consultas = 0;
    const lento = levantarAuth(base, {
      freno: { intervaloMs: 200, retrasoMaximoMs: 400 },
      filtradas: () => {
        consultas += 1;
        return Promise.resolve('limpia');
      },
    });
    try {
      const direccion = '203.0.113.73';
      const clave = claveDeOrigen(direccion, Buffer.from(lento.secretoFreno, 'utf8'));
      await base.admin.query(
        "INSERT INTO labden.intentos (accion, tipo_clave, clave_hash, fallos, vence) VALUES ('invitacion', 'origen', $1, 60, clock_timestamp() + interval '15 minutes')",
        [clave],
      );
      const respuestas = await Promise.all(
        Array.from({ length: 5 }, () =>
          lento.pedir('/auth/invitacion/aceptar', {
            cuerpo: {
              token: nuevoToken(),
              correo: 'frenada@ejemplo.test',
              nombre: 'Persona Frenada',
              contrasena: 'una frase larga que no llega a revisarse',
            },
            direccion,
          }),
        ),
      );
      const pasaron = respuestas.filter((r) => r.status === 404).length;
      expect(respuestas.some((r) => r.status === 429)).toBe(true);
      expect(consultas).toBe(pasaron);
    } finally {
      await lento.cerrar();
    }
  });

  it('una contraseña que no cumple GEN-034 responde 400 antes de todo', async () => {
    const r = await auth.pedir('/auth/invitacion/aceptar', {
      cuerpo: { token: nuevoToken(), correo: 'x@ejemplo.test', nombre: 'X', contrasena: 'corta' },
    });
    expect(r.status).toBe(400);
    expect(((await r.json()) as { error: { codigo: string } }).error.codigo).toBe('CONTRASENA_RECHAZADA');
  });
});

describe('F7 aceptar con persona nueva calcula Argon2id sin transacción abierta (plan de P5, P4)', () => {
  it('ninguna transacción de labden_auth sigue abierta mientras se calcula el hash nuevo', async () => {
    const vigilado = levantarAuth(base, { vigilarTransacciones: true });
    try {
      const correo = 'vigilada@ejemplo.test';
      const token = await invitar({ correo, roles: [await rolDe(base, ID.labB, 'recepcion')] });
      const r = await vigilado.pedir('/auth/invitacion/aceptar', {
        cuerpo: { token, correo, nombre: 'Persona Vigilada', contrasena: 'una frase observada para aceptar' },
        direccion: '203.0.113.72',
      });
      expect(r.status).toBe(200);
      expect(vigilado.abiertasAlHashear).toEqual([0]);
    } finally {
      await vigilado.cerrar();
    }
  });
});

describe('38 aceptar con una cuenta que ya existe (ACC-051; GEN-033)', () => {
  it('exige sesión, no cambia su contraseña ni su factor, y el tope de invitacion está separado', async () => {
    const clave = 'la frase de dora para aceptar';
    await fijarContrasena(base, ID.dora, clave);
    const token = await invitar({ laboratorio: ID.labA, correo: 'sin-sesion@ejemplo.test' });
    expect((await auth.pedir('/auth/invitacion/aceptar', { cuerpo: { token } })).status).toBe(401);
    // Dora ya tiene relación con A: no le sirve; Ana sí.
    await fijarContrasena(base, ID.ana, 'la frase de ana para aceptar hoy');
    const tokenB = await invitar({ laboratorio: ID.labB, correo: 'ana@ejemplo.test' });
    const e = await auth.pedir('/auth/entrar', {
      cuerpo: { correo: 'ana@ejemplo.test', contrasena: 'la frase de ana para aceptar hoy' },
      direccion: '203.0.113.80',
    });
    const sesion = tokenDeLaRespuesta(e);
    const antes = await base.admin.query<{ hash: string }>(
      'SELECT hash FROM labden.credenciales WHERE persona_id = $1',
      [ID.ana],
    );
    const r = await auth.pedir('/auth/invitacion/aceptar', {
      cuerpo: { token: tokenB },
      token: sesion,
      direccion: '203.0.113.80',
    });
    expect(r.status).toBe(200);
    expect(await fallosDelOrigen('invitacion', '203.0.113.80')).toBe(0);
    const despues = await base.admin.query<{ hash: string }>(
      'SELECT hash FROM labden.credenciales WHERE persona_id = $1',
      [ID.ana],
    );
    expect(despues.rows[0]?.hash).toBe(antes.rows[0]?.hash);
    expect(
      await contar(
        base.admin,
        'SELECT 1 FROM labden.persona_laboratorio WHERE persona_id = $1 AND laboratorio_id = $2',
        [ID.ana, ID.labB],
      ),
    ).toBe(1);
    const otraVez = await auth.pedir('/auth/invitacion/aceptar', {
      cuerpo: { token: tokenB },
      token: sesion,
      direccion: '203.0.113.81',
    });
    expect(otraVez.status).toBe(404);
    const claveOrigen = claveDeOrigen('203.0.113.81', Buffer.from(auth.secretoFreno, 'utf8'));
    // El acierto devolvió su intento; solo queda el 404 (GEN-033 b).
    const fallos = await base.admin.query<{ fallos: number }>(
      "SELECT fallos FROM labden.intentos WHERE accion = 'invitacion' AND tipo_clave = 'origen' AND clave_hash = $1",
      [claveOrigen],
    );
    expect(fallos.rows.map((f) => f.fallos)).toEqual([1]);
    expect(
      await contar(base.admin, "SELECT 1 FROM labden.intentos WHERE accion = 'entrar' AND clave_hash = $1", [
        claveOrigen,
      ]),
    ).toBe(0);
  });
});
