// Orden único de candados del servicio de inicio de sesión (B1, auditor-fable, 2026-12-15) contra Postgres real con la
// cuenta `labden_auth`: en cada transacción que bloquea o cambia sesiones, la credencial o enlaces de una persona, la
// primera sentencia que bloquea algo de esa persona es la de su fila en `labden.cuentas`. Así ningún `DELETE … WHERE
// persona_id` pierde la sesión que otra transacción renovaba a la vez, y dos transacciones de la misma persona nunca se
// bloquean en orden cruzado (interbloqueo y 500). Las pruebas de la carrera con dos conexiones están en
// recuperacion.prueba.ts, contrasena.prueba.ts y sesion.prueba.ts.
// Alcance: revisa el texto de las sentencias que manda el servicio; no ve los candados que toman los disparadores ni
// las funciones de la base. Elegir laboratorio, salir y aceptar con sesión quedan cubiertos por pasar por
// `conPresentada`, como renovar, que sí se revisa aquí.
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CorreoFalsoLocal } from '@labden/correo';
import { fijarContrasena, levantarAuth, ORIGEN_AUTH, tokenDeLaRespuesta, type AuthDePrueba } from '../apoyo/auth.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { ID, sembrarMundo } from '../apoyo/escenario.ts';

let base: BaseDePrueba;
let auth: AuthDePrueba;

const hash = (t: string) => createHash('sha256').update(t, 'utf8').digest();
const CLAVE = 'la frase larga de ana para los candados';
const BLOQUEA_CUENTA = /FROM labden\.cuentas[\s\S]*FOR UPDATE/i;
// P5c (24.1 y 24.7): la bandeja de correos de cuenta también es de la persona.
const TOCA_A_LA_PERSONA =
  /(FROM labden\.(sesiones|credenciales|enlaces|correos_de_cuenta)\b[\s\S]*FOR UPDATE)|((DELETE FROM|INSERT INTO|UPDATE) labden\.(sesiones|credenciales|enlaces|correos_de_cuenta)\b)/i;

/** Las transacciones (de BEGIN a COMMIT o ROLLBACK) de lo que el servicio mandó desde el último `reiniciarCuentas`. */
function transacciones(textos: readonly string[]): string[][] {
  const todas: string[][] = [];
  let actual: string[] | null = null;
  for (const t of textos) {
    if (/^\s*BEGIN/i.test(t)) actual = [];
    else if (/^\s*(COMMIT|ROLLBACK)/i.test(t)) {
      if (actual) todas.push(actual);
      actual = null;
    } else actual?.push(t);
  }
  return todas;
}

/** En cada transacción que toca a la persona, el candado de la cuenta va antes que lo demás. */
function revisarOrden(nombre: string): void {
  const relevantes = transacciones(auth.consultas.textos).filter((tx) => tx.some((t) => TOCA_A_LA_PERSONA.test(t)));
  expect(relevantes.length, nombre).toBeGreaterThan(0);
  for (const tx of relevantes) {
    const cuenta = tx.findIndex((t) => BLOQUEA_CUENTA.test(t));
    const primera = tx.findIndex((t) => TOCA_A_LA_PERSONA.test(t) && !BLOQUEA_CUENTA.test(t));
    expect(cuenta, `${nombre}: bloquea la cuenta`).toBeGreaterThanOrEqual(0);
    expect(cuenta, `${nombre}: la cuenta antes que lo demás`).toBeLessThan(primera);
  }
}

async function entrar(direccion = '203.0.113.90'): Promise<string> {
  const r = await auth.pedir('/auth/entrar', { cuerpo: { correo: 'ana@ejemplo.test', contrasena: CLAVE }, direccion });
  expect(r.status).toBe(200);
  return tokenDeLaRespuesta(r) ?? '';
}

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  auth = levantarAuth(base);
});
afterAll(async () => {
  await auth.cerrar();
  await base.destruir();
});

describe('B1 orden único de candados: la cuenta primero (auditor-fable, 2026-12-15)', () => {
  it('entrar, renovar, cambiar la contraseña, salir de todos lados y canjear el enlace', async () => {
    await fijarContrasena(base, ID.ana, CLAVE);

    auth.reiniciarCuentas();
    const token = await entrar();
    revisarOrden('entrar');

    auth.reiniciarCuentas();
    const renovada = await auth.pedir('/auth/sesion/renovar', { token, cuerpo: {} });
    expect(renovada.status).toBe(200);
    revisarOrden('renovar');

    auth.reiniciarCuentas();
    const cambio = await auth.pedir('/auth/contrasena', {
      cuerpo: { actual: CLAVE, nueva: 'otra frase larga para los candados' },
      token: tokenDeLaRespuesta(renovada),
      direccion: '203.0.113.91',
    });
    expect(cambio.status).toBe(200);
    revisarOrden('cambiar');
    await fijarContrasena(base, ID.ana, CLAVE);

    const otra = await entrar('203.0.113.92');
    auth.reiniciarCuentas();
    expect((await auth.pedir('/auth/salir-de-todos', { token: otra, cuerpo: {} })).status).toBe(204);
    revisarOrden('salir de todos lados');

    // P5c (24.1): el pedido, tomar y cerrar del correo de recuperación.
    auth.reiniciarCuentas();
    expect(
      (await auth.pedir('/auth/recuperar', { cuerpo: { correo: 'ana@ejemplo.test' }, direccion: '203.0.113.95' }))
        .status,
    ).toBe(202);
    await auth.esperarTrabajoPendiente();
    const bandeja = transacciones(auth.consultas.textos).filter((tx) =>
      tx.some((t) => /labden\.correos_de_cuenta/i.test(t) && TOCA_A_LA_PERSONA.test(t)),
    );
    expect(bandeja.length, 'pedido, tomar y cerrar').toBe(3);
    revisarOrden('recuperar: pedido, tomar y cerrar');
    await base.admin.query('DELETE FROM labden.correos_de_cuenta');
    await base.transaccionAdmin(async (a) => {
      await a.query('SET LOCAL session_replication_role = replica');
      await a.query(
        "UPDATE labden.enlaces SET creado_en = creado_en - interval '6 minutes', vence = vence - interval '6 minutes'",
      );
    });

    const buzon = new CorreoFalsoLocal();
    const conBuzon = levantarAuth(base, { correo: buzon });
    try {
      expect((await conBuzon.pedir('/auth/recuperar', { cuerpo: { correo: 'ana@ejemplo.test' } })).status).toBe(202);
      await conBuzon.esperarTrabajoPendiente();
      const enlace = buzon
        .enviados()
        .at(-1)
        ?.texto.match(new RegExp(`${ORIGEN_AUTH}/auth/enlace#([A-Za-z0-9_-]{43})`));
      auth.reiniciarCuentas();
      const canje = await auth.pedir('/auth/enlace/canjear', {
        cuerpo: { token: enlace?.[1] ?? '', contrasena: 'una frase del canje para los candados' },
        direccion: '203.0.113.93',
      });
      expect(canje.status).toBe(200);
      revisarOrden('canjear');
    } finally {
      await conBuzon.cerrar();
    }
  });

  it('el cierre por reutilización de GEN-042 también bloquea la cuenta antes de borrar', async () => {
    await fijarContrasena(base, ID.ana, CLAVE);
    const token = await entrar('203.0.113.94');
    const renovada = await auth.pedir('/auth/sesion/renovar', { token, cuerpo: {} });
    expect(renovada.status).toBe(200);
    // Simula el paso del tiempo: el identificador viejo queda retirado fuera de la gracia.
    await base.transaccionAdmin(async (a) => {
      await a.query('SET LOCAL session_replication_role = replica');
      await a.query(
        "UPDATE labden.sesiones SET retirada_en = clock_timestamp() - interval '31 seconds' WHERE token_hash = $1",
        [hash(token)],
      );
    });
    auth.reiniciarCuentas();
    expect((await auth.pedir('/auth/sesion/renovar', { token, cuerpo: {} })).status).toBe(401);
    await auth.esperarTrabajoPendiente();
    const cierre = transacciones(auth.consultas.textos).filter((tx) =>
      tx.some((t) => /DELETE FROM labden\.sesiones WHERE persona_id/i.test(t)),
    );
    expect(cierre).toHaveLength(1);
    revisarOrden('cierre por reutilización');
  });
});
