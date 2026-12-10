# Minado transversal de Web-LABDEN (sobre origin/main): separación de clientes, roles y permisos, inicio de sesión

Todo lo de este informe es **evidencia para que David decida**. Nada aquí es SPEC aprobada, y todo requisito minado queda
**«por validar»**. Lo que el código hace no es lo que debe hacer. Este informe **sustituye** al anterior (hecho sobre la `main`
local atrasada `f2caecb`).

## 1. Encabezado

| Dato | Valor |
|---|---|
| Repo leído | Web-LABDEN, solo lectura, referencia local `origin/main`. No se cambió la rama de la carpeta, ni `checkout`, `fetch`, `pull`, `stash` ni `reset`. |
| Commit leído | **`origin/main` = `b55dc6e`** (confirmado con `git rev-parse --short origin/main`). La `main` local sigue en `f2caecb`. |
| Repo de destino | LABDEN 2.0 (rorqual), rama `documenta/spec-general`, `HEAD` `aebb670` |
| SPEC contrastada | `docs/specs/SPEC-GENERAL.md` (40 líneas, plantilla vacía: solo filas `GEN-001` y `GEN-010` sin texto). `docs/decisiones/` solo trae la plantilla; `DECISIONES-DISCREPANCIAS-SPEC.md` no trae decisiones aplicables. |
| Fecha | 2026-12-10 |
| Comandos usados | `git rev-parse`, `ls-tree`, `show`, `grep`, `log`, `diff --stat`, `branch --contains`, `merge-base --is-ancestor`, todos de lectura. No se abrió `.env`, credenciales, respaldos, volcados ni `ops/incidents` (solo se listaron nombres de archivos borrados). |

### Archivos leídos (en `origin/main`, ruta relativa a la raíz de Web-LABDEN)

Verificación de los requisitos anteriores. Los archivos de auth, middleware, users, admin, capabilities, rateLimit, audit y
las migraciones **no cambiaron** entre `main` y `origin/main` (`git diff --stat main origin/main` sobre esas rutas no lista
ninguno), así que lo leído en el informe anterior sigue siendo lo que hay. Se volvieron a leer (por `grep` con número de
línea) los puntos de anclaje de cada riesgo: `apps/api/src/lib/auth.ts`, `apps/api/src/lib/audit.ts`,
`apps/api/src/lib/middleware.ts`, `apps/api/src/modules/auth/routes.ts`, `apps/api/src/modules/auth/auth.schemas.ts`,
`apps/api/src/modules/users/users.schemas.ts`, `apps/api/src/modules/users/users.logic.ts`,
`apps/api/src/modules/admin/routes.ts`, `packages/shared/drizzle/0042_public_schema_rls_hardening.sql` (y `grep` de RLS en
toda la carpeta de migraciones).

Lo que sí cambió y se leyó completo (diff): `apps/api/src/modules/labs/routes.ts`, `apps/api/src/modules/orders/routes.ts`,
`apps/api/src/modules/orders/repository.ts`, `apps/api/src/modules/orders/service.ts` (solo diff),
`apps/api/src/modules/catalog/routes.ts` (solo diff), `packages/shared/src/schema.ts` (solo diff),
`apps/api/tests-db/roles/role-matrix.spec.ts` (solo diff).

Nuevos para este encargo: `apps/api/src/services/lab-export-token.ts`, `apps/api/src/index.ts` (líneas 118 a 148),
`.github/workflows/security-tests.yml` (por `grep`), `package.json` raíz (líneas 10 a 25).

D1 (ver sección 6 y 7), leídos con `git show 4d46a63^:<ruta>`: `ops/security/CONSTITUTIONAL_INVARIANTS.spec.ts`,
`ops/agents/constitution-tests/constitution.spec.ts`, `ops/security/AUTH_THREAT_MODEL.md`,
`ops/security/SECRETS_POLICY.md`, `ops/debt/WS-DENTIST-MULTI-LAB.md`, `ops/debt/SECURITY-DEBT.md`.

Las pruebas **no se leyeron por dentro** (salvo el diff de `role-matrix.spec.ts`): donde se cita una prueba es por su nombre.

### Pendiente de minar (no leído o leído a medias)

- `orders/service.ts` y `orders/repository.ts` completos: filtro por laboratorio en cada consulta de órdenes, mensajes,
  archivos, pruebas y estaciones.
- `catalog/`, `stations/`, `reports/`, `notifications/`, `push/`, `support-bot/`: filtro por laboratorio de cada ruta.
- `admin/revenue.ts`, `admin/order-correction.ts`, `admin/audit.ts`: lo que ve y corrige el superadmin.
- `services/purge.ts`, `lab-deletion.ts`, `lab-export*.ts`: ciclo de vida y exportación (solo se leyó el token y la ruta).
- `lib/tokenStore.ts` y `lib/rateLimit.ts` por dentro; `lib/env.ts`; `emailService.ts`; `sentry.ts`.
- Frontend de sesión: `AuthProvider`, `authBootstrap`, `authChannel`, `SessionMonitor`, `useRoleGuard`, `useMyLabPermissions`.
- Contenido de todas las pruebas, incluida la tabla `ESPERADO` de `role-matrix.spec.ts` (la matriz completa de qué rol
  puede qué).
- Migraciones `0001` a `0041` y `0043` a `0047` (el `grep` de RLS en toda la carpeta solo encontró `0042`).
- `.claude/settings.json` de Web-LABDEN en `origin/main` (la prueba borrada lo exigía; no se verificó si existe).
- Archivos borrados en el mismo commit que los de D1 y no leídos: `ops/constitution/*` (3), `ops/rfcs/*` (40),
  `ops/migration-runner/*` (7), y el resto de `ops/debt/*` (34), todos recuperables con `git show 4d46a63^:<ruta>`.

## 2. Cambios respecto a la main local f2caecb

- `origin/main` tiene 94 archivos distintos (+3816 / -311 líneas). Casi todo es calendario de capacidad, guías de color
  (`shade`) y planes; **ninguno** toca auth, middleware, users, admin, capabilities, rateLimit, audit ni migraciones.
- Rutas con cambio relevante para las tres capacidades:
  - `labs/routes.ts` (+136): tres rutas nuevas del propio laboratorio (`GET /labs/me/capacity`, `PUT /labs/me/capacity`,
    `PUT /labs/me/no-shade`), todas con `requirePermission('lab.configure')`. Ver MIN-TEN-018 y MIN-ROL-019/020. Las líneas
    citadas antes para `labs/routes.ts` se movieron (ahora: `PUT /labs/me` en 221; `superadminOnly` en 339).
  - `orders/routes.ts` (+96): `GET /orders/capacity/availability` (dentista) y `GET /orders/capacity` (laboratorio, exige
    `orders.view_all`). Ver MIN-TEN-019 y MIN-ROL-019.
  - `orders/repository.ts` (+13): `getShadeClasses(laboratoryId)`. Desplazó **+11 líneas** todo lo que citaba el informe
    anterior en ese archivo.
  - `packages/shared/src/schema.ts` (+11): solo amplía el tipo JSON de `laboratories.settings` (`capacityPlanning`,
    `noShadeCodes`, `shadeRequiredCodes`). **No hay tablas ni columnas nuevas ni migración nueva** (0042 sigue siendo la única
    con RLS; 0043 a 0047 no cambiaron).
  - `role-matrix.spec.ts`: solo añade `substrateColor`/`workColor` a las altas de orden (no cambia la matriz de permisos).
- La `main` local estaba 63 commits atrás; `origin/main` es el estado a minar. La duda D2 del informe anterior queda resuelta
  en ese sentido (ya se minó `origin/main`); si `origin/main` es lo que corre en producción lo confirma David.
- **Los invariantes constitucionales no están en `origin/main`** (ver D1 y la sección 7).

### Estado de cada requisito y riesgo del informe anterior

| Elemento | Estado en origin/main |
|---|---|
| MIN-TEN-001, 002, 004 a 006, 008 a 017 | Sin cambio (archivos idénticos). Citas de línea sin cambio salvo las de `orders/` y `labs/`. |
| MIN-TEN-003 | Sin cambio de regla. La rama del superadmin en `findByRole` sigue sin filtro de laboratorio. Línea nueva: `orders/repository.ts:315-351` (antes 304-340). |
| MIN-TEN-007 | Sin cambio de regla. Líneas nuevas: `orders/repository.ts:335-350, 435-447` (antes 324-339, 424-436). Además la ruta nueva de disponibilidad del dentista repite la comprobación (MIN-TEN-019). |
| MIN-TEN-010 | Sin cambio de tablas; solo crece el JSON `laboratories.settings` (`schema.ts:122-140`). |
| MIN-ROL-001 a 016, 018 | Sin cambio. |
| MIN-ROL-017 | Sin cambio de regla. Líneas nuevas: `labs/routes.ts:221` (`PUT /labs/me`) y `:339` (`superadminOnly`). |
| MIN-AUT-001 a 021 | Sin cambio (archivos idénticos). |
| R1 a R12 | Todos siguen igual. Re-verificados con `grep` (anclas con número de línea abajo). Ninguno desapareció ni cambió. |
| D2 | Resuelta (se minó `origin/main`). |
| D1 | **Resuelta** (sección 6). |
| D7 | Líneas nuevas: `orders/service.ts:482-490`, `orders/repository.ts:458-462`. Misma observación. |

## 3. Resumen de auditoría

La SPEC está vacía, así que no puede haber «Coincide», «Difiere» ni «Solo en la SPEC».

| Resultado | Cantidad |
|---|---|
| Coincide | 0 |
| Difiere | 0 |
| Solo en la SPEC | 0 |
| Solo en el código (requisitos e invariantes minados, todos «por validar») | **61** (TEN 20, ROL 20, AUT 21). 56 mantenidos del informe anterior + 5 nuevos |
| Intenciones documentadas en archivos hoy borrados (D1), no verificadas contra el código | 9 (MIN-SEG-001 a 009) |
| Riesgos | **14** (3 altos, 8 medios, 3 bajos). 12 heredados sin cambio + 2 nuevos (R13, R14) |
| Dudas | 20 (14 anteriores, 2 de ellas resueltas, 6 nuevas) |

Candidatos a «comportamiento que no debe pasar» o que David debe decidir antes de heredar: los 15 marcados `(!)` del informe
anterior (siguen todos) más MIN-TEN-020 y MIN-SEG-007.

## 4. Riesgos (van aparte y arriba)

Gravedad = la mía, a juicio; David la ajusta. R1 a R12 conservan numeración y contenido; se anota la verificación en
`origin/main`. Rutas relativas a la raíz de Web-LABDEN.

### R1 (alto) Las políticas RLS no separan clientes: son «todo permitido» — SIGUE IGUAL

- **Dónde:** `packages/shared/drizzle/0042_public_schema_rls_hardening.sql:24` (`ENABLE ROW LEVEL SECURITY` en un bucle) y
  `:57` (`CREATE POLICY app_user_backend_access ... FOR ALL`, `USING (true) WITH CHECK (true)` para el rol `app_user`). Sin
  `FORCE`. Re-verificado: `grep` de `ROW LEVEL`, `CREATE POLICY`, `FORCE ROW`, `BYPASSRLS` en toda la carpeta de migraciones
  de `origin/main` solo encuentra `0042`. Ninguna política mira `laboratory_id`.
- **Caso:** una consulta que olvide `WHERE laboratory_id = ...` devuelve filas de todos los laboratorios y la base no lo
  impide. La única barrera es la aplicación.
- **Qué sí logra:** quitar permisos a `anon`, `authenticated` y `PUBLIC`: cierra el acceso directo, no separa clientes. El
  CI (`.github/workflows/security-tests.yml:130-158`) comprueba que toda tabla de `public` tenga RLS y que `anon` y
  `authenticated` no tengan permisos; **no comprueba que exista una política por laboratorio**.

### R2 (alto) Sesión de superadmin sin segundo factor: suplantar laboratorios y cambiar contraseñas ajenas — SIGUE IGUAL

- **Dónde:** `admin/routes.ts:33-130` (impersonar), `users/routes.ts:880-891, 916-954` (cambiar contraseña de otro).
  `requireStepUp` está definido en `lib/middleware.ts:299`, pero `git grep requireStepUp origin/main -- apps/api/src` **no
  devuelve ningún uso** fuera de su definición; los comentarios dicen que se retiró «el 2026-10-07 por decisión de producto»
  (`labs/routes.ts:653, 724`, `admin/routes.ts:36-38`). No hay 2FA (el modelo de amenazas de D1 lo acepta como riesgo
  residual, `AUTH_THREAT_MODEL.md` §3).
- **Caso:** robo del token de acceso o de la contraseña de un superadmin → `POST /api/admin/impersonate` con cualquier
  `laboratoryId` válido → token con rol `laboratorio` de ese laboratorio 15 min, lee órdenes, pacientes y finanzas. O
  `PATCH /api/users/:id/password` con `{newPassword}` → cambia la contraseña de cualquier usuario, incluido otro
  superadmin, sin pedir la contraseña del actor (tope: 20 cambios por actor cada 15 min).
- **Matiz:** el modo fantasma bloquea escrituras, pero el riesgo está en la lectura.

### R3 (alto) Hash de contraseña antiguo (SHA-256 sin sal) todavía válido — SIGUE IGUAL

- **Dónde:** `lib/auth.ts:38-39` (`isHex64`), `:503-516` (compara `SHA-256(contraseña)` por igualdad simple) y
  `auth/routes.ts:172-182` (lo migra a bcrypt solo si el usuario inicia sesión con éxito).
- **Caso:** se filtra la tabla `users` → los usuarios que no han iniciado sesión desde la migración conservan un SHA-256
  reversible por diccionario en segundos. No sé cuántos quedan (no se leyeron datos).

### R4 (medio) Sin bloqueo de cuenta; el límite por correo permite dejar fuera al dueño — SIGUE IGUAL

- **Dónde:** `auth/routes.ts:55-58, 85-94`. 60 por IP y 10 por correo cada 15 min; el contador del correo cuenta aciertos y
  fallos. Sin bloqueo progresivo.
- **Caso 1:** un tercero envía 10 intentos con el correo de un usuario → durante 15 min el dueño recibe 429 con su
  contraseña correcta. **Caso 2:** 10 intentos por correo por cada IP; con muchas IP no hay freno por cuenta y la contraseña
  mínima es de 6 caracteres (R5).

### R5 (medio) Contraseña mínima de 6 caracteres y reglas inconsistentes — SIGUE IGUAL

- **Dónde:** `auth.schemas.ts:5, 10` (6), `users.schemas.ts:10` y siguientes (6), `auth.schemas.ts:36` (restablecer: 8).
- **Caso:** un usuario crea la cuenta con `123456`; no podría restablecerla con ese valor. El administrador del laboratorio
  puede fijar contraseñas de 6 caracteres a su equipo y a dentistas.

### R6 (medio) Reutilización de refresh token detectada pero sin cortar la cadena — SIGUE IGUAL

- **Dónde:** `auth/routes.ts:618-630` (el `token_reused` está en `:625`; antes solo `console.warn` en `:620`). No revoca la
  familia ni sube `session_version`.
- **Caso:** un atacante roba el refresh y lo usa primero → su cadena sigue viva hasta 7 días; la víctima recibe
  `token_reused` y vuelve a iniciar sesión sin cerrar la sesión del atacante. El modelo de amenazas (T2) dice que ante
  reutilización «se recomienda cierre de sesión por sospecha de robo»: el código solo rechaza.

### R7 (medio) Modo fantasma: auditoría que puede no existir y que no cubre lecturas — SIGUE IGUAL

- **Dónde:** `admin/routes.ts:71` (`impersonate_start`) y `:147` (`impersonate_stop`); `lib/audit.ts:62` (el `catch` traga
  cualquier error del insert); el token no se revoca al salir; las lecturas en modo fantasma no se auditan.
- **Caso:** el superadmin lee datos de pacientes 15 min sin más registro que el inicio (y ese puede no haberse guardado).

### R8 (medio) Tablas hijas sin columna de laboratorio — SIGUE IGUAL

- **Dónde:** `schema.ts:354-404, 567-604, 939-945` (sin cambio de tablas; el diff de `schema.ts` solo toca el JSON de
  `laboratories.settings`). `order_files`, `messages`, `payments`, `order_tests`, `order_station_events`, `notifications`,
  `push_subscriptions`, `station_responsibles`, `bot_messages` dependen de unir con `orders`.
- **Caso:** una ruta nueva que use un `orderId` de la URL sin comprobar el laboratorio expone pagos o archivos de otro
  laboratorio. Las rutas nuevas de capacidad sí filtran por el laboratorio del token (MIN-TEN-018/019).

### R9 (bajo) Datos personales en registros y en claves del limitador — SIGUE IGUAL

- `auth/routes.ts:174`: `console.info` con el correo completo al migrar el hash antiguo (el resto usa `maskEmail`, p. ej.
  `:460`, `:856`). Limitador de login con el correo en claro como clave (`:93`); recuperación y verificación sí lo
  pseudonimizan (`:126`). `audit_logs.userEmail` guarda el correo completo.

### R10 (bajo) Enumeración de cuentas — SIGUE IGUAL

- `auth/routes.ts:405` (`EMAIL_ALREADY_EXISTS`, 409), diferencia de tiempo con y sin bcrypt en login (`:163-168`),
  `users/routes.ts:422` y `users.logic.ts:72` (mensaje «ya está registrado», solo para quien tiene permiso).

### R11 (bajo) Cookie de refresh y Origin — SIGUE IGUAL

- `auth.cookie.logic.ts:32-40, 59-62`: `secure` solo con `NODE_ENV=production`, `Origin` ausente permitido, `SameSite=Lax`;
  el refresh también se acepta desde el cuerpo (`auth.schemas.ts:23-26`, por compatibilidad).

### R12 (medio) Superadmin: lecturas entre laboratorios sin auditoría y `laboratoryId` tomado de la consulta — SIGUE IGUAL

- `finance/routes.ts:204-211, 244`, `users/routes.ts:79, 90-92`, `admin/order-correction.ts:16`, `admin/revenue.ts:216` y el
  cuerpo de `POST/PUT /users`. Una sesión de superadmin robada recorre cualquier laboratorio sin bitácora de lectura. Va
  junto con R2.

### R13 (medio) NUEVO: enlace público de exportación del laboratorio, token portador de 15 días fuera del control de sesión

- **Dónde:** `index.ts:124-144` (`GET /api/export/:token`, **sin autenticación**, 20 por IP cada 15 min) y
  `services/lab-export-token.ts:26-27, 56-62`. El token es un JWT firmado con la clave de sesión, con solo `laboratoryId` y
  `type=lab_export`, válido 15 días; entrega el libro completo del laboratorio. No lleva `sv`/`gv` ni `jti`.
- **Caso:** el enlace llega por correo de aviso de purga. Si alguien lo reenvía o queda en un registro de acceso (la ruta lo
  lleva en el camino de la URL), quien lo tenga descarga todos los datos del laboratorio hasta 15 días, aunque el
  administrador haga cerrar sesión en todos lados o cambie su contraseña. No hay forma de revocarlo salvo retirar la clave
  de firma (lo que además mata las sesiones; `lab-export-token.ts:16-19`).
- **Contexto:** el propio proyecto lo tenía registrado como deuda **SD-001** (`ops/debt/SECURITY-DEBT.md`, recuperado de
  `4d46a63^`), con prioridad media «mientras la purga permanezca apagada» (`ENABLE_PURGE_WORKER` apagado a 2026-08-10 según
  esa nota; **no verificado hoy**). La nota de deuda fue borrada junto con el resto (R14).

### R14 (medio) NUEVO: la compuerta de invariantes de seguridad que dice ejecutar `precommit` no existe

- **Dónde:** `package.json:17-18` (`test:constitution` y `precommit` apuntan a archivos inexistentes en `origin/main`).
  Ningún workflow, gancho ni documento de las rutas revisadas de `origin/main` invoca `test:constitution` (`git grep` solo
  lo encuentra en `package.json`).
- **Caso:** quien ejecute `npm run precommit` recibe un error (no se ejecutó; es lectura), o, si alguien lo quita para que
  pase, desaparece también la única comprobación mecánica de que los agentes no editan `modules/`, `lib/`, `shared/src`,
  `ops/security` ni `.env` (MIN-SEG-007) y de que el CI corre la suite de invariantes. Los invariantes, la constitución, el
  modelo de amenazas y la política de secretos se borraron en un commit titulado «subir cambios pendientes del árbol de
  trabajo» sin mención de ello (D1).

## 5. Tabla de discrepancias para David

La SPEC no dice nada de estos puntos, así que cada fila es «solo en el código». Las tres salidas de `REVIEW.md`: (A)
prevalece la SPEC, (B) prevalece el código y se actualiza la SPEC, (C) manda el cliente (fila en `PREGUNTAS-CLIENTE.md`).
No recomiendo salida; presento qué hace el código.

| # | Tema | Qué hace hoy el código | (A) Prevalece SPEC (hoy vacía: habría que escribir la regla) | (B) Prevalece el código | (C) Manda el cliente |
|---|---|---|---|---|---|
| 1 | Aislamiento por laboratorio en la base | Solo en la aplicación. RLS con política «todo permitido» (MIN-TEN-011, R1) | Exigir políticas por laboratorio | Aceptar RLS solo como cierre de acceso directo | Preguntar si hay requisito contractual |
| 2 | Doctor ligado a varios laboratorios | El modelo lo permite (pivote), pero el sistema impone uno solo: token con un laboratorio, correo único global, el alta rechaza correos repetidos (MIN-TEN-007). El propio proyecto lo tenía abierto como decisión pendiente (`WS-DENTIST-MULTI-LAB`, 2026-06-03, D3) | Definir 1 o N | Mantener 1 y simplificar el modelo | Preguntar cómo trabajan los dentistas con varios laboratorios |
| 3 | Segundo factor para superadmin | Ninguno; el paso adicional se retiró el 2026-10-07 (MIN-AUT-018, R2) | Exigirlo | Mantener contraseña sola | Poco probable |
| 4 | Hash antiguo SHA-256 | Aceptado y migrado al iniciar sesión (MIN-AUT-006, R3) | No heredar: forzar restablecer | Heredar y migrar | No aplica |
| 5 | Política de contraseñas | Mínimo 6 al alta/login, 8 al restablecer (MIN-AUT-002, R5) | Fijar un mínimo único | Mantener | Preguntar |
| 6 | Bloqueo por intentos | Límite por IP y correo; sin bloqueo de cuenta (MIN-AUT-004, R4) | Definir bloqueo | Mantener | Preguntar |
| 7 | Modo fantasma | Solo lectura, 15 min, auditoría de inicio/fin que puede fallar en silencio (MIN-TEN-014, R7) | Auditoría obligatoria y de lectura | Mantener | Preguntar si el cliente debe enterarse |
| 8 | Prueba de reautenticación (`/auth/sudo`) | Existe y emite pruebas para 8 acciones, pero ninguna ruta las exige (MIN-AUT-017) | Decidir si se conserva | Eliminar o conservar sin usar | No aplica |
| 9 | Reuso de refresh | Solo avisa; no corta (MIN-AUT-011, R6) | Cortar la cadena | Mantener | No aplica |
| 10 | Registro público de laboratorios | Cualquiera crea laboratorio + administrador con prueba gratuita (MIN-AUT-008) | Decidir si es abierto o por invitación | Mantener | Preguntar |
| 11 | Estados del laboratorio vs inicio de sesión | `suspended`, `inactive`, `archived` no entran; `trial`, `active`, `read_only` sí (MIN-TEN-015) | Definir estados y mensajes | Mantener | Preguntar |
| 12 | Permisos de Gerente frente a Administrador | Gerente no recibe `lab.billing`, `orders.delete_permanent`, `finance.delete_payment` (MIN-ROL-004) | Confirmar la matriz | Mantener | **Preguntar al cliente**: la matriz salió de decisiones de David, no del cliente |
| 13 | Superadmin lee otros laboratorios sin bitácora | Sí (R12, MIN-TEN-004) | Exigir bitácora | Mantener | Preguntar |
| 14 | Compuerta de invariantes (`test:constitution`) | Apunta a archivos borrados (R14, D1) | Recuperar o reescribir la compuerta | Quitar el script | No aplica |
| 15 | Enlace público de exportación | Token portador de 15 días, sin revocación, fuera de sesión (MIN-TEN-020, R13) | Exigir revocación y registro de descarga | Mantener | Preguntar si el cliente quiere enlaces |
| 16 | Calendario de capacidad visible al dentista | Opt-in doble del laboratorio (`enabled` y `shareWithDentists`); solo porcentajes agregados (MIN-TEN-019) | Confirmar | Mantener | **Preguntar al cliente** (decisión de David del 2026-11-05 según comentario) |

## 6. Respuesta a D1

**Pregunta:** `package.json` ejecuta `ops/agents/constitution-tests` y `ops/security/CONSTITUTIONAL_INVARIANTS.spec.ts`;
¿existen en `origin/main`?

**Respuesta: no existen en `origin/main` (b55dc6e) ni en la `main` local; existieron y se borraron.**

Evidencia (todo con `git` de lectura):

1. `git ls-tree -r origin/main` no lista nada bajo `ops/agents`, `ops/security`, `ops/constitution` ni `ops/debt`. En
   `origin/main` solo hay `ops/plans`, `ops/runbooks`, `ops/scripts`, `ops/sre`.
2. `git log --all --oneline -- <las dos rutas>` muestra su historia, de más nueva a más vieja: `4d46a63` (2026-10-02),
   `5048b1d` (2026-05-24, «10th constitution invariant»), `0956626`, `98e6fa4`, `0217de6`, `fb7df3e` («enforce
   CONSTITUTIONAL_INVARIANTS.spec.ts»), `6db3b23` («replace test:constitution placeholder with 6 real invariants»),
   `b45ae3a` (2026-02-13, «run constitutional invariants via npm script»).
3. **El borrado:** `4d46a63`, con título «chore: subir cambios pendientes del árbol de trabajo», fecha 2026-10-02. Es
   ancestro de `origin/main` y de la `main` local (`merge-base --is-ancestor` verdadero para ambas) y está contenido en
   `dev` y en las demás ramas remotas listadas por `git branch -a --contains` (p. ej. `dev`, `chore/ci-pruebas-node24`,
   `deps/jsdom-30-20261103`). `git show --stat` de ese commit sobre `ops/agents` y `ops/security` muestra **23 archivos y
   4350 líneas borradas**: los dos de la pregunta, más `AUTH_THREAT_MODEL.md`, `SECRETS_POLICY.md`, tres archivos de
   pruebas de seguridad de repositorio, `testFactory.ts`, y todo `ops/agents/memory`, `LESSONS.md`, parches y políticas
   del sistema de agentes. El mismo commit borró también `ops/constitution` (3), `ops/debt` (36), `ops/rfcs` (40) y
   `ops/migration-runner` (7).
4. **Última versión disponible:** `4d46a63^` = `26cc145` (2026-10-02). Todo lo minado en la sección 8 sale de
   `git show 4d46a63^:<ruta>`.
5. `package.json:17-18` de `origin/main` **sigue apuntando** a esos archivos; ningún workflow ni gancho de `origin/main` lo
   invoca (R14). No se ejecutó nada: que `npm run precommit` falle es inferencia (el archivo de configuración que pasa a
   `vitest --config` no existe).
6. **No se encontró ninguna versión viva en otra rama:** `git log --all` sobre esas dos rutas termina en `4d46a63` como el
   cambio más reciente en cualquier referencia; las versiones solo están en el historial anterior. (No se recorrió rama por
   rama el contenido actual; es inferencia a partir del historial.)

**Qué dicen (resumen de lo minado):** son pruebas de «gobernanza» (10 en `constitution.spec.ts`) y no pruebas de comportamiento de login o de
separación de clientes. El registro `CONSTITUTIONAL_INVARIANTS.spec.ts` tiene 35 invariantes (secciones 1 a 4 de una
«constitución operativa», texto literal) más 9 pruebas mecánicas de consistencia, entre ellas que el texto del registro esté
literalmente en `ops/constitution/LABDEN_OPERATING_CONSTITUTION.md` (también borrado, así que esa prueba no podría pasar).
Lo aplicable a seguridad y a las tres capacidades está en MIN-SEG-001 a 009. Ninguno prueba aislamiento por laboratorio,
roles ni sesión; esa cobertura vive en `apps/api/tests-db/security`, `tests/security` y `tests/auth` (por nombre).

## 7. Requisitos minados («por validar», todos)

Formato: ID · entidades · dónde se hace cumplir · prueba por nombre si existe (no leída) · **por validar**.
`(!)` = candidato a comportamiento que quizá no debe pasar, o que David debe decidir antes de heredarlo. Los ID del informe
anterior se mantienen; **«[NUEVO]»** marca los añadidos. Rutas relativas a Web-LABDEN en `origin/main`; `middleware.ts` =
`apps/api/src/lib/middleware.ts`, `auth.ts` = `apps/api/src/lib/auth.ts`, `auth/routes.ts` =
`apps/api/src/modules/auth/routes.ts`.

### 7.1 Separación de clientes / tenant (MIN-TEN)

**MIN-TEN-001 (invariante)** El laboratorio de una petición sale del token de acceso firmado (`laboratoryId`), nunca de la
cabecera, el cuerpo ni la URL, para los roles `laboratorio` y `doctor`. · usuarios, laboratorios · `middleware.ts:191-201`,
`auth.ts:318-321`, `auth/routes.ts:249-256`. Prueba: `apps/api/tests/lib/auth.spec.ts`. Por validar. Las rutas nuevas de
capacidad lo cumplen: usan `user.laboratoryId` del token (`labs/routes.ts:205-215, 277-281, 306-310`, `orders/routes.ts:228+, 257+`).

**MIN-TEN-002 (requisito)** CUANDO llega una petición autenticada ENTONCES el servidor lee de la base el estado actual del
usuario y rechaza si el rol o el laboratorio de la base no coinciden con el token (401 `401-ROLE`, `401-TENANT`), si la
sesión o la versión global no coinciden (`401-SV`, `401-GV`), si el usuario no está `active` (`401-STATUS`) o no existe
(`401-USER-MISSING`), o si falta la fila global de sesión (503). · usuarios, `auth_session_state` · `middleware.ts:82-122`,
`services/session-freshness.ts:37-86`. Pruebas: `tests/services/session-freshness.spec.ts`, `tests/auth/rfc028-login.spec.ts`.
Escenario: el administrador cambia a un empleado de laboratorio; su token anterior recibe 401 en la siguiente petición. Por validar.

**MIN-TEN-003 (requisito)** CUANDO el actor es superadmin ENTONCES no tiene laboratorio y puede consultar y operar sobre
cualquier laboratorio; la consulta de órdenes no lleva filtro de laboratorio para él. · `orders/repository.ts:315-351` (solo
hay rama para `laboratorio` en `:331` y `doctor` en `:336`), `users/routes.ts:89-92`. Por validar. `(!)` ver R12.

**MIN-TEN-004 (requisito)** `(!)` CUANDO un superadmin pide finanzas de un laboratorio ENTONCES debe mandar
`?laboratoryId=` y el servidor lo usa sin verificar nada más (ni auditar la lectura); sin ese dato responde 400 `NO_LAB`. ·
`finance/routes.ts:204-211, 244, 268, 287, 318`. Por validar.

**MIN-TEN-005 (requisito)** CUANDO un usuario de laboratorio lista usuarios ENTONCES solo ve los de su laboratorio; CUANDO el
rol es doctor ENTONCES 403; el superadmin ve todos y puede filtrar por laboratorio. · `users/routes.ts:86-97`. Por validar.

**MIN-TEN-006 (requisito)** CUANDO un no-superadmin edita, consulta o pide el impacto de un usuario de otro laboratorio
ENTONCES 403, y el `UPDATE` lleva `laboratory_id` en el `WHERE`. · `users/routes.ts:343-345, 534-539, 664-674`. Prueba:
`tests-db/security/user-impact-lab-scope.spec.ts`. Responde 403, no 404 (la regla de LABDEN 2.0 pide 404). Por validar.
`(!)` ver D6.

**MIN-TEN-007 (requisito)** CUANDO el rol es doctor ENTONCES el token lleva un laboratorio, se comprueba contra la tabla
`doctor_laboratories` en cada petición (403 si no hay relación) y solo ve sus propias órdenes de ese laboratorio. ·
`middleware.ts:127-147`, `orders/repository.ts:335-350, 435-447`, `schema.ts:235-255`. Pruebas:
`tests-db/security/order-access.repository.spec.ts`, `apps/app/e2e/multi-tenant-isolation.spec.ts`. Por validar. Ver D3, D4.

**MIN-TEN-008 (invariante)** Un doctor DEBE tener un laboratorio principal y al menos un laboratorio asociado; un usuario
`laboratorio` DEBE tener laboratorio. · `schema.ts:225-231` (`CHECK`). Por validar.

**MIN-TEN-009 (requisito)** CUANDO un administrador de laboratorio crea un usuario ENTONCES el laboratorio se fuerza al
suyo y solo puede crear roles `doctor` o `laboratorio`. · `users/routes.ts:393-403`. Por validar.

**MIN-TEN-010 (invariante)** Tablas con columna de laboratorio: `laboratories`(propia), `users`, `doctor_laboratories`,
`orders`, `subscriptions`, `lab_stations`, `services_catalog`, `client_segments`, `billing_accounts`, `billing_invoices`,
`revenue_events`, `audit_logs`, `bot_conversations`, `bot_escalations`. Sin columna de laboratorio (aislamiento por unión con
`orders` o por usuario): `order_files`, `messages`, `payments`, `order_tests`, `order_station_events`,
`station_responsibles`, `notifications`, `push_subscriptions`, `bot_messages`, `billing_events`, `plans`,
`platform_metrics_daily`, `acquisition_spend_monthly`. · `schema.ts`. Por validar. `services_catalog`, `billing_*` y
`audit_logs` admiten laboratorio nulo. Sin cambio en `origin/main`; la configuración nueva de capacidad y de color vive en el
JSON `laboratories.settings` (`schema.ts:122-140`), no en tablas.

**MIN-TEN-011 (invariante)** `(!)` Las 31 tablas de `public` tienen RLS habilitado, sin `FORCE`, con una política única «todo
permitido» para el rol de la aplicación y sin acceso para `anon`, `authenticated` ni `PUBLIC`. ·
`0042_public_schema_rls_hardening.sql:5-12, 24-25, 56-58, 84-94`. El CI exige RLS y ausencia de permisos para `anon` y
`authenticated` en toda tabla de `public` (`security-tests.yml:130-158`). Prueba: `tests/security/rls-hardening-migration.spec.ts`.
Por validar. Ver R1.

**MIN-TEN-012 (requisito)** CUANDO el laboratorio está en `read_only` ENTONCES toda petición de escritura (POST, PUT, PATCH,
DELETE) de usuarios de ese laboratorio responde 403 `LAB_READ_ONLY`; las lecturas pasan. · `middleware.ts:245-250`. Por
validar. Ver D5. Las rutas nuevas `PUT /labs/me/capacity` y `PUT /labs/me/no-shade` sí pasan por este control
(`labs/routes.ts:173`).

**MIN-TEN-013 (requisito)** CUANDO la suscripción más reciente del laboratorio está `canceled`, `unpaid` o `incomplete`
ENTONCES 402 en todas las rutas con ese control; CUANDO está `past_due` ENTONCES las escrituras dan 402 y las lecturas pasan;
sin suscripción = prueba gratuita con acceso total; el superadmin no se evalúa. Un doctor recibe un mensaje que no menciona el
cobro. · `middleware.ts:422-472, 415-420`. Por validar.

**MIN-TEN-014 (requisito)** `(!)` CUANDO un superadmin impersona un laboratorio ENTONCES recibe un token de 15 min con rol
`laboratorio`, el laboratorio elegido, `isImpersonating` y `originalRole=superadmin`; sus escrituras son rechazadas (403
`GHOST_MODE_READ_ONLY`, solo se permiten `logout` y `logout-all`); el servidor revalida que el usuario real siga siendo
superadmin activo con las mismas versiones de sesión; se registra `impersonate_start`, y al salir `impersonate_stop`. ·
`admin/routes.ts:33-157`, `middleware.ts:231-243`, `session-freshness.ts:45-47`. Pruebas: `tests/admin/rfc028-ghost.spec.ts`.
El token vive solo en memoria de la pestaña (`apps/app/src/lib/admin/ghostMode.ts:9-17`). Por validar. Ver R7.

**MIN-TEN-015 (requisito)** CUANDO el estado del laboratorio es `suspended`, `inactive` o `archived` ENTONCES no se puede
iniciar sesión (403); `trial`, `active` y `read_only` sí. En peticiones posteriores: `suspended` e `inactive` dan 403,
cualquier otro valor fuera de `trial/active/read_only` también (incluye `archived`). · `auth/routes.ts:213-233`,
`middleware.ts:161-185`. Por validar.

**MIN-TEN-016 (requisito)** CUANDO termina la prueba (`trial` vencido) ENTONCES el proceso diario pasa el laboratorio a
`read_only`, fija fin de gracia a 16 días y fecha de purga a 30 días después, y limpia la aprobación de purga. ·
`services/expiration.ts:120-145`. Por validar.

**MIN-TEN-017 (requisito)** CUANDO el traslado de un usuario a otro laboratorio se solicita ENTONCES solo el superadmin puede,
el destino debe existir y estar en `trial`, `active` o `read_only`, y el usuario cambia de laboratorio con el contador de
sesión incrementado (cierra sus sesiones). · `users/routes.ts:551-565, 640-644, 670`, `services/user-mutation-policy.ts:14+`.
Por validar.

**MIN-TEN-018 (requisito) [NUEVO]** CUANDO un usuario `laboratorio` consulta o cambia la configuración de capacidad o de
«solo metal» ENTONCES las tres operaciones (`GET /labs/me/capacity`, `PUT /labs/me/capacity`, `PUT /labs/me/no-shade`) usan
solo el laboratorio del token; un rol distinto de `laboratorio` o sin laboratorio recibe 403 «Solo laboratorios»; el
catálogo que se lista y contra el que se validan los códigos se filtra por el laboratorio del token; los códigos que no
pertenecen a su catálogo (o no son tratamientos o materiales de fija, en `no-shade`) dan 400; si el laboratorio no existe,
404. Las escrituras actualizan solo las claves enviadas dentro del JSON de `settings` y llevan `WHERE laboratory_id = token`.
· `labs/routes.ts:205-219, 277-303, 306-337`. Pruebas: `apps/app/tests/components/CapacitySettings.test.tsx` (por nombre; no
se leyó el backend de pruebas). Por validar.
Escenario: un administrador de laboratorio manda en `minutesByWork` una clave de un trabajo que no es de su catálogo → 400
y no se guarda nada. (La excepción es una clave ya guardada antes, que se tolera: `:285-286`.)

**MIN-TEN-019 (requisito) [NUEVO]** CUANDO un dentista consulta `GET /orders/capacity/availability` ENTONCES se exige rol
`doctor` con laboratorio en el token (403 si no), se comprueba de nuevo la relación en `doctor_laboratories` (403), el
calendario debe estar activado **y** compartido con dentistas por el laboratorio (`capacityPlanning.enabled === true` y
`shareWithDentists === true`; si no, 403 «Calendario privado»); la respuesta son solo porcentajes de ocupación por día,
cierre del día e indicador de «incierto» (más si puede solicitarse), sin órdenes, catálogo ni datos de pacientes; el rango
es de 1 a 43 días (400). CUANDO el laboratorio consulta `GET /orders/capacity` ENTONCES exige `orders.view_all`, rol
`laboratorio` y el calendario activado (403 «Calendario desactivado» si no); recibe órdenes (sin precios) y catálogo de su
laboratorio, máximo 1000. · `orders/routes.ts:176-286`. Por validar.
Nota: la consulta de órdenes de capacidad (`loadCapacityData`) filtra por `laboratoryId` en cada `SELECT`
(`orders/routes.ts:184-205`); la ruta de dentista pasa el laboratorio del token, no uno de la URL.

**MIN-TEN-020 (requisito) [NUEVO]** `(!)` CUANDO se abre `GET /api/export/:token` (ruta **pública**, sin sesión) ENTONCES,
si el token es un JWT válido con `type=lab_export` y firmado con alguna clave vigente, se construye y entrega el libro de
exportación del laboratorio que dice el token (410 si el laboratorio ya no existe; 401 si el token no vale); tope de 20 por
IP cada 15 min. El token dura 15 días, lo emite el sistema para un laboratorio y **un token de acceso no sirve aquí ni al
revés** (verificación del `type` en ambas direcciones). No participa en `sv`/`gv`: cerrar sesión, cambiar contraseña o el
corte global no lo invalidan. · `index.ts:124-144`, `services/lab-export-token.ts:3-24, 26-62`. Prueba: no localizada
(no se leyeron). Por validar. Ver R13, D17.

### 7.2 Roles y permisos (MIN-ROL)

**MIN-ROL-001 (invariante)** Existen tres roles de plataforma: `superadmin`, `laboratorio`, `doctor`. · `schema.ts:17-21`,
`auth.ts:176`. Por validar.

**MIN-ROL-002 (invariante)** El personal de laboratorio (`laboratorio`) tiene una lista de permisos en `users.permissions`;
los permisos válidos son `lab_admin`, `manage_team`, `manage_orders`, `view_finance`, `recepcion`, `recepcion_aprobacion`,
`contabilidad`. Un doctor no conserva permisos (se fuerza a lista vacía). · `capabilities.ts:11`, `users.schemas.ts:20, 41`,
`user-mutation-policy.ts:8-11`. Por validar.

**MIN-ROL-003 (invariante)** Los permisos se traducen a capacidades en un solo lugar (`BY_PERMISSION`). `lab_admin` tiene
todas las capacidades. Hay 20 capacidades (ver 7.2.1). · `capabilities.ts:14-76` (en
`packages/shared/src/domain/permissions/`). Prueba: `tests-db/roles/role-matrix.spec.ts`. Por validar.

**MIN-ROL-004 (requisito)** `(!)` CUANDO se resuelve qué puede hacer cada rol ENTONCES la tabla es la de 7.2.1. Solo el
Administrador (`lab_admin`) tiene `orders.delete_permanent`, `lab.billing` y `finance.delete_payment`. La tabla viene de
decisiones de David (6 y 8-oct-2026) y de un incidente del 13-ago, citadas en los comentarios (`capabilities.ts:39-62`), no
del cliente. Por validar.

**MIN-ROL-005 (requisito)** CUANDO una ruta protegida con `requirePermission(capacidad)` recibe una petición ENTONCES el
servidor lee los permisos **actuales** de la base (no los del token) y deja pasar si el usuario tiene al menos una de las
capacidades pedidas; si no, 403 «No tienes permiso para esta acción». El superadmin pasa siempre; el doctor solo si la ruta
lo permite (`allowDoctor`). · `middleware.ts:260-290`. Pruebas: `tests/users/permissions.spec.ts`,
`tests-db/roles/role-matrix.spec.ts`. Por validar.

**MIN-ROL-006 (requisito)** CUANDO se usan `superadminOnly` o `labOrAdminOnly` ENTONCES se exige rol `superadmin`, o
`superadmin` o `laboratorio`, respectivamente (403 si no). · `middleware.ts:388-408`. Por validar.

**MIN-ROL-007 (requisito)** CUANDO un usuario de laboratorio da de alta a otro ENTONCES: crear doctor exige `dentists.manage`
o `dentists.create`; crear personal de laboratorio exige `team.manage`; fijar descuento mayor a 0 o segmento a un doctor exige
`dentists.pricing`. · `users/routes.ts:370, 378-390`. Por validar.

**MIN-ROL-008 (requisito)** CUANDO un Gerente (laboratorio sin `lab_admin`) intenta dar o gestionar `lab_admin` o
`manage_team`, o conceder un permiso de dinero que él no tiene ENTONCES 403 («nadie otorga lo que no tiene»). El
Administrador y el superadmin están exentos. · `services/escalation.ts:4-40`, `users/routes.ts:406-408, 547-549`. Pruebas:
`tests/users/users-logic.spec.ts`. Por validar.

**MIN-ROL-009 (requisito)** CUANDO se cambia la contraseña de otro usuario ENTONCES: no a uno mismo por esa ruta (400; se usa
la ruta propia con contraseña actual), solo superadmin puede cambiar la de un superadmin, y un Gerente no puede con un
privilegiado. Un Administrador sí puede con otro Administrador de su laboratorio. · `users.logic.ts:32-61`. Por validar.

**MIN-ROL-010 (requisito)** `(!)` CUANDO el superadmin cambia la contraseña de otro usuario por `PATCH /users/:id/password`
ENTONCES basta su sesión (sin contraseña propia), con tope de 20 por actor cada 15 min; el usuario afectado pierde todas sus
sesiones. · `users/routes.ts:48-54, 880-954`. Por validar. R2.

**MIN-ROL-011 (requisito)** CUANDO cualquier usuario cambia su propia contraseña ENTONCES debe enviar la actual (se verifica
contra la base), con tope de 5 intentos por usuario y 60 por IP cada 15 min; respuesta genérica 401 si falla. ·
`users/routes.ts:865-871, 880-883, 900-913`. Prueba: `tests/users/password-reauth.spec.ts`. Por validar.

**MIN-ROL-012 (requisito)** CUANDO se edita un usuario ENTONCES, si cambian rol, laboratorio, estado, permisos o contraseña,
se sube su contador de sesión y se cierran sus sesiones; si el usuario cambió mientras se editaba, 409. ·
`users/routes.ts:639-654, 670`. Por validar.

**MIN-ROL-013 (requisito)** CUANDO se quita acceso o permisos a un técnico con órdenes activas asignadas ENTONCES se rechaza
(409) hasta reasignar. · `users/routes.ts:655-663`. Por validar.

**MIN-ROL-014 (requisito)** CUANDO un usuario del laboratorio sin `finance.balances` entra a las rutas de finanzas ENTONCES
403 (candado global desde la línea 164); el panel exige además `finance.view`; registrar pagos exige
`finance.record_payment`; borrarlos, `finance.delete_payment`; el doctor solo ve (sin notas) los pagos de sus propias
órdenes por una ruta propia. · `finance/routes.ts:94, 135-160, 164, 224, 345, 421, 484`. Por validar.

**MIN-ROL-015 (requisito)** CUANDO un usuario del laboratorio consulta órdenes ENTONCES quien no tiene `orders.view_all`
solo ve las asignadas a él o las que están en una estación; quien no tiene `orders.view_prices` no ve montos (llegan
`null`); sin `finance.balances` no ve lo pagado ni lo que se debe. El modo fantasma ve todo. · `order-access.ts:13-24,
62-105`, `orders/routes.ts:155-165`. Por validar.

**MIN-ROL-016 (requisito)** CUANDO se edita una orden ENTONCES el alcance depende de permisos: completo (`orders.edit` +
`orders.edit_pricing`), operativo (sin precio), revisión (`orders.edit_in_review`) o solo fecha compromiso de pago. ·
`order-access.ts:41-60`. Por validar. (Detalle de órdenes fuera de alcance de este encargo.)

**MIN-ROL-017 (requisito)** CUANDO el laboratorio cambia la configuración propia (`PUT /labs/me`) ENTONCES exige
`lab.configure`; solo el superadmin crea, edita, cambia el estado o elimina laboratorios (`superadminOnly` desde la línea
339). · `labs/routes.ts:221, 339`. Por validar. Líneas actualizadas (antes 143-194, 229).

**MIN-ROL-018 (requisito)** `(!)` CUANDO el modo fantasma pasa por una ruta con `requirePermission` ENTONCES se evalúan los
permisos del superadmin real (lista vacía) y la ruta responde 403, salvo que la ruta tenga una excepción específica (órdenes
sí: `order-access.ts:13-15`). · `middleware.ts:270-282` (no contempla `isImpersonating`), `finance/routes.ts:164`. Por
validar. Ver D8. Aplica también a las rutas nuevas con `lab.configure` y `orders.view_all` (MIN-ROL-019/020).

**MIN-ROL-019 (requisito) [NUEVO]** CUANDO se pide la configuración o la lectura del calendario de capacidad ENTONCES
`GET/PUT /labs/me/capacity` exigen `lab.configure`; `GET /orders/capacity` exige `orders.view_all`; la lectura del dentista
(`/orders/capacity/availability`) no usa permisos sino rol `doctor` y la relación con el laboratorio (MIN-TEN-019). El
cuerpo de `PUT /labs/me/capacity` se valida estricto: minutos por día de 0 a 1440, hasta 366 excepciones sin fechas
repetidas, hasta 1000 trabajos configurados, `enabled` ausente = apagado. · `labs/routes.ts:136-163, 205, 277`,
`orders/routes.ts:228, 257`. Por validar. Ver D16 (qué capacidad concede cada permiso a Producción o Recepción).

**MIN-ROL-020 (requisito) [NUEVO]** CUANDO se marca un concepto de fija como «solo metal» (`PUT /labs/me/no-shade`) ENTONCES
exige `lab.configure`; desmarcar un concepto que el nombre detecta como metal lo anota en `shadeRequiredCodes` para que
vuelva a pedir color. · `labs/routes.ts:306-337`. Por validar. (Reglas de color de la orden fuera de alcance.)

#### 7.2.1 Tabla de capacidades por permiso (resumen de `capabilities.ts:40-62`; sin cambio)

| Permiso (nombre en pantalla, `labRoleLabel.ts:8-16`) | Capacidades |
|---|---|
| `lab_admin` (Administrador) | todas |
| `manage_team` (Gerente) | ver todas las órdenes, ver precios, crear y editar órdenes, fijar precios, cambiar estado, gestionar dentistas, fijar condiciones comerciales de dentistas, gestionar el equipo, configurar el laboratorio, registrar pagos (solo sirve junto con ver finanzas) |
| `manage_orders` (Producción) | crear, editar (solo datos operativos), cambiar estado, ser asignable; sin montos |
| `view_finance` (Colaborador / Ver Finanzas) | panel de finanzas, saldos, ver precios; solo lectura |
| `recepcion` (Recepción) | ver todas, ver precios, crear, editar solo en revisión, gestionar dentistas (sin condiciones), saldos |
| `recepcion_aprobacion` (Recepción y aprobación) | ver todas, ver precios, crear, aprobar en revisión, crear doctores, saldos |
| `contabilidad` (Contabilidad) | ver todas, ver precios, panel de finanzas, saldos, registrar pagos, fecha compromiso de pago |

### 7.3 Inicio de sesión y sesiones (MIN-AUT)

Los 21 requisitos MIN-AUT-001 a 021 **siguen exactamente igual** (archivos idénticos). Se repiten completos para que este
informe sea autosuficiente.

**MIN-AUT-001 (invariante)** El inicio de sesión es propio (JWT HS256 con la librería `jose`, contraseñas con `bcrypt` costo
12), no de un proveedor externo; los correos de acceso se guardan en minúsculas y son únicos. · `auth.ts:16-28, 238-256`,
`schema.ts:197-201`. Por validar.

**MIN-AUT-002 (requisito)** `(!)` CUANDO se crea una cuenta, se inicia sesión o se restablece contraseña ENTONCES la longitud
mínima es 6 (alta, login y cambios) o 8 (restablecer por enlace). · `auth.schemas.ts:5, 10, 36`, `users.schemas.ts:10, 15, 59,
67`. Prueba: `tests/auth/auth-schemas.spec.ts`. Por validar. R5.

**MIN-AUT-003 (requisito)** CUANDO se inicia sesión con correo y contraseña ENTONCES: usuario inexistente o contraseña
incorrecta dan el mismo 401 «Credenciales inválidas» (la contraseña se revisa antes que el estado); después se rechaza usuario
`suspended`, `inactive` o cualquier estado no `active` (403); un usuario `laboratorio` sin correo verificado recibe 403
`EMAIL_NOT_VERIFIED`; todo usuario que no sea superadmin debe tener laboratorio existente. · `auth/routes.ts:154-233`.
Prueba: `tests/auth/rfc028-login.spec.ts`. Por validar. Doctores y superadmin no necesitan correo verificado.

**MIN-AUT-004 (requisito)** `(!)` CUANDO se hacen intentos de inicio de sesión ENTONCES hay límite por IP (60) y por correo
(10) cada 15 min (configurable por entorno, con rangos validados), que cuenta aciertos y fallos; no hay bloqueo de cuenta. ·
`auth/routes.ts:56-58, 88-94`, `rateLimit.ts:149-244`. Prueba: `tests/auth/recovery-rate-limit.spec.ts`. Por validar. R4.

**MIN-AUT-005 (requisito)** CUANDO el inicio de sesión es válido ENTONCES responde con un token de acceso de 15 min (en el
cuerpo) y un token de refresco de 7 días **solo** en cookie `HttpOnly`, `SameSite=Lax`, ruta `/api/auth/refresh`, sin
`Domain`, `Secure` solo en producción; actualiza `last_login_at`. · `auth.ts:24-28`, `auth/routes.ts:263-286`,
`auth.cookie.logic.ts:24-40`. Pruebas: `tests/auth/refresh-token-not-in-body.spec.ts`, `tests/auth/auth-cookie.logic.spec.ts`.
Por validar. (`refresh` aún acepta el token en el cuerpo, R11.)

**MIN-AUT-006 (requisito)** `(!)` CUANDO el usuario tiene un hash antiguo de 64 caracteres hexadecimales ENTONCES se valida
con SHA-256 sin sal y, si acierta, se reescribe con bcrypt. · `auth.ts:503-516`, `auth/routes.ts:172-182`. Por validar. R3.

**MIN-AUT-007 (invariante)** La clave de firma es obligatoria (sin valor por defecto en ningún entorno); en producción se
aborta si tiene menos de 64 caracteres, contiene comas o un patrón previsible; admite rotación con `SIGNING_KEYS` (la activa
debe estar incluida). Fuera de producción solo avisa. · `auth.ts:42-131` (el mínimo de 64 caracteres, `:54`). Prueba:
`tests/lib/auth-no-default-key.spec.ts`. Por validar. `(!)` Depende de `NODE_ENV` (D10).

**MIN-AUT-008 (requisito)** CUANDO alguien se registra por `POST /api/auth/onboarding` (público, con tope de 60 por IP cada 15
min) ENTONCES, en una sola transacción, se crea un laboratorio en prueba gratuita y un usuario `laboratorio` activo con
permiso `lab_admin`, sin correo verificado; después se siembra el catálogo (si falla no tumba el alta), se guarda un token de
verificación de 24 h, se envía el correo (si falla, la cuenta queda creada y el alta lo dice) y se auditan `tenant_onboarded`
y `user.create`. Correo o clave del laboratorio repetidos: 409. · `auth/routes.ts:293-410`, `auth.schemas.ts:8-20`. Por
validar. R10.

**MIN-AUT-009 (requisito)** CUANDO se abre el enlace de verificación (`GET /api/auth/verify-email?email&token`) ENTONCES, si el
token guardado coincide, se marca `email_verified_at`, se borra el token y se audita; token inválido o vencido: 400; ya
verificado: respuesta amable. Sin límite de intentos propio. · `auth/routes.ts:415-463`. Por validar. Ver D9.

**MIN-AUT-010 (requisito)** CUANDO se pide reenviar la verificación ENTONCES responde siempre el mismo mensaje exista o no la
cuenta, con tope de 3 por IP y 3 por correo (pseudonimizado) cada hora; un fallo de envío se audita. ·
`auth/routes.ts:117-145, 468-513`. Pruebas: `tests/auth/recovery-rate-limit.spec.ts`. Por validar.

**MIN-AUT-011 (requisito)** `(!)` CUANDO se pide refrescar la sesión ENTONCES se rechaza un `Origin` presente no permitido;
se exige el almacén de tokens disponible (si no, 503); el token sale de la cookie (o del cuerpo, por compatibilidad); se
rechazan: firma/tipo inválidos, expirado, usuario inexistente o no `active`, versiones de sesión distintas, token revocado,
cierre global posterior. Todo eso **antes** de consumir el token; luego se consume (un solo uso), se revoca el anterior y se
emiten acceso y refresco nuevos. Reuso: 401 `token_reused` y solo aviso en registro. Tope de 10 por minuto por IP. ·
`auth/routes.ts:104-108, 518-658`. Prueba: `tests/auth/rfc028-refresh-logout.spec.ts`. Por validar. R6, R11.

**MIN-AUT-012 (requisito)** CUANDO se cierra sesión ENTONCES se revoca el token de acceso actual y el de refresco (si es del
mismo usuario) y se borra la cookie; CUANDO se cierra en todos lados ENTONCES se incrementa de forma durable el contador de
sesión del usuario (invalida todos sus tokens) y se intenta además revocar todo en el almacén; si el almacén falla se
audita pero el cierre vale. · `auth/routes.ts:663-722`. Prueba: `tests/auth/rfc028-refresh-logout.spec.ts`. Por validar.

**MIN-AUT-013 (requisito)** CUANDO se pide recuperar contraseña ENTONCES responde siempre el mismo mensaje; si la cuenta
existe se guarda un token aleatorio de 32 bytes (vigencia 10 min, un token por correo) y se envía el enlace; topes: 2 por IP
y 3 por correo (pseudonimizado) cada hora; un error interno también devuelve el mensaje genérico. · `auth/routes.ts:110-137,
754-801`. Por validar. R10, D11.

**MIN-AUT-014 (requisito)** CUANDO se restablece con enlace ENTONCES: sin token guardado, o distinto, 400; usuario
inexistente, 404; si todo cuadra se guarda el nuevo hash, se incrementa el contador de sesión, se borra el token, se revocan
todos los tokens y se audita. Cualquier rol puede restablecer, incluido el superadmin. · `auth/routes.ts:806-865`. Por
validar. No marca el correo como verificado.

**MIN-AUT-015 (invariante)** Los tokens de acceso y refresco llevan la versión de sesión del usuario (`sv`) y la versión
global (`gv`); un cambio de contraseña, rol, laboratorio, estado o permisos, o un incremento global, invalida las sesiones
anteriores. Los tokens también tienen identificador para revocación puntual. · `auth.ts:173-198`, `session-freshness.ts:78-79`,
`schema.ts:989-996`. Por validar. (El token de exportación de MIN-TEN-020 queda fuera de esto.)

**MIN-AUT-016 (requisito)** CUANDO el almacén de tokens (Redis) no responde en la validación de una petición ENTONCES 503 y
no se deja pasar (falla cerrada). En producción la aplicación no arranca sin Redis; fuera de producción usa memoria. ·
`middleware.ts:55-64`, `lib/tokenStore.ts:422-440`. Por validar.

**MIN-AUT-017 (requisito)** `(!)` CUANDO un superadmin envía su contraseña a `POST /api/auth/sudo` con una acción de una lista
de 8 (`user.password.reset`, `admin.impersonate`, `lab.create`, `lab.update`, `lab.status.change`, `lab.purge.approve`,
`lab.delete`, `lab.delete.permanent`) y, si la acción lo pide, un recurso ENTONCES recibe una prueba firmada de 5 min, ligada a
su usuario, acción, recurso y versiones de sesión, de un solo uso; tope de 5 por actor y 60 por IP cada 15 min; fallos de
identidad dan el mismo 401. **Ninguna ruta de producción exige esa prueba** (re-verificado: `requireStepUp` sin usos). ·
`auth/routes.ts:871-950`, `auth.ts:136-165, 200-228, 390-456`, `middleware.ts:299-386`. Pruebas: `tests/auth/stepup-*.spec.ts`,
`tests/security/superadmin-ops-sin-stepup.spec.ts`. Por validar. R2.

**MIN-AUT-018 (invariante)** `(!)` No existe segundo factor de autenticación ni bloqueo de cuenta por intentos. · `grep` sin
resultados en `apps/api/src`, `apps/app/src`, `packages/shared/src`. Por validar. (El modelo de amenazas recuperado en D1 dice
que no se implementa MFA «en esta fase» y se acepta como riesgo residual: MIN-SEG-008.)

**MIN-AUT-019 (requisito)** CUANDO el token de acceso expira ENTONCES el navegador pide refresco con la cookie; el token de
acceso vive solo en memoria de la pestaña (no en `localStorage`; solo se guarda el objeto de usuario). ·
`apps/app/src/lib/auth/authStore.ts:4-9`. Prueba: `apps/app/tests/lib/auth/authStore.test.ts`. Por validar. (Solo comentarios leídos.)

**MIN-AUT-020 (requisito)** CUANDO el estado de un usuario o laboratorio cambia ENTONCES la sesión vigente cae en la
siguiente petición (la base se consulta en cada una). · `middleware.ts:82-122`. Por validar.

**MIN-AUT-021 (requisito)** CUANDO una dependencia necesaria (base, fila global de sesión, almacén) falla ENTONCES 503
`auth_dependency_unavailable`, sin firmar ni consumir. · `auth/routes.ts:236-247, 526-537, 610-615, 899-938`,
`middleware.ts:99-101`. Por validar.

## 8. Invariantes de seguridad recuperados (D1)

**Fuente exacta:** commit `26cc145` (= `4d46a63^`, 2026-10-02), último estado antes del borrado en `4d46a63`. Se leyó con
`git show 4d46a63^:<ruta>`. Estos archivos **no están en `origin/main`**. Son intenciones documentadas, **no comportamiento
del código**: no se verificó que el código las cumpla. Todas «por validar» y solo contrastables contra una SPEC que hoy no
existe.

**MIN-SEG-001 (invariante)** El dominio de seguridad no está subordinado a ingresos, no comparte decisiones con marketing ni
facturación y mantiene autoridad independiente. · `ops/security/CONSTITUTIONAL_INVARIANTS.spec.ts:85-92` (C-1.5). Por validar.

**MIN-SEG-002 (invariante)** Las decisiones críticas (seguridad, facturación, operación y acceso a datos reales) requieren
intervención humana explícita. · mismo archivo `:76-83` (C-1.4). Por validar.

**MIN-SEG-003 (invariante)** Un dominio no puede modificar datos de otro, cambiar sus reglas internas, asumir estados
implícitos ni forzar dependencias de ejecución; no se comparten tablas sin contrato; los dominios no comparten estado ni
lógica sin autorización formal. · mismo archivo `:187-194, 262-269, 301-308` (C-2.6, C-3.4, C-4.1). Por validar.
Relación con las capacidades de este informe: es la versión «de arquitectura» de la separación de clientes, pero habla de
dominios del sistema, no de laboratorios.

**MIN-SEG-004 (requisito)** CUANDO se cruza un dominio ENTONCES se requiere un RFC aprobado antes de implementar (contenido
mínimo: descripción, justificación, contrato, impacto, plan de reversión); lo aprueban el arquitecto del sistema, todos los
dominios afectados y seguridad si aplica; un cruce sin RFC es una brecha de arquitectura con reversión inmediata, incidente
y bloqueo de producción. · mismo archivo `:319-373` (C-4.3 a C-4.7). Por validar.

**MIN-SEG-005 (invariante)** El núcleo compartido (`@shared`) existe solo para contratos aprobados, tipos neutros y
utilidades genéricas. · mismo archivo `:196-203` (C-2.7). Por validar.

**MIN-SEG-006 (invariante)** Si falla cualquier invariante, es una brecha constitucional y el despliegue DEBE bloquearse. ·
mismo archivo `:19-22` (encabezado). Por validar. Estado hoy: la compuerta que lo haría cumplir no existe (R14).

**MIN-SEG-007 (requisito)** `(!)` CUANDO se corre `test:constitution` ENTONCES falla si: faltan los archivos críticos
(instrucciones de agentes, `.claude/settings.json`, constitución, políticas y memoria de agentes); la lista de denegación de
`.claude/settings.json` no incluye bloquear **edición y escritura** de `apps/api/src/modules/**`, `apps/api/src/lib/**`,
`packages/shared/src/**`, `ops/constitution/**`, `ops/security/**` y de los `.env*`, y **lectura** de los `.env*`; hay
archivos `.bak`, `.new`, `.tmp`, `.orig` o `.backup` en el repositorio; algún archivo de incidentes no se llama
`AAAA-MM-DD-nombre.md` (una excepción heredada); el script no menciona el registro de invariantes; hay menos de 2 pruebas
e2e; faltan los documentos de deuda de cobertura y de sub-sprints con su estado. ·
`ops/agents/constitution-tests/constitution.spec.ts:7-33, 46-52, 69-137`. Por validar. `(!)` Reglas de procesos de agentes,
no de producto; David decide si algo de esto pasa a LABDEN 2.0 (su `AGENTS.md` ya tiene equivalentes).

**MIN-SEG-008 (invariante)** Modelo de amenazas de autenticación (v1.0), amenazas y mitigaciones declaradas: T1 fuga de
tokens (acceso de 15 min, refresco rotado en cada uso, revocación centralizada, TLS en producción); T2 reuso de refresco
(consumo atómico antes de emitir; ante reuso, rechazo y «se recomienda cierre de sesión por sospecha de robo»); T3 escalada de
privilegios (RBAC en middleware, validación de laboratorio en servicios, un laboratorio solo crea doctores de su propio
cliente); T4 fuerza bruta y enumeración (límite por IP y por correo, respuestas genéricas en recuperar contraseña, bcrypt costo
12). Riesgos residuales aceptados: dispositivo comprometido, canal lateral, phishing y **sin MFA «en esta fase»**. Suposiciones:
secreto de firma de alta entropía (mínimo 512 bits), TLS 1.2+, almacén de tokens persistente en multi-instancia. ·
`ops/security/AUTH_THREAT_MODEL.md:9-49`. Por validar. Contraste con el código: T2 recomienda cerrar sesión ante reuso, el
código solo rechaza (R6); T4 y bcrypt coinciden con MIN-AUT-004/013/001; «512 bits» frente a «64 caracteres» (D18).

**MIN-SEG-009 (invariante)** Política de secretos (v1.0): los secretos reales viven solo en la infraestructura de despliegue;
prohibido guardarlos en Git, en `.env` reales, en código, en logs o en artefactos de build; rotación inmediata ante
filtración, programada cada 90 días (recomendado) y al retirar personal; solo operadores del dominio de seguridad gestionan los
de producción; la aplicación valida al arrancar y falla si un secreto crítico falta o es débil (`lib/env.ts`). ·
`ops/security/SECRETS_POLICY.md:11-40`. Por validar. El arranque estricto de la clave de firma sí coincide con MIN-AUT-007
(evidencia en `auth.ts:42-131`); lo demás no se verificó.

## 9. Dudas (el código no deja claro)

- **D1. RESUELTA** (sección 6): los archivos se borraron en `4d46a63` (2026-10-02, título «subir cambios pendientes del árbol
  de trabajo»), antes de `origin/main`; el `package.json` quedó apuntando a ellos. Pendiente de David: ¿fue un borrado
  intencional (retirar el sistema de agentes y su constitución) o un descuido? No hay mensaje que lo explique.
- **D2. RESUELTA**: se minó `origin/main`. Falta confirmar con David si `origin/main` es lo que corre en producción.
- **D3.** El esquema dice «Doctor ↔ Laboratorios (Multi-tenant real)» (`schema.ts:234`) y el middleware comenta «Doctor
  multi-lab» (`middleware.ts:125`), pero el alta dice «un dentista solo puede pertenecer a un laboratorio»
  (`users/routes.ts:422`), el correo es único, el token lleva un solo laboratorio y cambiar de laboratorio borra el pivote.
  Nuevo dato: el propio proyecto lo tenía abierto como «decisión de producto pendiente» (`ops/debt/WS-DENTIST-MULTI-LAB.md`
  en `4d46a63^`, abierto el 2026-06-03, con opción A «uno solo, estado actual» y opción B «varios, asociar al existente»,
  sin resolver). ¿La intención es uno o varios?
- **D4.** En `doctor_laboratories` hay descuento y segmento por laboratorio; ¿es dato del cliente de ese laboratorio? (Se
  asume que sí.)
- **D5.** `POST /finance/checkout` no pasa por `auditAndReadOnlyMiddleware` ni por `subscriptionAccessMiddleware`
  (`finance/routes.ts:165-177, 484`). Probablemente es intencional (reactivar un laboratorio en solo lectura). Igual
  `notifications`, `push` y `support-bot` no usan el control de solo lectura.
- **D6.** Un recurso de otro laboratorio responde 403 en usuarios y 404 en órdenes. ¿Se hereda 403?
- **D7.** `getStats` recibe como «userId» el id del laboratorio y lo compara con `orders.laboratory_id`
  (`orders/service.ts:482-490`, `orders/repository.ts:458-462`). Es correcto por cómo se llama, pero el nombre engaña. Para el
  doctor, `getStats` no filtra por el laboratorio del token (solo por `doctor_id`).
- **D8.** Modo fantasma y `requirePermission`: un superadmin suplantando recibe 403 en cualquier ruta con permiso (finanzas,
  y ahora `labs/me/capacity`, `orders/capacity`). ¿Es la intención o conviene un tratamiento común?
- **D9.** `GET /verify-email` aplica `decodeURIComponent` al parámetro `email` ya decodificado (`auth/routes.ts:423`). Un
  correo con `%` podría lanzar error 500. No probado.
- **D10.** La validación débil de la clave de firma solo aborta si `NODE_ENV=production`; no se leyó qué usa el ambiente de
  pruebas.
- **D11.** `forgot-password` y el restablecimiento no revisan que la cuenta esté activa (`auth/routes.ts:769-795, 824-841`); el
  inicio de sesión posterior sí la rechaza.
- **D12.** El middleware ignora `archived` en el `switch` explícito (cae en `default`, «Estado de cuenta no válido»,
  `middleware.ts:181-184`), mientras el login da «Prueba expirada».
- **D13.** No se sabe cuántos usuarios reales conservan hash SHA-256 (no se tocan datos).
- **D14.** `AuthContext.permissions` se inyecta (`middleware.ts:197`) pero `requirePermission` vuelve a leer de la base. No se
  encontró uso del valor del contexto en lo leído.
- **D15. [NUEVA]** ¿Qué hace hoy `npm run precommit`? Se infiere que falla (falta la configuración de `vitest`), pero no se
  ejecutó. Y `.claude/settings.json` de Web-LABDEN en `origin/main`: ¿conserva la lista de denegación que exigía la prueba
  borrada? No se leyó.
- **D16. [NUEVA]** `lab.configure` (configurar capacidad y «solo metal») la tienen Administrador y Gerente; ¿es la intención
  que Producción y Recepción no puedan? Y el calendario del laboratorio exige `orders.view_all`, que no tiene Producción.
  La tabla 7.2.1 sale de decisiones de David, no del cliente.
- **D17. [NUEVA]** Exportación del laboratorio: ¿está activo el proceso que envía el enlace (`ENABLE_PURGE_WORKER`)? La nota de
  deuda lo daba apagado a 2026-08-10; no se verificó hoy ni se leyeron `purge.ts` ni `lab-export*.ts`. Y ¿hay auditoría de
  cada descarga? No se encontró en la ruta (`index.ts:124-144`: solo despacha, sin bitácora).
- **D18. [NUEVA]** El modelo de amenazas y la política de secretos hablan de un secreto de firma de «mínimo 512 bits»; el
  código exige «64 caracteres» (`auth.ts:54`), que son 512 bits solo si cada carácter aporta 8 bits (no es lo mismo con
  hexadecimal: 64 caracteres = 256 bits). ¿Cuál es el requisito?
- **D19. [NUEVA]** El comentario de decisión de producto del 2026-10-07 (retiro de `requireStepUp`) sigue en el código
  (`labs/routes.ts:653, 724`, `admin/routes.ts:36-38`). ¿Quedó en firme o fue provisional? El modelo de amenazas (anterior)
  lo daba por aceptado «en esta fase».
- **D20. [NUEVA]** El calendario de capacidad se apaga por defecto (decisión de David del 2026-11-05 según comentario en
  `labs/routes.ts:150`): confirmar si el valor de fábrica y quién lo enciende lo decide el cliente (ver tabla 5, fila 16).

## 10. Resumen llano de las tres capacidades (sin cambios de fondo respecto al informe anterior)

**Separación de clientes.** Cada laboratorio es un cliente. La separación se hace solo en el código de la API: el laboratorio
sale del token de sesión (firmado) y cada consulta lo usa como filtro; nunca viene del navegador, salvo en operaciones de
superadmin. En cada petición el servidor verifica en la base que el usuario siga activo, que su rol y laboratorio coincidan y
que su laboratorio no esté suspendido, inactivo o archivado. Un laboratorio en `read_only` solo puede leer. Un dentista está
ligado a un laboratorio (el modelo permite varios, el sistema usa uno; es una decisión que el propio proyecto dejó abierta). El
superadmin no tiene laboratorio y puede ver todos; para «entrar» a uno usa el modo fantasma, de solo lectura y 15 minutos. La
base tiene RLS encendido, pero con una política que deja pasar todo. Novedad: las rutas nuevas del calendario respetan el
laboratorio del token, y existe un enlace público de exportación que no depende de sesión.

**Roles y permisos.** Tres roles de plataforma (superadmin, laboratorio, doctor). El personal del laboratorio recibe permisos
sueltos que se traducen a 20 capacidades en una sola tabla. El servidor lee los permisos de la base en cada petición y rechaza
con 403 lo que falte. Solo el Administrador factura, borra pagos y elimina órdenes para siempre; un Gerente no puede dar ni
administrar permisos que él no tenga. El dentista solo ve sus órdenes y sus propios pagos, sin notas. Novedad: configurar el
calendario y el «solo metal» exige `lab.configure`; ver el calendario del laboratorio exige `orders.view_all`.

**Inicio de sesión.** Propio, no de un proveedor externo: correo y contraseña (bcrypt), un token de acceso de 15 minutos en
memoria y un token de refresco de 7 días en cookie protegida que se usa una sola vez. Cierra sesión de un dispositivo o de
todos y se invalida al cambiar contraseña o permisos. Hay registro público de laboratorios con verificación de correo,
recuperación por enlace de 10 minutos y topes de intentos por IP y por correo. No hay segundo factor ni bloqueo de cuenta.
Puntos a decidir antes de heredar: contraseñas desde 6 caracteres, hash antiguo SHA-256, protección extra para el superadmin,
y el corte de la cadena de refresco ante reuso.
