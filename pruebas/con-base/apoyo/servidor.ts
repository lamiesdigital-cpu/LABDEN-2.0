// Lo que solo se puede hacer con el servidor entero: su registro y sus ajustes globales (plan de P3, 5.4, Q21).
import { spawnSync } from 'node:child_process';
import type { Client } from 'pg';
import type { EntornoDePrueba } from './entorno.ts';

/** Todo lo que el contenedor del arnés ha escrito en su registro (salida y error estándar). */
export function registroDelServidor(e: EntornoDePrueba): string {
  const r = spawnSync('docker', ['logs', e.contenedor], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  return `${r.stdout}\n${r.stderr}`;
}

/** Ejecuta `pg_dump` dentro del contenedor (socket local, sin contraseña del contenedor) y devuelve su salida. */
export function pgDump(e: EntornoDePrueba, base: string, cuenta: string, opciones: string[]) {
  const r = spawnSync(
    'docker',
    ['exec', e.contenedor, 'pg_dump', '-U', cuenta, '-d', base, '-n', 'labden', '--data-only', ...opciones],
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
  );
  return { estado: r.status, salida: r.stdout, error: r.stderr };
}

export async function ajustarServidor(admin: Client, ajustes: Record<string, string>): Promise<void> {
  for (const [nombre, valor] of Object.entries(ajustes)) {
    await admin.query(`ALTER SYSTEM SET ${nombre} = '${valor}'`);
  }
  await admin.query('SELECT pg_reload_conf()');
  await new Promise((r) => setTimeout(r, 500));
}

/** Vuelve los ajustes a su valor de fábrica aunque la prueba haya fallado. */
export async function restablecerServidor(admin: Client, nombres: string[]): Promise<void> {
  for (const nombre of nombres) await admin.query(`ALTER SYSTEM RESET ${nombre}`);
  await admin.query('SELECT pg_reload_conf()');
  await new Promise((r) => setTimeout(r, 500));
}
