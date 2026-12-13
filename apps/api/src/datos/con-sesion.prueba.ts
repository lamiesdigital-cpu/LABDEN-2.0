// El envoltorio sin base (plan de P4, T1 y T2; prueba 22, la parte de la conexión): el token va como parámetro, el
// ejecutor lanza fuera de su transacción y la conexión se destruye si falla el COMMIT o el ROLLBACK.
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { conSesion, ErrorEjecutorCerrado, type GrupoDeConexiones } from './con-sesion.ts';

function grupoFalso(falla: { commit?: boolean; rollback?: boolean; abortada?: boolean } = {}) {
  const consultas: { texto: string; valores: unknown }[] = [];
  const liberaciones: unknown[] = [];
  const cliente = {
    query(texto: string, valores?: unknown) {
      consultas.push({ texto, valores });
      if (texto === 'COMMIT' && falla.commit) return Promise.reject(new Error('commit'));
      if (texto === 'ROLLBACK' && falla.rollback) return Promise.reject(new Error('rollback'));
      return Promise.resolve({ rows: [], command: texto === 'COMMIT' && falla.abortada ? 'ROLLBACK' : texto });
    },
    on: () => undefined,
    removeListener: () => undefined,
    release(destruir?: unknown) {
      liberaciones.push(destruir);
    },
  } as unknown as pg.PoolClient;
  const grupo: GrupoDeConexiones = { connect: () => Promise.resolve(cliente) };
  return { grupo, consultas, liberaciones };
}

describe('envoltorio conSesion (T1, T2)', () => {
  it('ADR-0002 C1 fija el token como parámetro de set_config(…, true) y nunca en el texto', async () => {
    const f = grupoFalso();
    await conSesion(f.grupo, 'token-secreto', (ej) => ej.consultar('SELECT 1'));
    expect(f.consultas.map((c) => c.texto)).toEqual([
      'BEGIN',
      "SELECT set_config('app.sesion', $1, true)",
      'SELECT 1',
      'COMMIT',
    ]);
    expect(f.consultas[1]?.valores).toEqual(['token-secreto']);
    expect(f.consultas.some((c) => c.texto.includes('token-secreto'))).toBe(false);
    expect(f.liberaciones).toEqual([undefined]);
  });

  it('T1 deshace si el trabajo lanza o si no debe confirmar', async () => {
    const f = grupoFalso();
    await expect(conSesion(f.grupo, 't', () => Promise.reject(new Error('x')))).rejects.toThrow('x');
    await conSesion(
      f.grupo,
      't',
      () => Promise.resolve(1),
      () => false,
    );
    expect(f.consultas.filter((c) => c.texto === 'ROLLBACK')).toHaveLength(2);
    expect(f.consultas.some((c) => c.texto === 'COMMIT')).toBe(false);
  });

  it('prueba 22: el ejecutor lanza si se usa después de cerrar la transacción', async () => {
    const f = grupoFalso();
    let guardado: Parameters<Parameters<typeof conSesion>[2]>[0] | undefined;
    await conSesion(f.grupo, 't', (ej) => {
      guardado = ej;
      return Promise.resolve();
    });
    await expect(guardado?.consultar('SELECT 1')).rejects.toBeInstanceOf(ErrorEjecutorCerrado);
    expect(f.consultas.at(-1)?.texto).toBe('COMMIT');
  });

  it('prueba 22: si falla el COMMIT, el error sigue y la conexión se destruye', async () => {
    const f = grupoFalso({ commit: true });
    await expect(conSesion(f.grupo, 't', () => Promise.resolve())).rejects.toThrow('commit');
    expect(f.liberaciones).toEqual([true]);
  });

  it('T1 un COMMIT que el servidor convierte en ROLLBACK (transacción abortada) es un error', async () => {
    const f = grupoFalso({ abortada: true });
    await expect(conSesion(f.grupo, 't', () => Promise.resolve())).rejects.toThrow(/abortada/);
    expect(f.liberaciones).toEqual([true]);
  });

  it('prueba 22: si falla el ROLLBACK, el error original sigue y la conexión se destruye', async () => {
    const f = grupoFalso({ rollback: true });
    await expect(conSesion(f.grupo, 't', () => Promise.reject(new Error('original')))).rejects.toThrow('original');
    expect(f.liberaciones).toEqual([true]);
  });
});
