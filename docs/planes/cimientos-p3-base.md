# Plan: P3, base, permisos e instalación

- **Estado:** ronda 1 de auditorías hecha: `auditor-de-plan` y `auditor-fable` dieron APROBADO CON CONDICIONES (`AGENTS.md` §2) y las condiciones están aplicadas aquí (sección 19). David respondió las decisiones de la sección 16 el 2026-12-11 (abajo).
- **Fecha:** 2026-12-11. **Hecho con:** skill `plan-por-pasos`.
- **Base:** `origin/dev` en `086a6f8` al escribirlo, con ADR-0008 ya fusionado (#20); P3a se rebasó sobre `31245df` (#22). D-P3-2 aprobada por David (2026-12-11).
- **Nivel de riesgo:** alto (migraciones, RLS, roles, permisos, autenticación, `package.json`, `kit.config.json`).
  El plan es de riesgo alto y toca aislamiento, autenticación y permisos: pasa por `auditor-de-plan` y por
  `auditor-fable` (`AGENTS.md` §2).
- **Detalla:** el paso P3 de `docs/planes/cimientos-ola-1a-2026-12-10.md` (sección 5), con sus condiciones A3, A8, A9,
  A10 y A11 (sección 5b) y la sección 11 de ADR-0008. Si este plan y el general chocan en P3, manda este, y los cambios
  se anotan en el general en el PR de P3a (sección 14).

## 1. Objetivo y alcance

Dejar en `dev`, por tres PR en secuencia, la base PostgreSQL 18 de los cimientos:

- el ejecutor de migraciones, las cuentas de base y la instalación;
- la separación entre laboratorios de ADR-0002 (sesión como única prueba, RLS forzada, funciones de lista cerrada);
- el estado del segundo factor por sesión de ADR-0008 y su disparador;
- laboratorios, relaciones persona–laboratorio, invitaciones, roles, permisos y permiso protegido (GEN-012 a GEN-020);
- las bitácoras (GEN-120 a GEN-122) y la instalación con su primer operador (A11).

Todo se prueba contra Postgres real y desechable, con cada cuenta de base real (nunca `SET ROLE`), sin datos reales.

**Fuera de P3** (cada cosa dice dónde va):

- capa de datos de la API, token retirado y su función (A2): P4;
- servicio de inicio de sesión, uso de `intentos`, contraseñas, canje de enlaces: P5 (la tabla `intentos` nace en P3a);
- segundo factor, uso de códigos de respaldo, retos de llaves y concesiones de alta (sus tablas nacen en P3a), comprobante, reinicio del factor
  (ADR-0008 2.8) y función de obligación de GEN-038: P6;
- rutas, escritura de roles y permisos, invitar personal y el rescate: P7 y P8 (el rescate, ola 1b);
- consulta de la bitácora: P9; estados del laboratorio (GEN-005) y acompañamiento de ADM: ola 1b.

## 2. Reglas que gobiernan este plan

- **Precedencia:** decisiones de David, SPEC, ADR aceptados, código (`AGENTS.md` §3). Para sesiones y credenciales
  manda **ADR-0008** (sustituye lo de Better Auth); la POC `pruebas/poc/adr-0002/` es el punto de partida del
  esquema, no una migración que se copia.
- **Cerrado por omisión.** P3 abre a `labden_app` lo mínimo para probar el aislamiento. Cada módulo abre lo suyo con su
  PR (ausencia no es permiso, `AGENTS.md` §3). Lo que la SPEC calla no se construye: queda como decisión abierta
  (sección 16) o sin valor de fábrica.
- **Una migración por tema, numerada, inmutable al fusionarse** (`AGENTS.md` §4). Los números de este plan son
  propuesta: se fijan al fusionar.
- **Aditivas y compatibles hacia atrás.** Hoy ninguna app usa la base, así que P3 puede crear tablas completas; desde
  que P4 las use, todo cambio es una migración nueva.
- **Nombres en español**, snake_case en la base, camelCase en TypeScript (`docs/reglas/estilo.md`). Esquema `labden`.
- **Sin dependencias nuevas.** Solo `pg` (ya está). Si algo la pide, es una decisión abierta, no un hecho. (P3a declara
  `zod` 4.6.7 en la raíz, la misma versión que ya usan los espacios de trabajo: no entra ningún paquete nuevo al árbol,
  pero cambia `package.json` y se le pide el OK a David en el PR; sección 20.)
- **Sin datos de ejemplo en migraciones.** Los catálogos (permisos, plantilla de roles, tipos de bitácora) son datos de
  instalación, no de ejemplo (plan general, P3), y viven en migraciones. Los ejemplos viven en `db/semillas/`.
- **Cada PR** lleva su evidencia de BD (`AGENTS.md` §4), `myreview` con `revisor-spec` y `revisor-seguridad`, el CI en
  verde leído y el OK de David por acción (nivel alto, `AGENTS.md` §1).

## 3. Decisiones técnicas de este plan

Las toma el plan y las justifica; el auditor las revisa. Ninguna cambia una regla de la SPEC.

| #   | Decisión                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Por qué                                                                                                                                                                                                                                                                                             |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | **Ejecutor propio** en `db/ejecutor.ts`, SQL numerado a mano (D2). Antes de escribirlo, la skill `buscar-antes-de-construir` compara las herramientas existentes ligeras (candidatas: `node-pg-migrate`, `graphile-migrate`, `dbmate`, `golang-migrate`, Atlas) con estos criterios: sin dependencia nueva sin OK, corre como `labden_dueno` sin superusuario, SQL plano, suma de comprobación e inmutabilidad, bloqueo contra corridas dobles y los dos caminos desde cero. La tabla va en el PR de P3a | David (sección 3a del plan general): «se compara antes de escribir uno propio y se anota por qué». La hipótesis de trabajo es el propio (unas 150 líneas); si una herramienta cumple todo, se usa y este plan se corrige                                                                            |
| T2  | **Las cuentas de base las crea `instalar`, no las migraciones.** Una conexión de administración (`LABDEN_BD_ADMIN_URL`) crea los roles con contraseñas de variables de entorno (D8, GEN-150), los revoca de lo que no deben tener y crea el esquema. Las migraciones corren **como `labden_dueno`**, que tiene `LOGIN` solo para esto                                                                                                                                                                    | Las contraseñas no pueden vivir en SQL versionado. Las migraciones necesitan un dueño sin superusuario para que `FORCE` y los `GRANT` se prueben de verdad                                                                                                                                          |
| T3  | **`labden_dueno` puede hacerse `labden_funciones` solo para crear funciones:** `GRANT labden_funciones TO labden_dueno WITH INHERIT FALSE, SET TRUE`. Cada migración de funciones da `CREATE` en el esquema a `labden_funciones`, usa `SET LOCAL ROLE labden_funciones`, crea y revoca (como la POC)                                                                                                                                                                                                     | Así las funciones nacen con el dueño correcto sin superusuario. La pertenencia es visible en la evidencia (A10)                                                                                                                                                                                     |
| T4  | **El núcleo de sesión es una sola migración** (`laboratorios`, `persona_laboratorio`, `bitacora`, `sesiones`, `registro_sesiones`, resolutores, disparadores y políticas): tabla, función y política se necesitan entre sí (la POC lo demuestra). El resto, una migración por tema                                                                                                                                                                                                                       | La regla «una por tema» se cumple: el tema es «núcleo de sesión y separación»                                                                                                                                                                                                                       |
| T5  | **`labden_app` nunca ve el identificador global de la persona.** Ve la relación (`persona_laboratorio.id`, opaca por laboratorio, SPEC de AUD 7c.2) y la función `relacion_actual()`. No tiene `SELECT` sobre `cuentas`, ni la columna `persona_id` de `persona_laboratorio`. Es **más estricto que ADR-0002** (que le daba `id` y `nombre` de `cuentas`): el nombre vive en la relación (ACC-003) y el identificador global no hace falta                                                               | GEN-006, ACC-001, AUD 7c.2. **Desvío de ADR-0002: lo decide David (D-P3-2, sección 16)**                                                                                                                                                                                                            |
| T6  | **`sesion_actual()` no la ejecuta la aplicación** (la POC sí). Las políticas usan `laboratorio_actual()`, `modo_actual()` y `relacion_actual()`; `sesion_vigente()` y `sesion_actual()` solo las ejecuta `labden_funciones` por dentro                                                                                                                                                                                                                                                                   | Menos superficie; consecuencia de T5. Desvío de ADR-0002: D-P3-2                                                                                                                                                                                                                                    |
| T7  | **El sello de reconfirmación (tabla y función que lo consume) entra en P3b**, no en P6. P6 sigue con el comprobante, la función de obligación y la ruta del servicio que escribe el sello                                                                                                                                                                                                                                                                                                                | A3 se cumple en P3 para lo que P3 construye (`crear_laboratorio`) y deja un mecanismo único y probado para P6 y P8. Ajusta la lista de archivos de P6 (sección 14)                                                                                                                                  |
| T8  | **P3 crea todas las tablas globales de ADR-0008 sección 11**, también las que usarán P5 y P6 (`intentos`, `retos_webauthn`, `codigos_respaldo`, `concesiones_alta`), con las columnas que da la sección 11 y **sin ningún privilegio** para `labden_app` ni `labden_auth`. Si P5 o P6 necesitan más columnas o privilegios, los trae su propia migración nueva                                                                                                                                           | El ADR dice que P3 crea el esquema de la sección 11 (sin desvío). Nadie escribe en ellas hasta que haya código y pruebas que las usen: cerradas por omisión. **Retira la versión anterior de T8** (ronda 1, Q12)                                                                                    |
| T9  | **La función 3 de ADR-0008 sección 12** (aplicar el reinicio al consumir su comprobante) va en P6, con el comprobante que consume. P3 construye las funciones 1, 2, 4 y 5                                                                                                                                                                                                                                                                                                                                | ADR-0008 sección 12 dice que P6 construye el reinicio (2.8)                                                                                                                                                                                                                                         |
| T10 | **Identificadores `uuid` con `uuidv7()`** (nativo en PostgreSQL 18). Tiempos `timestamptz`. Las marcas de seguridad usan `clock_timestamp()`; la vigencia de una sesión usa `statement_timestamp()` (C6)                                                                                                                                                                                                                                                                                                 | Ordenables por tiempo; sin extensión (Cloud SQL no admite las propias, ADR-0002)                                                                                                                                                                                                                    |
| T11 | **Una matriz de permisos esperada** (`pruebas/con-base/apoyo/matriz-esperada.json`): todo privilegio de tabla, columna y función por cuenta. La prueba compara con el catálogo, y cualquier privilegio nuevo falla hasta que se anote en el JSON, que cada PR revisa                                                                                                                                                                                                                                     | Convierte A10 y «`GRANT` mínimo y explícito» en una prueba, no en una lectura                                                                                                                                                                                                                       |
| T12 | **`registrar_evento` pasa a P3a** (la POC dejaba que la aplicación insertara en la bitácora). La aplicación **no** inserta directo: llama a una función que toma persona, laboratorio y modo de la sesión y rechaza los tipos reservados a la base (AUD-001)                                                                                                                                                                                                                                             | Sin función, el modo y el autor dependerían de una política; así los pone la base                                                                                                                                                                                                                   |
| T13 | **Ningún token viaja a la base en claro.** Las funciones de invitaciones reciben el **hash** `sha256` (`bytea`) que calcula el servicio con `node:crypto`: `aceptar_invitacion(p_token_hash bytea, ...)` y `crear_laboratorio(..., p_invitacion_hash bytea)`.                                                                                                                                                                                                                                            | Así no hace falta extender la prueba de C1 (token enlazado, registro del servidor) a esos parámetros, y un registro con `log_parameter_max_length` alto no filtra un token vivo. Cuesta una línea en el servicio y deja la base sin secreto que guardar (ADR-0008 sección 4 ya guarda solo el hash) |
| T14 | **Bloqueo de la cuenta con `SELECT … FOR UPDATE` literal**, como ADR-0008 2.1, en el disparador de `sesiones`, en los de `operadores` y `persona_laboratorio` y en el reinicio de P6                                                                                                                                                                                                                                                                                                                     | Un mismo bloqueo para toda escritura que cambie «tiene factor», «es operador» o «tiene relación»; `FOR UPDATE` es el que escribe el ADR y el reinicio tomará el mismo (Q13)                                                                                                                         |

## 4. División en sub-PR

Tres PR en secuencia, cada uno sobre `dev` ya con el anterior. Ninguno deja `dev` roto: ninguna app usa la base hasta
P4, y `npm run pruebas:base` queda en verde en cada uno.

| Sub-PR  | Rama                          | Qué deja en `dev`                                                                                                                                                                                                                                                                                                                     | Migraciones (propuesta)                                                                                                                 | Condiciones                       |
| ------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| **P3a** | `agrega/base-p3a-nucleo`      | Ejecutor, cuentas de base, esquema, cuentas, credenciales, factores, enlaces, laboratorios y relaciones (solo el núcleo), bitácora del laboratorio, sesiones con su disparador, resolutores, `registrar_evento`, evidencia de BD genérica y las pruebas de ADR-0002 que no necesitan invitaciones ni `crear_laboratorio`              | 0001 cuentas y credenciales; 0002 factores, enlaces y las tablas de P5 y P6; 0003 núcleo de sesión                                      | A9 (desde aquí), A10, parte de A8 |
| **P3b** | `agrega/base-p3b-permisos`    | Reinicio del factor (solo solicitudes y levantamientos), catálogo de permisos y plantilla de los 7 roles, roles, permiso protegido con su último titular, `tiene_permiso`, invitaciones y `aceptar_invitacion`, sello de reconfirmación, contactos de rescate y `crear_laboratorio`; las pruebas de operador e invitaciones de la POC | 0004 solicitudes y levantamientos; 0005 permisos y roles; 0006 invitaciones; 0007 sellos; 0008 contactos de rescate y crear laboratorio | A3, A8, A9                        |
| **P3c** | `agrega/base-p3c-instalacion` | Bitácora de cuenta y su lectura, primer operador, `instalar`, semillas de desarrollo, `docker-compose.yml`, scripts de `package.json`, y los dos caminos desde cero                                                                                                                                                                   | 0009 registro de cuenta; 0010 primer operador                                                                                           | A10 (cierre), A11                 |

Por qué así (y dónde difiere del ejemplo del encargo):

- La evidencia de BD y la cobertura por catálogo (A9, A10) van desde **P3a** porque `AGENTS.md` §4 pide la evidencia en
  **cada** PR con migración; P3c solo la cierra.
- `laboratorios` y `persona_laboratorio` entran en P3a porque el disparador de `sesiones` y `sesion_vigente()` las leen
  (C2 y límite del laboratorio). Roles, invitaciones y permisos esperan a P3b.
- **Ola de revisión:** cada PR tiene su ronda de `revisor-spec` y `revisor-seguridad` antes de abrirse (tope de 3,
  `AGENTS.md` §5). La migración 0003 (P3a) y todo P3b se revisan además con `auditor-fable` como código, con el mismo contexto limpio (Q11).

## 5. Piezas comunes

### 5.1 Ejecutor de migraciones (`db/ejecutor.ts`, `db/migrar.ts`)

- **Formato:** `db/migraciones/NNNN_tema.sql`, cuatro dígitos, minúsculas y guion bajo. Sin `BEGIN`/`COMMIT` dentro: el
  ejecutor envuelve cada archivo en una transacción. No hay migraciones «hacia abajo»: se corrige hacia adelante.
- **Registro:** tabla `labden.migraciones_aplicadas` (`numero int PK`, `nombre text`, `suma_sha256 text`,
  `aplicada_en timestamptz`, `aplicada_por name`), que el propio ejecutor crea si falta, dueña `labden_dueno`, sin
  permisos para nadie más salvo `SELECT` a `labden_respaldo`.
- **Cada corrida:**
  1. toma `pg_advisory_lock` (una sola corrida a la vez) y fija `lock_timeout` (_propuesta:_ 10 s);
  2. lee y valida los archivos: nombres, números consecutivos desde 0001, sin repetidos;
  3. compara la suma de cada migración ya registrada con su archivo: si difiere, **se detiene** (inmutabilidad);
  4. si falta un archivo registrado o aparece uno con número menor que el último aplicado, **se detiene**;
  5. aplica las pendientes **una por transacción**, con su fila de registro en la misma; si falla, deshace esa
     migración y reporta número y nombre, **sin valores**.
- **Cómo corre como `labden_dueno`:** se conecta con `LABDEN_BD_DUENO_URL`. No es superusuario: lo que una migración
  necesite de más (pertenencias, defaults) lo hace `instalar` antes, no la migración.
- **Pruebas sin base** (`pruebas/sin-base/ejecutor.prueba.ts`, corren en cada PR): validación de nombres y números,
  detección de huecos y repetidos, suma estable. **Con base:** 5.4.
- No admite `CREATE INDEX CONCURRENTLY` ni nada fuera de transacción: P3 no lo necesita (tablas vacías). Si una
  migración futura lo pide, se amplía el ejecutor en su PR.

### 5.2 Cuentas de base e instalación (`db/roles.ts`, `db/instalar.ts`)

`instalar` corre en este orden, idempotente (se puede repetir): **1.** roles y esquema (administración); **2.**
migraciones (`labden_dueno`); **3.** primer operador (solo en el camino de instalación real, P3c).

- **Variables de entorno** (validadas con `@labden/config`, `secretoFuerte()`, GEN-150; la corrida no arranca si falta o
  es débil alguna, y no repite los valores): `LABDEN_BD_ADMIN_URL`, `LABDEN_CLAVE_DUENO`, `LABDEN_CLAVE_APP`,
  `LABDEN_CLAVE_AUTH`, `LABDEN_CLAVE_RESPALDO`. Dos cuentas con la misma clave se rechazan.
- **Roles:**

| Cuenta             | `LOGIN`               | Atributos                                                       | Pertenencias                                     |
| ------------------ | --------------------- | --------------------------------------------------------------- | ------------------------------------------------ |
| `labden_dueno`     | sí (solo el ejecutor) | `NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION` | `labden_funciones` con `SET`, sin `INHERIT` (T3) |
| `labden_funciones` | no                    | los mismos                                                      | ninguna                                          |
| `labden_app`       | sí                    | los mismos                                                      | ninguna                                          |
| `labden_auth`      | sí                    | los mismos                                                      | ninguna                                          |
| `labden_respaldo`  | sí                    | los mismos                                                      | ninguna                                          |

`labden_plataforma` llega con ADM. **Las cuentas de procesos automáticos (respaldo, plataforma, instalación) son roles de base de datos y nunca filas de `cuentas`:** no tienen correo, credencial ni sesión posibles, porque `credenciales.persona_id` y `sesiones.persona_id` apuntan a `cuentas` (GEN-023, ACC-007). Por eso `cuentas` **no lleva columna `clase`** (Q15).

- **Base y esquema:** `REVOKE ALL ON DATABASE <la que toque> FROM PUBLIC` y `GRANT CONNECT` a cada cuenta (usa
  `current_database()`, no un nombre fijo); `REVOKE TEMPORARY` y `REVOKE CREATE` a todas las de servicio;
  `REVOKE ALL ON SCHEMA public FROM PUBLIC`; `CREATE SCHEMA labden AUTHORIZATION labden_dueno`;
  `REVOKE ALL ON SCHEMA labden FROM PUBLIC`; `GRANT USAGE` solo a las cinco.
- **Default privileges:** `ALTER DEFAULT PRIVILEGES FOR ROLE labden_funciones REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`,
  y ninguna entrada de `pg_default_acl` que dé permisos a `PUBLIC` ni a una cuenta de servicio (la prueba lo lee).
- **Ajustes por cuenta** (ADR-0002 C6, propuestas que se miden): `labden_app`: `transaction_timeout = '30s'`,
  `idle_in_transaction_session_timeout = '10s'`.
- **Contraseñas sin dejar rastro:** el valor entra como parámetro enlazado de `set_config(..., true)` y un bloque `DO`
  ejecuta `ALTER ROLE ... PASSWORD` con `format('%L', current_setting(...))`. El texto de la sentencia que ve el
  registro no lleva el valor. Prueba: con `log_statement = 'all'` y `log_parameter_max_length = 0`, el registro del
  servidor no contiene ninguna de las contraseñas.
- **Cloud SQL:** no se prueba aquí (ADR-0002 «Pendiente»: cuentas sin `BYPASSRLS`, `FORCE` sobre el dueño, `sha256()` y
  `pg_dump`). Queda anotado para el plan de despliegue.
- **`pg` en dependencias de desarrollo:** `pg` está hoy en `devDependencies` de la raíz. Cómo se empaqueta `instalar`
  para el despliegue lo decide el plan de despliegue; P3 solo lo corre en local y en el CI completo.

### 5.3 Convenciones de funciones y políticas

**Toda función** de `labden`:

- es `SECURITY DEFINER`, dueña `labden_funciones`, con `SET search_path = pg_catalog, pg_temp` y todo objeto
  calificado con `labden.`;
- nace sin `EXECUTE` para `PUBLIC` (default privileges) y con `GRANT EXECUTE` explícito a su lista cerrada;
- obtiene persona, laboratorio y modo **de la sesión** (`app.sesion`, parámetro enlazado, C1), nunca de un argumento.
  **Única excepción:** las funciones de `labden_auth` (y la de instalación), que reciben `p_persona` porque aún no hay
  sesión que la dé (`aceptar_invitacion`, `registrar_evento_cuenta`, `instalar_primer_operador`). Su lista es cerrada y
  la prueba de catálogo la compara con `matriz-esperada.json`;
- `registrar_evento` es otra excepción acotada: recibe `p_sobre_tipo` y `p_sobre_id` (qué se tocó) pero **nunca** persona, laboratorio ni modo. Solo acepta los tipos de `tipos_accion`, y para cada tipo la función comprueba que `p_sobre_id` exista **en el laboratorio de la sesión**; si no, rechaza igual que un recurso inexistente (Q22);
- si escribe, exige `modo = 'normal'` (C7) y estado efectivo `pasado` cuando es del operador (GEN-038);
- lleva su **prueba obligatoria** (ADR-0002, «Antes de tener laboratorio»): sin sesión, sesión de otra persona,
  acompañamiento y sesión `pendiente` no devuelven ni cambian nada ajeno.

**Plantilla de políticas** de toda tabla con `laboratorio_id` (`ENABLE` y `FORCE`, políticas por acción):

- `app_lee`: `SELECT TO labden_app USING (laboratorio_id = (SELECT labden.laboratorio_actual()) [AND condición])`;
- `app_crea`, `app_cambia`, `app_borra`: solo si la aplicación escribe esa tabla; llevan además
  `(SELECT labden.modo_actual()) = 'normal'` (`app_cambia`: `USING` con modo normal, `WITH CHECK` con el laboratorio);
- `funciones_*`: solo las acciones que sus funciones necesitan;
- `respaldo_lee`: `SELECT TO labden_respaldo USING (true)` (C4);
- **ninguna política para `labden_dueno`**: con `FORCE` no ve filas. Si una migración futura necesita datos de
  laboratorio, lleva su política explícita revisada en su PR (ADR-0002).

**Cada migración que crea tablas** empieza, para ellas, con `REVOKE ALL ON <tablas> FROM PUBLIC` explícito y sigue con los `GRANT` mínimos; no se confía solo en los default privileges (Q10). La matriz de permisos lo comprueba.

### 5.4 Pruebas con base: apoyo (`pruebas/con-base/apoyo/`)

- **`base.ts`:** crea una base nueva por archivo de prueba (nombre aleatorio) en el contenedor del arnés, corre
  `instalar` (roles, migraciones) y devuelve conexiones **como cada cuenta real** con su contraseña del entorno de la
  corrida. Para ir más rápido, una base plantilla migrada una sola vez por corrida y `CREATE DATABASE ... TEMPLATE`. Los roles (del clúster) se crean **una sola vez por corrida**; los permisos de base (`CONNECT`, `REVOKE`, esquema) **se reaplican tras cada `CREATE DATABASE ... TEMPLATE`**, porque no viajan con la copia, y las pruebas de cuentas de base se hacen sobre la base clonada, no sobre la plantilla (Q21).
  Dos modos: `desarrollo` (con semillas) e `instalacion` (con primer operador).
- **`conSesion(token, cuenta, fn)`:** abre una transacción, fija `app.sesion` con `set_config($1, ..., true)` como
  parámetro enlazado y corre `fn`. Es el mismo envoltorio que usará P4.
- **`fabricas.ts`:** por cada tabla con `laboratorio_id`, una función que inserta una fila válida de un laboratorio.
  Las fábricas escriben con la conexión de administración (que se salta RLS) **solo para sembrar**; toda aserción se
  hace con las cuentas reales. La cobertura por catálogo falla si una tabla nueva no tiene fábrica.
- **`comprobar.ts`:** `rechaza(promesa, sqlstate)`, `cerosFilas`, `igual`.
- **Cambio al arnés** (`scripts/arnes-aislado.mjs`): además de la URL, exporta `LABDEN_BD_PRUEBA_CONTENEDOR` (nombre del
  contenedor). Hace falta para correr `pg_dump` y leer el registro del servidor, que la POC hacía con `docker exec`.
  Es un cambio pequeño, en un archivo que no es de control, y va en P3a.
- **Tablas de prueba `labden_prueba.ordenes` y `labden_prueba.pagos`:** las crea el apoyo en un esquema aparte (dueño
  `labden_dueno`), con la misma plantilla de políticas. Cubren separación básica, llave compuesta, unicidad por
  laboratorio, solo lectura del acompañamiento y costo. La cobertura por catálogo recorre **los dos esquemas**, así que
  la plantilla también queda probada.
- **Cada `it` empieza con el ID que cubre** (`GEN-100 …`), para el manifiesto de aceptación.
- **Ajustes globales:** toda prueba que cambie el servidor (`ALTER SYSTEM` para el registro de sentencias) termina con `ALTER SYSTEM RESET` y `pg_reload_conf()` en `afterAll`, aunque falle, y una prueba final comprueba que `pg_settings` volvió a su valor (Q21).
- **Nada se omite:** `scripts/sin-omitidas.mjs` falla la corrida si alguna prueba con base se omite (ya existe).

## 6. Mapeo de tablas a migraciones

Convenciones: `uuid` con `uuidv7()`; «global» = sin `laboratorio_id`; «cerrada» = ningún permiso para `labden_app`.
Las cuatro cuentas de servicio que no se nombran no tienen permiso. `respaldo` = `GRANT SELECT` a `labden_respaldo`
(tablas sin RLS) o `respaldo_lee` (tablas con RLS).

### 6.1 Migración 0001: cuentas y credenciales (P3a)

**`cuentas`** (global, RLS `ENABLE` + `FORCE`; GEN-006, GEN-023, GEN-036; ADR-0008 sección 1 y 11):

- columnas: `id uuid PK`, `correo text NOT NULL`, `nombre text NOT NULL`, `activa boolean NOT NULL DEFAULT true`, `creada_en`, `factor_reiniciado_en`,
  `protegido_suspendido_en`, `ultimo_factor_pasado_en` (`timestamptz` nulos);
- `correo` con intercalación explícita `COLLATE "C"` y `CHECK (correo = lower(normalize(btrim(correo), NFC)) AND position('@' in correo) > 1)`, para que ni el `CHECK` ni `UNIQUE (correo)` dependan del `LC_CTYPE` de la base (la POC distinguía mayúsculas). Con `"C"`, `lower()` solo baja las letras ASCII; el resto de la forma Unicode la fija `normalizarCorreo` en TypeScript y un corpus de prueba comprueba que ambos coinciden (Q19); `CHECK (btrim(nombre) <> '')`;
- `activa` es la columna de GEN-036 («solo funciona para cuentas activas»); ADR-0008 sección 11 no la lista, así que es desvío (D-P3-2). P3 no construye ninguna operación que la cambie: el disparador de `sesiones` solo rechaza sesiones de una cuenta no activa;
- políticas: `auth_lee`, `auth_crea`, `auth_cambia` (`TO labden_auth`, sin borrado), `funciones_lee`, `funciones_marca`
  (`UPDATE`), `respaldo_lee`; ninguna para la aplicación;
- permisos: `labden_auth` `SELECT`, `INSERT (correo, nombre)`, `UPDATE (nombre, ultimo_factor_pasado_en)`.
  **No** puede escribir `factor_reiniciado_en` ni `protegido_suspendido_en`. `labden_funciones` `SELECT` y
  `UPDATE (factor_reiniciado_en, protegido_suspendido_en)` (también le da el bloqueo `FOR UPDATE`);
  `labden_app`: nada (T5).

**`credenciales`** (global, sin RLS, cerrada; ADR-0005, ADR-0008 sección 1):

- `persona_id uuid PK FK cuentas`, `hash text NOT NULL CHECK (hash LIKE '$argon2id$%')` (cadena PHC),
  `origen text NOT NULL CHECK (origen IN ('nueva','wl_envuelta'))`, `actualizada_en`;
- sin disparador de clase: GEN-023 se cumple porque las cuentas de procesos no son filas de `cuentas` (5.2);
- permisos: `labden_auth` `SELECT`, `INSERT`, `UPDATE (hash, origen, actualizada_en)`; sin `DELETE`.

**`operadores`** (global, sin RLS, cerrada; GEN-011, ADR-0002):

- `persona_id uuid PK FK cuentas`, `creado_en`;
- disparadores: una cuenta con relación en algún laboratorio no puede ser operador, y un operador no puede tener relación (ACC-006). Cada uno **bloquea primero la fila de la cuenta** (`SELECT … FOR UPDATE`), para que dos transacciones cruzadas (una la hace operador, otra le da relación) no dejen a una persona con las dos condiciones (Q20). **Nota:** el cuerpo del disparador de `operadores` (0001) lee `persona_laboratorio`, que nace en 0003; PL/pgSQL no lo comprueba al crearlo y nadie inserta en `operadores` antes de 0003, pero su prueba corre desde 0003 (Q25);
- permisos: solo `labden_funciones` `SELECT` e `INSERT` (la función de instalación, P3c). `labden_auth` **no** la ve
  (ADR-0002: no ve quién es operador).

### 6.2 Migración 0002: factores, enlaces y tablas de P5 y P6 (P3a)

Globales, sin RLS, cerradas para la aplicación (ADR-0002 las nombra en su lista cerrada; ADR-0008 sección 11).

**`factores_totp`**: `id`, `cuenta_id FK`, `secreto_cifrado bytea NOT NULL`, `version_llave smallint NOT NULL`,
`creado_en`, `confirmado_en` (nulo), `ultimo_paso bigint` (nulo); índice `(cuenta_id)`.

- permisos: `labden_auth` `SELECT`, `INSERT (cuenta_id, secreto_cifrado, version_llave)`, `UPDATE (ultimo_paso)`,
  `DELETE`. **No** escribe `confirmado_en`: lo escribe una función de P6 (consume la concesión de alta). `labden_funciones`
  `SELECT`, `UPDATE (confirmado_en)`, `DELETE`.

**`llaves_acceso`**: `id`, `cuenta_id FK`, `credencial_id bytea NOT NULL UNIQUE`, `llave_publica bytea NOT NULL`,
`contador bigint NOT NULL DEFAULT 0`, `transportes text[]`, `creado_en`, `confirmado_en` (nulo).

- **`confirmado_en` es una columna que ADR-0008 sección 11 no lista y la sección 2.1 necesita** (desvío, D-P3-2): «tener factor» es tener uno confirmado, y la excepción del alta compara con la transacción que lo confirmó. Mismos permisos que arriba.
- **Matriz explícita de `contador`:** `labden_auth` solo puede `UPDATE (contador)`, y un disparador exige que crezca (el contador de una llave nunca baja). `credencial_id`, `llave_publica` y `cuenta_id` no cambian jamás. Cada columna con permiso aparece por nombre en `matriz-esperada.json` (Q23).

**`enlaces`**: `id`, `hash bytea NOT NULL UNIQUE CHECK (length(hash) = 32)`, `tipo text NOT NULL`, `cuenta_id FK`,
`cadena_id uuid` (nulo), `vence timestamptz NOT NULL`, `usado_en` (nulo), `creado_en timestamptz NOT NULL DEFAULT clock_timestamp()` (lo pone la base; `labden_auth` no lo escribe).

- `tipo IN ('recuperacion','acc033_primero','acc033','primera_alta')` (propuesta; `acc033_primero` sale del SQL de
  ADR-0008 sección 4);
- `CHECK (tipo IN ('recuperacion','acc033_primero') OR cadena_id IS NOT NULL)` y
  `CHECK (tipo <> 'acc033_primero' OR usado_en IS NULL OR cadena_id IS NOT NULL)`;
- `CHECK (vence <= creado_en + interval '15 minutes')` (GEN-036; vale para todo tipo de enlace de esta tabla, ADR-0008 sección 4) y un disparador que impide que `usado_en` vuelva a nulo o cambie una vez puesto (uso único; Q17);
- índice `(cuenta_id, tipo)`; permisos: `labden_auth` `SELECT`, `INSERT (hash, tipo, cuenta_id, cadena_id, vence)` y `UPDATE (usado_en, cadena_id)`: **ya no puede alargar `vence`** (quitado de la lista anterior).
- Las invitaciones **no** van aquí (ADR-0008 sección 4).

**Las cuatro tablas de P5 y P6** (T8; globales, sin RLS, cerradas; columnas de ADR-0008 sección 11, con nombres propuestos que P5 y P6 pueden ampliar con una migración nueva):

- **`intentos`:** `accion text NOT NULL`, `tipo_clave text NOT NULL` (`'identificador'`, `'origen'`, `'sesion'`), `clave_hash bytea NOT NULL`, `fallos integer NOT NULL DEFAULT 0`, `espera_hasta timestamptz`, `vence timestamptz NOT NULL`; `PRIMARY KEY (accion, tipo_clave, clave_hash)`; índice por `vence` (ADR-0008 sección 3 y 11);
- **`retos_webauthn`:** `id`, `reto_hash bytea NOT NULL UNIQUE`, `sesion_token_hash bytea NOT NULL` (llave a `sesiones`, `ON DELETE CASCADE`; la llave se agrega en 0003, cuando nace `sesiones`: una tabla de 0002 no puede apuntar a una que aún no existe), `proposito text NOT NULL`, `vence timestamptz NOT NULL`, `usado_en`;
- **`codigos_respaldo`:** `id`, `cuenta_id FK`, `hash bytea NOT NULL`, `usado_en`, `creado_en`; índice `(cuenta_id)`;
- **`concesiones_alta`:** `id`, `cuenta_id FK`, `cadena_id uuid NOT NULL`, `vence timestamptz NOT NULL`, `usada_en`, `creada_en`; índice `(cuenta_id, cadena_id)`;
- **privilegios:** `REVOKE ALL ... FROM PUBLIC`, ningún `GRANT` a `labden_app` ni a `labden_auth` (solo `respaldo_lee` para `labden_respaldo`). La matriz de permisos lo exige; P5 y P6 los abren con su migración y su prueba.

**Función auxiliar** `labden.tiene_factor(p_persona uuid)` (interna): hay un `factores_totp` o `llaves_acceso` con
`confirmado_en` no nulo (ADR-0008 sección 2, «tener factor»; los códigos de respaldo no cuentan).

### 6.3 Migración 0003: núcleo de sesión (P3a)

**`laboratorios`** (global, RLS `ENABLE` + `FORCE`; GEN-100, GEN-037, LAB-010, LAB-011, LAB-014, LAB-020 a LAB-022):

- columnas: `id`, `nombre text NOT NULL` (sin `UNIQUE`: LAB-011), `zona_horaria text NOT NULL`,
  `limite_sin_uso interval`, `limite_maximo interval` (nulos = el de la plataforma), `creado_en`,
  `creado_por uuid FK cuentas` (el operador; la aplicación no lo lee);
- `CHECK (limite_sin_uso BETWEEN interval '10 minutes' AND interval '30 minutes')` y
  `CHECK (limite_maximo BETWEEN interval '1 hour' AND interval '12 hours')`: el mínimo y el tope como restricción de la
  tabla, no solo como 422 de la API (SPEC de LAB 8b.1, D-LAB-7);
- disparador: `zona_horaria` debe existir en `pg_timezone_names` (no basta `AT TIME ZONE`, que acepta abreviaturas POSIX como `'XYZ5'`), LAB-014 (Q8);
- políticas: `app_lee` (`id = laboratorio_actual()`), `funciones_lee`, `funciones_crea` (INSERT), `respaldo_lee`;
- permisos: `labden_app` `SELECT (id, nombre, zona_horaria, limite_sin_uso, limite_maximo)`, **sin** escritura
  (cambiar nombre, zona o límite va por función o por permiso de columna que añade P7, con su política);
  `labden_funciones` `SELECT`, `INSERT`.

**`persona_laboratorio`** (RLS `ENABLE` + `FORCE`; GEN-006, ACC-001, ACC-003, ACC-053, D-ACC-16):

- columnas: `laboratorio_id FK`, `id uuid`, `persona_id FK cuentas NOT NULL` (con `id uuid` propio de la relación, que ADR-0002 no lista: desvío, D-P3-2), `tipo text NOT NULL`
  (`'personal'`, `'portal'`), `estado text NOT NULL DEFAULT 'activa'` (`'activa'`, `'suspendida'`, `'baja'`),
  `nombre text NOT NULL`, `contacto_trabajo text`, `creada_en`, `estado_cambiado_en`;
- `PRIMARY KEY (laboratorio_id, id)`, `UNIQUE (laboratorio_id, persona_id)` (una relación por persona y laboratorio,
  en cualquier estado), `UNIQUE (laboratorio_id, id, tipo)` (para las llaves compuestas que exigen `'personal'`);
  índice `(persona_id)`;
- disparador: `persona_id`, `laboratorio_id`, `tipo` y `id` no cambian nunca (ACC-050); un operador no puede tener relación (ACC-006), tras bloquear la fila de la cuenta con `FOR UPDATE` (el mismo bloqueo que `operadores`, Q20);
- políticas: `app_lee` solo de **su propia fila** (`id = relacion_actual()`); P8 la amplía por permiso;
  `funciones_lee`, `funciones_crea`, `funciones_cambia`; `respaldo_lee`;
- permisos: `labden_app` `SELECT (laboratorio_id, id, tipo, estado, nombre, contacto_trabajo)` (no `persona_id`);
  `labden_funciones` `SELECT`, `INSERT`, `UPDATE`. La baja, la suspensión y el último titular (6.5) se imponen en P3b.

**`tipos_accion`** (global, sin RLS, cerrada; AUD-001, AUD-005, AUD-023): `codigo text PK`,
`reservado_a_base boolean NOT NULL DEFAULT false`, `claves_permitidas text[] NOT NULL DEFAULT '{}'`, `descripcion`.
Lista cerrada de tipos de bitácora; **cada migración que agrega una acción la siembra en su propia migración** y trae su
prueba. P3a siembra los reservados a la base: `acompanamiento_inicio`, `acompanamiento_renovacion`,
`acompanamiento_fin`, `sesion_laboratorio_elegida` (propuesta de nombres, ACC-080).

**`bitacora`** (RLS `ENABLE` + `FORCE`; GEN-120, GEN-121, AUD-001 a AUD-005, AUD-012):

- columnas: `laboratorio_id FK NOT NULL`, `id uuid`, `creada_en timestamptz NOT NULL DEFAULT clock_timestamp()` (la
  pone la base), `autor_persona_id uuid NOT NULL FK cuentas` (nunca sale a la API), `autor_relacion_id uuid` (nulo para
  el operador; llave compuesta a `persona_laboratorio`), `es_operador boolean NOT NULL` (lo pone la base, AUD-033),
  `modo text NOT NULL`, `accion text NOT NULL FK tipos_accion`, `sobre_tipo text`, `sobre_id uuid` (para invitaciones, la
  invitación y no la cuenta, AUD-021), `detalle jsonb NOT NULL DEFAULT '{}'`;
- `PRIMARY KEY (laboratorio_id, id)`; sin llave foránea con borrado en cascada hacia ella ni desde ella (AUD-003);
- `detalle`: un disparador exige que sus claves estén en `tipos_accion.claves_permitidas` (lista cerrada, sin correos,
  tokens ni IP, AUD-005; los valores personales se registran como «cambió»);
- disparadores `BEFORE UPDATE`, `BEFORE DELETE` y `BEFORE TRUNCATE` que lanzan error, y `REVOKE` de esos privilegios a
  todas las cuentas, el dueño incluido (AUD-003);
- índices para la consulta de P9 (SPEC de AUD 7c.4): `(laboratorio_id, creada_en DESC, id DESC)`,
  `(laboratorio_id, autor_relacion_id, creada_en)`, `(laboratorio_id, sobre_id)`, `(laboratorio_id, accion, creada_en)`;
- políticas: **en P3a la bitácora nace sin `app_lee`**: nadie de la aplicación puede leerla hasta que exista `tiene_permiso`. P3b agrega `app_lee` ya atada a `tiene_permiso('consultar_bitacora')`, con una migración nueva que no borra políticas fusionadas (Q2). **Ninguna de escritura para la aplicación** (T12); `funciones_registra` (INSERT), `funciones_lee`, `respaldo_lee`;
- permisos: **en P3a, `labden_app` no tiene ningún privilegio sobre `bitacora`**; las aserciones de P3a leen la bitácora con `labden_respaldo`. P3b le da `SELECT (laboratorio_id, id, creada_en, autor_relacion_id, es_operador, modo, accion, sobre_tipo, sobre_id, detalle)`. Sin escritura directa nunca.

**`sesiones`** (global, sin RLS, cerrada para la aplicación; ADR-0002, ADR-0005, ADR-0008 2.1, 2.4 y 11):

- columnas de ADR-0002: `token_hash bytea PK CHECK (length = 32)`, `persona_id FK`, `laboratorio_id FK` (nulo hasta
  elegir), `modo` (`'normal'`, `'acompanamiento'`), `modo_vence`, `autenticada_en`, `ultimo_uso`, `retirada_en`, `vence`;
- columnas de ADR-0008: `estado_factor` (`'pendiente'`, `'sin_factor'`, `'pasado'`), `factor_pasado_en`, `creada_en`,
  `renovada_de bytea FK sesiones ON DELETE SET NULL`, `cadena_id uuid NOT NULL`, `intentos_factor integer NOT NULL
DEFAULT 0`, `agente_usuario text` (resumido, sin IP; para la lista de sesiones, D-0008-1);
- `CHECK ((estado_factor = 'pasado') = (factor_pasado_en IS NOT NULL))`;
  `CHECK (estado_factor <> 'pendiente' OR (laboratorio_id IS NULL AND modo = 'normal'))`;
  `CHECK (intentos_factor = 0 OR estado_factor = 'pendiente')`;
- índices: `(persona_id)`, `(cadena_id)`, `(renovada_de)`, `(vence)`;
- **disparador `validar_sesion`:** todo lo de ADR-0002 (no cambia persona, modo, laboratorio ni `autenticada_en`; `vence`
  no crece ni pasa de 12 h ni del límite del laboratorio; no se des-retira; sin futuro) **más** ADR-0008 2.1:
  - `estado_factor`, `factor_pasado_en`, `cadena_id`, `renovada_de` y `creada_en` no cambian (sesión nueva = otra fila), **con una sola excepción:** `renovada_de` puede pasar de un valor a nulo **sin ningún otro cambio en la fila**, que es lo que hace `ON DELETE SET NULL` cuando se borra la fila anterior (cerrar sesión, limpieza). El disparador compara `OLD` y `NEW` columna por columna y solo admite ese cambio; la fila nueva conserva su estado y su `cadena_id` (Q6);
  - al **insertar**, valida el estado contra la base y no confía en lo que manda `labden_auth`: `pendiente` solo si la
    persona tiene factor; `sin_factor` solo si no lo tiene; `pasado` solo con `renovada_de` a una `pendiente` vigente de
    la misma persona (el disparador pone `factor_pasado_en := clock_timestamp()` tras bloquear la cuenta) o a una
    `pasado` **efectiva** (copia su `factor_pasado_en`); una `pasado` anterior a `factor_reiniciado_en` se rechaza
    (comparación con `IS NULL OR >=`, para que un nulo nunca dé un `pasado` por error);
  - toda fila con `renovada_de` tiene la misma persona, `autenticada_en` y `cadena_id` que la anterior;
  - **la fila de `renovada_de` debe estar vigente al insertar, en los tres estados** (`pendiente`, `sin_factor`, `pasado`): no vencida, dentro del límite de inactividad, y no retirada salvo dentro de la gracia de 30 s. Sin esto, un identificador vencido o retirado se «resucitaría» hacia `pasado` (Q7);
  - **excepción del alta** (2.1): `pasado` desde una `sin_factor` efectiva solo si la persona tiene un factor con
    `confirmado_en = transaction_timestamp()` (igual a `now()`; nunca `clock_timestamp()`): un factor confirmado en **otra** transacción, aunque haya sido un instante antes, no sirve (P6 escribe esa confirmación; Q5);
  - el **acompañamiento** exige `pasado` efectivo y operador (ADR-0002, ADR-0008 2.2);
  - **bloqueo y carrera:** antes de validar, `SELECT … FROM cuentas … FOR UPDATE` sobre la cuenta (literal, como ADR-0008 2.1), el mismo
    bloqueo que tomará el reinicio de P6, y la verificación de «sigue teniendo factor» ya con el bloqueo;
  - **filas `pendiente`:** `vence` no pasa de 10 minutos desde `creada_en` (_propuesta_); como máximo **5 vivas por
    cuenta** (la sexta se rechaza y no expulsa a la del dueño; se cuenta bajo el mismo bloqueo); sin laboratorio;
  - **cuenta no activa:** no recibe sesión (GEN-036); las cuentas de procesos no son filas de `cuentas` y por eso no pueden tener sesión (GEN-023, 5.2);
  - **límite del laboratorio** (LAB-020, LAB-021): recorta `vence` con `limite_maximo` en cada escritura; el límite de
    inactividad lo aplica `sesion_vigente()` en cada consulta (abajo);
- **disparador `registrar_sesion`** (`AFTER INSERT OR UPDATE OR DELETE`): escribe el rastro en `registro_sesiones` al
  insertar y, para el acompañamiento, inicio, renovación (`modo_vence` cambia) y fin en la bitácora **con el vencimiento
  en el detalle** (D-AUD-11); si no se puede escribir, la sesión no se crea ni se renueva (GEN-110). Una fila normal
  nueva con laboratorio y sin `renovada_de`, o con laboratorio distinto del de la anterior, escribe
  `sesion_laboratorio_elegida` (AUD-021: renovar el identificador no es elegir laboratorio). (Al implementar, el rastro
  también se escribe al cambiar y al borrar, y la renovación de un acompañamiento vencido es inicio: ver §20.);
- permisos: `labden_auth` `SELECT`, `INSERT` (sin `ultimo_uso` ni `creada_en`), `UPDATE (vence, modo_vence, retirada_en,
intentos_factor)`, `DELETE`. `labden_funciones` `SELECT`, `UPDATE (ultimo_uso)`. Cerrar sesión **borra la fila**
  (ADR-0005); `retirada_en` es solo de la renovación (A1).

**`registro_sesiones`** (global, sin RLS, cerrada): `id`, `persona_id`, `laboratorio_id`, `modo`, `estado_factor`,
`creada_en`. Solo de agregar: disparadores contra `UPDATE`, `DELETE` y `TRUNCATE`. `labden_auth` **no** lo lee ni lo
borra (ADR-0002, ronda 3). `labden_funciones` `INSERT`. (Al implementar suma `operacion`: `alta`, `cambio`, `baja`; ver
§20.)

### 6.4 Migraciones 0004 a 0008 (P3b)

**0004, `solicitudes_reinicio_factor`** (RLS `ENABLE` + `FORCE`; ACC-032, D-ACC-19, ADR-0008 2.3):

- `laboratorio_id`, `id`, `relacion_id` (llave compuesta a `persona_laboratorio`), `creada_en`, `atendida_en`,
  `cancelada_en`; índice único parcial `(laboratorio_id, relacion_id) WHERE atendida_en IS NULL AND cancelada_en IS
NULL` (una abierta por persona y laboratorio);
- una solicitud «abierta» es la que no se cerró, tiene menos de 72 horas y es posterior a
  `cuentas.ultimo_factor_pasado_en`. La función que registra cierra primero las vencidas o superadas (las marca
  canceladas) y luego crea; así el índice no retiene una solicitud que ya no cuenta;
- sin permisos para la aplicación ni para `labden_auth` (solo por funciones); `labden_funciones` todo;
  `respaldo_lee`.

**0004, `levantamientos_suspension`** (RLS; ACC-034, ADR-0008 2.8): `laboratorio_id`, `id`, `relacion_id` (el titular
cuyo permiso protegido se levanta), `levantado_por_relacion_id`, `levantado_en timestamptz DEFAULT clock_timestamp()`.
La escribe una función de P6 o P8 con sello; P3b solo crea la tabla y la lee desde `tiene_permiso`. Sin permisos para
la aplicación.

**0005, permisos y roles** (GEN-012 a GEN-020, GEN-013, ACC-042 a ACC-047, ACC-071):

- **`permisos`** (global, sin RLS, cerrada): `codigo text PK`, `descripcion`, `modulo`,
  `exige_segundo_factor boolean NOT NULL`, `asignable_a_rol boolean NOT NULL DEFAULT true`,
  `UNIQUE (codigo, asignable_a_rol)`. Catálogo de partida (propuesta de nombres; los nombres de los permisos de otros
  módulos los agrega cada módulo): `configurar_laboratorio`, `gestionar_equipo`, `gestionar_clientes_portal`,
  `consultar_bitacora` (ACC-044, D-AUD-1) y `administrar_accesos` (el permiso protegido de GEN-020; `asignable_a_rol =
false`; `exige_segundo_factor = true`, GEN-038). El operador no entra en el catálogo.
- **`plantilla_roles`** (`clave PK`, `nombre`, `orden`) y **`plantilla_roles_permisos`** (`clave`, `permiso_codigo`,
  con llave compuesta a `permisos (codigo, true)`): los 7 roles de GEN-013, dato de instalación. Contenido de partida,
  **solo con permisos que existen hoy**: Administrador (todos los asignables); Gerente (`configurar_laboratorio`,
  `gestionar_equipo`, `gestionar_clientes_portal`); Recepción y Recepción y aprobación (`gestionar_clientes_portal`);
  Producción, Ver finanzas y Contabilidad **nacen sin permisos**: sus permisos los trae el módulo que los define.
- **Cada fila de `plantilla_roles_permisos` lleva en la migración un comentario con su fuente** (Q4). Fuentes de las filas de partida: **Administrador**, todo lo asignable: fila `lab_admin` («todas») de la tabla 7.2.1 de WL (`docs/specs/minado/transversal-web-labden-2026-12-10.md`) y ACC-044; **`consultar_bitacora`** para Administrador: D-AUD-1 (SPEC de AUD); **Gerente**: `configurar_laboratorio` (SPEC-LABORATORIO, líneas 44-45, y fila `manage_team` de 7.2.1), `gestionar_equipo` (`manage_team`, «gestionar el equipo», ACC-044) y `gestionar_clientes_portal` (`manage_team`, «gestionar dentistas», ACC-044); **Recepción**: `gestionar_clientes_portal` (fila `recepcion`, «gestionar dentistas», ACC-044); **Recepción y aprobación**: `gestionar_clientes_portal` (D-ACC-4, decidido por David, y ACC-044). **Los tres roles sin permisos** (Producción, Ver finanzas, Contabilidad) siguen la regla de LAB-003: los fija la SPEC de cada módulo. **Lo que el PR no pueda citar nace sin permiso** y se lista para una fila de `docs/PREGUNTAS-CLIENTE.md` (la escribe quien implemente, no este plan). Hoy **no hay ninguna fila sin cita** en la lista de partida; el titular recibe `administrar_accesos` y `consultar_bitacora` por GEN-020 y D-AUD-1, no por un rol, y los dos exigen el segundo factor pasado (D-P3-5).
  Consecuencia en la sección 16 (D-P3-1).
- **`roles`** (RLS): `laboratorio_id`, `id`, `nombre`, `clave_partida text FK plantilla_roles` (nulo si lo creó el
  laboratorio), `creado_en`; `PRIMARY KEY (laboratorio_id, id)`. Sin `UNIQUE` sobre el nombre: la SPEC no lo pide.
- **`roles_permisos`** (RLS): `(laboratorio_id, rol_id, permiso_codigo)` PK; llave compuesta `(laboratorio_id, rol_id)`
  a `roles`; `asignable boolean NOT NULL DEFAULT true CHECK (asignable)` y llave `(permiso_codigo, asignable)` a
  `permisos`. **Ningún rol puede contener el permiso protegido, impuesto por una llave foránea** (ACC-043).
- **`roles_personas`** (RLS): `(laboratorio_id, relacion_id, rol_id)` PK; llaves compuestas a `persona_laboratorio
(laboratorio_id, id, tipo)` con `tipo CHECK = 'personal'` (el portal nunca recibe un rol, ACC-071) y a `roles`.
- **`permiso_protegido`** (RLS): `(laboratorio_id, relacion_id)` PK, `tipo CHECK = 'personal'` con la misma llave
  (ACC-047: solo personal interno), `otorgado_en timestamptz NOT NULL DEFAULT clock_timestamp()`,
  `origen CHECK IN ('invitacion','titular')` (el rescate agrega el suyo con ADM).
- **Políticas:** las cuatro tablas con RLS llevan `funciones_*` y `respaldo_lee`; la aplicación **no tiene permiso
  alguno** sobre ellas en P3b (los permisos se consultan con `tiene_permiso` y `mis_permisos`; P8 abre la lectura de la
  gestión). Prueba A3 sobre las cuatro.
- **Último titular y último portador** (ACC-047, GEN-020, recomendación adoptada del plan 5b): disparadores en
  `permiso_protegido` (`DELETE`) y en `persona_laboratorio` (`UPDATE` de `estado`) que, bajo `pg_advisory_xact_lock`
  del laboratorio, cuentan los titulares **con relación activa** que quedarían y rechazan si quedan cero, **salvo** el
  laboratorio que aún no tuvo titular (LAB-006: nace sin titular hasta que el dueño acepta). Dos transacciones que
  quitan a los dos únicos titulares: una falla (prueba con dos conexiones). **El último portador de cualquier permiso**
  (ACC-049) lo impone P8 con el mismo patrón sobre `roles_permisos` y `roles_personas`: P3b solo deja las tablas aptas.

**0006, `invitaciones`** (RLS; GEN-031, ACC-050 a ACC-052, ACC-070, ACC-071, LAB-004, LAB-005):

- `laboratorio_id`, `id`, `token_hash bytea NOT NULL CHECK (length = 32)` (el token de 256 bits, guardado como `sha256`
  de su cadena base64url, ADR-0008 sección 4), `correo text NOT NULL` (mismo `CHECK` de normalización),
  `tipo_relacion CHECK IN ('personal','portal')`, `roles_propuestos uuid[] NOT NULL DEFAULT '{}'`,
  `otorga_protegido boolean NOT NULL DEFAULT false`, `origen CHECK IN ('operador','titular')`,
  `invitada_por_relacion_id` (nulo si la hizo el operador; llave compuesta), `vence timestamptz NOT NULL`,
  `estado CHECK IN ('pendiente','aceptada','revocada','reemplazada')`, `relacion_id` y `aceptada_en` (al aceptar), `creada_en`;
- `PRIMARY KEY (laboratorio_id, id)`; **`UNIQUE (laboratorio_id, token_hash)`** más un índice **no único** sobre
  `token_hash` solo para buscar al aceptar (ninguna `UNIQUE` sin `laboratorio_id`, A9; el token de 256 bits generado por
  el servidor no choca);
  `UNIQUE (laboratorio_id, correo) WHERE estado = 'pendiente'` (reenviar invalida la anterior, ACC-052);
- `CHECK (vence <= creada_en + interval '72 hours')` (GEN-031);
- `CHECK (tipo_relacion <> 'portal' OR (roles_propuestos = '{}' AND NOT otorga_protegido))` (ACC-070, ACC-071, impuesto por
  la base); `CHECK (NOT otorga_protegido OR origen = 'operador')`; `CHECK (estado <> 'aceptada' OR relacion_id IS NOT NULL)`;
- la aplicación **no tiene permiso**; la lectura y la revocación van por funciones o por columnas sin `token_hash`,
  `estado`, `tipo` ni `correo` (SPEC de ACC 8c.1), y las abre P8; `funciones` todo; `respaldo_lee`.

**0007, sellos de reconfirmación** (A3, A4, GEN-039; ADR-0004, ADR-0008 sección 7):

- **`operaciones_criticas`** (global, cerrada): `codigo text PK`, `descripcion`, `destino_obligatorio boolean`. P3b
  siembra `crear_laboratorio`; cada PR que agrega una acción crítica agrega la suya (GEN-039, lista cerrada).
- **`sellos_reconfirmacion`** (global, RLS `ENABLE` + `FORCE`, **A3**): `id`, `token_hash bytea FK sesiones ON DELETE
CASCADE` (la sesión que reconfirmó), `operacion FK operaciones_criticas`, `destino bytea` (hash `sha256`, nulo si no aplica: lo que la persona vio al reconfirmar), `creado_en`, `vence timestamptz NOT NULL`, `usado_en` (nulo).
  Disparador `BEFORE INSERT`: la sesión existe y no es `pendiente`, `vence <= now() + 5 minutos` (_propuesta_).
- políticas: `auth_crea` e `auth_lee` (`labden_auth`), `funciones_lee` y `funciones_consume` (`UPDATE (usado_en)`),
  `respaldo_lee`; la aplicación no tiene nada. Permisos: `labden_auth` `SELECT`, `INSERT (token_hash, operacion,
destino, vence)`.

**0008, contactos de rescate y `crear_laboratorio`** (LAB-001 a LAB-007, LAB-013; ADR-0002 pieza 5):

- **`contactos_rescate`** (RLS): `laboratorio_id PK FK`, `correo text NOT NULL` (normalizado), `telefono text NOT NULL`,
  `actualizado_en`. Fuera de la fila que la aplicación puede leer (SPEC de LAB 4); sin permisos para ella (LAB-R04);
  solo funciones.
- La función `crear_laboratorio` (sección 7) y la comparación `correos_equivalentes` (sección 7).

### 6.5 Migraciones 0009 y 0010 (P3c)

**0009, `eventos_cuenta` y `bitacora_cuentas`** (ACC-081, AUD-002, AUD-003, AUD-040, AUD-041, SPEC de AUD 7c.1):

- **`eventos_cuenta`** (global, cerrada): `codigo text PK`. Lista cerrada de eventos de cuenta (entrar, salir, intento
  fallido, recuperar, cambio de contraseña propia, alta o cambio del segundo factor, uso de enlace, cierre de todas
  las sesiones por reutilización). Los que P3c siembra son los de las funciones que P3c prueba; P5 y P6 agregan los
  suyos en su migración.
- **`bitacora_cuentas`** (global, RLS `ENABLE` + `FORCE`): `id uuid`, `persona_id uuid NOT NULL FK cuentas`,
  `creada_en timestamptz NOT NULL DEFAULT clock_timestamp()`, `evento text NOT NULL FK eventos_cuenta`. **Sin columnas de
  IP, dispositivo ni lugar** (AUD-041, D-AUD-9). Mismos disparadores contra `UPDATE`, `DELETE` y `TRUNCATE`, sin cascadas.
  Índice `(persona_id, creada_en DESC, id DESC)`.
- políticas: `funciones_registra` (INSERT), `funciones_lee`, `respaldo_lee`; **ningún permiso** para la aplicación ni
  para `labden_auth` (solo por funciones).

**0010, `instalar_primer_operador`:** una función (sección 7) y su `GRANT EXECUTE` a `labden_dueno`. Sin tablas.

## 7. Funciones de `labden_funciones`

Todas cumplen 5.3. «Ejecuta» es el `GRANT EXECUTE`; el resto no lo tiene. Toda una prueba obligatoria (sin sesión,
sesión ajena, acompañamiento, `pendiente`) más la propia.

### 7.1 Resolutores y de sesión (P3a)

| Función                                                           | Ejecuta                            | Devuelve y de dónde sale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Prueba propia                                                                                                                                                      |
| ----------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sesion_vigente()`                                                | solo `labden_funciones`            | `persona_id`, `laboratorio_id`, `modo`, `estado_efectivo`, `cadena_id`, `autenticada_en` de la sesión de `app.sesion`. **Nunca devuelve una `pendiente`, ni una `sin_factor` de una cuenta que ya tiene factor confirmado** (la sesión de antes del alta deja de valer; hay que abrir otra; Q16). Aplica: `vence` recortado por `limite_maximo`, inactividad `least(30 min, limite_sin_uso)`, retiro con gracia de 30 s (_propuesta_), relación activa en cada consulta (C2), operador y `modo_vence` en acompañamiento, cuenta activa. `estado_efectivo` degrada a `sin_factor` una `pasado` anterior a `factor_reiniciado_en`; el acompañamiento exige `pasado` efectivo. `STABLE` | una por cada regla; baja corta al instante (C2); endurecer el límite corta una sesión abierta en su siguiente consulta, **sin pasar por `tocar_sesion`** (LAB-021) |
| `sesion_pendiente()`                                              | `labden_auth` y `labden_funciones` | solo filas `pendiente` (ADR-0008 2.2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | una `pasado` o `sin_factor` no se resuelve por aquí                                                                                                                |
| `sesion_vigente_para_alta()`                                      | `labden_auth`                      | sesión no `pendiente` con `estado_efectivo` y `cadena_id`, para el canje de enlaces atados (ADR-0008 sección 4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | un token ajeno o vencido devuelve vacío                                                                                                                            |
| `sesion_actual()`                                                 | solo `labden_funciones`            | envoltorio de `sesion_vigente()` (nombre de la POC y de ADR-0002)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |                                                                                                                                                                    |
| `laboratorio_actual()`, `modo_actual()`                           | `labden_app`                       | de `sesion_vigente()`; vacío sin sesión válida (falla cerrada, GEN-045)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | token vacío, inventado, vencido, retirado, de otra persona                                                                                                         |
| `relacion_actual()`                                               | `labden_app`                       | `persona_laboratorio.id` de la persona en el laboratorio de la sesión; nulo en acompañamiento                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | el operador no tiene                                                                                                                                               |
| `mis_laboratorios()`                                              | `labden_app`                       | `(laboratorio_id, nombre)` de las relaciones **activas** de la persona de la sesión; sin argumento (B3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | con la sesión de Ana no se descubre que Dora trabaja con otro laboratorio (GEN-006)                                                                                |
| `tocar_sesion()`                                                  | `labden_app`                       | mueve `ultimo_uso` de la sesión vigente; usa `limite_sin_uso`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | no escribe «renovación» en la bitácora                                                                                                                             |
| `registrar_evento(p_accion, p_sobre_tipo, p_sobre_id, p_detalle)` | `labden_app`                       | inserta en `bitacora` con persona, laboratorio, modo y `es_operador` de la sesión y la hora de la base; rechaza tipos reservados, claves fuera de la lista y sesión sin laboratorio (T12, AUD-001); en acompañamiento escribe (ADR-0002)                                                                                                                                                                                                                                                                                                                                                                                                                                             | forjar hora, persona o modo no sirve; un tipo reservado se rechaza                                                                                                 |
| `escribir_bitacora(...)`                                          | nadie (interna)                    | la usan los disparadores y las funciones de 7.2, con laboratorio y persona **de la fila sobre la que operan** (sesión, invitación), nunca de un argumento externo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |                                                                                                                                                                    |
| `validar_sesion`, `registrar_sesion` y los demás disparadores     | nadie                              | 6.3                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | las pruebas del estado del factor (8.2)                                                                                                                            |

### 7.2 Permisos, invitaciones, laboratorios (P3b)

| Función                                                                                                                      | Ejecuta                             | Qué hace y de dónde sale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Prueba propia                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tiene_permiso(p_codigo text)`                                                                                               | `labden_app`                        | `boolean`. Persona y laboratorio de la sesión; solo modo normal y relación `personal` activa. Permiso = unión de los roles de la persona **más** `administrar_accesos` si es titular y `consultar_bitacora` si lo es (D-AUD-1). **Si el permiso `exige_segundo_factor`, es el protegido o llega por ser titular, exige estado efectivo `pasado`** (A8, ACC-030, D-P3-5). **Suspensión de ACC-034:** el protegido no vale si `cuentas.protegido_suspendido_en` existe, `otorgado_en` es anterior y no hay un levantamiento posterior en ese laboratorio (ADR-0008 2.8). Código desconocido: `false`                                                                                                                                                                                                                             | **A8 por la ruta real:** un permiso que exige factor, dado después de entrar, no se usa sin pasarlo; `sin_factor` y portal no lo usan; operador y acompañamiento: `false`; los casos de dos reinicios seguidos y de un permiso otorgado después del reinicio                |
| `mis_permisos()`                                                                                                             | `labden_app`                        | los códigos efectivos de la sesión (mismo cálculo)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | igual que arriba                                                                                                                                                                                                                                                            |
| `aceptar_invitacion(p_token_hash bytea, p_persona uuid)`                                                                     | `labden_auth`                       | `uuid` del laboratorio. Busca por el hash que recibe (lo calcula el servicio; la base nunca ve el token, T13), bloquea la fila, exige: pendiente, vigente, correo igual al de la cuenta (comparación normalizada), `p_persona` no operador y sin relación previa con el laboratorio (D-ACC-16). Marca `aceptada`, crea la relación (copia el nombre de la cuenta, ACC-003; el tipo lo fija la invitación), asigna los roles propuestos y, si `otorga_protegido`, el permiso protegido (GEN-020 a). **Al aceptar vuelve a comprobar** a quien invitó: ya no puede dar esos roles o perdió el permiso protegido, no se acepta (D-ACC-14, ACC-045). Compara el correo del dueño con el de rescate (LAB-013 b). Bitácora en la misma transacción; mismo rechazo para usada, vencida, revocada o ajena | personal de otra cuenta; usarla dos veces; vencida; revocada; operador (ACC-006); la de portal sin roles; D-ACC-14; no cambia contraseña ni factor (ACC-051); un token inexistente responde igual que uno usado                                                             |
| `crear_laboratorio(p_nombre, p_zona_horaria, p_correo_rescate, p_telefono_rescate, p_correo_dueno, p_invitacion_hash bytea)` | `labden_app`                        | `uuid`. Exige: sesión **de operador**, modo normal, `pasado` efectivo, **sello vigente de `crear_laboratorio`** que **consume** (A3, A4) y cuyo `destino` es `sha256(nombre normalizado ‖ 0x00 ‖ correo normalizado del dueño ‖ 0x00 ‖ correo de rescate normalizado ‖ 0x00 ‖ teléfono de rescate sin espacios en los extremos)`, que la función **recalcula con sus propios argumentos**: el mismo sello con otro nombre, otro correo del dueño u otro contacto de rescate no vale (Q3, D-P3-4). En la misma transacción: crea el laboratorio, los contactos, **los 7 roles** (`instanciar_roles_de_partida`), la invitación al dueño (72 h, rol Administrador, `otorga_protegido`), y la bitácora del alta y de la invitación (LAB-007, GEN-122). Compara el correo de rescate con el del dueño (LAB-013 a). **No consulta `cuentas`:** la respuesta es igual exista o no la cuenta (LAB-004)                                  | solo el operador; sin sello, sello de otra sesión, de otra operación, de otro destino, vencido o usado; acompañamiento; operador `sin_factor`; la bitácora que falla no deja nada a medias; dos llamadas con el mismo sello: una falla; respuesta idéntica con y sin cuenta |
| `instanciar_roles_de_partida(p_laboratorio uuid)`                                                                            | nadie (interna; la usa la anterior) | copia la plantilla (GEN-013)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | exactamente 7 roles y ninguno con el protegido (LAB-003)                                                                                                                                                                                                                    |
| `consumir_sello(p_operacion text, p_destino bytea)`                                                                          | nadie (interna)                     | busca por el `app.sesion` de la transacción, exige vigente, no usado, misma operación y destino, y lo marca usado con `UPDATE … WHERE usado_en IS NULL` (atómico)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | las del apartado anterior; dos conexiones con el mismo sello                                                                                                                                                                                                                |
| `correos_equivalentes(a text, b text)`                                                                                       | nadie (interna; `IMMUTABLE`)        | recorta, normaliza a NFC, pasa a minúsculas y quita lo que va entre `+` y `@` en ambos (LAB-013, D-LAB-13)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | una prueba por variante: mayúsculas, espacios, NFC y alias `+`                                                                                                                                                                                                              |
| `laboratorios_de_sesion_pendiente()`                                                                                         | `labden_auth`                       | solo `(laboratorio_id, nombre)` de las relaciones activas de la persona de una sesión `pendiente` (ADR-0008 2.3, función 1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | no devuelve ningún otro dato; una sesión `pasado` no la usa                                                                                                                                                                                                                 |
| `solicitar_reinicio_factor(p_laboratorio uuid)`                                                                              | `labden_auth`                       | persona de `sesion_pendiente()`; exige relación activa en ese laboratorio (si no, «no encontrado», igual que uno ajeno); cierra las vencidas, crea una (o devuelve la abierta con la misma respuesta) y escribe la bitácora de ese laboratorio (ACC-032, D-ACC-19; función 2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | relación suspendida, baja o ajena; solo una abierta; vencida a las 72 h; pasar el factor la cierra; no crea nada desde una sesión que no es `pendiente`                                                                                                                     |
| `cancelar_solicitud_reinicio(p_laboratorio uuid)`                                                                            | `labden_auth`                       | cancela la abierta de la persona de la sesión (función 2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |                                                                                                                                                                                                                                                                             |

La función 5 de ADR-0008 sección 12 (permisos de GEN-038 y protegido contra el estado efectivo y la marca) **es
`tiene_permiso`**. La función 4 (consumir una invitación) **es `aceptar_invitacion`**. La 3 va en P6 (T9).

### 7.3 Registro de cuenta e instalación (P3c)

| Función                                                             | Ejecuta             | Qué hace                                                                                                                                                                                                                                                                                                                                                                                             | Prueba propia                                                                                     |
| ------------------------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `registrar_evento_cuenta(p_persona uuid, p_evento text)`            | `labden_auth`       | inserta en `bitacora_cuentas`. **No recibe laboratorio** y acepta solo la lista de `eventos_cuenta`. El cambio de contraseña y su registro van en la misma transacción (GEN-122): lo garantiza P5 con esta llamada dentro de la suya                                                                                                                                                                 | un evento fuera de la lista falla; no hay forma de elegir laboratorio; `labden_app` no la ejecuta |
| `mi_registro_de_cuenta(p_limite, p_antes_en, p_antes_id)`           | `labden_app`        | las entradas de la persona **de la sesión** (puede no tener laboratorio), por cursor; sin IP ni dispositivo (AUD-040, AUD-041)                                                                                                                                                                                                                                                                       | Ana ve el suyo; no hay argumento para pedir el de otra; ningún laboratorio lo ve                  |
| `instalar_primer_operador(p_correo, p_nombre, p_enlace_hash bytea)` | solo `labden_dueno` | crea la cuenta (sin credencial) y el operador, y un enlace `recuperacion` de 15 minutos (GEN-036) con ese hash; si ya existe el operador **con ese correo** y aún sin credencial, invalida el enlace anterior y emite uno nuevo; si el operador **ya tiene credencial, rechaza y no escribe nada en `enlaces`** (Q9); si hay otro operador, se rechaza (más operadores van por ADM, con OK de David) | idempotente; segunda corrida con otro correo falla; nunca guarda el token                         |

## 8. Pruebas

Vitest, proyecto `con-base`, base desechable del arnés, cada cuenta real. Se escriben **antes** del código
(`tdd`) y se ven fallar. Cada PR lista en su descripción aprobadas, fallidas, omitidas (cero) y no ejecutadas.

### 8.1 Las 86 comprobaciones de la POC

La POC tiene **81** comprobaciones en `pruebas.sql` y **5** en `correr.sh` (C1 con `pg_stat_activity`, `pg_dump` sin y
con la opción, el control de C1 con el token escrito en la consulta, y C1 en el registro del servidor): 86. Se portan
**todas**, con cuentas reales. El PR de cada sub-PR lista el nombre de cada `it` junto al de la comprobación de origen;
al portar se **recuenta**, y si la cuenta difiere, se dice.

| Grupo (POC)                  | N   | Dónde   | Qué cubre (ID)                                                                                                                                                                                                                                                                                    | Cambios al portar                                                                                                                                                          |
| ---------------------------- | --- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Cuentas de base           | 2   | P3a     | ninguna cuenta con superusuario ni `BYPASSRLS`; toda tabla con `FORCE` salvo la lista global (GEN-100, GEN-103)                                                                                                                                                                                   | la lista global sale del catálogo y de `matriz-esperada.json`                                                                                                              |
| 1. Separación básica         | 12  | P3a     | cero filas ajenas, no se cambia ni se borra lo ajeno, llave compuesta, unicidad por laboratorio (GEN-100, GEN-101, GEN-104, GEN-004)                                                                                                                                                              | sobre `labden_prueba.ordenes` y `pagos`                                                                                                                                    |
| 2. B1                        | 12  | P3a     | la aplicación no crea ni cambia sesiones ni cuentas; `labden_auth` no pone a nadie en un laboratorio ajeno ni abre un acompañamiento indebido; una sesión no cambia de persona, modo ni laboratorio (GEN-102, GEN-103, GEN-006)                                                                   | se agrega: `estado_factor` no cambia en una fila existente                                                                                                                 |
| 3. B2                        | 6   | P3a     | la aplicación no lee hashes ni correos; `labden_auth` lee el hash y no ve órdenes ni relaciones (ADR-0002, cuentas de base)                                                                                                                                                                       | la aplicación ya no lee `cuentas` (T5)                                                                                                                                     |
| 4. B3                        | 6   | P3a     | `mis_laboratorios()` sin persona como dato (GEN-006, ACC-002, ACC-004, ACC-005)                                                                                                                                                                                                                   |                                                                                                                                                                            |
| 5. Acompañamiento            | 18  | P3a     | ve su laboratorio, no escribe (ni por una función, C7), sí registra, vencido no ve nada; C1 el token no sobrevive a su transacción; C2 la baja corta al instante; sin tablas temporales; la hora la pone la base (GEN-110, GEN-111, GEN-014, GEN-103)                                             | el acompañamiento registra con `registrar_evento`; se exige `pasado` efectivo                                                                                              |
| 6. Operador crea laboratorio | 2   | **P3b** | solo el operador, con `crear_laboratorio` real (GEN-008, LAB-001)                                                                                                                                                                                                                                 | contra la función real, con sello                                                                                                                                          |
| 7. Invitaciones              | 4   | **P3b** | personal, un operador no acepta, una vez (GEN-031, ACC-006, ACC-050)                                                                                                                                                                                                                              | contra `aceptar_invitacion` real                                                                                                                                           |
| 7b. Ronda 3                  | 16  | P3a     | retiro con gracia y sin gracia, inactividad, tope de 12 h y límite del laboratorio, no se alarga ni se reinicia el reloj ni se des-retira, `labden_auth` no lee ni borra el rastro, un operador quitado corta su acompañamiento, el fin queda en la bitácora (GEN-037, GEN-042, GEN-110, AUD-012) | el límite del laboratorio incluye el de **inactividad** y vale sin `tocar_sesion` (LAB-020, LAB-021)                                                                       |
| 8. Respaldo                  | 2   | P3a     | lee todo, no escribe (ADR-0002 pieza 7)                                                                                                                                                                                                                                                           |                                                                                                                                                                            |
| 9. Costo                     | 1   | P3a     | la función se evalúa una vez por consulta                                                                                                                                                                                                                                                         | **no mide milisegundos**: con `track_functions = 'all'` cuenta las llamadas de `laboratorio_actual()` en una consulta de 200,002 filas (la siembra de ejemplo trae 2 órdenes más las 200,000 de la prueba; el laboratorio A ve 100,001) y exige una; así no es intermitente |
| Shell: C1                    | 1   | P3a     | el token enlazado no aparece en `pg_stat_activity` de otra conexión, **con el controlador `pg`**                                                                                                                                                                                                  | `pg` real, no `psql`                                                                                                                                                       |
| Shell: C4 (×2)               | 2   | P3a     | `pg_dump` sin `--enable-row-security` se niega; con ella respalda todas las filas                                                                                                                                                                                                                 | se cuenta **cada tabla** de `labden`, no solo `ordenes` (una sin política de respaldo daría cero filas, C4)                                                                |
| Shell: control C1            | 1   | P3a     | con el token escrito en la consulta, la otra conexión sí lo ve                                                                                                                                                                                                                                    |                                                                                                                                                                            |
| Shell: C1 registro           | 1   | P3a     | con `log_statement = 'all'` y `log_parameter_max_length = 0`, el token enlazado no aparece                                                                                                                                                                                                        | `ALTER SYSTEM` y `docker logs` por `LABDEN_BD_PRUEBA_CONTENEDOR`                                                                                                           |

Suma: P3a 80, P3b 6. **Controles del diseño ingenuo** (`pruebas/con-base/control-ingenuo.prueba.ts`, P3a): los dos de
`control-ingenuo.sql` (fijar la variable da acceso a B; la aplicación mueve su sesión a B) se **conservan y deben ver
funcionar el ataque**; sin ellos las demás pruebas no demuestran nada. El tercero es el control de C1 de la tabla.

### 8.2 Pruebas nuevas de P3a

- **Ejecutor** (con base): aplica en orden y registra; una segunda corrida no hace nada; un archivo cambiado, uno
  faltante o uno fuera de orden detiene la corrida; una migración que falla se deshace entera y no deja registro; dos
  corridas simultáneas no se pisan (bloqueo).
- **Cuentas de base:** atributos de los cinco roles, pertenencias exactas (solo `labden_dueno` a `labden_funciones`),
  `REVOKE` de la base y del esquema `public`, `pg_default_acl` sin entradas para `PUBLIC`, ajustes de `labden_app`,
  contraseñas ausentes del registro con todo encendido. Instalar dos veces no falla.
- **Matriz de permisos** (T11): privilegios de tabla, de columna y de función por cuenta contra `matriz-esperada.json`.
  Incluye: `labden_app` sin privilegio alguno (de tabla ni de columna) sobre toda tabla global sin RLS; `labden_auth`
  sin `confirmado_en`, sin `factor_reiniciado_en` ni `protegido_suspendido_en`; ninguna función ejecutable por `PUBLIC`.
- **A9 por catálogo** (`cobertura-rls.prueba.ts`, adaptada de `pruebas/plantillas/rls-cobertura.prueba.ts`: esquema
  `labden`, columna `laboratorio_id`, `FORCE` obligatorio): descubre **cada tabla con `laboratorio_id`** en `labden` y
  `labden_prueba`, y falla si alguna no tiene fábrica. Para cada una comprueba:
  - `ENABLE` y `FORCE`, y política con `USING` y con `WITH CHECK` para cada acción que la aplicación tenga;
  - desde el laboratorio A, **cero filas** del B; no se inserta una fila de B (rechazo de RLS);
  - en **acompañamiento no se escribe** (salvo la bitácora, y esa solo por `registrar_evento`);
  - existe `respaldo_lee`; toda `UNIQUE` (incluida la llave primaria) **incluye `laboratorio_id`**;
  - **lista cerrada de excepciones** (tablas que la aplicación no escribe o no lee): para cada una, una aserción de que
    `labden_app` **no tiene** ese privilegio.
- **Estado del factor** (ADR-0008 2.1, 2.2 y «Consecuencias»), las que caben en la base:
  - `pendiente` no lee ningún dato de laboratorio ni toma laboratorio (ni por la ruta de cambio ni escribiendo la fila);
  - `estado_factor` no cambia; el disparador rechaza `pasado` sin fila previa válida, `sin_factor` para quien tiene
    factor y `pendiente` para quien no lo tiene; `pasado` con `factor_pasado_en` nulo; una renovación con otra persona,
    otra `autenticada_en` u otra `cadena_id`; una cuenta sin reinicios (`factor_reiniciado_en` nula) funciona;
  - un reinicio simulado (la marca, puesta por el administrador del arnés) degrada a una `pasado` abierta **en otro
    laboratorio** en su siguiente consulta; **renovar o cambiar de laboratorio con ella no devuelve el estado**;
  - con 5 filas `pendiente` vivas, la sexta se rechaza y la del dueño sigue; una `pendiente` vence a los 10 minutos;
  - el acompañamiento y las funciones del operador exigen `pasado` efectivo; una `sin_factor` no los usa;
  - **la carrera de ADR-0008 2.1, con dos transacciones abiertas a la vez** (sin dormir ni medir tiempo): (i) T1 toma
    el bloqueo de la cuenta, borra los factores y pone la marca; T2 intenta insertar `pasado`; al confirmar T1, T2 falla
    por «sin factor»; (ii) T2 inserta primero, T1 pone la marca después: la fila queda con `factor_pasado_en` anterior a
    la marca y es `sin_factor` efectivo. En ningún orden queda una `pasado` efectiva posterior al reinicio;
  - excepción del alta: la fila `pasado` desde `sin_factor` solo entra con un factor confirmado en la misma transacción.
    El actor real es la función de P6; aquí la confirmación la simula el administrador del arnés y **es la única prueba
    que no usa solo cuentas de servicio** (se anota; P6 la repite con la función real).
- **Condiciones de la ronda 1** (sección 19):
  - `renovada_de` con `SET NULL` (Q6): borrar la fila anterior de una sesión renovada funciona y la nueva conserva su `estado_factor`, `factor_pasado_en` y `cadena_id`; cualquier otro cambio de `renovada_de` (a otro valor, o a nulo junto con otro cambio) se rechaza;
  - vigencia de la fila de `renovada_de` (Q7): renovar desde una fila vencida, inactiva o retirada fuera de la gracia se rechaza en `pendiente`, `sin_factor` y `pasado`, y dentro de la gracia de 30 s funciona;
  - excepción del alta, prueba negativa (Q5): un factor confirmado en **otra** transacción (aunque sea un instante antes) no deja pasar de `sin_factor` a `pasado`; confirmado en la misma, sí;
  - `sesion_vigente()` no devuelve una `sin_factor` de una cuenta que ya tiene factor (Q16);
  - zona horaria `'XYZ5'`, `'EST5EDT'` mal escrita y vacía se rechazan; una de `pg_timezone_names` entra (Q8);
  - `enlaces` (Q17): `vence` a más de 15 minutos de `creado_en` se rechaza; `labden_auth` no puede escribir `creado_en` ni alargar `vence`; `usado_en` no vuelve a nulo ni cambia;
  - `llaves_acceso.contador` baja: se rechaza; `credencial_id` y `llave_publica` no cambian (Q23);
  - bloqueos cruzados de `operadores` y `persona_laboratorio` (Q20), con **dos conexiones**: una hace operador a Ana y otra le da relación; una de las dos falla, nunca las dos;
  - las cuatro tablas de P5 y P6 existen, sin ningún privilegio para `labden_app` ni `labden_auth`, y `labden_respaldo` las lee (T8);
  - **la bitácora no se lee con `labden_app`** en P3a (cero privilegios); las aserciones usan `labden_respaldo` (Q2);
  - `registrar_evento` con un `p_sobre_id` de otro laboratorio o inexistente se rechaza igual (Q22).
- **Núcleo de sesión:** `retirada_en` es solo de la renovación y cerrar sesión **borra la fila** (A1: tras borrar la de A,
  el token viejo no cierra la de B, en lo que le toca a la base); `sesiones` por dentro no deja cambiar nada de lo fijo;
  `cuentas` con correo en mayúsculas se rechaza y dos correos que solo difieren en mayúsculas son la misma cuenta (ADR-0008, «Correo»; con un corpus de acentos, `İ`, `ß`, NFC y NFD contra `normalizarCorreo`, Q19); una cuenta no activa no recibe sesión (GEN-036); ni `labden_respaldo` ni `labden_plataforma` tienen fila en `cuentas` ni pueden insertarla (GEN-023, ACC-007).
- **Bitácora** (AUD-001 a AUD-005, las que caben en P3a): `UPDATE`, `DELETE` y `TRUNCATE` fallan con **cada cuenta de
  servicio**, el dueño incluido, y ninguna función los hace; no hay llave foránea con cascada hacia ella;
  `registrar_evento` con hora, persona o modo forjados guarda los de la sesión; un tipo reservado a la base falla; una
  clave de `detalle` fuera de la lista falla; el inicio de un acompañamiento trae el vencimiento (D-AUD-11); `es_operador`
  sale de la base (AUD-033).
- **Límite del laboratorio** (LAB-020 a LAB-022): un valor fuera de rango no entra; una sesión abierta se acorta en su
  siguiente consulta; una petición que no pasa por `tocar_sesion` también.

### 8.3 Pruebas nuevas de P3b

- **Las seis comprobaciones de la POC** de 8.1 (operador e invitaciones) contra las funciones reales.
- **A3:** `labden_app` no tiene `INSERT`, `UPDATE` ni `DELETE` sobre `roles`, `roles_permisos`, `roles_personas`,
  `permiso_protegido`, `persona_laboratorio`, `invitaciones`, `contactos_rescate`, `solicitudes_reinicio_factor`,
  `levantamientos_suspension` ni `sellos_reconfirmacion`. Las tablas de sello nacen con `FORCE`. `crear_laboratorio`
  rechaza: sin sello, con el de otra sesión o de otro identificador de sesión (**A4**), de otra operación, de otro
  destino, vencido, usado, desde acompañamiento, desde una `sin_factor`, desde una persona que no es operador.
- **A8 por la ruta real:** un operador y un titular reciben el permiso **después** de abrir su sesión y esta es
  `sin_factor`: `tiene_permiso` responde `false`, y `true` solo desde una sesión `pasado` nueva. Se prueba con el
  protegido y con un permiso de dinero de prueba que el apoyo siembra en `permisos` (el catálogo de P3 no trae permisos de
  dinero).
- **Permisos:** unión de roles; un rol borrado quita sus permisos en la siguiente consulta; el portal no recibe roles
  (la llave lo impide); ningún rol contiene el protegido; suspendida y baja no usan nada; portal con rol: rechazo de la
  base (ACC-071).
- **Último titular** (GEN-020, ACC-047), contra Postgres real y **con dos conexiones**: quitar el permiso, suspender o dar
  de baja al último titular se rechaza; dos transacciones que quitan a los dos únicos a la vez: una falla; un laboratorio
  recién creado sin titular **sí** puede existir hasta que el dueño acepta.
- **ACC-034:** con la marca puesta por el arnés, el protegido otorgado antes de la marca no vale; un levantamiento posterior
  lo devuelve; **dos reinicios seguidos suspenden dos veces** (el levantamiento del primero no vale para el segundo); un
  protegido otorgado después de la marca no queda suspendido.
- **Invitaciones:** `CHECK` de 72 horas; la de portal sin roles ni protegido (la base lo rechaza); un solo `pendiente`
  por laboratorio y correo; el token ajeno e inexistente responden igual; D-ACC-14 (quien invitó perdió el permiso o salió);
  LAB-013 (a) y (b) con las cuatro variantes del correo.
- **`crear_laboratorio`:** exactamente 7 roles y ninguno con el protegido (LAB-003); la invitación al dueño (LAB-004,
  LAB-005); la respuesta es igual con y sin cuenta del mismo correo; un disparador de prueba que hace fallar la
  bitácora deja **cero** filas (LAB-007, GEN-122); el nombre repetido se acepta (LAB-011); zona inválida y sin zona se
  rechazan (LAB-014); dos llamadas simultáneas con el mismo sello: una falla.
- **Solicitudes** (ACC-032, D-ACC-19): relación suspendida, baja o de otro laboratorio responde «no encontrado» (igual
  que inexistente); una sola abierta; la de 72 horas, la cancelada, la atendida y la anterior a un factor pasado no
  cuentan; la lista de laboratorios de una `pendiente` trae solo id y nombre.
- **Sello con destino** (Q3, D-P3-4): el mismo sello con otro nombre, otro correo del dueño, otro correo de rescate u otro teléfono de rescate se rechaza; con los mismos, funciona una vez.
- **Sin token en claro** (T13): una prueba lee `pg_proc` y falla si alguna función ejecutable por `labden_app` o `labden_auth` tiene un argumento `text` cuyo nombre contenga `token`.
- **Plantilla de roles** (Q4): `plantilla_roles_permisos` es exactamente la lista de la sección 6.4, ni una fila más.
- **Bitácora:** `app_lee` (que nace aquí, Q2) exige `tiene_permiso('consultar_bitacora')` (Administrador por su rol sí, sin factor; el titular solo con el segundo factor pasado, D-P3-5; Recepción no); el acompañamiento no la lee mientras David no decida D-P3-3 (AUD-050, ADM).

### 8.4 Pruebas nuevas de P3c

- **Registro de cuenta:** inmutable con cada cuenta (incluido `TRUNCATE`), sin cascada; la aplicación no lo lee directo;
  `mi_registro_de_cuenta` toma la persona de la sesión y nadie puede pedir el de otra; un intento fallido **no** aparece
  en la bitácora de ningún laboratorio (ACC-081, AUD-002); `labden_auth` no escribe otro evento ni elige laboratorio;
  sin columnas de IP, dispositivo ni lugar (AUD-041).
- **Primer operador (A11):** crea la cuenta sin credencial y el enlace con `sha256`, tipo `recuperacion` y 15 minutos;
  una segunda corrida con el mismo correo invalida el anterior; **con el operador ya con credencial, rechaza y `enlaces` queda idéntico** (Q9); con otro correo se rechaza; **ni la salida estándar, ni
  el error, ni el registro del servidor contienen el token ni el enlace** (se comprueba capturando los tres). El canje y
  el uso único los prueba P5 contra este enlace.
- **Los dos caminos desde cero** (`AGENTS.md` §4), cada uno sobre una base nueva:
  - **desarrollo:** base nueva, roles, migraciones, semillas (2 laboratorios de prueba, 7 roles cada uno, personas sin
    contraseña, un operador);
  - **instalación real:** base nueva, roles, migraciones, primer operador, **sin ningún dato de ejemplo**: cero filas en
    toda tabla con `laboratorio_id`, una sola cuenta y un solo operador, el catálogo, la plantilla y los tipos.
  - En los dos, corren A9, la matriz de permisos y la evidencia de BD.
- **Semillas:** se niegan a correr si `LABDEN_ENTORNO` no es `local` o si la base no está en `localhost` (mismo criterio
  de ADR-0008 sección 3.1).

## 9. Evidencia de BD (A10)

`docs/plantillas/EVIDENCIA-BD.sql` se reescribe en P3a para el esquema `labden`, **sin nombres de tablas fijos** (recorre
el catálogo), de modo que cada PR pega su salida. Trae, además de lo que ya tiene (RLS y `FORCE`, políticas, funciones
con `SECURITY DEFINER` y `search_path`, rol de la aplicación, `pg_default_acl`), lo que pide ADR-0002:

- el **dueño de cada función** y si cruza laboratorios;
- todos los roles con `rolbypassrls` o `rolsuper`;
- las tablas sin `relforcerowsecurity` fuera de la lista global;
- los **permisos por columna** de las tablas globales;
- las tablas **sin política de lectura para `labden_respaldo`**;
- las **pertenencias entre roles** (T3);
- cada función y quién la ejecuta, contra la lista cerrada de 5.3.
  Su salida, sin datos personales, va en el PR. P3c la corre sobre los dos caminos desde cero y pega ambas.

## 10. Orden de trabajo (por sub-PR)

1. **Antes de escribir:** leer ADR-0002 y ADR-0008, la POC y la documentación de PostgreSQL 18 de lo que se use
   (`uuidv7()`, `transaction_timeout`, `GRANT ... WITH INHERIT`, `normalize()`, políticas), `AGENTS.md` §11.
2. **Buscar antes de construir** (solo P3a): la comparación de T1.
3. **Prueba primero:** escribir las de la sección 8 del sub-PR, verlas fallar contra una base vacía.
4. **Migraciones y código** hasta el verde, con el arnés: `npm run pruebas:base`.
5. **`npm run verificar`** (lint, tipos, build, pruebas sin base) y la evidencia de BD.
6. **`myreview`:** `revisor-spec` y `revisor-seguridad` con el diff y los informes; rondas cerradas **antes** de abrir
   el PR (`AGENTS.md` §5). El PR lista los archivos con `git diff --name-only --no-renames origin/dev...HEAD` y declara
   riesgo alto.
7. **PR** con la plantilla, la evidencia, las auditorías del plan y, en P3a, la comparación de T1 y los ajustes de la
   sección 14. **OK de David** por push, PR y fusión.

## 11. Criterios de aceptación

**De cada sub-PR:**

- `npm run verificar` y `npm run pruebas:base` en verde, **leídos completos**, con cero pruebas omitidas;
- todas las pruebas de su sección 8, con el ID de requisito en cada nombre;
- la evidencia de BD pegada (sección 9);
- el nivel de riesgo comprobado con la lista de archivos del diff;
- las migraciones aplican sobre una base nueva y, en P3c, por los dos caminos;
- ningún `GRANT` fuera de `matriz-esperada.json`; ninguna función sin `search_path`; ninguna tabla con `laboratorio_id`
  sin `FORCE`.

**De P3 completo** (lo que cierra el paso):

- A3, A8, A9, A10 y A11 cumplidas, cada una con la prueba que la sostiene;
- las 86 comprobaciones portadas, con su recuento;
- ninguna operación existe antes que los permisos (GEN-012, GEN-015): `tiene_permiso` está antes que cualquier ruta;
- `AVANCE.md` se pone al día al fusionar P3c.

| Condición | Cómo se cumple en P3                                                                                                                                          | Dónde                            |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| A3        | `crear_laboratorio` exige modo normal y consume el sello; `labden_app` sin escritura sobre roles, permisos, pertenencias, sellos; tablas de sello con `FORCE` | P3b (8.3)                        |
| A8        | estado efectivo en `sesion_vigente()` y `tiene_permiso` exige `pasado`; prueba por la ruta real                                                               | P3a y P3b                        |
| A9        | cobertura por catálogo sobre **cada** tabla con `laboratorio_id`, también la política de respaldo y `UNIQUE` con `laboratorio_id`                             | P3a (y cada migración posterior) |
| A10       | evidencia de BD con la lista completa de ADR-0002                                                                                                             | P3a a P3c                        |
| A11       | primer operador con enlace de un solo uso (P5 lo canjea), sin imprimirlo                                                                                      | P3c                              |

## 12. Riesgos

| Riesgo                                                                                                                                                                  | Mitigación                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **El núcleo de sesión es una migración grande y circular** (T4); un error no se edita después                                                                           | Se parte de la POC, que ya pasa 86 comprobaciones; la prueba de catálogo y la matriz de permisos cubren lo que la lectura no ve; mientras no se fusione, se puede reescribir. Revisión experta antes de la ola 1b (D-0008-11) |
| **Un `GRANT` de columna que falte rompe un disparador `SECURITY DEFINER`** y el fallo aparece lejos                                                                     | Cada ruta se prueba con la cuenta real y la matriz lista lo esperado; el apoyo nunca usa `SET ROLE`                                                                                                                           |
| **Las fábricas siembran como administrador y pueden esconder un problema de RLS**                                                                                       | Toda aserción es con cuentas reales; las fábricas solo siembran; hay pruebas que cuentan filas desde `labden_app` y desde `labden_respaldo`                                                                                   |
| **`lower()` y `normalize()` de PostgreSQL contra `toLowerCase()` de TypeScript** pueden diferir en casos raros, y el `CHECK` rechazaría un correo que TypeScript aceptó | Un corpus de prueba (acentos, `İ`, `ß`, NFC y NFD). Si difieren, el `CHECK` se limita a `correo = lower(correo)` y la forma Unicode queda en `normalizarCorreo`; se anota en el PR                                            |
| **`transaction_timeout` y `GRANT ... WITH INHERIT` son de PostgreSQL 16 a 17**                                                                                          | Se fija PostgreSQL 18 (arnés con digest); se repite en Cloud SQL antes de staging (ADR-0002 «Pendiente»)                                                                                                                      |
| **El segundo factor no existe aún** (P6): las pruebas de A8 usan fixtures                                                                                               | Se anota; P6 las repite con el flujo real                                                                                                                                                                                     |
| **Un plan de tres PR con rondas de revisión** puede alargarse                                                                                                           | Tope de 3 rondas por revisor (`AGENTS.md` §5); P3a es el más grande, así que es el primero                                                                                                                                    |
| **El enlace del primer operador** necesita un proveedor de correo fuera de local (D7, pendiente en el plan de despliegue)                                               | En local lo recibe el puerto de correo falso (nuevo `CorreoEnArchivoLocal`, solo con `LABDEN_ENTORNO=local`, archivo `0600` fuera de git); fuera de local `instalar` no corre el paso del operador hasta que haya proveedor   |
| **Contraseñas de roles en el registro del servidor**                                                                                                                    | `set_config` más `DO` (5.2) y prueba con todo encendido; en la nube, el plan de despliegue confirma `pgaudit` y Query Insights                                                                                                |
| **Las cuatro tablas de P5 y P6 nacen en P3 con las columnas de ADR-0008 sección 11** y pueden necesitar más                                                             | Migración aditiva nueva; sin datos reales no cuesta nada; sin privilegios, nadie depende de ellas                                                                                                                             |

## 13. Cómo se deshace

- **Antes de fusionar:** se descarta la rama; las bases son desechables.
- **Después:** cada PR es revertible en Git, pero **las migraciones fusionadas no se editan ni se borran** (`AGENTS.md`
  §4): se corrigen con una migración nueva. Mientras no haya datos reales, recrear la base desde cero es aceptable
  (`DROP DATABASE` y `instalar`).
- **Roles:** `instalar` es idempotente; quitar los roles es `DROP OWNED BY` y `DROP ROLE` en una base desechable.
- No hay servicio pagado ni recurso de nube: nada que apagar.

## 14. Ajustes al plan general y a ADR-0008

Se aplican como notas con fecha en el PR de P3a, sin reescribir lo decidido (en el plan general, P3 es nivel alto):

- **P3, tablas:** crea **todas** las de ADR-0008 sección 11 (T8, ronda 1), también `intentos`, `retos_webauthn`, `codigos_respaldo` y `concesiones_alta`, sin privilegios para la aplicación ni para `labden_auth`. No hay cambio al plan general en este punto.
- **P3, funciones:** crea las funciones 1, 2, 4 y 5 de ADR-0008 sección 12; la 3 va en P6 (T9).
- **P3, sello:** la tabla de sellos y su consumo entran en P3b; P6 conserva el comprobante, la función de obligación y la
  escritura del sello desde `apps/auth` (T7). El archivo «migración del sello» sale de la lista de P6.
- **P3, bitácora de cuenta:** la lectura por la propia persona (`mi_registro_de_cuenta`, D-AUD-4) entra en P3c; el plan
  general decía que solo la leía el registro técnico del operador (la SPEC de AUD ya lo cambió).
- **P3, ejecutor:** el comparativo de D2 va en el PR de P3a.
- **ADR-0008, sección 11 (desvíos pendientes del OK de David, D-P3-2):** `llaves_acceso` suma `confirmado_en` (2.1 lo necesita); `cuentas` suma `activa` (GEN-036); `persona_laboratorio` lleva `id` propio. Se anotan en el PR de P3a como nota al pie solo si David los aprueba.
- **ADR-0002 (pendiente del OK de David, D-P3-2):** la aplicación ya no lee `cuentas` ni ejecuta `sesion_actual()` (T5, T6), y la bitácora no tiene lectura para la aplicación hasta P3b, donde nace atada a `tiene_permiso`. Más estricto que lo aceptado; nota con fecha si David lo aprueba. (2026-12-11: los cinco desvíos de D-P3-2 que David aprobó son los de ADR-0008 sección 11 y estos dos de ADR-0002; la bitácora sin lectura en P3a no es un desvío aparte: es el orden de construcción, y P3b la abre atada a `tiene_permiso` como dice ADR-0002.)

## 15. Números que son propuesta

Se miden o confirman al implementar y se anotan en el PR que los fije:

- gracia de un identificador retirado: 30 segundos (ADR-0002, ADR-0005);
- vencimiento de una sesión `pendiente`: 10 minutos; tope de 5 vivas por cuenta (ADR-0008 2.4);
- vigencia de un sello de reconfirmación: 5 minutos;
- `transaction_timeout` 30 s e `idle_in_transaction_session_timeout` 10 s de `labden_app` (ADR-0002 C6);
- `lock_timeout` del ejecutor: 10 segundos;
- los códigos de los permisos, de los tipos de bitácora, de los eventos de cuenta, de las operaciones críticas y de los
  tipos de enlace, y los números de migración.

Vienen de la SPEC y **no** son propuesta: 72 horas de la invitación (GEN-031), 15 minutos del enlace (GEN-036), 30 minutos
sin uso y 12 horas (GEN-037), 15 minutos del acompañamiento (GEN-110), mínimo del límite del laboratorio de 10 minutos y
1 hora (D-LAB-7), solicitud de reinicio de 72 horas (D-ACC-19).

## 16. Decisiones abiertas para David

**Respuestas de David (2026-12-11):**

- **D-P3-1:** ningún rol existente cambia solo; el permiso nuevo entra en la plantilla y se sugiere a los titulares
  (ACC-044). Después precisó (D-ACC-23) que el rol Administrador lo recibe solo, y el 2026-12-12 decidió D-ACC-25 a
  D-ACC-27 (SPEC de ACC 0.8); los dos puntos de sus excepciones los decidió el mismo día (D-ACC-28 y D-ACC-29, SPEC de ACC 0.9). No se construye en P3: lo que P3b deja listo es `roles.clave_partida`,
  que dice de qué plantilla nació cada rol (D-ACC-26).
- **D-P3-2:** aprueba los cinco desvíos de la tabla de abajo.
- **D-P3-3:** no; el operador en acompañamiento no lee la bitácora hasta que ADM lo defina. P3b lo implementa así.
- **Migración 0003:** no bloquea P3a por la revisión humana; antes de fusionar la revisa `auditor-fable`. La revisión
  de una persona experta en PostgreSQL va antes de abrir la ola 1a (D-0008-11) y empieza por la 0003
  (`docs/planes/revision-experta-postgres.md`).

**Respuestas de David (2026-12-12), dentro de P3b para no abrir otra migración:**

- **D-P3-4:** el sello de `crear_laboratorio` ata también el correo y el teléfono de rescate (cambia Q3).
  Implementación (del agente): el destino es `sha256(nombre ‖ 0x00 ‖ correo del dueño ‖ 0x00 ‖ correo de rescate ‖ 0x00
  ‖ teléfono de rescate)`, todo ya normalizado; el mismo sello con otro contacto de rescate se rechaza.
- **D-P3-5:** leer la bitácora exige el segundo factor cuando el permiso llega **por ser titular** (D-AUD-1); el
  Administrador que lo trae por su rol queda igual. Implementación (del agente): `permisos_de_relacion` dice de dónde
  llega cada permiso (`por_titular`) y `mis_permisos()` pide el factor pasado a lo que llega así.
- **`gestionar_equipo`:** prevalece la SPEC (GEN-009, ACC-060); solo se corrige su descripción en el catálogo de la base,
  donde vivía el texto que decía que daba acceso (`docs/DECISIONES-DISCREPANCIAS-SPEC.md`).
- **Invitaciones al portal:** confirma la lectura del agente: quien invitó debe seguir teniendo
  `gestionar_clientes_portal` al aceptarse. Queda como está.
- **Freno de P6** (pedir y cancelar el reinicio del factor en bucle, sin que viva solo en el intermediario de la red):
  requisito con su prueba en ACC-032, no nota.

Las de negocio y las que se apartan de un ADR aceptado. Lo técnico quedó decidido en la sección 3.

| #      | Decisión                                                                                                                                                                                                                                                                                                                                               | Opciones                                                                                                                                      | Recomendación                                                                                           | Bloquea                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| D-P3-1 | **Qué pasa con los permisos de módulos que aún no existen.** Los roles de partida Producción, Ver finanzas y Contabilidad nacen **sin permisos** en la ola 1a, porque la SPEC de cada módulo (ORD, COB, PAG…) es quien los define (GEN-013). Cuando un módulo agregue un permiso, ¿se suma también a los roles de **los laboratorios que ya existen**? | (1) **No:** solo a la plantilla; cada laboratorio edita sus roles (GEN-012). (2) Sí, con una migración de cada módulo que lo diga y con tu OK | **(1).** Un laboratorio que ya editó un rol no debe cambiar solo; con (2), lo decides módulo por módulo | No bloquea P3 ni la ola 1a (no hay laboratorios reales). Sí antes de migrar clientes (ola 1b) |

### D-P3-2: desvíos de P3 frente a ADR-0002 y ADR-0008

Se implementan así en local (el diseño lo necesita), pero **el PR de P3a no se abre sin tu OK a esta tabla**
(`AGENTS.md` §3: lo que contradiga un ADR aceptado se detiene). Si dices que no a una fila, cambia lo que dice la última columna.

| Desvío                                                                                 | Qué dice el ADR                                               | Por qué se propone                                                                                                      | Qué cambia si dices que no                                                                                                    |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| T5: `labden_app` sin `SELECT` en `cuentas` y sin `persona_id` en `persona_laboratorio` | ADR-0002 le da `id` y `nombre` de `cuentas`                   | El nombre ya vive en la relación (ACC-003) y el identificador global no debe llegar a la aplicación (GEN-006, AUD 7c.2) | Se le da `SELECT (id, nombre)` sobre `cuentas` con política por relación; cambian 0001, 0003 y las pruebas de B2              |
| T6: la aplicación no ejecuta `sesion_actual()`                                         | La POC y ADR-0002 la dejan ejecutable                         | Menos superficie; las políticas usan `laboratorio_actual()`, `modo_actual()` y `relacion_actual()`                      | Se concede `EXECUTE` y se anota en la matriz; nada más cambia                                                                 |
| `cuentas.activa`                                                                       | ADR-0008 sección 11 no la lista                               | GEN-036 dice que el enlace solo sirve a cuentas «activas»; sin columna no hay en qué apoyarlo                           | Se quita la columna y GEN-036 queda sin base para «activa»: hay que decidir qué significa (decisión nueva)                    |
| `llaves_acceso.confirmado_en`                                                          | ADR-0008 sección 11 no la lista (sí lo hace `factores_totp`)  | 2.1 define «tener factor» como uno confirmado y la excepción del alta lo compara con la transacción                     | «Tener factor» no distingue registrado de confirmado y la base no puede imponer la excepción del alta: habría que reabrir 2.1 |
| `persona_laboratorio.id` propio                                                        | ADR-0002: la relación se identifica por persona y laboratorio | Es la identidad opaca por laboratorio que ve la aplicación y que firma la bitácora (AUD 7c.2)                           | La aplicación y la bitácora usarían `persona_id` (identificador global): contradice GEN-006 y AUD 7c.2                        |

Ya **no** son desvíos: `cuentas.clase` (se quitó, Q15) y las cuatro tablas de P5 y P6 (T8 las crea en P3a).
Recomendación: **aprobar las cinco filas**; todas cierran más de lo que el ADR abre o completan un hueco del propio ADR.

### D-P3-3: bitácora del laboratorio para el operador en acompañamiento

| #      | Decisión                                                                                                                                                                                                                            | Opciones                                                                                                                     | Recomendación                                                                                                                                                   | Bloquea                                                                                               |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| D-P3-3 | ¿Puede el operador, **dentro de un acompañamiento**, leer la bitácora del laboratorio? La SPEC de AUD (AUD-R05, AUD-050) dice que en la ola 1b lo fija ADM; GEN-011 prohíbe consultarla fuera del acompañamiento. El plan la cierra | (1) **Cerrada** en P3, hasta que ADM la defina (ola 1b). (2) Abierta en acompañamiento con las mismas reglas que el personal | **(1).** La SPEC lo difiere a ADM y abrirla sin su regla sería inventar una (ausencia no es permiso). Con (2), P3b agrega una política `app_lee_acompanamiento` | No bloquea P3a. P3b la implementa como (1) mientras no respondas; (2) agrega una política y su prueba |

Son **tres** decisiones abiertas: D-P3-1, D-P3-2 y D-P3-3. Lo técnico quedó decidido en la sección 3. Queda una
dependencia que ya espera tu decisión en el plan de despliegue: el proveedor de correo (D7), sin el cual `instalar` no corre
el paso del primer operador fuera de local.

## 17. Nivel de riesgo y revisión

| Sub-PR        | Nivel | Por qué (lista de `AGENTS.md` §1)                                                                           | Revisores                                                                          | Auditoría del plan                  |
| ------------- | ----- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------- |
| **Este plan** | alto  | plan que toca aislamiento, autenticación y permisos                                                         | `revisor-spec`                                                                     | `auditor-de-plan` y `auditor-fable` |
| **P3a**       | alto  | migraciones, RLS, roles, `package.json`, `kit.config.json`, `scripts/arnes-aislado.mjs`, `docs/plantillas/` | `revisor-spec`, `revisor-seguridad`, `auditor-fable` (código de la migración 0003) | la de este plan (ronda 1 aplicada)  |
| **P3b**       | alto  | migraciones, permisos, aislamiento, dinero y autenticación (sellos)                                         | `revisor-spec`, `revisor-seguridad`, `auditor-fable` (código de todo P3b)          | la de este plan (ronda 1 aplicada)  |
| **P3c**       | alto  | migraciones, instalación, `package.json`, `docker-compose.yml`, datos de cuentas                            | `revisor-spec`, `revisor-seguridad`                                                | la de este plan                     |

- **OK de David por acción** (push, PR, fusión) en cada uno; ningún despliegue ni migración en un ambiente real.
- Cada PR cita las condiciones que cumple (sección 11) y el modelo de `auditor-fable` copiado de su dictamen.
- La **revisión experta** de PostgreSQL que pide ADR-0002 (adelantada por D-0008-11) cubre P3, P5 y P6, y ocurre antes de
  abrir la ola 1a a usuarios.

## 18. Archivos

- **P3a:** `db/ejecutor.ts`, `db/migrar.ts`, `db/roles.ts`, `db/instalar.ts` (hasta el paso 2), `db/entorno.ts`,
  `db/migraciones/0001_*.sql` a `0003_*.sql`, `pruebas/sin-base/ejecutor.prueba.ts`, `pruebas/con-base/` (apoyo,
  ejecutor, cuentas de base, matriz, cobertura de RLS, controles y las 80 comprobaciones), `scripts/arnes-aislado.mjs`,
  `docs/plantillas/EVIDENCIA-BD.sql`, `kit.config.json` (`suitesDelNucleo`), `package.json` (`bd:migrar`, `bd:instalar`),
  `tsconfig.json` (incluye `db`), `docs/planes/cimientos-ola-1a-2026-12-10.md` (notas), `docs/adr/` (notas al pie).
- **P3b:** `db/migraciones/0004_*.sql` a `0008_*.sql`, `pruebas/con-base/` (permisos, invitaciones, sellos, último
  titular, `crear_laboratorio`, solicitudes y las 6 comprobaciones), `matriz-esperada.json`.
- **P3c:** `db/migraciones/0009_*.sql` y `0010_*.sql`, `db/instalar.ts` (paso 3), `db/semillas/`, `docker-compose.yml`,
  `packages/correo/src/archivo-local.ts` y su prueba, `package.json` (`bd:semillas`), `pruebas/con-base/` (registro de
  cuenta, primer operador, dos caminos), `docs/AVANCE.md`.

## 19. Condiciones de las auditorías (ronda 1)

Las dos auditorías dieron APROBADO CON CONDICIONES. Cada condición dice dónde se cumple y en qué sub-PR. Q1 a Q5 son de
`auditor-de-plan`; Q6 a Q11 de `auditor-fable` (su condición 2 coincide con Q2); Q12 a Q15 son decisiones de la sesión
principal; Q16 a Q25, recomendaciones adoptadas.

| #   | Qué dice                                                                                                                                                                                                | Dónde                         | Sub-PR        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ------------- |
| Q1  | Los desvíos de ADR-0002 y ADR-0008 no se deciden en el plan: van a David (T5, T6, `activa`, `confirmado_en`, `persona_laboratorio.id`)                                                                  | sección 16 (D-P3-2), 14       | P3a           |
| Q2  | La bitácora nace sin `app_lee` ni `SELECT` para `labden_app`; las aserciones usan `labden_respaldo`; P3b crea la política atada a `tiene_permiso('consultar_bitacora')` sin borrar políticas fusionadas | 6.3 (bitácora), 6.4, 8.2, 8.3 | P3a, P3b      |
| Q3  | El sello de `crear_laboratorio` ata un `destino` hash del nombre, del correo del dueño y del contacto de rescate (D-P3-4, David 2026-12-12); el mismo sello con otro dato se rechaza | 6.4 (0007), 7.2, 8.3          | P3b           |
| Q4  | Cada fila de `plantilla_roles_permisos` cita su fuente (tabla 7.2.1 de WL o SPEC); lo no citable nace sin permiso y se lista para `PREGUNTAS-CLIENTE`                                                   | 6.4 (0005), 8.3               | P3b           |
| Q5  | La excepción del alta compara `confirmado_en` con `transaction_timestamp()`; prueba negativa con un factor confirmado en otra transacción                                                               | 6.3 (sesiones), 8.2           | P3a           |
| Q6  | `renovada_de` con `ON DELETE SET NULL`: el disparador admite solo el cambio a nulo sin otro cambio; borrar la fila anterior funciona y la nueva conserva su estado                                      | 6.3 (sesiones), 8.2           | P3a           |
| Q7  | El disparador exige que la fila de `renovada_de` esté vigente (no vencida, no inactiva, retiro dentro de la gracia) en los tres estados                                                                 | 6.3 (sesiones), 8.2           | P3a           |
| Q8  | La zona horaria se valida contra `pg_timezone_names`; prueba con `'XYZ5'`                                                                                                                               | 6.3 (laboratorios), 8.2       | P3a           |
| Q9  | `instalar_primer_operador` rechaza y no escribe en `enlaces` si el operador ya tiene credencial                                                                                                         | 7.3, 8.4                      | P3c           |
| Q10 | Cada migración lleva su `REVOKE ALL ON <tablas> FROM PUBLIC` explícito                                                                                                                                  | 5.3, matriz de permisos       | P3a, P3b, P3c |
| Q11 | Revisión de código con `auditor-fable` de la migración 0003 y de todo P3b, además de `revisor-spec` y `revisor-seguridad`                                                                               | 4, 17                         | P3a, P3b      |
| Q12 | T8 retirada: P3 crea las cuatro tablas de ADR-0008 sección 11 (`intentos`, `retos_webauthn`, `codigos_respaldo`, `concesiones_alta`), sin privilegios para `labden_app`                                 | 3 (T8), 6.2, 14               | P3a           |
| Q13 | Bloqueo de la cuenta con `SELECT … FOR UPDATE` literal, como ADR-0008 2.1                                                                                                                               | 3 (T14), 6.1, 6.3             | P3a           |
| Q14 | La bitácora del operador en acompañamiento (AUD-050) es decisión abierta, no un hecho                                                                                                                   | 16 (D-P3-3), 8.3              | P3b           |
| Q15 | Una sola versión de las cuentas de procesos: son roles de base y no filas de `cuentas`; `cuentas` no lleva `clase` (GEN-023, ACC-007)                                                                   | 5.2, 6.1, 6.3, 8.2            | P3a           |
| Q16 | `sesion_vigente()` no devuelve una `sin_factor` de quien ya tiene factor                                                                                                                                | 7.1, 8.2                      | P3a           |
| Q17 | `enlaces`: `CHECK` de vencimiento a 15 minutos sobre `creado_en` puesto por la base; `usado_en` no vuelve a nulo; `labden_auth` no alarga `vence`                                                       | 6.2, 8.2                      | P3a           |
| Q18 | Tokens de invitación como hash (T13): elegido sobre extender la prueba de C1, porque la base nunca guarda ni ve el secreto y no hay parámetro que filtrar                                               | 3 (T13), 7.2, 8.3             | P3b           |
| Q19 | Intercalación explícita (`COLLATE "C"`) en el `CHECK` y la unicidad del correo; corpus contra `normalizarCorreo`                                                                                        | 6.1, 8.2, 12                  | P3a           |
| Q20 | Los disparadores de `operadores` y de `persona_laboratorio` bloquean la fila de la cuenta; prueba con dos conexiones                                                                                    | 6.1, 6.3, 8.2                 | P3a           |
| Q21 | Arnés: roles una vez por corrida y permisos de base reaplicados tras `CREATE DATABASE ... TEMPLATE`; `ALTER SYSTEM RESET` tras las pruebas globales                                                     | 5.4                           | P3a           |
| Q22 | Excepción de `registrar_evento` en 5.3: recibe `sobre_tipo` y `sobre_id`, nunca persona, laboratorio ni modo, y valida el `sobre_id` contra el laboratorio de la sesión                                 | 5.3, 8.2                      | P3a           |
| Q23 | Matriz explícita para `llaves_acceso.contador` (solo `UPDATE (contador)`, solo crece)                                                                                                                   | 6.2, 8.2                      | P3a           |
| Q24 | Encabezado: base `dev` en `086a6f8` y ADR-0008 ya fusionado (#20)                                                                                                                                       | encabezado                    | P3a           |
| Q25 | Nota de que el disparador de `operadores` (0001) lee `persona_laboratorio` (0003)                                                                                                                       | 6.1                           | P3a           |

## 20. Registro de cambios de este plan

- 2026-12-11: versión inicial, para `auditor-de-plan` y `auditor-fable`.
- 2026-12-11 (ronda 1): aplicadas las condiciones de `auditor-de-plan` y `auditor-fable` (sección 19, Q1 a Q25). Cambios
  de fondo: T8 retirada (P3a crea todas las tablas de la sección 11); `FOR UPDATE` literal; `cuentas` sin `clase`; bitácora
  sin lectura de la aplicación en P3a; sello con destino derivado; tokens de invitación como hash (T13, T14); D-P3-2 y
  D-P3-3 pasan a David.
- 2026-12-11 (implementación de P3a): correcciones que salieron de construir y probar, todas con su prueba.
  - 6.2: la llave de `retos_webauthn.sesion_token_hash` a `sesiones` se agrega en **0003**, no en 0002 (la tabla de destino
    no existe aún); prueba: borrar una sesión borra sus retos en cascada.
  - 6.3: el acompañamiento con `modo_vence` a más de 15 minutos **se rechaza** (no se recorta); un acompañamiento de un
    no operador o con `sin_factor` se rechaza con mensaje propio. La relación activa se exige al insertar una sesión
    con laboratorio (POC 23), salvo en una `pendiente`, que no admite laboratorio.
  - 6.3: `labden_dueno` conserva `UPDATE (id)` sobre `bitacora` y se le quitan `UPDATE`, `DELETE` y `TRUNCATE` de tabla. Causa:
    la comprobación de la llave foránea hacia `persona_laboratorio`, `cuentas` y `laboratorios` bloquea filas con
    `FOR KEY SHARE`, que PostgreSQL exige con `UPDATE` sobre al menos una columna; sin él, borrar una fila referenciada
    daría «permiso denegado» en vez de la violación de la llave (POC 80). El disparador rechaza todo `UPDATE` igual.
  - 5.3 y 7.1: `labden_dueno` puede ejecutar `laboratorio_actual()`, `modo_actual()` y `relacion_actual()` (PostgreSQL comprueba
    el permiso al crear una política que los llama, y las migraciones de cada módulo crean la plantilla de 5.3). Sin
    sesión devuelven nulo: no le dan datos. Los `GRANT EXECUTE` los da la dueña de las funciones (`SET LOCAL ROLE`),
    porque `labden_dueno` no puede dar permisos sobre objetos ajenos.
  - 7.1: `registrar_evento` acepta `p_sobre_tipo` en {`laboratorio`, `relacion`} (lista que crece con cada módulo); una
    pareja incompleta o un tipo desconocido da 22023; un objeto ajeno o inexistente da `P0002` con el mismo mensaje.
    `sesion_vigente_para_alta()` no aplica Q16 (lo que no dice el plan: se lee el estado antes del alta).
  - 8.1: POC 41 (`aceptar_invitacion`) y POC 52 (`crear_laboratorio`) existen en P3b; en P3a se portan como «la aplicación
    no ejecuta las funciones internas ni las de `labden_auth`» y «en acompañamiento ninguna función de la aplicación cambia
    datos del laboratorio salvo la bitácora»; las formas literales las trae P3b. POC 80 se adapta: una relación con
    bitácora no se puede borrar (llave foránea), así que se prueba la baja. POC 84: son 200,002 filas, no 200,003.
  - 8.2: `EST5EDT` no está en `pg_timezone_names` de PostgreSQL 18.6 (es una cadena POSIX válida para `AT TIME ZONE`, por
    eso el plan pedía rechazarla); la prueba la usa como rechazada, y `America/New_York` como aceptada.
  - 5.2 y 18: `normalizarCorreo` no existía; vive en `packages/contratos/src/correo.ts` y se prueba con el corpus de Q19.
    `db/entorno.ts` importa `zod` directo. **Corrección (revisión ronda 1):** lo que sí quedó en el diff es `zod` 4.6.7
    declarado en las `devDependencies` de la raíz (misma versión que ya usan los espacios de trabajo; el lockfile solo
    suma tres líneas y ningún paquete) y `kit.config.json` con `suitesDelNucleo` ampliado (sección 18). Las dos cosas
    van en el PR de P3a, que pide el OK de David para la declaración de `zod`.
  - 4 y 18: los scripts `bd:migrar` y `bd:instalar` de `package.json` entran en P3a (la tabla de la sección 4 los ponía en
    P3c); P3c suma `bd:semillas`.
- 2026-12-11 (revisión de P3a, ronda 1: `auditor-fable` sobre 0003, `revisor-spec` y `revisor-seguridad`). Cada
  corrección con su prueba, vista fallar antes con la migración anterior:
  - Renovar un acompañamiento con una fila nueva escribe `acompanamiento_renovacion` si cambia el vencimiento, y
    `acompanamiento_inicio` si el anterior ya había vencido (`auditor-fable`, condición 1).
  - Q16 compara con el estado **efectivo**: una `pasado` degradada por un reinicio deja de valer cuando la persona vuelve
    a tener factor (`auditor-fable`, condición 2).
  - `sesion_resolver` y `sesion_pendiente` miden los vencimientos con `clock_timestamp()` (`auditor-fable`, condición 3).
  - `validar_sesion` rechaza `vence = NULL` (alargaba la sesión hasta el tope; `revisor-seguridad`, hallazgo 1) y que
    `intentos_factor` baje.
  - `registro_sesiones` suma `operacion` (`alta`, `cambio`, `baja`): cada sesión cambiada o borrada también deja fila,
    como dice ADR-0002; `tocar_sesion` (solo `ultimo_uso`) no.
  - Cada migración repite `REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC` antes de `RESET ROLE`: ya no
    depende de los privilegios por defecto de `instalar` (`revisor-spec`, hallazgo 2).
  - El `CHECK` del correo baja a minúsculas con `pg_unicode_fast` (incorporada en PostgreSQL 18; da lo mismo que
    `toLowerCase()`): una mayúscula fuera de ASCII también se rechaza (`revisor-spec`, hallazgo 3). Esto cierra el riesgo
    que la sección 12 dejaba anotado.
  - `instalar` y `migrar` exigen `sslmode=verify-full` fuera de la propia máquina; `labden_auth` lleva
    `idle_in_transaction_session_timeout = 10s` y `lock_timeout = 5s`; `instalar` se detiene si una cuenta tiene una
    pertenencia distinta de la de T3; regenerar la matriz siempre falla la corrida (`revisor-seguridad`, menores 1, 3,
    4 y 5).
  - `sesiones` con `fillfactor = 80` y con índice por `laboratorio_id` (`revisor-seguridad`, rendimiento 1 y 3).
  - `suitesDelNucleo` suma `separacion-basica`, `bitacora`, `cuentas`, `ejecutor` y `limites-de-sesion`: 12 de las 15
    suites con base, el tope del `verificador` (`revisor-spec`, hallazgo 4 de la ronda 1 y 2 de la ronda 2).
- 2026-12-11 (revisión de P3a, ronda 2). `auditor-fable` dio APROBADO sobre 0003. Correcciones, cada una con su prueba
  vista fallar antes:
  - La guarda de TLS ya no lanza con una URL malformada (el error de `new URL` llevaba la clave; `revisor-seguridad`,
    importante A) y rechaza `host`/`hostaddr` en la consulta y `sslmode` repetido (menor 1).
  - `labden_auth` suma `transaction_timeout = 30s` (menor 2).
  - `comprobarPertenencias` exige las opciones exactas de T3 y exime solo el ADMIN sin INHERIT ni SET del propio
    instalador, que PostgreSQL 16+ da a quien crea un rol sin ser superusuario, como en Cloud SQL (`revisor-seguridad`,
    menor 3; `revisor-spec`, menor 1).
  - Reanimar con `UPDATE` un acompañamiento vencido escribe `acompanamiento_inicio` (`revisor-seguridad`, menor 4).
  - Pruebas de reloj con más margen (3 s y 4 s) y sigma final en el corpus de Q19 (`auditor-fable`, recomendación 4).
  - Para P3b: la unicidad de los módulos se garantiza con restricciones, no con `NOT EXISTS` sobre tablas con política
    (`auditor-fable`, recomendación 2). Para P3c: comprobar que la base es UTF8 antes de migrar (`pg_unicode_fast` lo
    exige; recomendación 5).
  - Quedan para David o para otro paso: que la clave de `labden_dueno` pueda saltarse «solo de agregar» con
    `SET ROLE labden_funciones` (`revisor-seguridad`, menor 2: anotarlo en `docs/AMENAZAS.md` es decisión suya); el fin
    del acompañamiento al retirar el identificador (va con el cierre de sesión de P5); retención de `bitacora` y
    `registro_sesiones` y limpieza de `enlaces`, `retos_webauthn` y `concesiones_alta` (P5 y P6); el `EXPLAIN` de una
    consulta con tres tablas con política (P3b, con las primeras tablas de módulo).
- 2026-12-12 (P3b, antes de fusionar; David): D-P3-4 (el sello del alta ata el contacto de rescate; cambia Q3, 7.2 y 8.3)
  y D-P3-5 (la bitácora que llega por ser titular exige el factor; 8.3) entran en 0005 y 0008, con su prueba; la
  descripción de `gestionar_equipo` se corrige (prevalece la SPEC). Pruebas: el sello con otro correo o teléfono de
  rescate da 42501; la titular sin factor no tiene `consultar_bitacora`, la Administradora por su rol sí.
- 2026-12-12 (implementación de P3c). Ajustes que salieron de construir y probar, todos con su prueba; ninguno es
  decisión de David:
  - 7.3: `mi_registro_de_cuenta(p_limite, p_antes_en, p_antes_id)`: el cursor lleva la hora **y** el identificador
    (SPEC de AUD 7c.4: «paginación por cursor (hora e identificador)»), los dos o ninguno, y el límite va de 1 a 100.
    Solo devuelve entradas a una sesión vigente en modo normal (con o sin laboratorio elegido): en acompañamiento o con
    la sesión `pendiente` no devuelve nada. La hora del cursor tiene microsegundos: P5 y P9 la llevan como texto, no
    como `Date`, que la corta a milisegundos y saltaría entradas (prueba con dos entradas a la misma hora).
  - 6.5: `eventos_cuenta` siembra solo `recuperacion_pedida`, el evento que escribe una función de P3. Que
    `instalar_primer_operador` lo escriba en el registro de la cuenta es del agente: AUD-040 cuenta «enlaces de
    recuperación pedidos». P5 y P6 agregan los demás eventos de ACC-081 con la función que los escribe.
  - 7.3: `instalar_primer_operador` además rechaza si ya existe una cuenta con ese correo que no es operador (la
    instalación no convierte una cuenta en operador); invalida el enlace anterior marcándolo usado (ADR-0008 sección 4:
    un enlace nuevo invalida los anteriores del mismo tipo); se ordena con un candado de transacción; devuelve
    `creado` o `reemitido`. Interna nueva: `escribir_registro_cuenta`. `labden_funciones` recibe solo las columnas que
    usa: `persona_id` de `credenciales`, `cuenta_id`, `tipo` y `usado_en` de `enlaces`, y no escribe `creado_en`
    (`revisor-seguridad`, menor 1).
  - 0009: `labden_dueno` conserva `UPDATE (id)` sobre `bitacora_cuentas`, con la misma salvedad de la llave foránea
    que la bitácora (registro de P3a).
  - `instalar`, paso 3, en `db/primer-operador.ts`: corre solo si llegan `LABDEN_PRIMER_OPERADOR_CORREO` y
    `LABDEN_PRIMER_OPERADOR_NOMBRE` (con `LABDEN_ORIGEN`), y solo en local con el criterio de ADR-0008 sección 3.1
    (`motivoNoLocal` en `db/entorno.ts`). Fuera de local no arranca y no toca la base. La función y el envío del correo
    van en una transacción: si el correo no sale, no queda nada. El correo en archivo (`CorreoEnArchivoLocal`) va por
    omisión a `~/.labden/correo-local/`, una carpeta 0700 de quien instala y fuera del repositorio, o a
    `LABDEN_CORREO_ARCHIVO`; comprueba la carpeta y el archivo ya abierto (dueño y permisos). El enlace es el de ADR-0008
    sección 4: `<origen>/auth/enlace#<token>`.
  - `instalar` se niega sobre una base que no es UTF8 (`auditor-fable`, recomendación 5 de la ronda 2 de P3a).
  - Semillas: `db/semillas/sembrar.ts` (`npm run bd:semillas`), con la conexión de administración de la base local y
    en una transacción; se niegan si la base ya tiene laboratorios. `docker-compose.yml` levanta la base local con la
    imagen fijada del arnés y el puerto solo en `127.0.0.1`.
- 2026-12-12 (revisión de código de P3c con `auditor-fable`, ronda 1: APROBADO CON CONDICIONES).
  - **Condición 1:** el PR de P3c presenta a David como propuestas por ratificar, no como decisiones suyas, tres ajustes
    del agente: (a) la instalación escribe `recuperacion_pedida` en el registro de la cuenta del operador; (b)
    `mi_registro_de_cuenta` no devuelve nada en acompañamiento (AUD-040 no habla del modo); (c) se rechaza una cuenta
    existente con ese correo que no es operador.
  - **Condición 2, contrato que P3c fija para P5** (el canje del enlace):
    - el hash guardado en `enlaces` es `sha256` del token **en texto base64url** (UTF-8), no de los 32 bytes crudos
      (`db/primer-operador.ts`); si P5 calcula otro hash, el enlace del primer operador nunca sirve y la instalación
      queda sin salida;
    - la emisión no mira `cuentas.activa`: GEN-036 («solo funciona para cuentas activas») se impone en el canje;
    - la hora del cursor de `mi_registro_de_cuenta` viaja como texto (P5 y P9), con su prueba de dos entradas en el
      mismo milisegundo.
  - Recomendaciones que no bloquean, anotadas para quien siga: la guarda de local no distingue un túnel a una base
    real en `127.0.0.1` (queda en AMENAZAS); la prueba del registro del servidor sería más fuerte con
    `log_parameter_max_length = -1` o comprobando los parámetros de la llamada; con las variables del operador
    puestas, `instalar` termina con error después de migrar si el operador ya activó su cuenta (Q9); la revisión
    experta antes de la ola 1b (D-0008-11) cubre emisión **y** canje.
- 2026-12-12 (después de fusionar P3c, #32). **David ratifica** los tres ajustes del agente que la condición 1 de
  `auditor-fable` le presentó: la instalación anota la emisión del enlace en el registro de la cuenta; el registro de
  la cuenta no devuelve nada en acompañamiento; la instalación no convierte en operador una cuenta que ya existe.
  Dejan de ser propuestas.
