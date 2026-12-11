// Registro de permisos por ruta (GEN-015). Regla: toda ruta declara el permiso que exige o que es pública; una ruta
// que no lo declara se niega con «prohibido», aunque exista. Mientras no haya quien consulte los permisos reales
// (P4), una ruta con permiso se niega: el verificador por omisión no concede nada (falla cerrada).
// Casos límite: la guardia revisa **todos** los manejadores que coinciden con la petición, no solo el último, porque en
// Hono responde el primero que devuelve algo. Así, si dos rutas declaradas se solapan, hacen falta los permisos de las
// dos; y un manejador puesto con app.all, app.on o app.use que no se registró aquí (ni como intermedio conocido) se
// niega aunque responda por su cuenta.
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
  const intermedios = new WeakSet<object>();

  /** Marca un intermedio propio (cabeceras, antifalsificación, sesión…) para que la guardia lo deje pasar. */
  const intermedio = <M extends MiddlewareHandler>(manejador: M): M => {
    intermedios.add(manejador);
    return manejador;
  };

  const declarar = (metodo: Metodo) => (camino: string, permiso: PermisoDeRuta, manejador: Handler) => {
    if (!permiso) throw new Error(`La ruta ${metodo.toUpperCase()} ${camino} no declara su permiso.`);
    if (declaradas.has(manejador) || intermedios.has(manejador)) {
      throw new Error(`El manejador de ${metodo.toUpperCase()} ${camino} ya está declarado en otra ruta.`);
    }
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

  const guardia: MiddlewareHandler = intermedio(async (c, siguiente) => {
    for (const { handler } of matchedRoutes(c)) {
      if (intermedios.has(handler)) continue;
      const permiso = declaradas.get(handler);
      if (permiso === undefined) throw errorProhibido();
      if (permiso !== PUBLICA && !(await verificar(c, permiso))) throw errorProhibido();
    }
    await siguiente();
  });

  return { ruta, guardia, intermedio };
}
