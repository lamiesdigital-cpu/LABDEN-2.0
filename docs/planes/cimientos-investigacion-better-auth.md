# P2 — Investigación de Better Auth (cimientos, ola 1a)

- **Estado:** P2 se detuvo en su condición de parada (Better Auth no puede guardar solo el hash del token de sesión).
  **David decidió el 2026-12-10 la salida 1** (sección 4) con las condiciones de la sección 6. El ADR nuevo que
  sustituye esa parte de ADR-0003 se escribe aparte y David lo aprueba antes de construir.
- **Fecha:** 2026-12-10 · **Plan:** `docs/planes/cimientos-ola-1a-2026-12-10.md`, paso P2 · **ADR afectados:** ADR-0002,
  ADR-0003, ADR-0005.
- **Cómo se investigó:**
  - se leyó el código publicado de `better-auth` 1.7.30 y de sus paquetes `@better-auth/core`, `telemetry`,
    `kysely-adapter` y `passkey`, todos 1.7.30, descargados con `npm pack` y sin instalar ni ejecutar;
  - se armó un prototipo desechable de Next.js 16.5.1, fuera del repositorio;
  - se probó la función `crypto.argon2` de Node 24.21.0;
  - se leyó la documentación oficial de Node y de Cloud Run.
  Las rutas de abajo son relativas a `package/dist/` de cada paquete.

## 1. Paquete (regla D1: pocos mantenedores o licencia)
- `better-auth` 1.7.30 es MIT. El registro npm le lista **un solo mantenedor**; `@better-auth/core` y `telemetry`
  tienen dos. Por D1 se le marca a David y **no se instaló**.
- `@better-auth/telemetry` siempre se importa, pero está **apagada por defecto** y no tiene una dirección de envío
  fija:
  - solo se activa con `telemetry.enabled` o con `BETTER_AUTH_TELEMETRY`, y además necesita
    `BETTER_AUTH_TELEMETRY_ENDPOINT`, que por defecto está vacío (`telemetry/index.mjs:433`, `445-446`;
    `core/env/env-impl.mjs:77-78`);
  - si se usara, se fijaría `telemetry: { enabled: false }`.

## 2. Resultados de los seis puntos de P2
| # | Pregunta del plan | Resultado | Evidencia |
|---|---|---|---|
| 1 | ¿Guarda solo el hash del token de sesión (≥ 128 bits)? | **NO.** El token tiene unos 190 bits (32 caracteres de un alfabeto de 62; el alfabeto sale de `@better-auth/utils`, que no se leyó), pero se guarda **tal cual** en la columna `token`, y toda lectura, renovación y borrado lo busca por ese valor. No hay opción para guardar el hash. Un `databaseHooks` que lo cambiara haría que la cookie recibiera el hash, porque la cookie sale de la fila guardada y la renovación reescribe la cookie con el valor de la base. | `db/internal-adapter.mjs:343` (`token: generateId(32)`), `:416-420` (`findOne` por `token`); `cookies/index.mjs:174`; `api/routes/session.mjs:201-215` |
| 2 | ¿Conexión propia y sin el complemento de organizaciones? | **Sí.** Acepta un `pg.Pool` o un Kysely propio. El complemento de organizaciones solo se carga si se configura. | `kysely-adapter/index.mjs:40-76`; `context/helpers.mjs:58-62` |
| 3 | Modelo de datos; recuperación y códigos solo como hash; segundo factor cifrado | **Parcial.** Se pueden renombrar tablas y columnas y agregar columnas (`modelName`, `fields`, `additionalFields`). La contraseña usa scrypt por defecto y se puede sustituir (`emailAndPassword.password.hash/verify`). El enlace de recuperación se guarda **en claro por defecto**, pero tiene la opción `verification.storeIdentifier: "hashed"` (SHA-256). El secreto TOTP va **cifrado** (XChaCha20-Poly1305, con una clave derivada del secreto del servicio). **Los códigos de respaldo van cifrados, no como hash:** la verificación los descifra y compara la lista, y hay una ruta de servidor que los devuelve en claro. Las llaves de acceso vienen en un paquete aparte (`@better-auth/passkey`, que trae `@simplewebauthn/server` ^13.3.2). | `core/db/get-tables.mjs`; `context/create-context.mjs:184-185`; `db/verification-token-storage.mjs`; `plugins/two-factor/index.mjs:61`, `187-190`; `plugins/two-factor/backup-codes/index.mjs:20-55` |
| 3b | ¿Puede usar la tabla `sesiones` de ADR-0002 con modo, laboratorio, vencimientos, último uso y retiro? | **Parcial.** La tabla se puede renombrar y extender, y Better Auth solo escribe por el adaptador (así que RLS es posible). Pero exige su columna `token` con el valor en claro (punto 1), y lee la sesión por token antes de saber el laboratorio. | `core/db/get-tables.mjs`; `db/internal-adapter.mjs` |
| 4 | Biblioteca de Argon2id que se instale con `npm ci --ignore-scripts` | **No hace falta biblioteca.** Node 24 trae `crypto.argon2` y `crypto.argon2Sync` con la variante `argon2id`, desde la v24.7.0; la documentación no indica nivel de estabilidad. Prueba local en 24.21.0 con 19 MiB, 2 pasadas y paralelismo 1 (OWASP, ADR-0005): 13 ms. Candidatas externas, por si se prefiere una (descritas por su registro npm, **no instaladas ni probadas**): `@node-rs/argon2` 2.2.2 (MIT, 1 mantenedor, binarios opcionales sin script); `argon2` 0.45.2 (MIT, 1 mantenedor, script de instalación `node-gyp-build`); `hash-wasm` 4.13.0 (MIT, 2 mantenedores). | https://nodejs.org/api/crypto.html (argon2, «Added in: v24.7.0») |
| 5 | ¿El reenvío de Next.js (D4) conserva la dirección real de origen? | **NO.** Probado dos veces con `next start` (Next.js 16.5.1) y un `rewrite` a un servidor de eco (receta en el anexo A): el destino ve como origen a Next.js (127.0.0.1), Next.js **no** agrega la IP del cliente a `X-Forwarded-For`, y pasa sin tocar un `X-Forwarded-For` inventado por el cliente (`6.6.6.6`). El freno por origen (GEN-033 b) no puede fiarse de lo que llegue por ese reenvío. | Prototipo desechable, salida del eco: `{"socket":"127.0.0.1","xff":null}` y `{"socket":"127.0.0.1","xff":"6.6.6.6"}` |
| 6 | ¿Cloud Run recibe tráfico externo en un solo puerto? | **Sí.** «A Cloud Run instance always has one single ingress container that listens for requests»; los contenedores auxiliares no exponen puerto («only one container can have the port exposed»). Las rutas internas de P6 se separan por camino (`/interno/*`), no por puerto. | https://docs.cloud.google.com/run/docs/container-contract; https://docs.cloud.google.com/run/docs/configuring/services/containers |

Además, sobre el freno: la IP que usa el límite propio de Better Auth sale de `X-Forwarded-For`. Sin
`advanced.ipAddress.trustedProxies`, si la cabecera trae más de un valor la IP queda en `null`
(`core/utils/ip.mjs:210-235`). Ese límite propio se puede apagar (`rateLimit.enabled: false`), y ADR-0003 ya pone el
freno de GEN-033 encima.

## 3. Qué choca con lo decidido
- **ADR-0002 (ajuste en ADR-0003) y ADR-0005 B:** «la sesión guarda solo el hash del token; ninguna tabla guarda el
  token tal cual». Better Auth 1.7.30 no lo cumple, y el plan manda detener P2 y consultar a David.
- **P2.3 del plan:** «los códigos de respaldo se guardan solo como hash». Better Auth los guarda cifrados de forma
  reversible.
- **D4 y GEN-033 (b):** en local el reenvío de Next.js pierde el origen real. En producción el origen lo debe poner el
  balanceador de confianza, y el servicio de inicio de sesión no debería recibir ese tráfico a través de Next.js.

## 4. Salidas presentadas a David (antes de su decisión)
Esta sección conserva lo que se le presentó. **Lo decidido es solo lo de la sección 6**; donde esta sección dice otra
cosa (por ejemplo, TOTP propio), manda la sección 6, y los detalles técnicos (tamaño del token, hash de los códigos)
los fija el ADR nuevo.

1. **Sesiones y credenciales propias, sin Better Auth** (supone un ADR nuevo que sustituye la opción 1 de ADR-0003).
   - **Cómo:** el servicio de inicio de sesión (`apps/auth`, cuenta `labden_auth`) se escribe sobre `crypto` de Node:
     - Argon2id nativo;
     - token de 256 bits y hash SHA-256 en la tabla `sesiones` de ADR-0002;
     - enlaces de recuperación e invitación guardados como hash;
     - TOTP según RFC 6238, con sus vectores de prueba y el secreto cifrado;
     - códigos de respaldo guardados como hash.
     Las llaves de acceso, cuando las pida la SPEC, con `@simplewebauthn/server` (otra dependencia, con su OK).
   - **A favor:**
     - cumple ADR-0002 y ADR-0005 tal como están;
     - quita la dependencia de un solo mantenedor;
     - buena parte de lo que aportaba Better Auth ya se escribía encima: la sesión por laboratorio, la detección de
       reutilización, el freno, las invitaciones, los plazos y las contraseñas envueltas de WL.
   - **En contra:** más código propio en la parte más sensible; se mitiga con pruebas de vectores, revisión de
     seguridad en cada PR y la segunda auditoría con Fable.
2. **Better Auth solo para credenciales; sesiones propias.**
   - **Cómo:** usar sus rutas de contraseña, recuperación (con `storeIdentifier: "hashed"`) y TOTP, y sustituir su manejo
     de sesiones.
   - **En contra:**
     - sus rutas de inicio de sesión siempre crean la sesión con su adaptador, así que habría que interceptarlas o
       reescribirlas;
     - los códigos de respaldo seguirían reversibles salvo que se reescriban;
     - se queda la dependencia de un mantenedor;
     - es la salida más frágil a largo plazo.
3. **Aceptar el token en claro de Better Auth.**
   - **Por qué podría bastar:** la cookie va firmada con el secreto del servicio (según el código de `better-auth`; la
     firma vive en `better-call`, que no se leyó), así que una fuga de la base sola
     no basta para suplantar a nadie.
   - **En contra:**
     - contradice ADR-0005 y el ajuste de ADR-0002 (habría que cambiarlos);
     - quien tenga la base y el secreto entra;
     - los códigos de respaldo quedan reversibles.
4. **Cambiar de proveedor** (Keycloak o un servicio externo, opciones 2 y 3 de ADR-0003): vuelven sus riesgos ya
   descritos allí.

**Recomendación que se presentó:** la salida **1** (David la eligió; ver sección 6). Consecuencias:
1. Se escribe el ADR nuevo, auditado por `auditor-de-plan` y `auditor-fable`.
2. El esquema de las tablas de sesiones y credenciales sale de ADR-0002 sin los ajustes para Better Auth.
3. P5 se rehace sobre ese ADR.

En cualquier salida, el origen real del freno lo debe poner un intermediario de confianza, no Next.js. **Cómo** llega en
producción el tráfico de `/auth` a `apps/auth` sin pasar por Next.js (balanceador con rutas por camino, que es un
servicio pagado, o un host aparte; ingreso de Cloud Run limitado al balanceador; cuántos saltos de `X-Forwarded-For`
son de confianza; cookie `__Host-` e identificador de WebAuthn según el host) **no está decidido**: lo propone el ADR
nuevo y lo cierra el plan de despliegue con OK de David. En local, el freno por origen se prueba directo contra
`apps/auth`.

## 5. Lo que no se pudo comprobar
- Si el generador de azar y el scrypt de `@better-auth/utils`, y la firma de la cookie de `better-call`, usan un
  generador criptográfico: esos paquetes no se descargaron. No cambia la conclusión.
- Si Cloud Run agrega o reescribe `X-Forwarded-For`: no aparece en las dos páginas leídas. Va al plan de despliegue.
- **No hecho por la parada** (pasan al ADR nuevo): el mapeo de cuentas, credenciales, sesiones, segundo factor y
  llaves de acceso contra la lista cerrada de tablas globales de ADR-0002; cómo se mantiene una sola tabla de
  sesiones que revise la base (incluida la lectura de la sesión por hash antes de saber el laboratorio, sin
  `BYPASSRLS`); y el esquema definitivo de las tablas de sesiones y credenciales que pedía la salida de P2.
- **Auditorías:** este documento es una investigación, no un plan nuevo; `auditor-de-plan` y `auditor-fable` revisan
  el ADR nuevo, que es donde se fija el diseño.

## 6. Decisión de David (2026-12-10)
**Salida 1: sesiones y credenciales propias, sin Better Auth.** Condiciones:
- **Nada de criptografía hecha a mano:**
  - Argon2id con `crypto.argon2` de Node 24;
  - tokens con `crypto.randomBytes` y comparación con `timingSafeEqual`;
  - llaves de acceso con una biblioteca de WebAuthn ampliamente usada;
  - TOTP con una biblioteca probada.
  De esas dos bibliotecas se le marcan a David mantenedores y licencias antes de instalarlas (D1).
- **Criterio de aceptación:** los requisitos de autenticación y sesión de OWASP ASVS nivel 2, además de la SPEC de ACC.
- **ADR nuevo** que sustituye esa parte de ADR-0003 (y ajusta ADR-0002 y ADR-0005 si hace falta), con `auditor-de-plan`
  y `auditor-fable`. David lo aprueba antes de construir.
- **Producción:** el tráfico de inicio de sesión no pasa por Next.js (sección 2, punto 5); se anota en el ADR.

## Anexo A. Receta de la prueba del reenvío de Next.js (punto 5)
Prototipo desechable fuera del repositorio, con el `node_modules` del repositorio (Next.js 16.5.1):
- `next.config.mjs`: `rewrites() → [{ source: '/api/:ruta*', destination: 'http://127.0.0.1:4555/:ruta*' }]`, con una
  página mínima en `app/`.
- Eco en 127.0.0.1:4555 que responde `{ socket: remoteAddress, xff: headers['x-forwarded-for'], xrip: headers['x-real-ip'] }`.
- `next build --webpack` y `next start -p 4556 -H 127.0.0.1`, luego `curl 127.0.0.1:4556/api/x`, con y sin
  `-H 'X-Forwarded-For: 6.6.6.6'`.
- Resultado, igual en las dos corridas: `{"socket":"127.0.0.1","xff":null,"xrip":null}` y
  `{"socket":"127.0.0.1","xff":"6.6.6.6","xrip":null}`.
