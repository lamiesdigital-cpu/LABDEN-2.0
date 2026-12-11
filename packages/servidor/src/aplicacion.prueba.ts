import { randomBytes } from 'node:crypto';
// Pruebas del armado común de las aplicaciones Hono (plan de los cimientos, P1; estilo reglas 10 a 13).
import { describe, expect, it } from 'vitest';
import { crearAplicacion, ErrorNegocio, type SalidaRegistro } from './index.ts';

/** Comparador de Vitest tipado como unknown (expect.any devuelve any). */
const cualquierTexto: unknown = expect.any(String);

const ORIGEN = 'http://localhost:3000';
const SECRETO = randomBytes(32).toString('base64url');

function registroEnMemoria(): SalidaRegistro & { lineas: string[] } {
  const lineas: string[] = [];
  const escribir = (texto: string) => lineas.push(texto);
  return { lineas, info: escribir, warn: escribir, error: escribir };
}

function armar() {
  const registro = registroEnMemoria();
  const { app, ruta } = crearAplicacion({
    modulo: 'PRUEBA',
    origenPermitido: ORIGEN,
    secretoAntifalsificacion: SECRETO,
    salidaRegistro: registro,
  });
  return { app, ruta, registro };
}

describe('manejador central de errores', () => {
  it('la ruta de salud responde 200 por la aplicación armada', async () => {
    const { app } = armar();
    const r = await app.request('/salud');
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ estado: 'ok' });
  });

  it('un error desconocido responde 500 sin detalles', async () => {
    const { app, ruta, registro } = armar();
    ruta.get('/rompe', 'publica', () => {
      throw new Error('detalle interno que no debe salir');
    });
    const r = await app.request('/rompe');
    expect(r.status).toBe(500);
    const cuerpo = await r.text();
    expect(cuerpo).not.toContain('detalle interno');
    expect(JSON.parse(cuerpo)).toEqual({ error: { codigo: 'ERROR_INTERNO', mensaje: cualquierTexto } });
    expect(registro.lineas.join('\n')).toContain('[PRUEBA]');
  });

  it('un error de negocio conserva su status y su código', async () => {
    const { app, ruta } = armar();
    ruta.get('/conflicto', 'publica', () => {
      throw new ErrorNegocio('ORDEN_DUPLICADA', 'La orden ya existe.', 409);
    });
    const r = await app.request('/conflicto');
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: { codigo: 'ORDEN_DUPLICADA', mensaje: 'La orden ya existe.' } });
  });

  it('un error de base no deja ver la consulta ni sus valores', async () => {
    const { app, ruta, registro } = armar();
    ruta.get('/base', 'publica', () => {
      const e = Object.assign(new Error('duplicate key value violates unique constraint "cuentas_correo_key"'), {
        code: '23505',
        detail: 'Key (correo)=(ana@ejemplo.com) already exists.',
        query: 'insert into cuentas (correo) values ($1)',
      });
      throw e;
    });
    const r = await app.request('/base');
    expect(r.status).toBe(500);
    const cuerpo = await r.text();
    for (const fuga of ['ana@ejemplo.com', 'insert into', 'cuentas_correo_key', '23505']) {
      expect(cuerpo).not.toContain(fuga);
    }
    expect(registro.lineas.join('\n')).not.toContain('ana@ejemplo.com');
  });

  it('una ruta inexistente responde 404 con la forma común', async () => {
    const { app } = armar();
    const r = await app.request('/no-existe');
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ error: { codigo: 'NO_ENCONTRADO', mensaje: cualquierTexto } });
  });
});

describe('registro de permisos por ruta (GEN-015)', () => {
  it('una ruta sin permiso declarado responde «prohibido»', async () => {
    const { app } = armar();
    app.get('/sin-declarar', (c) => c.json({ secreto: true }));
    const r = await app.request('/sin-declarar');
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ error: { codigo: 'PROHIBIDO', mensaje: cualquierTexto } });
  });

  it('una ruta con permiso declarado se niega mientras no haya quien verifique el permiso', async () => {
    const { app, ruta } = armar();
    ruta.get('/privada', 'configurar_laboratorio', (c) => c.json({ ok: true }));
    const r = await app.request('/privada');
    expect(r.status).toBe(403);
  });

  it('una ruta con permiso declarado pasa si el verificador lo concede', async () => {
    const { app, ruta } = crearAplicacion({
      modulo: 'PRUEBA',
      origenPermitido: ORIGEN,
      secretoAntifalsificacion: SECRETO,
      salidaRegistro: registroEnMemoria(),
      verificarPermiso: (_c, permiso) => permiso === 'configurar_laboratorio',
    });
    ruta.get('/privada', 'configurar_laboratorio', (c) => c.json({ ok: true }));
    expect((await app.request('/privada')).status).toBe(200);
  });

  it('con rutas solapadas exige el permiso de todas las que coinciden, no solo el de la última', async () => {
    const { app, ruta } = armar();
    ruta.get('/ordenes/:id', 'ver_ordenes', (c) => c.json({ orden: c.req.param('id') }));
    ruta.get('/ordenes/exportar', 'publica', (c) => c.json({ exportado: true }));
    expect((await app.request('/ordenes/exportar')).status).toBe(403);
  });

  it('con las rutas solapadas en el otro orden también exige los dos permisos', async () => {
    const { app, ruta } = armar();
    ruta.get('/ordenes/exportar', 'exportar_ordenes', (c) => c.json({ exportado: true }));
    ruta.get('/ordenes/:id', 'publica', (c) => c.json({ orden: c.req.param('id') }));
    expect((await app.request('/ordenes/exportar')).status).toBe(403);
  });

  it('no deja declarar el mismo manejador dos veces con permisos distintos', () => {
    const { ruta } = armar();
    const manejador = () => new Response('x');
    ruta.get('/b', 'administrar', manejador);
    expect(() => {
      ruta.get('/a', 'publica', manejador);
    }).toThrow(/ya está declarado/);
  });

  it('un manejador registrado con app.all sin declarar su permiso responde «prohibido»', async () => {
    const { app } = armar();
    app.all('/todo', (c) => c.json({ secreto: true }));
    expect((await app.request('/todo')).status).toBe(403);
  });

  it('un intermedio registrado con app.use que responde sin declarar permiso responde «prohibido»', async () => {
    const { app } = armar();
    app.use('/atajo', (c) => Promise.resolve(c.json({ secreto: true })));
    expect((await app.request('/atajo')).status).toBe(403);
  });
});
