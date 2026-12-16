// Rutas de las invitaciones (plan de P5, T14 y sección 23.2; ADR-0008 §4 con la excepción de ver, nota del 2026-12-15;
// D-P5-14 de David). Delgadas: validan, sacan el origen y la cookie con las funciones de `sesion.rutas.ts` y delegan.
// - `POST /auth/invitacion/ver` → 200 `{ laboratorio }` o 404 `INVITACION_INVALIDA`; la página lo manda sola al abrir
//   (solo ver: no cambia nada). No lee la sesión.
// - `POST /auth/invitacion/aceptar` → con `contrasena` en el cuerpo, persona nueva (exige también `correo` y `nombre`)
//   y 200 `{ siguiente: 'listo' }` con la cookie de sesión; sin ella, la cuenta que ya existe con su sesión y 200
//   `{ aceptada: true }`.
import { PUBLICA, type DeclararRuta } from '@labden/servidor';
import { sinCache } from '../cuenta/cuenta.rutas.ts';
import { esquemaAceptarInvitacion, esquemaVerInvitacion } from '../cuenta/cuenta.validadores.ts';
import { errorSolicitudInvalida } from '../sesion/sesion.logica.ts';
import { origenDe, ponerSesion, tokenDe } from '../sesion/sesion.rutas.ts';
import { leerCuerpo } from '../sesion/sesion.validadores.ts';
import type { ServicioDeInvitacion } from './invitacion.servicio.ts';

export interface OpcionesRutasDeInvitacion {
  servicio: ServicioDeInvitacion;
  saltos: number;
  secretoAntifalsificacion: string;
}

export function rutasDeInvitacion(ruta: DeclararRuta, o: OpcionesRutasDeInvitacion): void {
  ruta.post('/auth/invitacion/ver', PUBLICA, async (c) => {
    const { token } = await leerCuerpo(c, esquemaVerInvitacion);
    sinCache(c);
    const laboratorio = await o.servicio.ver({ token, origen: origenDe(c, o.saltos), senal: c.req.raw.signal });
    return c.json({ laboratorio });
  });

  ruta.post('/auth/invitacion/aceptar', PUBLICA, async (c) => {
    const cuerpo = await leerCuerpo(c, esquemaAceptarInvitacion);
    const origen = origenDe(c, o.saltos);
    sinCache(c);
    if (cuerpo.contrasena !== undefined) {
      if (cuerpo.correo === undefined || cuerpo.nombre === undefined) throw errorSolicitudInvalida();
      const token = await o.servicio.aceptarNueva({
        token: cuerpo.token,
        correo: cuerpo.correo,
        nombre: cuerpo.nombre,
        contrasena: cuerpo.contrasena,
        origen,
        senal: c.req.raw.signal,
      });
      ponerSesion(c, o.secretoAntifalsificacion, token);
      return c.json({ siguiente: 'listo' as const });
    }
    await o.servicio.aceptarConSesion({ sesion: tokenDe(c), token: cuerpo.token, origen, senal: c.req.raw.signal });
    return c.json({ aceptada: true as const });
  });
}
