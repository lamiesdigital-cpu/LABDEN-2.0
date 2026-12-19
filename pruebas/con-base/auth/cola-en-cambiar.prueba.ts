// Prueba 75 (plan de P5, sección 24.4): cambiar la contraseña revisa la sesión antes de tomar lugar en la cola de
// Argon2 (excepción a ADR-0008 §3, punto 4, solo para cambiar: David, 2026-12-16, nota fechada en el ADR). Un 503 por
// falta de lugar devuelve entera la reserva de la sesión, de forma relativa (revisor-seguridad 1): el contador baja en
// 1 y `espera_hasta` solo se restituye si esa reserva la fijó. Con la cola de la dirección llena, las cookies que no
// sirven responden 401 sin tocar la cola y solo la vigente puede recibir 503.
// La medición de tiempos (condición de David: el p95 del caso válido no sube más de 5 ms ni más del 10 %) corre con
// `LABDEN_MEDIR_CAMBIAR` repeticiones (200 para el PR; por omisión 20) y deja las cifras en test-results/medicion/.
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { claveDeSesion } from '../../../apps/auth/src/freno/freno.logica.ts';
import { devolverReservaDeSesion, reservarCuenta } from '../../../apps/auth/src/freno/freno.repositorio.ts';
import { enTransaccion } from '../../../apps/auth/src/datos/transaccion.ts';
import { fijarContrasena, levantarAuth, tokenDeLaRespuesta, type AuthDePrueba } from '../apoyo/auth.ts';
import { crearBase, type BaseDePrueba } from '../apoyo/base.ts';
import { ID, sembrarMundo } from '../apoyo/escenario.ts';

let base: BaseDePrueba;

const hash = (t: string) => createHash('sha256').update(t, 'utf8').digest();
const CLAVE = 'la frase de beto para la cola';
const DIRECCION = '203.0.113.75';

async function entrar(a: AuthDePrueba, contrasena = CLAVE, direccion = DIRECCION): Promise<string> {
  const r = await a.pedir('/auth/entrar', { cuerpo: { correo: 'beto@ejemplo.test', contrasena }, direccion });
  expect(r.status).toBe(200);
  return tokenDeLaRespuesta(r) ?? '';
}

const contadorDeSesion = async () =>
  (
    await base.admin.query<{ fallos: number; espera: boolean }>(
      `SELECT fallos, espera_hasta IS NOT NULL AND espera_hasta > clock_timestamp() AS espera
         FROM labden.intentos WHERE accion = 'cambiar_contrasena' AND tipo_clave = 'sesion'`,
    )
  ).rows;

interface ColaLlena {
  auth: AuthDePrueba;
  /** Ocupa el único lugar de la dirección con un «entrar» detenido antes de Argon2; devuelve esa petición. */
  ocupar(): Promise<{ ocupa: Promise<Response> }>;
  soltar(): void;
}

/** Una instancia con un solo lugar de la cola por dirección. */
function conUnLugarPorDireccion(): ColaLlena {
  let abrir: () => void = () => undefined;
  const puerta = new Promise<void>((ok) => {
    abrir = ok;
  });
  let avisar: () => void = () => undefined;
  const llego = new Promise<void>((ok) => {
    avisar = ok;
  });
  let retener = false;
  const auth = levantarAuth(base, {
    cola: { cupoPorOrigen: 1 },
    antesDeVerificar: async () => {
      if (!retener) return;
      avisar();
      await puerta;
    },
  });
  return {
    auth,
    ocupar: async () => {
      retener = true;
      const ocupa = auth.pedir('/auth/entrar', {
        cuerpo: { correo: 'beto@ejemplo.test', contrasena: CLAVE },
        direccion: DIRECCION,
      });
      await llego;
      // Envuelta: una función async que devuelve la promesa esperaría a que termine.
      return { ocupa };
    },
    soltar: () => {
      abrir();
    },
  };
}

beforeAll(async () => {
  base = await crearBase();
  await sembrarMundo(base);
});
afterAll(async () => {
  await base.destruir();
});

describe('prueba 75: cambiar revisa la sesión antes de la cola (24.4; ADR-0008 §3.4, nota del 2026-12-16)', () => {
  it('con la cola de la dirección llena: inventada, sin cookie y retirada responden 401; la vigente, 503', async () => {
    await base.admin.query('DELETE FROM labden.intentos');
    await fijarContrasena(base, ID.beto, CLAVE);
    const llena = conUnLugarPorDireccion();
    try {
      const vigente = await entrar(llena.auth);
      // Una retirada fuera de la gracia: se renueva y se envejece la retirada.
      const vieja = await entrar(llena.auth);
      const renovada = await llena.auth.pedir('/auth/sesion/renovar', { token: vieja, cuerpo: {} });
      expect(renovada.status).toBe(200);
      await base.transaccionAdmin(async (a) => {
        await a.query('SET LOCAL session_replication_role = replica');
        await a.query(
          "UPDATE labden.sesiones SET retirada_en = clock_timestamp() - interval '31 seconds' WHERE token_hash = $1",
          [hash(vieja)],
        );
      });
      const { ocupa } = await llena.ocupar();
      const pedir = (token: string | null) =>
        llena.auth.pedir('/auth/contrasena', {
          cuerpo: { actual: CLAVE, nueva: 'una frase que espera su lugar' },
          token,
          direccion: DIRECCION,
        });
      expect((await pedir(randomBytes(32).toString('base64url'))).status).toBe(401);
      expect((await pedir(null)).status).toBe(401);
      // La vigente antes que la retirada: la retirada cierra todo lo de Beto, también la vigente.
      const r = await pedir(vigente);
      expect(r.status).toBe(503);
      expect(r.headers.get('retry-after')).not.toBeNull();
      // La reserva se devolvió: ningún contador de sesión quedó arriba de cero.
      expect((await contadorDeSesion()).filter((x) => x.fallos > 0)).toEqual([]);
      expect((await pedir(vieja)).status).toBe(401);
      llena.soltar();
      expect((await ocupa).status).toBe(200);
      await llena.auth.esperarTrabajoPendiente();
      // La retirada cerró todo lo de Beto (GEN-042), sin pasar por la cola.
      const vivas = await base.admin.query('SELECT 1 FROM labden.sesiones WHERE persona_id = $1', [ID.beto]);
      expect(vivas.rowCount).toBeLessThanOrEqual(1);
    } finally {
      llena.soltar();
      await llena.auth.cerrar();
    }
  });

  it('borde de 4 fallos: el 503 deja el contador en 4 y sin espera; después la sesión puede cambiar', async () => {
    await base.admin.query('DELETE FROM labden.intentos');
    await fijarContrasena(base, ID.beto, CLAVE);
    const llena = conUnLugarPorDireccion();
    try {
      const vigente = await entrar(llena.auth);
      for (let i = 0; i < 4; i++) {
        const mal = await llena.auth.pedir('/auth/contrasena', {
          cuerpo: { actual: 'no es la frase de beto', nueva: 'una frase cualquiera nueva' },
          token: vigente,
          direccion: '203.0.113.76',
        });
        expect(mal.status).toBe(401);
      }
      expect(await contadorDeSesion()).toEqual([{ fallos: 4, espera: false }]);
      const { ocupa } = await llena.ocupar();
      const r = await llena.auth.pedir('/auth/contrasena', {
        cuerpo: { actual: CLAVE, nueva: 'una frase que espera su lugar' },
        token: vigente,
        direccion: DIRECCION,
      });
      expect(r.status).toBe(503);
      expect(await contadorDeSesion()).toEqual([{ fallos: 4, espera: false }]);
      llena.soltar();
      expect((await ocupa).status).toBe(200);
      const bien = await llena.auth.pedir('/auth/contrasena', {
        cuerpo: { actual: CLAVE, nueva: 'una frase que ya tuvo su lugar' },
        token: vigente,
        direccion: '203.0.113.77',
      });
      expect(bien.status).toBe(200);
    } finally {
      llena.soltar();
      await llena.auth.cerrar();
    }
  });

  it('la devolución es relativa: reserva A, reserva B, devolución de A; queda el intento de B', async () => {
    await base.admin.query('DELETE FROM labden.intentos');
    const auth = levantarAuth(base);
    try {
      const clave = claveDeSesion('cadena-de-la-prueba-75', Buffer.from(auth.secretoFreno, 'base64url'));
      const reservar = () => enTransaccion(auth.grupo, (e) => reservarCuenta(e, clave, 'cambiar_contrasena', 'sesion'));
      // De 3 a 4 (A) y de 4 a 5 (B, que fija la espera); devolver A no borra lo de B ni su espera.
      for (let i = 0; i < 3; i++) await reservar();
      const a = await reservar();
      const b = await reservar();
      expect([a.tipo, b.tipo]).toEqual(['reservada', 'reservada']);
      if (a.tipo !== 'reservada') throw new Error('sin reserva');
      await enTransaccion(auth.grupo, (e) => devolverReservaDeSesion(e, clave, a));
      expect(await contadorDeSesion()).toEqual([{ fallos: 4, espera: true }]);
      // Si la reserva devuelta es la que fijó la espera, la espera se restituye.
      await base.admin.query('DELETE FROM labden.intentos');
      for (let i = 0; i < 4; i++) await reservar();
      const quinta = await reservar();
      if (quinta.tipo !== 'reservada') throw new Error('sin reserva');
      await enTransaccion(auth.grupo, (e) => devolverReservaDeSesion(e, clave, quinta));
      expect(await contadorDeSesion()).toEqual([{ fallos: 4, espera: false }]);
    } finally {
      await auth.cerrar();
    }
  });
});

describe('prueba 75: mismo trabajo y tiempos (condición de David, 2026-12-16)', () => {
  it('un cambio válido manda las mismas sentencias y deja la medición de p50 y p95', async () => {
    const n = Number(process.env['LABDEN_MEDIR_CAMBIAR'] ?? '20');
    const etiqueta = process.env['LABDEN_MEDIR_ETIQUETA'] ?? 'actual';
    await base.admin.query('DELETE FROM labden.intentos');
    await fijarContrasena(base, ID.beto, CLAVE);
    const auth = levantarAuth(base);
    try {
      let token = await entrar(auth, CLAVE, '203.0.113.80');
      let actual = CLAVE;
      const validos: number[] = [];
      const inventadas: number[] = [];
      let sentencias = -1;
      for (let i = 0; i < n; i++) {
        const nueva = `la frase número ${i} para medir el cambio`;
        auth.reiniciarCuentas();
        const inicio = performance.now();
        const r = await auth.pedir('/auth/contrasena', {
          cuerpo: { actual, nueva },
          token,
          direccion: '203.0.113.81',
        });
        validos.push(performance.now() - inicio);
        expect(r.status).toBe(200);
        const n2 = auth.consultas.n;
        if (sentencias === -1) sentencias = n2;
        expect(n2).toBe(sentencias);
        token = tokenDeLaRespuesta(r) ?? '';
        actual = nueva;
        await auth.esperarTrabajoPendiente();
      }
      for (let i = 0; i < n; i++) {
        const inicio = performance.now();
        const r = await auth.pedir('/auth/contrasena', {
          cuerpo: { actual, nueva: 'una frase que no llega a nada' },
          token: randomBytes(32).toString('base64url'),
          direccion: '203.0.113.82',
        });
        inventadas.push(performance.now() - inicio);
        expect(r.status).toBe(401);
      }
      // Retirada fuera de la gracia frente a inventada (D-P4-1; revisor-seguridad): cada vuelta arma la suya.
      const retiradas: number[] = [];
      for (let i = 0; i < n; i++) {
        const vieja = await entrar(auth, actual, '203.0.113.83');
        const renovada = await auth.pedir('/auth/sesion/renovar', { token: vieja, cuerpo: {} });
        expect(renovada.status).toBe(200);
        await base.transaccionAdmin(async (a) => {
          await a.query('SET LOCAL session_replication_role = replica');
          await a.query(
            "UPDATE labden.sesiones SET retirada_en = clock_timestamp() - interval '31 seconds' WHERE token_hash = $1",
            [hash(vieja)],
          );
        });
        const inicio = performance.now();
        const r = await auth.pedir('/auth/contrasena', {
          cuerpo: { actual, nueva: 'una frase que no llega a nada' },
          token: vieja,
          direccion: '203.0.113.84',
        });
        retiradas.push(performance.now() - inicio);
        expect(r.status).toBe(401);
        await auth.esperarTrabajoPendiente();
      }
      // Mismo número de sentencias que antes del cambio de orden (medido sobre P5b: ver el PR).
      expect(sentencias).toBe(SENTENCIAS_DE_UN_CAMBIO_VALIDO);
      const percentil = (xs: number[], p: number) => {
        const o = [...xs].sort((x, y) => x - y);
        return Number((o[Math.min(o.length - 1, Math.ceil((p / 100) * o.length) - 1)] ?? 0).toFixed(2));
      };
      const cifras = {
        etiqueta,
        n,
        sentencias,
        valido: { p50: percentil(validos, 50), p95: percentil(validos, 95) },
        inventada: { p50: percentil(inventadas, 50), p95: percentil(inventadas, 95) },
        retirada: { p50: percentil(retiradas, 50), p95: percentil(retiradas, 95) },
      };
      mkdirSync('test-results/medicion', { recursive: true });
      writeFileSync(`test-results/medicion/cambiar-${etiqueta}.json`, JSON.stringify(cifras, null, 2));
    } finally {
      await auth.cerrar();
    }
  }, 600_000);
});

/** Sentencias de un cambio válido sin contención, contadas sobre el código de P5b antes del cambio de orden. */
const SENTENCIAS_DE_UN_CAMBIO_VALIDO = 23;
