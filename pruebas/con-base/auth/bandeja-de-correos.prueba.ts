// Correo de recuperación con «guardar primero» (plan de P5, sección 24.1; D-P5-15 opción A de David, 2026-12-16; T12b;
// decisión 3 de David del 2026-12-15) contra Postgres real con la cuenta `labden_auth`. Pruebas 66 a 71:
// - 66: el pedido escribe la fila en una transacción corta; el correo sale sin ninguna transacción abierta, y entrar,
//   renovar, cambiar y salir de esa persona no lo esperan.
// - 67: la bandeja no guarda token, destinatario ni texto; ningún registro técnico lleva el token ni el correo.
// - 68: entrega y reintentos: el enlace de un intento fallido no sirve, el reintento emite otro, tras el último intento o
//   pasados 15 minutos queda `fallida`; la muerte entre tomar y cerrar, el cierre tardío, el cierre con la cuenta tomada
//   y la carrera entre el camino rápido y dos instancias del vaciado no mandan el mismo intento dos veces.
// - 69: un correo cada 5 minutos por cuenta; reintentos espaciados 5 minutos; tomar con la cuenta ocupada no espera; la
//   cuenta desactivada no recibe nada.
// - 70 (parte con base): sin proveedor no hay fila ni enlace ni evento; pasado el tope de 10.000 filas vivas, se descarta.
// - 71: permisos por columna exactos, RLS con `FORCE` y sus dos políticas.
// El paso del tiempo se simula moviendo las fechas con el administrador del arnés.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import type { MensajeCorreo, PuertoCorreo } from '@labden/correo';
import { cerrarCorreo, tomarCorreo } from '../../../apps/auth/src/correo/correo.repositorio.ts';
import { enTransaccion } from '../../../apps/auth/src/datos/transaccion.ts';
import { fijarContrasena, levantarAuth, ORIGEN_AUTH, tokenDeLaRespuesta, type AuthDePrueba } from '../apoyo/auth.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { contar, filas, valor } from '../apoyo/comprobar.ts';
import { ID, sembrarMundo } from '../apoyo/escenario.ts';

let base: BaseDePrueba;
const abiertos: AuthDePrueba[] = [];

const CLAVE_ANA = 'la frase larga de ana para la bandeja';
const ENLACE = new RegExp(`${ORIGEN_AUTH}/auth/enlace#([A-Za-z0-9_-]{43})`);

/** Un puerto de correo que anota cada intento (también los que fallan) y se puede hacer fallar o colgar. */
class CorreoControlado implements PuertoCorreo {
  modo: 'sale' | 'falla' | 'cuelga' = 'sale';
  readonly intentos: MensajeCorreo[] = [];
  readonly entregados: MensajeCorreo[] = [];
  #colgados: (() => void)[] = [];
  disponible?: boolean;

  enviar(m: MensajeCorreo): Promise<void> {
    this.intentos.push({ ...m });
    if (this.modo === 'falla') return Promise.reject(new Error('el proveedor no respondió'));
    if (this.modo === 'cuelga') {
      return new Promise<void>((ok) => {
        this.#colgados.push(() => {
          this.entregados.push({ ...m });
          ok();
        });
      });
    }
    this.entregados.push({ ...m });
    return Promise.resolve();
  }

  soltar(): void {
    for (const f of this.#colgados.splice(0)) f();
  }

  /** El token del último intento a ese destinatario. */
  tokenDelIntento(i: number): string {
    const t = ENLACE.exec(this.intentos[i]?.texto ?? '')?.[1];
    if (!t) throw new Error('el intento no trae enlace');
    return t;
  }
}

function levantar(correo: PuertoCorreo, o: Parameters<typeof levantarAuth>[1] = {}): AuthDePrueba {
  const a = levantarAuth(base, { correo, ...o });
  abiertos.push(a);
  return a;
}

const recuperar = (a: AuthDePrueba, correo = 'ana@ejemplo.test') =>
  a.pedir('/auth/recuperar', { cuerpo: { correo }, direccion: '203.0.113.60' });
const canjear = (a: AuthDePrueba, token: string) =>
  a.pedir('/auth/enlace/canjear', {
    cuerpo: { token, contrasena: 'una frase nueva y larga para el canje' },
    direccion: '203.0.113.61',
  });

interface Fila {
  id: string;
  estado: string;
  intentos: number;
  espera_s: number | null;
}
const filasDe = (persona: string) =>
  filas<Fila>(
    base.admin,
    `SELECT id, estado, intentos, extract(epoch FROM proximo_en - clock_timestamp())::float8 AS espera_s
       FROM labden.correos_de_cuenta WHERE cuenta_id = $1 ORDER BY creado_en`,
    [persona],
  );
const enlacesAbiertos = (persona: string) =>
  contar(
    base.admin,
    `SELECT 1 FROM labden.enlaces WHERE cuenta_id = $1 AND tipo = 'recuperacion' AND usado_en IS NULL
        AND vence > clock_timestamp()`,
    [persona],
  );
const pedidas = (persona: string) =>
  contar(base.admin, "SELECT 1 FROM labden.bitacora_cuentas WHERE persona_id = $1 AND evento = 'recuperacion_pedida'", [
    persona,
  ]);
/** Mueve las fechas de la bandeja como si hubiera pasado el tiempo. */
const moverBandeja = (persona: string, asignacion: string) =>
  base.admin.query(`UPDATE labden.correos_de_cuenta SET ${asignacion} WHERE cuenta_id = $1`, [persona]);
/** Un pedido escrito como lo escribe el servicio (con `labden_auth`), sin camino rápido: lo atiende el vaciado. */
async function pedidoSinCaminoRapido(persona: string): Promise<{ id: string; cuentaId: string }> {
  const r = await base.transaccion('labden_auth', (c) =>
    c.query<{ id: string }>(
      "INSERT INTO labden.correos_de_cuenta (cuenta_id, tipo) VALUES ($1, 'recuperacion') RETURNING id",
      [persona],
    ),
  );
  return { id: r.rows[0]?.id ?? '', cuentaId: persona };
}
const transaccionesAbiertasDeAuth = () =>
  valor<number>(
    base.admin,
    `SELECT count(*)::int FROM pg_stat_activity
      WHERE datname = current_database() AND usename = 'labden_auth' AND xact_start IS NOT NULL`,
  );

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await fijarContrasena(base, ID.ana, CLAVE_ANA);
});
beforeEach(async () => {
  for (const a of abiertos.splice(0)) await a.cerrar();
  await base.admin.query('DELETE FROM labden.correos_de_cuenta');
  // Los enlaces viejos no cuentan para el tope de 5 minutos (`recuperacionReciente`).
  await base.transaccionAdmin(async (a) => {
    await a.query('SET LOCAL session_replication_role = replica');
    await a.query(
      "UPDATE labden.enlaces SET creado_en = creado_en - interval '6 minutes', vence = vence - interval '6 minutes'",
    );
  });
  await base.admin.query('UPDATE labden.cuentas SET activa = true WHERE id = $1', [ID.ana]);
});
afterAll(async () => {
  for (const a of abiertos.splice(0)) await a.cerrar();
  await base.destruir();
});

describe('66 guardar primero: el correo sale sin transacción abierta (T12b; decisión 3 de David)', () => {
  it('con el correo en vuelo no hay transacción abierta y entrar, renovar, cambiar y salir no lo esperan', async () => {
    const correo = new CorreoControlado();
    const auth = levantar(correo);
    const entrar = async (direccion: string) => {
      const r = await auth.pedir('/auth/entrar', {
        cuerpo: { correo: 'ana@ejemplo.test', contrasena: CLAVE_ANA },
        direccion,
      });
      expect(r.status).toBe(200);
      return tokenDeLaRespuesta(r) ?? '';
    };
    const sesion = await entrar('203.0.113.62');
    correo.modo = 'cuelga';
    expect((await recuperar(auth)).status).toBe(202);
    await expect.poll(() => correo.intentos.length).toBe(1);
    expect(await transaccionesAbiertasDeAuth()).toBe(0);
    expect((await filasDe(ID.ana)).map((f) => f.estado)).toEqual(['tomada']);

    const rapido = async (nombre: string, accion: () => Promise<Response>, status: number) => {
      const inicio = performance.now();
      const r = await accion();
      expect(r.status, nombre).toBe(status);
      expect(performance.now() - inicio, nombre).toBeLessThan(2000);
      return r;
    };
    await rapido(
      'entrar',
      () =>
        auth.pedir('/auth/entrar', {
          cuerpo: { correo: 'ana@ejemplo.test', contrasena: CLAVE_ANA },
          direccion: '203.0.113.63',
        }),
      200,
    );
    const renovada = await rapido(
      'renovar',
      () => auth.pedir('/auth/sesion/renovar', { token: sesion, cuerpo: {} }),
      200,
    );
    await rapido(
      'cambiar',
      () =>
        auth.pedir('/auth/contrasena', {
          cuerpo: { actual: CLAVE_ANA, nueva: 'otra frase larga mientras sale el correo' },
          token: tokenDeLaRespuesta(renovada),
          direccion: '203.0.113.64',
        }),
      200,
    );
    await fijarContrasena(base, ID.ana, CLAVE_ANA);
    const otra = await entrar('203.0.113.65');
    await rapido('salir', () => auth.pedir('/auth/salir-de-todos', { token: otra, cuerpo: {} }), 204);

    correo.soltar();
    await auth.esperarTrabajoPendiente();
    expect((await filasDe(ID.ana)).map((f) => f.estado)).toEqual(['enviada']);
    expect(await enlacesAbiertos(ID.ana)).toBe(1);
  });
});

describe('67 la bandeja no guarda token, destinatario ni texto (D7; ADR-0008 §4)', () => {
  it('sus columnas son exactamente las del plan', async () => {
    const columnas = await filas<{ column_name: string }>(
      base.admin,
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'labden' AND table_name = 'correos_de_cuenta' ORDER BY column_name`,
    );
    expect(columnas.map((c) => c.column_name)).toEqual([
      'creado_en',
      'cuenta_id',
      'estado',
      'id',
      'intentos',
      'proximo_en',
      'terminada_en',
      'tipo',
      'tomada_hasta',
    ]);
  });

  it('ningún registro técnico lleva el token ni el correo, salga o falle el envío', async () => {
    const correo = new CorreoControlado();
    correo.modo = 'falla';
    const auth = levantar(correo);
    expect((await recuperar(auth)).status).toBe(202);
    await auth.esperarTrabajoPendiente();
    await moverBandeja(ID.ana, "proximo_en = clock_timestamp() - interval '1 second'");
    correo.modo = 'sale';
    await auth.bandeja.vaciar();
    expect(correo.intentos).toHaveLength(2);
    const texto = auth.lineas.join('\n');
    expect(texto).toMatch(/correo de recuperación/);
    expect(texto).not.toMatch(/ejemplo\.test|auth\/enlace#/);
    for (let i = 0; i < 2; i += 1) expect(texto).not.toContain(correo.tokenDelIntento(i));
  });
});

describe('68 entrega y reintentos (T12b; prueba 40; 24.1, punto 3b)', () => {
  it('un intento fallido deja su enlace inservible y la fila pendiente; el reintento emite otro y deja el evento', async () => {
    const correo = new CorreoControlado();
    correo.modo = 'falla';
    const auth = levantar(correo);
    const pedidasAntes = await pedidas(ID.ana);
    expect((await recuperar(auth)).status).toBe(202);
    await auth.esperarTrabajoPendiente();
    const [fila] = await filasDe(ID.ana);
    expect(fila).toMatchObject({ estado: 'pendiente', intentos: 1 });
    expect(await enlacesAbiertos(ID.ana)).toBe(0);
    expect(await pedidas(ID.ana)).toBe(pedidasAntes);
    expect((await canjear(auth, correo.tokenDelIntento(0))).status).toBe(400);

    await moverBandeja(ID.ana, "proximo_en = clock_timestamp() - interval '1 second'");
    correo.modo = 'sale';
    await auth.bandeja.vaciar();
    expect((await filasDe(ID.ana)).map((f) => [f.estado, f.intentos])).toEqual([['enviada', 2]]);
    expect(await enlacesAbiertos(ID.ana)).toBe(1);
    expect(await pedidas(ID.ana)).toBe(pedidasAntes + 1);
    expect(correo.tokenDelIntento(1)).not.toBe(correo.tokenDelIntento(0));
    expect((await canjear(auth, correo.tokenDelIntento(0))).status).toBe(400);
  });

  it('tras el último intento queda fallida, sin enlace que sirva y sin evento', async () => {
    const correo = new CorreoControlado();
    correo.modo = 'falla';
    const auth = levantar(correo);
    const pedidasAntes = await pedidas(ID.ana);
    expect((await recuperar(auth)).status).toBe(202);
    await auth.esperarTrabajoPendiente();
    for (let i = 0; i < 2; i += 1) {
      await moverBandeja(ID.ana, "proximo_en = clock_timestamp() - interval '1 second'");
      await auth.bandeja.vaciar();
    }
    expect(correo.intentos).toHaveLength(3);
    expect((await filasDe(ID.ana)).map((f) => [f.estado, f.intentos])).toEqual([['fallida', 3]]);
    await moverBandeja(ID.ana, "proximo_en = clock_timestamp() - interval '1 second'");
    await auth.bandeja.vaciar();
    expect(correo.intentos).toHaveLength(3);
    expect(await enlacesAbiertos(ID.ana)).toBe(0);
    expect(await pedidas(ID.ana)).toBe(pedidasAntes);
  });

  it('pasados 15 minutos desde el pedido queda fallida sin intentarlo más', async () => {
    const correo = new CorreoControlado();
    correo.modo = 'falla';
    const auth = levantar(correo);
    expect((await recuperar(auth)).status).toBe(202);
    await auth.esperarTrabajoPendiente();
    await moverBandeja(
      ID.ana,
      "creado_en = creado_en - interval '16 minutes', proximo_en = clock_timestamp() - interval '1 second'",
    );
    correo.modo = 'sale';
    await auth.bandeja.vaciar();
    expect(correo.intentos).toHaveLength(1);
    expect((await filasDe(ID.ana)).map((f) => f.estado)).toEqual(['fallida']);
    expect(await enlacesAbiertos(ID.ana)).toBe(0);
  });

  it('si el proceso muere entre tomar y cerrar, otra vuelta lo manda una sola vez e invalida el enlace del muerto', async () => {
    const correo = new CorreoControlado();
    const auth = levantar(correo);
    const pedido = await pedidoSinCaminoRapido(ID.ana);
    // El proceso «muerto»: toma la fila (emite su enlace) y nunca cierra.
    const toma = await enTransaccion(auth.grupo, (e) => tomarCorreo(e, pedido));
    expect(toma.tipo).toBe('tomada');
    expect(await enlacesAbiertos(ID.ana)).toBe(1);
    await moverBandeja(ID.ana, "tomada_hasta = clock_timestamp() - interval '1 second'");
    await auth.bandeja.vaciar();
    await auth.bandeja.vaciar();
    expect(correo.entregados).toHaveLength(1);
    expect((await filasDe(ID.ana)).map((f) => [f.estado, f.intentos])).toEqual([['enviada', 2]]);
    expect(await enlacesAbiertos(ID.ana)).toBe(1);
    if (toma.tipo === 'tomada') expect((await canjear(auth, toma.token)).status).toBe(400);
  });

  it.each([
    ['el último intento', "tomada_hasta = clock_timestamp() - interval '1 second'"],
    [
      'el pedido de más de 15 minutos',
      "tomada_hasta = clock_timestamp() - interval '1 second', creado_en = creado_en - interval '16 minutes'",
    ],
  ])(
    'si %s salió y su cierre nunca llegó, la retoma lo deja fallida sin matar el enlace entregado (auditor-fable, ronda 1)',
    async (_caso, asignacion) => {
      const correo = new CorreoControlado();
      const auth = levantar(correo);
      const pedidasAntes = await pedidas(ID.ana);
      const pedido = await pedidoSinCaminoRapido(ID.ana);
      await moverBandeja(ID.ana, 'intentos = 2');
      // El correo de ese intento salió (la persona tiene el token) y el cierre falló dos veces.
      const toma = await enTransaccion(auth.grupo, (e) => tomarCorreo(e, pedido));
      expect(toma).toMatchObject({ tipo: 'tomada', intentos: 3 });
      if (toma.tipo !== 'tomada') return;
      await moverBandeja(ID.ana, asignacion);
      await auth.bandeja.vaciar();
      expect(correo.intentos).toHaveLength(0);
      expect((await filasDe(ID.ana)).map((f) => f.estado)).toEqual(['fallida']);
      expect(await enlacesAbiertos(ID.ana)).toBe(1);
      expect(await pedidas(ID.ana)).toBe(pedidasAntes);
      expect((await canjear(auth, toma.token)).status).toBe(200);
    },
  );

  it('un cierre tardío de un envío fallido deja sin servir su enlace aunque la fila ya se haya retomado (ronda 2)', async () => {
    const correo = new CorreoControlado();
    const auth = levantar(correo);
    const pedido = await pedidoSinCaminoRapido(ID.ana);
    await moverBandeja(ID.ana, 'intentos = 2');
    const toma = await enTransaccion(auth.grupo, (e) => tomarCorreo(e, pedido));
    if (toma.tipo !== 'tomada') throw new Error('no se tomó');
    // La toma vence antes de que su cierre llegue: el vaciado la retoma y la deja fallida.
    await moverBandeja(ID.ana, "tomada_hasta = clock_timestamp() - interval '1 second'");
    await auth.bandeja.vaciar();
    expect((await filasDe(ID.ana)).map((f) => f.estado)).toEqual(['fallida']);
    expect(await enTransaccion(auth.grupo, (e) => cerrarCorreo(e, toma, false))).toBe('ajena');
    expect(await enlacesAbiertos(ID.ana)).toBe(0);
  });

  it('un envío que sale con su toma ya retomada queda en el registro, sin datos (ronda 2)', async () => {
    const correo = new CorreoControlado();
    correo.modo = 'cuelga';
    const auth = levantar(correo);
    expect((await recuperar(auth)).status).toBe(202);
    await expect.poll(() => correo.intentos.length).toBe(1);
    await moverBandeja(ID.ana, "tomada_hasta = clock_timestamp() - interval '1 second'");
    correo.modo = 'sale';
    await auth.bandeja.vaciar();
    expect(correo.entregados).toHaveLength(1);
    correo.soltar();
    await auth.esperarTrabajoPendiente();
    expect(correo.entregados).toHaveLength(2);
    const texto = auth.lineas.join('\n');
    expect(texto).toContain('el correo de recuperación salió con su toma ya retomada');
    expect(texto).not.toMatch(/ejemplo\.test/);
  });

  it('el vaciado no tiene más de 5 envíos en vuelo (24.1 punto 6; ronda 2)', async () => {
    const correo = new CorreoControlado();
    correo.modo = 'cuelga';
    const auth = levantar(correo);
    await base.admin.query(
      `INSERT INTO labden.cuentas (id, correo, nombre)
       SELECT gen_random_uuid(), 'vuelo-' || g || '@ejemplo.test', 'Vuelo' FROM generate_series(1, 7) g`,
    );
    await base.admin.query(
      `INSERT INTO labden.correos_de_cuenta (cuenta_id, tipo)
       SELECT id, 'recuperacion' FROM labden.cuentas WHERE correo LIKE 'vuelo-%'`,
    );
    try {
      const vuelta = auth.bandeja.vaciar({ lote: 50 });
      await expect.poll(() => correo.intentos.length).toBe(5);
      expect(auth.bandeja.enVuelo).toBe(5);
      expect(await contar(base.admin, "SELECT 1 FROM labden.correos_de_cuenta WHERE estado = 'tomada'")).toBe(5);
      correo.soltar();
      await vuelta;
      expect(correo.intentos).toHaveLength(5);
    } finally {
      correo.soltar();
      await base.admin.query(
        "DELETE FROM labden.correos_de_cuenta WHERE cuenta_id IN (SELECT id FROM labden.cuentas WHERE correo LIKE 'vuelo-%')",
      );
      await base.admin.query(
        "DELETE FROM labden.enlaces WHERE cuenta_id IN (SELECT id FROM labden.cuentas WHERE correo LIKE 'vuelo-%')",
      );
      // Las cuentas se quedan: la bitácora de cuentas no deja borrarlas, y nada más de este archivo las mira.
    }
  });

  it('un cierre tardío no pisa una toma posterior', async () => {
    const correo = new CorreoControlado();
    const auth = levantar(correo);
    const objetivo = await pedidoSinCaminoRapido(ID.ana);
    const primera = await enTransaccion(auth.grupo, (e) => tomarCorreo(e, objetivo));
    await moverBandeja(ID.ana, "tomada_hasta = clock_timestamp() - interval '1 second'");
    const segunda = await enTransaccion(auth.grupo, (e) => tomarCorreo(e, objetivo));
    expect([primera.tipo, segunda.tipo]).toEqual(['tomada', 'tomada']);
    if (primera.tipo !== 'tomada' || segunda.tipo !== 'tomada') return;
    // El primero cierra tarde como fallido: no toca la segunda toma ni su enlace.
    await enTransaccion(auth.grupo, (e) => cerrarCorreo(e, primera, false));
    expect((await filasDe(ID.ana)).map((f) => [f.estado, f.intentos])).toEqual([['tomada', 2]]);
    expect(await enlacesAbiertos(ID.ana)).toBe(1);
    await enTransaccion(auth.grupo, (e) => cerrarCorreo(e, segunda, true));
    expect((await filasDe(ID.ana)).map((f) => [f.estado, f.intentos])).toEqual([['enviada', 2]]);
  });

  it(
    'con la cuenta tomada más de 5 s al cerrar, la fila queda tomada, se retoma y se reenvía una vez',
    { timeout: 30_000 },
    async () => {
      const correo = new CorreoControlado();
      correo.modo = 'cuelga';
      const auth = levantar(correo);
      expect((await recuperar(auth)).status).toBe(202);
      await expect.poll(() => correo.intentos.length).toBe(1);
      // Otra conexión toma la cuenta mientras el correo está en vuelo y la suelta pasado el cierre (dos esperas de 5 s).
      const otra = await base.clienteAdmin();
      try {
        await otra.query('BEGIN');
        await otra.query('SELECT 1 FROM labden.cuentas WHERE id = $1 FOR UPDATE', [ID.ana]);
        correo.soltar();
        await auth.esperarTrabajoPendiente();
        expect((await filasDe(ID.ana)).map((f) => f.estado)).toEqual(['tomada']);
        expect(auth.lineas.join('\n')).toMatch(/cierre del correo/);
        await otra.query('COMMIT');
      } finally {
        await otra.end();
      }
      correo.modo = 'sale';
      await moverBandeja(ID.ana, "tomada_hasta = clock_timestamp() - interval '1 second'");
      await auth.bandeja.vaciar();
      await auth.bandeja.vaciar();
      expect(correo.entregados).toHaveLength(2);
      expect((await filasDe(ID.ana)).map((f) => f.estado)).toEqual(['enviada']);
      expect(await enlacesAbiertos(ID.ana)).toBe(1);
      expect((await canjear(auth, correo.tokenDelIntento(0))).status).toBe(400);
    },
  );

  it('el camino rápido y dos instancias del vaciado no mandan el mismo intento dos veces', async () => {
    const correo = new CorreoControlado();
    const una = levantar(correo);
    const otra = levantar(correo);
    const pedido = await pedidoSinCaminoRapido(ID.ana);
    await Promise.all([una.bandeja.atender(pedido), una.bandeja.vaciar(), otra.bandeja.vaciar()]);
    await Promise.all([una.bandeja.vaciar(), otra.bandeja.vaciar()]);
    expect(correo.intentos).toHaveLength(1);
    expect((await filasDe(ID.ana)).map((f) => [f.estado, f.intentos])).toEqual([['enviada', 1]]);
  });
});

describe('69 un correo cada 5 minutos por cuenta (T12b)', () => {
  it('dos pedidos seguidos dejan una sola fila viva y un solo envío; el reintento espera 5 minutos', async () => {
    const correo = new CorreoControlado();
    correo.modo = 'falla';
    const auth = levantar(correo);
    expect((await recuperar(auth)).status).toBe(202);
    await auth.esperarTrabajoPendiente();
    expect((await recuperar(auth, 'ANA@ejemplo.test')).status).toBe(202);
    await auth.esperarTrabajoPendiente();
    const vivas = await filasDe(ID.ana);
    expect(vivas.map((f) => [f.estado, f.intentos])).toEqual([['pendiente', 1]]);
    expect(correo.intentos).toHaveLength(1);
    expect(vivas[0]?.espera_s).toBeGreaterThan(290);
    expect(vivas[0]?.espera_s).toBeLessThanOrEqual(300);
  });

  it('tomar con la cuenta ocupada por otra conexión no espera y se reintenta en la vuelta siguiente', async () => {
    const correo = new CorreoControlado();
    const auth = levantar(correo);
    await pedidoSinCaminoRapido(ID.ana);
    const otra = await base.clienteAdmin();
    try {
      await otra.query('BEGIN');
      await otra.query('SELECT 1 FROM labden.cuentas WHERE id = $1 FOR UPDATE', [ID.ana]);
      const inicio = performance.now();
      await auth.bandeja.vaciar();
      expect(performance.now() - inicio).toBeLessThan(1000);
      expect(correo.intentos).toHaveLength(0);
      expect((await filasDe(ID.ana)).map((f) => f.estado)).toEqual(['pendiente']);
      await otra.query('COMMIT');
    } finally {
      await otra.end();
    }
    await auth.bandeja.vaciar();
    expect(correo.entregados).toHaveLength(1);
  });

  it('la cuenta desactivada entre el pedido y el envío no recibe nada y la fila termina fallida', async () => {
    const correo = new CorreoControlado();
    const auth = levantar(correo);
    await pedidoSinCaminoRapido(ID.ana);
    await base.admin.query('UPDATE labden.cuentas SET activa = false WHERE id = $1', [ID.ana]);
    await auth.bandeja.vaciar();
    expect(correo.intentos).toHaveLength(0);
    expect((await filasDe(ID.ana)).map((f) => f.estado)).toEqual(['fallida']);
    expect(await enlacesAbiertos(ID.ana)).toBe(0);
  });
});

describe('70 sin proveedor y con la bandeja llena (decisión 3 de David; D7)', () => {
  it('sin proveedor el pedido no escribe fila ni enlace ni evento y deja el registro técnico sin datos', async () => {
    const correo = new CorreoControlado();
    correo.disponible = false;
    const auth = levantar(correo);
    const enlacesAntes = await contar(base.admin, 'SELECT 1 FROM labden.enlaces WHERE cuenta_id = $1', [ID.ana]);
    const pedidasAntes = await pedidas(ID.ana);
    expect((await recuperar(auth)).status).toBe(202);
    await auth.esperarTrabajoPendiente();
    await auth.bandeja.vaciar();
    expect(await filasDe(ID.ana)).toEqual([]);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.enlaces WHERE cuenta_id = $1', [ID.ana])).toBe(enlacesAntes);
    expect(await pedidas(ID.ana)).toBe(pedidasAntes);
    expect(correo.intentos).toHaveLength(0);
    const texto = auth.lineas.join('\n');
    expect(texto).toMatch(/sin proveedor/);
    expect(texto).not.toMatch(/ejemplo\.test/);
  });

  it('pasado el tope de 10.000 filas vivas, el pedido se descarta y se registra sin datos', async () => {
    const correo = new CorreoControlado();
    const auth = levantar(correo, { retenerTrabajo: true });
    await base.admin.query(
      `INSERT INTO labden.cuentas (id, correo, nombre)
       SELECT gen_random_uuid(), 'relleno-' || g || '@ejemplo.test', 'Relleno' FROM generate_series(1, 10000) g`,
    );
    await base.admin.query(
      `INSERT INTO labden.correos_de_cuenta (cuenta_id, tipo)
       SELECT id, 'recuperacion' FROM labden.cuentas WHERE correo LIKE 'relleno-%'`,
    );
    try {
      expect((await recuperar(auth)).status).toBe(202);
      await auth.esperarTrabajoPendiente();
      expect(await filasDe(ID.ana)).toEqual([]);
      const texto = auth.lineas.join('\n');
      expect(texto).toMatch(/bandeja de correos llena/);
      expect(texto).not.toMatch(/ejemplo\.test/);
    } finally {
      await base.admin.query('DELETE FROM labden.correos_de_cuenta');
      await base.admin.query("DELETE FROM labden.cuentas WHERE correo LIKE 'relleno-%'");
    }
  });
});

describe('71 permisos de la bandeja (A9, A10; AGENTS.md §4)', () => {
  it('RLS con FORCE y solo sus dos políticas', async () => {
    const tabla = await filas<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      base.admin,
      "SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE oid = 'labden.correos_de_cuenta'::regclass",
    );
    expect(tabla).toEqual([{ relrowsecurity: true, relforcerowsecurity: true }]);
    const politicas = await filas(
      base.admin,
      `SELECT policyname, cmd, roles::text[] AS roles, qual, with_check FROM pg_policies
        WHERE schemaname = 'labden' AND tablename = 'correos_de_cuenta' ORDER BY policyname`,
    );
    expect(politicas).toEqual([
      { policyname: 'auth_todo', cmd: 'ALL', roles: ['labden_auth'], qual: 'true', with_check: 'true' },
      { policyname: 'respaldo_lee', cmd: 'SELECT', roles: ['labden_respaldo'], qual: 'true', with_check: null },
    ]);
  });

  it('la llave foránea a cuentas tiene un índice completo (revisor-seguridad, ronda 1)', async () => {
    const indices = await filas<{ indexdef: string }>(
      base.admin,
      `SELECT indexdef FROM pg_indexes
        WHERE schemaname = 'labden' AND tablename = 'correos_de_cuenta' AND indexdef NOT LIKE '%WHERE%'`,
    );
    expect(indices.map((i) => i.indexdef)).toContain(
      'CREATE INDEX correos_de_cuenta_cuenta ON labden.correos_de_cuenta USING btree (cuenta_id)',
    );
  });

  it('labden_app y PUBLIC no tienen nada; labden_auth no escribe creado_en ni el id', async () => {
    const sinNada = await filas<{ grantee: string }>(
      base.admin,
      `SELECT DISTINCT grantee FROM information_schema.column_privileges
        WHERE table_schema = 'labden' AND table_name = 'correos_de_cuenta' AND grantee IN ('labden_app', 'PUBLIC')`,
    );
    expect(sinNada).toEqual([]);
    const auth = levantar(new CorreoControlado(), { retenerTrabajo: true });
    const cliente: pg.PoolClient = await auth.grupo.connect();
    try {
      await expect(
        cliente.query(
          "INSERT INTO labden.correos_de_cuenta (cuenta_id, tipo, creado_en) VALUES ($1, 'recuperacion', now())",
          [ID.ana],
        ),
      ).rejects.toMatchObject({ code: '42501' });
    } finally {
      cliente.release();
    }
  });
});
