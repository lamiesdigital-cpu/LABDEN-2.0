// Recuperar la contraseña y canjear el enlace (P5b) contra Postgres real con la cuenta `labden_auth` (plan de P5,
// sección 8): pruebas 31 a 35, 39, 40 y 57, y la parte con base de la 4. ADR-0008 §4; GEN-011, GEN-032, GEN-033 (b),
// GEN-034, GEN-036; ACC-012, ACC-041; A11; F3, F7 y P4 del plan; ASVS 6.4.1, 6.4.3, 6.5.1, 6.6.2, 7.6.2.
import { createHash, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CorreoFalsoLocal, type MensajeCorreo, type PuertoCorreo } from '@labden/correo';
import { instalarPrimerOperador } from '../../../db/primer-operador.ts';
import { claveDeCuenta } from '../../../apps/auth/src/freno/freno.logica.ts';
import {
  fijarContrasena,
  levantarAuth,
  ORIGEN_AUTH,
  renovacionEnVuelo,
  tokenDeLaRespuesta,
  type AuthDePrueba,
} from '../apoyo/auth.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { contar } from '../apoyo/comprobar.ts';
import { darFactor, ID, sembrarMundo } from '../apoyo/escenario.ts';

let base: BaseDePrueba;
let auth: AuthDePrueba;

const hash = (t: string) => createHash('sha256').update(t, 'utf8').digest();
const CLAVE_ANA = 'la primera frase larga de ana';
const NUEVA = 'otra frase larga que ana recordará';
const ID_INACTIVA = 'f2000000-0000-4000-8000-000000000000';
const FORMA_DEL_ENLACE = new RegExp(`^${ORIGEN_AUTH}/auth/enlace#([A-Za-z0-9_-]{43})$`);

/** El enlace del último correo a ese destinatario. */
function enlaceDe(buzon: CorreoFalsoLocal, para: string): string {
  const m = [...buzon.enviados()].reverse().find((x) => x.para === para);
  if (!m) throw new Error('no llegó correo');
  const linea = m.texto.split(/\s+/).find((p) => p.startsWith(`${ORIGEN_AUTH}/auth/enlace#`));
  const token = FORMA_DEL_ENLACE.exec(linea ?? '')?.[1];
  if (!token) throw new Error('el correo no trae el enlace');
  return token;
}
const recuperar = (correo: string, direccion = '203.0.113.30') =>
  auth.pedir('/auth/recuperar', { cuerpo: { correo }, direccion });
const canjear = (token: string, contrasena: string, direccion = '203.0.113.31') =>
  auth.pedir('/auth/enlace/canjear', { cuerpo: { token, contrasena }, direccion });
const enlacesAbiertos = (persona: string) =>
  contar(
    base.admin,
    "SELECT 1 FROM labden.enlaces WHERE cuenta_id = $1 AND tipo = 'recuperacion' AND usado_en IS NULL",
    [persona],
  );
/** Envejece los enlaces de la persona (el disparador no deja mover `creado_en`; aquí se simula el paso del tiempo). */
const envejecerEnlaces = (persona: string, minutos: number) =>
  base.transaccionAdmin(async (a) => {
    await a.query('SET LOCAL session_replication_role = replica');
    await a.query(
      `UPDATE labden.enlaces SET creado_en = creado_en - make_interval(mins => $2), vence = vence - make_interval(mins => $2)
        WHERE cuenta_id = $1`,
      [persona, minutos],
    );
  });
const eventos = (persona: string, evento: string) =>
  contar(base.admin, 'SELECT 1 FROM labden.bitacora_cuentas WHERE persona_id = $1 AND evento = $2', [persona, evento]);

async function pedirYCanjearToken(correo: string, persona: string): Promise<string> {
  await envejecerEnlaces(persona, 6);
  const r = await recuperar(correo);
  expect(r.status).toBe(202);
  await auth.esperarTrabajoPendiente();
  return enlaceDe(auth.buzon, correo);
}

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
  await base.admin.query(
    "INSERT INTO labden.cuentas (id, correo, nombre, activa) VALUES ($1, 'inactiva2@ejemplo.test', 'Inactiva', false)",
    [ID_INACTIVA],
  );
  await fijarContrasena(base, ID.ana, CLAVE_ANA);
  auth = levantarAuth(base, { retenerTrabajo: true });
});
afterAll(async () => {
  await auth.cerrar();
  await base.destruir();
});
beforeEach(async () => {
  await auth.esperarTrabajoPendiente();
});

describe('31 pedir recuperación (GEN-032, GEN-033 b, GEN-036; F3 y P4)', () => {
  it('misma respuesta, cuerpo, cabeceras y sentencias antes de responder, exista o no la cuenta, con un correo lento', async () => {
    const lento = new CorreoFalsoLocal();
    const correoLento: PuertoCorreo = {
      async enviar(m: MensajeCorreo) {
        await new Promise((r) => setTimeout(r, 1500));
        await lento.enviar(m);
      },
    };
    // Las sentencias se cuentan con el trabajo de después de responder retenido, para que no se mezcle con la
    // medición siguiente; el tiempo, con el trabajo corriendo de verdad sin esperarlo.
    const otro = levantarAuth(base, { correo: correoLento, retenerTrabajo: true });
    const rapido = levantarAuth(base, { correo: correoLento });
    try {
      const medir = async (correo: string) => {
        otro.reiniciarCuentas();
        const r = await otro.pedir('/auth/recuperar', { cuerpo: { correo }, direccion: '203.0.113.40' });
        return {
          sentencias: otro.consultas.n,
          status: r.status,
          cuerpo: await r.text(),
          cabeceras: ['content-type', 'cache-control', 'referrer-policy'].map((h) => r.headers.get(h)),
        };
      };
      await envejecerEnlaces(ID.beto, 6);
      const existe = await medir('beto@ejemplo.test');
      await otro.esperarTrabajoPendiente();
      const noExiste = await medir('nadie-aqui@ejemplo.test');
      await otro.esperarTrabajoPendiente();
      expect(existe.status).toBe(202);
      expect(existe).toEqual(noExiste);
      expect(lento.enviados().filter((m) => m.para === 'beto@ejemplo.test')).toHaveLength(1);
      expect(lento.enviados().filter((m) => m.para === 'nadie-aqui@ejemplo.test')).toHaveLength(0);
      // La respuesta no espera al correo de 1,5 s.
      await envejecerEnlaces(ID.beto, 6);
      const inicio = performance.now();
      const r = await rapido.pedir('/auth/recuperar', { cuerpo: { correo: 'beto@ejemplo.test' } });
      expect(r.status).toBe(202);
      expect(performance.now() - inicio).toBeLessThan(1000);
      await rapido.esperarTrabajoPendiente();
      expect(lento.enviados().filter((m) => m.para === 'beto@ejemplo.test')).toHaveLength(2);
    } finally {
      await otro.cerrar();
      await rapido.cerrar();
    }
  });

  it('como máximo un correo cada 5 minutos por cuenta; el segundo responde igual y no envía', async () => {
    await envejecerEnlaces(ID.ana, 6);
    const antes = auth.buzon.enviados().length;
    const r1 = await recuperar('ana@ejemplo.test');
    const r2 = await recuperar('ANA@ejemplo.test');
    expect([r1.status, r2.status]).toEqual([202, 202]);
    expect(await r1.text()).toBe(await r2.text());
    await auth.esperarTrabajoPendiente();
    // Los dos trabajos retenidos corren a la vez: si el segundo tiene tomada la cuenta, el camino rápido del primero se
    // la salta (24.1) y lo manda el vaciado en la vuelta siguiente, que aquí se corre a mano.
    await auth.bandeja.vaciar();
    expect(auth.buzon.enviados().length - antes).toBe(1);
    expect(await eventos(ID.ana, 'recuperacion_pedida')).toBeGreaterThanOrEqual(1);
  });

  it('una cuenta inactiva no recibe nada', async () => {
    const antes = auth.buzon.enviados().length;
    expect((await recuperar('inactiva2@ejemplo.test')).status).toBe(202);
    await auth.esperarTrabajoPendiente();
    expect(auth.buzon.enviados().length).toBe(antes);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.enlaces WHERE cuenta_id = $1', [ID_INACTIVA])).toBe(0);
  });

  it('el tope por origen de recuperar es aparte del de entrar y cuenta cada petición', async () => {
    const direccion = '198.51.100.77';
    for (let i = 0; i < 3; i += 1) await recuperar(`x${String(i)}@ejemplo.test`, direccion);
    const filas = await base.admin.query<{ accion: string; fallos: number }>(
      "SELECT accion, fallos FROM labden.intentos WHERE tipo_clave = 'origen' AND accion IN ('recuperar', 'entrar') ORDER BY accion",
    );
    expect(filas.rows.some((f) => f.accion === 'recuperar' && f.fallos >= 3)).toBe(true);
    expect(filas.rows.some((f) => f.accion === 'entrar')).toBe(false);
  });
});

describe('32 enlace de recuperación (ADR-0008 §4; ACC-041; ASVS 6.4.1)', () => {
  it('uno nuevo invalida los anteriores; vence a los 15 minutos; guarda solo el sha256; el token va en el fragmento', async () => {
    const primero = await pedirYCanjearToken('ana@ejemplo.test', ID.ana);
    const segundo = await pedirYCanjearToken('ana@ejemplo.test', ID.ana);
    expect(primero).not.toBe(segundo);
    expect(await enlacesAbiertos(ID.ana)).toBe(1);
    const fila = await base.admin.query<{ minutos: number; hash: Buffer }>(
      `SELECT extract(epoch FROM vence - creado_en) / 60 AS minutos, hash FROM labden.enlaces
        WHERE cuenta_id = $1 AND usado_en IS NULL`,
      [ID.ana],
    );
    // `vence` se calcula en el VALUES y `creado_en` por omisión un instante después (dos `clock_timestamp()`); la base
    // exige `vence <= creado_en + 15 min` (enlaces_quince_minutos, 0002). Se comprueba eso, con menos de 1 s de holgura.
    const minutos = Number(fila.rows[0]?.minutos);
    expect(minutos).toBeLessThanOrEqual(15);
    expect(minutos).toBeGreaterThan(15 - 1 / 60);
    expect(fila.rows[0]?.hash.equals(hash(segundo))).toBe(true);
    // El token nunca aparece en el registro del servicio.
    expect(auth.lineas.join('\n')).not.toContain(segundo);
    expect(auth.lineas.join('\n')).not.toContain('ana@ejemplo.test');
    // El viejo ya no sirve.
    expect((await canjear(primero, NUEVA)).status).toBe(400);
  });
});

describe('33 canje (ADR-0008 §4; ASVS 6.5.1, 6.6.2)', () => {
  it('un GET de la página no consume; un POST consume una vez; el segundo responde como inválido', async () => {
    const token = await pedirYCanjearToken('ana@ejemplo.test', ID.ana);
    const pagina = await auth.pedir('/auth/enlace');
    expect(pagina.status).toBe(200);
    expect(await enlacesAbiertos(ID.ana)).toBe(1);
    const r1 = await canjear(token, 'una frase nueva y bastante larga');
    expect(r1.status).toBe(200);
    expect(await r1.json()).toEqual({ siguiente: 'entrar' });
    const r2 = await canjear(token, 'otra frase nueva y bastante larga');
    expect(r2.status).toBe(400);
    expect(((await r2.json()) as { error: { codigo: string } }).error.codigo).toBe('ENLACE_INVALIDO');
  });

  it('dos POST simultáneos: uno gana', async () => {
    const token = await pedirYCanjearToken('ana@ejemplo.test', ID.ana);
    const [a, b] = await Promise.all([
      canjear(token, 'frase simultánea número uno larga'),
      canjear(token, 'frase simultánea número dos larga'),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 400]);
  });

  it('vencido, inventado, usado y de otro tipo responden lo mismo', async () => {
    const respuesta = async (token: string) => {
      const r = await canjear(token, 'una frase cualquiera bastante larga');
      return { status: r.status, cuerpo: await r.text() };
    };
    const vencido = await pedirYCanjearToken('ana@ejemplo.test', ID.ana);
    await envejecerEnlaces(ID.ana, 16);
    const otroTipo = randomBytes(32).toString('base64url');
    await base.admin.query(
      "INSERT INTO labden.enlaces (hash, tipo, cuenta_id, vence) VALUES ($1, 'acc033_primero', $2, clock_timestamp() + interval '10 minutes')",
      [hash(otroTipo), ID.ana],
    );
    const usado = await pedirYCanjearToken('ana@ejemplo.test', ID.ana);
    expect((await canjear(usado, 'la frase que sí se queda guardada')).status).toBe(200);
    const inventado = randomBytes(32).toString('base64url');
    const todas = await Promise.all([vencido, inventado, usado, otroTipo, 'corto'].map(respuesta));
    for (const r of todas) expect(r).toEqual(todas[0]);
    expect(todas[0]?.status).toBe(400);
  });
});

describe('34 fijar la contraseña por recuperación (GEN-036; ACC-012; ASVS 6.4.3, 7.6.2)', () => {
  it('cierra todas las sesiones, reinicia el freno de la cuenta, no crea sesión y no quita el factor', async () => {
    await fijarContrasena(base, ID.dora, 'una frase de antes para entrar');
    const entra = await auth.pedir('/auth/entrar', {
      cuerpo: { correo: 'dora@ejemplo.test', contrasena: 'una frase de antes para entrar' },
    });
    expect(entra.status).toBe(200);
    await darFactor(base, ID.dora);
    const clave = claveDeCuenta('dora@ejemplo.test', Buffer.from(auth.secretoFreno, 'utf8'));
    await base.admin.query(
      "INSERT INTO labden.intentos (accion, tipo_clave, clave_hash, fallos, vence) VALUES ('entrar', 'identificador', $1, 4, clock_timestamp() + interval '1 hour')",
      [clave],
    );
    const token = await pedirYCanjearToken('dora@ejemplo.test', ID.dora);
    const r = await canjear(token, 'eligió una frase completamente nueva');
    expect(r.status).toBe(200);
    expect(tokenDeLaRespuesta(r)).toBeNull();
    expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [ID.dora])).toBe(0);
    expect(
      await contar(base.admin, "SELECT 1 FROM labden.intentos WHERE accion = 'entrar' AND clave_hash = $1", [clave]),
    ).toBe(0);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.factores_totp WHERE cuenta_id = $1', [ID.dora])).toBe(1);
    expect(await eventos(ID.dora, 'contrasena_recuperada')).toBe(1);
    expect(await eventos(ID.dora, 'enlace_usado')).toBe(1);
    const otraVez = await auth.pedir('/auth/entrar', {
      cuerpo: { correo: 'dora@ejemplo.test', contrasena: 'eligió una frase completamente nueva' },
    });
    expect(otraVez.status).toBe(200);
  });
});

describe('B1 canjear cierra también la sesión que se renovaba a la vez (GEN-036; auditor-fable, 2026-12-15)', () => {
  it('una renovación sin confirmar cuando llega el canje no deja viva la sesión renovada', async () => {
    await fijarContrasena(base, ID.ana, CLAVE_ANA);
    const entra = await auth.pedir('/auth/entrar', {
      cuerpo: { correo: 'ana@ejemplo.test', contrasena: CLAVE_ANA },
      direccion: '203.0.113.36',
    });
    expect(entra.status).toBe(200);
    const robada = tokenDeLaRespuesta(entra) ?? '';
    const token = await pedirYCanjearToken('ana@ejemplo.test', ID.ana);
    const renovacion = await renovacionEnVuelo(base, robada);
    const canje = canjear(token, 'una frase nueva tras la carrera de ana', '203.0.113.37');
    await base.esperarBloqueo();
    await renovacion.confirmar();
    expect((await canje).status).toBe(200);
    expect(
      await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE token_hash = $1', [hash(renovacion.nuevo)]),
    ).toBe(0);
    expect(await contar(base.admin, 'SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [ID.ana])).toBe(0);
  });
});

describe('57 fijar por enlace es atómico (F7)', () => {
  it('una contraseña rechazada por la regla no consume el enlace ni calcula Argon2id', async () => {
    const token = await pedirYCanjearToken('ana@ejemplo.test', ID.ana);
    auth.reiniciarCuentas();
    const corta = await canjear(token, 'corta');
    expect(corta.status).toBe(400);
    expect(((await corta.json()) as { error: { codigo: string } }).error.codigo).toBe('CONTRASENA_RECHAZADA');
    const comun = await canjear(token, 'qwertyuiopasdfgh');
    expect(comun.status).toBe(400);
    expect(auth.hashes.n).toBe(0);
    expect(await enlacesAbiertos(ID.ana)).toBe(1);
    expect((await canjear(token, 'ahora sí una frase que vale la pena')).status).toBe(200);
  });

  it('una contraseña filtrada se rechaza sin consumir el enlace (prueba 4)', async () => {
    const filtrada = levantarAuth(base, { filtradas: () => Promise.resolve('filtrada') });
    try {
      await envejecerEnlaces(ID.ana, 6);
      await filtrada.pedir('/auth/recuperar', { cuerpo: { correo: 'ana@ejemplo.test' } });
      await filtrada.esperarTrabajoPendiente();
      const token = enlaceDe(filtrada.buzon, 'ana@ejemplo.test');
      const r = await filtrada.pedir('/auth/enlace/canjear', {
        cuerpo: { token, contrasena: 'una frase que salió en una filtración' },
      });
      expect(r.status).toBe(400);
      expect(((await r.json()) as { error: { codigo: string } }).error.codigo).toBe('CONTRASENA_RECHAZADA');
      expect(await enlacesAbiertos(ID.ana)).toBe(1);
    } finally {
      await filtrada.cerrar();
    }
  });

  it('con el servicio de filtradas caído la acepta con la lista local y anota el evento (prueba 4)', async () => {
    const caido = levantarAuth(base, { filtradas: () => Promise.resolve('sin_respuesta') });
    try {
      await envejecerEnlaces(ID.ana, 6);
      await caido.pedir('/auth/recuperar', { cuerpo: { correo: 'ana@ejemplo.test' } });
      await caido.esperarTrabajoPendiente();
      const token = enlaceDe(caido.buzon, 'ana@ejemplo.test');
      const antes = await eventos(ID.ana, 'contrasena_sin_revision_de_filtradas');
      const r = await caido.pedir('/auth/enlace/canjear', {
        cuerpo: { token, contrasena: 'una frase que no se pudo revisar hoy' },
      });
      expect(r.status).toBe(200);
      expect(await eventos(ID.ana, 'contrasena_sin_revision_de_filtradas')).toBe(antes + 1);
    } finally {
      await caido.cerrar();
    }
  });
});

describe('F7 canjear calcula Argon2id sin transacción abierta (plan de P5, P4)', () => {
  it('ninguna transacción de labden_auth sigue abierta mientras se calcula el hash nuevo', async () => {
    const vigilado = levantarAuth(base, { vigilarTransacciones: true });
    try {
      await envejecerEnlaces(ID.ana, 6);
      expect((await vigilado.pedir('/auth/recuperar', { cuerpo: { correo: 'ana@ejemplo.test' } })).status).toBe(202);
      await vigilado.esperarTrabajoPendiente();
      const token = enlaceDe(vigilado.buzon, 'ana@ejemplo.test');
      const r = await vigilado.pedir('/auth/enlace/canjear', {
        cuerpo: { token, contrasena: 'una frase vigilada para el canje' },
      });
      expect(r.status).toBe(200);
      expect(vigilado.abiertasAlHashear).toEqual([0]);
    } finally {
      await vigilado.cerrar();
    }
  });
});

describe('35 A11: el primer operador activa su cuenta con el enlace del script real (GEN-011)', () => {
  it('se canjea una vez, el reemitido invalida el anterior y después entra sin factor ni permisos de operador', async () => {
    const otra = await crearBase();
    const servicio = levantarAuth(otra);
    try {
      const buzon = new CorreoFalsoLocal();
      const dueno = await otra.cliente('labden_dueno');
      const datos = { correo: 'primer-operador@ejemplo.test', nombre: 'Primer Operador', origen: ORIGEN_AUTH };
      await instalarPrimerOperador(dueno, datos, buzon);
      const viejo = enlaceDe(buzon, datos.correo);
      await instalarPrimerOperador(dueno, datos, buzon);
      const nuevo = enlaceDe(buzon, datos.correo);
      const pedirCanje = (token: string) =>
        servicio.pedir('/auth/enlace/canjear', { cuerpo: { token, contrasena: 'la frase del primer operador' } });
      expect((await pedirCanje(viejo)).status).toBe(400);
      expect((await pedirCanje(nuevo)).status).toBe(200);
      expect((await pedirCanje(nuevo)).status).toBe(400);
      const entra = await servicio.pedir('/auth/entrar', {
        cuerpo: { correo: datos.correo, contrasena: 'la frase del primer operador' },
      });
      expect(entra.status).toBe(200);
      expect(((await entra.json()) as { siguiente: string }).siguiente).toBe('sin_laboratorio');
      expect(servicio.lineas.join('\n')).not.toContain(nuevo);
    } finally {
      await servicio.cerrar();
      await otra.destruir();
    }
  });
});

describe('39 la página del enlace (ADR-0008 §4)', () => {
  it('sirve no-referrer y no-store; ningún GET gasta nada', async () => {
    const antes = await contar(base.admin, 'SELECT 1 FROM labden.intentos');
    for (const ruta of ['/auth/enlace', '/auth/invitacion']) {
      const r = await auth.pedir(ruta);
      expect(r.status).toBe(200);
      expect(r.headers.get('referrer-policy')).toBe('no-referrer');
      expect(r.headers.get('cache-control')).toBe('no-store');
      expect(r.headers.get('content-type')).toMatch(/^text\/html/);
    }
    expect(await contar(base.admin, 'SELECT 1 FROM labden.intentos')).toBe(antes);
  });
});

// Prueba 40, cambiada a propósito en P5c (plan de P5, 24.5): con «guardar primero» el intento fallido sí escribe su
// enlace, pero lo deja sin servir al cerrar; la garantía para la persona es la misma: si el correo no sale, no queda
// enlace que sirva ni evento. Los reintentos están en `bandeja-de-correos.prueba.ts` (68).
const enlacesQueSirven = (persona: string) =>
  contar(
    base.admin,
    `SELECT 1 FROM labden.enlaces WHERE cuenta_id = $1 AND tipo = 'recuperacion' AND usado_en IS NULL
        AND vence > clock_timestamp()`,
    [persona],
  );

describe('40 el correo nunca registra su contenido ni su destinatario (D7)', () => {
  it('ni al enviar ni cuando el envío falla', async () => {
    const roto: PuertoCorreo = { enviar: () => Promise.reject(new Error('el proveedor no respondió')) };
    const fallido = levantarAuth(base, { correo: roto });
    try {
      await envejecerEnlaces(ID.beto, 6);
      await base.admin.query('DELETE FROM labden.correos_de_cuenta WHERE cuenta_id = $1', [ID.beto]);
      const pedidasAntes = await eventos(ID.beto, 'recuperacion_pedida');
      expect((await fallido.pedir('/auth/recuperar', { cuerpo: { correo: 'beto@ejemplo.test' } })).status).toBe(202);
      await fallido.esperarTrabajoPendiente();
      // Tras un envío fallido no queda enlace que sirva ni evento.
      expect(await enlacesQueSirven(ID.beto)).toBe(0);
      expect(await eventos(ID.beto, 'recuperacion_pedida')).toBe(pedidasAntes);
      const texto = fallido.lineas.join('\n');
      expect(texto).toMatch(/correo de recuperación/);
      expect(texto).not.toContain('beto@ejemplo.test');
      expect(texto).not.toContain('/auth/enlace#');
      expect(auth.lineas.join('\n')).not.toMatch(/ejemplo\.test|auth\/enlace#/);
    } finally {
      await fallido.cerrar();
    }
  });

  it(
    'un correo que no responde en 8 s se da por fallido y tampoco deja enlace que sirva ni evento',
    { timeout: 30_000 },
    async () => {
      const mudo: PuertoCorreo = { enviar: () => new Promise<void>(() => undefined) };
      const callado = levantarAuth(base, { correo: mudo });
      try {
        await envejecerEnlaces(ID.beto, 6);
        await base.admin.query('DELETE FROM labden.correos_de_cuenta WHERE cuenta_id = $1', [ID.beto]);
        const inicio = performance.now();
        expect((await callado.pedir('/auth/recuperar', { cuerpo: { correo: 'beto@ejemplo.test' } })).status).toBe(202);
        await callado.esperarTrabajoPendiente();
        expect(performance.now() - inicio).toBeGreaterThanOrEqual(7900);
        expect(await enlacesQueSirven(ID.beto)).toBe(0);
        expect(callado.lineas.join('\n')).toMatch(/correo de recuperación/);
      } finally {
        await callado.cerrar();
      }
    },
  );
});
