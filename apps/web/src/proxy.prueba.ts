// ADR-0007: política de contenido con un nonce nuevo por respuesta y las demás cabeceras (GEN-133).
import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from './proxy.ts';

function pedir() {
  return proxy(new NextRequest('http://localhost:3000/'));
}

describe('proxy de las pantallas', () => {
  it('pone la política de contenido estricta con nonce y strict-dynamic', () => {
    const csp = pedir().headers.get('content-security-policy') ?? '';
    expect(csp).toMatch(/script-src 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
    for (const d of ["object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'self'"]) {
      expect(csp).toContain(d);
    }
    expect(csp).not.toContain('unsafe-inline');
  });

  it('usa un nonce distinto en cada respuesta', () => {
    const nonce = (r: Response) => /'nonce-([^']+)'/.exec(r.headers.get('content-security-policy') ?? '')?.[1];
    expect(nonce(pedir())).not.toBe(nonce(pedir()));
  });

  it('pone las demás cabeceras de ADR-0007', () => {
    const h = pedir().headers;
    expect(h.get('cache-control')).toBe('no-store');
    expect(h.get('x-content-type-options')).toBe('nosniff');
    expect(h.get('referrer-policy')).toBe('no-referrer');
    expect(h.get('strict-transport-security')).toBe('max-age=31536000');
  });
});
