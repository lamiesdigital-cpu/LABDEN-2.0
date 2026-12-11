# Plan: cimientos de la ola 1a

- **Estado:** propuesto, **espera la aprobación de David** antes de construir (`AGENTS.md` §2.1 y skill `orquestar`,
  puerta 1).
- **Fecha:** 2026-12-10. **Hecho con:** skill `plan-por-pasos`.
- **Base:** `origin/dev` en `d4cb0a2` (ADR-0001 a ADR-0007 aceptados).
- **Nivel de riesgo:** alto. Toca aislamiento entre laboratorios, autenticación, permisos, base de datos y
  dependencias. Por eso lleva `auditor-de-plan` y `auditor-fable` (`AGENTS.md` §2).

## 1. Objetivo
Dejar en `dev` la base sobre la que se construyen los demás módulos de la ola 1a (SPEC §5):
- el esqueleto del repositorio;
- la base PostgreSQL 18 con la separación entre laboratorios de ADR-0002;
- el servicio de inicio de sesión aparte (ADR-0002, condición 2; ADR-0003);
- los módulos LAB, ACC y AUD.

Todo se prueba **en local**, con una base desechable y sin datos reales. **Fuera de este plan:**
- crear recursos en Google Cloud o desplegar en staging: es un plan aparte, con el OK de David (`AGENTS.md` §7);
- los módulos NOT, ARC, CLI, CAT, ORD, MEN y POR: van por carriles paralelos después de los cimientos, con su propio
  plan de ola;
- el modo acompañamiento de punta a punta: la base ya lo impone (paso 2), y la pantalla y la entrada del operador
  van en ADM, en la ola 1b.

## 2. Reglas que gobiernan este plan
- **Enjambre controlado** (David, 2026-12-10; llega a `AGENTS.md` §1 en el PR `mantenimiento/enjambre-controlado`):
  los cimientos los construye **una sola sesión, en secuencia**. No hay carriles paralelos hasta que estén fusionados
  en `dev`.
- **Ausencia no es permiso** (`AGENTS.md` §3): **las SPEC de ACC, LAB y AUD no existen todavía** (SPEC §5, «por
  escribir»). Lo que dependa de ellas no se construye hasta que David las apruebe (paso 0).
  - GEN-005 (estados del laboratorio) sigue pendiente en la SPEC de LAB: no se construye ningún estado.
- **Dependencias nuevas:** cada una requiere el OK de David (`AGENTS.md` §2.3). La lista va en la decisión D1.
  Versiones fijas, sin rangos (condición del ADR-0003), leyendo su documentación (`AGENTS.md` §2.11).
- **Pantallas:** toda pantalla nueva pasa primero por el prototipo en Claude Design aprobado por David (`AGENTS.md`
  §2.12). Por eso los pasos de API y los de pantalla van separados.
- Cada paso es un PR a `dev` con squash, `myreview` y CI en verde leído. Los pasos de nivel alto llevan el OK de David
  por acción (`AGENTS.md` §1).

## 3. Decisiones que necesita David antes de construir
| # | Decisión | Opciones | Recomendación |
|---|---|---|---|
| D1 | **Dependencias del esqueleto** | Ver la lista del paso 1 | Aprobarla completa; cada versión exacta se fija al crear `package.json` y se anota en el PR |
| D2 | **Cómo se escriben las migraciones** | (1) SQL a mano, numerado, con un ejecutor propio de unas 100 líneas; (2) `node-pg-migrate`; (3) Drizzle Kit, como WL | **(1)**: las políticas, funciones y permisos de ADR-0002 son SQL a mano en cualquier caso; la prueba de concepto ya está en SQL; y no suma dependencias |
| D3 | **Cómo consulta la API la base** | (1) `pg` con SQL escrito y tipos a mano; (2) Drizzle ORM para las consultas (WL); (3) Kysely | **(1)**, con un solo envoltorio de transacción que fija el token (C1). Es la opción con menos piezas entre la consulta y las políticas de la base. Riesgo: más código repetido en los repositorios |
| D4 | **Un solo origen en local** (ADR-0007) | (1) Next.js reenvía `/api/auth/*` al servicio de inicio de sesión y `/api/*` a la API; (2) un intermediario aparte (Caddy) | **(1)** en local. Producción se decide en el plan de despliegue: un balanceador con rutas por camino cuesta del orden de 20 USD al mes, por confirmar |
| D5 | **Node en el CI y en local** | (1) Node 24 en todas partes; (2) dejar el 22 que trae el kit | **(1)**: ADR-0001 eligió 24 (Hono 5 pide ≥ 22.12). Ver 7.2 |
| D6 | **SPEC de ACC, LAB y AUD** | Las escribe esta sesión (con `minero-spec` sobre los informes de minado) y las aprueba David, una por PR | Sí. Sin ellas los pasos 5 a 9 no arrancan |

## 4. Diagrama de dependencias
```
P0 SPEC de LAB, ACC y AUD (documentos; David aprueba cada una)
P1 Esqueleto ──► P2 Base y separación ──► P3 Capa de datos de la API ──► P4 Servicio de inicio de sesión
                                                                              │
             P0 (LAB) ───────────────────────────────────────────────────► P5 LAB (API)
             P0 (ACC) ─────────────────────────────────────── P5 ─────► P6 ACC: personal, invitaciones, roles y permisos
                                                                         P6 ─► P7 ACC: segundo factor y reconfirmación
             P0 (AUD) ─────────────────────────────────────── P6 ─────► P8 AUD (consulta de la bitácora)
                                          prototipos aprobados + P5..P8 ─► P9 Pantallas de los cimientos
                                                                             P9 ─► P10 Cierre de los cimientos
```
P0 es solo documentación y puede escribirse mientras corren P1 a P4: no comparte archivos con ellos.

## 5. Pasos
Columnas comunes: cada paso es una rama `<tipo>/<tema>` desde `origin/dev` y un PR. Modelo sugerido (`AGENTS.md`
§2.10): intermedio para implementar; el fuerte solo para revisar planes y la seguridad del paso 2 y del paso 4.

### P0 — SPEC de LAB, ACC y AUD
- **Qué:** `docs/specs/SPEC-LABORATORIO.md`, `SPEC-ACCESO.md` y `SPEC-AUDITORIA.md` desde la plantilla, con IDs
  `LAB-`, `ACC-` y `AUD-`. Salen de la SPEC general (GEN-005 a GEN-052, GEN-110, GEN-111, GEN-120 a GEN-122 y
  GEN-160) y de los informes de minado. Incluye la regla de quién reinicia el segundo factor, que ADR-0004 manda
  llevar a la SPEC.
- **Depende de:** nada. **Archivos:** esos tres documentos, la tabla de la SPEC general §5 (cambia «por escribir»)
  y `docs/LISTA-ARRANQUE.md` si aparece configuración sin valor de fábrica.
- **Aceptación:** David aprueba cada SPEC. Lo que falte queda «pendiente», sin regla inventada.
- **Riesgo:** medio (SPEC). Un PR por SPEC.
- **Contexto para una sesión nueva:** leer la SPEC general, los cuatro informes de `docs/specs/minado/` y ADR-0002 a
  ADR-0005. Escribir solo lo que dicen las fuentes; cada requisito cita su fuente; lo que no está queda pendiente y se
  le pregunta a David (no a `PREGUNTAS-CLIENTE.md`, salvo que él lo diga).

### P1 — Esqueleto del repositorio
- **Qué:** monorepo npm con espacios de trabajo:
  - `apps/api`: Hono, la API de la aplicación;
  - `apps/auth`: Hono con Better Auth, el servicio de inicio de sesión;
  - `apps/web`: Next.js, las pantallas;
  - `packages/contratos`: esquemas Zod compartidos;
  - `packages/config`: lectura y validación de variables de entorno, que **no arranca** si falta un secreto
    (GEN-150).

  Además:
  - TypeScript estricto, ESLint (`typescript-eslint`), Prettier y Vitest;
  - `package.json` y `package-lock.json`, `.nvmrc` y `engines`;
  - `kit.config.json` lleno (7.1);
  - un registro (logger) con etiqueta de módulo y borrado de datos personales (GEN-130, estilo regla 9);
  - un manejador central de errores con la forma `{ error: { codigo, mensaje } }` y sus pruebas (estilo reglas 10 a
    13);
  - las cabeceras de ADR-0007 en las tres aplicaciones, con su prueba automática (GEN-133).
- **Dependencias (D1):**
  - aplicación: `hono`, `@hono/node-server`, `next`, `react`, `react-dom`, `zod`, `@tanstack/react-query`,
    `tailwindcss`;
  - desarrollo: `typescript`, `eslint`, `typescript-eslint`, `prettier`, `vitest`, `@types/node`.
  - Las de base y de inicio de sesión entran en P2 y P4.
- **Depende de:** D1, D5. **Archivos:**
  - raíz: `package.json`, `package-lock.json`, `tsconfig*.json`, `eslint.config.*`, `.prettierrc*`,
    `vitest.config.*`, `.nvmrc`, `.gitignore`, `kit.config.json`;
  - `apps/*` y `packages/*`;
  - `AGENTS.md` §0 (stack decidido).
- **Prueba primero:**
  - una ruta de salud de la API que responde por el manejador central;
  - un error desconocido responde 500 sin detalles;
  - un error de cliente conserva su status;
  - el registro no deja pasar un correo;
  - la aplicación no arranca sin un secreto.
- **Aceptación:**
  - `npm run verificar` en verde en local y en el CI;
  - el gancho del kit deja de avisar «no configurado».
- **Riesgo:** alto (`package.json`, `kit.config.json`, configuración de lint). Plan auditado: este.

### P2 — Base y separación entre laboratorios
- **Qué:** se pasa la prueba de concepto de `pruebas/poc/adr-0002/` a migraciones numeradas (D2):
  - las cuentas de base `labden_dueno`, `labden_funciones`, `labden_app`, `labden_auth` y `labden_respaldo`
    (`labden_plataforma` llega con ADM);
  - las tablas globales y las de laboratorio que necesitan los cimientos: laboratorios, cuentas, sesiones, registro
    de sesiones, operadores, pertenencias, invitaciones y bitácora;
  - las funciones `SECURITY DEFINER` con su `search_path` fijo, los disparadores de `sesiones` y las políticas con
    `ENABLE` y `FORCE`;
  - los permisos mínimos y `ALTER DEFAULT PRIVILEGES`.

  También:
  - el ejecutor de migraciones;
  - las semillas de desarrollo (dos laboratorios de prueba, sin datos reales);
  - un `docker compose` solo para local, con PostgreSQL 18.

  Las tablas de Better Auth se crean aquí, con los permisos solo para `labden_auth`, **después** de confirmar en P4a
  su esquema y que guarda solo el hash.
- **Depende de:** P1, D2. **Archivos:** `db/migraciones/`, `db/semillas/`, `db/ejecutor.ts`, `pruebas/base/`,
  `docker-compose.yml`.
- **Prueba primero:** las 86 comprobaciones de la prueba de concepto pasan a pruebas de Vitest contra la base real
  desechable, cada una con el ID que cubre (GEN-100 a GEN-104, GEN-006, GEN-110 y GEN-037 en la parte de base). Se
  conservan los dos controles del diseño ingenuo.
- **Aceptación:**
  - **los dos caminos desde cero** (`AGENTS.md` §4): base nueva → migraciones → semillas, y base nueva →
    migraciones sin ejemplos;
  - evidencia de `docs/plantillas/EVIDENCIA-BD.sql` pegada en el PR;
  - la prueba de C1 con el controlador real (`pg`), no solo con `psql` (pendiente que dejó ADR-0002).
- **Riesgo:** alto (migraciones, RLS, roles). Revisores: `revisor-spec` y `revisor-seguridad`.

### P3 — Capa de datos de la API
- **Qué:**
  - el envoltorio único de transacción: toma el token de la cookie, ejecuta `set_config('app.sesion', $1, true)`
    como parámetro enlazado y llama a `tocar_sesion`;
  - la conexión de `labden_app` con TLS verificado fuera de local (GEN-132), con `transaction_timeout` e
    `idle_in_transaction_session_timeout`;
  - la regla de lint que prohíbe consultar la base fuera de los repositorios (estilo regla 3);
  - la plantilla `pruebas/plantillas/aislamiento-api.prueba.ts` adaptada al proyecto.
- **Depende de:** P2, D3. **Archivos:** `apps/api/src/datos/`, `apps/api/src/sesion/`, la regla de lint y
  `pruebas/api/`.
- **Prueba primero:**
  - sin token, nada (falla cerrada, GEN-045);
  - con el token de A, un recurso de B responde 404 (GEN-004, GEN-104);
  - el token no aparece en `pg_stat_activity` desde otra conexión (C1);
  - una transacción larga se corta.
- **Riesgo:** alto (conexión a la base, aislamiento).

### P4 — Servicio de inicio de sesión
- **P4a (investigación, sin código de producción):**
  - leer la documentación de la versión exacta de Better Auth;
  - confirmar que admite conexión propia y que **guarda solo el hash del token**, con al menos 128 bits;
  - confirmar que funciona sin el complemento de organizaciones.
  - **Si no puede guardar solo el hash, se detiene y se consulta a David** (ADR-0002 y ADR-0003). Se anota en el PR.
- **P4b:**
  - `apps/auth` con Better Auth conectado solo como `labden_auth`;
  - Argon2id (ADR-0005), incluido el hash envuelto de WL para la migración futura;
  - la regla de contraseña de GEN-034 y el freno de GEN-033 (por cuenta, por origen y por acción, sin revelar
    cuentas);
  - la cookie `__Host-` (ADR-0005);
  - entrar, salir y salir de todos lados (GEN-041);
  - aceptar una invitación por `aceptar_invitacion` (GEN-031);
  - la detección de reutilización (GEN-042) y el cierre de sesiones al cambiar la contraseña (GEN-014);
  - la comprobación de origen (GEN-043) y el regreso solo a direcciones propias (GEN-044).

  La API habla con este servicio solo para crear, renovar o cerrar sesiones. En local va por el reenvío de D4. En
  producción, por llamadas autenticadas entre servicios; el detalle va en el plan de despliegue.
- **Dependencias (D1):** `better-auth` y la biblioteca de Argon2id que recomiende su documentación, en versión exacta.
- **Depende de:** P3. **Archivos:** `apps/auth/`, la migración de las tablas de Better Auth (número siguiente libre),
  `pruebas/auth/` y `apps/web/next.config.*` (el reenvío).
- **Prueba primero:** las pruebas obligatorias de ADR-0003 y ADR-0005:
  - no revelar cuentas, ni en la forma de la respuesta ni en el tiempo;
  - el freno por cuenta y por origen, y que una cabecera falsificada no cambie el origen;
  - la misma respuesta al invitar, exista o no la cuenta;
  - el hash envuelto de WL;
  - la inactividad y el vencimiento absoluto;
  - la reutilización de un identificador cierra todo;
  - el cambio de contraseña cierra todo;
  - **el servicio de la API no tiene la clave de `labden_auth`**: una prueba de configuración lo comprueba.
- **Riesgo:** alto (autenticación). Revisores: `revisor-spec` y `revisor-seguridad`, más la revisión de la
  configuración de Better Auth que pide ADR-0003.

### P5 — LAB (API)
- **Qué:** lo que diga la SPEC de LAB:
  - al menos el alta de un laboratorio por el operador con `crear_laboratorio` (GEN-008);
  - la configuración que usan los cimientos, como el límite de sesión más estricto (GEN-037);
  - la invitación al dueño (GEN-031).
  - Sin estados del laboratorio mientras GEN-005 siga pendiente.
- **Depende de:** P0 (LAB) y P4. **Archivos:** `apps/api/src/modulos/laboratorio/`, `packages/contratos/laboratorio*`,
  migración si hace falta y `pruebas/`.
- **Prueba primero:** las que pida la SPEC de LAB, más el 404 entre laboratorios por cada ruta y el rechazo sin
  permiso.
- **Riesgo:** alto (permisos de operador).

### P6 — ACC: personal, invitaciones, roles y permisos
- **Qué:**
  - permisos finos con «prohibido por omisión» (GEN-012, GEN-015 y GEN-016);
  - los 7 roles de partida editables (GEN-013);
  - el permiso protegido (GEN-020 y GEN-052) y «nadie otorga lo que no tiene» (GEN-018);
  - nadie cambia sus propios permisos (GEN-019);
  - el dinero como permiso aparte (GEN-017);
  - invitar personal (GEN-031, GEN-050) y la baja con cierre de sesiones (GEN-014);
  - cambiar la contraseña de otra persona (GEN-040);
  - todo lo anterior queda en la bitácora (GEN-120 y GEN-122).
  - Lo exacto lo fija la SPEC de ACC. El rescate de GEN-051 entra solo si esa SPEC lo pone en la ola 1a.
- **Depende de:** P0 (ACC) y P5. **Archivos:** `apps/api/src/modulos/acceso/`, `packages/contratos/acceso*`,
  migraciones de roles y permisos, y `pruebas/`.
- **Riesgo:** alto (permisos). Se puede partir en dos PR: permisos y roles, y personal e invitaciones.

### P7 — ACC: segundo factor y reconfirmación
- **Qué:**
  - el segundo factor de ADR-0004, obligatorio para quien GEN-038 dice y nunca por SMS;
  - la reconfirmación de las acciones críticas (GEN-039);
  - los códigos de respaldo de un solo uso;
  - la regla de quién reinicia el segundo factor (desde P0).
  - `labden_auth` no ve los permisos: lo que necesite de ellos (si una persona está obligada al segundo factor) se
    lo da una función de lista cerrada (ADR-0002, ronda 3).
- **Depende de:** P6. **Archivos:** `apps/auth/` (segundo factor), `apps/api/src/modulos/acceso/reconfirmacion*`,
  la migración de esa función y `pruebas/`.
- **Prueba primero:** las obligatorias de ADR-0004.
- **Riesgo:** alto (autenticación).

### P8 — AUD: consulta de la bitácora
- **Qué:** consultar la bitácora del propio laboratorio con permiso. La bitácora nunca se edita ni se borra desde la
  aplicación (GEN-121; la base ya lo impone desde P2). Lo exacto lo fija la SPEC de AUD.
- **Depende de:** P0 (AUD) y P6. **Archivos:** `apps/api/src/modulos/auditoria/`, `packages/contratos/auditoria*` y
  `pruebas/`.
- **Riesgo:** alto (datos de varios usuarios, permisos).

### P9 — Pantallas de los cimientos
- **Qué:** entrar, aceptar una invitación, recuperar la contraseña (GEN-036), segundo factor, personal y roles,
  configuración del laboratorio y bitácora.
  - **Antes:** el prototipo de cada pantalla en Claude Design, aprobado por David (`AGENTS.md` §2.12).
  - **Después:** «primero en local» con David antes de cada PR.
- **Depende de:** P5 a P8 y los prototipos aprobados. **Archivos:** `apps/web/` (un PR por grupo de pantallas).
- **Aceptación:** la definición de terminado de `AGENTS.md` §6: desde la pantalla, contra la base real, el dato
  persiste al recargar, y los roles sin permiso no ven la acción.
- **Riesgo:** alto en las pantallas de acceso; medio en las demás.

### P10 — Cierre de los cimientos
- **Qué:**
  - la auditoría de lo construido contra las SPEC de LAB, ACC y AUD con `minero-spec` en modo auditoría (`AGENTS.md`
    §2.8);
  - el registro `docs/tareas/CIMIENTOS-ACTIVA.md` al día;
  - la corrida a mano del CI completo con la base.
  - Después: el plan de ola con el paso de contratos y los carriles paralelos de NOT, ARC, CLI, CAT, ORD, MEN y POR.
- **Riesgo:** medio.

## 6. Paralelo
Ninguno dentro de los cimientos (regla del enjambre controlado). La única excepción es P0, que es documentación y no
comparte archivos con P1 a P4. La misma sesión principal lo puede escribir entre pasos; no es un carril.

## 7. CI y `kit.config.json`

### 7.1 Comandos (se llenan en P1, según ADR-0001 §E)
| Llave | Comando | Qué corre | Desde |
|---|---|---|---|
| `lint` | `npm run lint` | `eslint .` y `prettier --check .` | P1 |
| `tipos` | `npm run tipos` | `tsc --noEmit` en cada aplicación y paquete | P1 |
| `build` | `npm run build` | compila `apps/api`, `apps/auth` y `apps/web` | P1 |
| `pruebas` | `npm run pruebas` | `vitest run` de las pruebas **sin base** | P1 |
| `verificar` | `npm run verificar` | los cuatro anteriores, en orden | P1 |
| `ciCompleto` | `npm run pruebas:base` | levanta PostgreSQL 18 desechable, aplica los dos caminos desde cero y corre las pruebas con base (aislamiento, inicio de sesión y API) | P2 |
| `pruebasNavegador` | `npm run pruebas:navegador` | pruebas de navegador del módulo, en local (`verificador`) | P9; la herramienta (Playwright) entra con su propio OK de dependencia |
| `salud` | (vacío) | solo con clientes en producción | — |

Las pruebas con base **no** corren en cada PR (`AGENTS.md` §7: los minutos se pagan). Corren en local antes de cada PR
que toque base, autenticación o API, y en el CI completo a mano antes de pasar `dev` a `main`.

### 7.2 Node (decisión D5)
- **Una sola fuente:** `kit.config.json` → `"node": "24"`. El CI ya lee esa llave (`actions/setup-node`); hoy dice
  22, la del kit.
- Además: `.nvmrc` con `24` para local, `"engines": { "node": ">=24 <25" }` en `package.json` y
  `engine-strict=true` en `.npmrc`, para que instalar con otra versión falle en vez de dar un verde engañoso. El gancho
  del kit, que hoy avisa «el proyecto pide Node 22», queda alineado.
- Pasar a Node 26 en 2027 es un PR propio, con el criterio de ADR-0001.

## 8. Riesgos y cómo se deshace
- **Better Auth no puede guardar solo el hash:** se detiene P4 y se consulta a David. P1 a P3 siguen valiendo.
- **Un paso deja la separación más débil que la prueba de concepto:** las 86 comprobaciones son la red de seguridad.
  Ningún paso se fusiona si alguna falla.
- **Deshacer:** cada paso es un PR revertible. Las migraciones ya fusionadas no se editan: se corrigen con una nueva
  (`AGENTS.md` §4). Mientras no haya datos reales, recrear la base desde cero es aceptable.
- **Costo:** ningún servicio pagado en este plan. Todo es local.

## 9. Registro de cambios de este plan
- 2026-12-10: versión inicial.
