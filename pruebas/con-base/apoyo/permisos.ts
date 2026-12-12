// Apoyo de las pruebas de P3b (plan de P3, 8.3): roles, permiso protegido, sellos de reconfirmación e invitaciones.
// El administrador del arnés solo siembra (roles de partida, pertenencias, el protegido de un titular); toda aserción
// corre con la cuenta real. Los sellos los crea `labden_auth`, como hará el servicio de inicio de sesión.
import { createHash } from 'node:crypto';
import type { BaseDePrueba } from './base.ts';
import { HASH_TOKEN } from './escenario.ts';

/** Hash `sha256` de un token, como lo calcula el servicio antes de llamar a la base (T13): la base nunca ve el token. */
export function hashDe(token: string): Buffer {
  return createHash('sha256').update(token, 'utf8').digest();
}

/** El correo como lo normaliza la base: recortado, NFC y en minúsculas (ADR-0008, «Correo»). */
export function normalizarCorreo(correo: string): string {
  return recortarEspacios(correo).normalize('NFC').toLowerCase().normalize('NFC');
}

/** Como `btrim` de PostgreSQL: solo espacios, no tabuladores ni NBSP (`trim` de JS quita más y daría otro hash). */
function recortarEspacios(texto: string): string {
  return texto.replace(/^ +| +$/g, '');
}

/**
 * El destino del sello de `crear_laboratorio` (Q3, D-P3-4): `sha256(nombre ‖ 0x00 ‖ correo del dueño ‖ 0x00 ‖ correo de
 * rescate ‖ 0x00 ‖ teléfono de rescate)`, ya normalizados como los normaliza la base.
 */
export function destinoAlta(
  nombre: string,
  correoDueno: string,
  correoRescate: string,
  telefonoRescate: string,
): Buffer {
  const partes = [
    recortarEspacios(nombre).normalize('NFC'),
    normalizarCorreo(correoDueno),
    normalizarCorreo(correoRescate),
    recortarEspacios(telefonoRescate),
  ];
  return createHash('sha256')
    .update(
      Buffer.concat(
        partes.flatMap((p, i) => (i === 0 ? [Buffer.from(p, 'utf8')] : [Buffer.from([0]), Buffer.from(p, 'utf8')])),
      ),
    )
    .digest();
}

/** Los 7 roles de partida en un laboratorio sembrado a mano (los laboratorios del mundo de ejemplo nacen sin roles). */
export async function instanciarRoles(base: BaseDePrueba, laboratorio: string): Promise<void> {
  await base.admin.query('SELECT labden.instanciar_roles_de_partida($1)', [laboratorio]);
}

export async function relacionDe(base: BaseDePrueba, laboratorio: string, persona: string): Promise<string> {
  const r = await base.admin.query<{ id: string }>(
    'SELECT id FROM labden.persona_laboratorio WHERE laboratorio_id = $1 AND persona_id = $2',
    [laboratorio, persona],
  );
  const id = r.rows[0]?.id;
  if (!id) throw new Error('la persona no tiene relación con ese laboratorio');
  return id;
}

export async function rolDe(base: BaseDePrueba, laboratorio: string, clave: string): Promise<string> {
  const r = await base.admin.query<{ id: string }>(
    'SELECT id FROM labden.roles WHERE laboratorio_id = $1 AND clave_partida = $2',
    [laboratorio, clave],
  );
  const id = r.rows[0]?.id;
  if (!id) throw new Error(`no hay rol ${clave}`);
  return id;
}

export async function darRol(base: BaseDePrueba, laboratorio: string, persona: string, clave: string): Promise<void> {
  await base.admin.query(
    'INSERT INTO labden.roles_personas (laboratorio_id, relacion_id, rol_id) VALUES ($1, $2, $3)',
    [laboratorio, await relacionDe(base, laboratorio, persona), await rolDe(base, laboratorio, clave)],
  );
}

export async function darProtegido(base: BaseDePrueba, laboratorio: string, persona: string): Promise<void> {
  await base.admin.query(
    "INSERT INTO labden.permiso_protegido (laboratorio_id, relacion_id, origen) VALUES ($1, $2, 'titular')",
    [laboratorio, await relacionDe(base, laboratorio, persona)],
  );
}

/** Un sello de reconfirmación creado por `labden_auth` para la sesión del token (ADR-0008 sección 7). */
export async function crearSello(
  base: BaseDePrueba,
  token: string,
  operacion: string,
  destino: Buffer | null,
  vence = '5 minutes',
): Promise<void> {
  await base.transaccion('labden_auth', (c) =>
    c.query(
      `INSERT INTO labden.sellos_reconfirmacion (token_hash, operacion, destino, vence)
       VALUES (${HASH_TOKEN('$1')}, $2, $3, clock_timestamp() + $4::interval)`,
      [token, operacion, destino, vence],
    ),
  );
}

/** Un permiso de dinero de prueba (el catálogo de P3 no trae ninguno): exige el segundo factor (GEN-038). */
export async function sembrarPermisoDeDinero(base: BaseDePrueba): Promise<void> {
  await base.admin.query(
    `INSERT INTO labden.permisos (codigo, descripcion, modulo, exige_segundo_factor)
     VALUES ('prueba_ver_saldos', 'Permiso de prueba: lo siembra el apoyo, no una migración', 'prueba', true)`,
  );
}
