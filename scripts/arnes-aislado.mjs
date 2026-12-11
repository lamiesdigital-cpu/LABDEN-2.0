// Arnés aislado (kit.config.json, «arnesAislado»): levanta un PostgreSQL 18 desechable en un contenedor local, corre
// el comando que recibe después de `--` con la dirección de esa base en LABDEN_BD_PRUEBA_URL y borra el contenedor
// al terminar, pase o falle. Nunca toca la base de trabajo ni la nube (AGENTS.md §6). La contraseña se genera al vuelo
// y solo vive mientras vive el contenedor; el puerto se publica solo en 127.0.0.1. La imagen va fijada por su digest.
// Ctrl+C, SIGTERM o SIGHUP no dejan el contenedor vivo: las señales se anotan y el bloque `finally` lo borra igual.
// Además de la URL, entrega al comando el nombre del contenedor (LABDEN_BD_PRUEBA_CONTENEDOR, para pg_dump y el registro
// del servidor) y una contraseña distinta y al azar por cada cuenta de base de LABDEN (LABDEN_CLAVE_DUENO, _APP, _AUTH y
// _RESPALDO), que viven solo mientras vive el contenedor (plan de P3, sección 5.4).
// Uso: node scripts/arnes-aislado.mjs -- <comando> [argumentos…]
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const IMAGEN = 'postgres:18.6@sha256:e3d24f6906d0760bf4da0dae872415391ededefad23fd471c47dc53b0ddf3c42';
const separador = process.argv.indexOf('--');
const comando = separador === -1 ? [] : process.argv.slice(separador + 1);
if (comando.length === 0) {
  console.error('[ARNES] Falta el comando: node scripts/arnes-aislado.mjs -- <comando>');
  process.exit(2);
}

const nombre = `labden-arnes-${process.pid}-${randomBytes(3).toString('hex')}`;
const clave = randomBytes(24).toString('base64url');
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();
const quitar = () => spawnSync('docker', ['rm', '-f', nombre], { stdio: 'ignore' });

let codigo = 1;
// Una señal (Ctrl+C al grupo, o SIGTERM/SIGHUP solo a este proceso) no lo mata al instante: se anota, se reenvía al
// comando en curso y el `finally` borra el contenedor. Si llega mientras arranca la base, el comando ya no se lanza.
let senal;
let hijo;
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(s, () => {
    senal ??= s;
    hijo?.kill(s);
  });
}
try {
  docker('run', '-d', '--name', nombre, '-e', `POSTGRES_PASSWORD=${clave}`, '-p', '127.0.0.1::5432', IMAGEN);
  let lista = false;
  for (let i = 0; i < 60 && !lista; i++) {
    lista = spawnSync('docker', ['exec', nombre, 'pg_isready', '-U', 'postgres', '-h', '127.0.0.1', '-q']).status === 0;
    if (!lista) spawnSync('sleep', ['1']);
  }
  if (!lista) throw new Error('la base desechable no respondió en 60 segundos');
  const puerto = docker('port', nombre, '5432/tcp').split('\n')[0].split(':').pop();
  const url = `postgres://postgres:${clave}@127.0.0.1:${puerto}/postgres`;
  console.info(`[ARNES] base desechable ${IMAGEN} lista en 127.0.0.1:${puerto}`);
  const [programa, ...argumentos] = comando;
  // Deja correr el bucle de eventos para atender una señal que llegó mientras arrancaba la base.
  await new Promise((listo) => setImmediate(listo));
  if (senal) throw new Error(`interrumpido por ${senal} antes de lanzar el comando`);
  const claves = Object.fromEntries(
    ['DUENO', 'APP', 'AUTH', 'RESPALDO'].map((cuenta) => [
      `LABDEN_CLAVE_${cuenta}`,
      randomBytes(24).toString('base64url'),
    ]),
  );
  hijo = spawn(programa, argumentos, {
    stdio: 'inherit',
    env: { ...process.env, ...claves, LABDEN_BD_PRUEBA_URL: url, LABDEN_BD_PRUEBA_CONTENEDOR: nombre },
  });
  const [estado, senalHijo] = await new Promise((listo, falla) => {
    hijo.on('error', falla);
    hijo.on('exit', (c, s) => listo([c, s]));
  });
  if (senalHijo) console.error(`[ARNES] el comando terminó por ${senalHijo}; se borra el contenedor`);
  codigo = estado ?? 130;
} catch (e) {
  console.error(`[ARNES] ${e instanceof Error ? e.message : String(e)}`);
  codigo = 1;
} finally {
  quitar();
}
process.exit(codigo);
