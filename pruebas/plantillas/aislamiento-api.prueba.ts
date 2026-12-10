// PLANTILLA (prueba constitucional): un cliente no ve, no cambia y no borra lo de otro. Un recurso ajeno responde 404,
// igual que uno inexistente (AGENTS.md §4). Una por cada ruta con datos de clientes; el nombre cita el ID de SPEC.
// Corre contra la API real en el entorno aislado, conectada como el rol de la app (sin BYPASSRLS): con un superusuario
// RLS no aplica y la prueba daría un falso verde.
// Al copiarla: sustituir RUTA, crearRecursoComo() e iniciarSesionComo() por los del proyecto.
import { describe, it, expect, beforeAll } from 'vitest';

const API = process.env.API_URL;
const RUTA = '/api/ordenes'; // la ruta que se prueba

// Del proyecto: devuelven una sesión (cookie o token) para un usuario de cada cliente de prueba.
async function iniciarSesionComo(_cliente: 'A' | 'B'): Promise<Record<string, string>> {
  throw new Error('Plantilla: implementar con el inicio de sesión del proyecto');
}
// Del proyecto: crea un recurso del cliente indicado y devuelve su id.
async function crearRecursoComo(_cabeceras: Record<string, string>): Promise<string> {
  throw new Error('Plantilla: implementar con la ruta de alta del proyecto');
}

describe.skipIf(!API)('constitucional: aislamiento entre clientes en ' + RUTA, () => {
  let cabecerasA: Record<string, string>;
  let cabecerasB: Record<string, string>;
  let idDeB: string;

  beforeAll(async () => {
    cabecerasA = await iniciarSesionComo('A');
    cabecerasB = await iniciarSesionComo('B');
    idDeB = await crearRecursoComo(cabecerasB);
  });

  it('XXX-000 el cliente A recibe 404 al leer un recurso del cliente B', async () => {
    const r = await fetch(`${API}${RUTA}/${idDeB}`, { headers: cabecerasA });
    expect(r.status).toBe(404);
  });

  it('XXX-000 el recurso de B no aparece en la lista de A', async () => {
    const r = await fetch(`${API}${RUTA}`, { headers: cabecerasA });
    const cuerpo = await r.text();
    expect(cuerpo).not.toContain(idDeB);
  });

  it('XXX-000 el cliente A recibe 404 al cambiar o borrar un recurso de B', async () => {
    const cambio = await fetch(`${API}${RUTA}/${idDeB}`, {
      method: 'PATCH',
      headers: { ...cabecerasA, 'content-type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(cambio.status).toBe(404);
    const borrado = await fetch(`${API}${RUTA}/${idDeB}`, { method: 'DELETE', headers: cabecerasA });
    expect(borrado.status).toBe(404);
  });

  it('XXX-000 un id que no existe responde igual que uno ajeno', async () => {
    const r = await fetch(`${API}${RUTA}/00000000-0000-4000-8000-000000000000`, { headers: cabecerasA });
    expect(r.status).toBe(404);
  });
});
