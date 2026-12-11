// Arnés aislado (kit.config.json, «arnesAislado»): levanta un PostgreSQL 18 desechable en un contenedor local, corre
// el comando que recibe después de `--` con la dirección de esa base en LABDEN_BD_PRUEBA_URL y borra el contenedor
// al terminar, pase o falle. Nunca toca la base de trabajo ni la nube (AGENTS.md §6). La contraseña se genera al vuelo
// y solo vive mientras vive el contenedor; el puerto se publica solo en 127.0.0.1. La imagen va fijada por su digest.
// Ctrl+C, SIGTERM o SIGHUP no dejan el contenedor vivo: las señales se anotan y el bloque `finally` lo borra igual.
// Uso: node scripts/arnes-aislado.mjs -- <comando> [argumentos…]
import { execFileSync, spawnSync } from 'node:child_process';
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
// Con un manejador registrado la señal ya no mata al proceso al instante: el hijo la recibe, `spawnSync` regresa y
// el `finally` borra el contenedor.
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => undefined);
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
  const r = spawnSync(programa, argumentos, {
    stdio: 'inherit',
    env: { ...process.env, LABDEN_BD_PRUEBA_URL: url },
  });
  if (r.signal) console.error(`[ARNES] el comando terminó por ${r.signal}; se borra el contenedor`);
  codigo = r.status ?? 130;
} catch (e) {
  console.error(`[ARNES] ${e instanceof Error ? e.message : String(e)}`);
  codigo = 1;
} finally {
  quitar();
}
process.exit(codigo);
