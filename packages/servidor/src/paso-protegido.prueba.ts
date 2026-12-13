// Paso protegido del registro de permisos (plan de P4, T1): recibe los permisos de la petición, las rutas públicas no
// pasan por él y una ruta no declarada se niega antes de mirarlo.
import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { crearAplicacion } from './aplicacion.ts';
import type { PasoProtegido } from './permisos.ts';

function armar(paso: PasoProtegido) {
  const { app, ruta } = crearAplicacion({
    modulo: 'PRUEBA',
    origenPermitido: 'http://localhost:3000',
    secretoAntifalsificacion: randomBytes(32).toString('base64url'),
    pasoProtegido: paso,
    salidaRegistro: { info: () => undefined, warn: () => undefined, error: () => undefined },
  });
  return { app, ruta };
}

describe('paso protegido (T1)', () => {
  it('GEN-015 recibe el permiso de la ruta y decide; las públicas no pasan por él', async () => {
    const vistos: (readonly string[])[] = [];
    const { app, ruta } = armar(async (_c, permisos, siguiente) => {
      vistos.push(permisos);
      await siguiente();
    });
    ruta.get('/x', 'gestionar_equipo', (c) => c.json({ ok: true }));
    expect((await app.request('/x')).status).toBe(200);
    expect((await app.request('/salud')).status).toBe(200);
    expect(vistos).toEqual([['gestionar_equipo']]);
  });

  it('GEN-015 una ruta no declarada responde 403 sin llamar al paso', async () => {
    let llamado = false;
    const { app } = armar(async (_c, _p, siguiente) => {
      llamado = true;
      await siguiente();
    });
    app.get('/suelta', (c) => c.json({ ok: true }));
    expect((await app.request('/suelta')).status).toBe(403);
    expect(llamado).toBe(false);
  });
});
