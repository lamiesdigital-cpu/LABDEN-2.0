// Semillas de desarrollo (plan de P3, 8.4; AGENTS.md §4, «los ejemplos viven en las semillas»): dos laboratorios de
// prueba con sus 7 roles de partida, su titular del permiso protegido, su contacto de rescate y su equipo, y un operador.
// Sin datos reales y sin contraseñas: cada persona entra con el enlace de recuperación (P5). Corre solo en local
// (`LABDEN_ENTORNO=local` y la base en esta máquina, el criterio de ADR-0008 sección 3.1) y con la conexión de
// administración de la base local, que se salta la seguridad por filas solo para sembrar. No corre dos veces.
// Uso: LABDEN_ENTORNO=local LABDEN_BD_ADMIN_URL=… node db/semillas/sembrar.ts (después de `npm run bd:instalar`).
import pg from 'pg';
import { motivoNoLocal } from '../entorno.ts';

const ZONA = 'America/Mexico_City';

interface Persona {
  correo: string;
  nombre: string;
  /** Claves de la plantilla de roles (`plantilla_roles.clave`). */
  roles: string[];
  titular?: boolean;
}

interface Laboratorio {
  nombre: string;
  rescate: { correo: string; telefono: string };
  personas: Persona[];
}

export const OPERADOR_DE_EJEMPLO = { correo: 'operador@ejemplo.test', nombre: 'Operador de ejemplo' };

export const LABORATORIOS_DE_EJEMPLO: Laboratorio[] = [
  {
    nombre: 'Laboratorio de ejemplo Norte',
    rescate: { correo: 'rescate.norte@ejemplo.test', telefono: '5500000001' },
    personas: [
      { correo: 'nora@ejemplo.test', nombre: 'Nora (titular)', roles: ['administrador'], titular: true },
      { correo: 'nestor@ejemplo.test', nombre: 'Néstor', roles: ['recepcion'] },
      { correo: 'dalia@ejemplo.test', nombre: 'Dalia', roles: ['produccion'] },
    ],
  },
  {
    nombre: 'Laboratorio de ejemplo Sur',
    rescate: { correo: 'rescate.sur@ejemplo.test', telefono: '5500000002' },
    personas: [
      { correo: 'sara@ejemplo.test', nombre: 'Sara (titular)', roles: ['administrador'], titular: true },
      { correo: 'saul@ejemplo.test', nombre: 'Saúl', roles: ['gerente'] },
      // Dalia trabaja en los dos: cada laboratorio la ve solo con su propia relación (GEN-006).
      { correo: 'dalia@ejemplo.test', nombre: 'Dalia', roles: ['recepcion_aprobacion'] },
    ],
  },
];

export function exigirSemillasLocales(entorno: Record<string, string | undefined>, urlBase: string): void {
  const motivo = motivoNoLocal(entorno, urlBase);
  if (motivo !== null) throw new Error(`Las semillas solo corren en local: ${motivo}.`);
}

async function cuenta(admin: pg.Client, correo: string, nombre: string): Promise<string> {
  const r = await admin.query<{ id: string }>(
    `INSERT INTO labden.cuentas (correo, nombre) VALUES ($1, $2)
     ON CONFLICT ON CONSTRAINT cuentas_correo_unico DO UPDATE SET nombre = labden.cuentas.nombre RETURNING id`,
    [correo, nombre],
  );
  const id = r.rows[0]?.id;
  if (!id) throw new Error('no se pudo crear la cuenta de ejemplo');
  return id;
}

/** Siembra con la conexión de administración, en una sola transacción. Se niega si la base ya tiene laboratorios. */
export async function sembrarDesarrollo(admin: pg.Client): Promise<void> {
  await admin.query('BEGIN');
  try {
    const hay = await admin.query('SELECT 1 FROM labden.laboratorios LIMIT 1');
    if (hay.rowCount) throw new Error('la base ya tiene laboratorios: las semillas solo corren sobre una base nueva');

    const operador = await cuenta(admin, OPERADOR_DE_EJEMPLO.correo, OPERADOR_DE_EJEMPLO.nombre);
    await admin.query('INSERT INTO labden.operadores (persona_id) VALUES ($1)', [operador]);

    for (const lab of LABORATORIOS_DE_EJEMPLO) {
      const l = await admin.query<{ id: string }>(
        'INSERT INTO labden.laboratorios (nombre, zona_horaria, creado_por) VALUES ($1, $2, $3) RETURNING id',
        [lab.nombre, ZONA, operador],
      );
      const laboratorio = l.rows[0]?.id;
      if (!laboratorio) throw new Error('no se pudo crear el laboratorio de ejemplo');
      await admin.query('INSERT INTO labden.contactos_rescate (laboratorio_id, correo, telefono) VALUES ($1, $2, $3)', [
        laboratorio,
        lab.rescate.correo,
        lab.rescate.telefono,
      ]);
      await admin.query('SELECT labden.instanciar_roles_de_partida($1)', [laboratorio]);

      for (const p of lab.personas) {
        const persona = await cuenta(admin, p.correo, p.nombre);
        const rel = await admin.query<{ id: string }>(
          `INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre)
           VALUES ($1, $2, 'personal', $3) RETURNING id`,
          [laboratorio, persona, p.nombre],
        );
        const relacion = rel.rows[0]?.id;
        if (!relacion) throw new Error('no se pudo crear la relación de ejemplo');
        for (const clave of p.roles) {
          const r = await admin.query(
            `INSERT INTO labden.roles_personas (laboratorio_id, relacion_id, rol_id)
             SELECT $1, $2, r.id FROM labden.roles r WHERE r.laboratorio_id = $1 AND r.clave_partida = $3`,
            [laboratorio, relacion, clave],
          );
          if (r.rowCount !== 1) throw new Error(`la plantilla no tiene el rol ${clave}`);
        }
        if (p.titular) {
          await admin.query(
            "INSERT INTO labden.permiso_protegido (laboratorio_id, relacion_id, origen) VALUES ($1, $2, 'titular')",
            [laboratorio, relacion],
          );
        }
      }
    }
    await admin.query('COMMIT');
  } catch (e) {
    await admin.query('ROLLBACK').catch(() => undefined);
    throw e;
  }
}

if (import.meta.main) {
  const url = process.env['LABDEN_BD_ADMIN_URL'] ?? '';
  try {
    exigirSemillasLocales(process.env, url);
    const admin = new pg.Client({ connectionString: url });
    await admin.connect();
    try {
      await sembrarDesarrollo(admin);
    } finally {
      await admin.end();
    }
    console.info('[SEMILLAS] listos los 2 laboratorios de ejemplo y el operador (sin contraseñas)');
  } catch (e) {
    console.error(`[SEMILLAS] ${e instanceof Error ? e.message : 'fallaron las semillas'}`);
    process.exit(1);
  }
}
