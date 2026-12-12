// Correo en archivo, solo para local (plan de P3, sección 12, «El enlace del primer operador»): el enlace del primer
// operador se escribe en un archivo 0600 fuera del repositorio y nunca en la consola ni en un registro.
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CorreoEnArchivoLocal } from './archivo-local.ts';

const LOCAL = { LABDEN_ENTORNO: 'local' };
let carpeta: string;

beforeEach(() => {
  carpeta = mkdtempSync(join(tmpdir(), 'labden-correo-'));
});
afterEach(() => {
  rmSync(carpeta, { recursive: true, force: true });
});

describe('CorreoEnArchivoLocal', () => {
  it('agrega cada mensaje como una línea JSON a un archivo 0600, dentro de una carpeta 0700, sin escribir en la consola', async () => {
    const espias = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m));
    const ruta = join(carpeta, 'buzon', 'correos.jsonl');
    const correo = new CorreoEnArchivoLocal(ruta, LOCAL);
    await correo.enviar({ para: 'a@ejemplo.test', asunto: 'Uno', texto: 'enlace secreto' });
    await correo.enviar({ para: 'b@ejemplo.test', asunto: 'Dos', texto: 'otro' });
    const lineas = readFileSync(ruta, 'utf8').trim().split('\n');
    expect(lineas.map((l) => (JSON.parse(l) as { asunto: string }).asunto)).toEqual(['Uno', 'Dos']);
    expect(lstatSync(ruta).mode & 0o777).toBe(0o600);
    expect(lstatSync(join(carpeta, 'buzon')).mode & 0o777).toBe(0o700);
    for (const e of espias) expect(e).not.toHaveBeenCalled();
  });

  it('un archivo que ya existía con otros permisos queda en 0600', async () => {
    const ruta = join(carpeta, 'correos.jsonl');
    writeFileSync(ruta, '', { mode: 0o644 });
    await new CorreoEnArchivoLocal(ruta, LOCAL).enviar({ para: 'a@ejemplo.test', asunto: 'x', texto: 'y' });
    expect(lstatSync(ruta).mode & 0o777).toBe(0o600);
  });

  it('se niega si la carpeta ya existía con permisos para otros, y no escribe nada', async () => {
    const abierta = join(carpeta, 'abierta');
    mkdirSync(abierta, { mode: 0o755 });
    chmodSync(abierta, 0o755);
    const ruta = join(abierta, 'correos.jsonl');
    await expect(
      new CorreoEnArchivoLocal(ruta, LOCAL).enviar({ para: 'a@ejemplo.test', asunto: 'x', texto: 'y' }),
    ).rejects.toThrow('0700');
    expect(() => lstatSync(ruta)).toThrow();
  });

  it('no escribe a través de un enlace simbólico', async () => {
    const destino = join(carpeta, 'otro.txt');
    writeFileSync(destino, '');
    const ruta = join(carpeta, 'correos.jsonl');
    symlinkSync(destino, ruta);
    await expect(
      new CorreoEnArchivoLocal(ruta, LOCAL).enviar({ para: 'a@ejemplo.test', asunto: 'x', texto: 'y' }),
    ).rejects.toThrow();
    expect(readFileSync(destino, 'utf8')).toBe('');
  });

  it('fuera de local no se crea: sin LABDEN_ENTORNO=local o con NODE_ENV=production', () => {
    const ruta = join(carpeta, 'correos.jsonl');
    for (const entorno of [{}, { LABDEN_ENTORNO: 'produccion' }, { LABDEN_ENTORNO: 'local', NODE_ENV: 'production' }]) {
      expect(() => new CorreoEnArchivoLocal(ruta, entorno), JSON.stringify(entorno)).toThrow('local');
    }
  });
});
