// Textos de los correos de P5b (plan de P5, T15; guion 7 de pantallas, M-7.00, M-7.20 y M-7.30). Son la redacción
// provisional del guion, sin aprobar por David (David, 2026-12-14 y 2026-12-15): la prueba exige que lo digan.
import { describe, expect, it } from 'vitest';
import {
  ASUNTO_ACTIVACION_OPERADOR,
  ASUNTO_RECUPERACION,
  ESTADO_DE_LOS_TEXTOS,
  PIE_DE_CORREO,
  RUTA_ENLACE,
  enlaceDeUnSoloUso,
  textoActivacionOperador,
  textoRecuperacion,
} from './plantillas.ts';

const ENLACE = 'https://labden.ejemplo/auth/enlace#AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

describe('textos de los correos (guion 7, provisionales)', () => {
  it('están marcados como no aprobados', () => {
    expect(ESTADO_DE_LOS_TEXTOS).toMatch(/provisional/);
    expect(ESTADO_DE_LOS_TEXTOS).toMatch(/sin aprobar/);
  });

  it('el enlace lleva el token después de «#» (ADR-0008 §4; NOT-007)', () => {
    expect(RUTA_ENLACE).toBe('/auth/enlace');
    expect(enlaceDeUnSoloUso('https://labden.ejemplo', 'tok_en-1')).toBe('https://labden.ejemplo/auth/enlace#tok_en-1');
  });

  it('M-7.20 activación del primer operador', () => {
    expect(ASUNTO_ACTIVACION_OPERADOR).toBe('Activa tu cuenta de LABDEN');
    const t = textoActivacionOperador(ENLACE);
    expect(t).toContain(`Activar mi cuenta: ${ENLACE}`);
    expect(t).toContain('vence en 15 minutos y sirve una sola vez');
    expect(t).toContain('configura tu segundo factor');
    expect(t.endsWith(PIE_DE_CORREO)).toBe(true);
  });

  it('M-7.30 recuperación: dice «alguien pidió» y que se cierran las sesiones', () => {
    expect(ASUNTO_RECUPERACION).toBe('Elige una contraseña nueva para LABDEN');
    const t = textoRecuperacion(ENLACE);
    expect(t).toContain('alguien pidió cambiar la contraseña');
    expect(t).toContain(`Elegir mi contraseña: ${ENLACE}`);
    expect(t).toContain('Al cambiarla se cierran todas tus sesiones.');
    expect(t.endsWith(PIE_DE_CORREO)).toBe(true);
  });

  it('el asunto no lleva nombres y el texto no lleva el correo de la persona', () => {
    for (const a of [ASUNTO_ACTIVACION_OPERADOR, ASUNTO_RECUPERACION]) expect(a).not.toMatch(/@/);
    expect(textoRecuperacion(ENLACE)).not.toMatch(/@/);
  });
});
