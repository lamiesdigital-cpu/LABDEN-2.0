// Levanta el servicio de inicio de sesión contra la base de la prueba, con la cuenta real `labden_auth` (plan de P5,
// sección 8). Pide el token antifalsificación antes de cada POST, como la página, atado a la cookie de sesión que manda.
// Cuenta las sentencias que llegan a la base y los cálculos de Argon2id (prueba 11), y guarda todo lo que el servicio
// escribe en su registro (prueba 27).
import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import { CorreoFalsoLocal, type PuertoCorreo } from '@labden/correo';
import { crearRegistro, NOMBRE_CABECERA_AF, NOMBRE_COOKIE_AF, NOMBRE_COOKIE_SESION } from '@labden/servidor';
import {
  cargarConfiguracionAuth,
  crearAplicacionAuth,
  type DependenciasAuth,
} from '../../../apps/auth/src/aplicacion.ts';
import { hashearContrasena, verificarContrasena } from '../../../apps/auth/src/contrasenas/contrasenas.logica.ts';
import type { ResultadoFiltradas } from '../../../apps/auth/src/contrasenas/filtradas.ts';
import { crearBandejaDeCorreos, type BandejaDeCorreos } from '../../../apps/auth/src/correo/correo.servicio.ts';
import { crearGrupoAuth } from '../../../apps/auth/src/datos/grupo.ts';
import type { Ejecutor } from '../../../apps/auth/src/datos/transaccion.ts';
import { hashDeToken } from '../../../apps/auth/src/sesion/sesion.logica.ts';
import {
  insertarRenovacion,
  retirarSesion,
  tomarSesionPresentada,
} from '../../../apps/auth/src/sesion/sesion.repositorio.ts';
import type { BaseDePrueba } from './base.ts';
import { urlDeCuenta } from './entorno.ts';

export const ORIGEN_AUTH = 'http://localhost:3000';

export interface OpcionesAuth {
  freno?: { intervaloMs: number; retrasoMaximoMs: number };
  cola?: { tamano?: number; esperaMaximaMs?: number; cupoPorOrigen?: number };
  espera?: { porDireccion?: number; global?: number };
  /** Corre antes de cada verificación de Argon2id, con la dirección de quien la pidió (pruebas 59). */
  antesDeVerificar?: (origen: string) => Promise<void>;
  secretoAntifalsificacion?: string;
  secretoFreno?: string;
  /** Clave compartida de la ruta interna (solo local; ADR-0008 §3.1). Por omisión, una al azar. */
  claveInterna?: string;
  /** Guarda el trabajo de fuera de la respuesta sin correrlo hasta `esperarTrabajoPendiente` (prueba 25, D-P5-10). */
  retenerTrabajo?: boolean;
  /** El puerto de correo; por omisión un buzón en memoria (`auth.buzon`). */
  correo?: PuertoCorreo;
  /** Resultado de la revisión de filtradas; por omisión `limpia`, sin red (prueba 4). */
  filtradas?: (texto: string) => Promise<ResultadoFiltradas>;
  /** Antes de cada Argon2id para un hash nuevo, anota cuántas transacciones de `labden_auth` siguen abiertas (F7). */
  vigilarTransacciones?: boolean;
}

export interface PeticionAuth {
  metodo?: string;
  cuerpo?: unknown;
  /** Cuerpo por trozos, sin Content-Length (prueba del tope del cuerpo); manda sobre `cuerpo`. */
  cuerpoPorTrozos?: ReadableStream<Uint8Array>;
  /** Token de la cookie de sesión. */
  token?: string | null;
  /** Dirección real de quien llama (el último salto de X-Forwarded-For). */
  direccion?: string;
  /** X-Forwarded-For completo; manda sobre `direccion`. */
  xff?: string;
  signal?: AbortSignal;
}

export interface AuthDePrueba {
  grupo: pg.Pool;
  /** Para servirlo por HTTP (pruebas 45 y 46). */
  fetch: (peticion: Request) => Response | Promise<Response>;
  /** La bandeja de correos de cuenta de esta instancia (pruebas 66 a 71). */
  bandeja: BandejaDeCorreos;
  lineas: string[];
  /** Sentencias enviadas a la base desde que se levantó (o desde el último `reiniciarCuentas`). */
  consultas: { n: number; textos: string[] };
  argon2: { n: number };
  /** Cálculos de Argon2id para un hash nuevo (fijar, cambiar o aceptar con persona nueva). */
  hashes: { n: number };
  /** Con `vigilarTransacciones`: transacciones abiertas de `labden_auth` en cada cálculo de un hash nuevo. */
  abiertasAlHashear: number[];
  /** El buzón en memoria, si no se pasó otro correo. */
  buzon: CorreoFalsoLocal;
  secretoAntifalsificacion: string;
  secretoFreno: string;
  claveInterna: string;
  pedir(ruta: string, p?: PeticionAuth): Promise<Response>;
  /** POST a una ruta interna como lo manda la API: sin Origin ni antifalsificación, con la clave dada (o ninguna). */
  pedirInterno(ruta: string, cuerpo: unknown, clave?: string | null): Promise<Response>;
  /** Corre trabajo pendiente de fuera de la respuesta (registro del fallo, cierre por reutilización). */
  esperarTrabajoPendiente(): Promise<void>;
  reiniciarCuentas(): void;
  cerrar(): Promise<void>;
}

/** Token de la cookie de sesión de una respuesta (o `null` si la borró o no la puso). */
export function tokenDeLaRespuesta(r: Response): string | null {
  for (const linea of r.headers.getSetCookie()) {
    const m = new RegExp(`^${NOMBRE_COOKIE_SESION}=([^;]*)`).exec(linea);
    if (m) return m[1] ? m[1] : null;
  }
  return null;
}

export function cookieDeSesion(r: Response): string | undefined {
  return r.headers.getSetCookie().find((l) => l.startsWith(`${NOMBRE_COOKIE_SESION}=`));
}

export function levantarAuth(base: BaseDePrueba, o: OpcionesAuth = {}): AuthDePrueba {
  const secretoAntifalsificacion = o.secretoAntifalsificacion ?? randomBytes(32).toString('base64url');
  const secretoFreno = o.secretoFreno ?? randomBytes(32).toString('base64url');
  const claveInterna = o.claveInterna ?? randomBytes(32).toString('base64url');
  const buzon = new CorreoFalsoLocal();
  const hashes = { n: 0 };
  const abiertasAlHashear: number[] = [];
  const entorno: Record<string, string> = {
    LABDEN_ENTORNO: 'local',
    LABDEN_ORIGEN: ORIGEN_AUTH,
    LABDEN_SECRETO_ANTIFALSIFICACION: secretoAntifalsificacion,
    LABDEN_SECRETO_FRENO: secretoFreno,
    LABDEN_BD_AUTH_URL: urlDeCuenta(base.entorno, 'labden_auth', base.nombre),
    LABDEN_SALTOS_CONFIABLES: '1',
    LABDEN_INTERNO_CLAVE: claveInterna,
  };
  if (o.freno) {
    entorno['LABDEN_FRENO_INTERVALO_MS'] = String(o.freno.intervaloMs);
    entorno['LABDEN_FRENO_RETRASO_MAXIMO_MS'] = String(o.freno.retrasoMaximoMs);
  }
  if (o.cola?.tamano !== undefined) entorno['LABDEN_COLA_CALCULOS'] = String(o.cola.tamano);
  const config = cargarConfiguracionAuth(entorno);
  const lineas: string[] = [];
  const guardar = (t: string) => {
    lineas.push(t);
  };
  const salidaRegistro = { info: guardar, warn: guardar, error: guardar };
  const grupo = crearGrupoAuth(
    { url: entorno['LABDEN_BD_AUTH_URL'] ?? '', local: true },
    crearRegistro('AUTH', salidaRegistro),
  );
  const consultas = { n: 0, textos: [] as string[] };
  const parchados = new WeakSet<object>();
  grupo.on('connect', (cliente: pg.PoolClient) => {
    if (parchados.has(cliente)) return;
    parchados.add(cliente);
    const original = cliente.query.bind(cliente) as (...a: unknown[]) => unknown;
    (cliente as unknown as { query: (...a: unknown[]) => unknown }).query = (...a: unknown[]) => {
      consultas.n += 1;
      const [primero] = a;
      const texto = typeof primero === 'string' ? primero : (primero as { text?: unknown } | null)?.text;
      consultas.textos.push(typeof texto === 'string' ? texto : '');
      return original(...a);
    };
  });
  const argon2 = { n: 0 };
  const pendientes: Promise<unknown>[] = [];
  const retenidos: (() => Promise<unknown>)[] = [];
  const correrRetenidos = () => {
    for (const t of retenidos.splice(0)) pendientes.push(t());
  };
  const bandeja = crearBandejaDeCorreos({
    grupo,
    correo: o.correo ?? buzon,
    origenPublico: ORIGEN_AUTH,
    registro: crearRegistro('AUTH', salidaRegistro),
  });
  const dependencias: DependenciasAuth = {
    grupo,
    salidaRegistro,
    bandeja,
    filtradas: o.filtradas ?? (() => Promise.resolve('limpia')),
    contrasenas: {
      async hashear(texto) {
        hashes.n += 1;
        if (o.vigilarTransacciones) {
          const r = await base.admin.query<{ n: number }>(
            `SELECT count(*)::int AS n FROM pg_stat_activity
              WHERE datname = current_database() AND usename = 'labden_auth' AND xact_start IS NOT NULL`,
          );
          abiertasAlHashear.push(r.rows[0]?.n ?? -1);
        }
        return hashearContrasena(texto);
      },
      async verificar(texto, guardado, origen) {
        await o.antesDeVerificar?.(origen);
        argon2.n += 1;
        return verificarContrasena(texto, guardado);
      },
    },
    fueraDeLaRespuesta: (trabajo) => {
      if (o.retenerTrabajo) retenidos.push(trabajo);
      else pendientes.push(trabajo());
    },
    ...(o.cola?.esperaMaximaMs !== undefined || o.cola?.cupoPorOrigen !== undefined
      ? {
          cola: {
            tamano: config.cola.tamano,
            esperaMaximaMs: o.cola.esperaMaximaMs ?? config.cola.esperaMaximaMs,
            cupoPorOrigen: o.cola.cupoPorOrigen ?? config.cola.cupoPorOrigen,
          },
        }
      : {}),
    ...(o.espera ? { espera: o.espera } : {}),
  };
  const app = crearAplicacionAuth(config, dependencias);

  async function pedir(ruta: string, p: PeticionAuth = {}): Promise<Response> {
    const metodo = p.metodo ?? (p.cuerpo === undefined && !p.cuerpoPorTrozos ? 'GET' : 'POST');
    const cookies: string[] = [];
    if (p.token) cookies.push(`${NOMBRE_COOKIE_SESION}=${p.token}`);
    const cabeceras: Record<string, string> = { 'x-forwarded-for': p.xff ?? p.direccion ?? '203.0.113.10' };
    if (metodo !== 'GET') {
      const r = await app.request('/auth/antifalsificacion', {
        headers: { cookie: cookies.join('; '), 'x-forwarded-for': cabeceras['x-forwarded-for'] ?? '' },
      });
      const { token } = (await r.json()) as { token: string };
      cookies.push(`${NOMBRE_COOKIE_AF}=${token}`);
      cabeceras[NOMBRE_CABECERA_AF] = token;
      cabeceras['origin'] = ORIGEN_AUTH;
      cabeceras['content-type'] = 'application/json';
    }
    if (cookies.length > 0) cabeceras['cookie'] = cookies.join('; ');
    return app.request(ruta, {
      method: metodo,
      headers: cabeceras,
      ...(p.cuerpoPorTrozos
        ? { body: p.cuerpoPorTrozos, duplex: 'half' }
        : p.cuerpo === undefined
          ? {}
          : { body: JSON.stringify(p.cuerpo) }),
      ...(p.signal ? { signal: p.signal } : {}),
    });
  }

  return {
    grupo,
    fetch: (peticion) => app.fetch(peticion),
    bandeja,
    lineas,
    consultas,
    argon2,
    hashes,
    abiertasAlHashear,
    buzon,
    secretoAntifalsificacion,
    secretoFreno,
    claveInterna,
    pedir,
    pedirInterno: async (ruta, cuerpo, clave = claveInterna) =>
      app.request(ruta, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(clave ? { authorization: `Bearer ${clave}` } : {}) },
        body: JSON.stringify(cuerpo),
      }),
    async esperarTrabajoPendiente() {
      correrRetenidos();
      while (pendientes.length > 0) await Promise.allSettled(pendientes.splice(0));
    },
    reiniciarCuentas() {
      consultas.n = 0;
      consultas.textos.length = 0;
      argon2.n = 0;
      hashes.n = 0;
    },
    async cerrar() {
      correrRetenidos();
      while (pendientes.length > 0) await Promise.allSettled(pendientes.splice(0));
      await grupo.end();
    },
  };
}

/** Fija una contraseña real (Argon2id de verdad) a la persona, con el administrador del arnés. */
export async function fijarContrasena(base: BaseDePrueba, persona: string, texto: string): Promise<void> {
  const hash = await hashearContrasena(texto);
  await base.admin.query(
    `INSERT INTO labden.credenciales (persona_id, hash, origen) VALUES ($1, $2, 'nueva')
     ON CONFLICT (persona_id) DO UPDATE SET hash = EXCLUDED.hash, origen = 'nueva'`,
    [persona, hash],
  );
}

/**
 * Una renovación de `token` a medias (B1, auditor-fable, 2026-12-15): en otra conexión toma la fila con `FOR UPDATE`,
 * inserta la renovada (el disparador de la base bloquea la cuenta) y retira la anterior, sin confirmar. Devuelve el
 * token nuevo para comprobar después si sobrevivió.
 */
export async function renovacionEnVuelo(
  base: BaseDePrueba,
  token: string,
): Promise<{ nuevo: string; confirmar: () => Promise<void> }> {
  const c = await base.clienteAdmin();
  const e: Ejecutor = {
    async consultar<F extends Record<string, unknown>>(texto: string, valores?: readonly unknown[]) {
      return (await c.query(texto, valores ? [...valores] : [])).rows as F[];
    },
  };
  const nuevo = randomBytes(32).toString('base64url');
  await c.query('BEGIN');
  if (!(await tomarSesionPresentada(e, hashDeToken(token)))) throw new Error('la sesión a renovar no existe');
  await insertarRenovacion(e, hashDeToken(nuevo), hashDeToken(token), { tipo: 'mismo' });
  await retirarSesion(e, hashDeToken(token));
  return {
    nuevo,
    async confirmar() {
      await c.query('COMMIT');
    },
  };
}
