// Prueba trivial con base (plan de los cimientos, P1): comprueba que el arnés levanta PostgreSQL 18 y que el CI
// completo instala y corre. Sin la base, falla (nunca se omite).
import { describe, expect, it } from 'vitest';
import pg from 'pg';

describe('arnés con base', () => {
  it('se conecta a un PostgreSQL 18 desechable', async () => {
    const url = process.env['LABDEN_BD_PRUEBA_URL'];
    if (!url) throw new Error('Falta LABDEN_BD_PRUEBA_URL: corre con npm run pruebas:base.');
    const cliente = new pg.Client({ connectionString: url });
    await cliente.connect();
    try {
      const r = await cliente.query<{ version: string }>('select version() as version');
      expect(r.rows[0]?.version).toMatch(/^PostgreSQL 18\./);
    } finally {
      await cliente.end();
    }
  });
});
