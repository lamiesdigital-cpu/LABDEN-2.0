// Registro de permisos por ruta (GEN-015). Regla: toda ruta declara el permiso que exige o que es pública; una ruta
// que no lo declara se niega con «prohibido», aunque exista. Mientras no haya quien consulte los permisos reales
// (P4), una ruta con permiso se niega: el verificador por omisión no concede nada (falla cerrada).
import type { Context, Handler, Hono, MiddlewareHandler } from 'hono';
import { matchedRoutes } from 'hono/route';
import { errorProhibido } from './errores.ts';

export const PUBLICA = 'publica';
export type PermisoDeRuta = typeof PUBLICA | (string & {});
export type VerificadorPermiso = (c: Context, permiso: string) => boolean | Promise<boolean>;

export const verificadorQueNiega: VerificadorPermiso = () => false;

type Metodo = 'get' | 'post' | 'put' | 'patch' | 'delete';
export type DeclararRuta = Record<Metodo, (camino: string, permiso: PermisoDeRuta, manejador: Handler) => void>;

export function crearRegistroDePermisos(app: Hono, verificar: VerificadorPermiso) {
  const declaradas = new WeakMap<object, PermisoDeRuta>();

  const declarar = (metodo: Metodo) => (camino: string, permiso: PermisoDeRuta, manejador: Handler) => {
    if (!permiso) throw new Error(`La ruta ${metodo.toUpperCase()} ${camino} no declara su permiso.`);
    declaradas.set(manejador, permiso);
    app[metodo](camino, manejador);
  };

  const ruta: DeclararRuta = {
    get: declarar('get'),
    post: declarar('post'),
    put: declarar('put'),
    patch: declarar('patch'),
    delete: declarar('delete'),
  };

  const guardia: MiddlewareHandler = async (c, siguiente) => {
    const finales = matchedRoutes(c).filter((r) => r.method !== 'ALL');
    const final = finales.at(-1);
    if (final) {
      const permiso = declaradas.get(final.handler);
      if (permiso === undefined) throw errorProhibido();
      if (permiso !== PUBLICA && !(await verificar(c, permiso))) throw errorProhibido();
    }
    await siguiente();
  };

  return { ruta, guardia };
}
