// Revisión de una contraseña nueva, la misma para fijar por enlace, cambiar la propia y aceptar con persona nueva
// (GEN-034; ADR-0008 §1 y §8; ASVS 6.2.12 con la desviación aceptada; plan de P5, T13; David, 2026-12-10).
// Orden: primero la regla local (largo, comunes y contexto), sin red; después las filtradas. Si el servicio de
// filtradas no responde, la contraseña se acepta con la lista local y quien llama anota el evento
// `contrasena_sin_revision_de_filtradas`. Una rechazada responde `400 CONTRASENA_RECHAZADA` con un mensaje constante.
import { ErrorNegocio } from '@labden/servidor';
import type { RevisionDeFiltradas } from './filtradas.ts';
import { evaluarContrasena, MENSAJES_REGLA, type ContextoDeContrasena } from './regla-contrasena.logica.ts';

export const MENSAJE_FILTRADA = 'Esa contraseña aparece en filtraciones conocidas. Elige otra.';

export const errorContrasenaRechazada = (mensaje: string) => new ErrorNegocio('CONTRASENA_RECHAZADA', mensaje, 400);

export interface ContrasenaRevisada {
  /** El texto en NFC, el que se calcula. */
  texto: string;
  /** El servicio de filtradas no respondió: hay que anotar el evento. */
  sinRevision: boolean;
}

/** Solo la regla local, sin red (para rechazar antes de tocar la base). */
export function revisarRegla(texto: string, contexto: ContextoDeContrasena): string {
  const r = evaluarContrasena(texto, contexto);
  if (r.tipo === 'rechazada') throw errorContrasenaRechazada(MENSAJES_REGLA[r.motivo]);
  return r.texto;
}

export async function revisarNueva(
  texto: string,
  contexto: ContextoDeContrasena,
  filtradas: RevisionDeFiltradas,
): Promise<ContrasenaRevisada> {
  const nfc = revisarRegla(texto, contexto);
  const f = await filtradas(nfc);
  if (f === 'filtrada') throw errorContrasenaRechazada(MENSAJE_FILTRADA);
  return { texto: nfc, sinRevision: f === 'sin_respuesta' };
}
