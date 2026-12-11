# Plan: cimientos de la ola 1a

- **Estado:** propuesto. **Espera la aprobación de David** antes de construir (`AGENTS.md` §2.1; puerta 1 de la skill
  `orquestar`).
- **Fecha:** 2026-12-10. **Hecho con:** skill `plan-por-pasos`.
- **Base:** `origin/dev` en `d4cb0a2`, con ADR-0001 a ADR-0007 aceptados.
- **Nivel de riesgo:** alto. Toca aislamiento entre laboratorios, autenticación, permisos, base de datos y
  dependencias. Lo auditan `auditor-de-plan` y `auditor-fable` (`AGENTS.md` §2).

## 1. Objetivo
Dejar en `dev` la base sobre la que se construyen los demás módulos de la ola 1a (SPEC §5):
- el esqueleto del repositorio;
- la base PostgreSQL 18 con la separación entre laboratorios de ADR-0002;
- el servicio de inicio de sesión aparte (ADR-0002, condición 2; ADR-0003);
- los módulos LAB, ACC y AUD.

Todo se prueba **en local**, con bases desechables y sin datos reales.

**Fuera de este plan:**
- **Nube y staging:** crear recursos en Google Cloud o desplegar en staging va en un plan aparte, con el OK de David
  (`AGENTS.md` §7).
- **Resto de la ola 1a:** NOT, ARC, CLI, CAT, ORD, MEN y POR van por carriles paralelos después de los cimientos,
  con su propio plan de ola.
- **Diferidos a otros planes o módulos:**
  - la entrada del operador en modo acompañamiento y su pantalla: ADM, en la ola 1b;
  - el registro de «cada consulta» del acompañamiento (GEN-110): la base no lo impone, lo hará la capa de datos de
    la API cuando llegue ADM, con una prueba;
  - los enlaces sin sesión (GEN-105, GEN-106) y la exportación de un laboratorio: llegan con LAB o ARC, según su SPEC;
  - el rescate del permiso protegido (GEN-051): entra solo si la SPEC de ACC lo pone en la ola 1a.

## 2. Reglas que gobiernan este plan
- **Enjambre controlado** (David, 2026-12-10; PR #10): los cimientos los construye **una sola sesión, en secuencia**.
  No hay carriles hasta que estén fusionados en `dev`.
- **Ausencia no es permiso** (`AGENTS.md` §3):
  - **las SPEC de ACC, LAB y AUD no existen todavía** (SPEC §5, «por escribir»). Lo que dependa de ellas espera a
    que David las apruebe (paso P0);
  - GEN-005 (estados del laboratorio) sigue pendiente: no se construye ningún estado.
- **Dependencias nuevas:** cada una necesita el OK de David (`AGENTS.md` §2.3; lista en D1). Van en versión exacta,
  sin rangos (condición de ADR-0003), y se lee su documentación (`AGENTS.md` §2.11).
- **Pantallas:** van primero como prototipo en Claude Design, aprobado por David (`AGENTS.md` §2.12). Por eso los pasos
  de API y los de pantalla están separados.
- **Cada paso:**
  - es un PR a `dev` con squash, `myreview` y CI en verde leído;
  - los de nivel alto llevan el OK de David en cada acción (`AGENTS.md` §1);
  - lleva su resumen de contexto (en la tabla de la sección 9).

## 3. Decisiones que necesita David antes de construir
| # | Decisión | Opciones | Recomendación |
|---|---|---|---|
| D1 | **Dependencias** (lista completa en la sección 8) | Aprobar la lista, quitar o cambiar alguna | Aprobarla. Cada versión exacta se fija al instalar y va en el PR |
| D2 | **Cómo se escriben las migraciones** | (1) SQL a mano, numerado, con un ejecutor propio de unas 100 líneas; (2) `node-pg-migrate`; (3) Drizzle Kit, como WL | **(1)**: las políticas, funciones y permisos de ADR-0002 se escriben en SQL de todas formas; la prueba de concepto ya está en SQL; no suma dependencias |
| D3 | **Cómo consulta la API la base** | (1) `pg` con SQL escrito y tipos a mano; (2) Drizzle ORM para las consultas (WL); (3) Kysely | **(1)**: un solo envoltorio de transacción fija el token (C1), con las menos piezas posibles entre la consulta y las políticas. Riesgo: más código repetido en los repositorios |
| D4 | **Un solo origen en local** (ADR-0007) | (1) Next.js reenvía al servicio de inicio de sesión y a la API solo las rutas **públicas** listadas; (2) un intermediario aparte (Caddy) | **(1)** en local. Para producción decide el plan de despliegue: un balanceador con rutas por camino cuesta del orden de 20 USD al mes, por confirmar |
| D5 | **Node en el CI y en local** | (1) Node 24 en todas partes; (2) dejar el 22 que trae el kit | **(1)**: lo eligió ADR-0001, y Hono 5 pide al menos 22.12. Ver 7.2 |
| D6 | **SPEC de ACC, LAB y AUD** | Las escribe esta sesión (con `minero-spec` sobre los informes de minado) y David las aprueba, una por PR | Sí. Sin ellas, P7 a P9 no arrancan |
| D7 | **Envío de correos** (invitaciones y recuperación) | (1) en los cimientos, solo un puerto de envío con una implementación local falsa, y el proveedor real lo decide David en el plan de despliegue (es servicio pagado); (2) elegir el proveedor ahora | **(1)**: en local basta con la falsa, que guarda el mensaje en la base de pruebas y nunca lo registra |
| D8 | **Cuentas de base y sus contraseñas** | Un script de instalación crea las cuentas de base con contraseñas que entran por variables de entorno: en local, generadas al vuelo; en staging y producción, de Secret Manager (plan de despliegue) | Sí. Ninguna contraseña va en el repositorio |

## 4. Diagrama de dependencias
```
P0 SPEC de LAB, ACC y AUD (documentos; David aprueba cada una)
P1 Esqueleto ─► P2 Investigación de Better Auth ─► P3 Base, permisos e instalación ─► P4 Capa de datos de la API
                                                                                        │
                                                                    P5 Servicio de inicio de sesión ◄┘
                                                                                        │
                                                             P6 Segundo factor y reconfirmación
                                                                                        │
                                      P0 (LAB) ──────────────────────► P7 LAB (API)
                                      P0 (ACC) ──────────────────────► P8 ACC: personal, invitaciones, roles y permisos
                                      P0 (AUD) ──────────────────────► P9 AUD: consulta de la bitácora
                                prototipos aprobados + P7, P8 y P9 ──► P10 Pantallas ─► P11 Cierre
```
P0 es solo documentación: no comparte archivos con P1 a P6 y la sesión principal lo escribe entre pasos.

## 5. Pasos
Cada paso es una rama `<tipo>/<tema>` desde `origin/dev` y un PR.

Modelo sugerido (`AGENTS.md` §2.10):
- el intermedio para implementar;
- el fuerte para revisar el plan y la seguridad de P3, P5 y P6.

### P0 — SPEC de LAB, ACC y AUD
- **Qué:** `docs/specs/SPEC-LABORATORIO.md`, `SPEC-ACCESO.md` y `SPEC-AUDITORIA.md`, desde la plantilla, con IDs
  `LAB-`, `ACC-` y `AUD-`.
  - **Fuentes:** la SPEC general (GEN-005 a GEN-052, GEN-105, GEN-106, GEN-110, GEN-111, GEN-120 a GEN-122 y
    GEN-160) y los informes de minado.
  - Incluye la regla de quién reinicia el segundo factor, que ADR-0004 pide llevar a la SPEC.
  - Cada SPEC dice qué entra en la ola 1a y qué no.
- **Archivos:** esos tres documentos, la tabla de la SPEC general §5 y `docs/LISTA-ARRANQUE.md` si aparece
  configuración sin valor de fábrica.
- **Aceptación:** David aprueba cada SPEC. Lo que falte queda «pendiente», sin reglas inventadas.
- **Riesgo:** alto si toca `docs/LISTA-ARRANQUE.md`; si no, medio. Va un PR por SPEC.

### P1 — Esqueleto del repositorio
- **Qué:** monorepo npm con espacios de trabajo:
  - `apps/api`: Hono, la API;
  - `apps/auth`: Hono con Better Auth, el servicio de inicio de sesión;
  - `apps/web`: Next.js, las pantallas;
  - `packages/contratos`: esquemas Zod compartidos;
  - `packages/config`: variables de entorno validadas, y la aplicación **no arranca** si falta un secreto o es débil
    (GEN-150).
- **Calidad:** TypeScript estricto, ESLint (`typescript-eslint`), Prettier y Vitest.
  - Vitest con dos proyectos: `sin-base` (corre en cada PR) y `con-base`, que incluye `*.prueba.ts`.
  - Una prueba omitida en `con-base` **falla la corrida**, para que la plantilla de aislamiento (`skipIf`) no dé un
    falso verde.
- **Comunes a las tres aplicaciones:**
  - un registro con etiqueta de módulo y borrado de datos personales (GEN-130, estilo regla 9);
  - un manejador central de errores con respuesta `{ error: { codigo, mensaje } }` y sus pruebas (estilo reglas 10 a
    13);
  - las cabeceras de ADR-0007, con su prueba automática (GEN-133);
  - un **middleware antifalsificación** (GEN-043, ADR-0007): comprueba `Origin` y el token antifalsificación en toda
    operación que cambia datos, en la API y en el servicio de inicio de sesión;
  - un **registro de permisos por ruta**: toda ruta declara su permiso o que es pública, y la que no lo declara se
    niega (GEN-015). El permiso real se consulta desde P4.
- **Configuración del kit:** `package.json`, `package-lock.json`, `.nvmrc`, `engines`, `.npmrc` y `kit.config.json`.
  En `kit.config.json`:
  - los comandos (7.1);
  - `rutasDeCodigo` con `apps`, `packages` y `db`;
  - `suitesDelNucleo` con las rutas reales;
  - `arnesAislado` con un script que levanta su propia base desechable para cada suite.
- **CI:** en `.github/workflows/ci.yml`, el job `completo` instala dependencias con `npm ci` antes de correr
  `ciCompleto` (hoy no lo hace).
- **Archivos:**
  - raíz: `package.json`, `package-lock.json`, `tsconfig*.json`, `eslint.config.*`, `.prettierrc*`, `vitest.config.*`,
    `.nvmrc`, `.npmrc`, `.gitignore`, `kit.config.json`, `.github/workflows/ci.yml` y `AGENTS.md` §0;
  - `apps/*`, `packages/*` y `scripts/arnes-aislado.*`.
- **Prueba primero:**
  - la ruta de salud responde por el manejador central;
  - un error desconocido responde 500 sin detalles y uno de cliente conserva su status;
  - el registro no deja pasar un correo;
  - la aplicación no arranca sin un secreto;
  - una ruta sin permiso declarado responde «prohibido»;
  - un `POST` con otro `Origin` o sin token antifalsificación se rechaza.
- **Aceptación:** `npm run verificar` en verde en local y en el CI. Además, una corrida a mano del CI completo con una
  prueba trivial con base, para ver que el job instala y corre.
- **Riesgo:** alto (`package.json`, `kit.config.json`, CI, configuración de lint).

### P2 — Investigación de Better Auth (sin código de producción)
- **Qué**, con la documentación de la versión exacta (`AGENTS.md` §2.11) y un prototipo desechable fuera de `apps/`:
  1. Confirmar que Better Auth **guarda solo el hash del token de sesión**, de al menos 128 bits.
  2. Confirmar que acepta una conexión propia (`labden_auth`) y que funciona sin el complemento de organizaciones.
  3. **Mapear** su modelo de cuentas, credenciales, sesiones, segundo factor y llaves de acceso contra el de ADR-0002:
     - si puede usar la tabla `sesiones` de ADR-0002 (con modo, laboratorio, vencimientos, último uso y retiro) o
       necesita la suya;
     - cómo se mantiene una sola tabla de sesiones que revise la base.
  4. Confirmar que la biblioteca de Argon2id elegida se instala con `npm ci --ignore-scripts` (como en el CI).
  5. Confirmar que el reenvío de Next.js (D4) conserva la dirección real de origen que usa el freno (GEN-033).
- **Salida:** `docs/planes/cimientos-investigacion-better-auth.md`, con el esquema definitivo de las tablas de
  sesiones y credenciales y lo que cambia frente a la prueba de concepto. Si cambia algo de ADR-0002, se propone un
  ADR nuevo.
- **Si Better Auth no puede guardar solo el hash, o no puede trabajar con la tabla de sesiones que revisa la base:
  se detiene y se consulta a David** (ADR-0002 y ADR-0003). P1 sigue valiendo, porque no tiene tablas.
- **Riesgo:** medio (documento). Sin migraciones.

### P3 — Base, permisos e instalación
- **Qué:** migraciones numeradas (D2), con el esquema que salió de P2:
  - **Cuentas de base:**
    - `labden_dueno`, `labden_funciones`, `labden_app`, `labden_auth` y `labden_respaldo` (`labden_plataforma`
      llega con ADM);
    - las crea el **script de instalación**, con contraseñas que entran por variables de entorno (D8);
    - `REVOKE TEMPORARY` y `REVOKE CREATE` sobre la base que toque (no el nombre fijo de la prueba de concepto), los
      `GRANT` de pertenencia y `ALTER DEFAULT PRIVILEGES`;
    - las cuentas de procesos automáticos no inician sesión en la aplicación (GEN-023).
  - **Tablas:**
    - globales: laboratorios, cuentas y credenciales con el modelo de P2, sesiones, registro de sesiones, operadores
      y contadores del freno;
    - de laboratorio: pertenencias, invitaciones y bitácora.
  - **Permisos y roles:** las tablas de permisos y de roles, y la función que dice si la persona de la sesión actual
    tiene un permiso. Va aquí para que **ninguna operación exista antes que los permisos** (GEN-012, GEN-015). Los 7
    roles de partida (GEN-013) los crea `crear_laboratorio` a partir de una plantilla, y la plantilla es dato de
    instalación, no de ejemplo.
  - **Bitácora de las entradas:** `labden_auth` no puede escribir en la bitácora del laboratorio. Una función de
    `labden_funciones` registra entradas, salidas y cambios de contraseña (GEN-120), y ningún otro evento.
  - **Funciones y políticas:** las funciones `SECURITY DEFINER` con su `search_path` fijo, los disparadores de
    `sesiones` y las políticas con `ENABLE` y `FORCE`, como en la prueba de concepto.
- **Instalación:** el script `instalar` crea las cuentas de base, aplica las migraciones y registra **al primer
  operador** desde variables de entorno, sin datos de ejemplo. Es el segundo camino desde cero que pide `AGENTS.md` §4.
  Las semillas de desarrollo (dos laboratorios de prueba) son otro script, solo para local.
- **Pruebas** (Vitest, proyecto `con-base`, sobre una base desechable):
  - **Las 86 comprobaciones de la prueba de concepto**, cada una con el ID que cubre:
    - las que usan `ordenes` y `pagos` (separación básica, llave compuesta, unicidad por laboratorio, solo lectura del
      acompañamiento y costo) corren sobre **tablas de prueba que crea el arnés**, no una migración, con la misma
      plantilla de políticas que tendrá cada tabla real;
    - las que usan `credenciales` se reescriben con el modelo de P2;
    - se conservan los dos controles del diseño ingenuo.
  - **Cobertura de RLS sobre las tablas reales** (`pruebas/plantillas/rls-cobertura.prueba.ts`): toda tabla con
    `laboratorio_id` tiene `ENABLE`, `FORCE` y políticas `USING` y `WITH CHECK`.
  - **Los dos caminos desde cero:** base nueva → migraciones → semillas, y base nueva → instalación.
  - **La bitácora de entradas:** `labden_auth` la llama, y no puede escribir otro evento.
- **Evidencia:** `docs/plantillas/EVIDENCIA-BD.sql` se adapta al esquema `labden`, con lo que pide ADR-0002 (ver si el
  rol tiene superusuario o `BYPASSRLS`, y si cada tabla tiene `FORCE`), y su salida va en el PR.
- **Archivos:** `db/migraciones/`, `db/instalar.*`, `db/semillas/`, `db/ejecutor.*`, `docker-compose.yml`,
  `pruebas/base/` y `docs/plantillas/EVIDENCIA-BD.sql`.
- **Riesgo:** alto (migraciones, RLS, roles). Revisores: `revisor-spec` y `revisor-seguridad`.

### P4 — Capa de datos de la API
- **Qué:**
  - **Envoltorio único de transacción:** toma el token de la cookie, ejecuta `set_config('app.sesion', $1, true)` como
    parámetro enlazado y llama a `tocar_sesion`.
  - **Conexión de `labden_app`:** TLS verificado fuera de local (GEN-132), con `transaction_timeout` e
    `idle_in_transaction_session_timeout`.
  - **Permisos reales:** el registro de permisos de P1 consulta en la base, en cada petición, el permiso de la persona
    (GEN-014, GEN-016). Sin sesión, «inicia sesión»; sin permiso, «prohibido»; ajeno, «no encontrado».
  - **Regla de lint:** prohíbe consultar la base fuera de los repositorios (estilo regla 3).
  - **Plantilla de aislamiento:** `pruebas/plantillas/aislamiento-api.prueba.ts` se adapta, y `pruebas:base` levanta
    la API y fija `API_URL`.
- **Prueba primero:**
  - sin token, nada (falla cerrada, GEN-045);
  - con el token de A, un recurso de B responde 404 (GEN-004, GEN-104);
  - sin permiso responde 403;
  - el token no aparece en `pg_stat_activity` desde otra conexión, ni en el registro del servidor con todo encendido,
    **probado con `pg`**, el controlador real (C1, pendiente de ADR-0002);
  - una transacción larga se corta.
- **Archivos:** `apps/api/src/datos/`, `apps/api/src/sesion/`, `apps/api/src/permisos/`, la regla de lint y
  `pruebas/api/`.
- **Riesgo:** alto (conexión, aislamiento y permisos).

### P5 — Servicio de inicio de sesión
- **Qué**, en `apps/auth`, conectado solo como `labden_auth`, con el esquema de P2 y P3:
  - **Contraseñas:**
    - Argon2id (ADR-0005), con el hash envuelto de WL listo para la migración futura;
    - la regla de contraseña (GEN-034), y la revisión de contraseñas filtradas en el siguiente inicio de sesión si el
      servicio falló (ADR-0005).
  - **Freno de intentos** (GEN-033), por cuenta, por origen y por acción, sin revelar cuentas (GEN-032).
  - **Sesión:**
    - entrar, salir y salir de todos lados (GEN-041), con la cookie `__Host-`;
    - **elegir laboratorio** (GEN-006, GEN-102): tras entrar, la persona elige uno de los suyos y el servicio abre
      **una sesión nueva para ese laboratorio**; si tiene uno solo, se abre directo; nunca se cambia el laboratorio de
      una sesión;
    - **renovar el identificador** (ADR-0005), como sesión nueva, y retirar el anterior con su ventana de gracia;
    - la reutilización de un identificador retirado cierra todo (GEN-042).
  - **Recuperar la contraseña** (GEN-036, GEN-032 y GEN-033):
    - el enlace es de un solo uso y vence a los 15 minutos;
    - la respuesta es la misma exista o no la cuenta;
    - como máximo un enlace cada 5 minutos por cuenta;
    - al terminar, se cierran todas las sesiones.
  - **Cambiar la propia contraseña** (GEN-040): exige la actual y cierra las demás sesiones (GEN-014).
  - **Invitaciones:** aceptar una con `aceptar_invitacion` (GEN-031).
  - **Bitácora:** entradas, salidas y cambios de contraseña quedan registrados con la función de P3 (GEN-120).
  - **Envío de correos** (D7): un puerto con una implementación local falsa.
  - Solo regresa a direcciones de la propia aplicación (GEN-044).
- **Operaciones internas entre servicios** (lo pide ADR-0002 a este plan):
  - **Rutas internas aparte:** el servicio de inicio de sesión publica sus operaciones internas en un **puerto aparte
    que el reenvío nunca expone**. El navegador solo llega a las rutas públicas listadas en D4, y una prueba comprueba
    que una ruta interna pedida por el reenvío responde 404.
  - **La autorización sale de la base, no de la API.** Para una operación sobre otra persona, como cambiar su
    contraseña (GEN-040, con reconfirmación de P6), la API pide a la base, con la sesión de quien actúa, un
    **comprobante de un solo uso**. Lo crea una función de `labden_funciones` solo si esa persona tiene el permiso
    en su laboratorio y la otra pertenece a él. El servicio de inicio de sesión **exige ese comprobante**, lo
    consume en la base y solo entonces actúa. Así, quien tomara la API no podría pedirle al servicio una acción que
    la base no haya autorizado.
  - **Cerrar las sesiones de una baja** no pasa por el servicio: lo hace una función de la base, con la misma
    comprobación de permiso. Además, la base ya corta el acceso desde la baja.
  - **Identidad del que llama:** en local, una clave compartida por variable de entorno, solo de desarrollo; en
    producción, identidad de servicio de Cloud Run (lo detalla el plan de despliegue). Esta capa es una defensa
    adicional; la autorización es el comprobante.
- **Prueba primero:** las obligatorias de ADR-0003 y ADR-0005, más:
  - no revelar cuentas, ni en la forma de la respuesta ni en el tiempo;
  - el freno por cuenta y por origen, y que una cabecera falsificada no cambie el origen;
  - la misma respuesta al invitar, exista o no la cuenta;
  - el hash envuelto de WL;
  - la inactividad y el vencimiento absoluto;
  - la reutilización cierra todo, y el cambio y la recuperación de contraseña cierran todo;
  - **una sesión no cambia de laboratorio** y elegir otro abre una sesión nueva;
  - el servicio de la API **no tiene** la clave de `labden_auth` (prueba de configuración);
  - una operación interna **sin comprobante, con uno ajeno o con uno ya usado** se rechaza;
  - una cuenta de proceso automático no puede entrar (GEN-023);
  - la entrada y el cambio de contraseña quedan en la bitácora.
- **Dependencias** (D1): `better-auth` y la biblioteca de Argon2id, las dos con versión exacta.
- **Archivos:**
  - `apps/auth/` y `apps/web/next.config.*` (el reenvío);
  - `apps/api/src/modulos/acceso/comprobantes*` y `pruebas/auth/`;
  - la migración de las funciones de comprobante y de cierre por baja (número siguiente libre).
- **Riesgo:** alto (autenticación). Revisores: `revisor-spec` y `revisor-seguridad`, más la revisión de la
  configuración de Better Auth que pide ADR-0003.

### P6 — Segundo factor y reconfirmación
- **Qué:**
  - el segundo factor de ADR-0004, sin SMS, con códigos de respaldo de un solo uso;
  - quién está obligado a usarlo sale de GEN-038. `labden_auth` no ve los permisos, así que lo pregunta a una función
    de lista cerrada que solo responde si la persona está obligada (ADR-0002, ronda 3);
  - la **reconfirmación** (GEN-039): un sello en la base, de vida corta, que el middleware de la API exige en las
    rutas marcadas como críticas.
  - Va **antes** de LAB y ACC, para que sus acciones críticas nazcan con la reconfirmación puesta.
  - La regla de quién reinicia el segundo factor espera a la SPEC de ACC.
- **Prueba primero:** las obligatorias de ADR-0004:
  - no se usa un permiso que exige segundo factor sin tenerlo;
  - la reconfirmación se pide en cada acción;
  - los códigos de respaldo son de un solo uso.

  Además, una ruta marcada como crítica sin reconfirmación reciente responde que se debe confirmar la identidad.
- **Archivos:** `apps/auth/` (segundo factor), `apps/api/src/permisos/reconfirmacion*`, la migración de la función de
  obligación y del sello, y `pruebas/`.
- **Riesgo:** alto (autenticación).

### P7 — LAB (API)
- **Qué:** lo que diga la SPEC de LAB:
  - el alta de un laboratorio por el operador, con `crear_laboratorio` (GEN-008), y sus 7 roles de partida;
  - la invitación al dueño, que al aceptarla recibe el permiso protegido (GEN-020 a);
  - la configuración que usan los cimientos, como el límite de sesión más estricto (GEN-037).
  - Ningún estado del laboratorio mientras GEN-005 siga pendiente.
  - Las acciones críticas llevan la reconfirmación de P6.
- **Prueba primero:**
  - por cada ruta, 403 sin permiso, 404 desde otro laboratorio y entradas inválidas;
  - el dueño invitado recibe el permiso protegido;
  - el laboratorio nuevo trae sus 7 roles;
  - las pruebas de la SPEC de LAB.
- **Archivos:** `apps/api/src/modulos/laboratorio/`, `packages/contratos/laboratorio*`, la migración si hace falta y
  `pruebas/`.
- **Riesgo:** alto (permisos de operador).

### P8 — ACC: personal, invitaciones, roles y permisos
- **Qué:** lo que diga la SPEC de ACC:
  - roles editables (GEN-012, GEN-013) y el dinero como permiso aparte (GEN-017);
  - el permiso protegido (GEN-020, GEN-052) y «nadie otorga lo que no tiene» (GEN-018);
  - nadie cambia lo suyo (GEN-019);
  - invitar personal y clientes del portal (GEN-031, GEN-050);
  - suspender y dar de baja, con cierre de sesiones (GEN-014);
  - cambiar la contraseña de otra persona con comprobante y reconfirmación (GEN-040);
  - todo queda en la bitácora; si la bitácora falla, la acción crítica no se hace (GEN-120, GEN-122).
  - Se puede partir en dos PR: roles y permisos, y personal e invitaciones.
- **Prueba primero:**
  - por cada ruta, 403 sin permiso, 404 desde otro laboratorio y entradas inválidas;
  - GEN-018: nadie da un permiso que no tiene;
  - GEN-019: nadie cambia lo suyo;
  - GEN-020: nunca se queda el laboratorio sin titular y nadie se lo quita a sí mismo;
  - una baja corta el acceso al instante;
  - una bitácora que falla impide la acción crítica.
- **Archivos:** `apps/api/src/modulos/acceso/`, `packages/contratos/acceso*`, migraciones y `pruebas/`.
- **Riesgo:** alto (permisos).

### P9 — AUD: consulta de la bitácora
- **Qué:**
  - consultar la bitácora del propio laboratorio, con permiso. Lo exacto lo fija la SPEC de AUD;
  - la bitácora nunca se edita ni se borra desde la aplicación (GEN-121; la base ya lo impone desde P3).
- **Prueba primero:**
  - 403 sin permiso y 404 o vacío desde otro laboratorio;
  - ningún intento de editar o borrar prospera, ni por la API ni por la base;
  - no salen datos personales que la SPEC de AUD no permita.
- **Archivos:** `apps/api/src/modulos/auditoria/`, `packages/contratos/auditoria*` y `pruebas/`.
- **Riesgo:** alto.

### P10 — Pantallas de los cimientos
- **Qué:** entrar, elegir laboratorio, aceptar una invitación, recuperar y cambiar la contraseña, segundo factor,
  personal y roles, configuración del laboratorio y bitácora.
  - **Antes:** el prototipo de cada pantalla en Claude Design, aprobado por David.
  - **Después:** «primero en local» con David antes de cada PR.
  - La herramienta de pruebas de navegador (Playwright) entra aquí, con su OK de dependencia.
- **Aceptación:** la definición de terminado de `AGENTS.md` §6:
  - desde la pantalla y contra la base real, el dato persiste al recargar;
  - los roles sin permiso no ven la acción y el servidor la rechaza.
- **Archivos:** `apps/web/`, un PR por grupo de pantallas.
- **Riesgo:** alto en las de acceso; medio en las demás.

### P11 — Cierre de los cimientos
- **Qué:**
  - auditar lo construido contra las SPEC de LAB, ACC y AUD con `minero-spec` en modo auditoría (`AGENTS.md` §2.8);
  - poner al día `docs/tareas/CIMIENTOS-ACTIVA.md`;
  - correr el CI completo a mano.
  - Después viene el plan de ola con el paso de contratos y los carriles de NOT, ARC, CLI, CAT, ORD, MEN y POR.
- **Riesgo:** medio.

## 6. Paralelo
No hay trabajo en paralelo dentro de los cimientos (enjambre controlado). P0 es documentación, no comparte archivos con
P1 a P6 y no es un carril.

## 7. CI y `kit.config.json`

### 7.1 Comandos (se llenan en P1, según ADR-0001 §E)
| Llave | Comando | Qué corre | Desde |
|---|---|---|---|
| `lint` | `npm run lint` | `eslint .` y `prettier --check .` | P1 |
| `tipos` | `npm run tipos` | `tsc --noEmit` en cada aplicación y paquete | P1 |
| `build` | `npm run build` | compila `apps/api`, `apps/auth` y `apps/web` | P1 |
| `pruebas` | `npm run pruebas` | Vitest, proyecto `sin-base` | P1 |
| `verificar` | `npm run verificar` | los cuatro anteriores, en orden | P1 |
| `ciCompleto` | `npm run pruebas:base` | levanta PostgreSQL 18 desechable, prueba los dos caminos desde cero, levanta la API y el servicio de inicio de sesión y corre el proyecto `con-base`; **falla si alguna prueba se omite** | P1 (prueba trivial); completo desde P3 |
| `pruebasNavegador` | `npm run pruebas:navegador` | pruebas de navegador del módulo, en local (`verificador`) | P10 |
| `salud` | (vacío) | solo con clientes en producción | — |

Fuera de esa tabla, también se llenan en P1: `rutasDeCodigo` (con `db`), `suitesDelNucleo` (rutas reales) y
`arnesAislado` (una base desechable por suite).

Las pruebas con base **no** corren en cada PR (`AGENTS.md` §7: los minutos se pagan). Corren:
- en local, antes de cada PR que toque base, autenticación o API;
- en el CI completo, a mano, antes de pasar `dev` a `main`.

### 7.2 Node (decisión D5)
- **Una sola fuente:** `"node": "24"` en `kit.config.json`. Los dos jobs del CI ya leen esa llave; hoy dice 22, la
  del kit.
- **Además:**
  - `.nvmrc` con 24, para local;
  - `"engines": { "node": ">=24 <25" }` en `package.json`;
  - `engine-strict=true` en `.npmrc`, para que instalar con otra versión falle en vez de dar un verde engañoso.
- El gancho del kit, que hoy avisa «el proyecto pide Node 22», queda alineado.
- Pasar a Node 26 en 2027 es un PR propio, con el criterio de ADR-0001.

## 8. Dependencias que pide D1 (versiones exactas al instalar)
- **Aplicación:** `hono`, `@hono/node-server`, `next`, `react`, `react-dom`, `zod`, `@tanstack/react-query`,
  `tailwindcss` y `@tailwindcss/postcss`, `pg` (D3), y en P5 `better-auth` y la biblioteca de Argon2id que salga de P2.
- **Desarrollo:** `typescript`, `eslint`, `typescript-eslint`, `prettier`, `vitest`, `@types/node`, `@types/react`,
  `@types/react-dom` y `@types/pg`.
- **Más adelante, con su propio OK:** Playwright (P10), el proveedor de correo (D7) y lo que pida el despliegue.
- Si al instalar aparece otro paquete necesario (por ejemplo, el que integra Tailwind con Next.js), se detiene y se le
  pide el OK a David.

## 9. Resumen de contexto por paso (para una sesión nueva)
| Paso | Leer primero | Modelo |
|---|---|---|
| P0 | SPEC general, informes de `docs/specs/minado/`, ADR-0002 a ADR-0005, plantilla de SPEC de módulo | intermedio |
| P1 | ADR-0001 §E, ADR-0007, `docs/reglas/estilo.md`, `kit.config.json`, `.github/workflows/ci.yml` y este plan §7 y §8 | intermedio |
| P2 | ADR-0002, ADR-0003, ADR-0005, la documentación de la versión exacta de Better Auth y `pruebas/poc/adr-0002/` | fuerte |
| P3 | ADR-0002 completo, `pruebas/poc/adr-0002/`, la salida de P2, `AGENTS.md` §4, `docs/plantillas/EVIDENCIA-BD.sql` y la skill `migraciones-bd` | intermedio, con revisión fuerte |
| P4 | ADR-0002 (C1, C6), `pruebas/plantillas/` y `docs/reglas/estilo.md` | intermedio |
| P5 | ADR-0002 (sección «Decisión» y condición 2), ADR-0003, ADR-0005, la salida de P2 y la SPEC general §3.3 | intermedio, con revisión fuerte |
| P6 | ADR-0004, GEN-038, GEN-039 y la SPEC de ACC | intermedio |
| P7 a P9 | Su SPEC de módulo, este plan y `pruebas/plantillas/aislamiento-api.prueba.ts` | intermedio |
| P10 | Los prototipos aprobados, `docs/proceso-pantallas.md` y la skill `pruebas-navegador` | intermedio |

## 10. Riesgos y cómo se deshace
- **Better Auth no encaja (P2):** se detiene y se consulta a David antes de escribir ninguna migración.
- **Un paso deja la separación más débil que la prueba de concepto:** las 86 comprobaciones y la cobertura de RLS son
  la red. Ningún paso se fusiona si alguna falla.
- **Deshacer:** cada paso es un PR revertible. Las migraciones ya fusionadas no se editan, se corrigen con una nueva
  (`AGENTS.md` §4). Mientras no haya datos reales, recrear la base desde cero es aceptable.
- **Costo:** ningún servicio pagado en este plan. Todo es local, más una corrida a mano del CI completo.

## 11. Registro de cambios de este plan
- 2026-12-10: versión inicial.
- 2026-12-10: corregido tras `auditor-de-plan`, ronda 1 (RECHAZADO):
  - B1: la investigación de Better Auth pasa a un paso propio antes de la base;
  - B2: las pruebas de órdenes y pagos corren sobre tablas del arnés, más la cobertura de RLS;
  - B3: se definen las operaciones internas con comprobante de la base;
  - B4: se añaden elegir laboratorio, la renovación, la recuperación, el cambio de la propia contraseña y el puerto de
    correo;
  - B5: el job `completo` instala dependencias;
  - condiciones 1 a 11: permisos antes que operaciones, reconfirmación antes de LAB y ACC, instalación y primer
    operador, arranque de cuentas, bitácora de entradas, antifalsificación en P1, pruebas de P7 a P9, ajustes de
    `kit.config.json`, falso verde por omitidas, dependencias completas y evidencia de BD.
