// Contraseñas con Argon2id (ADR-0008 §1; ADR-0005; plan de P5, T3 y T5).
// Regla: es el único módulo que llama a `crypto.argon2`, para poder cambiar la implementación. Escribe y lee el formato
// PHC (`$argon2id$v=19$m=…,t=…,p=…$sal$hash`, base64 sin relleno) en un solo lugar, con una expresión estricta.
// Casos límite:
// - un hash guardado con parámetros fuera del rango fijo se rechaza (un hash no puede pedir memoria sin límite). El rango
//   (memoria de 19 MiB a 256 MiB, 1 a 10 pasadas, paralelismo de 1 a 4) es propuesta del agente;
// - si los parámetros guardados son menores que los vigentes, al entrar bien se pide rehacer el hash (ADR-0005);
// - las contraseñas nuevas se verifican con el texto en NFC (ADR-0008 §1); las de WL (ola 1b) no pasan por aquí;
// - un hash ilegible no ahorra trabajo: se calcula igual contra el hash de relleno (GEN-032, mismo costo).
// Los parámetros vigentes (`m = 46 MiB, t = 1, p = 1`) son la propuesta de ADR-0005 y se miden en el servidor real.
import crypto from 'node:crypto';
import { promisify } from 'node:util';

export interface ParametrosArgon2 {
  /** KiB. */
  memoria: number;
  pasadas: number;
  paralelismo: number;
}

export const PARAMETROS_VIGENTES: Readonly<ParametrosArgon2> = { memoria: 47104, pasadas: 1, paralelismo: 1 };
export const LARGO_SAL = 16;
export const LARGO_HASH = 32;
const RANGO = { memoria: [19456, 262144], pasadas: [1, 10], paralelismo: [1, 4] } as const;

export interface EntradaArgon2 extends ParametrosArgon2 {
  mensaje: Buffer;
  sal: Buffer;
  largo: number;
  secreto?: Buffer;
  datosAsociados?: Buffer;
}

/** ¿Este Node trae `crypto.argon2`? (Node 24.7 o mayor; ADR-0008 §1). Se lee al llamar, no al importar. */
export function argon2Disponible(): boolean {
  return typeof (crypto as { argon2?: unknown }).argon2 === 'function';
}

/** La única llamada a `crypto.argon2` del sistema. */
export async function calcularArgon2id(e: EntradaArgon2): Promise<Buffer> {
  const argon2 = promisify(crypto.argon2);
  return argon2('argon2id', {
    message: e.mensaje,
    nonce: e.sal,
    memory: e.memoria,
    passes: e.pasadas,
    parallelism: e.paralelismo,
    tagLength: e.largo,
    ...(e.secreto ? { secret: e.secreto } : {}),
    ...(e.datosAsociados ? { associatedData: e.datosAsociados } : {}),
  });
}

export interface Phc extends ParametrosArgon2 {
  sal: Buffer;
  hash: Buffer;
}

const B64 = '[A-Za-z0-9+/]';
const ENTERO = '(0|[1-9][0-9]{0,8})';
const FORMA_PHC = new RegExp(
  `^\\$argon2id\\$v=19\\$m=${ENTERO},t=${ENTERO},p=${ENTERO}\\$(${B64}{22})\\$(${B64}{43})$`,
);

const sinRelleno = (b: Buffer) => b.toString('base64').replace(/=+$/, '');

export function escribirPhc(p: Phc): string {
  return `$argon2id$v=19$m=${String(p.memoria)},t=${String(p.pasadas)},p=${String(p.paralelismo)}$${sinRelleno(p.sal)}$${sinRelleno(p.hash)}`;
}

const enRango = (v: number, [min, max]: readonly [number, number]) => v >= min && v <= max;

/** El PHC leído, o `null` si no tiene exactamente la forma esperada o sus parámetros salen del rango fijo. */
export function leerPhc(texto: string): Phc | null {
  const m = FORMA_PHC.exec(texto);
  if (!m) return null;
  const [, memoria, pasadas, paralelismo, sal, hash] = m.map(String);
  const p = { memoria: Number(memoria), pasadas: Number(pasadas), paralelismo: Number(paralelismo) };
  if (!enRango(p.memoria, RANGO.memoria) || !enRango(p.pasadas, RANGO.pasadas)) return null;
  if (!enRango(p.paralelismo, RANGO.paralelismo)) return null;
  const bytesSal = Buffer.from(sal ?? '', 'base64');
  const bytesHash = Buffer.from(hash ?? '', 'base64');
  // Una base64 de 22 o 43 caracteres con bits sobrantes no nulos no vuelve a escribirse igual: no es canónica.
  // Compara la forma canónica del PHC guardado consigo mismo: no hay ningún valor del usuario ni nada que medir por el
  // tiempo, así que no hace falta timingSafeEqual.
  // eslint-disable-next-line no-restricted-syntax -- forma canónica del PHC guardado, sin valor del usuario
  if (sinRelleno(bytesSal) !== sal || sinRelleno(bytesHash) !== hash) return null;
  if (bytesSal.length !== LARGO_SAL || bytesHash.length !== LARGO_HASH) return null;
  return { ...p, sal: bytesSal, hash: bytesHash };
}

const bytesDe = (texto: string) => Buffer.from(texto.normalize('NFC'), 'utf8');

/** Hash nuevo con los parámetros vigentes y sal de 16 bytes al azar. */
export async function hashearContrasena(texto: string): Promise<string> {
  const sal = crypto.randomBytes(LARGO_SAL);
  const hash = await calcularArgon2id({ mensaje: bytesDe(texto), sal, largo: LARGO_HASH, ...PARAMETROS_VIGENTES });
  return escribirPhc({ ...PARAMETROS_VIGENTES, sal, hash });
}

/** Hash de relleno (T5): fijo por proceso, con los parámetros vigentes; se recalcula si suben (sección 20). */
let relleno: Promise<Phc> | undefined;
function hashDeRelleno(): Promise<Phc> {
  relleno ??= (async () => {
    const sal = crypto.randomBytes(LARGO_SAL);
    const hash = await calcularArgon2id({
      mensaje: crypto.randomBytes(32),
      sal,
      largo: LARGO_HASH,
      ...PARAMETROS_VIGENTES,
    });
    return { ...PARAMETROS_VIGENTES, sal, hash };
  })();
  return relleno;
}

/**
 * Calcula el hash de relleno antes de recibir peticiones (arranque.ts): si no, la primera cuenta inexistente del proceso
 * haría dos Argon2id y una cuenta válida uno, una diferencia de tiempo medible (GEN-032; ronda 1 de revisión).
 */
export async function prepararHashDeRelleno(): Promise<void> {
  await hashDeRelleno();
}

export type ResultadoVerificacion = { tipo: 'valida'; rehacer: boolean } | { tipo: 'invalida' };

const menores = (p: ParametrosArgon2) =>
  p.memoria < PARAMETROS_VIGENTES.memoria ||
  p.pasadas < PARAMETROS_VIGENTES.pasadas ||
  p.paralelismo < PARAMETROS_VIGENTES.paralelismo;

/**
 * Verifica `texto` contra el PHC guardado. Sin PHC (cuenta inexistente, sin credencial o ilegible) calcula igual contra
 * el hash de relleno y responde inválida: el mismo trabajo en todos los casos (GEN-032; ASVS 6.3.1).
 */
export async function verificarContrasena(texto: string, guardado: string | null): Promise<ResultadoVerificacion> {
  const phc = guardado === null ? null : leerPhc(guardado);
  const objetivo = phc ?? (await hashDeRelleno());
  const calculado = await calcularArgon2id({
    mensaje: bytesDe(texto),
    sal: objetivo.sal,
    largo: LARGO_HASH,
    memoria: objetivo.memoria,
    pasadas: objetivo.pasadas,
    paralelismo: objetivo.paralelismo,
  });
  const iguales = crypto.timingSafeEqual(calculado, objetivo.hash);
  if (!phc || !iguales) return { tipo: 'invalida' };
  return { tipo: 'valida', rehacer: menores(phc) };
}
