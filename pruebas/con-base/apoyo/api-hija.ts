// La API de prueba en un proceso propio, para matarla a media entrega (plan de P5, prueba 46; F6 y P2). Levanta la
// aplicación real con el cliente HTTP real del aviso hacia la dirección que recibe y escribe su puerto en una línea
// JSON. Solo la lanza `aviso-punta-a-punta.prueba.ts`; no es un archivo de prueba ni se usa fuera del arnés.
import { serve } from '@hono/node-server';
import { crearClienteDeAviso } from '../../../apps/api/src/sesion/cliente-de-aviso.ts';
import { levantarApiEn } from './api.ts';

const url = process.env['LABDEN_PRUEBA_BD_URL'];
const destino = process.env['LABDEN_PRUEBA_AUTH_URL'];
const clave = process.env['LABDEN_PRUEBA_CLAVE'];
if (!url || !destino || !clave)
  throw new Error('api-hija: faltan LABDEN_PRUEBA_BD_URL, LABDEN_PRUEBA_AUTH_URL o LABDEN_PRUEBA_CLAVE');

const api = levantarApiEn(url, {
  aviso: crearClienteDeAviso({ url: destino, credencial: () => Promise.resolve(clave) }),
});
serve({ fetch: api.fetch, port: 0, hostname: '127.0.0.1' }, (info) => {
  process.stdout.write(`${JSON.stringify({ puerto: info.port })}\n`);
});
