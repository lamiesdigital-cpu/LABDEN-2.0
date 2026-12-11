// El mundo de ejemplo de la prueba de concepto de ADR-0002 (Laboratorio A: Ana; Laboratorio B: Beto; Dora trabaja con
// A y con B; Óscar es operador), sembrado con la conexión de administración, y el envoltorio para abrir sesiones con la
// cuenta real `labden_auth`: el disparador de `sesiones` valida cada fila, así que ninguna sesión es de mentira.
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import type { BaseDePrueba } from './base.ts';

export const ID = {
  labA: 'a0000000-0000-4000-8000-000000000000',
  labB: 'b0000000-0000-4000-8000-000000000000',
  ana: 'a1000000-0000-4000-8000-000000000000',
  beto: 'b1000000-0000-4000-8000-000000000000',
  dora: 'd1000000-0000-4000-8000-000000000000',
  oscar: '01000000-0000-4000-8000-000000000000',
  ordenA: 'a2000000-0000-4000-8000-000000000000',
  ordenB: 'b2000000-0000-4000-8000-000000000000',
} as const;

/** Hash `sha256` del token tal como lo calcula la base, para escribirlo en SQL. */
export const HASH_TOKEN = (param: string) => `sha256(convert_to(${param}::text, 'UTF8'))`;

const ARGON = '$argon2id$v=19$m=19456,t=2,p=1$c2FsLWRlLWVqZW1wbG8$aGFzaC1kZS1lamVtcGxv';

/** Laboratorios A y B, sus personas y relaciones, el operador y una orden por laboratorio. Sin datos reales. */
export async function sembrarMundo(base: BaseDePrueba): Promise<void> {
  const a = base.admin;
  await a.query(
    `INSERT INTO labden.laboratorios (id, nombre, zona_horaria) VALUES
       ($1, 'Laboratorio A', 'America/Mexico_City'), ($2, 'Laboratorio B', 'America/Mexico_City')`,
    [ID.labA, ID.labB],
  );
  await a.query(
    `INSERT INTO labden.cuentas (id, correo, nombre) VALUES
       ($1, 'ana@ejemplo.test', 'Ana'), ($2, 'beto@ejemplo.test', 'Beto'),
       ($3, 'dora@ejemplo.test', 'Dora'), ($4, 'oscar@ejemplo.test', 'Óscar')`,
    [ID.ana, ID.beto, ID.dora, ID.oscar],
  );
  await a.query('INSERT INTO labden.credenciales (persona_id, hash, origen) VALUES ($1, $3, $4), ($2, $3, $4)', [
    ID.ana,
    ID.beto,
    ARGON,
    'nueva',
  ]);
  await a.query('INSERT INTO labden.operadores (persona_id) VALUES ($1)', [ID.oscar]);
  await a.query(
    `INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre) VALUES
       ($1, $3, 'personal', 'Ana'), ($2, $4, 'personal', 'Beto'), ($1, $5, 'personal', 'Dora'), ($2, $5, 'personal', 'Dora')`,
    [ID.labA, ID.labB, ID.ana, ID.beto, ID.dora],
  );
  await a.query(
    `INSERT INTO labden_prueba.ordenes (laboratorio_id, id, folio, descripcion) VALUES
       ($1, $3, 'A-1', 'Orden de A'), ($2, $4, 'B-1', 'Orden de B')`,
    [ID.labA, ID.labB, ID.ordenA, ID.ordenB],
  );
  // El operador siempre tiene factor (GEN-038): sin él no hay acompañamiento.
  await darFactor(base, ID.oscar);
}

/** Un TOTP confirmado. Lo escribe el administrador del arnés: el actor real es la función de P6 (se anota). */
export async function darFactor(base: BaseDePrueba, persona: string): Promise<void> {
  await base.admin.query(
    "INSERT INTO labden.factores_totp (cuenta_id, secreto_cifrado, version_llave, confirmado_en) VALUES ($1, '\\x01', 1, now())",
    [persona],
  );
}

export interface OpcionesSesion {
  persona: string;
  laboratorio?: string | null;
  /**
   * `sin_factor` (la persona no tiene factor), `pendiente` (tiene factor y aún no lo pasa; sin laboratorio) o `pasado`
   * (tiene factor y lo pasó: pendiente y luego pasado).
   */
  estado?: 'sin_factor' | 'pendiente' | 'pasado';
  modo?: 'normal' | 'acompanamiento';
  /** Vigencia del acompañamiento (intervalo de PostgreSQL). Por omisión 15 minutos. */
  modoVence?: string;
  /** Vencimiento pedido; la base lo recorta. Por omisión 12 horas. */
  vence?: string;
  /** Hace cuánto se autenticó la persona (intervalo). Por omisión, ahora. */
  autenticadaHace?: string;
}

/**
 * Abre una sesión con la cuenta real `labden_auth`. Para `pasado` replica el flujo de ADR-0008 2.4: una fila `pendiente`
 * y, con ella como `renovada_de`, la fila `pasado`. La fila que devuelve el token pedido es la última.
 */
export async function abrirSesion(base: BaseDePrueba, token: string, o: OpcionesSesion): Promise<void> {
  const cadena = randomUUID();
  const estado = o.estado ?? 'sin_factor';
  const modo = o.modo ?? 'normal';
  const columnas = `token_hash, persona_id, laboratorio_id, modo, modo_vence, autenticada_en, vence, estado_factor, factor_pasado_en, renovada_de, cadena_id`;
  await base.transaccion('labden_auth', async (c: Client) => {
    let anterior: string | null = null;
    if (estado === 'pasado') {
      anterior = `${token}#pendiente`;
      await c.query(
        `INSERT INTO labden.sesiones (${columnas}) VALUES (${HASH_TOKEN('$1')}, $2, NULL, 'normal', NULL,
           clock_timestamp() - $4::interval, clock_timestamp() + interval '10 minutes', 'pendiente', NULL, NULL, $3)`,
        [anterior, o.persona, cadena, o.autenticadaHace ?? '0 seconds'],
      );
    }
    await c.query(
      `INSERT INTO labden.sesiones (${columnas}) VALUES (${HASH_TOKEN('$1')}, $2, $3, $4,
         CASE WHEN $4 = 'acompanamiento' THEN clock_timestamp() + $5::interval END,
         coalesce((SELECT s.autenticada_en FROM labden.sesiones s WHERE s.token_hash = ${HASH_TOKEN('$9')}),
                  clock_timestamp() - $6::interval),
         clock_timestamp() + $7::interval, $8, CASE WHEN $8 = 'pasado' THEN clock_timestamp() END,
         CASE WHEN $9::text IS NULL THEN NULL ELSE ${HASH_TOKEN('$9')} END, $10)`,
      [
        token,
        o.persona,
        o.laboratorio ?? null,
        modo,
        o.modoVence ?? '15 minutes',
        o.autenticadaHace ?? '0 seconds',
        o.vence ?? '12 hours',
        estado,
        anterior,
        cadena,
      ],
    );
  });
}

/** Un tipo de bitácora de prueba, no reservado a la base: P3a solo siembra los reservados (6.3). */
export async function sembrarTipoDePrueba(base: BaseDePrueba): Promise<void> {
  await base.admin.query(
    `INSERT INTO labden.tipos_accion (codigo, reservado_a_base, claves_permitidas, descripcion)
     VALUES ('prueba_consulta', false, ARRAY['campo'], 'Tipo de prueba: lo siembra el apoyo, no una migración')`,
  );
}

/**
 * Renueva una sesión: fila nueva con `renovada_de` apuntando a la anterior, la misma persona, la misma `autenticada_en` y
 * la misma `cadena_id` (ADR-0008 2.4). `estado` es el de la fila nueva.
 */
export async function renovarSesion(
  base: BaseDePrueba,
  nuevo: string,
  anterior: string,
  o: { estado: 'pendiente' | 'sin_factor' | 'pasado'; laboratorio?: string | null; cliente?: Client },
): Promise<void> {
  const sql = `INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, modo, autenticada_en, vence,
      estado_factor, factor_pasado_en, renovada_de, cadena_id)
    SELECT ${HASH_TOKEN('$1')}, p.persona_id, $2, 'normal', p.autenticada_en, clock_timestamp() + interval '12 hours',
           $3, CASE WHEN $3 = 'pasado' THEN clock_timestamp() END, p.token_hash, p.cadena_id
    FROM labden.sesiones p WHERE p.token_hash = ${HASH_TOKEN('$4')}`;
  const params = [nuevo, o.laboratorio ?? null, o.estado, anterior];
  if (o.cliente) await o.cliente.query(sql, params);
  else await base.transaccion('labden_auth', (c) => c.query(sql, params));
}

/** El estado efectivo de un token tal como lo ve `sesion_vigente()`; `null` si la sesión no vale. Solo lectura. */
export async function estadoEfectivo(base: BaseDePrueba, token: string): Promise<string | null> {
  return base.transaccionAdmin(async (a) => {
    await a.query("SELECT set_config('app.sesion', $1, true)", [token]);
    const r = await a.query<{ estado_efectivo: string }>('SELECT estado_efectivo FROM labden.sesion_vigente()');
    return r.rows[0]?.estado_efectivo ?? null;
  });
}
