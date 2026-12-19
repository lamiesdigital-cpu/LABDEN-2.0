// La API real levantada en el mismo proceso (plan de P4, T10): el grupo de conexiones de `labden_app` (sin BYPASSRLS) sobre
// la base de la prueba, el puerto de aviso falso, el registro capturado y rutas de prueba que usan el envoltorio, el
// verificador y un repositorio reales. En producción no se monta ninguna de estas rutas (`arranque.ts`).
import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import type { Context } from 'hono';
import {
  emitirTokenAntifalsificacion,
  errorNoEncontrado,
  NOMBRE_CABECERA_AF,
  NOMBRE_COOKIE_AF,
  crearRegistro,
  type DeclararRuta,
} from '@labden/servidor';
import { cargarConfiguracionApi, crearAplicacionApi } from '../../../apps/api/src/aplicacion.ts';
import { crearGrupo } from '../../../apps/api/src/datos/grupo.ts';
import { ejecutorDe } from '../../../apps/api/src/datos/ejecutor-de-peticion.ts';
import type {
  AvisoDeReutilizacion,
  Despachador,
  OpcionesDespachador,
} from '../../../apps/api/src/sesion/aviso-de-reutilizacion.ts';
import { NOMBRE_COOKIE_SESION } from '../../../apps/api/src/sesion/cookie.ts';
import type { BaseDePrueba } from './base.ts';
import { urlDeCuenta } from './entorno.ts';

export const ORIGEN = 'http://localhost:3000';

/** El `:id` de la ruta; vacío si falta (la consulta no encuentra nada y responde 404). */
const idDe = (c: Context) => c.req.param('id') ?? '';
export const PERMISO_DE_PRUEBA = 'gestionar_equipo';

/** Un token con la forma real (base64url de 43 caracteres, 256 bits). */
export const nuevoToken = () => randomBytes(32).toString('base64url');

/** Puerto de aviso falso: anota cada llamada y cuántas conexiones del grupo estaban en uso en ese momento. */
export interface AvisoFalso extends AvisoDeReutilizacion {
  llamadas: { token: string; conexionesEnUso: number }[];
  demoraMs: number;
  terminados: number;
}

export interface OpcionesApi {
  entrePasos?: () => Promise<void>;
  /** Corre dentro del manejador de `/prueba/commit-falla`, con el pid de su conexión. */
  enElManejador?: (pid: number) => Promise<void>;
  /** URL del grupo; por omisión, `labden_app` sobre la base de la prueba. */
  url?: string;
  /** El camino rápido real (o `null`, solo bandeja) en lugar del puerto falso (pruebas 45 a 48). */
  aviso?: AvisoDeReutilizacion | null;
  /** Tiempos y reintentos del despachador (pruebas 46 y 47). */
  despachador?: Omit<OpcionesDespachador, 'anotar'>;
}

export interface ApiDePrueba {
  grupo: pg.Pool;
  /** El puerto falso; con `o.aviso` no se usa. */
  aviso: AvisoFalso;
  despachador: Despachador;
  /** Para servirla por HTTP (pruebas 45 y 46). */
  fetch: (peticion: Request) => Response | Promise<Response>;
  lineas: string[];
  /** Veces que corrió el manejador de cada ruta de prueba. */
  corridas: Record<string, number>;
  /** Errores que recibió una consulta lanzada sin esperar (prueba 22). */
  erroresTardios: unknown[];
  pedir(
    ruta: string,
    o?: { token?: string | null; metodo?: string; cookieCruda?: string; cabeceras?: Record<string, string> },
  ): Promise<Response>;
  cerrar(): Promise<void>;
}

export function levantarApi(base: BaseDePrueba, o: OpcionesApi = {}): ApiDePrueba {
  return levantarApiEn(o.url ?? urlDeCuenta(base.entorno, 'labden_app', base.nombre), o);
}

/** Lo mismo sin la base de la prueba: solo con la URL del grupo (el proceso hijo de la prueba 46). */
export function levantarApiEn(url: string, o: OpcionesApi = {}): ApiDePrueba {
  const secreto = randomBytes(32).toString('base64url');
  const config = cargarConfiguracionApi({
    LABDEN_ORIGEN: ORIGEN,
    LABDEN_SECRETO_ANTIFALSIFICACION: secreto,
    LABDEN_ENTORNO: 'local',
    LABDEN_BD_APP_URL: url,
  });
  const aviso: AvisoFalso = {
    llamadas: [],
    demoraMs: 0,
    terminados: 0,
    async avisar(token) {
      aviso.llamadas.push({ token, conexionesEnUso: grupo.totalCount - grupo.idleCount });
      await new Promise((ok) => setTimeout(ok, aviso.demoraMs));
      aviso.terminados += 1;
    },
  };
  const lineas: string[] = [];
  const guardar = (t: string) => {
    lineas.push(t);
  };
  const grupo = crearGrupo(
    { url, local: true },
    crearRegistro('API', { info: guardar, warn: guardar, error: guardar }),
  );
  const corridas: Record<string, number> = {};
  const erroresTardios: unknown[] = [];
  const contar = (nombre: string) => {
    corridas[nombre] = (corridas[nombre] ?? 0) + 1;
  };

  const rutasDePrueba = (ruta: DeclararRuta) => {
    // Repositorio de prueba: solo el ejecutor de la petición; la seguridad por filas decide qué se ve.
    const uno = async (c: Context, sql: string, id: string) => {
      const [fila] = await ejecutorDe(c).consultar(sql, [id]);
      if (!fila) throw errorNoEncontrado();
      return c.json(fila);
    };
    ruta.get('/prueba/laboratorios', PERMISO_DE_PRUEBA, async (c) => {
      contar('laboratorios');
      return c.json(await ejecutorDe(c).consultar('SELECT id FROM labden.laboratorios ORDER BY id'));
    });
    ruta.get('/prueba/laboratorios/:id', PERMISO_DE_PRUEBA, (c) => {
      contar('laboratorio');
      return uno(c, 'SELECT id, nombre FROM labden.laboratorios WHERE id = $1', idDe(c));
    });
    ruta.get('/prueba/equipo/:id', PERMISO_DE_PRUEBA, (c) => {
      contar('equipo');
      return uno(c, 'SELECT id, nombre FROM labden.persona_laboratorio WHERE id = $1', idDe(c));
    });
    ruta.get('/prueba/ordenes', PERMISO_DE_PRUEBA, async (c) => {
      contar('ordenes');
      return c.json(await ejecutorDe(c).consultar('SELECT id FROM labden_prueba.ordenes ORDER BY id'));
    });
    ruta.get('/prueba/ordenes/:id', PERMISO_DE_PRUEBA, (c) =>
      uno(c, 'SELECT id, folio FROM labden_prueba.ordenes WHERE id = $1', idDe(c)),
    );
    ruta.patch('/prueba/ordenes/:id', PERMISO_DE_PRUEBA, (c) =>
      uno(c, "UPDATE labden_prueba.ordenes SET descripcion = descripcion || '.' WHERE id = $1 RETURNING id", idDe(c)),
    );
    ruta.delete('/prueba/ordenes/:id', PERMISO_DE_PRUEBA, (c) =>
      uno(c, 'DELETE FROM labden_prueba.ordenes WHERE id = $1 RETURNING id', idDe(c)),
    );
    ruta.get('/prueba/lenta', PERMISO_DE_PRUEBA, async (c) => {
      await ejecutorDe(c).consultar('SELECT pg_sleep($1::float8 / 1000)', [Number(c.req.query('ms') ?? '1000')]);
      return c.json({ ok: true });
    });
    ruta.get('/prueba/bitacora-y-falla', PERMISO_DE_PRUEBA, async (c) => {
      await ejecutorDe(c).consultar("SELECT labden.registrar_evento('prueba_consulta', NULL, NULL, '{}'::jsonb)");
      if (c.req.query('modo') === 'ok') return c.json({ ok: true });
      if (c.req.query('modo') === 'atrapa') {
        // Atrapa un error de base y responde 200: la transacción quedó abortada (revisor-seguridad, menor 2).
        await ejecutorDe(c)
          .consultar('SELECT 1 / 0')
          .catch(() => undefined);
        return c.json({ ok: true });
      }
      // Sin respuesta: Hono fabrica un 200 por omisión y luego responde 500 (auditor-fable, recomendación 1).
      if (c.req.query('modo') === 'nada') return undefined;
      if (c.req.query('modo') === '4xx') return c.json({ error: { codigo: 'CONFLICTO', mensaje: 'x' } }, 409);
      throw new Error('falla después de escribir');
    });
    ruta.get('/prueba/commit-falla', PERMISO_DE_PRUEBA, async (c) => {
      const [fila] = await ejecutorDe(c).consultar<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      await o.enElManejador?.(fila?.pid ?? 0);
      return c.json({ ok: true });
    });
    ruta.get('/prueba/sin-esperar-dentro', PERMISO_DE_PRUEBA, (c) => {
      // Una escritura lanzada sin esperar antes de responder: no se confirma (auditor-fable, recomendación 2).
      ejecutorDe(c)
        .consultar("SELECT pg_sleep(0.2), labden.registrar_evento('prueba_consulta', NULL, NULL, '{}'::jsonb)")
        .catch((e: unknown) => erroresTardios.push(e));
      return c.json({ ok: true });
    });
    ruta.get('/prueba/sin-esperar', PERMISO_DE_PRUEBA, (c) => {
      const ejecutor = ejecutorDe(c);
      setTimeout(() => {
        ejecutor.consultar('SELECT 1').catch((e: unknown) => erroresTardios.push(e));
      }, 50);
      return c.json({ ok: true });
    });
    ruta.get('/prueba/tiempo', PERMISO_DE_PRUEBA, async (c) => {
      // Solo en esta transacción: el tiempo máximo de la cuenta baja a 300 ms y la petición se pasa (prueba 8).
      await ejecutorDe(c).consultar("SET LOCAL idle_in_transaction_session_timeout = '300ms'");
      await new Promise((ok) => setTimeout(ok, 1000));
      await ejecutorDe(c).consultar('SELECT 1');
      return c.json({ ok: true });
    });
  };

  const { app, despachador } = crearAplicacionApi(config, {
    grupo,
    aviso: o.aviso === undefined ? aviso : o.aviso,
    ...(o.despachador ? { despachador: o.despachador } : {}),
    salidaRegistro: { info: guardar, warn: guardar, error: guardar },
    rutasDePrueba,
    ...(o.entrePasos ? { entrePasos: o.entrePasos } : {}),
  });

  return {
    grupo,
    aviso,
    despachador,
    fetch: (peticion) => app.fetch(peticion),
    lineas,
    corridas,
    erroresTardios,
    async pedir(ruta, p = {}) {
      const metodo = p.metodo ?? 'GET';
      const cookies: string[] = [];
      const cabeceras: Record<string, string> = { ...p.cabeceras };
      if (p.cookieCruda !== undefined) cookies.push(p.cookieCruda);
      else if (p.token) cookies.push(`${NOMBRE_COOKIE_SESION}=${p.token}`);
      if (metodo !== 'GET') {
        // Atado a la cookie de sesión que viaja en la petición, como lo emite el servicio de inicio de sesión (T10).
        const enCruda =
          p.cookieCruda === undefined
            ? undefined
            : new RegExp(`${NOMBRE_COOKIE_SESION}=([^;]*)`).exec(p.cookieCruda)?.[1];
        const af = emitirTokenAntifalsificacion(secreto, {
          tokenDeSesion: p.cookieCruda === undefined ? p.token : enCruda,
        });
        cookies.push(`${NOMBRE_COOKIE_AF}=${af}`);
        cabeceras[NOMBRE_CABECERA_AF] = af;
        cabeceras['origin'] = ORIGEN;
      }
      if (cookies.length > 0) cabeceras['cookie'] = cookies.join('; ');
      return app.request(ruta, { method: metodo, headers: cabeceras });
    },
    async cerrar() {
      await grupo.end();
    },
  };
}
