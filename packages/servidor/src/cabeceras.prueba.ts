import { randomBytes } from 'node:crypto';
// Cabeceras de ADR-0007 en todo tipo de respuesta (GEN-133).
import { describe, expect, it } from 'vitest';
import { crearAplicacion } from './index.ts';

const nada = () => undefined;
const { app, ruta } = crearAplicacion({
  modulo: 'PRUEBA',
  origenPermitido: 'http://localhost:3000',
  secretoAntifalsificacion: randomBytes(32).toString('base64url'),
  salidaRegistro: { info: nada, warn: nada, error: nada },
});
ruta.get('/rompe', 'publica', () => {
  throw new Error('x');
});

describe('cabeceras de seguridad (ADR-0007)', () => {
  it.each([
    ['éxito', '/salud', 200],
    ['no encontrado', '/no-existe', 404],
    ['error', '/rompe', 500],
  ])('en una respuesta de %s', async (_nombre, camino, status) => {
    const r = await app.request(camino);
    expect(r.status).toBe(status);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('referrer-policy')).toBe('no-referrer');
    expect(r.headers.get('strict-transport-security')).toBe('max-age=31536000');
    const csp = r.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });
});
