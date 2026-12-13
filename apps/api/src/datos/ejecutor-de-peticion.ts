// El ejecutor de la transacción de la petición, atado al contexto de Hono (plan de P4, T2). Lo ata el paso de sesión
// antes de llamar al manejador; los repositorios lo piden con `ejecutorDe(c)` y nunca ven el token ni el cliente de
// `pg`. Fuera de una ruta con permiso no hay ejecutor: pedirlo es un error de programación y responde 500.
import type { Context } from 'hono';
import type { Ejecutor } from './con-sesion.ts';

const ejecutores = new WeakMap<Context, Ejecutor>();

export function atarEjecutor(c: Context, ejecutor: Ejecutor): void {
  ejecutores.set(c, ejecutor);
}

export function ejecutorDe(c: Context): Ejecutor {
  const ejecutor = ejecutores.get(c);
  if (!ejecutor) throw new Error('esta ruta no tiene transacción de sesión: declara su permiso');
  return ejecutor;
}
