// Pruebas del armado común de las aplicaciones Hono (plan de los cimientos, P1; estilo reglas 10 a 13).
import { describe, expect, it } from 'vitest';
import { crearAplicacion, ErrorNegocio, type SalidaRegistro } from './index.ts';

const ORIGEN = 'http://localhost:3000';
const SECRETO = 'secreto-de-prueba-con-mas-de-treinta-y-dos-caracteres';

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
    expect(JSON.parse(cuerpo)).toEqual({ error: { codigo: 'ERROR_INTERNO', mensaje: expect.any(String) } });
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
    expect(await r.json()).toEqual({ error: { codigo: 'NO_ENCONTRADO', mensaje: expect.any(String) } });
  });
});

describe('registro de permisos por ruta (GEN-015)', () => {
  it('una ruta sin permiso declarado responde «prohibido»', async () => {
    const { app } = armar();
    app.get('/sin-declarar', (c) => c.json({ secreto: true }));
    const r = await app.request('/sin-declarar');
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ error: { codigo: 'PROHIBIDO', mensaje: expect.any(String) } });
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
});
