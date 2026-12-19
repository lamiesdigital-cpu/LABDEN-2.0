// Registro de permisos por ruta (GEN-015). Regla: toda ruta declara el permiso que exige o que es pública; una ruta
// que no lo declara se niega con «prohibido», aunque exista. Mientras no haya quien consulte los permisos reales
// (P4), una ruta con permiso se niega: el verificador por omisión no concede nada (falla cerrada).
// Casos límite: la guardia revisa **todos** los manejadores que coinciden con la petición, no solo el último, porque en
// Hono responde el primero que devuelve algo. Así, si dos rutas declaradas se solapan, hacen falta los permisos de las
// dos; y un manejador puesto con app.all, app.on o app.use que no se registró aquí (ni como intermedio conocido) se
// niega aunque responda por su cuenta.
// Paso protegido (plan de P4, T1): si la aplicación lo da, la guardia le entrega los permisos que exige la petición y
// él decide (abre la sesión, consulta cada permiso y llama a `siguiente`). Las rutas públicas nunca pasan por él, y una
// ruta no declarada se niega antes de mirar la sesión.
// Clases de ruta (plan de P5, T18; auditor-de-plan P3): `PUBLICA` (sin sesión), `CON_SESION` (la ruta revisa la cookie
// de sesión por su cuenta, sin permiso de laboratorio: las rutas de `apps/auth` que la reciben) e `INTERNA` (llamada
// entre servicios: solo bajo `/interno/`, exige la identidad del servicio que llama antes que nada y es la única que no
// pasa por la antifalsificación). Ninguna de las tres pasa por el paso protegido.
import type { Context, Handler, Hono, MiddlewareHandler } from 'hono';
import { matchedRoutes } from 'hono/route';
import { errorProhibido } from './errores.ts';

export const PUBLICA = 'publica';
export const CON_SESION = 'con_sesion';
export const INTERNA = 'interna';
const SIN_PERMISO: ReadonlySet<string> = new Set([PUBLICA, CON_SESION, INTERNA]);
/** Las rutas entre servicios viven solo aquí: fuera de `/auth/`, así el reenvío del navegador no las alcanza. */
export const PREFIJO_INTERNO = '/interno/';
export type PermisoDeRuta = typeof PUBLICA | typeof CON_SESION | typeof INTERNA | (string & {});
export type VerificadorPermiso = (c: Context, permiso: string) => boolean | Promise<boolean>;

export const verificadorQueNiega: VerificadorPermiso = () => false;

/** Recibe los permisos (sin repetir) que exige la petición; lanza si se niega y, si concede, llama a `siguiente`. */
export type PasoProtegido = (c: Context, permisos: readonly string[], siguiente: () => Promise<void>) => Promise<void>;

type Metodo = 'get' | 'post' | 'put' | 'patch' | 'delete';
export type DeclararRuta = Record<Metodo, (camino: string, permiso: PermisoDeRuta, manejador: Handler) => void>;

export function crearRegistroDePermisos(app: Hono, verificar: VerificadorPermiso, paso?: PasoProtegido) {
  const declaradas = new WeakMap<object, PermisoDeRuta>();
  const intermedios = new WeakSet<object>();

  /** Marca un intermedio propio (cabeceras, antifalsificación, sesión…) para que la guardia lo deje pasar. */
  const intermedio = <M extends MiddlewareHandler>(manejador: M): M => {
    intermedios.add(manejador);
    return manejador;
  };

  const declarar = (metodo: Metodo) => (camino: string, permiso: PermisoDeRuta, manejador: Handler) => {
    if (!permiso) throw new Error(`La ruta ${metodo.toUpperCase()} ${camino} no declara su permiso.`);
    if ((permiso === INTERNA) !== camino.startsWith(PREFIJO_INTERNO)) {
      throw new Error(
        `La ruta ${metodo.toUpperCase()} ${camino}: solo las de ${PREFIJO_INTERNO} son internas, y todas.`,
      );
    }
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
    const permisos = new Set<string>();
    for (const { handler } of matchedRoutes(c)) {
      if (intermedios.has(handler)) continue;
      const permiso = declaradas.get(handler);
      if (permiso === undefined) throw errorProhibido();
      if (!SIN_PERMISO.has(permiso)) permisos.add(permiso);
    }
    if (permisos.size === 0) {
      await siguiente();
      return;
    }
    if (paso) {
      await paso(c, [...permisos], siguiente);
      return;
    }
    for (const permiso of permisos) if (!(await verificar(c, permiso))) throw errorProhibido();
    await siguiente();
  });

  /**
   * Clase de la petición según las rutas que coinciden: `interna` si todas son internas, `mixta` si alguna lo es y otra
   * no (un comodín de otra clase que también coincide con `/interno/…`; revisor-seguridad, ronda 1), `externa` si
   * ninguna. Una mixta exige la identidad y además se rechaza.
   */
  const claseDe = (c: Context): 'interna' | 'mixta' | 'externa' => {
    let internas = 0;
    let otras = 0;
    for (const { handler } of matchedRoutes(c)) {
      if (intermedios.has(handler)) continue;
      if (declaradas.get(handler) === INTERNA) internas += 1;
      else otras += 1;
    }
    if (internas === 0) return 'externa';
    return otras === 0 ? 'interna' : 'mixta';
  };

  return { ruta, guardia, intermedio, claseDe };
}
