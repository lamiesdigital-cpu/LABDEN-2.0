// Puerto de envío de correos con una implementación local falsa (decisión D7 del plan de los cimientos).
import { describe, expect, it, vi } from 'vitest';
import { CorreoFalsoLocal } from './index.ts';

describe('CorreoFalsoLocal', () => {
  it('guarda el mensaje para las pruebas y no lo escribe en ningún registro', async () => {
    const espias = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m));
    const correo = new CorreoFalsoLocal();
    await correo.enviar({ para: 'ana@ejemplo.com', asunto: 'Invitación', texto: 'enlace secreto' });
    expect(correo.enviados()).toEqual([{ para: 'ana@ejemplo.com', asunto: 'Invitación', texto: 'enlace secreto' }]);
    for (const e of espias) expect(e).not.toHaveBeenCalled();
  });

  it('enviados() devuelve una copia: quien la lee no cambia lo guardado', async () => {
    const correo = new CorreoFalsoLocal();
    await correo.enviar({ para: 'a@ejemplo.com', asunto: 'x', texto: 'y' });
    correo.enviados().pop();
    expect(correo.enviados()).toHaveLength(1);
  });
});
