// Cliente HTTP real del puerto de aviso (plan de P5, sección 6 y T17; GEN-042; ADR-0008 §6). Llama a
// `POST /interno/reutilizacion` de `apps/auth` con la identidad de la API en `Authorization: Bearer …` y el token tal
// cual llegó. Solo un 204 cuenta como entregado; cualquier otra respuesta o un error de red rechaza, y el despachador
// reintenta (la bandeja ya lo tiene). No sigue redirecciones. El tiempo máximo lo pone el despachador con la señal.
// Identidad: en local, la clave compartida (`LABDEN_INTERNO_CLAVE`, ADR-0008 §3.1). Cómo obtiene la API su token de
// Google en producción depende del despliegue (carril D) y queda **no verificado**: hasta entonces, fuera de local no
// hay camino rápido y los avisos van solo por la bandeja.
import type { AvisoDeReutilizacion } from './aviso-de-reutilizacion.ts';

export class ErrorAvisoRechazado extends Error {
  override readonly name = 'ErrorAvisoRechazado';
  readonly status: number;
  constructor(status: number) {
    super(`el servicio de inicio de sesión respondió ${String(status)} al aviso`);
    this.status = status;
  }
}

export function crearClienteDeAviso(o: { url: string; credencial: () => Promise<string> }): AvisoDeReutilizacion {
  const destino = new URL('/interno/reutilizacion', o.url).toString();
  return {
    async avisar(token, senal) {
      const r = await fetch(destino, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${await o.credencial()}` },
        body: JSON.stringify({ token }),
        redirect: 'error',
        ...(senal ? { signal: senal } : {}),
      });
      await r.body?.cancel();
      if (r.status !== 204) throw new ErrorAvisoRechazado(r.status);
    },
  };
}
