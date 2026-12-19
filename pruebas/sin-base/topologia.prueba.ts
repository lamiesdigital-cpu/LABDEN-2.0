// Topología local (plan de P5, sección 7; ADR-0008 §5). Prueba 50 (parte sin base): el reenvío de Next.js manda
// `/auth/*` y `/api/*` a sus servicios conservando el prefijo y ningún origen cubre `/interno/*` (la parte con base,
// `/auth/interno/reutilizacion` → 404, está en `pruebas/con-base/auth/interno.prueba.ts`). Prueba 51: el servicio de
// inicio de sesión no está detrás de Next.js: responde `/auth/*` por sí mismo y no importa nada de `apps/web` ni de Next.
import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cargarConfiguracionAuth, crearAplicacionAuth } from '../../apps/auth/src/aplicacion.ts';

const RAIZ = join(import.meta.dirname, '..', '..');

/** El patrón de Next.js (`/x/:path*`) como expresión regular, para preguntar qué rutas cubre. */
const patron = (origen: string) =>
  new RegExp(
    `^${origen
      .split('/:path*')
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:[a-z]+/gi, '[^/]+'))
      .join('(?:/.*)?')}$`,
  );

interface Reenvio {
  source: string;
  destination: string;
}

/**
 * La configuración de Next.js, cargada por una ruta que el compilador no sigue: importarla con tipos metería los tipos
 * globales de Next.js (que exigen `NODE_ENV`) en el resto de las pruebas.
 */
async function reenvios(): Promise<Reenvio[]> {
  const ruta: string = join(RAIZ, 'apps', 'web', 'next.config.ts');
  const modulo = (await import(ruta)) as { default: { rewrites?: () => Promise<unknown> } };
  const r = (await modulo.default.rewrites?.()) as
    Reenvio[] | { beforeFiles: Reenvio[]; afterFiles: Reenvio[]; fallback: Reenvio[] } | undefined;
  if (r === undefined) return [];
  return Array.isArray(r) ? r : [...r.beforeFiles, ...r.afterFiles, ...r.fallback];
}

describe('prueba 50: el reenvío del navegador no alcanza la ruta interna (ADR-0008 §5)', () => {
  it('reenvía /auth/* y /api/* a sus servicios locales conservando el prefijo, y nada más', async () => {
    expect(await reenvios()).toEqual([
      { source: '/auth/:path*', destination: 'http://127.0.0.1:4100/auth/:path*' },
      { source: '/api/:path*', destination: 'http://127.0.0.1:4000/api/:path*' },
    ]);
  });

  it('en el build de producción no reenvía nada (revisor-seguridad y revisor-spec, ronda 1)', async () => {
    const antes = process.env['NODE_ENV'];
    process.env['NODE_ENV'] = 'production';
    try {
      expect(await reenvios()).toEqual([]);
    } finally {
      if (antes === undefined) delete process.env['NODE_ENV'];
      else process.env['NODE_ENV'] = antes;
    }
  });

  it('ningún origen del reenvío cubre /interno/…', async () => {
    const origenes = (await reenvios()).map((r) => r.source);
    for (const ruta of ['/interno/reutilizacion', '/interno', '/interno/x/y']) {
      expect(origenes.filter((o) => patron(o).test(ruta))).toEqual([]);
    }
    // Control: el patrón sí reconoce lo que debe cubrir.
    expect(origenes.filter((o) => patron(o).test('/auth/entrar'))).toEqual(['/auth/:path*']);
  });
});

describe('prueba 51: apps/auth no está detrás de Next.js (ADR-0008 §5)', () => {
  it('responde /auth/* por sí mismo', async () => {
    const app = crearAplicacionAuth(
      cargarConfiguracionAuth({
        LABDEN_ENTORNO: 'local',
        LABDEN_ORIGEN: 'http://localhost:3000',
        LABDEN_SECRETO_ANTIFALSIFICACION: randomBytes(32).toString('base64url'),
        LABDEN_SECRETO_FRENO: randomBytes(32).toString('base64url'),
        LABDEN_BD_AUTH_URL: 'postgres://labden_auth:clave@127.0.0.1:5432/labden',
        LABDEN_SALTOS_CONFIABLES: '0',
      }),
    );
    const r = await app.request('/auth/antifalsificacion');
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ token: expect.any(String) as unknown });
  });

  it('ningún archivo de apps/auth importa de apps/web ni de next', () => {
    const encontrados: string[] = [];
    const recorrer = (dir: string) => {
      for (const nombre of readdirSync(dir)) {
        if (nombre === 'node_modules' || nombre === 'dist' || nombre.startsWith('.')) continue;
        const ruta = join(dir, nombre);
        if (statSync(ruta).isDirectory()) recorrer(ruta);
        else if (/\.(ts|tsx|js|mjs|cjs|json)$/.test(nombre)) {
          const texto = readFileSync(ruta, 'utf8');
          if (/apps\/web|@labden\/web|['"]next(?:\/[^'"]*)?['"]/.test(texto)) encontrados.push(relative(RAIZ, ruta));
        }
      }
    };
    recorrer(join(RAIZ, 'apps', 'auth'));
    expect(encontrados).toEqual([]);
  });
});
