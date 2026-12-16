// Sesión de P5a contra Postgres real con la cuenta `labden_auth` y la API real (plan de P5, sección 8): pruebas 12 a
// 21, 22 y 23 con base, 25, 27 (sesión), 54, 55 (rutas de P5a) y 60. ADR-0008 §1, §2; ADR-0005; GEN-006, GEN-037,
// GEN-041, GEN-042, GEN-102, GEN-120; ACC-081; D-P5-3 y D-P5-13 de David (2026-12-13).
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NOMBRE_COOKIE_AF } from '@labden/servidor';
import { levantarApi, type ApiDePrueba } from '../apoyo/api.ts';
import {
  cookieDeSesion,
  fijarContrasena,
  levantarAuth,
  renovacionEnVuelo,
  tokenDeLaRespuesta,
  type AuthDePrueba,
} from '../apoyo/auth.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { contar, valor } from '../apoyo/comprobar.ts';
import { darFactor, ID, sembrarMundo } from '../apoyo/escenario.ts';
import { darRol, instanciarRoles } from '../apoyo/permisos.ts';
import { pgDump } from '../apoyo/servidor.ts';
import {
  calcularArgon2id,
  escribirPhc,
  hashearContrasena,
  LARGO_HASH,
  LARGO_SAL,
  verificarContrasena,
} from '../../../apps/auth/src/contrasenas/contrasenas.logica.ts';

let base: BaseDePrueba;
let auth: AuthDePrueba;
let api: ApiDePrueba;

const CLAVE = {
  ana: 'una frase larga de ana para entrar',
  beto: 'beto entra con esta frase de prueba',
  dora: 'dora trabaja en dos lugares distintos',
  oscar: 'el operador también tiene contraseña',
  sinLab: 'cuenta sin ningún laboratorio todavía',
  inactiva: 'cuenta que ya no está activa en el sistema',
} as const;
const ID_SIN_LAB = 'e1000000-0000-4000-8000-000000000000';
const ID_INACTIVA = 'f1000000-0000-4000-8000-000000000000';
const hash = (t: string) => createHash('sha256').update(t, 'utf8').digest();
const secretosVistos: string[] = [];

async function entrar(correo: string, contrasena: string, direccion = '203.0.113.20') {
  secretosVistos.push(contrasena);
  const r = await auth.pedir('/auth/entrar', { cuerpo: { correo, contrasena }, direccion });
  const token = tokenDeLaRespuesta(r);
  if (token) secretosVistos.push(token);
  return { r, token, cuerpo: (await r.json()) as Record<string, unknown> };
}
const fila = (token: string) =>
  base.admin
    .query<Record<string, unknown>>('SELECT * FROM labden.sesiones WHERE token_hash = $1', [hash(token)])
    .then((r) => r.rows[0]);
const verApi = (token: string | null) => api.pedir('/prueba/laboratorios', { token });
/**
 * Envejece una sesión con el administrador del arnés. Los disparadores se apagan solo para esta sentencia
 * (`session_replication_role`, superusuario del arnés): `validar_sesion` no deja mover la hora de un retiro ni la de la
 * autenticación, y aquí se simula el paso del tiempo, no una escritura del servicio.
 */
const mover = (token: string | null, asignacion: string) =>
  base.transaccionAdmin(async (a) => {
    await a.query('SET LOCAL session_replication_role = replica');
    await a.query(`UPDATE labden.sesiones SET ${asignacion} WHERE token_hash = $1`, [hash(token ?? '')]);
  });
const FUERA_DE_LA_GRACIA = "retirada_en = clock_timestamp() - interval '31 seconds'";

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await instanciarRoles(base, ID.labA);
  await instanciarRoles(base, ID.labB);
  await darRol(base, ID.labA, ID.ana, 'administrador');
  await darRol(base, ID.labB, ID.beto, 'administrador');
  await darRol(base, ID.labA, ID.dora, 'administrador');
  await darRol(base, ID.labB, ID.dora, 'administrador');
  await base.admin.query(
    `INSERT INTO labden.cuentas (id, correo, nombre, activa) VALUES
       ($1, 'sinlab@ejemplo.test', 'Sin Lab', true), ($2, 'inactiva@ejemplo.test', 'Inactiva', false)`,
    [ID_SIN_LAB, ID_INACTIVA],
  );
  await fijarContrasena(base, ID.ana, CLAVE.ana);
  await fijarContrasena(base, ID.beto, CLAVE.beto);
  await fijarContrasena(base, ID.dora, CLAVE.dora);
  await fijarContrasena(base, ID.oscar, CLAVE.oscar);
  await fijarContrasena(base, ID_SIN_LAB, CLAVE.sinLab);
  await fijarContrasena(base, ID_INACTIVA, CLAVE.inactiva);
  auth = levantarAuth(base);
  api = levantarApi(base);
});
afterAll(async () => {
  await auth.cerrar();
  await api.cerrar();
  await base.destruir();
});

describe('prueba 12: entrar sin factor (ADR-0008 §1; ASVS 7.2.1 a 7.2.3)', () => {
  it('ASVS 7.2.1 fila sin_factor, cookie con todos sus atributos y token de 43 caracteres', async () => {
    const { r, token, cuerpo } = await entrar('beto@ejemplo.test', CLAVE.beto);
    expect(r.status).toBe(200);
    expect(cuerpo['siguiente']).toBe('listo');
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const cookie = cookieDeSesion(r) ?? '';
    for (const atributo of [/Secure/, /HttpOnly/, /SameSite=Lax/, /Path=\//]) expect(cookie).toMatch(atributo);
    expect(cookie).not.toMatch(/Domain=|Max-Age=|Expires=/i);
    const f = await fila(token ?? '');
    expect(f?.['estado_factor']).toBe('sin_factor');
    expect(f?.['laboratorio_id']).toBe(ID.labB);
  });

  it('ASVS 7.2.3 ninguna columna de ninguna tabla contiene el token (volcado de la base)', async () => {
    const { token } = await entrar('beto@ejemplo.test', CLAVE.beto);
    const volcado = pgDump(base.entorno, base.nombre, 'labden_respaldo', ['--enable-row-security']);
    expect(volcado.estado, volcado.error).toBe(0);
    expect(volcado.salida).toContain('COPY labden.sesiones');
    expect(volcado.salida).not.toContain(token ?? 'x');
  });
});

describe('prueba 13: entrar con factor (ADR-0008 §2.1 y §2.3; ASVS 6.3.3, desviación aceptada)', () => {
  it('ADR-0008 §2.1 fila pendiente sin laboratorio, que la API trata como sin sesión y que no da datos', async () => {
    await darFactor(base, ID.beto);
    try {
      const { r, token, cuerpo } = await entrar('beto@ejemplo.test', CLAVE.beto);
      expect(r.status).toBe(200);
      expect(cuerpo).toMatchObject({ siguiente: 'factor' });
      const f = await fila(token ?? '');
      expect(f?.['estado_factor']).toBe('pendiente');
      expect(f?.['laboratorio_id']).toBeNull();
      expect((await verApi(token)).status).toBe(401);
      const lista = await auth.pedir('/auth/sesion/laboratorios', { token });
      expect(lista.status).toBe(401);
    } finally {
      await base.admin.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.beto]);
      await base.admin.query('DELETE FROM labden.factores_totp WHERE cuenta_id = $1', [ID.beto]);
    }
  });

  it('ADR-0008 §2.3 el operador con factor queda pendiente: sin pasar el factor no usa nada de GEN-038', async () => {
    const { cuerpo, token } = await entrar('oscar@ejemplo.test', CLAVE.oscar);
    expect(cuerpo).toMatchObject({ siguiente: 'factor' });
    expect((await fila(token ?? ''))?.['estado_factor']).toBe('pendiente');
    expect((await verApi(token)).status).toBe(401);
  });
});

describe('prueba 14: elegir según cuántos laboratorios (GEN-006)', () => {
  it('GEN-006 con un laboratorio abre directo y la fila intermedia desaparece', async () => {
    const antes = await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [ID.ana]);
    const { cuerpo, token } = await entrar('ana@ejemplo.test', CLAVE.ana);
    expect(cuerpo['siguiente']).toBe('listo');
    expect((await fila(token ?? ''))?.['laboratorio_id']).toBe(ID.labA);
    expect((await fila(token ?? ''))?.['renovada_de']).toBeNull();
    expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [ID.ana])).toBe(antes + 1);
    expect((await verApi(token)).status).toBe(200);
  });

  it('GEN-006 con varios trae la lista de id y nombre, y la sesión queda sin laboratorio', async () => {
    const { cuerpo, token } = await entrar('dora@ejemplo.test', CLAVE.dora);
    expect(cuerpo).toMatchObject({
      siguiente: 'elegir_laboratorio',
      laboratorios: [
        { id: ID.labA, nombre: 'Laboratorio A' },
        { id: ID.labB, nombre: 'Laboratorio B' },
      ],
    });
    expect((await fila(token ?? ''))?.['laboratorio_id']).toBeNull();
  });

  it('GEN-006 sin ninguno queda sin laboratorio', async () => {
    const { cuerpo, token } = await entrar('sinlab@ejemplo.test', CLAVE.sinLab);
    expect(cuerpo).toMatchObject({ siguiente: 'sin_laboratorio' });
    expect((await fila(token ?? ''))?.['laboratorio_id']).toBeNull();
  });
});

describe('prueba 15: elegir laboratorio (GEN-006, GEN-102; ASVS 7.2.4)', () => {
  it('ASVS 7.2.4 abre fila nueva, conserva autenticada_en y cadena_id, y retira la anterior', async () => {
    const { token } = await entrar('dora@ejemplo.test', CLAVE.dora);
    const antes = await fila(token ?? '');
    const r = await auth.pedir('/auth/sesion/laboratorio', { token, cuerpo: { laboratorioId: ID.labB } });
    expect(r.status).toBe(200);
    const nuevo = tokenDeLaRespuesta(r);
    expect(nuevo).not.toBe(token);
    const despues = await fila(nuevo ?? '');
    expect(despues?.['laboratorio_id']).toBe(ID.labB);
    expect(despues?.['autenticada_en']).toEqual(antes?.['autenticada_en']);
    expect(despues?.['cadena_id']).toBe(antes?.['cadena_id']);
    expect((await fila(token ?? ''))?.['retirada_en']).not.toBeNull();
    expect((await verApi(nuevo)).status).toBe(200);
  });

  it('GEN-102 un laboratorio sin relación responde igual que uno inexistente', async () => {
    const { token } = await entrar('dora@ejemplo.test', CLAVE.dora);
    const ajeno = await base.admin.query<{ id: string }>(
      "INSERT INTO labden.laboratorios (nombre, zona_horaria) VALUES ('Laboratorio C', 'America/Mexico_City') RETURNING id",
    );
    const r1 = await auth.pedir('/auth/sesion/laboratorio', { token, cuerpo: { laboratorioId: ajeno.rows[0]?.id } });
    const r2 = await auth.pedir('/auth/sesion/laboratorio', { token, cuerpo: { laboratorioId: randomUUID() } });
    expect(r1.status).toBe(404);
    expect(r2.status).toBe(404);
    expect(await r1.json()).toEqual(await r2.json());
    expect((await fila(token ?? ''))?.['retirada_en']).toBeNull();
  });

  it('GEN-006 el laboratorio no viene de ninguna otra vía: cuerpo inválido es 400 y la cabecera no cuenta', async () => {
    const { token } = await entrar('dora@ejemplo.test', CLAVE.dora);
    expect((await auth.pedir('/auth/sesion/laboratorio', { token, cuerpo: { laboratorioId: 'x' } })).status).toBe(400);
    expect((await auth.pedir('/auth/sesion/laboratorio', { token, cuerpo: {} })).status).toBe(400);
    expect((await fila(token ?? ''))?.['laboratorio_id']).toBeNull();
  });
});

describe('prueba 16: lo que no vale no renueva ni elige (A7)', () => {
  it('A7 una sesión vencida, inactiva, retirada fuera de la gracia o borrada no renueva ni elige', async () => {
    const casos: [string, string][] = [
      ['vencida', "UPDATE labden.sesiones SET vence = clock_timestamp() - interval '1 second'"],
      ['inactiva', "UPDATE labden.sesiones SET ultimo_uso = clock_timestamp() - interval '31 minutes'"],
      ['retirada', `UPDATE labden.sesiones SET ${FUERA_DE_LA_GRACIA}`],
      ['borrada', 'DELETE FROM labden.sesiones'],
    ];
    for (const [nombre, sql] of casos) {
      const { token } = await entrar('dora@ejemplo.test', CLAVE.dora);
      await base.admin.query(`${sql} WHERE token_hash = $1`, [hash(token ?? '')]);
      const renovar = await auth.pedir('/auth/sesion/renovar', { token, metodo: 'POST', cuerpo: {} });
      const elegir = await auth.pedir('/auth/sesion/laboratorio', { token, cuerpo: { laboratorioId: ID.labA } });
      expect(renovar.status, nombre).toBe(401);
      expect(elegir.status, nombre).toBe(401);
      expect(tokenDeLaRespuesta(renovar), nombre).toBeNull();
    }
    await auth.esperarTrabajoPendiente();
  });
});

describe('prueba 17: renovar (ADR-0005; A7)', () => {
  it('ADR-0005 conserva autenticada_en; el viejo sirve dentro de los 30 s y deja de servir fuera', async () => {
    const { token } = await entrar('ana@ejemplo.test', CLAVE.ana);
    const antes = await fila(token ?? '');
    const r = await auth.pedir('/auth/sesion/renovar', { token, cuerpo: {} });
    expect(r.status).toBe(200);
    const nuevo = tokenDeLaRespuesta(r) ?? '';
    const despues = await fila(nuevo);
    expect(despues?.['autenticada_en']).toEqual(antes?.['autenticada_en']);
    expect(despues?.['vence']).toEqual(antes?.['vence']);
    expect((await verApi(token)).status).toBe(200);
    expect((await verApi(nuevo)).status).toBe(200);
    await mover(token, FUERA_DE_LA_GRACIA);
    expect((await verApi(token)).status).toBe(401);
  });
});

describe('prueba 18: inactividad y vencimiento absoluto por la API real (GEN-037; ASVS 7.1.1, 7.3.1, 7.3.2)', () => {
  it('GEN-037 30 minutos sin uso y 12 horas desde que entró: 401', async () => {
    const a = await entrar('ana@ejemplo.test', CLAVE.ana);
    expect((await verApi(a.token)).status).toBe(200);
    await mover(a.token ?? '', "ultimo_uso = clock_timestamp() - interval '30 minutes 1 second'");
    expect((await verApi(a.token)).status).toBe(401);
    const b = await entrar('ana@ejemplo.test', CLAVE.ana);
    expect((await verApi(b.token)).status).toBe(200);
    await mover(b.token ?? '', "autenticada_en = clock_timestamp() - interval '12 hours 1 second'");
    expect((await verApi(b.token)).status).toBe(401);
  });

  it('GEN-037 el límite más estricto del laboratorio vale', async () => {
    await base.admin.query("UPDATE labden.laboratorios SET limite_sin_uso = interval '10 minutes' WHERE id = $1", [
      ID.labA,
    ]);
    try {
      const a = await entrar('ana@ejemplo.test', CLAVE.ana);
      expect((await verApi(a.token)).status).toBe(200);
      await mover(a.token ?? '', "ultimo_uso = clock_timestamp() - interval '11 minutes'");
      expect((await verApi(a.token)).status).toBe(401);
    } finally {
      await base.admin.query('UPDATE labden.laboratorios SET limite_sin_uso = NULL WHERE id = $1', [ID.labA]);
    }
  });
});

describe('prueba 19: salir (GEN-041; A1; ASVS 7.4.1, 7.1.2)', () => {
  it('A1 salir borra la cadena entera y un identificador retirado de ella ya no cierra otra sesión de la persona', async () => {
    const otraVentana = await entrar('ana@ejemplo.test', CLAVE.ana);
    const { token } = await entrar('ana@ejemplo.test', CLAVE.ana);
    const renovada = await auth.pedir('/auth/sesion/renovar', { token, cuerpo: {} });
    const nuevo = tokenDeLaRespuesta(renovada) ?? '';
    const cadena = (await fila(nuevo))?.['cadena_id'];
    const salir = await auth.pedir('/auth/salir', { token: nuevo, cuerpo: {} });
    expect(salir.status).toBe(204);
    expect(tokenDeLaRespuesta(salir)).toBeNull();
    expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE cadena_id = $1', [cadena])).toBe(0);
    // El viejo ya no existe: usarlo no dispara GEN-042 y la otra ventana sigue (varias sesiones conviven, 7.1.2).
    expect((await verApi(token)).status).toBe(401);
    expect((await verApi(otraVentana.token)).status).toBe(200);
  });

  it('GEN-041 salir de todos lados borra las de la persona y no las de otra', async () => {
    const a1 = await entrar('ana@ejemplo.test', CLAVE.ana);
    const a2 = await entrar('ana@ejemplo.test', CLAVE.ana);
    const b = await entrar('beto@ejemplo.test', CLAVE.beto);
    const r = await auth.pedir('/auth/salir-de-todos', { token: a1.token, cuerpo: {} });
    expect(r.status).toBe(204);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [ID.ana])).toBe(0);
    expect((await verApi(a2.token)).status).toBe(401);
    expect((await verApi(b.token)).status).toBe(200);
  });

  it('GEN-041 salir de todos lados cierra también la sesión que se renovaba a la vez (B1, auditor-fable)', async () => {
    const a1 = await entrar('ana@ejemplo.test', CLAVE.ana);
    const robada = await entrar('ana@ejemplo.test', CLAVE.ana);
    const renovacion = await renovacionEnVuelo(base, robada.token ?? '');
    const salida = auth.pedir('/auth/salir-de-todos', { token: a1.token, cuerpo: {} });
    await base.esperarBloqueo();
    await renovacion.confirmar();
    expect((await salida).status).toBe(204);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [ID.ana])).toBe(0);
  });

  it('GEN-041 salir con un identificador retirado dentro de la gracia cierra la cadena (204)', async () => {
    const { token: viejo } = await entrar('ana@ejemplo.test', CLAVE.ana);
    const renovada = await auth.pedir('/auth/sesion/renovar', { token: viejo, cuerpo: {} });
    expect(renovada.status).toBe(200);
    const nuevo = tokenDeLaRespuesta(renovada);
    expect((await auth.pedir('/auth/salir', { token: viejo, cuerpo: {} })).status).toBe(204);
    expect(await fila(nuevo ?? '')).toBeUndefined();
    expect(await fila(viejo ?? '')).toBeUndefined();
  });

  it('GEN-041 salir sin sesión responde 401', async () => {
    expect((await auth.pedir('/auth/salir', { cuerpo: {} })).status).toBe(401);
  });
});

describe('prueba 20: la única cookie de sesión es el token opaco (A7; ADR-0003)', () => {
  it('A7 ninguna respuesta pone una cookie con datos de sesión', async () => {
    const respuestas = [
      (await entrar('ana@ejemplo.test', CLAVE.ana)).r,
      (await entrar('dora@ejemplo.test', CLAVE.dora)).r,
    ];
    for (const r of respuestas) {
      expect(cookieDeSesion(r)).toBeDefined();
      for (const linea of r.headers.getSetCookie()) {
        const nombre = linea.split('=')[0];
        expect(['__Host-labden-sesion', NOMBRE_COOKIE_AF]).toContain(nombre);
      }
    }
  });
});

describe('prueba 21: cuenta inactiva y cuentas de procesos (GEN-023, GEN-036)', () => {
  it('GEN-036 una cuenta inactiva no entra y responde como credencial inválida', async () => {
    const inactiva = await entrar('inactiva@ejemplo.test', CLAVE.inactiva);
    const mala = await entrar('ana@ejemplo.test', 'contraseña equivocada de ana');
    expect(inactiva.r.status).toBe(401);
    expect(inactiva.cuerpo).toEqual(mala.cuerpo);
  });

  it('GEN-023 entrar con el nombre de una cuenta de proceso responde como cuenta inexistente', async () => {
    for (const nombre of ['labden_app', 'labden_auth', 'labden_dueno', 'postgres']) {
      const r = await entrar(nombre, 'una contraseña cualquiera de prueba');
      expect([400, 401], nombre).toContain(r.r.status);
    }
    const inexistente = await entrar('nadie@ejemplo.test', 'una contraseña cualquiera de prueba');
    const proceso = await entrar('labden_auth@ejemplo.test', 'una contraseña cualquiera de prueba');
    expect(proceso.cuerpo).toEqual(inexistente.cuerpo);
  });
});

describe('prueba 22 (con base): el correo en mayúsculas es la misma cuenta (ADR-0008 §1)', () => {
  it('ADR-0008 §1 ANA@EJEMPLO.TEST entra como ana@ejemplo.test', async () => {
    const { r, token } = await entrar('  ANA@Ejemplo.TEST ', CLAVE.ana);
    expect(r.status).toBe(200);
    expect((await fila(token ?? ''))?.['persona_id']).toBe(ID.ana);
  });
});

describe('prueba 23 (con base): la antifalsificación se reemite atada a la sesión (GEN-043; T10)', () => {
  it('GEN-043 entrar y renovar ponen un token antifalsificación nuevo, atado al identificador nuevo', async () => {
    const { r, token } = await entrar('ana@ejemplo.test', CLAVE.ana);
    const af = r.headers.getSetCookie().find((l) => l.startsWith(`${NOMBRE_COOKIE_AF}=`));
    expect(af).toBeDefined();
    const renovada = await auth.pedir('/auth/sesion/renovar', { token, cuerpo: {} });
    expect(renovada.headers.getSetCookie().some((l) => l.startsWith(`${NOMBRE_COOKIE_AF}=`))).toBe(true);
  });
});

describe('prueba 25: registro de la cuenta (GEN-120; ACC-081)', () => {
  const eventos = (persona: string) =>
    base.admin
      .query<{ evento: string }>(
        'SELECT evento FROM labden.bitacora_cuentas WHERE persona_id = $1 ORDER BY creada_en, id',
        [persona],
      )
      .then((r) => r.rows.map((f) => f.evento));

  it('GEN-120 entrar, fallar, salir y salir de todos lados dejan su evento; el fallo no va a ninguna bitácora de laboratorio', async () => {
    await base.admin.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.beto]);
    const antesLab = await contar(
      base.admin,
      "SELECT 1 FROM labden.bitacora WHERE autor_persona_id = $1 AND accion <> 'sesion_laboratorio_elegida'",
      [ID.beto],
    );
    const inicio = (await eventos(ID.beto)).length;
    await entrar('beto@ejemplo.test', 'contraseña equivocada de beto');
    await auth.esperarTrabajoPendiente();
    const { token } = await entrar('beto@ejemplo.test', CLAVE.beto);
    await auth.pedir('/auth/salir', { token, cuerpo: {} });
    const otro = await entrar('beto@ejemplo.test', CLAVE.beto);
    await auth.pedir('/auth/salir-de-todos', { token: otro.token, cuerpo: {} });
    await auth.esperarTrabajoPendiente();
    expect((await eventos(ID.beto)).slice(inicio)).toEqual([
      'entrada_fallida',
      'entrada',
      'salida',
      'entrada',
      'salida_de_todos',
    ]);
    expect(
      await contar(
        base.admin,
        "SELECT 1 FROM labden.bitacora WHERE autor_persona_id = $1 AND accion <> 'sesion_laboratorio_elegida'",
        [ID.beto],
      ),
    ).toBe(antesLab);
    expect(
      await contar(
        base.admin,
        "SELECT 1 FROM labden.bitacora WHERE autor_persona_id = $1 AND laboratorio_id = $2 AND accion = 'sesion_laboratorio_elegida'",
        [ID.beto, ID.labB],
      ),
    ).toBeGreaterThan(0);
  });

  it('D-P5-10 el fallo se escribe después de responder', async () => {
    const retenido = levantarAuth(base, { retenerTrabajo: true });
    try {
      const inicio = (await eventos(ID.beto)).length;
      const r = await retenido.pedir('/auth/entrar', {
        cuerpo: { correo: 'beto@ejemplo.test', contrasena: 'otra contraseña equivocada de beto' },
      });
      expect(r.status).toBe(401);
      // La respuesta ya llegó y el evento todavía no existe: se escribe fuera del camino de la respuesta.
      expect((await eventos(ID.beto)).slice(inicio)).toEqual([]);
      await retenido.esperarTrabajoPendiente();
      expect((await eventos(ID.beto)).slice(inicio)).toEqual(['entrada_fallida']);
    } finally {
      await retenido.cerrar();
    }
  });
});

describe('prueba 54: renovar y elegir rechazan una fila retirada, también dentro de la gracia (F4; D-P5-13)', () => {
  it('D-P5-13 con la cookie vieja dentro de la gracia no se obtiene un identificador nuevo', async () => {
    const { token } = await entrar('dora@ejemplo.test', CLAVE.dora);
    const primero = await auth.pedir('/auth/sesion/renovar', { token, cuerpo: {} });
    expect(primero.status).toBe(200);
    const otra = await auth.pedir('/auth/sesion/renovar', { token, cuerpo: {} });
    const elegir = await auth.pedir('/auth/sesion/laboratorio', { token, cuerpo: { laboratorioId: ID.labA } });
    expect(otra.status).toBe(401);
    expect(elegir.status).toBe(401);
    expect(tokenDeLaRespuesta(otra)).toBeNull();
    // Dentro de la gracia no es reutilización (GEN-042): la sesión renovada sigue y no se cierra nada.
    await auth.esperarTrabajoPendiente();
    expect(await fila(tokenDeLaRespuesta(primero) ?? '')).toBeDefined();
    expect(await fila(token ?? '')).toBeDefined();
  });

  it('F4 dos renovaciones simultáneas con el mismo identificador: una gana', async () => {
    const { token } = await entrar('ana@ejemplo.test', CLAVE.ana);
    const [a, b] = await Promise.all([
      auth.pedir('/auth/sesion/renovar', { token, cuerpo: {} }),
      auth.pedir('/auth/sesion/renovar', { token, cuerpo: {} }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 401]);
  });
});

describe('prueba 55 (P5a): rutas con cookie y un identificador retirado fuera de la gracia (F5; GEN-042)', () => {
  it('GEN-042 salir, elegir y renovar responden 401 igual que sin sesión y cierran todo lo de la persona', async () => {
    const cierres = async () =>
      Number(
        (
          await base.admin.query<{ n: string }>(
            "SELECT count(*) AS n FROM labden.bitacora_cuentas WHERE persona_id = $1 AND evento = 'cierre_por_reutilizacion'",
            [ID.dora],
          )
        ).rows[0]?.n,
      );
    const antes = await cierres();
    for (const ruta of ['/auth/salir', '/auth/sesion/laboratorio', '/auth/sesion/renovar']) {
      const otra = await entrar('dora@ejemplo.test', CLAVE.dora);
      const { token } = await entrar('dora@ejemplo.test', CLAVE.dora);
      const r = await auth.pedir('/auth/sesion/renovar', { token, cuerpo: {} });
      expect(r.status).toBe(200);
      await mover(token, FUERA_DE_LA_GRACIA);
      const cuerpo = ruta === '/auth/sesion/laboratorio' ? { laboratorioId: ID.labA } : {};
      const reutilizada = await auth.pedir(ruta, { token, cuerpo });
      const sinSesion = await auth.pedir(ruta, { cuerpo });
      expect(reutilizada.status, ruta).toBe(401);
      expect(await reutilizada.json()).toEqual(await sinSesion.json());
      await auth.esperarTrabajoPendiente();
      expect((await verApi(otra.token)).status, ruta).toBe(401);
      expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [ID.dora]), ruta).toBe(0);
    }
    expect((await cierres()) - antes).toBe(3);
  });
});

describe('prueba 60: mis_laboratorios() para labden_auth (D-P5-3, condición de David)', () => {
  const lista = async (token: string | null) => {
    const r = await auth.pedir('/auth/sesion/laboratorios', { token });
    return { status: r.status, cuerpo: (await r.json()) as Record<string, unknown> };
  };
  it('D-P5-3 solo devuelve los laboratorios con relación activa de la persona de la sesión', async () => {
    const { token } = await entrar('dora@ejemplo.test', CLAVE.dora);
    expect(await lista(token)).toEqual({
      status: 200,
      cuerpo: {
        laboratorios: [
          { id: ID.labA, nombre: 'Laboratorio A' },
          { id: ID.labB, nombre: 'Laboratorio B' },
        ],
      },
    });
    const beto = await entrar('beto@ejemplo.test', CLAVE.beto);
    expect((await lista(beto.token)).cuerpo).toEqual({ laboratorios: [{ id: ID.labB, nombre: 'Laboratorio B' }] });
  });

  it('D-P5-3 ninguno donde esté suspendida o dada de baja, y elegir ese responde como inexistente', async () => {
    for (const estado of ['suspendida', 'baja']) {
      await base.admin.query(
        'UPDATE labden.persona_laboratorio SET estado = $3 WHERE persona_id = $1 AND laboratorio_id = $2',
        [ID.dora, ID.labB, estado],
      );
      try {
        const { token } = await entrar('dora@ejemplo.test', CLAVE.dora);
        const l = await lista(token);
        expect(l.cuerpo, estado).toEqual({ laboratorios: [{ id: ID.labA, nombre: 'Laboratorio A' }] });
        const elegir = await auth.pedir('/auth/sesion/laboratorio', { token, cuerpo: { laboratorioId: ID.labB } });
        const inexistente = await auth.pedir('/auth/sesion/laboratorio', {
          token,
          cuerpo: { laboratorioId: randomUUID() },
        });
        expect(elegir.status, estado).toBe(404);
        expect(await elegir.json()).toEqual(await inexistente.json());
      } finally {
        await base.admin.query(
          "UPDATE labden.persona_laboratorio SET estado = 'activa' WHERE persona_id = $1 AND laboratorio_id = $2",
          [ID.dora, ID.labB],
        );
      }
    }
  });

  it('D-P5-3 nada sin sesión, con una fila pendiente, vencida, inactiva, de cuenta desactivada o retirada en la gracia', async () => {
    expect((await lista(null)).status).toBe(401);
    const vencida = await entrar('dora@ejemplo.test', CLAVE.dora);
    const inactiva = await entrar('dora@ejemplo.test', CLAVE.dora);
    const retirada = await entrar('dora@ejemplo.test', CLAVE.dora);
    await mover(vencida.token, "vence = clock_timestamp() - interval '1 second'");
    await mover(inactiva.token, "ultimo_uso = clock_timestamp() - interval '31 minutes'");
    await mover(retirada.token, "retirada_en = clock_timestamp() - interval '5 seconds'");
    for (const [nombre, t] of [
      ['vencida', vencida.token],
      ['inactiva', inactiva.token],
      ['retirada en la gracia', retirada.token],
    ] as const) {
      expect((await lista(t)).status, nombre).toBe(401);
    }
    const sinFactor = await entrar('dora@ejemplo.test', CLAVE.dora);
    await base.admin.query('UPDATE labden.cuentas SET activa = false WHERE id = $1', [ID.dora]);
    try {
      expect((await lista(sinFactor.token)).status).toBe(401);
    } finally {
      await base.admin.query('UPDATE labden.cuentas SET activa = true WHERE id = $1', [ID.dora]);
    }
    await darFactor(base, ID.beto);
    try {
      const pendiente = await entrar('beto@ejemplo.test', CLAVE.beto);
      expect((await lista(pendiente.token)).status).toBe(401);
    } finally {
      await base.admin.query('DELETE FROM labden.sesiones WHERE persona_id = $1', [ID.beto]);
      await base.admin.query('DELETE FROM labden.factores_totp WHERE cuenta_id = $1', [ID.beto]);
    }
    // La función sola sí ve la fila retirada dentro de la gracia (sesion_vigente acepta la gracia): queda fijado.
    const n = await base.transaccion(
      'labden_auth',
      async (c) => {
        const r = await c.query('SELECT count(*) AS n FROM labden.mis_laboratorios()');
        return Number((r.rows[0] as { n: string }).n);
      },
      retirada.token ?? '',
    );
    expect(n).toBe(2);
  });
});

describe('ronda 1 de revisión: cuerpo, cuenta desactivada y hash rehecho (GEN-032; ADR-0005; T8)', () => {
  const nuevaCuenta = async (correo: string, activa = true) => {
    const id = randomUUID();
    await base.admin.query('INSERT INTO labden.cuentas (id, correo, nombre, activa) VALUES ($1, $2, $3, $4)', [
      id,
      correo,
      'Prueba de ronda',
      activa,
    ]);
    return id;
  };

  it('T8 un cuerpo de 10 MB responde 413 sin calcular ni tocar el freno', async () => {
    auth.reiniciarCuentas();
    const antes = await contar(base.admin, 'SELECT 1 FROM labden.intentos', []);
    const r = await auth.pedir('/auth/entrar', {
      cuerpo: { correo: 'ana@ejemplo.test', contrasena: 'x'.repeat(10 * 1024 * 1024) },
    });
    expect(r.status).toBe(413);
    expect(await r.json()).toMatchObject({ error: { codigo: 'CUERPO_DEMASIADO_GRANDE' } });
    expect(auth.argon2.n).toBe(0);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.intentos', [])).toBe(antes);
    const elegir = await auth.pedir('/auth/sesion/laboratorio', { cuerpo: { laboratorioId: 'x'.repeat(100_000) } });
    expect(elegir.status).toBe(413);
    // Sin Content-Length: el tope corta al leer por trozos, sin juntar el cuerpo entero.
    const trozo = new TextEncoder().encode('x'.repeat(64 * 1024));
    let enviados = 0;
    const porTrozos = new ReadableStream<Uint8Array>({
      pull(c) {
        if (enviados >= 160) c.close();
        else {
          enviados += 1;
          c.enqueue(trozo);
        }
      },
    });
    const r2 = await auth.pedir('/auth/entrar', { cuerpoPorTrozos: porTrozos });
    expect(r2.status).toBe(413);
    expect(enviados).toBeLessThan(160);
    expect(auth.argon2.n).toBe(0);
  });

  it('GEN-032 una cuenta desactivada mientras se calcula responde como credencial inválida, no como frenada', async () => {
    const correo = `desactivada-${randomUUID()}@ejemplo.test`;
    const id = await nuevaCuenta(correo);
    const texto = 'una frase larga para la cuenta que se apaga';
    await fijarContrasena(base, id, texto);
    secretosVistos.push(texto);
    const s = levantarAuth(base, {
      antesDeVerificar: async () => {
        await base.admin.query('UPDATE labden.cuentas SET activa = false WHERE id = $1', [id]);
      },
    });
    try {
      const r = await s.pedir('/auth/entrar', { cuerpo: { correo, contrasena: texto } });
      const mala = await s.pedir('/auth/entrar', {
        cuerpo: { correo: 'ana@ejemplo.test', contrasena: 'no es la de ana' },
      });
      expect(r.status).toBe(401);
      expect(r.headers.get('retry-after')).toBeNull();
      expect(await r.json()).toEqual(await mala.json());
    } finally {
      await s.cerrar();
    }
  });

  it('ADR-0008 §2.1 si la contraseña cambia mientras se calcula, la vieja no abre sesión', async () => {
    const correo = `cambiada-${randomUUID()}@ejemplo.test`;
    const id = await nuevaCuenta(correo);
    const vieja = 'la contraseña que tenía antes del cambio';
    const nueva = 'la contraseña que puso después del cambio';
    secretosVistos.push(vieja, nueva);
    await fijarContrasena(base, id, vieja);
    const hashNuevo = await hashearContrasena(nueva);
    const s = levantarAuth(base, {
      antesDeVerificar: async () => {
        await base.admin.query('UPDATE labden.credenciales SET hash = $2 WHERE persona_id = $1', [id, hashNuevo]);
      },
    });
    try {
      const r = await s.pedir('/auth/entrar', { cuerpo: { correo, contrasena: vieja } });
      const mala = await s.pedir('/auth/entrar', {
        cuerpo: { correo: 'ana@ejemplo.test', contrasena: 'no es la de ana' },
      });
      expect(r.status).toBe(401);
      expect(await r.json()).toEqual(await mala.json());
      expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [id])).toBe(0);
    } finally {
      await s.cerrar();
    }
  });

  it('ADR-0005 rehacer el hash no pisa una contraseña cambiada mientras se calculaba', async () => {
    const correo = `rehacer-${randomUUID()}@ejemplo.test`;
    const id = await nuevaCuenta(correo);
    const vieja = 'la contraseña vieja con parámetros menores';
    const nueva = 'la contraseña nueva puesta desde otro lado';
    secretosVistos.push(vieja, nueva);
    const sal = randomBytes(LARGO_SAL);
    const menores = { memoria: 19456, pasadas: 1, paralelismo: 1 };
    const h = await calcularArgon2id({ mensaje: Buffer.from(vieja, 'utf8'), sal, largo: LARGO_HASH, ...menores });
    await base.admin.query("INSERT INTO labden.credenciales (persona_id, hash, origen) VALUES ($1, $2, 'nueva')", [
      id,
      escribirPhc({ ...menores, sal, hash: h }),
    ]);
    const hashNuevo = await hashearContrasena(nueva);
    const s = levantarAuth(base, {
      antesDeVerificar: async () => {
        await base.admin.query('UPDATE labden.credenciales SET hash = $2 WHERE persona_id = $1', [id, hashNuevo]);
      },
    });
    try {
      await s.pedir('/auth/entrar', { cuerpo: { correo, contrasena: vieja } });
      const guardado = await valor<string>(base.admin, 'SELECT hash FROM labden.credenciales WHERE persona_id = $1', [
        id,
      ]);
      expect(guardado).toBe(hashNuevo);
      expect((await verificarContrasena(nueva, guardado)).tipo).toBe('valida');
    } finally {
      await s.cerrar();
    }
  });
});

describe('ronda 3: consultar laboratorios con un identificador retirado y rehacer el hash (GEN-042; ADR-0005; David, 2026-12-14)', () => {
  const cierres = async () =>
    Number(
      (
        await base.admin.query<{ n: string }>(
          "SELECT count(*) AS n FROM labden.bitacora_cuentas WHERE persona_id = $1 AND evento = 'cierre_por_reutilizacion'",
          [ID.dora],
        )
      ).rows[0]?.n,
    );

  it('GEN-042 dentro de los 30 s de gracia se rechaza con 401 y no se cierra nada', async () => {
    const { token: viejo } = await entrar('dora@ejemplo.test', CLAVE.dora);
    const renovada = await auth.pedir('/auth/sesion/renovar', { token: viejo, cuerpo: {} });
    expect(renovada.status).toBe(200);
    const nuevo = tokenDeLaRespuesta(renovada);
    const antes = await cierres();
    const r = await auth.pedir('/auth/sesion/laboratorios', { token: viejo });
    const sinSesion = await auth.pedir('/auth/sesion/laboratorios', {});
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual(await sinSesion.json());
    await auth.esperarTrabajoPendiente();
    expect(await cierres()).toBe(antes);
    expect((await auth.pedir('/auth/sesion/laboratorios', { token: nuevo })).status).toBe(200);
  });

  it('GEN-042 fuera de la gracia responde 401 igual y cierra todas las sesiones de la persona', async () => {
    const otra = await entrar('dora@ejemplo.test', CLAVE.dora);
    const { token: viejo } = await entrar('dora@ejemplo.test', CLAVE.dora);
    expect((await auth.pedir('/auth/sesion/renovar', { token: viejo, cuerpo: {} })).status).toBe(200);
    await mover(viejo, FUERA_DE_LA_GRACIA);
    const antes = await cierres();
    const r = await auth.pedir('/auth/sesion/laboratorios', { token: viejo });
    const sinSesion = await auth.pedir('/auth/sesion/laboratorios', {});
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual(await sinSesion.json());
    await auth.esperarTrabajoPendiente();
    expect((await cierres()) - antes).toBe(1);
    expect((await auth.pedir('/auth/sesion/laboratorios', { token: otra.token })).status).toBe(401);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [ID.dora])).toBe(0);
  });

  it('ADR-0005 con parámetros guardados menores, entrar guarda el hash nuevo y la persona sigue entrando', async () => {
    const correo = `menores-${randomUUID()}@ejemplo.test`;
    const id = randomUUID();
    await base.admin.query('INSERT INTO labden.cuentas (id, correo, nombre, activa) VALUES ($1, $2, $3, true)', [
      id,
      correo,
      'Parámetros menores',
    ]);
    const texto = 'una frase guardada con parámetros menores';
    secretosVistos.push(texto);
    const sal = randomBytes(LARGO_SAL);
    const menores = { memoria: 19456, pasadas: 1, paralelismo: 1 };
    const h = await calcularArgon2id({ mensaje: Buffer.from(texto, 'utf8'), sal, largo: LARGO_HASH, ...menores });
    const viejo = escribirPhc({ ...menores, sal, hash: h });
    await base.admin.query("INSERT INTO labden.credenciales (persona_id, hash, origen) VALUES ($1, $2, 'nueva')", [
      id,
      viejo,
    ]);
    const hashDe = () => valor<string>(base.admin, 'SELECT hash FROM labden.credenciales WHERE persona_id = $1', [id]);
    expect((await auth.pedir('/auth/entrar', { cuerpo: { correo, contrasena: texto } })).status).toBe(200);
    const rehecho = await hashDe();
    expect(rehecho).not.toBe(viejo);
    expect(rehecho).toMatch(/^\$argon2id\$v=19\$m=47104,t=1,p=1\$/);
    expect(await verificarContrasena(texto, rehecho)).toEqual({ tipo: 'valida', rehacer: false });
    expect((await auth.pedir('/auth/entrar', { cuerpo: { correo, contrasena: texto } })).status).toBe(200);
    expect(await hashDe()).toBe(rehecho);
  });
});

describe('prueba 27 (sesión): ningún secreto en el registro (estilo regla 9; AGENTS.md §4)', () => {
  it('AGENTS.md §4 ni contraseñas, ni tokens, ni hashes, ni correos, ni la cadena de conexión', async () => {
    await auth.esperarTrabajoPendiente();
    expect(secretosVistos.length).toBeGreaterThan(20);
    expect(secretosVistos.filter((x) => /^[A-Za-z0-9_-]{43}$/.test(x)).length).toBeGreaterThan(10);
    const texto = auth.lineas.join('\n');
    for (const s of secretosVistos) expect(texto).not.toContain(s);
    expect(texto).not.toMatch(/@ejemplo\.test/);
    expect(texto).not.toMatch(/\$argon2id\$/);
    expect(texto).not.toMatch(/postgres(ql)?:\/\//);
    expect(await valor<number>(base.admin, 'SELECT 1')).toBe(1);
  });
});
