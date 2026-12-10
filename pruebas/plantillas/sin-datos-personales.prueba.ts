// PLANTILLA (prueba constitucional): los errores y los registros no llevan datos personales (AGENTS.md §4).
// Al copiarla: importar la clase de error y el registrador (logger) del proyecto.
import { describe, it, expect } from 'vitest';

const DATO_PERSONAL = 'ana.prueba@example.com';

describe('constitucional: sin datos personales en errores ni registros', () => {
  it('un error de validación lleva la referencia al campo, no su valor', () => {
    // Ejemplo con la clase de error del proyecto:
    // const error = new ErrorDeValidacion('correo inválido', 'correo');
    // expect(error.message).not.toContain(DATO_PERSONAL);
    // expect(JSON.stringify(error)).not.toContain(DATO_PERSONAL);
    expect.soft(DATO_PERSONAL).toContain('@'); // quitar al implementar
    throw new Error('Plantilla: implementar con la clase de error del proyecto');
  });

  it('el registrador oculta los campos sensibles', () => {
    // Ejemplo: capturar la salida del logger al registrar { correo: DATO_PERSONAL } y comprobar que no aparece.
    throw new Error('Plantilla: implementar con el logger del proyecto');
  });
});
