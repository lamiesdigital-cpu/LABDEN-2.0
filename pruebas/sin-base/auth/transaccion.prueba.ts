// `conConexion` destruye la conexión si el trabajo lanza (ronda 1 de revisión de P5a, 2026-12-14): la purga toma un
// candado de sesión y, si soltarlo falla, la conexión no puede volver al grupo con el candado puesto (T9).
import { describe, expect, it } from 'vitest';
import type pg from 'pg';
import { conConexion, type GrupoDeConexiones } from '../../../apps/auth/src/datos/transaccion.ts';

function grupoFalso() {
  const liberadas: (boolean | undefined)[] = [];
  const cliente = {
    query: () => Promise.reject(new Error('falla de la base')),
    on: () => cliente,
    removeListener: () => cliente,
    release: (destruir?: boolean) => {
      liberadas.push(destruir);
    },
  };
  const grupo: GrupoDeConexiones = { connect: () => Promise.resolve(cliente as unknown as pg.PoolClient) };
  return { grupo, liberadas };
}

describe('conConexion (T9)', () => {
  it('T9 si el trabajo lanza, la conexión se destruye en vez de volver al grupo', async () => {
    const { grupo, liberadas } = grupoFalso();
    await expect(conConexion(grupo, (e) => e.consultar('SELECT pg_advisory_unlock(1)'))).rejects.toThrow();
    expect(liberadas).toEqual([true]);
  });

  it('T9 si el trabajo termina bien, la conexión vuelve al grupo', async () => {
    const { grupo, liberadas } = grupoFalso();
    await expect(conConexion(grupo, () => Promise.resolve(1))).resolves.toBe(1);
    expect(liberadas).toEqual([undefined]);
  });
});
