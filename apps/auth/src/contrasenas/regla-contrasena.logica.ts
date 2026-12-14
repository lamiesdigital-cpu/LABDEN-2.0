// Regla única de contraseña (GEN-034, David 2026-12-10; ADR-0008 §1 y §8, D-0008-4 del 2026-12-11).
// Regla: para el alta, el cambio y la recuperación, la contraseña nueva se normaliza a NFC y se cuenta en puntos de
// código: mínimo 15 y máximo 256 (el máximo es propuesta de ADR-0008 §1; ASVS pide permitir al menos 64). Sin reglas de
// composición. Se rechazan las comunes de la lista local y las que contienen palabras del contexto: «labden»,
// «laboratorio», «dental», el correo de la persona, su parte local y el nombre del laboratorio si se conoce. Las
// filtradas se revisan aparte (filtradas.ts), porque necesitan la red.
// Casos límite:
// - la búsqueda del contexto no distingue mayúsculas (se compara en minúsculas y NFC);
// - una parte local o un nombre de laboratorio de menos de 4 puntos de código no se busca (propuesta del agente): con
//   «ana» se rechazaría «ventanas»;
// - `labden_auth` no lee `laboratorios`: el nombre del laboratorio solo cuenta cuando quien llama lo tiene (D-P5-11).
import { normalizarCorreo } from '@labden/contratos';
import { CONTRASENAS_COMUNES } from './comunes.ts';

export const LARGO_MINIMO = 15;
export const LARGO_MAXIMO = 256;
const LARGO_MINIMO_DE_CONTEXTO = 4;
export const PALABRAS_DEL_CONTEXTO = ['labden', 'laboratorio', 'dental'] as const;

export type MotivoRechazo = 'corta' | 'larga' | 'comun' | 'contexto';

export const MENSAJES_REGLA: Readonly<Record<MotivoRechazo, string>> = {
  corta: `La contraseña debe tener al menos ${String(LARGO_MINIMO)} caracteres. Una frase fácil de recordar sirve.`,
  larga: `La contraseña puede tener como máximo ${String(LARGO_MAXIMO)} caracteres.`,
  comun: 'Esa contraseña es demasiado común. Elige otra.',
  contexto:
    'La contraseña no puede contener tu correo, el nombre del laboratorio ni palabras como «labden» o «dental».',
};

export interface ContextoDeContrasena {
  correo?: string | undefined;
  nombreLaboratorio?: string | undefined;
}

export type ResultadoRegla = { tipo: 'aceptada'; texto: string } | { tipo: 'rechazada'; motivo: MotivoRechazo };

/** Puntos de código, no unidades de UTF-16 (un emoji cuenta uno). */
function largo(t: string): number {
  let n = 0;
  for (const _ of t) n += 1;
  return n;
}
const comparable = (t: string) => t.normalize('NFC').toLowerCase().normalize('NFC');

function terminosDelContexto(c: ContextoDeContrasena): string[] {
  const terminos: string[] = [...PALABRAS_DEL_CONTEXTO];
  if (c.correo) {
    const correo = normalizarCorreo(c.correo);
    terminos.push(correo);
    const local = correo.split('@')[0] ?? '';
    if (largo(local) >= LARGO_MINIMO_DE_CONTEXTO) terminos.push(local);
  }
  if (c.nombreLaboratorio) {
    const nombre = comparable(c.nombreLaboratorio.trim());
    if (largo(nombre) >= LARGO_MINIMO_DE_CONTEXTO) terminos.push(nombre);
  }
  return terminos;
}

export function evaluarContrasena(texto: string, contexto: ContextoDeContrasena): ResultadoRegla {
  const nfc = texto.normalize('NFC');
  const n = largo(nfc);
  if (n < LARGO_MINIMO) return { tipo: 'rechazada', motivo: 'corta' };
  if (n > LARGO_MAXIMO) return { tipo: 'rechazada', motivo: 'larga' };
  const minusculas = comparable(nfc);
  if (CONTRASENAS_COMUNES.has(minusculas)) return { tipo: 'rechazada', motivo: 'comun' };
  if (terminosDelContexto(contexto).some((t) => minusculas.includes(t))) {
    return { tipo: 'rechazada', motivo: 'contexto' };
  }
  return { tipo: 'aceptada', texto: nfc };
}
