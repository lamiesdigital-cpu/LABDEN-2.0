// GEN-042 de punta a punta (plan de P5, sección 6; pruebas 45 a 48; D-P4-1, D-P4-2 y D-P5-1, opción A): la API real y el
// servicio de inicio de sesión real, cada uno servido por HTTP en un puerto al azar, contra la misma base con sus cuentas
// reales (`labden_app` y `labden_auth`). La API avisa con el cliente HTTP real y la clave compartida de local.
// - 45: el identificador viejo de una sesión renovada, fuera de la gracia, responde 401 como cualquier otro y cierra
//   todas las sesiones de la persona por la ruta interna.
// - 46: la bandeja se escribe primero; con `apps/auth` caído o con la API muerta antes del primer reintento, el vaciado
//   de la bandeja entrega el aviso. La ráfaga deja una fila; pasado el tope, el descarte queda en el registro de la base.
// - 47: un servicio que no responde libera el lugar del despachador al vencer el tiempo; se registra sin el token.
// - 48: la respuesta al token retirado no espera a la bandeja ni al servicio: llega con la bandeja bloqueada, llena o
//   vacía y con `apps/auth` arriba o mudo.
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { serve, type ServerType } from '@hono/node-server';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearClienteDeAviso } from '../../../apps/api/src/sesion/cliente-de-aviso.ts';
import { NOMBRE_COOKIE_SESION } from '../../../apps/api/src/sesion/cookie.ts';
import { vaciarBandejaDeAvisos } from '../../../apps/auth/src/interno/reutilizacion.servicio.ts';
import { levantarApi, nuevoToken, type ApiDePrueba, type OpcionesApi } from '../apoyo/api.ts';
import { levantarAuth, type AuthDePrueba } from '../apoyo/auth.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { contar, valor } from '../apoyo/comprobar.ts';
import { urlDeAdmin, urlDeCuenta } from '../apoyo/entorno.ts';
import { abrirSesion, HASH_TOKEN, ID, renovarSesion, sembrarMundo } from '../apoyo/escenario.ts';
import { registroDelServidor } from '../apoyo/servidor.ts';

let base: BaseDePrueba;
let auth: AuthDePrueba;
let servidorAuth: ServerType;
let urlAuth: string;
const abiertas: { cerrar(): Promise<void> }[] = [];
const hijos: ChildProcess[] = [];

const hash = (t: string) => createHash('sha256').update(t, 'utf8').digest();
const sesionesDe = (persona: string) =>
  contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [persona]);
const enBandeja = (t: string, procesado?: boolean) =>
  contar(
    base.admin,
    `SELECT 1 FROM labden.avisos_reutilizacion WHERE token_hash = $1
       AND ($2::boolean IS NULL OR (procesado_en IS NOT NULL) = $2)`,
    [hash(t), procesado ?? null],
  );
const cierresDe = (persona: string) =>
  contar(
    base.admin,
    "SELECT 1 FROM labden.bitacora_cuentas WHERE persona_id = $1 AND evento = 'cierre_por_reutilizacion'",
    [persona],
  );

/** Una sesión de la persona, retirada hace un minuto (fuera de la gracia de 30 s). */
async function retirada(persona: string, laboratorio: string | null = null): Promise<string> {
  const t = nuevoToken();
  await abrirSesion(base, t, { persona, laboratorio });
  await retirarHace(t, '1 minute');
  return t;
}
const retirarHace = (t: string, intervalo: string) =>
  base.transaccion('labden_auth', (c) =>
    c.query(
      `UPDATE labden.sesiones SET retirada_en = clock_timestamp() - $1::interval WHERE token_hash = ${HASH_TOKEN('$2')}`,
      [intervalo, t],
    ),
  );

const servir = (fetch: ApiDePrueba['fetch']) =>
  new Promise<{ url: string; servidor: ServerType }>((ok) => {
    const servidor = serve({ fetch, port: 0, hostname: '127.0.0.1' }, (info) => {
      ok({ url: `http://127.0.0.1:${String(info.port)}`, servidor });
    });
  });
const cerrarServidor = (s: ServerType) =>
  new Promise<void>((ok) => {
    s.close(() => {
      ok();
    });
    (s as unknown as { closeAllConnections?: () => void }).closeAllConnections?.();
  });

/** Un servidor que acepta la conexión y nunca responde (un `apps/auth` colgado). */
async function servidorMudo() {
  const sockets = new Set<net.Socket>();
  // Cuenta peticiones al aviso, no conexiones TCP: al abortar, el cliente HTTP de Node puede abrir y cerrar una
  // conexión sin mandar nada, y eso no es un intento.
  const peticiones = { n: 0 };
  const s = net.createServer((sk) => {
    sockets.add(sk);
    sk.once('data', (d: Buffer) => {
      if (d.toString('latin1').startsWith('POST /interno/reutilizacion ')) peticiones.n += 1;
    });
    sk.on('error', () => undefined);
  });
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
  const { port } = s.address() as net.AddressInfo;
  const mudo = {
    url: `http://127.0.0.1:${String(port)}`,
    peticiones,
    cerrar: () =>
      new Promise<void>((ok) => {
        for (const sk of sockets) sk.destroy();
        s.close(() => {
          ok();
        });
      }),
  };
  abiertas.push(mudo);
  return mudo;
}

/** Una dirección donde no escucha nadie (un `apps/auth` caído). */
async function direccionCaida(): Promise<string> {
  const s = net.createServer();
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
  const { port } = s.address() as net.AddressInfo;
  await new Promise<void>((ok) =>
    s.close(() => {
      ok();
    }),
  );
  return `http://127.0.0.1:${String(port)}`;
}

/** La API en este proceso con el cliente HTTP real hacia `destino`. */
function apiHacia(destino: string, o: Omit<OpcionesApi, 'aviso'> = {}): ApiDePrueba {
  const api = levantarApi(base, {
    ...o,
    aviso: crearClienteDeAviso({ url: destino, credencial: () => Promise.resolve(auth.claveInterna) }),
  });
  abiertas.push(api);
  return api;
}

const pedirPorHttp = (url: string, token: string) =>
  fetch(`${url}/prueba/laboratorios`, { headers: { cookie: `${NOMBRE_COOKIE_SESION}=${token}` } });

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  auth = levantarAuth(base);
  ({ url: urlAuth, servidor: servidorAuth } = await servir(auth.fetch));
});
beforeEach(async () => {
  await base.admin.query('DELETE FROM labden.sesiones');
  await base.admin.query('DELETE FROM labden.avisos_reutilizacion');
});
afterEach(async () => {
  for (const h of hijos.splice(0)) h.kill('SIGKILL');
  for (const a of abiertas.splice(0).reverse()) await a.cerrar();
});
afterAll(async () => {
  await cerrarServidor(servidorAuth);
  await auth.cerrar();
  await base.destruir();
});

describe('prueba 45: GEN-042 de punta a punta, API y auth por HTTP (A2)', () => {
  it('GEN-042 el identificador viejo de una sesión renovada cierra todas las de la persona; las de otra siguen', async () => {
    const api = apiHacia(urlAuth);
    const { url: urlApi, servidor } = await servir(api.fetch);
    abiertas.push({ cerrar: () => cerrarServidor(servidor) });
    const viejo = nuevoToken();
    const nuevo = nuevoToken();
    await abrirSesion(base, viejo, { persona: ID.ana, laboratorio: ID.labA });
    await renovarSesion(base, nuevo, viejo, { estado: 'sin_factor', laboratorio: ID.labA });
    await retirarHace(viejo, '1 minute');
    await abrirSesion(base, nuevoToken(), { persona: ID.ana, laboratorio: null });
    await abrirSesion(base, nuevoToken(), { persona: ID.beto, laboratorio: ID.labB });
    expect(await sesionesDe(ID.ana)).toBe(3);
    const bitacoraAntes = await contar(base.admin, 'SELECT 1 FROM labden.bitacora');

    const r = await pedirPorHttp(urlApi, viejo);
    const inventado = await pedirPorHttp(urlApi, nuevoToken());
    expect(r.status).toBe(401);
    expect(await r.text()).toBe(await inventado.text());

    await vi.waitFor(async () => {
      expect(await sesionesDe(ID.ana)).toBe(0);
    });
    expect(await sesionesDe(ID.beto)).toBe(1);
    expect(await cierresDe(ID.ana)).toBe(1);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.bitacora')).toBe(bitacoraAntes);
    // La bandeja también lo tiene (se escribió primero); el vaciado no vuelve a registrar el cierre.
    expect(await enBandeja(viejo)).toBe(1);
    await vaciarBandejaDeAvisos(auth.grupo);
    expect(await enBandeja(viejo, true)).toBe(1);
    expect(await cierresDe(ID.ana)).toBe(1);
    expect(api.lineas.join('\n')).not.toContain(viejo);
  });
});

describe('prueba 46: la bandeja se escribe primero y el aviso no se pierde (D-P4-2; F6, P2)', () => {
  it('D-P4-2 con apps/auth caído, el aviso queda en la bandeja y el vaciado cierra las sesiones', async () => {
    const api = apiHacia(await direccionCaida(), { despachador: { reintentos: 2, esperaInicialMs: 10 } });
    const t = await retirada(ID.ana, ID.labA);
    expect((await api.pedir('/prueba/laboratorios', { token: t })).status).toBe(401);
    await vi.waitFor(() => {
      expect(api.despachador.enVuelo).toBe(0);
    });
    expect(await enBandeja(t, false)).toBe(1);
    expect(await sesionesDe(ID.ana)).toBe(1);
    const lineas = api.lineas.join('\n');
    expect(lineas).toContain('aviso de reutilización fallido');
    expect(lineas).not.toContain(t);

    // apps/auth vuelve: su vaciado entrega el aviso desde el hash.
    await vaciarBandejaDeAvisos(auth.grupo);
    expect(await sesionesDe(ID.ana)).toBe(0);
    expect(await enBandeja(t, true)).toBe(1);
  });

  it('F6 se mata la API después de escribir la bandeja y antes del primer reintento, y el aviso llega', async () => {
    const mudo = await servidorMudo();
    const hija = spawn(process.execPath, [fileURLToPath(new URL('../apoyo/api-hija.ts', import.meta.url))], {
      env: {
        ...process.env,
        LABDEN_PRUEBA_BD_URL: urlDeCuenta(base.entorno, 'labden_app', base.nombre),
        LABDEN_PRUEBA_AUTH_URL: mudo.url,
        LABDEN_PRUEBA_CLAVE: auth.claveInterna,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    hijos.push(hija);
    const puerto = await new Promise<number>((ok, mal) => {
      let salida = '';
      hija.stdout.on('data', (d: Buffer) => {
        salida += d.toString('utf8');
        const linea = /\{"puerto":(\d+)\}/.exec(salida);
        if (linea?.[1]) ok(Number(linea[1]));
      });
      hija.once('exit', (codigo) => {
        mal(new Error(`la API hija terminó antes de escuchar (código ${String(codigo)})`));
      });
    });
    const t = await retirada(ID.ana, ID.labA);
    expect((await pedirPorHttp(`http://127.0.0.1:${String(puerto)}`, t)).status).toBe(401);
    // La bandeja ya lo tiene y el primer intento está colgado en el servicio mudo (su tiempo máximo es de 5 s).
    await vi.waitFor(async () => {
      expect(await enBandeja(t, false)).toBe(1);
      expect(mudo.peticiones.n).toBe(1);
    });
    const muerta = new Promise((ok) => hija.once('exit', ok));
    hija.kill('SIGKILL');
    await muerta;
    expect(await sesionesDe(ID.ana)).toBe(1);

    await vaciarBandejaDeAvisos(auth.grupo);
    expect(await sesionesDe(ID.ana)).toBe(0);
    expect(await cierresDe(ID.ana)).toBeGreaterThanOrEqual(1);
  });

  it('GEN-042 una ráfaga del mismo token deja una sola fila; el token de otra persona no queda tapado', async () => {
    const api = apiHacia(await direccionCaida(), { despachador: { reintentos: 1 } });
    const deAna = await retirada(ID.ana, ID.labA);
    const deBeto = await retirada(ID.beto, ID.labB);
    const rafaga = await Promise.all(
      Array.from({ length: 5 }, () => api.pedir('/prueba/laboratorios', { token: deAna })),
    );
    expect(rafaga.map((r) => r.status)).toEqual([401, 401, 401, 401, 401]);
    expect((await api.pedir('/prueba/laboratorios', { token: deBeto })).status).toBe(401);
    await vi.waitFor(async () => {
      expect(api.despachador.enVuelo).toBe(0);
      expect(await enBandeja(deBeto)).toBe(1);
    });
    expect(await enBandeja(deAna)).toBe(1);
    // Pasado el despachador, otra reutilización del mismo token tampoco duplica la fila.
    expect((await api.pedir('/prueba/laboratorios', { token: deAna })).status).toBe(401);
    await vi.waitFor(() => {
      expect(api.despachador.enVuelo).toBe(0);
    });
    expect(await contar(base.admin, 'SELECT 1 FROM labden.avisos_reutilizacion')).toBe(2);
  });

  it('D-P4-2 pasado el tope de filas sin procesar, el descarte queda en el registro de la base y la respuesta no cambia', async () => {
    const api = apiHacia(await direccionCaida(), { despachador: { reintentos: 1 } });
    await base.admin.query(
      `INSERT INTO labden.avisos_reutilizacion (token_hash)
       SELECT sha256(convert_to('relleno-' || g::text, 'UTF8')) FROM generate_series(1, 10000) g`,
    );
    try {
      const t = await retirada(ID.ana, ID.labA);
      const r = await api.pedir('/prueba/laboratorios', { token: t });
      expect(r.status).toBe(401);
      await vi.waitFor(() => {
        expect(api.despachador.enVuelo).toBe(0);
      });
      expect(await enBandeja(t)).toBe(0);
      await vi.waitFor(() => {
        expect(registroDelServidor(base.entorno)).toContain('labden: bandeja de avisos llena; aviso descartado');
      });
      expect(registroDelServidor(base.entorno)).not.toContain(t);
    } finally {
      await base.admin.query('DELETE FROM labden.avisos_reutilizacion');
    }
  });
});

describe('prueba 47: tiempo máximo por aviso (auditor-fable, recomendación 3)', () => {
  it('un servicio que no responde libera el lugar al vencer, el aviso queda en la bandeja y se registra sin el token', async () => {
    const mudo = await servidorMudo();
    const api = apiHacia(mudo.url, { despachador: { tiempoMaximoMs: 300, reintentos: 1 } });
    const t = await retirada(ID.ana, ID.labA);
    const inicio = performance.now();
    expect((await api.pedir('/prueba/laboratorios', { token: t })).status).toBe(401);
    expect(performance.now() - inicio).toBeLessThan(250);
    expect(api.despachador.enVuelo).toBe(1);
    await vi.waitFor(
      () => {
        expect(api.despachador.enVuelo).toBe(0);
      },
      { timeout: 2000 },
    );
    expect(mudo.peticiones.n).toBe(1);
    expect(await enBandeja(t, false)).toBe(1);
    const lineas = api.lineas.join('\n');
    expect(lineas).toContain('aviso de reutilización fallido: pasó el tiempo máximo');
    expect(lineas).not.toContain(t);
    expect(lineas).not.toContain(hash(t).toString('hex'));
  });
});

describe('prueba 48: la respuesta al token retirado no espera a la bandeja ni al servicio (D-P4-1)', () => {
  it('D-P4-1 con la bandeja bloqueada, la respuesta llega antes que la escritura', async () => {
    const api = apiHacia(urlAuth);
    const t = await retirada(ID.ana, ID.labA);
    const bloqueo = new pg.Client({ connectionString: urlDeAdmin(base.entorno, base.nombre) });
    await bloqueo.connect();
    try {
      await bloqueo.query('BEGIN');
      await bloqueo.query('LOCK TABLE labden.avisos_reutilizacion IN ACCESS EXCLUSIVE MODE');
      const inicio = performance.now();
      expect((await api.pedir('/prueba/laboratorios', { token: t })).status).toBe(401);
      expect(performance.now() - inicio).toBeLessThan(250);
      // La escritura sigue esperando el candado: todavía no hay fila y el despachador no terminó.
      await new Promise((ok) => setTimeout(ok, 200));
      expect(api.despachador.enVuelo).toBe(1);
      expect(await valor<number>(base.admin, 'SELECT count(*)::int FROM labden.sesiones')).toBe(1);
      await bloqueo.query('COMMIT');
    } finally {
      await bloqueo.end();
    }
    await vi.waitFor(async () => {
      expect(api.despachador.enVuelo).toBe(0);
      expect(await sesionesDe(ID.ana)).toBe(0);
    });
  });

  it('D-P4-1 la mediana tarda lo mismo con la bandeja llena o vacía y con apps/auth arriba o mudo', async () => {
    const mudo = await servidorMudo();
    const medir = async (api: ApiDePrueba) => {
      const tiempos: number[] = [];
      for (let i = 0; i < 15; i++) {
        const t = await retirada(ID.beto, ID.labB);
        const inicio = performance.now();
        expect((await api.pedir('/prueba/laboratorios', { token: t })).status).toBe(401);
        tiempos.push(performance.now() - inicio);
      }
      tiempos.sort((a, b) => a - b);
      return tiempos[Math.floor(tiempos.length / 2)] ?? Number.NaN;
    };
    const inventado = async (api: ApiDePrueba) => {
      const tiempos: number[] = [];
      for (let i = 0; i < 15; i++) {
        const inicio = performance.now();
        expect((await api.pedir('/prueba/laboratorios', { token: nuevoToken() })).status).toBe(401);
        tiempos.push(performance.now() - inicio);
      }
      tiempos.sort((a, b) => a - b);
      return tiempos[Math.floor(tiempos.length / 2)] ?? Number.NaN;
    };
    const arriba = apiHacia(urlAuth);
    const colgado = apiHacia(mudo.url, { despachador: { tiempoMaximoMs: 60_000, reintentos: 1 } });
    const referencia = await inventado(arriba);
    const vaciaArriba = await medir(arriba);
    const vaciaMudo = await medir(colgado);
    await base.admin.query(
      `INSERT INTO labden.avisos_reutilizacion (token_hash)
       SELECT sha256(convert_to('relleno-' || g::text, 'UTF8')) FROM generate_series(1, 10000) g`,
    );
    try {
      const llenaArriba = await medir(arriba);
      const llenaMudo = await medir(colgado);
      for (const m of [vaciaArriba, vaciaMudo, llenaArriba, llenaMudo]) {
        expect(Math.abs(m - referencia)).toBeLessThan(20);
      }
    } finally {
      await base.admin.query('DELETE FROM labden.avisos_reutilizacion');
    }
  });
});

describe('prueba 53: cierre de P5c de punta a punta (plan de P5, sección 3; A2)', () => {
  it('con apps/auth caído el aviso queda; al levantarlo cierra todo lo de la persona, y la ruta interna no se alcanza por /auth/', async () => {
    const api = apiHacia(await direccionCaida(), { despachador: { reintentos: 1 } });
    const { url: urlApi, servidor } = await servir(api.fetch);
    abiertas.push({ cerrar: () => cerrarServidor(servidor) });
    const t = await retirada(ID.ana, ID.labA);
    await abrirSesion(base, nuevoToken(), { persona: ID.ana, laboratorio: null });
    await abrirSesion(base, nuevoToken(), { persona: ID.beto, laboratorio: ID.labB });
    const r = await pedirPorHttp(urlApi, t);
    expect(r.status).toBe(401);
    await vi.waitFor(() => {
      expect(api.despachador.enVuelo).toBe(0);
    });
    expect(await sesionesDe(ID.ana)).toBe(2);
    expect(await enBandeja(t, false)).toBe(1);

    // apps/auth vuelve a levantarse: otra instancia, con su propio grupo, vacía la bandeja.
    const otra = levantarAuth(base);
    abiertas.push(otra);
    await vaciarBandejaDeAvisos(otra.grupo);
    expect(await sesionesDe(ID.ana)).toBe(0);
    expect(await sesionesDe(ID.beto)).toBe(1);
    expect(await cierresDe(ID.ana)).toBeGreaterThanOrEqual(1);
    // Como llegaría del navegador por el reenvío de /auth/*: no existe.
    expect((await otra.pedir('/auth/interno/reutilizacion', { cuerpo: { token: t } })).status).toBe(404);
  });
});
