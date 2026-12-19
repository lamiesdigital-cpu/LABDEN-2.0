// La aplicación arma el manejador central y la ruta de salud, no arranca sin sus secretos ni con una URL de base que no
// sirve (GEN-150; plan de P4, prueba 9 sin base), y una ruta pública no abre transacción (prueba 16).
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ErrorDeConfiguracion } from '@labden/config';
import { avisoPorConfiguracion, cargarConfiguracionApi, crearAplicacionApi } from './aplicacion.ts';
import type { GrupoDeConexiones } from './datos/con-sesion.ts';
import { avisoNoConfigurado } from './sesion/aviso-de-reutilizacion.ts';

const CLAVE = randomBytes(32).toString('base64url');
const ENTORNO = {
  LABDEN_ORIGEN: 'http://localhost:3000',
  LABDEN_SECRETO_ANTIFALSIFICACION: randomBytes(32).toString('base64url'),
  LABDEN_PUERTO: '4000',
  LABDEN_ENTORNO: 'local',
  LABDEN_BD_APP_URL: `postgres://labden_app:${CLAVE}@127.0.0.1:5432/labden`,
};

/** Un grupo que cuenta las conexiones pedidas y nunca entrega una. */
function grupoQueCuenta() {
  const grupo = {
    pedidas: 0,
    connect() {
      grupo.pedidas += 1;
      return Promise.reject(new Error('no debía pedirse una conexión'));
    },
  };
  return grupo satisfies GrupoDeConexiones;
}

describe('aplicación api', () => {
  it('GEN-150 responde la salud', async () => {
    const { app } = crearAplicacionApi(cargarConfiguracionApi(ENTORNO), {
      grupo: grupoQueCuenta(),
      aviso: avisoNoConfigurado,
    });
    const r = await app.request('/salud');
    expect(r.status).toBe(200);
  });

  it('GEN-150 no arranca sin el secreto antifalsificación', () => {
    const { LABDEN_SECRETO_ANTIFALSIFICACION: _quitado, ...sinSecreto } = ENTORNO;
    expect(() => cargarConfiguracionApi(sinSecreto)).toThrow(ErrorDeConfiguracion);
  });

  it('prueba 16: una ruta pública no abre transacción ni pide conexión', async () => {
    const grupo = grupoQueCuenta();
    const { app } = crearAplicacionApi(cargarConfiguracionApi(ENTORNO), { grupo, aviso: avisoNoConfigurado });
    const r = await app.request('/salud', { headers: { cookie: `__Host-labden-sesion=${'a'.repeat(43)}` } });
    expect(r.status).toBe(200);
    expect(grupo.pedidas).toBe(0);
  });
});

describe('T3: el token se comprueba antes de ir a la base', () => {
  it('GEN-016 un token con otra forma responde 401 sin pedir conexión; uno con la forma correcta sí la pide', async () => {
    const grupo = grupoQueCuenta();
    const { app } = crearAplicacionApi(cargarConfiguracionApi(ENTORNO), {
      grupo,
      aviso: avisoNoConfigurado,
      rutasDePrueba: (ruta) => {
        ruta.get('/con-permiso', 'gestionar_equipo', (c) => c.json({ ok: true }));
      },
    });
    for (const malo of ['corto', `${'a'.repeat(42)}!`, 'a'.repeat(44)]) {
      const r = await app.request('/con-permiso', { headers: { cookie: `__Host-labden-sesion=${malo}` } });
      expect(r.status).toBe(401);
    }
    expect(grupo.pedidas).toBe(0);
    const bueno = await app.request('/con-permiso', { headers: { cookie: `__Host-labden-sesion=${'a'.repeat(43)}` } });
    expect(bueno.status).toBe(503);
    expect(grupo.pedidas).toBe(1);
  });
});

describe('T10: el arranque nunca monta rutas de prueba', () => {
  it('arranque.ts no usa rutasDePrueba ni entrePasos', () => {
    const fuente = readFileSync(new URL('./arranque.ts', import.meta.url), 'utf8');
    expect(fuente).not.toMatch(/rutasDePrueba|entrePasos/);
    expect(fuente).toMatch(/comprobarConexion\(/);
  });
});

describe('prueba 9 (sin base): la API se niega a arrancar con una URL de base que no sirve (GEN-132, GEN-150, T8)', () => {
  const conUrl = (url: string | undefined) => ({ ...ENTORNO, LABDEN_BD_APP_URL: url });
  const local = (q: string) => `postgres://labden_app:${CLAVE}@127.0.0.1:5432/labden${q}`;

  it('GEN-150 sin LABDEN_BD_APP_URL', () => {
    expect(() => cargarConfiguracionApi(conUrl(undefined))).toThrow(ErrorDeConfiguracion);
  });

  it('GEN-132 con otra cuenta en la URL', () => {
    expect(() => cargarConfiguracionApi(conUrl(`postgres://labden_dueno:${CLAVE}@127.0.0.1:5432/labden`))).toThrow(
      /la cuenta debe ser labden_app/,
    );
  });

  it.each(['?sslmode=disable', '?sslmode=verify-full', '?host=otro', '?hostaddr=10.0.0.1', '?options=-c%20x%3Dy'])(
    'T8 con %s en la URL (pisaría el TLS o los ajustes de la cuenta)',
    (q) => {
      expect(() => cargarConfiguracionApi(conUrl(local(q)))).toThrow(ErrorDeConfiguracion);
    },
  );

  it('GEN-150 una clave con un escape % mal formado da un error de configuración', () => {
    expect(() => cargarConfiguracionApi(conUrl('postgres://labden_app:ab%zz@127.0.0.1:5432/labden'))).toThrow(
      ErrorDeConfiguracion,
    );
  });

  it('GEN-150 el mensaje no repite la clave', () => {
    try {
      cargarConfiguracionApi(conUrl(local('?sslmode=disable')));
      expect.unreachable();
    } catch (e) {
      expect((e as Error).message).not.toContain(CLAVE);
    }
  });

  it('T8 fuera de local exige la CA y arma TLS verificado', async () => {
    const { opcionesDelGrupo } = await import('./datos/grupo.ts');
    const remota = `postgres://labden_app:${CLAVE}@10.1.2.3:5432/labden`;
    const fuera = cargarConfiguracionApi({ ...ENTORNO, LABDEN_ENTORNO: undefined, LABDEN_BD_APP_URL: remota });
    expect(fuera.local).toBe(false);
    expect(() => opcionesDelGrupo({ url: remota, local: false })).toThrow(/LABDEN_BD_CA/);
    const o = opcionesDelGrupo({ url: remota, local: false, ca: 'PEM' });
    expect(o.ssl).toEqual({ rejectUnauthorized: true, ca: 'PEM', servername: '10.1.2.3' });
    expect(o).not.toHaveProperty('connectionString');
    expect(opcionesDelGrupo({ url: local(''), local: true }).ssl).toBe(false);
  });
});

// Prueba 43 en la API (plan de P5; ADR-0008 §3.1): la clave compartida del aviso solo vale en local, y sin URL o sin
// clave no hay camino rápido (los avisos van solo por la bandeja).
describe('prueba 43: la clave compartida del aviso solo en local', () => {
  const INTERNA = randomBytes(32).toString('base64url');
  const FUERA = {
    LABDEN_ORIGEN: 'https://labden.test',
    LABDEN_SECRETO_ANTIFALSIFICACION: randomBytes(32).toString('base64url'),
    LABDEN_BD_APP_URL: `postgres://labden_app:${CLAVE}@bd.labden.test:5432/labden`,
    LABDEN_BD_CA: '-----BEGIN CERTIFICATE-----',
    LABDEN_AUTH_INTERNO_URL: 'https://auth.interno.labden.test',
  };

  it('fuera de local no arranca con la clave compartida', () => {
    expect(() => cargarConfiguracionApi({ ...FUERA, LABDEN_INTERNO_CLAVE: INTERNA })).toThrow(/LABDEN_INTERNO_CLAVE/);
  });

  it('en local con URL y clave hay camino rápido; sin alguna de las dos, o fuera de local, no', () => {
    const conTodo = { ...ENTORNO, LABDEN_AUTH_INTERNO_URL: 'http://127.0.0.1:4100', LABDEN_INTERNO_CLAVE: INTERNA };
    expect(avisoPorConfiguracion(cargarConfiguracionApi(conTodo))).not.toBeNull();
    const { LABDEN_INTERNO_CLAVE: _c, ...sinClave } = conTodo;
    expect(avisoPorConfiguracion(cargarConfiguracionApi(sinClave))).toBeNull();
    const { LABDEN_AUTH_INTERNO_URL: _u, ...sinUrl } = conTodo;
    expect(avisoPorConfiguracion(cargarConfiguracionApi(sinUrl))).toBeNull();
    expect(avisoPorConfiguracion(cargarConfiguracionApi(FUERA))).toBeNull();
  });
});
