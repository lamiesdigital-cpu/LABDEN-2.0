# Minado transversal de LABDEN instalación dedicada (LID): laboratorio (tenant), roles y permisos, inicio de sesión

Todo lo de este informe es evidencia para decidir, **por validar**. Retrata el sistema actual con sus huecos; no es una SPEC aprobada.

## 1. Encabezado

- **Repo leído:** repo LID (nombre de carpeta omitido), rama `dev`, commit `b6836c7c`. Solo lectura. La app está en `production-board-v2/`. Las rutas de abajo son relativas a `production-board-v2/apps/api/` salvo que se indique otra cosa.
- **SPEC contrastada:** `docs/specs/SPEC-GENERAL.md` de este repo. Es una plantilla vacía (versión 0.1, sin un solo requisito). Por eso todo sale **«solo en el código»**. Es lo esperado.
- **Fecha:** 2026-12-10.
- **Alcance:** tres capacidades transversales (separación de laboratorio, roles y permisos, inicio de sesión). Nada más.
- **Regla de privacidad:** el repo es de un laboratorio concreto. Lo propio de ese laboratorio va marcado «propia del laboratorio → candidata a configuración sin valor de fábrica» y sin el dato concreto. Nombres de clientes, personas, correos, dominios y datos del Keycloak: `[omitido]`.
- **Archivos leídos** (aprox. 14 por capacidad, con solapes): `src/laboratorio.js`, `src/conexiones.js`, `src/config.js`, `src/app.js`, `src/security.js`, `src/oidc.js`, `src/comun.js`, `src/runtime-privileges.js`, `src/database-identity.js` (solo la frontera de privilegios), `src/customer-access.js`, `src/order-access.js`, `src/roles-propuestos.js`, `src/modulos/configuracion.js` (cabecera y usuarios), `src/modulos/captura-usuarios-portal.js`, `src/vincular-identidad.js` (parcial), `src/instalar.js` (parcial), `src/orders.js` (cabecera), `src/modulos/cuenta.js` (cierre de sesiones). Migraciones `001`, `020`, `057` (por búsqueda), `065` (por búsqueda), `078` (por búsqueda), `242`, `243`, `249`, `253`, y por conteo `244`–`265`. Además `deploy/railway/web/default.conf.template` (por búsqueda) y `specs/19-plataforma/spec.md` y `specs/16-configuracion/spec.md` (por búsqueda de términos).
- **Pendiente de minar** (no alcanzó el tope de 15 o no era de este alcance):
  - `src/modulos/cuenta.js` (solo se leyó el cierre de otras sesiones), `src/dominio/captura-actores.js` y `src/dominio/crm.js` (validación de política de actores del portal).
  - Cuerpo de `accept_user_invitation` (migración 057) y de las funciones `admin_define_role` y `capture_*portal*` (173/174).
  - Cuerpos de las ~124 funciones `SECURITY DEFINER` (73 en 248, 51 en 249) para confirmar que cada una filtra por laboratorio.
  - Las pruebas citadas (`test-erp/rls-*.test.js`, `test-aislado/rls-etapa3.test.js`, `test-erp/negar-por-defecto-a3.test.js`, `test-erp/alta-invitacion.test.js`, `test-erp/captura-usuarios-portal.test.js`, `test-erp/oidc-par.test.js`, `test-erp/cliente-laboratorio-filtro.test.js`): solo se leyó la cabecera de `rls-sesion-laboratorio.test.js`. **No se corrieron ni se verificó que pasen.**
  - Las 40 y tantas migraciones de privilegios en `src/privilegios/` (solo se leyó el mecanismo).
  - Web (`apps/web`): no se leyó. No sé qué pantalla muestra a cada rol.
  - Configuración del proveedor de identidad (realm, clientes): fuera del repositorio de código y marcada como propia del laboratorio.

## 2. Resumen de auditoría

| Salida | Cantidad |
|---|---|
| Coincide | 0 |
| Difiere | 0 |
| Solo en el código | 48 (10 MIN-TEN, 19 MIN-ROL, 19 MIN-AUT; la SPEC-GENERAL no tiene ningún requisito) |
| Solo en la SPEC | 0 |
| Riesgos | 8 |

De los 48 minados, 8 son total o parcialmente propios del laboratorio y quedan como candidatos a configuración sin valor de fábrica: MIN-TEN-010, MIN-ROL-011, MIN-ROL-013, MIN-ROL-018, MIN-AUT-006, MIN-AUT-007, MIN-AUT-014 y MIN-AUT-018. Las contradicciones entre las specs migradas del repo y el código son **dudas** (§6), no discrepancias con esta SPEC.

## 3. Riesgos

Van arriba y aparte. El caso es entrada → daño.

| # | Dónde | Caso concreto (entrada → daño) | Gravedad estimada |
|---|---|---|---|
| R1 | `src/oidc.js:243-249`, `src/security.js:13-17` | La sesión nace con `expires_at='infinity'` y cookie sin `maxAge`. No hay vencimiento por tiempo ni por inactividad, y no hay segundo factor. Entrada: un equipo compartido de recepción queda con la sesión abierta, o el navegador restaura la cookie de sesión al reabrirse. Daño: quien use ese equipo después actúa como esa persona indefinidamente, también si es de Administración (que administra accesos y ve dinero). Solo la corta cerrar sesión, suspender a la persona o revocar el contexto. Es decisión anotada del cliente y de David (2026-10-21), pero es un riesgo para el sistema destino. | Alta |
| R2 | `migrations/243_...sql:13`, `migrations/249_...sql:7`; `src/conexiones.js:31` | RLS está en `ENABLE` **sin `FORCE`**. El dueño de las tablas (`[app]_owner`) es superusuario y se salta RLS. Las ~124 funciones `SECURITY DEFINER` (248:28, 249:29) también. Además la variable `[app].laboratory_id` la puede cambiar la propia sesión del rol de la app (el código lo admite: «protege contra filtros olvidados, no contra SQL arbitrario»). Entrada: una inyección de SQL, o un `SET [app].laboratory_id = '<otro uuid>'` desde cualquier consulta con SQL libre. Daño: en un sistema de varios laboratorios, la sesión vería las filas de otro laboratorio. Hoy es un solo laboratorio por instalación, así que el daño actual es nulo; para un destino multilaboratorio, RLS **no** es una barrera fuerte. | Media hoy; alta si el destino es multilaboratorio |
| R3 | `migrations/249_...sql:11-18,29-31`, `migrations/001_capture.sql:1-4,59-62` | Tablas sin `laboratory_id` y fuera de RLS: `laboratory_context`, `oidc_attempts` y `permissions`. `accept_user_invitation` busca `user_identities` por emisor y cuenta, **sin laboratorio**, y `user_identities` tiene llave `(issuer, subject)` global. Entrada: una misma persona del proveedor de identidad que necesite acceso en dos laboratorios. Daño: el modelo no lo soporta (una cuenta pertenece a una sola persona de una sola instalación). Un destino multilaboratorio tendría que rediseñarlo, y `laboratory_context` es una sola fila (`singleton`). | Media (estructural) |
| R4 | `src/config.js:85-86` | En producción `DB_SSL=disable` es un valor admitido (el predeterminado es `require` con `rejectUnauthorized: true`). Entrada: variable mal puesta en el despliegue. Daño: contraseña y datos de pacientes viajan sin cifrar entre la API y la base. | Media-baja |
| R5 | `src/app.js:58-61,145,193` | Se registra la IP de origen junto con el `user_id` en cada petición, y la IP se toma de `X-Real-IP`, que según el propio comentario «puede venir del cliente» hasta confirmar que el borde la reemplaza (pendiente declarado). Daño uno: dato personal (IP + usuario) en registros. Daño dos: quien falsifique la cabecera contamina la bitácora; el límite por IP del proxy (`deploy/railway/web/default.conf.template:20-23`) depende de que el borde la fije bien. | Media-baja |
| R6 | `src/config.js:70-77` | La configuración de desarrollo trae una contraseña de base y un secreto de cliente OIDC conocidos (de ejemplo, «no son secretos»). Quedan acotados porque `resolverLaboratorio` rechaza que una configuración de desarrollo abra un laboratorio de producción (`src/laboratorio.js:8`) y viceversa. Entrada: `APP_ENV=desarrollo` contra una base real por error. Daño: la base de producción se abre con credenciales públicas; lo frena la comprobación del entorno del laboratorio, no la credencial. | Baja |
| R7 | `src/order-access.js` (`operationalOrder`, lista de campos) | La proyección operativa de una orden que ve un contexto de dentista o de clínica incluye `captured_by` y `submitted_by` (identificadores de usuarios internos). Un comentario de la misma carpeta dice que nunca debe salir `captured_by` en los datos clínicos. Entrada: un dentista abre su orden. Daño: ve el identificador interno de quien la capturó (no el nombre). Falta confirmar con el cliente si es intencional. | Baja |
| R8 | `src/security.js:44-48` | `has()` y `requirePermission()` aceptan una concesión de **cualquier** alcance (`dentista` y `solicitante_vinculado` incluidos) como si fuera de laboratorio. En `src/` no encontré quién llama a `has` ni a `requirePermission` fuera de `security.js`; `allowed` sí se usa en `surtido.js` y `surtido-queries.js`. Entrada: un futuro uso de `has()` en una ruta nueva. Daño: un permiso restringido a un dentista se leería como permiso global. Es una trampa latente, no un fallo actual. | Baja |

Nota sobre rutas de cliente tomado del navegador: no encontré ninguna ruta que tome el laboratorio del cuerpo, la URL o una cabecera (`git grep` de `laboratory_id|lab_id|labId|x-lab` sobre body, query, params y headers en `src/` sin coincidencias de lectura de entrada). Lo que el navegador sí envía es el **identificador de contexto de captura** (`X-Order-Context`, `src/orders.js:15-18`), que el servidor valida contra el usuario de la sesión (`src/customer-access.js:14-17`). El navegador elige, pero nunca aporta los atributos.

## 4. Tabla de discrepancias para David

No hay discrepancias con SPEC-GENERAL (está vacía). Lo siguiente son los puntos del código que conviene decidir antes de convertirlos en SPEC del sistema destino. Cada fila lleva las tres salidas de `REVIEW.md`.

| # | Punto | Qué hace el código hoy | Prevalece la SPEC | Prevalece el código | Manda el cliente |
|---|---|---|---|---|---|
| D1 | Vencimiento de sesión (R1) | Nunca vence; sin segundo factor | La SPEC define vencimiento (por tiempo o inactividad) y/o segundo factor para roles con dinero o administración | Se documenta «sesión sin vencimiento» como regla, con el riesgo aceptado | Propia del laboratorio: va fila a `docs/PREGUNTAS-CLIENTE.md` |
| D2 | Fuerza del aislamiento entre laboratorios (R2, R3) | Un laboratorio por instalación; RLS sin `FORCE`, sin `laboratory_id` en 3 tablas | La SPEC exige multilaboratorio con RLS `FORCE`, rol sin dueño superusuario y variable de sesión inmodificable | Se documenta «un laboratorio por instalación» y RLS como defensa en profundidad | Decide David (modelo de clientes está «pendiente» en `AGENTS.md` §0) |
| D3 | Techo de delegación de accesos | Quien tiene `configuracion.usuarios` define roles y los asigna a otros sin techo; no a sí mismo ni con el permiso protegido (`migrations/020_...sql:72,106-114`) | La SPEC fija un techo de privilegios del actor | Se documenta «delegación libre» | Ya hay decisión del lado de LID (DV-1130-05, según su spec 16); David confirma si la hereda |
| D4 | Qué ve el dentista de la orden (R7) | Incluye `captured_by` y `submitted_by` | La SPEC lista los campos del portal y excluye identificadores internos | Se documenta tal cual | Confirma el cliente |
| D5 | TLS de la base en producción (R4) | Se permite desactivarlo con una variable | La SPEC prohíbe `disable` fuera de desarrollo (`AGENTS.md` §4) | Se conserva el valor admitido | No aplica |

## 5. Requisitos minados (todos «por validar»)

Todos son **«solo en el código»**: SPEC-GENERAL no los menciona. Prefijo `MIN-TEN` (laboratorio), `MIN-ROL` (roles y permisos), `MIN-AUT` (inicio de sesión). Dónde se hace cumplir lleva `ruta:línea` o función. «Prueba» dice el archivo que existe, no que pase.

### 5.1 Laboratorio (tenant)

**MIN-TEN-001 · Invariante.** Cada instalación DEBE tener exactamente una fila en `laboratory_context`, y su `id` es único. Entidades: `laboratory_context`. Cumplimiento: `migrations/001_capture.sql:1-4` (`singleton` con `CHECK`, `id` único, `environment` entre `desarrollo` y `produccion`). Prueba: `test-erp/rls-sesion-laboratorio.test.js` (existe). Por validar.

**MIN-TEN-002 · Requisito.** CUANDO la API arranca → ENTONCES lee `laboratory_context` con una conexión de arranque, y si no hay exactamente una fila, o el `labId` configurado no coincide, o el entorno de la base no es el de la configuración, **no arranca** (error). Escenarios: (a) base sin fila → error «Laboratorio no configurado»; (b) base de producción con configuración de desarrollo → error. Entidades: `laboratory_context`. Cumplimiento: `src/laboratorio.js:3-9`, `src/app.js:77`. Por validar.

**MIN-TEN-003 · Invariante.** El laboratorio de una petición DEBE salir de la base, resuelta por el servidor al arrancar (`config.labId`); nunca del body, la URL ni cabeceras del navegador. Cumplimiento: `src/laboratorio.js:9`, `src/app.js:77-78`, `src/security.js:18-23` (todas las consultas de sesión filtran por `config.labId`). Evidencia negativa: `git grep` sin lecturas de laboratorio desde la entrada. Por validar.

**MIN-TEN-004 · Requisito.** CUANDO el pool del rol de la app abre una conexión → ENTONCES esa conexión lleva fijada la variable de sesión `[app].laboratory_id` en el paquete de arranque (atómico, sin sentencia aparte); si el identificador no es un UUID, se lanza un error al armar el pool (falla cerrado). Escenario: `labId` no UUID → `TypeError`. Cumplimiento: `src/conexiones.js:32-36` (`dbConLaboratorio`), `src/conexiones.js:42-44` (`poolRuntime`), `src/app.js:78`. Prueba: `test-erp/rls-sesion-laboratorio.test.js` (la cabecera dice que comprueba cada pool, incl. el del planificador). Por validar.

**MIN-TEN-005 · Invariante.** `public.laboratorio_sesion()` DEBE devolver el UUID de la sesión o `NULL` (nunca «todos») si la variable falta, está vacía o no es un UUID de 36 caracteres válido. Cumplimiento: `migrations/242_rls_etapas_0_1.sql:34-38`, redefinida más barata e igual de cerrada en `migrations/253_laboratorio_sesion_barata.sql:23-30`. Prueba: `test-aislado/rls-etapa3.test.js` (citada por la propia 253:8). Por validar.

**MIN-TEN-006 · Invariante.** Toda tabla con `laboratory_id` DEBE tener RLS encendido con una política `laboratory_id = laboratorio_sesion()` en `USING` y `WITH CHECK` para el rol de la app. Estado: 243 (16 tablas de logística), 245 (78 de órdenes y captura), 246 (55 de inventario), 247 (40 de producción y calidad), 248 (60 de clientes y finanzas), 249 (48 de plataforma y salud) suman **297 de 297**; luego 261 y 264 añaden una tabla cada una con la misma política. `ENABLE` sin `FORCE`. Las migraciones 244, 250–260, 262, 263 y 265 no tocan RLS (conteo por búsqueda). Excepciones: `laboratory_context` y `oidc_attempts` (sin `laboratory_id`); la tabla `permissions` y las de identidad de la base tampoco lo tienen. Cumplimiento: `migrations/243_...sql:13-15`, `migrations/249_...sql:1-10,86-88`. Prueba: `test-erp/rls-*.test.js` (la 249 dice que una prueba falla si una tabla con `laboratory_id` queda sin RLS). Ver R2, R3. Por validar.

**MIN-TEN-007 · Invariante.** El rol de la app (`[app]_api`) NO DEBE ser superusuario ni tener `CREATEROLE`, `CREATEDB`, `REPLICATION` ni `BYPASSRLS`; no debe haber privilegios por defecto personalizados ni permiso de crear tablas temporales. El migrador y el semillero lo rechazan con `PERMISOS_INCOMPATIBLES`. Cumplimiento: `src/database-identity.js:134-143` y la comprobación de TEMPORARY justo después. El rol se crea con `LOGIN` y sin contraseña en `migrations/001_capture.sql:167-168`; la contraseña la pone el migrador (`src/migrate.js:175`). Por validar.

**MIN-TEN-008 · Invariante.** Los privilegios del rol de la app DEBEN coincidir con un contrato escrito a mano por migración (tabla a tabla, columna a columna), y el migrador y el semillero rechazan la divergencia. Cumplimiento: `src/runtime-privileges.js:1-50,99-133`, contratos en `src/privilegios/*.js`. Por validar.

**MIN-TEN-009 · Requisito.** CUANDO una petición necesita el laboratorio fuera de la API (migrar, instalar, auditar) → ENTONCES se conecta como dueño con credenciales de administración, que la API no usa. Cumplimiento: `src/config.js:100-102,144-147` (`ownerDb`). Por validar.

**MIN-TEN-010 · Requisito (propio del laboratorio → candidata a configuración sin valor de fábrica).** CUANDO una función necesita la fecha o la hora operativa → ENTONCES usa la zona horaria del laboratorio (configurable por `LAB_TIMEZONE`); sin zona válida el servidor no arranca. El valor de fábrica actual es `[omitido]` (la zona concreta del laboratorio). Cumplimiento: `src/config.js:16`, `src/app.js` (`assertLaboratoryTimezone`). Por validar.

### 5.2 Roles y permisos

**MIN-ROL-001 · Invariante.** Un usuario DEBE tener sus permisos como unión de sus concesiones directas (`user_grants`) y las de los roles de que es miembro (`role_permissions`), cada una con alcance `laboratorio`, `dentista` (con un dentista concreto) o `solicitante_vinculado`. El `CHECK` exige dentista si y solo si el alcance es `dentista`. Cumplimiento: `src/security.js:25-30`, `migrations/001_capture.sql:27-50`. Por validar.

**MIN-ROL-002 · Invariante.** Los permisos DEBEN recalcularse en cada petición desde la base, no desde un dato guardado en la sesión ni enviado por el navegador. `auth_revision` sirve solo para presentación. Cumplimiento: `src/security.js:18-31`, `src/customer-access.js:13`. Por validar.

**MIN-ROL-003 · Invariante.** Toda ruta de `/api` y `/auth` DEBE declarar su acceso con una y solo una forma (`permisos`, `sesion` o `publica`); la que no, responde 403 `RUTA_NO_DECLARADA` antes de su manejador y deja una línea de registro. Una ruta que declara permisos o sesión exige sesión vigente antes de su manejador. Cumplimiento: `src/comun.js:27-44`, `src/app.js:150-168`. Prueba: `test-erp/negar-por-defecto-a3.test.js` (existe). Por validar.

**MIN-ROL-004 · Requisito.** CUANDO una ruta de lectura o de comando declara permisos → ENTONCES exige alguno con alcance `laboratorio`; el orden es sesión (401), permiso (403, sin revelar si el recurso existe), parámetros (400), recurso (404). En comandos, CSRF se comprueba antes de validar el cuerpo, y la autorización se repite bajo bloqueo. Cumplimiento: `src/comun.js:49-52,62-114`. Por validar.

**MIN-ROL-005 · Invariante.** La base DEBE repetir la autoridad de las operaciones de administración de accesos: `admin_*` y `require_command_authority` comprueban que el actor esté activo, tenga el permiso con alcance laboratorio y haya reservado la operación. Cumplimiento: `migrations/020_administracion_accesos.sql:40-47`. Por validar.

**MIN-ROL-006 · Invariante.** `configuracion.usuarios` (administrar accesos) es un permiso **protegido**: solo lo concede el propietario de la base, directo a personas y nunca por rol. Un rol que lo contenga no se define ni se asigna (403 `PERMISO_PROTEGIDO`). Cumplimiento: `migrations/020_...sql:58-62,77,106-114`, `src/roles-propuestos.js:46-53`, `src/modulos/configuracion.js:53,332`. Por validar.

**MIN-ROL-007 · Requisito.** CUANDO alguien intenta cambiar sus propios roles o su propio estado, o modificar un rol del que es miembro → ENTONCES 403 `AUTOMODIFICACION_NO_PERMITIDA`. Escenario: un administrador de accesos se desactiva a sí mismo → rechazado. Cumplimiento: `migrations/020_...sql:72,112,140`. Por validar.

**MIN-ROL-008 · Requisito.** CUANDO se suspende a una persona que tiene el permiso protegido → ENTONCES 403 `PERMISO_PROTEGIDO` (solo el propietario la suspende). CUANDO se suspende a cualquier otra → ENTONCES sube `auth_revision`, se revocan todas sus sesiones y queda auditoría con el número de sesiones cerradas. Cumplimiento: `migrations/020_...sql:143-151`. Por validar.

**MIN-ROL-009 · Requisito.** CUANDO se asigna o retira un rol → ENTONCES sube `auth_revision` del usuario. Los permisos nuevos valen desde la siguiente petición (no se revocan sesiones). Cumplimiento: `migrations/020_...sql:84,123`, `src/security.js`. Por validar.

**MIN-ROL-010 · Invariante.** Un rol no puede contener permisos fuera de alcance laboratorio para ser administrable por la API; si los tiene, 403 `ROL_NO_ADMINISTRABLE`. Cumplimiento: `migrations/020_...sql:113-114`, `src/modulos/configuracion.js:167`. Por validar.

**MIN-ROL-011 · Requisito (propio del laboratorio → candidata a configuración sin valor de fábrica).** CUANDO se instala → ENTONCES se crean una cuenta de administración con `configuracion.usuarios` directo y un rol de administración con todos los permisos salvo los protegidos y los de «pagos y costos», más 10 roles **propuestos** rotulados «· propuesta» (coordinación, técnico, calidad, almacén, logística, mensajero, finanzas, dirección, recepción, pagos y costos). Los nombres y la matriz exacta son decisiones del laboratorio [omitidas]. Mecanismo genérico reutilizable: «roles de partida editables en Configuración». Cumplimiento: `src/roles-propuestos.js:10-58`, `src/instalar.js:60-80`. Por validar.

**MIN-ROL-012 · Invariante (mecanismo genérico).** Ver o pagar dinero DEBE ser un permiso aparte («pagos y costos»: destajo, nómina, costos de inventario), que ningún otro rol de partida trae salvo Dirección. Permisos concretos como mecanismo: `src/roles-propuestos.js:9`. Los nombres de permisos son del laboratorio; el principio «dinero = permiso separado» es candidato a requisito. Por validar.

**MIN-ROL-013 · Requisito (mecanismo de cuatro ojos, solo genérico).** CUANDO alguien registra un ajuste, aprueba, paga o reversa → ENTONCES la regla de separación activa lo obliga a ser **otra persona** que quien hizo el paso previo. Cinco reglas de fábrica activas (autoajuste, ajuste y aprobación, aprobación y pago, pago y reverso, cancelación con ajustes) y una sexta («quien calcula no aprueba») **sin valor de fábrica**; apagar cualquiera exige un permiso propio y deja la excepción en la bitácora. En compras, «aprobador distinto» viene encendido. Cumplimiento: `src/ajustes/destajo.js:29-47`, `src/ajustes/inventarios.js:30-35`, migración `065`. Solo se documenta el mecanismo; las reglas de nómina son del laboratorio. Por validar.

**MIN-ROL-014 · Requisito.** CUANDO una persona de una clínica o un dentista usa el portal → ENTONCES opera dentro de un **contexto** (`independent_dentist`, `clinic_dentist`, `clinic_admin`, `clinic_staff`, o internos `lab_staff`, `lab_admin`, `technician`), que el servidor lee de la base para ese usuario; el navegador solo elige el identificador, nunca los atributos. Un contexto ajeno o inactivo → 403. Cumplimiento: `src/customer-access.js:14-45`, `src/order-access.js:3-4,29-37`, `src/orders.js:15-18`. Por validar.

**MIN-ROL-015 · Requisito.** CUANDO un contexto de portal consulta una orden → ENTONCES solo la ve si es del mismo laboratorio y cliente, y: dentista independiente o administrador de clínica ve las de su cliente; dentista de clínica, solo las que él solicitó; personal de clínica, las de su cliente dentro de su alcance de dentistas y sucursales (si está restringido); técnico, solo las asignadas a él. Escenario: un dentista de clínica pide una orden ajena de la misma clínica → «no encontrado» (404), no 403. Cumplimiento: `src/order-access.js:49-71,114-116`, `src/customer-access.js:71-77,86-93`. Por validar.

**MIN-ROL-016 · Requisito.** CUANDO un contexto de portal intenta ver importes → ENTONCES solo los ve el dentista independiente o el administrador de clínica; dentistas y asistentes de clínica los ven únicamente si la casilla de su clínica («mis dentistas ven los precios») está encendida; sin fila vigente equivale a apagada. Cumplimiento: `src/order-access.js:57-60`, `src/customer-access.js:6-9,31-33`. Por validar.

**MIN-ROL-017 · Requisito.** CUANDO un contexto de portal ve archivos de una orden → ENTONCES solo los de visibilidad `operational`, o también `commercial` si ve importes; un archivo sin clasificación verificada se niega. Cumplimiento: `src/order-access.js:174-182`. Por validar.

**MIN-ROL-018 · Requisito (candidata a configuración).** CUANDO un dentista independiente intenta usar el portal → ENTONCES responde 422 `OPCION_NO_DISPONIBLE` salvo que el ajuste `clientes.independientes.portal_independientes` esté encendido. Hoy está apagado («el laboratorio captura sus pedidos»). Cumplimiento: `src/customer-access.js:10-11,131-135`. Por validar.

**MIN-ROL-019 · Requisito.** CUANDO un administrador de clínica pide el alta de un usuario del portal → ENTONCES solo queda una solicitud pendiente; no crea invitación ni usuario. Gestionar cuentas del portal (suspender, dar de baja) exige `configuracion.usuarios`; el portal no recibe roles internos. Cumplimiento: `src/modulos/captura-usuarios-portal.js:48-76`, `src/modulos/configuracion.js:339`. Por validar.

### 5.3 Inicio de sesión

**MIN-AUT-001 · Requisito.** CUANDO alguien abre `/auth/login` → ENTONCES se genera un intento con `state`, `nonce` y PKCE S256 ligado a ese navegador por una cookie `[app]_oidc` de 5 minutos, y se redirige al proveedor con `prompt=login`. Si el proveedor publica PAR (RFC 9126), los parámetros viajan de servidor a servidor; si no, van en la URL. Cumplimiento: `src/oidc.js:170-191`, `src/oidc.js:127-139`. Prueba: `test-erp/oidc-par.test.js` (existe). Por validar.

**MIN-AUT-002 · Requisito.** CUANDO vuelve el proveedor a `/auth/callback` → ENTONCES el intento se consume una sola vez (borrado atómico, también si el canje falla), se verifican estado, nonce y verificador PKCE, y se exige `id_token`. Un intento ausente, vencido, reutilizado o con canje fallido → 400, sin crear sesión; en navegación se muestra una página fija con una acción para iniciar de nuevo. Cumplimiento: `src/oidc.js:193-208`. Por validar.

**MIN-AUT-003 · Requisito.** CUANDO el canje es válido → ENTONCES la persona entra solo si su identidad `(emisor, cuenta)` está vinculada a un usuario **activo** del laboratorio; si no, 403 `IDENTIDAD_NO_VINCULADA` con el mismo texto sin revelar la cuenta. Cumplimiento: `src/oidc.js:213-214,229`. Por validar.

**MIN-AUT-004 · Requisito.** CUANDO una cuenta gestionada como usuario de portal tiene todos sus contextos suspendidos y ninguna autoridad interna → ENTONCES no se abre sesión (403 `IDENTIDAD_NO_VINCULADA`). Conserva el acceso si tiene otro contexto activo o una concesión o rol interno. Cumplimiento: `src/oidc.js:230-240`. Por validar.

**MIN-AUT-005 · Requisito.** CUANDO se abre una sesión nueva → ENTONCES se genera un token aleatorio de 32 bytes, solo se guarda su huella SHA-256 con un token CSRF propio, y se **revoca la sesión que el navegador presentaba** (las demás sesiones del usuario siguen abiertas). La cookie es `HttpOnly`, `SameSite=Lax`, `Secure` salvo en desarrollo, sin `maxAge`. Cumplimiento: `src/oidc.js:5,241-249`, `src/security.js:2-3`. Por validar.

**MIN-AUT-006 · Invariante (propia del laboratorio → candidata a configuración sin valor de fábrica).** Una sesión NO vence por tiempo ni por inactividad: `expires_at='infinity'`, nunca se limpian filas. La cortan cerrar sesión, suspender o dar de baja a la persona y revocar el contexto. Decisión anotada en el código como del cliente y de David (2026-10-21). El ajuste de caducidad se retiró (`src/ajustes/base.js:26`). Cumplimiento: `src/oidc.js:243-246`, `src/security.js:13-17`. Ver R1 y D1. Por validar.

**MIN-AUT-007 · Invariante (propia del laboratorio → candidata a configuración sin valor de fábrica).** Nadie entra con segundo factor. La columna `sessions.second_factor` existe (migración 057) pero no encontré código que la ponga en verdadero ni que la lea (búsqueda en `src/`). Decisión anotada, propia del laboratorio. Cumplimiento: `src/oidc.js:243-246`, `migrations/057_alta_por_invitacion.sql:37`. Por validar.

**MIN-AUT-008 · Requisito.** CUANDO una petición a `/api/` trae cookie de sesión → ENTONCES, en una sola sentencia, se valida la sesión (huella, laboratorio, no revocada, usuario activo, `expires_at` futuro) y se mueve `last_seen_at`; sin sesión vigente, 401 `SESION_REQUERIDA`, incluso en rutas públicas de `/api/` si la cookie está vencida o revocada. Cumplimiento: `src/security.js:17-43`, `src/app.js:181`. Por validar.

**MIN-AUT-009 · Requisito.** CUANDO se hace una escritura → ENTONCES exige el encabezado `Origin` igual al origen configurado y el `X-CSRF-Token` igual al de la sesión (comparación en tiempo constante); si no, 403 `CSRF_INVALIDO`. Los GET no cambian estado. Cumplimiento: `src/security.js:7-11,49-51`, `src/app.js:182-186`. Por validar.

**MIN-AUT-010 · Requisito.** CUANDO alguien cierra sesión (`POST /auth/logout` o `/auth/salir`) → ENTONCES exige sesión, `Origin` y CSRF, revoca la sesión local y borra la cookie; `/auth/salir` además responde la dirección de cierre del proveedor (si no responde, la sesión local queda cerrada igual y la dirección es `/`). El `GET /auth/salir` solo redirige y no cambia estado. Cumplimiento: `src/oidc.js:301-322`. Por validar.

**MIN-AUT-011 · Requisito.** CUANDO una persona pide «cerrar otras sesiones» → ENTONCES se revocan las demás sesiones del ERP de ese usuario, la actual sigue abierta y queda auditoría; **no** se cierra la sesión del proveedor de identidad (otro dispositivo podría volver a entrar). Cumplimiento: `src/modulos/cuenta.js:114-123`. Por validar.

**MIN-AUT-012 · Requisito.** CUANDO el proveedor de identidad no responde → ENTONCES la API arranca igual (descubrimiento diferido con reintento de 1 a 30 s), `/auth/login` responde 503 `PROVEEDOR_IDENTIDAD_NO_DISPONIBLE` y las sesiones abiertas siguen valiendo. `/api/v1/salud` informa el estado sin decidir con él. Cumplimiento: `src/oidc.js:75-121`, `src/app.js` (ruta de salud). Por validar.

**MIN-AUT-013 · Requisito.** CUANDO se destina el regreso tras el login → ENTONCES solo se aceptan rutas internas de la propia aplicación (sin URL absoluta, sin `//host`, sin `..`); si no, se va a la pantalla predeterminada. Cumplimiento: `src/oidc.js:145-148`. Por validar.

**MIN-AUT-014 · Requisito (entrada del dentista y de cualquier persona externa).** CUANDO Administración invita a alguien → ENTONCES el sistema genera un código de 43 caracteres de un solo uso que vence a las **72 horas**; solo se guarda su huella; el código viaja una sola vez en la respuesta del comando que lo generó (una repetición o una respuesta perdida no lo vuelven a mostrar). La persona abre `/auth/invitacion#<código>` (el fragmento no llega al servidor), elige entrar con cuenta existente o crear una (`prompt=create`) y el código se **consume en el callback**, con la cuenta ya validada. Enviar el formulario no consume nada. Se exige `Origin` en el POST. Las 72 h son propias del laboratorio → candidata a configuración. Cumplimiento: `src/oidc.js:68-73,261-299`, `src/modulos/configuracion.js:265-300`, `migrations/057_alta_por_invitacion.sql:59-60`. Prueba: `test-erp/alta-invitacion.test.js` (existe). Por validar.

**MIN-AUT-015 · Requisito.** CUANDO se acepta una invitación → ENTONCES, en la misma transacción, se vincula la identidad, se crea o completa el usuario con los roles propuestos, la invitación pasa a `vinculada` y queda bitácora. Si la cuenta ya tenía acceso, 409 `IDENTIDAD_YA_VINCULADA` y la invitación sigue pendiente. Un rol propuesto con permiso protegido → rechazado. Cumplimiento: `src/oidc.js:215-228`, `src/modulos/configuracion.js:332-339`. Por validar.

**MIN-AUT-016 · Invariante.** Una cuenta de servicio NO DEBE iniciar sesión: existe una sola, «sistema (planificador)», con `users.system_kind` no nulo, siempre inactiva, sin identidad del proveedor ni sesiones ni permisos. Esa regla se repite en una restricción de la base y en disparadores. No aparece en la lista de usuarios. Cumplimiento: `migrations/078_usuario_sistema_tareas_excedente_cxp.sql:18-19,22,28-39`, `src/modulos/configuracion.js:207-209`. Por validar.

**MIN-AUT-017 · Requisito (herramienta del dueño).** CUANDO el dueño de la base reemplaza la identidad de una cuenta (`vincular-identidad`) → ENTONCES retira las cuentas anteriores, sube `auth_revision`, revoca todas sus sesiones y deja auditoría con quién lo ejecutó. No concede permisos. Cumplimiento: `src/vincular-identidad.js:30-58` (rango de líneas aproximado, parcial). Por validar.

**MIN-AUT-018 · Invariante (a nivel de despliegue).** El proxy del portal limita por IP los inicios de sesión (10 por minuto), las invitaciones (5 por minuto) y las subidas (2 por minuto), con respuesta 429. La API no tiene límite propio. Cumplimiento: `deploy/railway/web/default.conf.template:20-23`. Los valores son de despliegue. Por validar.

**MIN-AUT-019 · Invariante.** Las respuestas llevan cabeceras de seguridad (`Cache-Control: no-store`, `X-Content-Type-Options`, `CSP` restrictiva, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cross-Origin-Resource-Policy`, y HSTS en producción). Los errores 401 y 403 y los rechazos CSRF dejan una línea de registro sin cuerpo, cookie ni cabeceras. Cumplimiento: `src/app.js:174-180,205-208`. Ver R5 sobre la IP. Por validar.

## 6. Dudas

Lo que el código no deja claro, o donde las specs migradas del repo y el código no coinciden. No se resolvió ninguna.

1. **Sesión de portal que caduca (contradicción con el código).** `docs/specs/SPEC-CAPTURA-ORDEN.md` (fila CA-017, línea 8483) y `docs/specs/CONCILIACION-CAPTURA-ORDEN.md:45` esperan que una sesión de portal caduque tras inactividad (la conciliación habla de 31 minutos). No encontré tal vencimiento en `src/` (la sesión es `infinity`; el ajuste de caducidad se retiró en `src/ajustes/base.js:26`). `docs/tareas/CAPTURA-DECISIONES-CIERRE.md:516` dice «sin segundo factor para nadie» y «la sesión no se cierra por inactividad». ¿Cuál es vigente?
2. **Spec 19, `PLA-FR-076` y `PLA-D-08`.** El texto dice «ninguna migración activa seguridad por filas», aunque el propio documento marca la decisión como sustituida (DV-1130-04). El código ya tiene RLS en 299 tablas. La spec queda desactualizada en ese punto.
3. **Segundo factor.** `specs/19-plataforma` (`PLA-D-07`) dice que `production-board-v2/docs/ERP-DECISIONES-PENDIENTES.md` aún pide segundo factor para Administración, mientras PLA-09 dice «sin segundo factor». El código no lo implementa. ¿Es una decisión final del laboratorio o un pendiente?
4. **`sessions.second_factor`.** La columna existe (057) y no encontré quién la escribe ni la lee. ¿Código muerto o parte de un plan?
5. **Suspender al «último administrador».** La spec 16 (`CFG-FR-017`) dice que no se puede suspender al último administrador de accesos. El código (`migrations/020_...sql:143-146`) es más estricto: **cualquier** persona con el permiso protegido solo la suspende el propietario. ¿Cuál es la regla?
6. **Techo de delegación.** Quien tiene `configuracion.usuarios` define roles y los asigna a otros sin límite sobre los permisos que él mismo tiene (DV-1130-05 según la spec 16). Dos administradores pueden concederse permisos entre sí por esa vía. ¿Se quiere en el destino?
7. **`captured_by` y `submitted_by` hacia el portal (R7).** ¿Es intencional que un dentista vea esos identificadores?
8. **Multilaboratorio.** `AGENTS.md` §0 del proyecto destino dice que el modelo de clientes está pendiente. El código fuente es de un laboratorio por instalación. Lo minado como «tenant» describe una sola instalación; falta decidir si el destino es una instalación por laboratorio o varios laboratorios en una base (R2, R3).
9. **Funciones `SECURITY DEFINER`.** No leí el cuerpo de las ~124. Las migraciones 248 y 249 dicen que cada una filtra por laboratorio (con 4 excepciones anotadas en 249:29-36: invitaciones por emisor y cuenta sin laboratorio, marcador global de historial, truncados de certificados, bitácoras con laboratorio global). No lo verifiqué.
10. **Pruebas.** Los archivos de prueba existen (`test-erp/rls-*.test.js`, `test-aislado/rls-etapa3.test.js`, `alta-invitacion`, `oidc-par`, etc.), pero no los ejecuté ni leí su contenido salvo una cabecera. No se declara que ninguno pase.
11. **Un dentista con varios clientes.** `src/customer-access.js:129-130` rechaza con 409 `VINCULO_MULTIPLE` al dentista con más de un cliente activo. No quedó claro si es una regla de negocio genérica o una restricción de la captura de este laboratorio.
12. **Ausencia de rate limit dentro de la API.** Está decidido (DV-1130-03 según la spec 19) que solo el proxy limita. Se anota porque en un despliegue sin ese proxy no hay límite.
