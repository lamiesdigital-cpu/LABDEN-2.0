// Entorno de las pruebas con base: lo que entrega el arnés aislado (scripts/arnes-aislado.mjs) y nada más. Sin el arnés
// no hay base y la prueba falla; nunca se omite.
import { CUENTAS_DE_SERVICIO, urlComo, type ClavesDeCuentas } from '../../../db/entorno.ts';

export interface EntornoDePrueba {
  /** Conexión de administración del contenedor desechable (superusuario del arnés). */
  adminUrl: string;
  contenedor: string;
  claves: ClavesDeCuentas;
}

function exigir(nombre: string): string {
  const v = process.env[nombre];
  if (!v) throw new Error(`Falta ${nombre}: las pruebas con base corren con npm run pruebas:base (arnés aislado).`);
  return v;
}

export function entornoDePrueba(): EntornoDePrueba {
  return {
    adminUrl: exigir('LABDEN_BD_PRUEBA_URL'),
    contenedor: exigir('LABDEN_BD_PRUEBA_CONTENEDOR'),
    claves: {
      labden_dueno: exigir('LABDEN_CLAVE_DUENO'),
      labden_app: exigir('LABDEN_CLAVE_APP'),
      labden_auth: exigir('LABDEN_CLAVE_AUTH'),
      labden_respaldo: exigir('LABDEN_CLAVE_RESPALDO'),
    },
  };
}

export type Cuenta = (typeof CUENTAS_DE_SERVICIO)[number];

export function urlDeCuenta(e: EntornoDePrueba, cuenta: Exclude<Cuenta, 'labden_funciones'>, base: string): string {
  return urlComo(e.adminUrl, cuenta, e.claves[cuenta], base);
}

export function urlDeAdmin(e: EntornoDePrueba, base: string): string {
  const u = new URL(e.adminUrl);
  u.pathname = `/${base}`;
  return u.toString();
}

/** Bases plantilla que crea `global.ts` una sola vez por corrida. */
export const PLANTILLA_VACIA = 'labden_plantilla_vacia';
export const PLANTILLA_MIGRADA = 'labden_plantilla_migrada';
