// Prueba 30: cierre de P5a de punta a punta, con el servicio de inicio de sesión y la API real sobre la misma base
// (plan de P5, sección 3 y prueba 30; A7). Una cuenta creada en la base entra por `POST /auth/entrar`, recibe la cookie,
// la API la reconoce (y con otra cookie responde 401), elige laboratorio y la API ve ese laboratorio; salir borra la
// cadena y la API responde 401.
// Prueba 41: cierre de P5b de punta a punta (A11; el primer operador con el script real va en la prueba 35): una
// persona recupera su contraseña y entra, y una persona nueva ve y acepta una invitación y la API la reconoce.
import { createHash, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CorreoFalsoLocal } from '@labden/correo';
import { levantarApi, nuevoToken, type ApiDePrueba } from '../apoyo/api.ts';
import { fijarContrasena, levantarAuth, ORIGEN_AUTH, tokenDeLaRespuesta, type AuthDePrueba } from '../apoyo/auth.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { ID, sembrarMundo } from '../apoyo/escenario.ts';
import { darRol, instanciarRoles, rolDe } from '../apoyo/permisos.ts';

let base: BaseDePrueba;
let auth: AuthDePrueba;
let api: ApiDePrueba;
const CLAVE_ANA = 'ana entra de punta a punta al sistema';
const CLAVE_DORA = 'dora elige su laboratorio de punta a punta';

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await instanciarRoles(base, ID.labA);
  await instanciarRoles(base, ID.labB);
  await darRol(base, ID.labA, ID.ana, 'administrador');
  await darRol(base, ID.labA, ID.dora, 'administrador');
  await darRol(base, ID.labB, ID.dora, 'administrador');
  await fijarContrasena(base, ID.ana, CLAVE_ANA);
  await fijarContrasena(base, ID.dora, CLAVE_DORA);
  auth = levantarAuth(base);
  api = levantarApi(base);
});
afterAll(async () => {
  await auth.cerrar();
  await api.cerrar();
  await base.destruir();
});

const laboratoriosQueVe = async (token: string | null) => {
  const r = await api.pedir('/prueba/laboratorios', { token });
  return { status: r.status, ids: r.status === 200 ? ((await r.json()) as { id: string }[]).map((f) => f.id) : [] };
};

describe('prueba 30: cierre de P5a de punta a punta (A7)', () => {
  it('A7 con un laboratorio: entra, la API la reconoce y otra cookie no; salir y la API responde 401', async () => {
    const r = await auth.pedir('/auth/entrar', { cuerpo: { correo: 'ana@ejemplo.test', contrasena: CLAVE_ANA } });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ siguiente: 'listo' });
    const token = tokenDeLaRespuesta(r);
    expect(await laboratoriosQueVe(token)).toEqual({ status: 200, ids: [ID.labA] });
    expect((await laboratoriosQueVe(nuevoToken())).status).toBe(401);
    expect((await auth.pedir('/auth/salir', { token, cuerpo: {} })).status).toBe(204);
    expect((await laboratoriosQueVe(token)).status).toBe(401);
  });

  it('A7 con varios: elige el laboratorio B y la API ve solo B; renovar sigue en B; salir borra la cadena', async () => {
    const r = await auth.pedir('/auth/entrar', { cuerpo: { correo: 'dora@ejemplo.test', contrasena: CLAVE_DORA } });
    expect(await r.json()).toMatchObject({ siguiente: 'elegir_laboratorio' });
    const sinElegir = tokenDeLaRespuesta(r);
    expect((await laboratoriosQueVe(sinElegir)).status).not.toBe(200);
    const elegida = await auth.pedir('/auth/sesion/laboratorio', {
      token: sinElegir,
      cuerpo: { laboratorioId: ID.labB },
    });
    expect(elegida.status).toBe(200);
    const enB = tokenDeLaRespuesta(elegida);
    expect(await laboratoriosQueVe(enB)).toEqual({ status: 200, ids: [ID.labB] });
    const renovada = await auth.pedir('/auth/sesion/renovar', { token: enB, cuerpo: {} });
    const renovado = tokenDeLaRespuesta(renovada);
    expect(await laboratoriosQueVe(renovado)).toEqual({ status: 200, ids: [ID.labB] });
    expect((await auth.pedir('/auth/salir', { token: renovado, cuerpo: {} })).status).toBe(204);
    for (const t of [sinElegir, enB, renovado]) expect((await laboratoriosQueVe(t)).status).toBe(401);
    const quedan = await base.admin.query('SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [ID.dora]);
    expect(quedan.rowCount).toBe(0);
  });
});

describe('prueba 41: cierre de P5b de punta a punta (A11)', () => {
  const tokenDelCorreo = (buzon: CorreoFalsoLocal, para: string) => {
    const m = [...buzon.enviados()].reverse().find((x) => x.para === para);
    const t = new RegExp(`${ORIGEN_AUTH}/auth/enlace#([A-Za-z0-9_-]{43})`).exec(m?.texto ?? '')?.[1];
    if (!t) throw new Error('no llegó el enlace');
    return t;
  };

  // El primer operador con el script real (A11) va en su propia base, sin operador previo: prueba 35.

  it('recuperar, canjear y entrar con la contraseña nueva; la API la reconoce', async () => {
    await base.transaccionAdmin(async (a) => {
      await a.query('SET LOCAL session_replication_role = replica');
      await a.query(
        "UPDATE labden.enlaces SET creado_en = creado_en - interval '6 minutes', vence = vence - interval '6 minutes' WHERE cuenta_id = $1",
        [ID.ana],
      );
    });
    expect((await auth.pedir('/auth/recuperar', { cuerpo: { correo: 'ana@ejemplo.test' } })).status).toBe(202);
    await auth.esperarTrabajoPendiente();
    const token = tokenDelCorreo(auth.buzon, 'ana@ejemplo.test');
    const nueva = 'la frase nueva que eligió en el enlace';
    expect((await auth.pedir('/auth/enlace/canjear', { cuerpo: { token, contrasena: nueva } })).status).toBe(200);
    const e = await auth.pedir('/auth/entrar', { cuerpo: { correo: 'ana@ejemplo.test', contrasena: nueva } });
    expect(e.status).toBe(200);
    expect(await laboratoriosQueVe(tokenDeLaRespuesta(e))).toEqual({ status: 200, ids: [ID.labA] });
  });

  it('una persona nueva ve la invitación, la acepta y la API la ve en el laboratorio', async () => {
    const invitacion = randomBytes(32).toString('base64url');
    await base.admin.query(
      `INSERT INTO labden.invitaciones (laboratorio_id, token_hash, correo, tipo_relacion, roles_propuestos, origen, vence)
       VALUES ($1, $2, 'llega-nueva@ejemplo.test', 'personal', $3::uuid[], 'operador', clock_timestamp() + interval '72 hours')`,
      [
        ID.labA,
        createHash('sha256').update(invitacion, 'utf8').digest(),
        [await rolDe(base, ID.labA, 'administrador')],
      ],
    );
    const vista = await auth.pedir('/auth/invitacion/ver', { cuerpo: { token: invitacion } });
    expect(await vista.json()).toEqual({ laboratorio: 'Laboratorio A' });
    const r = await auth.pedir('/auth/invitacion/aceptar', {
      cuerpo: {
        token: invitacion,
        correo: 'llega-nueva@ejemplo.test',
        nombre: 'Llega Nueva',
        contrasena: 'la frase de quien llega nueva',
      },
    });
    expect(r.status).toBe(200);
    expect(await laboratoriosQueVe(tokenDeLaRespuesta(r))).toEqual({ status: 200, ids: [ID.labA] });
    expect((await auth.pedir('/auth/invitacion/ver', { cuerpo: { token: invitacion } })).status).toBe(404);
  });
});
