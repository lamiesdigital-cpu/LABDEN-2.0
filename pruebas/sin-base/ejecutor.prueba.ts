// Ejecutor de migraciones, parte pura (plan de P3, 5.1): nombres, números consecutivos, suma de comprobación,
// inmutabilidad de lo ya aplicado y rechazo de transacciones propias. Sin base: corre en cada PR.
import { describe, expect, it } from 'vitest';
import {
  ErrorDeMigraciones,
  pendientes,
  rechazarTransaccionPropia,
  sumaSha256,
  validarNombres,
  type ArchivoMigracion,
} from '../../db/ejecutor.ts';

function archivo(numero: number, nombre: string, sql: string): ArchivoMigracion {
  return {
    numero,
    nombre,
    archivo: `${String(numero).padStart(4, '0')}_${nombre}.sql`,
    sql,
    suma: sumaSha256(sql),
  };
}

describe('validarNombres', () => {
  it('acepta nombres consecutivos desde 0001 y los ordena por número', () => {
    const r = validarNombres(['0002_b.sql', '0001_a.sql', '0003_c_d.sql']);
    expect(r.map((m) => m.numero)).toEqual([1, 2, 3]);
    expect(r.map((m) => m.nombre)).toEqual(['a', 'b', 'c_d']);
  });

  it.each([
    ['mayúsculas', '0001_Cuentas.sql'],
    ['tres dígitos', '001_cuentas.sql'],
    ['guion medio en vez de bajo', '0001-cuentas.sql'],
    ['otra extensión', '0001_cuentas.txt'],
    ['sin tema', '0001_.sql'],
    ['espacios', '0001_mi tema.sql'],
  ])('rechaza un nombre con %s', (_caso, nombre) => {
    expect(() => validarNombres([nombre])).toThrow(ErrorDeMigraciones);
  });

  it('rechaza un hueco, un repetido y una serie que no empieza en 0001', () => {
    expect(() => validarNombres(['0001_a.sql', '0003_c.sql'])).toThrow(/hueco|consecutiv/);
    expect(() => validarNombres(['0001_a.sql', '0001_b.sql'])).toThrow(/repetid/);
    expect(() => validarNombres(['0002_a.sql'])).toThrow(/0001/);
  });
});

describe('sumaSha256', () => {
  it('es estable y distingue cualquier cambio', () => {
    expect(sumaSha256('select 1;')).toBe(sumaSha256('select 1;'));
    expect(sumaSha256('select 1;')).not.toBe(sumaSha256('select 1; '));
    expect(sumaSha256('')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('pendientes', () => {
  const a = archivo(1, 'a', 'create table x();');
  const b = archivo(2, 'b', 'create table y();');
  const c = archivo(3, 'c', 'create table z();');

  it('sin nada aplicado, todas son pendientes', () => {
    expect(pendientes([a, b], []).map((m) => m.numero)).toEqual([1, 2]);
  });

  it('una segunda corrida no deja nada pendiente', () => {
    const aplicadas = [a, b].map((m) => ({ numero: m.numero, nombre: m.nombre, suma_sha256: m.suma }));
    expect(pendientes([a, b], aplicadas)).toEqual([]);
  });

  it('aplica solo las que faltan', () => {
    const aplicadas = [{ numero: 1, nombre: 'a', suma_sha256: a.suma }];
    expect(pendientes([a, b, c], aplicadas).map((m) => m.numero)).toEqual([2, 3]);
  });

  it('se detiene si un archivo ya aplicado cambió (inmutabilidad), sin mostrar el SQL', () => {
    const aplicadas = [{ numero: 1, nombre: 'a', suma_sha256: sumaSha256('otro contenido') }];
    const dicho = () => pendientes([a, b], aplicadas);
    expect(dicho).toThrow(ErrorDeMigraciones);
    expect(dicho).toThrow(/0001/);
    expect(dicho).not.toThrow(/create table/);
  });

  it('se detiene si falta el archivo de una migración registrada', () => {
    const aplicadas = [a, b].map((m) => ({ numero: m.numero, nombre: m.nombre, suma_sha256: m.suma }));
    expect(() => pendientes([a], aplicadas)).toThrow(/Falta el archivo/);
  });

  it('se detiene si aparece un archivo con número menor que el último aplicado', () => {
    // 0002 ya aplicada, 0001 nunca se registró y ahora aparece: fuera de orden.
    const aplicadas = [{ numero: 2, nombre: 'b', suma_sha256: b.suma }];
    expect(() => pendientes([a, b], aplicadas)).toThrow(/orden/);
  });

  it('se detiene si el nombre registrado no coincide con el del archivo', () => {
    const aplicadas = [{ numero: 1, nombre: 'renombrada', suma_sha256: a.suma }];
    expect(() => pendientes([a], aplicadas)).toThrow(/nombre/);
  });
});

describe('rechazarTransaccionPropia', () => {
  it.each(['BEGIN;', 'begin', 'COMMIT;', 'ROLLBACK;', 'START TRANSACTION;', 'END;'])(
    'rechaza una migración que trae %s',
    (sentencia) => {
      expect(() => {
        rechazarTransaccionPropia('0001_a.sql', `create table x();\n${sentencia}\n`);
      }).toThrow(ErrorDeMigraciones);
    },
  );

  it('deja pasar SQL normal y las palabras dentro de otras sentencias', () => {
    expect(() => {
      rechazarTransaccionPropia(
        '0001_a.sql',
        "create table x();\n-- begin de nada\nselect 'commit';\nSET LOCAL ROLE a;",
      );
    }).not.toThrow();
  });

  it('deja pasar un BEGIN … END de PL/pgSQL dentro de un cuerpo entre signos de dólar', () => {
    const sql = 'CREATE FUNCTION f() RETURNS int LANGUAGE plpgsql AS $$\nBEGIN\n  RETURN 1;\nEND $$;\nSELECT 1;';
    expect(() => {
      rechazarTransaccionPropia('0001_a.sql', sql);
    }).not.toThrow();
    expect(() => {
      rechazarTransaccionPropia('0001_a.sql', `${sql}\nCOMMIT;`);
    }).toThrow(ErrorDeMigraciones);
  });

  it('rechaza CREATE INDEX CONCURRENTLY, que no cabe en una transacción', () => {
    expect(() => {
      rechazarTransaccionPropia('0001_a.sql', 'CREATE INDEX CONCURRENTLY i ON t (c);');
    }).toThrow(ErrorDeMigraciones);
  });
});
