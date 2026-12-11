# ADR-0003 (ADR-T2): Identidad — cuentas propias o proveedor externo

- **Estado:** aceptado (David, 2026-12-10), con condición. **Opción 1 sustituida por ADR-0008** (David, 2026-12-11):
  ver la nota al pie.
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
   - Fundamento: código abierto (MIT), versión 1.7.x según el registro npm consultado el 2026-12-10 (por confirmar), con
     complementos de organizaciones (miembros, invitaciones,
     roles), segundo factor (TOTP y códigos de respaldo) y llaves de acceso (passkeys); los datos se quedan en nuestra
     Postgres (región elegida en ADR-0001). Desde 2025-09-22 el equipo de Better Auth mantiene también Auth.js y lo
     recomienda para proyectos nuevos. Lucia está descontinuada (marzo de 2025).
   - Riesgo: la seguridad depende de configurarla bien y de seguir sus versiones. **No cubre de forma nativa (por
     confirmar en su documentación al introducirla), así que se escribe y prueba encima:** la sesión nueva por
     laboratorio (GEN-006, GEN-102); la detección de reutilización de credencial de sesión (GEN-042); los plazos de la
     SPEC (invitación de 72 h, GEN-031; enlace de recuperación de 15 min, GEN-036), que difieren de sus valores por
     defecto; el freno de GEN-033; las contraseñas envueltas de WL (GEN-035). Su caché de sesión en cookie, si existe,
     queda **desactivado** porque rompería la revocación inmediata (GEN-014); se prueba. Su complemento de
     organizaciones **no se usa** (ver «Ajuste por ADR-0002»).
   - Costo: sin licencia; solo nuestro trabajo.
2. **Proveedor autohospedado: Keycloak 26.x** (lo que usa LID).
   - Fundamento: muy completo (organizaciones, TOTP, passkeys), probado en LID.
   - Riesgo: otro servicio que operar, respaldar y actualizar; Java; adaptar GEN-006, GEN-033 y GEN-035 exige
     extensiones propias. Costo: un servicio más en el proveedor (por confirmar).
3. **Servicio externo (Auth0, Clerk, WorkOS).**
   - Fundamento: menos que operar; passkeys y segundo factor listos.
   - Riesgo: datos personales en EE. UU. con un tercero más (GEN-131 pendiente de asesor); precios que crecen por
     usuario (consultado 2026-12-10, por confirmar: Auth0 Essentials desde 150 USD al mes; Clerk Pro 25 USD al mes, con
     el segundo factor solo en planes de pago); importar contraseñas de WL envueltas puede no ser posible; la sesión por laboratorio y el freno quedan
     fuera de nuestro control.

## Recomendación
**Opción 1 (Better Auth en nuestra base)**, con la versión fijada y revisada por `revisor-seguridad` en el PR que la
introduzca. Si en ese PR aparece algo que no se pueda cumplir, se vuelve con David antes de seguir.

## Cómo se cumple el freno de GEN-033 (lo que la SPEC dejó a este ADR)
- **Origen:** la dirección que agrega el intermediario de confianza del proveedor. Se cuentan los saltos de confianza
  desde la derecha de `X-Forwarded-For`; lo que está a la izquierda lo puede inventar el cliente y no se usa (MDN).
  **El número de saltos se fija por topología** y se prueba en staging. Si el inicio de sesión pasa por el servidor de
  Next.js hacia la API (ADR-0001), ese salto también es de confianza y debe reenviar la dirección original; si no, todos
  los usuarios compartirían un solo origen y un atacante agotaría el tope para todos.
- **IPv6:** se agrupa por prefijo /64.
- **Contadores:** en Postgres, por identificador normalizado (exista o no la cuenta) y por origen, **separados por
  acción** (inicio de sesión, pedir enlace de recuperación, usar invitación).
- **Respuesta idéntica:** mismo código, mismo cuerpo y tiempo parecido exista o no la cuenta (se calcula un hash de
  relleno cuando la cuenta no existe).
- **Decidido en la SPEC (David, 2026-12-10):** el tope por origen solo baja el ritmo y no rechaza una contraseña
  correcta; por cuenta, como máximo 1 enlace de recuperación cada 5 minutos.

## Decisión
David (2026-12-10) acepta la **opción 1: Better Auth en nuestra base**. **Condición:** versiones fijas (sin rangos)
y revisión de seguridad de su configuración (`revisor-seguridad`) en el PR que la introduzca, con las pruebas de
«Consecuencias». Los dos puntos abiertos del freno de GEN-033 quedaron decididos en la SPEC (2026-12-10).

### Ajuste por ADR-0002 (David, 2026-12-10)
- Better Auth se conecta a la base **solo** con la cuenta `labden_auth`, en una conexión aparte de la del resto de la
  aplicación. Esa cuenta lee y escribe cuentas, credenciales, sesiones, contadores del freno y las tablas del segundo
  factor; no ve datos de laboratorio ni puede leer las pertenencias (aunque se entera de ellas al crear sesiones,
  ADR-0002).
- **No se usa su complemento de organizaciones.** Miembros e invitaciones van por nuestras tablas y funciones
  (`persona_laboratorio`, `aceptar_invitacion`), probadas en `pruebas/poc/adr-0002/`. Así el módulo de inicio de
  sesión no puede meter a nadie en un laboratorio.
- La sesión guarda **solo el hash** del token (ADR-0005), y el token tiene al menos 128 bits al azar. Ninguna tabla
  guarda el token tal cual. Se confirma en su documentación y en el PR que la introduzca; si Better Auth no puede, se
  detiene esa parte y se consulta a David.
- Crear o abrir una sesión, renovar su identificador y cambiar de laboratorio los hace solo este módulo, y siempre como
  **una sesión nueva** (otro token, GEN-006); la base rechaza cualquier otro cambio (ADR-0002).
- **Cuidado de `labden_auth`:** es la cuenta más sensible del sistema. Better Auth corre como **un servicio de inicio
  de sesión aparte** (David, 2026-12-10, ADR-0002 condición 2), con su propia identidad de servicio y su propia clave;
  esas credenciales nunca están en el servicio de la aplicación ni en tareas programadas.

## Consecuencias
- Las tablas de cuentas son globales (una persona, varios laboratorios); la relación persona–laboratorio y los permisos
  llevan `laboratorio_id` con seguridad por filas (ADR-T1), y no las toca Better Auth.
- Pruebas obligatorias: no revelar cuentas (forma y tiempo), freno por cuenta y por origen, cabecera falsificada que no
  cambia el origen, sesión que no cambia de laboratorio, y **al invitar, la misma respuesta exista o no la cuenta y sea
  o no ya miembro de otro laboratorio** (GEN-006).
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

## Nota posterior (2026-12-11): ADR-0008
- ADR-0008 («Autenticación y sesiones propias, sin Better Auth», aceptado por David el 2026-12-11) sustituye la opción 1
  («Better Auth en nuestra base») y su «Ajuste por ADR-0002» en lo que dicen de Better Auth.
- También sustituye la frase que tomaba a Next.js como salto de confianza para leer el origen: en producción, el
  tráfico de `/auth/*` va del balanceador al servicio de inicio de sesión sin pasar por Next.js (ADR-0008, secciones 3.1
  y 5).
- Sigue vigente lo demás: servicio aparte conectado como `labden_auth`, sin complemento de organizaciones, el freno de
  GEN-033 y las pruebas obligatorias de este ADR.
- Las fuentes de Better Auth de abajo quedan como antecedente.
