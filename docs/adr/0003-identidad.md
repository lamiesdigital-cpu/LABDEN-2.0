# ADR-0003 (ADR-T2): Identidad — cuentas propias o proveedor externo

- **Estado:** propuesto
- **Fecha:** 2026-12-10
- **Decide:** David
- **Cumple:** GEN-030 a GEN-045, en especial GEN-006 (una cuenta, varios laboratorios), GEN-031 (invitaciones de 72 h),
  GEN-032 (no revelar cuentas), GEN-033 (freno de intentos), GEN-034 (regla de contraseña), GEN-035 y GEN-203
  (contraseñas de WL), GEN-037 (sesiones), GEN-045 (falla cerrada).
- **Se apoya en:** ADR-T3 (segundo factor), ADR-T4 (contraseñas y sesiones).

## Contexto
WL tiene cuentas propias (contraseñas con bcrypt y restos de SHA-256, sesión con JWT). LID usa un proveedor externo
(Keycloak). La SPEC pide cosas que un proveedor genérico no siempre trae: la cuenta de la persona separada de su
relación con cada laboratorio y una sesión nueva por laboratorio (GEN-006, GEN-102); límites de sesión que cada
laboratorio puede endurecer (GEN-037); el freno de GEN-033 con su respuesta idéntica; y aceptar las contraseñas de WL
envueltas sin pedirle nada al usuario (GEN-035).

## Opciones consideradas
1. **Cuentas propias con una biblioteca madura, en nuestra base: Better Auth.**
   - Fundamento: código abierto (MIT), versión 1.7.x, con complementos de organizaciones (miembros, invitaciones,
     roles), segundo factor (TOTP y códigos de respaldo) y llaves de acceso (passkeys); los datos se quedan en nuestra
     Postgres (región elegida en ADR-0001). Desde 2025-09-22 el equipo de Better Auth mantiene también Auth.js y lo
     recomienda para proyectos nuevos. Lucia está descontinuada (marzo de 2025).
   - Riesgo: la seguridad depende de configurarla bien y de seguir sus versiones; las reglas propias (freno, sesión por
     laboratorio, contraseñas de WL) se escriben y prueban encima de ella.
   - Costo: sin licencia; solo nuestro trabajo.
2. **Proveedor autohospedado: Keycloak 26.x** (lo que usa LID).
   - Fundamento: muy completo (organizaciones, TOTP, passkeys), probado en LID.
   - Riesgo: otro servicio que operar, respaldar y actualizar; Java; adaptar GEN-006, GEN-033 y GEN-035 exige
     extensiones propias. Costo: un servicio más en el proveedor (por confirmar).
3. **Servicio externo (Auth0, Clerk, WorkOS).**
   - Fundamento: menos que operar; passkeys y segundo factor listos.
   - Riesgo: datos personales en EE. UU. con un tercero más (GEN-131 pendiente de asesor); precios que crecen por
     usuario (Auth0 Essentials desde 150 USD al mes; Clerk Pro 25 USD al mes, con el segundo factor solo en planes de
     pago); importar contraseñas de WL envueltas puede no ser posible; la sesión por laboratorio y el freno quedan
     fuera de nuestro control.

## Recomendación
**Opción 1 (Better Auth en nuestra base)**, con la versión fijada y revisada por `revisor-seguridad` en el PR que la
introduzca. Si en ese PR aparece algo que no se pueda cumplir, se vuelve con David antes de seguir.

## Cómo se cumple el freno de GEN-033 (lo que la SPEC dejó a este ADR)
- **Origen:** la dirección que agrega el intermediario de confianza del proveedor. Se cuentan los saltos de confianza
  desde la derecha de `X-Forwarded-For`; lo que está a la izquierda lo puede inventar el cliente y no se usa (MDN).
- **IPv6:** se agrupa por prefijo /64.
- **Contadores:** en Postgres, por identificador normalizado (exista o no la cuenta) y por origen, **separados por
  acción** (inicio de sesión, pedir enlace de recuperación, usar invitación).
- **Respuesta idéntica:** mismo código, mismo cuerpo y tiempo parecido exista o no la cuenta (se calcula un hash de
  relleno cuando la cuenta no existe).
- **Abierto (lo decide David en la SPEC, no este ADR):** si el tope por origen puede rechazar un inicio con la
  contraseña correcta, y si hay límite por cuenta al enviar enlaces de recuperación.

## Decisión
Pendiente de David.

## Consecuencias
- Las tablas de cuentas son globales (una persona, varios laboratorios); la relación persona–laboratorio y los permisos
  llevan `laboratorio_id` con seguridad por filas (ADR-T1).
- Pruebas obligatorias: no revelar cuentas (forma y tiempo), freno por cuenta y por origen, cabecera falsificada que no
  cambia el origen, sesión que no cambia de laboratorio.
- Para cambiar de opinión: pasar después a un proveedor externo exige migrar cuentas; es más fácil ahora que con
  clientes.

## Fuentes (consultadas 2026-12-10)
- https://www.better-auth.com/docs/plugins/organization; registro npm de `better-auth`
- https://better-auth.com/blog/authjs-joins-better-auth; https://lucia-auth.com/
- https://www.keycloak.org/docs/latest/server_admin/index.html
- https://auth0.com/pricing; https://clerk.com/pricing; https://workos.com/pricing
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Forwarded-For
- https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/Credential_Stuffing_Prevention_Cheat_Sheet.html
