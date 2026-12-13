// Primer operador (plan de P3, 6.5, 7.3 y 8.4; A11, Q9; GEN-011, GEN-036, ACC-081, AUD-040): `instalar` crea la cuenta
// del operador sin contraseña y le manda un enlace de recuperación de un solo uso y 15 minutos, del que la base solo
// guarda el `sha256`. El token nunca sale por la salida estándar, el error ni el registro del servidor. Solo
// `labden_dueno` ejecuta la función. El canje y el uso único los prueba P5 contra este enlace.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CorreoFalsoLocal } from '@labden/correo';
import type { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { instalarPrimerOperador } from '../../db/primer-operador.ts';
import { crearBase, type BaseDePrueba } from './apoyo/base.ts';
import { contar, filas, rechaza, valor } from './apoyo/comprobar.ts';
import { urlDeAdmin } from './apoyo/entorno.ts';
import { hashDe } from './apoyo/permisos.ts';
import { ajustarServidor, registroDelServidor, restablecerServidor } from './apoyo/servidor.ts';

const CORREO = 'operadora@ejemplo.test';
const NOMBRE = 'Operadora de la plataforma';
const ORIGEN = 'http://localhost:3000';
const AJUSTES_REGISTRO = ['log_statement', 'log_parameter_max_length', 'log_parameter_max_length_on_error'];

let base: BaseDePrueba;
let carpeta: string;

/** El token es lo que va después de `#` en el enlace del último correo enviado. */
function tokenDe(correo: CorreoFalsoLocal): string {
  const texto = correo.enviados().at(-1)?.texto ?? '';
  const token = /\/auth\/enlace#([A-Za-z0-9_-]+)/.exec(texto)?.[1];
  if (!token) throw new Error('el correo no trae el enlace');
  return token;
}

async function instalarCon(b: BaseDePrueba, correo: string, buzon = new CorreoFalsoLocal()) {
  const dueno = await b.cliente('labden_dueno');
  const resultado = await instalarPrimerOperador(dueno, { correo, nombre: NOMBRE, origen: ORIGEN }, buzon);
  return { resultado, buzon };
}

const enlaces = (b: BaseDePrueba) =>
  filas<{ id: string; hash: Buffer; tipo: string; usado_en: Date | null; minutos: string }>(
    b.admin,
    `SELECT id, hash, tipo, usado_en, extract(epoch FROM vence - creado_en) / 60 AS minutos
       FROM labden.enlaces ORDER BY creado_en, id`,
  );

beforeAll(async () => {
  base = await crearBase();
  carpeta = mkdtempSync(join(tmpdir(), 'labden-correo-prueba-'));
});
afterAll(async () => {
  await restablecerServidor(base.admin, AJUSTES_REGISTRO).catch(() => undefined);
  await base.destruir();
  rmSync(carpeta, { recursive: true, force: true });
});

describe('instalar_primer_operador (A11)', () => {
  it('A11 GEN-036 crea la cuenta sin contraseña, el operador y un enlace de recuperación de 15 minutos con su sha256', async () => {
    const { resultado, buzon } = await instalarCon(base, CORREO);
    expect(resultado).toEqual({ tipo: 'creado' });
    expect(buzon.enviados()).toHaveLength(1);
    expect(buzon.enviados()[0]?.para).toBe(CORREO);
    const token = tokenDe(buzon);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);

    expect(await contar(base.admin, 'SELECT 1 FROM labden.cuentas')).toBe(1);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.operadores')).toBe(1);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.credenciales')).toBe(0);
    const [enlace, ...otros] = await enlaces(base);
    expect(otros).toEqual([]);
    expect(enlace?.tipo).toBe('recuperacion');
    expect(enlace?.usado_en).toBeNull();
    // `vence` se calcula un instante antes de que la base ponga `creado_en`.
    expect(Number(enlace?.minutos)).toBeCloseTo(15, 3);
    expect(Number(enlace?.minutos)).toBeLessThanOrEqual(15);
    expect(enlace?.hash.equals(hashDe(token))).toBe(true);
  });

  it('AUD-040 deja en el registro de la cuenta que se emitió un enlace de recuperación, y nada en ningún laboratorio', async () => {
    const r = await filas<{ evento: string }>(base.admin, 'SELECT evento FROM labden.bitacora_cuentas');
    expect(r).toEqual([{ evento: 'recuperacion_pedida' }]);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.bitacora')).toBe(0);
  });

  it('A11 una segunda corrida con el mismo correo invalida el enlace anterior y emite uno nuevo, sin otra cuenta', async () => {
    const primero = (await enlaces(base))[0];
    const { resultado, buzon } = await instalarCon(base, `  ${CORREO.toUpperCase()} `);
    expect(resultado).toEqual({ tipo: 'reemitido' });
    const todos = await enlaces(base);
    expect(todos).toHaveLength(2);
    expect(todos[0]?.id).toBe(primero?.id);
    expect(todos[0]?.usado_en).not.toBeNull();
    expect(todos[1]?.usado_en).toBeNull();
    expect(todos[1]?.hash.equals(hashDe(tokenDe(buzon)))).toBe(true);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.cuentas')).toBe(1);
  });

  it('A11 con otro correo se rechaza: ya hay un operador (los demás van por ADM) y no cambia nada', async () => {
    const antes = await enlaces(base);
    const buzon = new CorreoFalsoLocal();
    await expect(instalarCon(base, 'otra@ejemplo.test', buzon)).rejects.toMatchObject({ code: '42501' });
    expect(buzon.enviados()).toEqual([]);
    expect(await enlaces(base)).toEqual(antes);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.cuentas')).toBe(1);
  });

  it('Q9 con el operador ya con contraseña se rechaza y enlaces queda idéntico', async () => {
    await base.admin.query(
      "INSERT INTO labden.credenciales (persona_id, hash, origen) SELECT persona_id, '$argon2id$v=19$m=19456,t=2,p=1$c2Fs$aGFzaA', 'nueva' FROM labden.operadores",
    );
    const antes = await enlaces(base);
    const registroAntes = await contar(base.admin, 'SELECT 1 FROM labden.bitacora_cuentas');
    const buzon = new CorreoFalsoLocal();
    await expect(instalarCon(base, CORREO, buzon)).rejects.toMatchObject({ code: '42501' });
    expect(buzon.enviados()).toEqual([]);
    expect(await enlaces(base)).toEqual(antes);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.bitacora_cuentas')).toBe(registroAntes);
  });

  it('si el correo no sale, no queda nada escrito: la cuenta, el operador y el enlace van con el envío', async () => {
    const otra = await crearBase();
    try {
      const fallido = { enviar: () => Promise.reject(new Error('sin proveedor')) };
      const dueno = await otra.cliente('labden_dueno');
      await expect(
        instalarPrimerOperador(dueno, { correo: CORREO, nombre: NOMBRE, origen: ORIGEN }, fallido),
      ).rejects.toThrow('sin proveedor');
      expect(await contar(otra.admin, 'SELECT 1 FROM labden.cuentas')).toBe(0);
      expect(await contar(otra.admin, 'SELECT 1 FROM labden.enlaces')).toBe(0);
    } finally {
      await otra.destruir();
    }
  });

  it('una cuenta que ya existe con ese correo y no es operador no se convierte en operador', async () => {
    const otra = await crearBase();
    try {
      await otra.admin.query("INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, 'Alguien')", [CORREO]);
      await expect(instalarCon(otra, CORREO)).rejects.toMatchObject({ code: '42501' });
      expect(await contar(otra.admin, 'SELECT 1 FROM labden.operadores')).toBe(0);
      expect(await contar(otra.admin, 'SELECT 1 FROM labden.enlaces')).toBe(0);
    } finally {
      await otra.destruir();
    }
  });

  it('un hash que no mide 32 bytes o un nombre vacío se rechazan', async () => {
    const otra = await crearBase();
    try {
      await otra.transaccion('labden_dueno', async (c: Client) => {
        await rechaza(
          c,
          'SELECT labden.instalar_primer_operador($1, $2, $3)',
          [CORREO, NOMBRE, Buffer.alloc(31)],
          '23514',
        );
        await rechaza(c, 'SELECT labden.instalar_primer_operador($1, $2, $3)', [CORREO, '  ', hashDe('x')], '23514');
        await rechaza(c, 'SELECT labden.instalar_primer_operador($1, $2, $3)', [null, NOMBRE, hashDe('x')], '22004');
      });
      expect(await contar(otra.admin, 'SELECT 1 FROM labden.cuentas')).toBe(0);
    } finally {
      await otra.destruir();
    }
  });

  it('solo la ejecuta labden_dueno', async () => {
    for (const cuenta of ['labden_app', 'labden_auth', 'labden_respaldo'] as const) {
      await base.transaccion(cuenta, (c) =>
        rechaza(c, 'SELECT labden.instalar_primer_operador($1, $2, $3)', [CORREO, NOMBRE, hashDe('x')], '42501'),
      );
    }
    expect(
      await valor<boolean>(
        base.admin,
        "SELECT has_function_privilege('labden_dueno', 'labden.instalar_primer_operador(text, text, bytea)', 'EXECUTE')",
      ),
    ).toBe(true);
  });
});

describe('node db/instalar.ts con el primer operador (A11, GEN-150)', () => {
  const correr = (b: BaseDePrueba, extra: Record<string, string | undefined>) => {
    const env: Record<string, string | undefined> = {
      PATH: process.env['PATH'],
      HOME: process.env['HOME'],
      LABDEN_BD_ADMIN_URL: urlDeAdmin(b.entorno, b.nombre),
      LABDEN_CLAVE_DUENO: b.entorno.claves.labden_dueno,
      LABDEN_CLAVE_APP: b.entorno.claves.labden_app,
      LABDEN_CLAVE_AUTH: b.entorno.claves.labden_auth,
      LABDEN_CLAVE_RESPALDO: b.entorno.claves.labden_respaldo,
      LABDEN_ORIGEN: ORIGEN,
      LABDEN_PRIMER_OPERADOR_CORREO: CORREO,
      LABDEN_PRIMER_OPERADOR_NOMBRE: NOMBRE,
      ...extra,
    };
    return spawnSync(process.execPath, [join(import.meta.dirname, '..', '..', 'db', 'instalar.ts')], {
      env,
      encoding: 'utf8',
    });
  };

  it('A11 GEN-150 ni la salida estándar, ni el error, ni el registro del servidor llevan el token ni el enlace', async () => {
    const otra = await crearBase();
    try {
      await ajustarServidor(otra.admin, {
        log_statement: 'all',
        log_parameter_max_length: '0',
        log_parameter_max_length_on_error: '0',
      });
      const archivo = join(carpeta, 'correos.jsonl');
      const r = correr(otra, { LABDEN_ENTORNO: 'local', LABDEN_CORREO_ARCHIVO: archivo });
      expect(r.status, r.stderr).toBe(0);
      await new Promise((ok) => setTimeout(ok, 500));
      const registro = registroDelServidor(otra.entorno);
      // Control: el registro sí está encendido y ve la llamada.
      expect(registro).toContain('instalar_primer_operador');
      const mensaje = JSON.parse(readFileSync(archivo, 'utf8').trim().split('\n').at(-1) ?? '{}') as { texto?: string };
      const enlace = /http\S+\/auth\/enlace#[A-Za-z0-9_-]+/.exec(mensaje.texto ?? '')?.[0];
      const token = enlace?.split('#')[1];
      expect(token).toBeDefined();
      for (const salida of [r.stdout, r.stderr, registro]) {
        expect(salida).not.toContain(token);
        expect(salida).not.toContain(enlace);
      }
      // La salida dice dónde quedó el correo, pero no repite el correo de la persona.
      expect(r.stdout).toContain(archivo);
      expect(r.stdout).not.toContain(CORREO);
      expect(await contar(otra.admin, 'SELECT 1 FROM labden.operadores')).toBe(1);
    } finally {
      await restablecerServidor(otra.admin, AJUSTES_REGISTRO).catch(() => undefined);
      await otra.destruir();
    }
  });

  it('fuera de local no arranca: sin proveedor de correo (D7) no hay primer operador, y no escribe nada', async () => {
    const otra = await crearBase({ migrada: false });
    try {
      for (const extra of [
        { LABDEN_ENTORNO: undefined },
        { LABDEN_ENTORNO: 'produccion' },
        { LABDEN_ENTORNO: 'local', NODE_ENV: 'production' },
        { LABDEN_ENTORNO: 'local', K_SERVICE: 'labden-auth' },
      ]) {
        const r = correr(otra, extra);
        expect(r.status, JSON.stringify(extra)).toBe(1);
        expect(r.stderr).toContain('D7');
        expect(r.stderr).not.toContain(CORREO);
      }
      // Ni siquiera corrieron las migraciones: el entorno se valida antes de tocar la base.
      expect(await contar(otra.admin, "SELECT 1 FROM pg_tables WHERE schemaname = 'labden'")).toBe(0);
    } finally {
      await otra.destruir();
    }
  });
});
