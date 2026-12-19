// Capa de datos de la API contra Postgres real (plan de P4, sección 6): la API levantada en el mismo proceso, conectada
// como `labden_app` (sin BYPASSRLS), con las rutas de prueba de T10. Pruebas 1 a 8, 10, 12, 14, 15 y 19 a 25.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { levantarApi, nuevoToken, type ApiDePrueba } from '../apoyo/api.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { contar, valor } from '../apoyo/comprobar.ts';
import { abrirSesion, HASH_TOKEN, ID, sembrarMundo, sembrarTipoDePrueba } from '../apoyo/escenario.ts';
import { darRol, instanciarRoles, relacionDe } from '../apoyo/permisos.ts';
import { ajustarServidor, registroDelServidor, restablecerServidor } from '../apoyo/servidor.ts';

let base: BaseDePrueba;
let api: ApiDePrueba;
const tokens: string[] = [];
const extras: ApiDePrueba[] = [];

const sesion = (token: string) => HASH_TOKEN(`'${token}'`);
async function token(o: Parameters<typeof abrirSesion>[2]): Promise<string> {
  const t = nuevoToken();
  tokens.push(t);
  await abrirSesion(base, t, o);
  return t;
}
async function retirarHace(t: string, intervalo: string): Promise<void> {
  await base.transaccion('labden_auth', (c) =>
    c.query(
      `UPDATE labden.sesiones SET retirada_en = clock_timestamp() - $1::interval WHERE token_hash = ${sesion(t)}`,
      [intervalo],
    ),
  );
}
const cuerpo = async (r: Response) => (await r.json()) as { error?: { codigo: string; mensaje: string } };
const otraApi = (o: Parameters<typeof levantarApi>[1]) => {
  const a = levantarApi(base, o);
  extras.push(a);
  return a;
};

let tAna: string;
let tBeto: string;
let tAnaSinLab: string;
let tOscar: string;
let relacionAnaA: string;
let relacionDoraB: string;

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await sembrarTipoDePrueba(base);
  await instanciarRoles(base, ID.labA);
  await instanciarRoles(base, ID.labB);
  await darRol(base, ID.labA, ID.ana, 'administrador');
  tAna = await token({ persona: ID.ana, laboratorio: ID.labA });
  tBeto = await token({ persona: ID.beto, laboratorio: ID.labB });
  tAnaSinLab = await token({ persona: ID.ana, laboratorio: null });
  tOscar = await token({ persona: ID.oscar, laboratorio: ID.labA, estado: 'pasado', modo: 'acompanamiento' });
  relacionAnaA = await relacionDe(base, ID.labA, ID.ana);
  relacionDoraB = await relacionDe(base, ID.labB, ID.dora);
  api = levantarApi(base);
});
afterEach(() => {
  api.aviso.demoraMs = 0;
});
afterAll(async () => {
  await Promise.all([api, ...extras].map((a) => a.cerrar().catch(() => undefined)));
  await base.destruir();
});

describe('prueba 1 y 19: sin sesión válida, 401 con el mismo cuerpo y el manejador no corre (GEN-016, GEN-045, T6)', () => {
  it('GEN-016 sin cookie, vacía, con forma inválida, inventada, vencida, inactiva y retirada', async () => {
    const vencida = await token({ persona: ID.ana, laboratorio: ID.labA, autenticadaHace: '13 hours' });
    const inactiva = await token({ persona: ID.ana, laboratorio: ID.labA });
    await base.admin.query(
      `UPDATE labden.sesiones SET ultimo_uso = clock_timestamp() - interval '31 minutes' WHERE token_hash = ${sesion(inactiva)}`,
    );
    const retirada = await token({ persona: ID.ana, laboratorio: ID.labA });
    await retirarHace(retirada, '1 minute');
    const antes = api.corridas['laboratorios'] ?? 0;
    const respuestas = [
      await api.pedir('/prueba/laboratorios'),
      await api.pedir('/prueba/laboratorios', { cookieCruda: '__Host-labden-sesion=' }),
      await api.pedir('/prueba/laboratorios', { token: 'corto' }),
      await api.pedir('/prueba/laboratorios', { token: `${nuevoToken().slice(0, 42)}!` }),
      await api.pedir('/prueba/laboratorios', { token: nuevoToken() }),
      await api.pedir('/prueba/laboratorios', { token: vencida }),
      await api.pedir('/prueba/laboratorios', { token: inactiva }),
      await api.pedir('/prueba/laboratorios', { token: retirada }),
    ];
    const cuerpos = await Promise.all(respuestas.map((r) => r.text()));
    expect(respuestas.map((r) => r.status)).toEqual(Array(8).fill(401));
    expect(new Set(cuerpos).size).toBe(1);
    expect(JSON.parse(cuerpos[0] ?? '')).toEqual({
      error: { codigo: 'SIN_SESION', mensaje: 'Inicia sesión para continuar.' },
    });
    expect(api.corridas['laboratorios'] ?? 0).toBe(antes);
  });

  it('T3 el token no se acepta desde una cabecera, otra cookie ni la URL', async () => {
    const intentos = [
      await api.pedir('/prueba/laboratorios', { cabeceras: { authorization: `Bearer ${tAna}` } }),
      await api.pedir('/prueba/laboratorios', { cabeceras: { 'x-labden-sesion': tAna } }),
      await api.pedir('/prueba/laboratorios', { cookieCruda: `labden-sesion=${tAna}` }),
      await api.pedir(`/prueba/laboratorios?sesion=${tAna}`),
    ];
    expect(intentos.map((r) => r.status)).toEqual([401, 401, 401, 401]);
    expect((await api.pedir('/prueba/laboratorios', { token: tAna })).status).toBe(200);
  });

  it('GEN-016 prueba 19: una sesión válida sin laboratorio elegido recibe 403, no 401 ni 503', async () => {
    const r = await api.pedir('/prueba/laboratorios', { token: tAnaSinLab });
    expect(r.status).toBe(403);
    expect((await cuerpo(r)).error?.codigo).toBe('PROHIBIDO');
  });
});

describe('prueba 2: aislamiento entre laboratorios por la API (GEN-004, GEN-104; plantilla adaptada)', () => {
  it('GEN-104 el recurso de B responde 404, igual que uno que no existe', async () => {
    const ajeno = await api.pedir(`/prueba/laboratorios/${ID.labB}`, { token: tAna });
    const inexistente = await api.pedir('/prueba/laboratorios/00000000-0000-4000-8000-000000000000', { token: tAna });
    expect(ajeno.status).toBe(404);
    expect(inexistente.status).toBe(404);
    expect(await ajeno.text()).toBe(await inexistente.text());
    expect((await api.pedir(`/prueba/laboratorios/${ID.labA}`, { token: tAna })).status).toBe(200);
  });

  it('GEN-104 el recurso de B no aparece en la lista de A', async () => {
    const lista = await (await api.pedir('/prueba/laboratorios', { token: tAna })).text();
    expect(lista).toContain(ID.labA);
    expect(lista).not.toContain(ID.labB);
    const ordenes = await (await api.pedir('/prueba/ordenes', { token: tAna })).text();
    expect(ordenes).toContain(ID.ordenA);
    expect(ordenes).not.toContain(ID.ordenB);
  });

  it('GEN-104 la relación de otra persona en B responde 404; la propia en A, 200', async () => {
    expect((await api.pedir(`/prueba/equipo/${relacionDoraB}`, { token: tAna })).status).toBe(404);
    expect((await api.pedir(`/prueba/equipo/${relacionAnaA}`, { token: tAna })).status).toBe(200);
  });

  it('GEN-104 cambiar o borrar un recurso de B responde 404 y no lo toca', async () => {
    expect((await api.pedir(`/prueba/ordenes/${ID.ordenB}`, { token: tAna })).status).toBe(404);
    expect((await api.pedir(`/prueba/ordenes/${ID.ordenB}`, { token: tAna, metodo: 'PATCH' })).status).toBe(404);
    expect((await api.pedir(`/prueba/ordenes/${ID.ordenB}`, { token: tAna, metodo: 'DELETE' })).status).toBe(404);
    expect(await valor(base.admin, 'SELECT descripcion FROM labden_prueba.ordenes WHERE id = $1', [ID.ordenB])).toBe(
      'Orden de B',
    );
  });
});

describe('pruebas 3 a 5: permisos en la base (GEN-014, GEN-016, GEN-110)', () => {
  it('GEN-016 prueba 3: sin el permiso, 403 con el mismo cuerpo para un id de A y uno de B', async () => {
    const corridasAntes = api.corridas['laboratorio'] ?? 0;
    const deA = await api.pedir(`/prueba/laboratorios/${ID.labA}`, { token: tBeto });
    const deB = await api.pedir(`/prueba/laboratorios/${ID.labB}`, { token: tBeto });
    expect([deA.status, deB.status]).toEqual([403, 403]);
    expect(await deA.text()).toBe(await deB.text());
    expect(api.corridas['laboratorio'] ?? 0).toBe(corridasAntes);
  });

  it('GEN-014 prueba 4: quitar un permiso vale desde la siguiente petición, sin cerrar la sesión', async () => {
    await darRol(base, ID.labA, ID.dora, 'administrador');
    const tDora = await token({ persona: ID.dora, laboratorio: ID.labA });
    expect((await api.pedir('/prueba/laboratorios', { token: tDora })).status).toBe(200);
    await base.admin.query('DELETE FROM labden.roles_personas WHERE relacion_id = $1', [
      await relacionDe(base, ID.labA, ID.dora),
    ]);
    expect((await api.pedir('/prueba/laboratorios', { token: tDora })).status).toBe(403);
  });

  it('GEN-110 prueba 5 (provisional, David 2026-12-12): en acompañamiento, una ruta con permiso recibe 403', async () => {
    expect((await api.pedir('/prueba/laboratorios', { token: tOscar })).status).toBe(403);
  });
});

describe('pruebas 6 y 7: el token no aparece en la base ni en su registro (ADR-0002 C1)', () => {
  it('ADR-0002 C1 prueba 6: no aparece en pg_stat_activity mientras corre una consulta lenta', async () => {
    const otra = await base.cliente('labden_app');
    const lenta = api.pedir('/prueba/lenta?ms=1500', { token: tAna });
    const vistas: string[] = [];
    const hasta = Date.now() + 5000;
    while (Date.now() < hasta && !vistas.some((q) => q.includes('pg_sleep'))) {
      const r = await otra.query<{ query: string }>(
        "SELECT query FROM pg_stat_activity WHERE usename = 'labden_app' AND application_name = 'labden-api'",
      );
      vistas.push(...r.rows.map((f) => f.query));
      await new Promise((ok) => setTimeout(ok, 20));
    }
    expect((await lenta).status).toBe(200);
    expect(vistas.some((q) => q.includes('pg_sleep'))).toBe(true);
    for (const t of tokens) expect(vistas.join('\n')).not.toContain(t);
  });

  it('ADR-0002 C1 prueba 7: con los parámetros en 0 no aparece en el registro; con -1 sí (control)', async () => {
    const nombres = ['log_statement', 'log_parameter_max_length', 'log_parameter_max_length_on_error'];
    try {
      await ajustarServidor(base.admin, {
        log_statement: 'all',
        log_parameter_max_length: '0',
        log_parameter_max_length_on_error: '0',
      });
      const oculto = await token({ persona: ID.ana, laboratorio: ID.labA });
      expect((await api.pedir('/prueba/laboratorios', { token: oculto })).status).toBe(200);
      await ajustarServidor(base.admin, { log_parameter_max_length: '-1' });
      const control = await token({ persona: ID.ana, laboratorio: ID.labA });
      expect((await api.pedir('/prueba/laboratorios', { token: control })).status).toBe(200);
      await new Promise((ok) => setTimeout(ok, 500));
      const registro = registroDelServidor(base.entorno);
      expect(registro).toContain(control);
      expect(registro).not.toContain(oculto);
    } finally {
      await restablecerServidor(base.admin, nombres);
    }
  });
});

describe('pruebas 8, 10, 20 a 22: la transacción y la conexión (ADR-0002 C6, GEN-045, T1)', () => {
  it('ADR-0002 C6 prueba 8: una transacción que se pasa del tiempo se corta, responde sin detalles y el grupo sigue sano', async () => {
    const r = await api.pedir('/prueba/tiempo', { token: tAna });
    expect(r.status).toBe(500);
    expect(await cuerpo(r)).toEqual({
      error: { codigo: 'ERROR_INTERNO', mensaje: 'Ocurrió un error inesperado. Intenta de nuevo más tarde.' },
    });
    expect((await api.pedir('/prueba/laboratorios', { token: tAna })).status).toBe(200);
    expect(api.grupo.totalCount).toBe(api.grupo.idleCount);
  });

  it('GEN-045 prueba 10: con la base caída, 503 sin detalles y el manejador no corre', async () => {
    const caida = otraApi({ url: 'postgres://labden_app:clave@127.0.0.1:1/nada' });
    const r = await caida.pedir('/prueba/laboratorios', { token: tAna });
    expect(r.status).toBe(503);
    expect(await cuerpo(r)).toEqual({
      error: {
        codigo: 'SERVICIO_NO_DISPONIBLE',
        mensaje: 'El servicio no está disponible. Intenta de nuevo en unos minutos.',
      },
    });
    expect(caida.corridas['laboratorios']).toBeUndefined();
  });

  it('T1 prueba 20: si el manejador lanza después de escribir, o devuelve un 4xx, la escritura se deshace', async () => {
    const cuantas = () => contar(base.admin, "SELECT 1 FROM labden.bitacora WHERE accion = 'prueba_consulta'");
    const antes = await cuantas();
    expect((await api.pedir('/prueba/bitacora-y-falla', { token: tAna })).status).toBe(500);
    expect((await api.pedir('/prueba/bitacora-y-falla?modo=4xx', { token: tAna })).status).toBe(409);
    expect(await cuantas()).toBe(antes);
    expect((await api.pedir('/prueba/bitacora-y-falla?modo=nada', { token: tAna })).status).toBe(500);
    expect((await api.pedir('/prueba/bitacora-y-falla?modo=atrapa', { token: tAna })).status).toBe(500);
    expect(await cuantas()).toBe(antes);
    expect((await api.pedir('/prueba/sin-esperar-dentro', { token: tAna })).status).toBe(500);
    await new Promise((ok) => setTimeout(ok, 300));
    expect(await cuantas()).toBe(antes);
    // Control: la misma escritura con un 200 sí queda (la prueba puede fallar).
    expect((await api.pedir('/prueba/bitacora-y-falla?modo=ok', { token: tAna })).status).toBe(200);
    expect(await cuantas()).toBe(antes + 1);
  });

  it('T1 prueba 21: si el COMMIT falla, la respuesta es un error y no el 200 del manejador', async () => {
    const cortada = otraApi({
      enElManejador: async (pid) => {
        await base.admin.query('SELECT pg_terminate_backend($1)', [pid]);
        await new Promise((ok) => setTimeout(ok, 100));
      },
    });
    const r = await cortada.pedir('/prueba/commit-falla', { token: tAna });
    expect(r.status).toBe(500);
    expect((await cuerpo(r)).error?.codigo).toBe('ERROR_INTERNO');
    expect((await cortada.pedir('/prueba/laboratorios', { token: tAna })).status).toBe(200);
  });

  it('T1 prueba 22: treinta 401, 403 y 404 seguidos no agotan el grupo y ninguna conexión conserva app.sesion', async () => {
    for (let i = 0; i < 10; i++) {
      expect((await api.pedir('/prueba/laboratorios', { token: nuevoToken() })).status).toBe(401);
      expect((await api.pedir('/prueba/laboratorios', { token: tBeto })).status).toBe(403);
      expect((await api.pedir(`/prueba/laboratorios/${ID.labB}`, { token: tAna })).status).toBe(404);
    }
    expect(api.grupo.totalCount).toBeLessThanOrEqual(10);
    expect(api.grupo.idleCount).toBe(api.grupo.totalCount);
    const conexiones = await Promise.all(Array.from({ length: api.grupo.totalCount }, () => api.grupo.connect()));
    try {
      for (const c of conexiones) {
        const r = await c.query<{ s: string | null }>("SELECT nullif(current_setting('app.sesion', true), '') AS s");
        expect(r.rows[0]?.s ?? null).toBeNull();
      }
    } finally {
      for (const c of conexiones) c.release();
    }
  });

  it('T1 prueba 22: una consulta lanzada sin esperar no corre después de cerrar la transacción', async () => {
    expect((await api.pedir('/prueba/sin-esperar', { token: tAna })).status).toBe(200);
    await new Promise((ok) => setTimeout(ok, 150));
    expect(api.erroresTardios.at(-1)).toBeInstanceOf(Error);
    expect((api.erroresTardios.at(-1) as Error).name).toBe('ErrorEjecutorCerrado');
  });
});

describe('prueba 12: identificador retirado (GEN-042, D-P4-1)', () => {
  it('GEN-042 un token retirado avisa una vez, después de devolver la conexión, y responde 401 como los demás', async () => {
    const retirada = await token({ persona: ID.ana, laboratorio: ID.labA });
    await retirarHace(retirada, '1 minute');
    const antes = api.aviso.llamadas.length;
    const r = await api.pedir('/prueba/laboratorios', { token: retirada });
    // P5c: el despachador anota la bandeja antes de llamar; se espera la llamada antes de la siguiente petición para
    // que el conteo de conexiones no incluya la de esa otra petición.
    await vi.waitFor(() => {
      expect(api.aviso.llamadas.length).toBeGreaterThan(antes);
    });
    const inventado = await api.pedir('/prueba/laboratorios', { token: nuevoToken() });
    expect(r.status).toBe(401);
    expect(await r.text()).toBe(await inventado.text());
    const nuevas = api.aviso.llamadas.slice(antes);
    expect(nuevas).toEqual([{ token: retirada, conexionesEnUso: 0 }]);
  });

  it('D-P4-1 con un puerto que tarda 2 segundos, la respuesta llega antes de que termine el aviso', async () => {
    const retirada = await token({ persona: ID.ana, laboratorio: ID.labA });
    await retirarHace(retirada, '1 minute');
    api.aviso.demoraMs = 2000;
    const terminadosAntes = api.aviso.terminados;
    const inicio = Date.now();
    expect((await api.pedir('/prueba/laboratorios', { token: retirada })).status).toBe(401);
    expect(Date.now() - inicio).toBeLessThan(1500);
    expect(api.aviso.terminados).toBe(terminadosAntes);
  });

  it('GEN-042 un token dentro de la gracia sigue funcionando y no avisa', async () => {
    const gracia = await token({ persona: ID.ana, laboratorio: ID.labA });
    await retirarHace(gracia, '0 seconds');
    const antes = api.aviso.llamadas.length;
    expect((await api.pedir('/prueba/laboratorios', { token: gracia })).status).toBe(200);
    expect(api.aviso.llamadas.length).toBe(antes);
  });
});

describe('pruebas 15, 23 y 25: el último uso y las dos transacciones (ADR-0002, T1, T4)', () => {
  const ultimoUso = (t: string) =>
    valor<boolean>(
      base.admin,
      `SELECT ultimo_uso > clock_timestamp() - interval '1 minute' FROM labden.sesiones WHERE token_hash = ${sesion(t)}`,
    );

  it('GEN-037 prueba 15: tocar_sesion mueve el último uso en una ruta con permiso y no en una pública', async () => {
    const t = await token({ persona: ID.ana, laboratorio: ID.labA });
    await base.admin.query(
      `UPDATE labden.sesiones SET ultimo_uso = clock_timestamp() - interval '10 minutes' WHERE token_hash = ${sesion(t)}`,
    );
    expect((await api.pedir('/salud', { token: t })).status).toBe(200);
    expect(await ultimoUso(t)).toBe(false);
    expect((await api.pedir('/prueba/laboratorios', { token: t })).status).toBe(200);
    expect(await ultimoUso(t)).toBe(true);
  });

  it('T4 prueba 23: la rápida no espera a la lenta y el servicio de sesión puede borrar la fila mientras sigue', async () => {
    const t = await token({ persona: ID.ana, laboratorio: ID.labA });
    const lenta = api.pedir('/prueba/lenta?ms=2000', { token: t });
    await new Promise((ok) => setTimeout(ok, 200));
    const inicio = Date.now();
    expect((await api.pedir('/prueba/laboratorios', { token: t })).status).toBe(200);
    expect(Date.now() - inicio).toBeLessThan(1000);
    const inicioBorrado = Date.now();
    await base.transaccion('labden_auth', (c) =>
      c.query(`DELETE FROM labden.sesiones WHERE token_hash = ${sesion(t)}`),
    );
    expect(Date.now() - inicioBorrado).toBeLessThan(1000);
    expect((await lenta).status).toBe(200);
  });

  it('GEN-016 prueba 25: si la sesión se borra entre las dos transacciones, 401 y no 403', async () => {
    const t = await token({ persona: ID.ana, laboratorio: ID.labA });
    const entre = otraApi({
      entrePasos: async () => {
        await base.transaccion('labden_auth', (c) =>
          c.query(`DELETE FROM labden.sesiones WHERE token_hash = ${sesion(t)}`),
        );
      },
    });
    const r = await entre.pedir('/prueba/laboratorios', { token: t });
    expect(r.status).toBe(401);
    expect(entre.corridas['laboratorios']).toBeUndefined();
  });
});

describe('prueba 14: el token no aparece en el registro de la API ni en ningún error (estilo regla 9)', () => {
  it('AGENTS.md §4 ninguna línea registrada en esta suite lleva un token', () => {
    const todo = [api, ...extras].flatMap((a) => a.lineas).join('\n');
    expect(todo.length).toBeGreaterThan(0);
    for (const t of tokens) expect(todo).not.toContain(t);
  });
});
