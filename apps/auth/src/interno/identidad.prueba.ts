// Prueba 61 (plan de P5; D-P5-4 de David, 2026-12-13; ADR-0008 §5, §6 y §10; A2): verificación del token de identidad
// de Google con `jose`, con llaves y tokens generados aquí con `node:crypto` (esta prueba no importa `jose`). Lista
// cerrada de algoritmos (solo RS256), emisor, audiencia, vencimiento, `exp` obligatorio, `iat` y `nbf` en el futuro,
// `email_verified` y correo exacto en la lista cerrada, cabeceras prohibidas, `kid`, rotación de llaves, caché y
// servidor de llaves caído (falla cerrado). También la clave compartida de local (prueba 43, parte sin base) y que
// nadie fuera del módulo envoltorio importe `jose`.
import { createHmac, generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CACHE_DE_LLAVES_MS,
  crearVerificadorDeIdentidad,
  ENFRIAMIENTO_DE_LLAVES_MS,
  LLAVES_DE_GOOGLE,
  TOLERANCIA_DE_RELOJ_S,
  type OpcionesIdentidad,
} from './identidad.ts';

const AUDIENCIA = 'https://auth.labden.test';
const CUENTA = 'api-labden@proyecto.iam.gserviceaccount.com';
const b64 = (x: unknown) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');

interface Llave {
  kid: string;
  privada: KeyObject;
  jwk: Record<string, unknown>;
}
function llaveNueva(kid: string, o: { sinAlg?: boolean } = {}): Llave {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk: Record<string, unknown> = { ...publicKey.export({ format: 'jwk' }), kid, use: 'sig' };
  if (!o.sinAlg) jwk['alg'] = 'RS256';
  return { kid, privada: privateKey, jwk };
}

const ahora = () => Math.floor(Date.now() / 1000);
function reclamos(cambios: Record<string, unknown> = {}): Record<string, unknown> {
  const base: Record<string, unknown> = {
    iss: 'https://accounts.google.com',
    aud: AUDIENCIA,
    email: CUENTA,
    email_verified: true,
    iat: ahora() - 10,
    exp: ahora() + 3000,
    sub: '1234567890',
  };
  for (const [k, v] of Object.entries(cambios)) {
    if (v === undefined) Reflect.deleteProperty(base, k);
    else base[k] = v;
  }
  return base;
}
function firmar(llave: Llave, cuerpo: Record<string, unknown>, cabecera: Record<string, unknown> = {}): string {
  const encabezado = b64({ alg: 'RS256', typ: 'JWT', kid: llave.kid, ...cabecera });
  const datos = `${encabezado}.${b64(cuerpo)}`;
  return `${datos}.${sign('sha256', Buffer.from(datos), llave.privada).toString('base64url')}`;
}

/** Servidor de llaves falso: cuenta las descargas y sirve lo que diga `servir`. */
function servidorDeLlaves(inicial: Llave[]) {
  const estado = {
    descargas: 0,
    llaves: inicial,
    modo: 'bien' as 'bien' | 'caido' | 'vacio' | 'malformado',
    urls: [] as string[],
  };
  const fetchDeLlaves: OpcionesIdentidad['fetchDeLlaves'] = (url) => {
    estado.descargas += 1;
    estado.urls.push(url);
    if (estado.modo === 'caido') return Promise.reject(new Error('sin red'));
    if (estado.modo === 'malformado') return Promise.resolve(new Response('no es json', { status: 200 }));
    const keys = estado.modo === 'vacio' ? [] : estado.llaves.map((l) => l.jwk);
    return Promise.resolve(Response.json({ keys }));
  };
  return { estado, fetchDeLlaves };
}

function verificador(llaves: Llave[], o: Partial<OpcionesIdentidad> = {}) {
  const servidor = servidorDeLlaves(llaves);
  const verificar = crearVerificadorDeIdentidad({
    local: false,
    audiencia: AUDIENCIA,
    cuentas: [CUENTA],
    fetchDeLlaves: servidor.fetchDeLlaves,
    ...o,
  });
  return { verificar: (token: string) => verificar(`Bearer ${token}`), servidor };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('prueba 61: token de identidad de Google con jose (D-P5-4; ADR-0008 §5, §6 y §10)', () => {
  const llave = llaveNueva('llave-1');

  it('acepta el token bien formado de una cuenta de la lista; la dirección de las llaves es fija y HTTPS', async () => {
    const { verificar, servidor } = verificador([llave]);
    expect(await verificar(firmar(llave, reclamos()))).toBe(true);
    expect(LLAVES_DE_GOOGLE).toBe('https://www.googleapis.com/oauth2/v3/certs');
    expect(servidor.estado.urls).toEqual([LLAVES_DE_GOOGLE]);
  });

  it('lista cerrada de algoritmos: rechaza alg none, HS256 firmado con la llave pública y RS512', async () => {
    const { verificar } = verificador([llave]);
    const cuerpo = b64(reclamos());
    expect(await verificar(`${b64({ alg: 'none', typ: 'JWT', kid: llave.kid })}.${cuerpo}.`)).toBe(false);
    const cabeceraHs = b64({ alg: 'HS256', typ: 'JWT', kid: llave.kid });
    const publica = JSON.stringify(llave.jwk);
    const hs = createHmac('sha256', publica).update(`${cabeceraHs}.${cuerpo}`).digest('base64url');
    expect(await verificar(`${cabeceraHs}.${cuerpo}.${hs}`)).toBe(false);
    const cabecera512 = b64({ alg: 'RS512', typ: 'JWT', kid: llave.kid });
    const f512 = sign('sha512', Buffer.from(`${cabecera512}.${cuerpo}`), llave.privada).toString('base64url');
    expect(await verificar(`${cabecera512}.${cuerpo}.${f512}`)).toBe(false);
    // Una llave publicada sin `alg` no abre la puerta a otro algoritmo: la lista cerrada es del verificador.
    const sinAlg = llaveNueva('sin-alg', { sinAlg: true });
    const otro = verificador([sinAlg]);
    expect(await otro.verificar(firmar(sinAlg, reclamos()))).toBe(true);
    const cab = b64({ alg: 'RS512', typ: 'JWT', kid: sinAlg.kid });
    const firma = sign('sha512', Buffer.from(`${cab}.${cuerpo}`), sinAlg.privada).toString('base64url');
    expect(await otro.verificar(`${cab}.${cuerpo}.${firma}`)).toBe(false);
  });

  it('rechaza firma alterada, emisor distinto, audiencia errónea (también en arreglo) y vencido', async () => {
    const { verificar } = verificador([llave]);
    const bueno = firmar(llave, reclamos());
    expect(await verificar(`${bueno.slice(0, -4)}AAAA`)).toBe(false);
    expect(await verificar(firmar(llave, reclamos({ iss: 'https://otro.example' })))).toBe(false);
    expect(await verificar(firmar(llave, reclamos({ aud: 'https://otra.labden.test' })))).toBe(false);
    expect(await verificar(firmar(llave, reclamos({ aud: ['https://otra.labden.test'] })))).toBe(false);
    // La audiencia buena junto a otra tampoco: el token debe ser solo para este servicio.
    expect(await verificar(firmar(llave, reclamos({ aud: [AUDIENCIA, 'https://otra.labden.test'] })))).toBe(false);
    expect(await verificar(firmar(llave, reclamos({ aud: [AUDIENCIA] })))).toBe(true);
    expect(await verificar(firmar(llave, reclamos({ exp: ahora() - TOLERANCIA_DE_RELOJ_S - 5 })))).toBe(false);
  });

  it('exige exp; rechaza iat o nbf en el futuro más allá de la tolerancia fija', async () => {
    const { verificar } = verificador([llave]);
    expect(await verificar(firmar(llave, reclamos({ exp: undefined })))).toBe(false);
    expect(await verificar(firmar(llave, reclamos({ iat: ahora() + TOLERANCIA_DE_RELOJ_S + 60 })))).toBe(false);
    expect(await verificar(firmar(llave, reclamos({ nbf: ahora() + TOLERANCIA_DE_RELOJ_S + 60 })))).toBe(false);
    expect(TOLERANCIA_DE_RELOJ_S).toBeLessThanOrEqual(60);
  });

  it('A2 rechaza email_verified ausente o falso y un correo que no coincide exacto con la lista', async () => {
    const { verificar } = verificador([llave]);
    expect(await verificar(firmar(llave, reclamos({ email_verified: undefined })))).toBe(false);
    expect(await verificar(firmar(llave, reclamos({ email_verified: false })))).toBe(false);
    expect(await verificar(firmar(llave, reclamos({ email_verified: 'true' })))).toBe(false);
    for (const correo of [CUENTA.toUpperCase(), `x${CUENTA}`, `${CUENTA}x`, 'otra@proyecto.iam.gserviceaccount.com']) {
      expect(await verificar(firmar(llave, reclamos({ email: correo }))), correo).toBe(false);
    }
  });

  it('rechaza las cabeceras jwk, jku, x5u y crit, y el kid ausente o desconocido', async () => {
    const { verificar } = verificador([llave]);
    for (const extra of [
      { jwk: llave.jwk },
      { jku: 'https://malo.example/llaves' },
      { x5u: 'https://malo.example/cert' },
      { crit: ['exp'] },
    ]) {
      expect(await verificar(firmar(llave, reclamos(), extra)), Object.keys(extra)[0]).toBe(false);
    }
    expect(await verificar(firmar(llave, reclamos(), { kid: undefined }))).toBe(false);
    expect(await verificar(firmar(llaveNueva('otra'), reclamos()))).toBe(false);
  });

  it('sin la cabecera Bearer, con otra forma o con basura: falso', async () => {
    const servidor = servidorDeLlaves([llave]);
    const v = crearVerificadorDeIdentidad({
      local: false,
      audiencia: AUDIENCIA,
      cuentas: [CUENTA],
      fetchDeLlaves: servidor.fetchDeLlaves,
    });
    expect(await v(undefined)).toBe(false);
    expect(await v(firmar(llave, reclamos()))).toBe(false);
    expect(await v('Bearer ')).toBe(false);
    expect(await v('Bearer a.b.c')).toBe(false);
  });

  it('rotación: la llave nueva se acepta tras refrescar; la retirada se rechaza al vencer la caché', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const nueva = llaveNueva('llave-2');
    const { verificar, servidor } = verificador([llave]);
    expect(await verificar(firmar(llave, reclamos()))).toBe(true);
    servidor.estado.llaves = [llave, nueva];
    vi.setSystemTime(Date.now() + ENFRIAMIENTO_DE_LLAVES_MS + 1000);
    expect(await verificar(firmar(nueva, reclamos()))).toBe(true);
    servidor.estado.llaves = [nueva];
    expect(await verificar(firmar(llave, reclamos()))).toBe(true);
    vi.setSystemTime(Date.now() + CACHE_DE_LLAVES_MS + 1000);
    expect(await verificar(firmar(llave, reclamos()))).toBe(false);
    expect(await verificar(firmar(nueva, reclamos()))).toBe(true);
    expect(CACHE_DE_LLAVES_MS).toBeLessThanOrEqual(60 * 60 * 1000);
  });

  it('un kid desconocido no provoca más de una descarga por intervalo de enfriamiento', async () => {
    const { verificar, servidor } = verificador([llave]);
    expect(await verificar(firmar(llave, reclamos()))).toBe(true);
    const extranas = Array.from({ length: 10 }, (_, i) => llaveNueva(`extrana-${String(i)}`));
    for (const x of extranas) expect(await verificar(firmar(x, reclamos()))).toBe(false);
    expect(servidor.estado.descargas).toBeLessThanOrEqual(2);
  });

  it('servidor de llaves caído, vacío o malformado: falso (falla cerrado)', async () => {
    for (const modo of ['caido', 'vacio', 'malformado'] as const) {
      const { verificar, servidor } = verificador([llave]);
      servidor.estado.modo = modo;
      expect(await verificar(firmar(llave, reclamos())), modo).toBe(false);
    }
  });

  it('sin audiencia o sin cuentas en la lista, nada pasa', async () => {
    const servidor = servidorDeLlaves([llave]);
    for (const o of [
      { audiencia: '', cuentas: [CUENTA] },
      { audiencia: AUDIENCIA, cuentas: [] },
    ]) {
      const v = crearVerificadorDeIdentidad({ local: false, fetchDeLlaves: servidor.fetchDeLlaves, ...o });
      expect(await v(`Bearer ${firmar(llave, reclamos())}`)).toBe(false);
    }
  });
});

describe('prueba 43 (sin base): la clave compartida solo vale en local (ADR-0008 §3.1)', () => {
  const CLAVE = 'clave-compartida-de-local-con-al-menos-32-caracteres';

  it('en local, la clave compartida pasa y otra no', async () => {
    const v = crearVerificadorDeIdentidad({ local: true, claveLocal: CLAVE, audiencia: '', cuentas: [] });
    expect(await v(`Bearer ${CLAVE}`)).toBe(true);
    expect(await v(`Bearer ${CLAVE}x`)).toBe(false);
    expect(await v(undefined)).toBe(false);
  });

  it('fuera de local, la clave compartida no pasa aunque se le dé', async () => {
    const v = crearVerificadorDeIdentidad({ local: false, claveLocal: CLAVE, audiencia: AUDIENCIA, cuentas: [CUENTA] });
    expect(await v(`Bearer ${CLAVE}`)).toBe(false);
  });
});

describe('prueba 61: nadie fuera del módulo envoltorio importa jose (D-P5-4)', () => {
  it('solo apps/auth/src/interno/identidad.ts importa jose', () => {
    const raiz = join(import.meta.dirname, '..', '..', '..', '..');
    const encontrados: string[] = [];
    const recorrer = (dir: string) => {
      for (const nombre of readdirSync(dir)) {
        if (nombre === 'node_modules' || nombre.startsWith('.') || nombre === 'dist' || nombre === 'test-results') {
          continue;
        }
        const ruta = join(dir, nombre);
        if (statSync(ruta).isDirectory()) recorrer(ruta);
        else if (/\.(ts|tsx|js|mjs|cjs)$/.test(nombre)) {
          const texto = readFileSync(ruta, 'utf8');
          if (/from\s+['"]jose['"]|import\(\s*['"]jose['"]|require\(\s*['"]jose['"]/.test(texto)) {
            encontrados.push(relative(raiz, ruta));
          }
        }
      }
    };
    for (const carpeta of ['apps', 'packages', 'db', 'scripts', 'pruebas']) recorrer(join(raiz, carpeta));
    expect(encontrados).toEqual(['apps/auth/src/interno/identidad.ts']);
  });
});
