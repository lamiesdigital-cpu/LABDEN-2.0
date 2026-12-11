// Preparación única por corrida (plan de P3, 5.4, Q21): las cuentas del clúster se crean una sola vez y se migran dos
// bases plantilla, una vacía (cuentas, permisos de base y esquema, sin migraciones) y otra migrada. Cada archivo de
// prueba clona la que necesita con CREATE DATABASE … TEMPLATE, que es rápido.
import pg from 'pg';
import { CARPETA_MIGRACIONES } from '../../../db/instalar.ts';
import { aplicarMigraciones } from '../../../db/ejecutor.ts';
import { crearRoles, prepararBase } from '../../../db/roles.ts';
import { entornoDePrueba, PLANTILLA_MIGRADA, PLANTILLA_VACIA, urlDeAdmin, urlDeCuenta } from './entorno.ts';
import { ESQUEMA_PRUEBA_ADMIN, ESQUEMA_PRUEBA_DUENO } from './esquema-prueba.ts';

async function conectar(url: string): Promise<pg.Client> {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  return c;
}

export default async function preparar(): Promise<void> {
  const e = entornoDePrueba();
  const raiz = await conectar(e.adminUrl);
  try {
    await crearRoles(raiz, e.claves);
    await raiz.query(`CREATE DATABASE ${PLANTILLA_VACIA}`);
  } finally {
    await raiz.end();
  }
  const vacia = await conectar(urlDeAdmin(e, PLANTILLA_VACIA));
  try {
    await prepararBase(vacia);
  } finally {
    await vacia.end();
  }
  const raiz2 = await conectar(e.adminUrl);
  try {
    await raiz2.query(`CREATE DATABASE ${PLANTILLA_MIGRADA} TEMPLATE ${PLANTILLA_VACIA}`);
  } finally {
    await raiz2.end();
  }
  const migrada = await conectar(urlDeAdmin(e, PLANTILLA_MIGRADA));
  try {
    await prepararBase(migrada);
    const dueno = await conectar(urlDeCuenta(e, 'labden_dueno', PLANTILLA_MIGRADA));
    try {
      await aplicarMigraciones(dueno, CARPETA_MIGRACIONES);
      await migrada.query(ESQUEMA_PRUEBA_ADMIN);
      await dueno.query(ESQUEMA_PRUEBA_DUENO);
    } finally {
      await dueno.end();
    }
  } finally {
    await migrada.end();
  }
}
