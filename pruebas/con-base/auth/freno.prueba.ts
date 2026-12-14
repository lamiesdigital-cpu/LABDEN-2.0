// Freno de intentos y origen contra Postgres real con la cuenta `labden_auth` (plan de P5, sección 8): pruebas 6 (con
// base), 9, 10, 11, 56, 59 y 27 (freno). GEN-032, GEN-033; ADR-0008 §3 y §3.1; T5, T6, T6b; D-P5-2 de David
// (2026-12-13) y los números aceptados para medir (David, 2026-12-14).
// Cada prueba usa direcciones y correos propios, así que no dependen del orden; la cola de cálculo va pequeña para no
// pedir 50 × 46 MiB en la máquina de pruebas.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { claveDeCuenta, claveDeOrigen } from '../../../apps/auth/src/freno/freno.logica.ts';
import { fijarContrasena, levantarAuth, type AuthDePrueba, type OpcionesAuth } from '../apoyo/auth.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { darFactor, ID, sembrarMundo } from '../apoyo/escenario.ts';

let base: BaseDePrueba;
const SECRETO_FRENO = randomBytes(32).toString('base64url');
const LLAVE = Buffer.from(SECRETO_FRENO, 'utf8');
const instancias: AuthDePrueba[] = [];
const secretosVistos: string[] = [];
const CLAVE_ANA = 'una frase larga de ana para el freno';
const CLAVE_BETO = 'beto también prueba el freno de intentos';
const MALA = 'contraseña equivocada para el freno';
const ID_SIN_CREDENCIAL = 'e2000000-0000-4000-8000-000000000000';
const ID_INACTIVA = 'e3000000-0000-4000-8000-000000000000';
const ID_ENVUELTA = 'e4000000-0000-4000-8000-000000000000';
const TOPE_ORIGEN = 60;

function servicio(o: OpcionesAuth = {}): AuthDePrueba {
  const a = levantarAuth(base, { secretoFreno: SECRETO_FRENO, cola: { tamano: 4, ...o.cola }, ...o });
  instancias.push(a);
  return a;
}
let auth: AuthDePrueba;
let n = 0;
/** Una dirección de documentación (RFC 5737) que nadie más usa en este archivo. */
const direccionNueva = () => {
  n += 1;
  return `198.51.${Math.floor(n / 250)}.${(n % 250) + 1}`;
};
const correoNuevo = () => `nadie-${randomBytes(4).toString('hex')}@ejemplo.test`;

async function entrar(a: AuthDePrueba, correo: string, contrasena: string, direccion: string, signal?: AbortSignal) {
  secretosVistos.push(contrasena);
  const r = await a.pedir('/auth/entrar', { cuerpo: { correo, contrasena }, direccion, ...(signal ? { signal } : {}) });
  return { r, status: r.status, cuerpo: await r.json().catch((): unknown => null) };
}

interface FilaIntento {
  fallos: number;
  espera_hasta: Date | null;
  turno_hasta: Date | null;
}
const filaDe = async (tipo: 'origen' | 'identificador', clave: Buffer) =>
  (
    await base.admin.query<FilaIntento>(
      "SELECT fallos, espera_hasta, turno_hasta FROM labden.intentos WHERE accion = 'entrar' AND tipo_clave = $1 AND clave_hash = $2",
      [tipo, clave],
    )
  ).rows[0];
const deOrigen = (direccion: string) => filaDe('origen', claveDeOrigen(direccion, LLAVE));
const deCuenta = (correo: string) => filaDe('identificador', claveDeCuenta(correo, LLAVE));

/** Siembra una fila del freno con el administrador del arnés (la prueba fija el punto de partida). */
async function sembrarIntento(
  tipo: 'origen' | 'identificador',
  clave: Buffer,
  fallos: number,
  extra: { espera?: string; turno?: string } = {},
) {
  await base.admin.query(
    `INSERT INTO labden.intentos (accion, tipo_clave, clave_hash, fallos, espera_hasta, turno_hasta, vence)
     VALUES ('entrar', $1, $2, $3, ${extra.espera ?? 'NULL'}, ${extra.turno ?? 'NULL'}, clock_timestamp() + interval '1 hour')
     ON CONFLICT (accion, tipo_clave, clave_hash) DO UPDATE
       SET fallos = EXCLUDED.fallos, espera_hasta = EXCLUDED.espera_hasta, turno_hasta = EXCLUDED.turno_hasta`,
    [tipo, clave, fallos],
  );
}
const pasarDelTope = (direccion: string, turno?: string) =>
  sembrarIntento('origen', claveDeOrigen(direccion, LLAVE), TOPE_ORIGEN, turno ? { turno } : {});
const estados = (rs: { status: number }[]) =>
  rs.reduce<Record<number, number>>((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {});

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await base.admin.query(
    `INSERT INTO labden.cuentas (id, correo, nombre, activa) VALUES
       ($1, 'sincredencial@ejemplo.test', 'Sin credencial', true),
       ($2, 'inactiva2@ejemplo.test', 'Inactiva', false),
       ($3, 'envuelta@ejemplo.test', 'Envuelta', true)`,
    [ID_SIN_CREDENCIAL, ID_INACTIVA, ID_ENVUELTA],
  );
  await fijarContrasena(base, ID.ana, CLAVE_ANA);
  await fijarContrasena(base, ID.beto, CLAVE_BETO);
  await fijarContrasena(base, ID_INACTIVA, MALA);
  await fijarContrasena(base, ID_ENVUELTA, MALA);
  await base.admin.query("UPDATE labden.credenciales SET origen = 'wl_envuelta' WHERE persona_id = $1", [ID_ENVUELTA]);
  auth = servicio();
});
afterAll(async () => {
  // Prueba 27 (freno): ningún secreto en el registro de ninguna instancia.
  for (const a of instancias) await a.esperarTrabajoPendiente();
  const texto = instancias.flatMap((a) => a.lineas).join('\n');
  for (const s of secretosVistos) expect(texto).not.toContain(s);
  expect(texto).not.toContain(SECRETO_FRENO);
  expect(texto).not.toMatch(/@ejemplo\.test|\$argon2id\$|postgres(ql)?:\/\//);
  for (const a of instancias) await a.cerrar();
  await base.destruir();
});

describe('prueba 6 (con base): el origen sale de los saltos confiables (GEN-033; ADR-0008 §3.1)', () => {
  it('ADR-0008 §3.1 un X-Forwarded-For inventado a la izquierda no cambia el contador', async () => {
    const real = direccionNueva();
    await entrar(auth, correoNuevo(), MALA, real);
    await auth.pedir('/auth/entrar', {
      cuerpo: { correo: correoNuevo(), contrasena: MALA },
      xff: `203.0.113.250, ${real}`,
    });
    await auth.pedir('/auth/entrar', { cuerpo: { correo: correoNuevo(), contrasena: MALA }, xff: `10.0.0.1, ${real}` });
    expect((await deOrigen(real))?.fallos).toBe(3);
    expect(await deOrigen('203.0.113.250')).toBeUndefined();
    expect(await deOrigen('10.0.0.1')).toBeUndefined();
  });

  it('ADR-0008 §3.1 sin entradas o con una entrada inválida responde 400 sin tocar nada ni calcular', async () => {
    auth.reiniciarCuentas();
    const antes = await base.admin.query('SELECT count(*)::int AS n FROM labden.intentos');
    for (const xff of ['', 'no-es-una-direccion', '300.1.1.1']) {
      const r = await auth.pedir('/auth/entrar', { cuerpo: { correo: correoNuevo(), contrasena: MALA }, xff });
      expect(r.status, xff).toBe(400);
    }
    expect(auth.argon2.n).toBe(0);
    expect((await base.admin.query('SELECT count(*)::int AS n FROM labden.intentos')).rows).toEqual(antes.rows);
  });

  it('ADR-0008 §3.1 ::ffff:a.b.c.d cuenta como IPv4 e IPv6 cuenta por su /64', async () => {
    await entrar(auth, correoNuevo(), MALA, '::ffff:203.0.113.77');
    await entrar(auth, correoNuevo(), MALA, '203.0.113.77');
    expect((await deOrigen('203.0.113.77'))?.fallos).toBe(2);
    await entrar(auth, correoNuevo(), MALA, '2001:db8:7:8::5');
    await entrar(auth, correoNuevo(), MALA, '2001:db8:7:8:ffff::9');
    expect((await deOrigen('2001:db8:7:8::/64'))?.fallos).toBe(2);
  });
});

describe('prueba 9: el freno no pasa del tope con peticiones simultáneas (GEN-033; ADR-0008 §3; F8)', () => {
  it('GEN-033 (a) 12 fallos simultáneos a una cuenta sin fila previa: 5 se evalúan y el resto espera', async () => {
    const correo = correoNuevo();
    const rs = await Promise.all(Array.from({ length: 12 }, () => entrar(auth, correo, MALA, direccionNueva())));
    expect(estados(rs)).toEqual({ 401: 5, 429: 7 });
    const f = await deCuenta(correo);
    expect(f?.fallos).toBe(5);
    expect(f?.espera_hasta).not.toBeNull();
  });

  it('GEN-033 (a) con fila previa en 3 fallos, 6 simultáneos: 2 se evalúan', async () => {
    const correo = correoNuevo();
    await sembrarIntento('identificador', claveDeCuenta(correo, LLAVE), 3);
    const rs = await Promise.all(Array.from({ length: 6 }, () => entrar(auth, correo, MALA, direccionNueva())));
    expect(estados(rs)).toEqual({ 401: 2, 429: 4 });
    expect((await deCuenta(correo))?.fallos).toBe(5);
  });

  it('GEN-033 (a) mezclando aciertos y fallos, la cuenta nunca pasa de 5 fallos', async () => {
    await base.admin.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.ana]);
    const rs = await Promise.all(
      Array.from({ length: 16 }, (_, i) =>
        entrar(auth, 'ana@ejemplo.test', i % 4 === 0 ? CLAVE_ANA : MALA, direccionNueva()),
      ),
    );
    const f = await deCuenta('ana@ejemplo.test');
    expect(f?.fallos ?? 0).toBeLessThanOrEqual(5);
    for (const r of rs) expect([200, 401, 429]).toContain(r.status);
    await base.admin.query("DELETE FROM labden.intentos WHERE tipo_clave = 'identificador' AND clave_hash = $1", [
      claveDeCuenta('ana@ejemplo.test', LLAVE),
    ]);
  });

  it('F8 el segundo intento tras un solo fallo no se frena (espera_hasta nula)', async () => {
    const correo = correoNuevo();
    expect((await entrar(auth, correo, MALA, direccionNueva())).status).toBe(401);
    expect((await deCuenta(correo))?.espera_hasta).toBeNull();
    expect((await entrar(auth, correo, MALA, direccionNueva())).status).toBe(401);
    expect((await deCuenta(correo))?.fallos).toBe(2);
  });

  it('GEN-033 (b) por origen: hasta el tope no hay turno; pasado el tope, sí', async () => {
    const d = direccionNueva();
    await sembrarIntento('origen', claveDeOrigen(d, LLAVE), TOPE_ORIGEN - 2);
    await entrar(auth, correoNuevo(), MALA, d);
    await entrar(auth, correoNuevo(), MALA, d);
    expect(await deOrigen(d)).toMatchObject({ fallos: TOPE_ORIGEN, turno_hasta: null });
    await entrar(auth, correoNuevo(), MALA, d);
    const f = await deOrigen(d);
    expect(f?.fallos).toBe(TOPE_ORIGEN + 1);
    expect(f?.turno_hasta).not.toBeNull();
  });
});

describe('prueba 10: la espera de la cuenta (GEN-033; ASVS 6.1.1, 6.3.1)', () => {
  it('ASVS 6.3.1 durante la espera ni la contraseña correcta se evalúa, y la espera no se alarga', async () => {
    const clave = claveDeCuenta('beto@ejemplo.test', LLAVE);
    await sembrarIntento('identificador', clave, 5, { espera: "clock_timestamp() + interval '1 minute'" });
    const antes = await filaDe('identificador', clave);
    auth.reiniciarCuentas();
    const r = await entrar(auth, 'beto@ejemplo.test', CLAVE_BETO, direccionNueva());
    expect(r.status).toBe(429);
    expect(Number(r.r.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(auth.argon2.n).toBe(0);
    expect(await filaDe('identificador', clave)).toEqual(antes);
    await base.admin.query("DELETE FROM labden.intentos WHERE tipo_clave = 'identificador' AND clave_hash = $1", [
      clave,
    ]);
  });

  it('GEN-033 un acierto reinicia la cuenta y devuelve el intento al origen', async () => {
    const d = direccionNueva();
    await entrar(auth, 'beto@ejemplo.test', MALA, d);
    await entrar(auth, 'beto@ejemplo.test', MALA, d);
    expect((await deOrigen(d))?.fallos).toBe(2);
    expect((await entrar(auth, 'beto@ejemplo.test', CLAVE_BETO, d)).status).toBe(200);
    expect(await deCuenta('beto@ejemplo.test')).toBeUndefined();
    expect((await deOrigen(d))?.fallos).toBe(2);
  });

  it('GEN-033 un intento frenado por origen no sube la cuenta', async () => {
    const d = direccionNueva();
    await pasarDelTope(d, "clock_timestamp() + interval '10 seconds'");
    const correo = correoNuevo();
    const r = await entrar(auth, correo, MALA, d);
    expect(r.status).toBe(429);
    expect(await deCuenta(correo)).toBeUndefined();
  });

  it('ADR-0008 §1 con la cola llena, el 503 no sube nada', async () => {
    let soltar: () => void = () => undefined;
    const retenida = new Promise<void>((ok) => (soltar = ok));
    let primera = true;
    const lleno = servicio({
      cola: { tamano: 1, esperaMaximaMs: 100 },
      antesDeVerificar: async () => {
        if (primera) {
          primera = false;
          await retenida;
        }
      },
    });
    const ocupa = entrar(lleno, correoNuevo(), MALA, direccionNueva());
    await new Promise((ok) => setTimeout(ok, 50));
    const d = direccionNueva();
    const correo = correoNuevo();
    const r = await entrar(lleno, correo, MALA, d);
    soltar();
    await ocupa;
    expect(r.status).toBe(503);
    expect(r.cuerpo).toMatchObject({ error: { codigo: 'SERVICIO_SATURADO' } });
    expect(Number(r.r.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(await deOrigen(d)).toBeUndefined();
    expect(await deCuenta(correo)).toBeUndefined();
  });
});

describe('prueba 11: misma respuesta y mismo trabajo para los cinco casos (GEN-032, GEN-033 c; ASVS 6.3.1)', () => {
  const casos = {
    existente: 'ana@ejemplo.test',
    inexistente: 'nadie-fijo@ejemplo.test',
    inactiva: 'inactiva2@ejemplo.test',
    sinCredencial: 'sincredencial@ejemplo.test',
    envuelta: 'envuelta@ejemplo.test',
  } as const;
  const cabeceras = (r: Response) => [...r.headers.entries()].filter(([k]) => k !== 'date').sort();

  it('GEN-032 mismo código, cuerpo, cabeceras, número de Argon2id y de sentencias antes de responder', async () => {
    const retenido = servicio({ retenerTrabajo: true });
    const vistos: Record<string, { status: number; cuerpo: unknown; cabeceras: unknown; argon2: number; sql: number }> =
      {};
    for (const [nombre, correo] of Object.entries(casos)) {
      retenido.reiniciarCuentas();
      const contrasena = nombre === 'inactiva' || nombre === 'envuelta' ? MALA : `${MALA} ${nombre}`;
      const r = await entrar(retenido, correo, contrasena, direccionNueva());
      vistos[nombre] = {
        status: r.status,
        cuerpo: r.cuerpo,
        cabeceras: cabeceras(r.r),
        argon2: retenido.argon2.n,
        sql: retenido.consultas.n,
      };
      await retenido.esperarTrabajoPendiente();
    }
    const referencia = vistos['inexistente'];
    expect(referencia?.status).toBe(401);
    expect(referencia?.cuerpo).toMatchObject({ error: { codigo: 'CREDENCIALES_INVALIDAS' } });
    expect(referencia?.argon2).toBe(1);
    for (const [nombre, v] of Object.entries(vistos)) expect(v, nombre).toEqual(referencia);
  });

  it('GEN-032 los tiempos de los cinco casos quedan dentro de una tolerancia amplia', async () => {
    const medianas: number[] = [];
    for (const correo of Object.values(casos)) {
      const tiempos: number[] = [];
      for (let i = 0; i < 3; i++) {
        const t0 = performance.now();
        expect((await entrar(auth, correo, `${MALA} tiempo`, direccionNueva())).status).toBe(401);
        tiempos.push(performance.now() - t0);
      }
      medianas.push(tiempos.sort((a, b) => a - b)[1] ?? 0);
    }
    expect(Math.max(...medianas) / Math.min(...medianas)).toBeLessThan(3);
  });

  it('GEN-033 (c) frenado idéntico exista o no la cuenta', async () => {
    const vistos: unknown[] = [];
    for (const correo of [casos.existente, 'otra-inexistente@ejemplo.test']) {
      await sembrarIntento('identificador', claveDeCuenta(correo, LLAVE), 5, {
        espera: "clock_timestamp() + interval '15 seconds'",
      });
      const r = await entrar(auth, correo, MALA, direccionNueva());
      vistos.push({ status: r.status, cuerpo: r.cuerpo, retry: r.r.headers.get('retry-after') });
    }
    expect(vistos[0]).toMatchObject({ status: 429, cuerpo: { error: { codigo: 'DEMASIADOS_INTENTOS' } } });
    expect(vistos[1]).toEqual(vistos[0]);
    await base.admin.query("DELETE FROM labden.intentos WHERE tipo_clave = 'identificador' AND clave_hash = $1", [
      claveDeCuenta(casos.existente, LLAVE),
    ]);
  });
});

describe('prueba 56: la sexta fila pendiente viva responde como un frenado (F9; ADR-0008 §2.4)', () => {
  it('F9 429 DEMASIADOS_INTENTOS con el mismo cuerpo que un frenado, y las cinco del dueño siguen', async () => {
    await darFactor(base, ID.beto);
    await base.admin.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.beto]);
    try {
      for (let i = 0; i < 5; i++) {
        expect((await entrar(auth, 'beto@ejemplo.test', CLAVE_BETO, direccionNueva())).status).toBe(200);
      }
      const sexta = await entrar(auth, 'beto@ejemplo.test', CLAVE_BETO, direccionNueva());
      const correo = correoNuevo();
      await sembrarIntento('identificador', claveDeCuenta(correo, LLAVE), 5, {
        espera: "clock_timestamp() + interval '1 minute'",
      });
      const frenado = await entrar(auth, correo, MALA, direccionNueva());
      expect(sexta.status).toBe(429);
      expect(sexta.cuerpo).toEqual(frenado.cuerpo);
      const vivas = await base.admin.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM labden.sesiones WHERE persona_id = $1 AND estado_factor = 'pendiente'",
        [ID.beto],
      );
      expect(vivas.rows[0]?.n).toBe(5);
    } finally {
      await base.admin.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.beto]);
      await base.admin.query('DELETE FROM labden.factores_totp WHERE cuenta_id = $1', [ID.beto]);
    }
  });
});

describe('prueba 59: ráfaga desde una dirección pasada del tope (D-P5-2; T6b)', () => {
  // Intervalo y retraso reducidos solo en local (prueba 7): 200 ms y 1 s dan los mismos 5 turnos pendientes que 2 s y 10 s.
  const FRENO = { intervaloMs: 200, retrasoMaximoMs: 1000 };
  // La cola amplia: lo que se prueba es el cupo de espera y el turno, no el cupo por origen de la cola (prueba 5).
  const AMPLIA = { tamano: 10, cupoPorOrigen: 50 };
  const ahoraEnLaBase = async () =>
    (await base.admin.query<{ t: Date }>('SELECT clock_timestamp() AS t')).rows[0]?.t ?? new Date(0);

  it('D-P5-2 40 simultáneas en dos instancias: se evalúan una por intervalo como mucho, el resto 429 con Retry-After', async () => {
    const d = direccionNueva();
    await pasarDelTope(d);
    const evaluadas: number[] = [];
    const anotar = (origen: string) => {
      if (origen === d) evaluadas.push(Date.now());
      return Promise.resolve();
    };
    const uno = servicio({ freno: FRENO, cola: AMPLIA, antesDeVerificar: anotar });
    const dos = servicio({ freno: FRENO, cola: AMPLIA, antesDeVerificar: anotar });
    const t0 = Date.now();
    const rs = await Promise.all(
      Array.from({ length: 40 }, (_, i) => entrar(i % 2 ? uno : dos, correoNuevo(), MALA, d)),
    );
    const transcurrido = Date.now() - t0;
    for (const r of rs.filter((x) => x.status === 429)) {
      expect(Number(r.r.headers.get('retry-after'))).toBeGreaterThan(0);
    }
    expect(evaluadas.length).toBeGreaterThan(0);
    expect(evaluadas.length).toBeLessThanOrEqual(5 + Math.ceil(transcurrido / FRENO.intervaloMs));
    const ordenadas = [...evaluadas].sort((a, b) => a - b);
    for (let i = 1; i < ordenadas.length; i++) {
      expect((ordenadas[i] ?? 0) - (ordenadas[i - 1] ?? 0)).toBeGreaterThanOrEqual(FRENO.intervaloMs - 60);
    }
    expect(estados(rs)[401]).toBe(evaluadas.length);
  });

  it('T6b 1.000 rechazadas no empujan el turno, y al pasar el retraso una nueva obtiene turno', async () => {
    // Ventana ancha (turno de 5 s, retraso de 25 s) para que las 1.000 quepan antes de que se abra un turno.
    const ANCHO = { intervaloMs: 5000, retrasoMaximoMs: 25_000 };
    const d = direccionNueva();
    await pasarDelTope(d, `clock_timestamp() + interval '${ANCHO.retrasoMaximoMs} milliseconds'`);
    const s = servicio({ freno: ANCHO, cola: AMPLIA });
    const antes = await deOrigen(d);
    for (let lote = 0; lote < 40; lote++) {
      const rs = await Promise.all(Array.from({ length: 25 }, () => entrar(s, correoNuevo(), MALA, d)));
      expect(estados(rs), `lote ${lote}`).toEqual({ 429: 25 });
    }
    const despues = await deOrigen(d);
    expect(despues).toEqual(antes);
    expect((despues?.turno_hasta?.getTime() ?? 0) - (await ahoraEnLaBase()).getTime()).toBeLessThanOrEqual(
      ANCHO.retrasoMaximoMs,
    );
    // Con los números cortos: el turno lleno se abre al pasar el retraso.
    const corto = servicio({ freno: FRENO, cola: AMPLIA });
    const otra = direccionNueva();
    await pasarDelTope(otra, `clock_timestamp() + interval '${FRENO.retrasoMaximoMs} milliseconds'`);
    expect((await entrar(corto, correoNuevo(), MALA, otra)).status).toBe(429);
    await new Promise((ok) => setTimeout(ok, FRENO.retrasoMaximoMs + 100));
    expect((await entrar(corto, correoNuevo(), MALA, otra)).status).toBe(401);
  });

  it('T6b la sexta en espera de una dirección en una instancia recibe 429 y no avanza el turno', async () => {
    const d = direccionNueva();
    await pasarDelTope(d);
    // Con 100 ms y 2 s caben 20 turnos: lo que limita aquí es el cupo de 5 por dirección.
    const s = servicio({
      freno: { intervaloMs: 100, retrasoMaximoMs: 2000 },
      cola: AMPLIA,
      espera: { porDireccion: 5, global: 200 },
    });
    const rs = await Promise.all(Array.from({ length: 6 }, () => entrar(s, correoNuevo(), MALA, d)));
    expect(estados(rs)).toEqual({ 401: 5, 429: 1 });
    expect((await deOrigen(d))?.fallos).toBe(TOPE_ORIGEN + 5);
  });

  it('T6b con el tope global de espera lleno, la siguiente que necesitaría esperar recibe 503 y nada cambia', async () => {
    const d = direccionNueva();
    await pasarDelTope(d);
    const s = servicio({ freno: FRENO, cola: AMPLIA, espera: { porDireccion: 5, global: 3 } });
    const correos = Array.from({ length: 4 }, correoNuevo);
    const rs = await Promise.all(correos.map((c) => entrar(s, c, MALA, d)));
    expect(estados(rs)).toEqual({ 401: 3, 503: 1 });
    const rechazada = correos[rs.findIndex((r) => r.status === 503)] ?? '';
    expect(await deCuenta(rechazada)).toBeUndefined();
    expect((await deOrigen(d))?.fallos).toBe(TOPE_ORIGEN + 3);
  });

  it('T6b con 10 direcciones en espera, una dirección limpia entra sin 503 y las dormidas no tienen conexión', async () => {
    // Turno de 400 ms: a los 250 ms todas duermen y ninguna despertó todavía.
    const s = servicio({ freno: { intervaloMs: 400, retrasoMaximoMs: 2000 }, cola: AMPLIA });
    const sucias = Array.from({ length: 10 }, direccionNueva);
    for (const d of sucias) await pasarDelTope(d);
    const dormidas = Promise.all(
      sucias.flatMap((d) => Array.from({ length: 5 }, () => entrar(s, correoNuevo(), MALA, d))),
    );
    await new Promise((ok) => setTimeout(ok, 250));
    expect(s.grupo.totalCount - s.grupo.idleCount).toBe(0);
    const limpia = await entrar(s, correoNuevo(), MALA, direccionNueva());
    expect(limpia.status).toBe(401);
    await dormidas;
  });

  it('T6b una contraseña correcta con turno entra; una cuenta en espera no se evalúa y no gasta el turno', async () => {
    const s = servicio({ freno: FRENO, cola: AMPLIA });
    const d = direccionNueva();
    await pasarDelTope(d);
    await base.admin.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.ana]);
    expect((await entrar(s, 'ana@ejemplo.test', CLAVE_ANA, d)).status).toBe(200);
    const correo = correoNuevo();
    await sembrarIntento('identificador', claveDeCuenta(correo, LLAVE), 5, {
      espera: "clock_timestamp() + interval '1 minute'",
    });
    const antes = await deOrigen(d);
    expect((await entrar(s, correo, MALA, d)).status).toBe(429);
    expect(await deOrigen(d)).toEqual(antes);
  });

  it('T6b una petición cancelada mientras espera suelta su cupo; dos direcciones no comparten turno', async () => {
    const s = servicio({
      freno: { intervaloMs: 100, retrasoMaximoMs: 2000 },
      cola: AMPLIA,
      espera: { porDireccion: 5, global: 200 },
    });
    const d = direccionNueva();
    await pasarDelTope(d);
    const cancelar = new AbortController();
    const cancelada = entrar(s, correoNuevo(), MALA, d, cancelar.signal).catch(() => ({ status: 0 }));
    const otras = Array.from({ length: 4 }, () => entrar(s, correoNuevo(), MALA, d));
    await new Promise((ok) => setTimeout(ok, 30));
    cancelar.abort();
    await cancelada;
    const quinta = await entrar(s, correoNuevo(), MALA, d);
    expect(quinta.status).toBe(401);
    await Promise.all(otras);
    // Otra dirección con el turno de la primera lleno sigue teniendo el suyo.
    const llena = direccionNueva();
    const libre = direccionNueva();
    await pasarDelTope(llena, "clock_timestamp() + interval '2 seconds'");
    await pasarDelTope(libre);
    expect((await entrar(s, correoNuevo(), MALA, llena)).status).toBe(429);
    expect((await entrar(s, correoNuevo(), MALA, libre)).status).toBe(401);
  });

  it('T6b sin lugar en la cola al despertar: 503 y el intento se devuelve (la cuenta en 3 fallos queda en 3)', async () => {
    let soltar: () => void = () => undefined;
    const retenida = new Promise<void>((ok) => (soltar = ok));
    const ocupante = direccionNueva();
    const s = servicio({
      freno: FRENO,
      cola: { tamano: 1, esperaMaximaMs: 100 },
      antesDeVerificar: async (origen) => {
        if (origen === ocupante) await retenida;
      },
    });
    const d = direccionNueva();
    await pasarDelTope(d);
    const correo = correoNuevo();
    await sembrarIntento('identificador', claveDeCuenta(correo, LLAVE), 3);
    const origenAntes = await deOrigen(d);
    const dormida = entrar(s, correo, MALA, d);
    await new Promise((ok) => setTimeout(ok, 20));
    const ocupa = entrar(s, correoNuevo(), MALA, ocupante);
    const r = await dormida;
    soltar();
    await ocupa;
    expect(r.status).toBe(503);
    expect((await deCuenta(correo))?.fallos).toBe(3);
    expect((await deOrigen(d))?.fallos).toBe(origenAntes?.fallos);
  });
});

describe('ronda 1 de revisión: freno con muchos fallos, orden de bloqueos y cancelación (GEN-033; T6, T6b)', () => {
  const COLA = { tamano: 4, cupoPorOrigen: 10 };

  it('GEN-033 (a) con 44, 60 o 1.000 fallos acumulados la espera sigue en 15 minutos y no hay 500', async () => {
    for (const fallos of [44, 60, 1000]) {
      const correo = correoNuevo();
      const clave = claveDeCuenta(correo, LLAVE);
      await sembrarIntento('identificador', clave, fallos, { espera: "clock_timestamp() - interval '1 second'" });
      const r = await entrar(auth, correo, MALA, direccionNueva());
      expect(r.status, String(fallos)).toBe(401);
      const espera = await base.admin.query<{ s: number }>(
        `SELECT extract(epoch FROM espera_hasta - clock_timestamp())::float8 AS s FROM labden.intentos
          WHERE accion = 'entrar' AND tipo_clave = 'identificador' AND clave_hash = $1`,
        [clave],
      );
      expect(espera.rows[0]?.s, String(fallos)).toBeGreaterThan(14 * 60);
      expect(espera.rows[0]?.s, String(fallos)).toBeLessThanOrEqual(15 * 60);
    }
  });

  it('T6 un acierto y un fallo simultáneos de la misma dirección y la misma cuenta no se interbloquean', async () => {
    // Orden forzado: el fallo (A) queda esperando la fila de origen detrás de un candado del arnés; el acierto (B) llega
    // después a esa misma fila. Con el orden «cuenta y después origen» en el acierto, B ya tendría la fila de cuenta y
    // A, al obtener el origen, esperaría la cuenta: interbloqueo y 500.
    await base.admin.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.beto]);
    let liberar: () => void = () => undefined;
    const retenida = new Promise<void>((ok) => (liberar = ok));
    const estado = { retenido: false };
    const s = servicio({
      cola: COLA,
      antesDeVerificar: async () => {
        if (!estado.retenido) {
          estado.retenido = true;
          await retenida;
        }
      },
    });
    const d = direccionNueva();
    const acierto = entrar(s, 'beto@ejemplo.test', CLAVE_BETO, d);
    while (!estado.retenido) await new Promise((ok) => setTimeout(ok, 10));
    const candado = await base.clienteAdmin();
    await candado.query('BEGIN');
    await candado.query(
      "SELECT 1 FROM labden.intentos WHERE accion = 'entrar' AND tipo_clave = 'origen' AND clave_hash = $1 FOR UPDATE",
      [claveDeOrigen(d, LLAVE)],
    );
    const fallo = entrar(s, 'beto@ejemplo.test', MALA, d);
    await base.esperarBloqueo();
    liberar();
    const esperando = async (n: number) => {
      for (let i = 0; i < 250; i += 1) {
        const r = await base.admin.query(
          "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
        );
        if ((r.rows[0] as { n: number }).n >= n) return;
        await new Promise((ok) => setTimeout(ok, 20));
      }
    };
    await esperando(2);
    await candado.query('COMMIT');
    const [b, a] = await Promise.all([acierto, fallo]);
    expect(b.status).toBe(200);
    expect(a.status).toBe(401);
  });

  it('T6 la reserva toma origen y después cuenta: con la cuenta retenida, un acierto simultáneo no se interbloquea', async () => {
    // Orden forzado: el fallo (A) toma el origen y queda esperando la fila de cuenta retenida por el arnés; el acierto
    // (B) espera el origen. Si la reserva tomara la cuenta primero, A tendría la cuenta y esperaría el origen de B.
    await base.admin.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.beto]);
    let liberar: () => void = () => undefined;
    const retenida = new Promise<void>((ok) => (liberar = ok));
    const estado = { retenido: false };
    const s = servicio({
      cola: COLA,
      antesDeVerificar: async () => {
        if (!estado.retenido) {
          estado.retenido = true;
          await retenida;
        }
      },
    });
    const d = direccionNueva();
    const acierto = entrar(s, 'beto@ejemplo.test', CLAVE_BETO, d);
    while (!estado.retenido) await new Promise((ok) => setTimeout(ok, 10));
    const candado = await base.clienteAdmin();
    await candado.query('BEGIN');
    await candado.query(
      "SELECT 1 FROM labden.intentos WHERE accion = 'entrar' AND tipo_clave = 'identificador' AND clave_hash = $1 FOR UPDATE",
      [claveDeCuenta('beto@ejemplo.test', LLAVE)],
    );
    const fallo = entrar(s, 'beto@ejemplo.test', MALA, d);
    await base.esperarBloqueo();
    liberar();
    for (let i = 0; i < 250; i += 1) {
      const r = await base.admin.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
      );
      if ((r.rows[0]?.n ?? 0) >= 2) break;
      await new Promise((ok) => setTimeout(ok, 20));
    }
    await candado.query('COMMIT');
    const [b, a] = await Promise.all([acierto, fallo]);
    expect(a.status).toBe(401);
    expect(b.status).toBe(200);
  });

  it('T6b una petición cancelada mientras duerme devuelve su intento (origen y cuenta quedan como estaban)', async () => {
    const s = servicio({ freno: { intervaloMs: 200, retrasoMaximoMs: 2000 }, cola: COLA });
    const d = direccionNueva();
    await pasarDelTope(d, "clock_timestamp() + interval '1 second'");
    const correo = correoNuevo();
    await sembrarIntento('identificador', claveDeCuenta(correo, LLAVE), 2);
    const origenAntes = await deOrigen(d);
    const cancelar = new AbortController();
    const cancelada = entrar(s, correo, MALA, d, cancelar.signal).catch(() => ({ status: 0 }));
    await new Promise((ok) => setTimeout(ok, 100));
    cancelar.abort();
    await cancelada;
    await new Promise((ok) => setTimeout(ok, 50));
    expect((await deCuenta(correo))?.fallos).toBe(2);
    expect((await deOrigen(d))?.fallos).toBe(origenAntes?.fallos);
    expect(s.lineas.join('\n')).not.toMatch(/error no controlado/);
  });
});
