// Textos de los correos de la cuenta que manda P5b (plan de P5, T15; guion 7 de pantallas: M-7.00, M-7.20 y M-7.30).
// ESTADO: redacción provisional del guion 7, **sin aprobar** por David (David, 2026-12-14 y 2026-12-15). Cuando David
// apruebe los textos, cambia `ESTADO_DE_LOS_TEXTOS` en el mismo PR.
// Reglas del guion que sí son de la SPEC: el enlace lleva el token después de «#» (ADR-0008 §4, NOT-007); el correo de
// recuperación solo sale si la cuenta existe y está activa (GEN-032, GEN-036). Propuestas del agente que el guion
// recoge: el saludo no lleva el nombre de la persona, el asunto no lleva nombres, cada correo dice cuánto dura el
// enlace y qué hacer si no lo pidió. Solo texto: el botón del guion va como «Texto del botón: enlace».

export const ESTADO_DE_LOS_TEXTOS = 'provisional: redacción del guion 7, sin aprobar por David';

/** La página que canjea el enlace (ADR-0008 §4): «El correo trae `https://…/auth/enlace#<token>`». */
export const RUTA_ENLACE = '/auth/enlace';

/** El token va después de `#`: así no viaja en la URL que llega al servidor ni queda en sus registros. */
export const enlaceDeUnSoloUso = (origen: string, token: string) => `${origen}${RUTA_ENLACE}#${token}`;

/** M-7.00. */
export const PIE_DE_CORREO = 'Este correo lo manda LABDEN de forma automática. No respondas a este mensaje.';

/** M-7.20. */
export const ASUNTO_ACTIVACION_OPERADOR = 'Activa tu cuenta de LABDEN';
export function textoActivacionOperador(enlace: string): string {
  return [
    'Hola: se creó tu cuenta de operador de LABDEN. Para activarla, abre este enlace y elige tu contraseña.',
    `Activar mi cuenta: ${enlace}`,
    'El enlace vence en 15 minutos y sirve una sola vez. Si vence, pide que vuelvan a correr la instalación.',
    'Después de entrar, configura tu segundo factor: lo necesitas para trabajar.',
    'Si no esperabas este correo, no abras el enlace y avisa a quien administra LABDEN.',
    PIE_DE_CORREO,
  ].join('\n\n');
}

/** M-7.30: lo pide la propia persona; dice «alguien pidió» porque el sistema no sabe si fue ella. */
export const ASUNTO_RECUPERACION = 'Elige una contraseña nueva para LABDEN';
export function textoRecuperacion(enlace: string): string {
  return [
    'Hola: alguien pidió cambiar la contraseña de tu cuenta de LABDEN. Para elegir una nueva, abre este enlace.',
    `Elegir mi contraseña: ${enlace}`,
    'El enlace vence en 15 minutos y sirve una sola vez. Al cambiarla se cierran todas tus sesiones.',
    'Si no fuiste tú, no hagas nada: tu contraseña sigue siendo la misma.',
    PIE_DE_CORREO,
  ].join('\n\n');
}
