// Comprobación de la conexión al arrancar (plan de P4, T8; prueba 9, la parte que no necesita base).
import { describe, expect, it } from 'vitest';
import { motivosDeConexionInsegura } from './grupo.ts';

const SANA = {
  cuenta: 'labden_app',
  rolsuper: false,
  rolbypassrls: false,
  transaccion: '30s',
  inactividad: '10s',
  bloqueo: '5s',
  parametros: '0',
  parametros_error: '0',
  pgaudit: null,
  cifrada: true,
};

describe('prueba 9: motivos para no arrancar (GEN-132, T8)', () => {
  it('T8 una conexión sana no tiene motivos', () => {
    expect(motivosDeConexionInsegura(SANA, false)).toEqual([]);
  });

  it.each([
    [{ cuenta: 'postgres' }, /no es de labden_app/],
    [{ rolsuper: true }, /superusuario/],
    [{ rolbypassrls: true }, /BYPASSRLS/],
    [{ transaccion: '0' }, /transaction_timeout/],
    [{ inactividad: '0' }, /idle_in_transaction_session_timeout/],
    [{ bloqueo: '0' }, /lock_timeout/],
    [{ parametros: '-1' }, /log_parameter_max_length no vale 0/],
    [{ parametros_error: '-1' }, /log_parameter_max_length_on_error/],
    [{ pgaudit: 'on' }, /pgaudit/],
    [{ cifrada: false }, /no va cifrada/],
    [{ cifrada: null }, /no va cifrada/],
  ])('T8 %o', (cambio, motivo) => {
    expect(motivosDeConexionInsegura({ ...SANA, ...cambio }, false).join('; ')).toMatch(motivo);
  });

  it('T8 en local no exige cifrado y pgaudit apagado no bloquea', () => {
    expect(motivosDeConexionInsegura({ ...SANA, cifrada: null, pgaudit: 'off' }, true)).toEqual([]);
  });
});
