// Cuerpos de las rutas de la cuenta y de las invitaciones (plan de P5, T12b, T12c, T14 y sección 23.2). Lo que no
// cumple responde 400 sin decir por qué. Largos máximos (propuesta del agente): el correo, el de RFC 5321; la
// contraseña, el de entrar (1.024); el token, 256 caracteres (el normal mide 43): uno de hasta 256 con forma inválida
// también se consulta, para que la ruta haga lo mismo con cualquier token en ese rango; el nombre, 200.
import { z } from 'zod';

export const LARGO_MAXIMO_DEL_TOKEN = 256;
const token = z.string().max(LARGO_MAXIMO_DEL_TOKEN);
const contrasena = z.string().min(1).max(1024);

export const esquemaRecuperar = z.object({ correo: z.string().min(1).max(320) });
export const esquemaCanjear = z.object({ token, contrasena });
export const esquemaCambiar = z.object({ actual: contrasena, nueva: contrasena });
export const esquemaVerInvitacion = z.object({ token });
export const esquemaAceptarInvitacion = z.object({
  token,
  correo: z.string().min(1).max(320).optional(),
  nombre: z.string().trim().min(1).max(200).optional(),
  contrasena: contrasena.optional(),
});
