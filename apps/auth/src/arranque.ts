// Punto de entrada del servicio de inicio de sesión: si algo falta o no es seguro, no arranca (GEN-150; plan de P5, T2
// y T4; ADR-0008 §1). En este orden: `crypto.argon2` existe (engines solo frena a npm, no a un node directo ni a una
// imagen con otro Node), la configuración es válida, `UV_THREADPOOL_SIZE` y la memoria alcanzan para la cola, y la
// conexión de `labden_auth` es segura.
import os from 'node:os';
import { serve } from '@hono/node-server';
import { ErrorDeConfiguracion } from '@labden/config';
import { crearRegistro } from '@labden/servidor';
import { cargarConfiguracionAuth, correoPorOmision, crearAplicacionAuth } from './aplicacion.ts';
import { motivosDeHilosYMemoria } from './contrasenas/cola-de-calculo.ts';
import { argon2Disponible, prepararHashDeRelleno } from './contrasenas/contrasenas.logica.ts';
import { crearBandejaDeCorreos, INTERVALO_DE_LOS_CORREOS_MS } from './correo/correo.servicio.ts';
import { comprobarConexionAuth, crearGrupoAuth } from './datos/grupo.ts';
import { INTERVALO_DE_LA_BANDEJA_MS, vaciarBandejaDeAvisos } from './interno/reutilizacion.servicio.ts';
import { INTERVALO_DE_PURGA_MS, purgarVencidos } from './purga/purga.servicio.ts';

/** Memoria que puede usar el proceso: el límite del contenedor o, si no hay (0), la del equipo (lectura del agente). */
const memoriaDisponible = () => process.constrainedMemory() || os.totalmem();

try {
  if (!argon2Disponible()) {
    throw new ErrorDeConfiguracion('Este Node no trae crypto.argon2: hace falta Node 24.7 o mayor (ADR-0008 §1).');
  }
  const config = cargarConfiguracionAuth(process.env);
  const motivos = motivosDeHilosYMemoria({
    tamano: config.cola.tamano,
    uvThreadpoolSize: process.env['UV_THREADPOOL_SIZE'],
    memoriaDisponible: memoriaDisponible(),
  });
  if (motivos.length > 0) throw new ErrorDeConfiguracion(`La cola de cálculo no cabe: ${motivos.join('; ')}.`);
  const registro = crearRegistro('AUTH');
  const grupo = crearGrupoAuth(
    { url: config.LABDEN_BD_AUTH_URL, local: config.local, ca: config.LABDEN_BD_CA },
    registro,
  );
  await comprobarConexionAuth(grupo, config.local);
  await prepararHashDeRelleno();
  const bandeja = crearBandejaDeCorreos({
    grupo,
    correo: correoPorOmision(config),
    origenPublico: config.LABDEN_ORIGEN,
    registro,
  });
  serve({ fetch: crearAplicacionAuth(config, { grupo, bandeja }).fetch, port: config.LABDEN_PUERTO }, (info) => {
    console.info(`[AUTH] escuchando en el puerto ${String(info.port)}`);
  });
  // T9: la purga corre en el servicio; con escala a cero no corre (sección 12 del plan de P5).
  setInterval(() => {
    purgarVencidos(grupo).catch((e: unknown) => {
      registro.error('la purga falló', { tipo: e instanceof Error ? e.name : 'desconocido' });
    });
  }, INTERVALO_DE_PURGA_MS).unref();
  // GEN-042 (D-P5-1): vacía la bandeja de avisos que anotó la API; con escala a cero tampoco corre (sección 6).
  setInterval(() => {
    vaciarBandejaDeAvisos(grupo).catch((e: unknown) => {
      registro.error('el vaciado de la bandeja de avisos falló', { tipo: e instanceof Error ? e.name : 'desconocido' });
    });
  }, INTERVALO_DE_LA_BANDEJA_MS).unref();
  // P5c (24.1): reintenta los correos de cuenta pendientes; con escala a cero tampoco corre (24.1, punto 9).
  setInterval(() => {
    bandeja.vaciar().catch((e: unknown) => {
      registro.error('el vaciado de la bandeja de correos falló', {
        tipo: e instanceof Error ? e.name : 'desconocido',
      });
    });
  }, INTERVALO_DE_LOS_CORREOS_MS).unref();
} catch (e) {
  if (e instanceof ErrorDeConfiguracion) {
    console.error(`[AUTH] ${e.message}`);
    process.exit(1);
  }
  throw e;
}
