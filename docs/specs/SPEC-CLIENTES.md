# SPEC — Módulo Clientes del laboratorio (prefijo CLI)

- **Versión:** 1.0 · **Fecha:** 2026-12-14 · **Estado:** **aprobada por David el 2026-12-14** (su condición: ronda 5
  de revisores sin hallazgos importantes, cumplida, y CI en verde y leído antes de fusionar) · **Depende de:** LAB (el laboratorio) y ACC (la
  invitación al portal y los permisos). De él dependen CAT (precios por segmento), ORD (de quién es cada orden), COB
  (ola 1b) y CLN (ola 2).
- **Fuentes:**
  - SPEC general (GEN-002 a GEN-004, GEN-006, GEN-007, GEN-012, GEN-013, GEN-015 a GEN-017, GEN-021, GEN-022, GEN-024,
    GEN-038 a GEN-040, GEN-050, GEN-052, GEN-122, GEN-100, GEN-101, GEN-104, GEN-120, GEN-130, GEN-140; §5, fila CLI).
  - SPEC de ACC (ACC-002, ACC-003, ACC-044, ACC-050, ACC-052, ACC-055, ACC-061, ACC-070 a ACC-073) y SPEC de AUD
    (AUD-005, AUD-010, AUD-011, AUD-021, AUD-023, AUD-035).
  - `docs/LISTA-ARRANQUE.md` (fila 1).
  - **Minado de clientes en Web-LABDEN (WL):** `docs/specs/minado/clientes-web-labden-2026-12-13.md` (IDs MIN-CLI-001
    a MIN-CLI-040, riesgos R-CLI-1 a R-CLI-9, errores X-01 a X-10). Leyó WL `origin/main` `4c0a32d` (2026-12-03) y,
    solo para prácticas genéricas, LID `dev` `6cf92988` (2026-12-12). Minado autorizado por David el 2026-12-13
    (D-CLI-01). **Todo lo minado está «por validar»**: retrata lo que WL hace, con sus errores incluidos.
  - Minado transversal del 2026-12-10 (MIN-TEN-007, MIN-ROL-007, tabla 7.2.1).
- **Convenciones:** las de la SPEC general, más cuatro marcas en la columna «Fuente»:
  - **«WL lo hace (MIN-CLI-n)»**: el minado lo encontró en WL. Es evidencia, no decisión: sigue por validar.
  - **«Propuesta (D-CLI-n)»**: fue propuesta hasta la versión 0.5; David la decidió el 2026-12-14 (ver «Estado de los
    requisitos»).
  - **«Lectura por confirmar»**: interpretación del agente. Las seis de la sección 7 las confirmó David; las que se
    marcan «lectura del agente» en CLI-020 y CLI-028 también (2026-12-14).
  - **«Pendiente»**: no se construye hasta que haya respuesta.
  - «Decidido por David» solo se cita en reglas de la SPEC general o de ACC que ya lo dicen así, y en el paquete
    D-CLI de la sección 7.

**Estado de los requisitos (desde la versión 0.6).** David decidió el paquete D-CLI-02 a D-CLI-19 el 2026-12-14
(sección 7) y confirmó las seis «lecturas por confirmar». Por eso, en la columna «Fuente» de las tablas:
**«Propuesta (D-CLI-n)» se lee «decidido por David el 2026-12-14 (D-CLI-n)»**, con la opción que dice la sección 7, y
**«lectura por confirmar» se lee «lectura confirmada por David el 2026-12-14»**. Lo que el minado dice de WL sigue
siendo evidencia por validar. Lo que sigue pendiente está marcado «pendiente».

## 1. Objetivo
El módulo CLI lleva el **directorio de clientes de cada laboratorio**: quiénes le encargan trabajos, cómo se les
contacta y qué condiciones comerciales les da ese laboratorio. En la ola 1a los clientes son **dentistas
independientes**; las clínicas llegan en la ola 2 (GEN-007, módulo CLN).

No maneja la cuenta con la que el dentista entra al portal ni su invitación (ACC), ni los precios (CAT), ni las
órdenes (ORD), ni los pagos y saldos (COB).

**La diferencia de fondo con WL.** En WL el cliente **es** un usuario: la misma fila guarda la cuenta, la contraseña y
los datos del dentista, y el laboratorio le pone la contraseña (MIN-CLI-001, MIN-CLI-003). Eso ya no cabe en 2.0: la
cuenta es de la persona, nadie fija la contraseña de otro y el laboratorio no se entera de los otros laboratorios del
dentista (GEN-006, GEN-040; decididos por David). Por eso esta SPEC propone una **ficha de cliente** que es del
laboratorio y existe sin cuenta (D-CLI-02, decidida).

**Qué entra en la ola 1a:**
- la ficha del cliente: alta, edición, baja, lista y búsqueda (CLI-001 a CLI-012);
- el lazo entre la ficha y el usuario del portal (CLI-020 a CLI-028);
- las condiciones comerciales que WL ya tiene: descuento y segmento (CLI-030 a CLI-037);
- la lista de segmentos del laboratorio (CLI-040 a CLI-045);
- la bitácora del módulo (CLI-050, CLI-051).

**Qué no entra en la ola 1a:**
- el **plazo de pago** del cliente (lo único que WL tiene de «crédito»): va a la ola 1b, con COB (CLI-060);
- límite de crédito y bloqueo por adeudo: el minado **no los encontró en WL** y no se inventan (CLI-061);
- la importación masiva de clientes: WL no la tiene (CLI-070);
- las clínicas y su personal: CLN, ola 2 (CLI-071).

## 2. Usuarios y permisos
Los cuatro permisos nuevos y los roles que los traen los decidió David (D-CLI-07, 2026-12-14). Parten de lo que WL hace
(MIN-CLI-004, MIN-CLI-009, MIN-CLI-016, MIN-CLI-022, MIN-CLI-028) y de la tabla 7.2.1, como pide GEN-013.

| ID | Rol | Puede | No puede |
|---|---|---|---|
| CLI-R01 | Personal con **«ver clientes»** | Ver la lista de clientes y la ficha de cada uno (CLI-008), sin las condiciones comerciales (CLI-035). | Crear, editar ni dar de baja. Ver nada de otro laboratorio (GEN-004). |
| CLI-R02 | Personal con **«crear clientes»** | Dar de alta una ficha, también desde la captura de una orden (CLI-004, CLI-005). | Editar o dar de baja fichas. Fijar condiciones comerciales (CLI-031). |
| CLI-R03 | Personal con **«gestionar clientes»** | Lo de CLI-R02, más editar, dar de baja y reactivar fichas (CLI-004, CLI-007). | Fijar condiciones comerciales. Invitar al portal (eso es CLI-R05). |
| CLI-R04 | Personal con **«fijar condiciones comerciales de clientes»** | Ver y cambiar el descuento y el segmento de un cliente (CLI-031); administrar la lista de segmentos (CLI-041). | Nada más por tener solo este permiso. |
| CLI-R05 | Personal con **«gestionar clientes del portal»** (ya existe: GEN-050, ACC-R04) | Invitar al portal al dentista de una ficha (CLI-020); **revocar una invitación al portal que sigue pendiente** (D-CLI-18); suspender, reactivar y dar de baja a ese usuario del portal (ACC-073). | Crear ni editar fichas por tener solo este permiso. Invitar a una ficha que ya tuvo usuario del portal (CLI-028: solo un titular). Devolver el acceso a quien fue dado de baja (ACC-053). |
| CLI-R06 | Resto del personal | Nada de CLI. El nombre del cliente que aparece en una orden lo fija la SPEC de ORD. | Ver la lista, las fichas ni los datos de contacto. |
| CLI-R07 | Dentista independiente (portal) | Ver los datos de **su propia** ficha: nombre, contacto y descuento (CLI-025). | Ver otras fichas ni las notas internas (GEN-022). Cambiar su ficha. |
| CLI-R08 | Operador de la plataforma | Nada fuera del modo acompañamiento (GEN-011). | Cómo lee un módulo en acompañamiento es un hueco abierto de la SPEC general (§7); esta SPEC no lo resuelve. |

**Roles de partida que traen cada permiso (D-CLI-07), junto a lo que hace WL:**

| Permiso | Roles de partida propuestos | Qué hace WL hoy |
|---|---|---|
| Ver clientes | Administrador, Gerente, Recepción, Recepción y aprobación, Contabilidad, Ver finanzas | La pantalla del directorio la ven Administrador, Gerente, Recepción y Recepción y aprobación (MIN-CLI-016). Pero la API entrega nombre, correo y teléfono de todos los dentistas a **cualquier** colaborador, también Producción (MIN-CLI-017, riesgo R-CLI-3): no se hereda |
| Crear clientes | Administrador, Gerente, Recepción, Recepción y aprobación | Igual: `dentists.manage` o `dentists.create` (MIN-CLI-004) |
| Gestionar clientes (editar, baja, reactivar) | Administrador, Gerente, Recepción | **Distinto:** en WL editar y dar de baja exige `team.manage`, que solo traen Administrador y Gerente; Recepción no puede (MIN-CLI-009, MIN-CLI-022). Ahí editar incluye cambiar correo y contraseña; en 2.0 la ficha no tiene ninguno de los dos |
| Fijar condiciones comerciales de clientes | Administrador, Gerente | Igual en la práctica: `dentists.pricing` al dar de alta y `team.manage` al editar (MIN-CLI-033); segmentos con `lab.configure` (MIN-CLI-028). Los tres los traen Administrador y Gerente |

- Estos son **los primeros permisos que un módulo agrega después de los cimientos**. ACC-044 dice qué pasa entonces
  (entran en la plantilla; en laboratorios que ya existen el Administrador los recibe solo y los demás roles por
  sugerencia) y que eso «no se construye hasta que un módulo agregue el primer permiso». **David, 2026-12-14:** en la
  ola 1a basta con sumar los permisos nuevos a la plantilla de roles; el mecanismo para laboratorios que ya existen
  se construye antes de que haya laboratorios reales, a más tardar al cierre de la ola 1b (sección 8).
- Ninguno de estos permisos exige segundo factor ni reconfirmación (D-CLI-14).

## 3. Requisitos

### 3.1 La ficha del cliente (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| CLI-001 | Cada laboratorio lleva el **directorio de sus clientes**. Cada cliente tiene una **ficha**, que es un dato de ese laboratorio. La ficha **existe aunque el cliente no tenga usuario en el portal**: no lleva correo de acceso ni contraseña. | Prueba de API: crear una ficha sin invitar a nadie funciona; con la opción del portal sin configurar (LISTA-ARRANQUE, fila 1), también. | GEN-002, GEN-006, GEN-007, GEN-040. WL no lo hace así: ahí el dentista es siempre un usuario, y para capturar a uno sin correo **el navegador inventa** un correo de marcador y una contraseña (MIN-CLI-001, MIN-CLI-005, error X-09). **Propuesta (D-CLI-02)** |
| CLI-002 | La ficha guarda su **tipo de cliente**. En la ola 1a el único tipo es **dentista independiente**; «clínica» llega con CLN. El tipo no cambia después de crear la ficha. | Prueba: una ficha nueva nace como «dentista independiente»; pedir otro tipo se rechaza (422). | GEN-007. WL no distingue clínica de dentista (error X-10). Guardar el tipo desde ahora y que sea fijo: **propuesta (D-CLI-03)** |
| CLI-003 | **Datos de la ficha.** Obligatorio: el **nombre** del cliente (2 caracteres o más). Opcionales: **teléfono** y **correo de contacto**. Ningún campo fiscal (WL no tiene ninguno; CFDI está pendiente, GEN §5). La ficha **no lleva** notas internas ni dirección (D-CLI-04, opción a); se agregarán cuando un laboratorio lo pida. | Prueba: sin nombre o con un nombre de un carácter, 422 con el campo; teléfono y correo son opcionales; un correo mal formado, 422. | WL lo hace (MIN-CLI-003): nombre obligatorio de 2 o más caracteres y teléfono opcional. En WL el correo es obligatorio porque es el de la cuenta; aquí es solo de contacto. **Propuesta (D-CLI-04)** |
| CLI-004 | **Crear** una ficha exige «crear clientes» o «gestionar clientes». **Editarla, darla de baja o reactivarla** exige «gestionar clientes». | Prueba de API por operación: éxito con el permiso; 403 sin él; con solo «crear clientes», editar responde 403. | Crear: WL lo hace (MIN-CLI-004). Editar y dar de baja: en WL exige un permiso que Recepción no tiene (MIN-CLI-009, MIN-CLI-022). Nombres y reparto de permisos: **propuesta (D-CLI-07)** |
| CLI-005 | **Alta rápida desde una orden:** quien captura una orden puede dar de alta al cliente sin salir de la captura, **solo con el nombre**. Es la misma operación de CLI-004, con el mismo permiso y las mismas validaciones, y crea solo la ficha: no invita al portal. La pantalla la define la SPEC de ORD. | Prueba: el alta desde la captura sin «crear clientes» responde 403 y no crea nada; con el permiso y solo el nombre, crea la ficha sin usuario del portal. | WL lo hace (MIN-CLI-005): solo el nombre es obligatorio y exige `dentists.manage` o `dentists.create`. Heredarlo: **lectura por confirmar**. Que no invite al portal sale de D-CLI-02 |
| CLI-006 | **Clientes repetidos.** El sistema **nunca** compara una ficha con las de otro laboratorio ni dice si un correo o un nombre «ya existe» fuera del laboratorio. Dentro del mismo laboratorio, si al crear o editar coincide el nombre (sin distinguir mayúsculas, acentos ni espacios de más), el teléfono o el correo de contacto con otra ficha, **avisa y deja seguir** (no rechaza). A quien no tiene «ver clientes», el aviso solo dice **qué campo coincide**, sin datos de la otra ficha. | Prueba: el mismo correo de contacto en una ficha de A y en una de B se guarda sin aviso; repetido dentro de A, la respuesta trae el aviso y la ficha se guarda al confirmar; con solo «crear clientes», el aviso no trae nombre ni contacto de la ficha que coincide. | GEN-004, GEN-006, ACC-002. Corrige a WL, donde el correo es único en todo el sistema y el mensaje revela que el dentista está en otro laboratorio o que lo dieron de baja (MIN-CLI-006, riesgo R-CLI-2); WL no revisa nombre ni teléfono (MIN-CLI-008). Avisar sin impedir: **propuesta (D-CLI-05)** |
| CLI-007 | La ficha tiene **dos estados: activa y dada de baja**. Una ficha dada de baja no se borra: sus órdenes, mensajes, archivos y saldos no se tocan, y sigue apareciendo donde ya aparecía. Deja de salir en la lista normal y **no admite órdenes nuevas** (lo impone ORD, también por la API). Se puede **reactivar**. No existe borrar una ficha. | Prueba: tras la baja, la ficha no sale en la lista por omisión, sí con el filtro «dadas de baja», y sus datos siguen leyéndose; reactivarla la devuelve a la lista. | WL lo hace en parte (MIN-CLI-021): la baja no borra ni toca órdenes y saldos. No se hereda: que el laboratorio no tenga botón para reactivar (error X-01), que un dentista de baja aún reciba órdenes por la API (MIN-CLI-025, riesgo R-CLI-6), el tercer estado «inactivo» sin uso claro y el borrado definitivo (MIN-CLI-023, MIN-CLI-024). **Propuesta (D-CLI-06)** |
| CLI-008 | Con **«ver clientes»** se ve la **lista** de clientes del laboratorio, por páginas, con búsqueda por nombre, teléfono o correo de contacto y filtro por estado, y la ficha de cada uno. La lista no trae las condiciones comerciales (CLI-035). **Sin ese permiso, ninguna operación entrega al personal del laboratorio datos de contacto de los clientes.** (El dentista ve los suyos: CLI-025.) | Prueba de API: sin el permiso, 403; con él, solo fichas de su laboratorio; la búsqueda y el filtro devuelven solo lo que corresponde. | GEN-015. Corrige a WL, donde cualquier colaborador lee los contactos por la API (MIN-CLI-017, riesgo R-CLI-3). En WL la búsqueda es por nombre o correo, y el directorio no tiene buscador ni páginas (MIN-CLI-016). Quién ve la lista: propuesta (D-CLI-07) |
| CLI-009 | **Separación entre laboratorios.** El laboratorio de cada operación sale de la sesión, nunca de la petición (GEN-003). Una ficha de otro laboratorio responde **«no encontrado»**, igual que una que no existe, al leerla, editarla, darla de baja o usarla en cualquier operación de este módulo. | Prueba de aislamiento contra base real (plantilla de `pruebas/plantillas/`): desde A, cero fichas de B en la base; toda ruta con identificador responde 404 para una ficha de B. | GEN-003, GEN-004, GEN-100, GEN-104; `AGENTS.md` §4. WL responde «no autorizado» a lo ajeno y «no encontrado» a lo inexistente (MIN-CLI-019): no se hereda |
| CLI-010 | **No se construye:** la ficha no lleva notas internas (D-CLI-04, opción a). Si algún día se agregan, solo las verá el personal con «ver clientes» y nunca saldrán al portal. | — | GEN-022. WL no tiene notas en la ficha. David, 2026-12-14 (D-CLI-04) |
| CLI-011 | Si dos personas editan la misma ficha a la vez, la segunda que guarda recibe un **conflicto** y no pisa el cambio de la primera. | Prueba: guardar con una versión vieja de la ficha responde 409 y no cambia nada. | WL lo hace para algunos campos del usuario (MIN-CLI-009: 409 si cambiaron rol, laboratorio, estado o permisos). Extenderlo a toda la ficha con un número de versión: **lectura por confirmar** (práctica genérica de LID) |
| CLI-012 | Una ficha de cliente **nunca se convierte** en personal del laboratorio ni al revés, y no se «traslada» a otro laboratorio. | Prueba: no existe operación que cambie el tipo de una relación ni que mueva una ficha de laboratorio. | ACC-050 (el tipo de relación no cambia), GEN-002. En WL sí se puede y al hacerlo se borran sus condiciones (MIN-CLI-011, MIN-CLI-012, riesgo R-CLI-7): no se hereda |

### 3.2 El cliente y el portal (ola 1a)
La cuenta, la invitación y el acceso del dentista son de ACC (ACC-070 a ACC-073). Aquí solo va cómo se enlazan con la
ficha. Todo este apartado sale de D-CLI-02 (decidida). WL no sirve de modelo: ahí el laboratorio crea la cuenta ya activa y
«verificada», le pone la contraseña y puede cambiarle correo y contraseña después (MIN-CLI-003, MIN-CLI-010; riesgos
R-CLI-1 y R-CLI-9). GEN-040 y ACC-070 ya decidieron lo contrario.

| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| CLI-020 | La invitación al portal de ACC-070 se hace **siempre desde una ficha activa** de tipo dentista independiente, y el usuario del portal que nace al aceptarla queda **ligado a esa ficha**. Así el servidor sabe cuáles son «sus propias órdenes» (GEN-024): las de su ficha. La ficha sale de la invitación guardada en el servidor, nunca de lo que mande el navegador al aceptar. La ficha debe estar activa **también al reenviar y al aceptar** la invitación (CLI-026). **Si la ficha ya tiene órdenes**, invitar (también la primera vez) muestra el aviso **«quien acepte verá todo el historial de esta ficha»** y pide confirmarlo: el riesgo de un correo mal escrito es el mismo que en CLI-028. El servidor no crea la invitación sin esa confirmación, y la vuelve a pedir al **reenviar** si para entonces la ficha ya tiene órdenes; reenviar nunca cambia el correo de destino (otro correo es otra invitación). Cuentan todas las órdenes de la ficha, también las canceladas. (Lectura del agente, confirmada por David el 2026-12-14.) | Prueba: invitar sobre una ficha con órdenes sin la confirmación responde 422 y no crea invitación; con ella, la crea. Prueba: invitar sin ficha, con una ficha dada de baja o con una ficha de otro laboratorio se rechaza (404 para la ajena); tras aceptar, el usuario queda ligado a esa ficha y a ninguna otra. | GEN-003, GEN-024; ACC-070. **Propuesta (D-CLI-08)**; cambia ACC-070 (sección 8). El aviso en la primera invitación: condición de David, 2026-12-14 (D-CLI-19) |
| CLI-021 | En la ola 1a, una ficha tiene **como máximo un usuario del portal**, y un usuario del portal está ligado a **una sola ficha** de ese laboratorio. | Prueba: una segunda invitación sobre una ficha que ya tiene usuario del portal o invitación pendiente se rechaza (409). | ACC-050. En WL es uno a uno por construcción: la ficha y el usuario son la misma fila (MIN-CLI-001). **Propuesta (D-CLI-08)** |
| CLI-022 | El lazo entre ficha y usuario del portal **no se cambia**. Si se invitó a la persona equivocada: **antes de que acepte**, se revoca la invitación (ACC-052; la revoca un titular o quien tiene «gestionar clientes del portal», D-CLI-18); **después de que aceptó**, se da de baja a ese usuario del portal (ACC-073); invitar después a **otra persona** a esa misma ficha solo lo hace un titular, con las condiciones de CLI-028. Esa baja **no se deshace**: la misma persona no puede volver a ser invitada a ese laboratorio sin un titular (ACC-050, ACC-053). | Prueba: no existe operación para mover un usuario del portal a otra ficha; tras revocar una invitación que nadie aceptó, la ficha admite una invitación a otro correo; reinvitar a la persona dada de baja se rechaza con la respuesta uniforme de ACC-050; quien tiene «gestionar clientes del portal» y no es titular revoca una invitación al portal pendiente, y una invitación de personal le responde 404. La revocación queda en la bitácora con quién la hizo (AUD-021). | ACC-050, ACC-052, ACC-053, ACC-073. Que el lazo sea fijo: propuesta (D-CLI-08) |
| CLI-023 | El **correo de contacto** de la ficha y el **correo de la invitación** son datos distintos del laboratorio; ninguno es el correo de la cuenta, que la aplicación no lee (ACC-061). Cambiar el correo de contacto **no cambia** la cuenta ni la invitación. La respuesta de invitar es la misma exista o no una cuenta con ese correo (GEN-006). | Prueba: editar el correo de contacto no altera la invitación pendiente ni el acceso del usuario; invitar un correo con cuenta y uno sin cuenta responde igual. | GEN-006; ACC-002, ACC-061, ACC-070. En WL cambiar el correo del dentista cambia su acceso (riesgo R-CLI-1): no se hereda |
| CLI-024 | **Qué nombre ve el laboratorio.** En las pantallas del laboratorio, el cliente aparece con el **nombre de su ficha**. El nombre que ACC guarda en la relación del portal (ACC-003, copiado de la cuenta al aceptar) no lo sustituye. | Prueba: el dentista acepta con una cuenta que se llama distinto; la lista de clientes sigue mostrando el nombre de la ficha. | ACC-003 no previó que hubiera ficha. En WL el nombre lo escribe el laboratorio (MIN-CLI-003). **Propuesta (D-CLI-09)** |
| CLI-025 | **Qué ve el dentista de su ficha** en el portal: su nombre, sus datos de contacto y **su descuento**, solo de lectura. No ve las notas internas (GEN-022) ni su segmento, y no puede cambiar su ficha. La pantalla es de POR. | Prueba: la respuesta del portal trae solo esos campos; pedir la ficha de otro cliente responde 404; no existe operación de edición para el portal. | WL lo hace (MIN-CLI-015): el dentista recibe sus datos y su descuento, y su pantalla lo usa para mostrarle precios. En WL la API le deja cambiar nombre y teléfono, pero el portal no tiene esa pantalla (MIN-CLI-013). **Propuesta (D-CLI-10)** |
| CLI-026 | **Dar de baja una ficha que tiene usuario del portal activo, o una invitación pendiente, se rechaza.** Antes hay que **suspender** a ese usuario (ACC-073; se puede deshacer) y revocar la invitación (ACC-052; la revoca también quien tiene «gestionar clientes del portal», D-CLI-18) o dejarla vencer. Con el usuario suspendido o dado de baja, la baja de la ficha procede. **Mientras la ficha esté dada de baja, se rechaza** reactivar a su usuario del portal, **reabrir** una relación dada de baja (ACC-053) y reenviar o aceptar una invitación ligada a ella: primero se reactiva la ficha. Reactivar y reenviar, que hace el personal, responden conflicto; **aceptar** responde el mismo rechazo uniforme que ACC da a toda invitación que no se puede usar, sin revelar nada de la ficha. La comprobación y el cambio van en la misma transacción, con la ficha bloqueada, para que una baja y una aceptación a la vez no se crucen. Así no queda nadie entrando al portal a nombre de un cliente dado de baja, cada paso lo hace quien tiene su permiso y **no se obliga a una baja del usuario que no tiene vuelta** (ACC-053). Reactivar la ficha no reactiva al usuario: es otro paso. | Prueba: la baja con usuario del portal activo o con invitación pendiente responde 409 y no cambia nada; tras suspender al usuario, la baja de la ficha funciona; con la ficha de baja, reactivar al usuario o reenviar una invitación vencida de esa ficha responde 409, y aceptarla responde el rechazo uniforme de ACC; tras reactivar la ficha, el usuario sigue suspendido hasta que se le reactive. | ACC-050 (vencimiento a las 72 horas), ACC-052, ACC-053, ACC-073. En WL es un solo paso porque ficha y usuario son lo mismo: la baja cierra sus sesiones y se puede revertir (MIN-CLI-021, MIN-CLI-023). **Propuesta (D-CLI-11)** |
| CLI-027 | Suspender o reactivar al usuario del portal (ACC-073) **no cambia** la ficha. (Con la ficha dada de baja, reactivarlo se rechaza: CLI-026.) | Prueba: tras suspender al usuario, la ficha sigue activa y editable. | ACC-073 |
| CLI-028 | **Invitar a otra cuenta a una ficha que ya tuvo usuario del portal** (D-CLI-19, opción b). Como «sus propias órdenes» son las de la ficha (CLI-020), quien acepte vería **todo el historial** de esa ficha: órdenes, pacientes e importes. **Lo que David decidió:** solo la hace un **titular del permiso protegido**; cuenta como **acción del permiso protegido sobre otra persona** (GEN-052) y **pide reconfirmar la identidad** (GEN-039); muestra el aviso «quien acepte verá todo el historial de esta ficha»; y queda en la bitácora. **Cómo se cumple (lectura del agente, confirmada por David el 2026-12-14):** (1) al titular le basta el permiso protegido, no necesita además «gestionar clientes del portal»; a quien no es titular le responde 403, tenga o no ese otro permiso; (2) el servidor no crea la invitación sin la confirmación del aviso; (3) la reconfirmación vale para **esa** ficha y **ese** correo, una sola vez; **reenviar** pide otra reconfirmación de un titular, no cambia el correo y deja a quien reenvía como autor de la invitación; (4) la invitación guarda en el servidor que **«requiere titular»** y **quién la creó**; (5) **al aceptar**, con la ficha bloqueada, se comprueba que quien la creó **sigue activo y sigue siendo titular**: si no, no se puede aceptar y responde el rechazo uniforme de ACC; además se vuelven a comprobar CLI-021 y CLI-026; (6) cuando un titular pierde el permiso protegido, es suspendido o dado de baja, **sus invitaciones de este tipo que sigan pendientes se anulan en la misma operación**, con entrada en la bitácora; la anulación es definitiva (devolverle el permiso o reactivarlo no la revive) y también la marca la comprobación del punto (5) cuando falla. La defensa es el punto (5): si la anulación fallara, el corte de acceso de ACC no se frena por ella y se reintenta; (7) es acción crítica: si la bitácora no se puede escribir, no ocurre (GEN-122, AUD-010); (8) invitar bloquea la ficha igual que aceptar y dar de baja, y «ya tuvo usuario» es un hecho guardado que no se borra (sección 4). | Prueba: con «gestionar clientes del portal» y sin el permiso protegido, invitar sobre una ficha cuyo usuario del portal fue dado de baja responde 403 y no crea invitación; un titular sin reconfirmar, rechazo de GEN-039; un titular con reconfirmación y confirmación del aviso, crea la invitación y deja su entrada; con la bitácora fallando, no la crea; reenviarla sin ser titular, 403. **Un titular invita y después pierde el permiso protegido (o es suspendido): la invitación queda anulada y aceptarla responde el rechazo uniforme.** La reconfirmación usada para una ficha no sirve para otra ficha ni para otro correo. | GEN-004, GEN-024, GEN-039, GEN-052, GEN-122, GEN-130; ACC-050. Hallazgos de `revisor-seguridad` (rondas 1 y 4). **Decidido por David, 2026-12-14 (D-CLI-19, opción b, con sus dos condiciones: permiso protegido con reconfirmación, y el mismo aviso en la primera invitación, CLI-020)**; los puntos (1) a (8) eran lectura del agente y David los confirmó el 2026-12-14 |

### 3.3 Condiciones comerciales: descuento y segmento (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| CLI-030 | Cada ficha puede llevar las **condiciones comerciales que ese laboratorio le da a ese cliente**: un **descuento** y un **segmento**. Son datos del laboratorio: otro laboratorio que trabaje con el mismo dentista tiene las suyas y no ve estas. | Prueba de aislamiento: las condiciones de un cliente en A no aparecen ni influyen en B. | WL lo hace (MIN-CLI-001, MIN-CLI-032): descuento y segmento viven en el lazo dentista–laboratorio. GEN-002, GEN-006. Que 2.0 conserve las dos condiciones: **lectura por confirmar** (GEN §5 nombra «condiciones» en este módulo) |
| CLI-031 | **Fijar, cambiar o quitar** el descuento o el segmento exige «fijar condiciones comerciales de clientes». Sin ese permiso: **al crear** una ficha no se puede mandar un descuento mayor que cero ni un segmento; **al editar**, la petición **no puede traer** los campos de descuento ni de segmento, con ningún valor: ni cero, ni «sin segmento», ni el mismo valor guardado (si se aceptara el valor guardado, se podría adivinar probando). En los dos casos la operación se rechaza completa, y el permiso se comprueba **antes** de validar el valor o de buscar el segmento, para que la respuesta no dependa de lo guardado. Una edición que no trae esos campos nunca toca las condiciones. | Prueba de API con «gestionar clientes» y sin el otro permiso: crear con descuento 10 o con segmento responde 403 y no crea nada; sin esos campos, crea. Sobre un cliente con 20 % y segmento: editar mandando descuento 0, descuento 20 o segmento vacío responde el mismo 403 y no cambia nada; editar solo el teléfono funciona y el cliente conserva 20 % y su segmento. | Alta: WL lo hace (MIN-CLI-004, MIN-CLI-033): Recepción manda descuento 10 → 403 y no se crea. Edición: en WL toda la edición exige otro permiso (MIN-CLI-009); la regla para editar es **propuesta (D-CLI-07)** |
| CLI-032 | Una ficha nueva nace **con descuento cero y sin segmento, si quien la crea no manda otra cosa** (CLI-031). | Prueba: una ficha creada sin esos campos tiene descuento 0 y ningún segmento. | WL lo hace (MIN-CLI-003): el alta pone 0 si no se manda descuento. Heredarlo: **lectura por confirmar** |
| CLI-033 | **Qué es el descuento.** Es un **porcentaje entero**. CLI lo guarda y lo valida; **cómo entra en el precio de una orden lo fijan CAT y ORD**. Los valores permitidos son **propuesta (D-CLI-12)**: de 0 a 30, en pasos de 5, como en WL. El rango lo impone también la base de datos, no solo la validación. | Prueba: 15 se guarda; 12, 35, −5 y 7.5 responden 422; una escritura directa a la base fuera de rango falla. | WL lo hace (MIN-CLI-032): porcentaje entero de 0 a 30, de 5 en 5. En WL el rango solo lo cuida la API y la base admitiría 500 o un negativo (riesgo R-CLI-8): no se hereda. GEN-140. **Propuesta (D-CLI-12)** |
| CLI-034 | Una ficha pertenece a **un segmento como máximo**, de los que definió su laboratorio y que esté **activo** (CLI-040). Si el segmento que ya tenía se desactiva después, lo conserva (CLI-043). La base impide ligar un segmento de otro laboratorio. | Prueba: asignar un segmento de otro laboratorio responde 404; asignar uno desactivado, 422; no existe forma de asignar dos. | WL lo hace (MIN-CLI-029). En WL la base sí admitiría un segmento de otro laboratorio (riesgo R-CLI-8): no se hereda; GEN-101 |
| CLI-035 | **Quién ve las condiciones comerciales** de un cliente: quien tiene «fijar condiciones comerciales de clientes». La lista y la ficha que ve el resto no las traen (llegan vacías, no en cero). **También las ve quien tenga el permiso de ver precios** (D-CLI-13, opción b); mientras ese permiso no exista (lo definen CAT u ORD), solo las ve quien las fija. «Ver precios» no da «ver clientes» ni datos de contacto, y nunca vale para un usuario del portal: el dentista solo ve su propio descuento (CLI-025) (precisión del agente, por confirmar). Por qué operación las lee quien solo tiene «ver precios» lo fijan CAT u ORD al definir ese permiso. | Prueba: la misma ficha sale con condiciones a quien tiene el permiso y sin ellas a quien solo tiene «ver clientes»; cuando exista «ver precios», también a quien lo tenga. | GEN-017. En WL las ve todo el que puede ver precios (Administrador, Gerente, Ver finanzas, Recepción, Recepción y aprobación, Contabilidad) y llegan vacías a los demás (MIN-CLI-018, MIN-CLI-033). **Propuesta (D-CLI-13)** |
| CLI-036 | Cambiar el descuento o el segmento de un cliente **no cambia por sí solo** las órdenes que ya existen. Cuándo una orden vuelve a calcular su precio lo fija la SPEC de ORD. | — (criterio en ORD) | WL lo hace (MIN-CLI-036): las órdenes guardadas no se recotizan; se recalculan cuando cambia su trabajo. Heredarlo: **lectura por confirmar**; la regla es de ORD |
| CLI-037 | Fijar condiciones comerciales **no pide comprobación extra**: basta el permiso y queda en la bitácora (D-CLI-14, opción a). Cuando exista cuatro ojos (GEN-021), cada laboratorio podrá exigirlo para esta acción (opción d); hasta entonces no se construye. | Prueba: con el permiso, el cambio se guarda sin segundo factor ni reconfirmación y deja su entrada (CLI-050). | GEN-021, GEN-038, GEN-039. WL no pide nada extra |

### 3.4 Segmentos de clientes (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| CLI-040 | Cada laboratorio define su **lista de segmentos**: grupos de clientes con nombre, a los que el catálogo les puede poner una lista de precios distinta. **La lista vive en CLI; los precios por segmento, en CAT.** Un segmento tiene nombre, orden en la lista y estado (activo o desactivado). | Prueba de API: crear, renombrar, ordenar y listar segmentos; un segmento de otro laboratorio responde 404. | WL lo hace (MIN-CLI-028). En WL los segmentos están dentro del módulo de catálogo; que la lista viva en CLI es **propuesta (D-CLI-15)**, porque CAT depende de CLI (GEN §5) |
| CLI-041 | **Ver la lista de segmentos**, y crear, renombrar, desactivar, reactivar o eliminar uno, exige «fijar condiciones comerciales de clientes». Si quien pone precios en el catálogo necesita ver la lista con otro permiso, lo agrega la SPEC de CAT. | Prueba: sin el permiso, 403 en cada operación, también al listar. | En WL exige `lab.configure`, que traen Administrador y Gerente (MIN-CLI-028): los mismos roles. **Propuesta (D-CLI-15)** |
| CLI-042 | El nombre de un segmento **no se repite entre los segmentos activos del mismo laboratorio**. Entre laboratorios sí puede repetirse, y el sistema nunca lo revela. Renombrar o reactivar uno con el nombre de otro activo responde conflicto, no un error del servidor. | Prueba: el mismo nombre en A y en B funciona; repetido entre los activos de A, 409 al crear, al renombrar y al reactivar. | WL lo hace al crear (MIN-CLI-028). Al renombrar o reactivar, WL no traduce el choque (error X-08, sin verificar): no se hereda. GEN-004 |
| CLI-043 | **Desactivar** un segmento no quita a sus clientes: conservan la asignación, pero ese segmento ya no se puede asignar a nadie más. Antes de desactivar, el sistema dice a cuántos clientes afecta. Qué precio se usa entonces lo fija CAT. | Prueba: tras desactivar, los clientes siguen ligados; asignarlo a otra ficha responde 422; la consulta previa devuelve el número de clientes. | WL lo hace (MIN-CLI-029, MIN-CLI-031): avisa cuántos dentistas y órdenes en curso toca, y esos clientes cotizan a precio base |
| CLI-044 | **Eliminar definitivamente** un segmento que tiene clientes asignados se rechaza. (Si además tiene precios en el catálogo, lo decide CAT.) | Prueba: eliminar un segmento con clientes responde 409 y no cambia nada; sin clientes, se elimina. | WL lo hace (MIN-CLI-031): 409 si tiene dentistas o precios. La ayuda de WL dice lo contrario (error X-04) |
| CLI-045 | Un laboratorio nuevo nace **sin segmentos**. Trabajar sin segmentos es válido: todos los clientes van sin segmento. No se construye la marca de «segmento por omisión». | Prueba: un laboratorio recién creado tiene la lista vacía y puede crear fichas. | `AGENTS.md` §3. En WL esa marca se guarda pero no hace nada (MIN-CLI-028, duda 3 del minado) |

### 3.5 Bitácora del módulo (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| CLI-050 | Quedan en la **bitácora** del laboratorio: alta, edición, baja y reactivación de una ficha; cada cambio de descuento o de segmento de un cliente; y alta, cambio de nombre, desactivación, reactivación y eliminación de un segmento. La invitación al portal y su aceptación ya las registra ACC (ACC-080). Sus tipos de acción entran a la lista cerrada en el PR que construya el módulo, cada uno con su prueba. Si la entrada no se puede escribir, la acción no ocurre. | Prueba: cada acción deja su entrada con el tipo correcto; con la bitácora fallando, no se guarda nada. | GEN-120; AUD-011, AUD-023. WL registra altas, ediciones y bajas pero **no** los cambios de descuento, segmento ni segmentos, y ahí la acción sigue aunque la bitácora falle (MIN-CLI-039, MIN-CLI-040, riesgo R-CLI-5). Que las condiciones comerciales cuenten como «dinero» de GEN-120 y que las altas y ediciones de fichas vayan a la bitácora: **lectura por confirmar** |
| CLI-051 | Los cambios de **datos personales** de la ficha (nombre, teléfono y correo) se registran como **«cambió»**, sin el valor anterior ni el nuevo. Los cambios de **condiciones comerciales** se registran **con el valor anterior y el nuevo**, y esas cifras solo las ve en la bitácora quien puede ver las condiciones (CLI-035). | Prueba: ninguna entrada trae un nombre, un correo ni un teléfono; la entrada de un cambio de descuento sale con cifras a quien tiene el permiso y sin ellas a quien no. | AUD-005. WL guarda en su bitácora el nombre y el correo enmascarado (MIN-CLI-039): no se hereda. Guardar los valores de las condiciones y ocultarlos como en AUD-035: **lectura por confirmar** (AUD-035 habla de importes de dinero) |

### 3.6 Crédito del cliente (pendiente)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CLI-060 | **Plazo de pago del cliente: ola 1b, con COB (D-CLI-16, opción a).** Lo único que WL tiene de «crédito» es un **plazo en días** para pagar, que se usa al entregar una orden para calcular su fecha de vencimiento: primero el plazo de la orden, luego el del cliente, luego el del laboratorio y, si no hay ninguno, 30 días. **En WL el plazo del cliente y el del laboratorio no se pueden capturar desde la aplicación**, así que en la práctica rige el de la orden o los 30 días. En la ola 1a no se construye; ahí se decidirá el plazo por cliente y qué pasa si falta. | — | WL (MIN-CLI-037, errores X-02 y X-03). El vencimiento y la cobranza son de ORD y COB |
| CLI-061 | **Límite de crédito y bloqueo por adeudo: no se construyen.** El minado no encontró en WL límite de importe ni bloqueo de órdenes de un cliente por deber o por atrasarse (no se minó a fondo el módulo de finanzas; si aparece ahí, se trae a David). El «bloqueo por dentista» de WL es otra cosa: impide cambiar el dentista de una orden, y es de ORD. | — | WL (MIN-CLI-027, MIN-CLI-037). `AGENTS.md` §3: no se inventan reglas comerciales |

### 3.7 Lo que llega después o no entra
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CLI-070 | **Importación masiva de clientes** (cargar muchos desde un archivo): **no por ahora (D-CLI-17, opción a)**; se revisa antes de dar de alta laboratorios que no vengan de WL. Los clientes que vienen de WL los trae la migración (SPEC de MIG), no esta función. | — | WL no la tiene (MIN-CLI-038) |
| CLI-071 | **Clínicas** como cliente, con su personal y sus sucursales: módulo CLN, ola 2. Esta SPEC solo deja el tipo de cliente preparado (CLI-002). | — | GEN-007, GEN-025 a GEN-029 |
| CLI-072 | Varios contactos por cliente, estados comerciales configurables y seguimiento comercial: **no entran**. Son ideas vistas en LID como práctica genérica; nadie las ha pedido para 2.0. | — | Minado de clientes, §9 (LID, anonimizado) |

## 4. Datos
- **Ficha de cliente** (con `laboratorio_id`; seguridad por filas en la misma migración, `AGENTS.md` §4): identificador,
  tipo de cliente (CLI-002), nombre, teléfono, correo de contacto, estado (CLI-007), versión para detectar ediciones a
  la vez (CLI-011), fecha de alta y quién la creó. Sin notas internas, consultorio ni dirección (D-CLI-04).
- **Lazo con el portal:** a qué ficha pertenece cada relación de tipo portal de ACC y cada invitación al portal
  (CLI-020). Dónde se guarda (en la ficha, en la relación o en una tabla propia) lo fija el plan del módulo; lleva
  `laboratorio_id` propio (GEN-101). **La base impone el lazo**, no solo la aplicación: mismo laboratorio, relación
  de tipo portal y uno a uno (CLI-021), de modo que dos invitaciones a la vez no den dos usuarios. **El lazo no se borra**, y la unicidad por ficha
  cuenta también las relaciones suspendidas y dadas de baja: de eso depende saber que una ficha «ya tuvo» usuario
  (CLI-028).
- **Las cuatro piezas** (ficha, lazo, condiciones y segmentos) nacen con seguridad por filas y con llaves que
  incluyen `laboratorio_id` (`AGENTS.md` §4, GEN-100, GEN-101).
- **Condiciones comerciales** (en la ficha o junto a ella, con `laboratorio_id`): descuento (porcentaje entero, con su
  rango impuesto por la base, CLI-033) y segmento (llave que incluye el laboratorio, CLI-034).
- **Segmento** (con `laboratorio_id`): identificador, nombre, orden, estado.
- **Dinero:** el descuento es un entero, nunca flotante (GEN-140). No hay importes en este módulo.
- **Datos personales:** nombre, teléfono y correo de contacto de la ficha. No van en registros técnicos, direcciones web ni mensajes de error (GEN-130); en la bitácora, solo
  «cambió» (CLI-051). No hay datos de pacientes en este módulo.

**De dónde vendrán los datos de WL** (para la SPEC de MIG; tablas y campos completos en el minado, §8):

| Dato de 2.0 | Origen en WL | Cuidado |
|---|---|---|
| Ficha (nombre, teléfono, correo de contacto, estado) | `users` con rol `doctor` | El correo de WL es el de acceso. Los correos de marcador (dominio `sin-correo.invalid`) no son correos reales: esas fichas van sin correo y sin portal |
| Estado | `users.status` (`active`, `inactive`, `suspended`) | WL tiene tres estados y 2.0 propone dos: falta decidir a cuál va `inactive` (duda 4 del minado) |
| Descuento, segmento | `doctor_laboratories.discount_percentage`, `segment_id` | La base de WL no limita el rango: puede haber valores fuera de 0 a 30 |
| Plazo de pago | `doctor_laboratories.net_days` | La aplicación no lo escribe; si hay valores, se pusieron a mano (duda 1 del minado) |
| Segmentos | `client_segments` | La marca «por omisión» no se migra (CLI-045) |
| Acceso al portal | la misma fila de `users` | Cómo pasa un dentista de WL a tener cuenta en 2.0 sin que nadie le fije contraseña es de MIG y ACC |

## 5. Casos de error
Forma de toda respuesta de error: `{ error: { codigo, mensaje } }` (`docs/reglas/estilo.md`, regla 11). Los códigos
exactos los fija la implementación y se anotan aquí en su PR.

| Caso | Respuesta |
|---|---|
| Sin sesión | 401 «Inicia sesión» |
| **Orden de las comprobaciones al invitar o reenviar:** permiso de la operación (403, sin decir si la ficha existe: GEN-016); ficha ajena o inexistente (404); regla del titular de CLI-028 (403); reconfirmación (GEN-039); conflicto (409); confirmación del aviso (422). Así el 409 y el 422 solo los ve quien ya tiene permiso. El 403 de CLI-028 deja saber, a quien ya gestiona clientes del portal, que esa ficha tuvo usuario: se acepta | — |
| Un titular invita o reenvía bajo CLI-028 sin reconfirmar su identidad | El rechazo de GEN-039 |
| Sin el permiso de la operación, o mandar el descuento o el segmento sin «fijar condiciones comerciales» (CLI-031; al editar, con cualquier valor) | 403, sin decir si la ficha existe (GEN-016) ni si el valor coincide con el guardado |
| Ficha o segmento de otro laboratorio o inexistente | 404 |
| Datos inválidos (falta el nombre, tipo de cliente no admitido, correo mal formado, descuento fuera de los valores permitidos, segmento desactivado) | 422 con el campo |
| La ficha cambió mientras se editaba | 409 con su código propio |
| Segunda invitación al portal sobre una ficha que tiene usuario del portal o invitación pendiente (CLI-021) | 409 con su código propio |
| Invitar, o reenviar la invitación, sobre una ficha que ya tuvo usuario del portal, sin ser titular del permiso protegido (CLI-028) | 403 |
| Invitar o reenviar sobre una ficha con órdenes, o que ya tuvo usuario, sin confirmar el aviso del historial (CLI-020, CLI-028) | 422 con su código propio |
| Baja de una ficha con usuario del portal activo o invitación pendiente | 409 con su código propio |
| Reactivar al usuario del portal o reenviar una invitación de una ficha dada de baja | 409 con su código propio |
| Aceptar una invitación de una ficha dada de baja, o que ya tiene otro usuario del portal, o una invitación de CLI-028 anulada o cuyo autor ya no es titular | El rechazo uniforme de ACC para toda invitación que no se puede usar (SPEC de ACC, §5) |
| Nombre de segmento repetido entre los activos; eliminar un segmento con clientes | 409 con su código propio |
| Posible cliente repetido dentro del laboratorio | No es error: aviso, y se guarda al confirmar (D-CLI-05) |
| La bitácora no se puede escribir | 500 sin detalles; la acción no ocurre (AUD-011) |

Ningún mensaje dice si un correo, un nombre o un teléfono existen en otro laboratorio (CLI-006).

## 6. Fuera de alcance
- La cuenta del dentista, su invitación, su contraseña, su segundo factor y su suspensión: SPEC de ACC.
- Las pantallas del portal: SPEC de POR.
- Los precios, los precios por segmento y cómo se calcula el precio de un trabajo (orden en que entran el precio del
  segmento, el descuento del cliente y la urgencia): SPEC de CAT y de ORD.
- Que el importe de una orden lo calcule siempre el servidor con el descuento y el segmento de la ficha, sin aceptar
  un importe del navegador (en WL no siempre es así: riesgo R-CLI-4; GEN-140): SPEC de ORD. **Este módulo no cierra
  ese riesgo; lo entrega a ORD.**
- A qué cliente pertenece una orden, la captura con alta rápida, impedir órdenes a un cliente dado de baja, que una
  orden no cambie de cliente («bloqueo por dentista» de WL) y cuándo se recalcula su precio: SPEC de ORD.
- Saldos, pagos, vencimientos, estados de cuenta y cobranza: SPEC de COB (ola 1b).
- Reportes de clientes («mejores dentistas» de WL): SPEC de REP (ola 1b).
- El calendario de capacidad que el laboratorio comparte con sus dentistas: SPEC de ORD o PRO.
- La exportación de los datos del laboratorio (en WL incluye a los dentistas con sus condiciones): SPEC de LAB.
- Datos fiscales del cliente y facturación (CFDI): pendiente, decide David (GEN §5).
- Clínicas: SPEC de CLN (ola 2).

## 7. Pendientes y decisiones para David (paquete D-CLI)
Ninguna lleva fila en `docs/PREGUNTAS-CLIENTE.md`: las decide David como dueño del producto (SPEC general §7), salvo
que él diga que alguna va al cliente. La recomendación es del agente. «Qué hace WL» resume el minado; es evidencia,
no una decisión.

**Decidida:**
- **D-CLI-01** (David, 2026-12-13): sí al minado de Web-LABDEN (y de LID solo en lo genérico) para clientes, catálogo
  y órdenes, con `minero-spec`. Hecho: informes en `docs/specs/minado/` con fecha 2026-12-13.

**Decididas por David el 2026-12-14 (D-CLI-02 a D-CLI-19):** aceptó la recomendación del agente en todas.
02 (a) · 03 (a) · 04 (a) · 05 (a) · 06 (a) · 07 (a) · 08 (a) · 09 (a) · 10 (a) · 11 (a) · 12 (a) · 13 (b), y mientras
el permiso de ver precios no exista rige (a) · 14 (a) ahora y (d) cuando exista cuatro ojos · 15 (a) · 16 (a) ·
17 (a) · 18 (b) · 19 (b).

Condiciones de David en D-CLI-19: (1) es una acción del permiso protegido sobre otra persona y pide reconfirmación
(GEN-039, GEN-052); (2) el mismo aviso («quien acepte verá todo el historial de esta ficha») sale también en la
**primera** invitación cuando la ficha ya tiene órdenes (CLI-020, CLI-028).

La tabla se conserva como registro de las opciones y los riesgos que David tuvo a la vista. La columna
«Recomendación del agente» coincide con lo decidido.

| ID | Decisión | Qué hace WL hoy | Opciones | Riesgo | Recomendación del agente | Afecta |
|---|---|---|---|---|---|---|
| D-CLI-02 | ¿La **ficha del cliente** existe aparte del usuario del portal? | No. El dentista es un usuario con correo y contraseña que le pone el laboratorio. Para capturar a uno sin correo, el navegador inventa un correo falso y una contraseña (MIN-CLI-001, 003, 005) | (a) Sí: ficha del laboratorio, y el portal es opcional y se invita después; (b) no: todo cliente es un usuario del portal, como en WL | (b) choca con reglas ya decididas: nadie fija la contraseña de otro (GEN-040) y el laboratorio no se entera de los otros laboratorios del dentista (GEN-006). En WL esto permite que el personal entre como el dentista (R-CLI-1) | **(a)** | CLI-001, sección 3.2 |
| D-CLI-03 | ¿La ficha guarda desde ahora su **tipo de cliente** (hoy solo «dentista independiente»), fijo? | No distingue: el nombre hace de todo (X-10) | (a) Sí; (b) no, se agrega cuando llegue CLN | (b) obliga a cambiar todas las fichas existentes en la ola 2 | **(a)** | CLI-002 |
| D-CLI-04 | **Campos de la ficha** además del nombre | Nombre, correo (de acceso) y teléfono opcional. Sin notas, sin dirección, sin datos fiscales (MIN-CLI-003) | (a) Como WL: teléfono y correo de contacto; (b) lo de (a) más notas internas del laboratorio; (c) lo de (b) más consultorio y dirección | Pedir de más guarda datos personales que nadie usa; lo que no esté en WL no trae datos al migrar. Con (a), el laboratorio no tiene dónde apuntar «entregar en recepción» | **(a)**; agregar notas o dirección cuando un laboratorio lo pida | CLI-003, CLI-010 |
| D-CLI-05 | **Clientes repetidos** dentro del mismo laboratorio | Solo impide repetir el correo, y lo compara contra **todo el sistema**. No revisa nombre ni teléfono (MIN-CLI-006, 008) | (a) Avisar y dejar seguir (nombre, teléfono o correo iguales dentro del laboratorio); (b) rechazar; (c) no revisar | (b) estorba cuando dos dentistas comparten consultorio, teléfono o correo; (c) llena el directorio de duplicados y parte el historial de un cliente en dos. Comparar contra otros laboratorios está prohibido (GEN-006) | **(a)** | CLI-006 |
| D-CLI-06 | **Estados de la ficha** | Tres estados de usuario: activo, inactivo y suspendido (la baja). La baja no borra nada y se puede revertir por la API, pero el laboratorio no tiene botón para reactivar. Hay borrado definitivo solo si el dentista no tiene órdenes, mensajes ni archivos. Un dentista de baja aún recibe órdenes por la API (MIN-CLI-021, 023, 024, 025) | (a) Activa y dada de baja, con reactivación, sin borrado, y sin órdenes nuevas para el de baja; (b) lo de (a) más borrar fichas que no tienen ningún registro, como WL; (c) además un tercer estado «suspendida» | (b) sirve para quitar una ficha creada por error, pero borra rastro; (c) sería en el fondo un bloqueo comercial, que WL no tiene (CLI-061) | **(a)** | CLI-007 |
| D-CLI-07 | **Permisos y roles de partida** de la sección 2: cuatro permisos (ver, crear, gestionar, fijar condiciones) y qué rol trae cada uno | Crear: Administrador, Gerente, Recepción, Recepción y aprobación. **Editar y dar de baja: solo Administrador y Gerente.** Condiciones: Administrador y Gerente. Contactos: los lee cualquiera por la API (MIN-CLI-004, 009, 017, 022, 033) | (a) Como está en la sección 2: Recepción también edita y da de baja; (b) como WL: editar y dar de baja solo Administrador y Gerente; (c) un solo permiso «gestionar clientes» que incluya crear | Con (a) Recepción gana algo que hoy no tiene; es menos delicado que en WL porque la ficha ya no lleva correo de acceso ni contraseña. Con (b) Recepción no puede corregir un teléfono mal escrito. (c) pierde lo que WL distingue: Recepción y aprobación solo crea | **(a)**. Cada laboratorio puede quitárselo a Recepción editando el rol (GEN-012) | Sección 2; CLI-004, CLI-008 |
| D-CLI-08 | **Lazo entre la ficha y el usuario del portal:** se invita siempre desde una ficha; uno a uno; el lazo no se mueve (se corrige dando de baja al usuario; volver a invitar a esa ficha depende de D-CLI-19) | Uno a uno por construcción: ficha y usuario son la misma fila (MIN-CLI-001) | (a) Como está; (b) permitir varios usuarios por ficha desde ahora (por ejemplo, la asistente del dentista) | (b) adelanta lo que David dejó para CLN (GEN-027) y abre la pregunta de qué ve cada uno | **(a)** | CLI-020 a CLI-022; ACC-070 |
| D-CLI-09 | **Qué nombre manda** en las pantallas del laboratorio: el de la ficha o el que ACC guarda al aceptar la invitación (ACC-003) | El nombre lo escribe el laboratorio al dar de alta (MIN-CLI-003) | (a) El de la ficha; (b) el de la relación de ACC; (c) al aceptar, se copia el de la ficha a la relación | Con (b), el dentista aparece con el nombre de su cuenta, que el laboratorio no eligió | **(a)** | CLI-024; ACC-003 |
| D-CLI-10 | **Qué ve el dentista de su ficha** en el portal y si la puede cambiar | Ve sus datos y **su descuento**. En pantalla solo puede cambiar su contraseña; la API le dejaría cambiar nombre y teléfono, pero no hay pantalla (MIN-CLI-013, 015) | (a) Como WL: ve nombre, contacto y su descuento; no edita; (b) lo de (a) sin el descuento; (c) además puede corregir su teléfono | Con (b), el dentista ve precios ya rebajados (GEN-024) sin saber por qué. (c) exige decidir si el laboratorio aprueba cada cambio | **(a)** | CLI-025 |
| D-CLI-11 | **Dar de baja una ficha con usuario del portal** | Un solo paso: la baja suspende la cuenta y cierra sus sesiones, porque ficha y usuario son lo mismo; se puede revertir (MIN-CLI-021, 023) | (a) Se rechaza mientras el usuario esté activo o haya invitación pendiente; basta con **suspenderlo** antes (dos pasos, los dos con vuelta); (b) la baja de la ficha suspende al usuario y revoca la invitación en el mismo paso, como WL; (c) se exige **dar de baja** al usuario antes | (b) deja que quien solo gestiona fichas corte un acceso sin tener «gestionar clientes del portal». (c) no tiene vuelta: un usuario del portal dado de baja no se reactiva y no se le puede reinvitar sin un titular (ACC-050, ACC-053); una baja por error dejaría al dentista sin portal. Con (a), si hay una invitación pendiente y quien da de baja no puede revocarla (D-CLI-18), tiene que esperar a que venza (72 horas); y hay que impedir que el usuario suspendido se reactive mientras la ficha siga de baja, lo que agrega una condición a ACC-073 y a ACC-052 | **(a)** | CLI-020, CLI-026; ACC-052, ACC-073 |
| D-CLI-12 | **Valores permitidos del descuento** | Porcentaje entero de 0 a 30, de 5 en 5. Se aplica sobre el subtotal de la orden, después del precio del segmento y antes de la urgencia (MIN-CLI-032, 034) | (a) Como WL: 0 a 30, de 5 en 5; (b) cualquier entero de 0 a 100; (c) cada laboratorio fija su tope, sin valor de fábrica | Con (a), un laboratorio que quiera dar 12 % o 40 % no puede. Con (b), un error de dedo puede regalar un trabajo. (c) agrega una configuración y una fila en LISTA-ARRANQUE | **(a)**: es la única regla confirmada y los datos de WL caben. Si un laboratorio pide otro valor, se abre (c) | CLI-033; CAT y ORD |
| D-CLI-13 | **Quién ve las condiciones comerciales** de un cliente | Todo el que puede ver precios: Administrador, Gerente, Ver finanzas, Recepción, Recepción y aprobación y Contabilidad. Producción no (MIN-CLI-018, 033) | (a) Solo quien puede fijarlas; (b) como WL: también quien pueda ver precios (permiso que definirá CAT u ORD); (c) todo el que ve la ficha | Con (a), quien captura órdenes ve el precio rebajado pero no el porcentaje. (c) se lo enseña a quien no ve precios | **(b)**; mientras ese permiso no exista, rige (a) | CLI-035, CLI-051 |
| D-CLI-14 | ¿**Fijar condiciones comerciales** pide una comprobación extra? | Nada extra, y ni siquiera queda en bitácora (MIN-CLI-040, R-CLI-5) | (a) Nada extra: permiso y bitácora; (b) reconfirmación (GEN-039); (c) segundo factor obligatorio para quien tenga el permiso (GEN-038); (d) que cada laboratorio pueda exigir cuatro ojos (GEN-021) | Con (a), una sesión robada de un Gerente puede poner 30 % a un cliente; se vería en la bitácora, pero después. (c) obliga a los Gerentes a usar segundo factor | **(a)** ahora, y ofrecer **(d)** cuando exista cuatro ojos | CLI-037; GEN-038 o GEN-039 si cambia |
| D-CLI-15 | **Segmentos:** dónde vive la lista y quién la administra | La lista está en el módulo de catálogo y la administran Administrador y Gerente. Desactivar conserva a los clientes; eliminar uno en uso se rechaza (MIN-CLI-028, 031) | (a) Lista en CLI, la administra quien fija condiciones, con las reglas de WL para desactivar y eliminar; (b) todo lo de segmentos va en CAT, como en WL | (b) hace que CLI dependa de CAT, al revés de la tabla de módulos de la SPEC general | **(a)** | CLI-040 a CLI-045 |
| D-CLI-16 | **Plazo de pago del cliente** (lo único que WL tiene de «crédito») | Plazo en días por orden, por cliente y por laboratorio, con 30 días si no hay ninguno. El del cliente y el del laboratorio no se pueden capturar en la aplicación. Sin límite de crédito ni bloqueos (MIN-CLI-037) | (a) Ola 1b, junto con COB: ahí se decide el plazo por cliente y qué pasa si falta; (b) ola 1a: la ficha guarda un plazo en días, sin valor de fábrica; (c) 2.0 no lleva plazo por cliente, solo por orden | Con (b) se guarda un dato que nada usa hasta que exista cobranza. Los 30 días de WL son un valor de fábrica que nadie confirmó: en 2.0 sería configuración del laboratorio con fila en LISTA-ARRANQUE | **(a)**. Límite de crédito y bloqueo por adeudo no se construyen (CLI-061) | CLI-060; ORD, COB |
| D-CLI-17 | **Importación masiva** de clientes | No existe (MIN-CLI-038) | (a) No por ahora (la migración trae los de WL); (b) ola 1b; (c) ola 1a | Un laboratorio nuevo con cientos de dentistas los capturaría a mano | **(a)**, y revisarlo antes de dar de alta laboratorios que no vengan de WL | CLI-070 |
| D-CLI-18 | **Quién revoca una invitación al portal pendiente** (por ejemplo, si se mandó al correo equivocado) | No hay invitaciones: el laboratorio crea la cuenta directamente (MIN-CLI-003) | (a) Solo un titular, como dice hoy ACC-052; (b) también quien tiene «gestionar clientes del portal», solo para invitaciones al portal; una invitación de personal le responde «no encontrado», como en ACC-071 (cambia ACC-052) | Con (a), Recepción puede invitar pero no corregir su propio error: espera a un titular o a que la invitación venza (72 horas), y mientras tanto no puede dar de baja la ficha (CLI-026). Con (b) se toca una regla que David ya decidió (D-ACC-7), aunque quien ya puede suspender y dar de baja a un usuario del portal (D-ACC-6) hace cosas más fuertes que revocar | **(b)** | CLI-022, CLI-026; ACC-052 |
| D-CLI-19 | **Invitar a otra cuenta a una ficha que ya tuvo usuario del portal** | No aplica: ficha y usuario son la misma fila; si el dentista cambia de correo, el laboratorio se lo cambia (MIN-CLI-009) | (a) No se permite nunca: se crea otra ficha; (b) solo un titular puede hacerlo, con aviso en pantalla de que el nuevo usuario verá todo el historial de la ficha, y queda en bitácora; (c) se permite a quien tiene «gestionar clientes del portal», pero el nuevo usuario solo ve las órdenes creadas desde que entró | Sin regla, quien tiene «gestionar clientes del portal» puede dar de baja al usuario de un dentista e invitar otro correo (incluso el suyo) y leer órdenes y pacientes de ese dentista. Con (a), un dentista que pierde su cuenta se queda sin su historial en el portal. Con (c), ese mismo dentista tampoco lo recupera | **(b)** | CLI-022, CLI-028; ACC-070 |

**Lecturas confirmadas por David el 2026-12-14** (eran interpretaciones del agente):
1. El conflicto al editar a la vez, que WL tiene para algunos campos del usuario, aplica a toda la ficha (CLI-011).
2. Los cambios de condiciones se guardan en la bitácora con sus valores, ocultos a quien no puede verlas (CLI-051);
   y cuentan como «dinero» de GEN-120, igual que van a la bitácora las altas y ediciones de fichas (CLI-050).
3. La búsqueda de la lista incluye el teléfono; WL solo busca por nombre o correo (CLI-008).
4. Asignar un segmento desactivado responde «dato inválido» (422) y no «no encontrado» (CLI-034, CLI-043).
5. Se heredan de WL, sin que nadie lo haya decidido para 2.0: el alta rápida solo con el nombre (CLI-005), que el
   cliente lleve descuento y segmento (CLI-030), que la ficha nazca con descuento cero (CLI-032) y que cambiar
   condiciones no toque las órdenes guardadas (CLI-036).
6. «(titular)» en ACC-052 se leía como «solo un titular revoca cualquier invitación, también las del portal». Esa
   era la lectura del texto de ACC-052; D-CLI-18 (b) lo cambia para las invitaciones al portal.

**Dudas que dejó el minado** (no bloquean esta SPEC; importan para la migración):
- Si en WL hay dentistas en estado «inactivo», con plazo de pago puesto a mano o con correo de marcador, y cuántos.
  El minado no consultó datos.

## 8. Para la sesión principal
Este carril no edita otros documentos. Lo que sigue lo aplica la sesión principal.

**Fila de la tabla §5 de la SPEC general:**

| Módulo | Prefijo de ID | SPEC | Depende de | Ola | Estado |
|---|---|---|---|---|---|
| Clientes del laboratorio (dentistas, crédito, condiciones) | CLI | `SPEC-CLIENTES.md` | LAB, ACC | 1a (plazo de pago: ola 1b; importación: no por ahora) | aprobada (David, 2026-12-14); la etapa la marca la sesión principal |

- La fila actual dice «Depende de: LAB». Esta SPEC depende también de **ACC** (la invitación al portal y los
  permisos).

**Cambios a otras SPEC que salen de las decisiones de David del 2026-12-14:**
- **ACC-070** (D-CLI-08): la invitación al portal se hace desde una ficha de cliente y queda ligada a ella.
- **ACC-003** (D-CLI-09): aclarar que, para un usuario del portal, el nombre que ve el laboratorio es el de la ficha.
- **ACC-044** (David, 2026-12-14): en la ola 1a basta con **sumar los permisos nuevos a la plantilla de roles**. El
  mecanismo para laboratorios que ya existen (el Administrador los recibe solo; los demás roles, por sugerencia) se
  construye **antes de que haya laboratorios reales, a más tardar al cierre de la ola 1b**.
- **ACC-070, GEN-052 y GEN-039** (D-CLI-19): invitar o reenviar la invitación sobre una ficha que ya tuvo usuario del
  portal es una acción del permiso protegido sobre otra persona, con reconfirmación; entra en la lista de GEN-052 y
  en la de acciones críticas de GEN-039 (y con ello en AUD-010). ACC-070 gana además el aviso del historial en toda
  invitación sobre una ficha con órdenes (CLI-020). La SPEC de ORD filtra «sus propias órdenes» por la ficha y le
  da a CLI la consulta «esta ficha tiene órdenes». **Estos cambios de GEN y ACC deben estar aplicados antes de
  construir CLI-028.**
- **GEN-050 y ACC-R04** (D-CLI-19): «gestionar clientes del portal» invita dentistas, **salvo** sobre una ficha que
  ya tuvo usuario del portal.
- **ACC-050, ACC-047 y ACC-054** (CLI-028): al quitar el permiso protegido a un titular (ACC-047), suspenderlo o
  darlo de baja (ACC-054), se anulan sus invitaciones pendientes de CLI-028, con entrada en la bitácora (AUD-021);
  al aceptar una de ellas se comprueba que su autor sigue siendo titular (ACC-050). El corte de acceso no se frena
  si la anulación falla. **CLI-020 y CLI-028 se construyen juntos:** mientras CLI-028 no exista, invitar sobre una
  ficha que ya tuvo usuario se rechaza.
- **ACC-052** (D-CLI-18): «gestionar clientes del portal» también revoca invitaciones **al portal** pendientes; una
  invitación de personal le responde «no encontrado». Cambia lo que fijó D-ACC-7.
- **ACC-073 y ACC-052** (D-CLI-11): reactivar a un usuario del portal, y reenviar o aceptar una invitación al
  portal, se rechazan si la ficha ligada está dada de baja (CLI-026).
- **ACC-053 / P8:** cómo vuelve al portal un dentista dado de baja sigue sin definirse; cuando P8 lo defina, reabrir
  la relación debe rechazarse si la ficha está dada de baja (CLI-026). CLI-026 lo evita pidiendo
  solo la suspensión; CLI-022 sí pide la baja cuando la persona equivocada ya aceptó, y el caso «se dio de baja al
  usuario por error» depende de eso.
- **GEN-021** (D-CLI-14): cuando exista cuatro ojos, «fijar condiciones comerciales» es una de las acciones que un
  laboratorio puede poner bajo esa regla.
- **CAT u ORD** (D-CLI-13): quien tenga «ver precios» ve también las condiciones comerciales de un cliente.
- **Glosario de la SPEC general:** agregar «Ficha de cliente», «Segmento» y «Condiciones comerciales».
- **SPEC de AUD (AUD-023):** los tipos de acción de CLI-050 entran en el PR que construya el módulo.
- **Hueco de la SPEC general §7** (cómo lee el operador un módulo en acompañamiento): CLI no lo resuelve; sus rutas
  quedarían «prohibido» en acompañamiento, como las demás.
- **SPEC de ORD (cuando se escriba):** recibe de CLI el riesgo R-CLI-4 (importe con descuento decidido por el
  navegador), impedir órdenes a un cliente dado de baja (CLI-007) y el filtro de «sus propias órdenes» (CLI-020,
  CLI-028).
- **SPEC de MIG (cuando se escriba):** la tabla «De dónde vendrán los datos de WL» de la sección 4.

**Filas de `docs/LISTA-ARRANQUE.md`:** ninguna nueva por ahora. La fila 1 (portal para dentistas independientes) ya
existe y esta SPEC la usa. Segmentos y descuentos son opcionales: un laboratorio opera sin ellos.

**Preguntas al cliente (`docs/PREGUNTAS-CLIENTE.md`):** ninguna fila nueva.

**`docs/DECISIONES-DISCREPANCIAS-SPEC.md`:** si la sesión principal lleva ahí las decisiones de David, las de esta
SPEC son D-CLI-01 (2026-12-13) y D-CLI-02 a D-CLI-19 con sus dos condiciones y la de ACC-044 (2026-12-14).

**Lecciones (propuesta para `docs/LESSONS.md`):**
- 2026-12-13: al repartir las SPEC de la ola 1a se vio que los informes de minado solo cubrían lo transversal
  (laboratorios, permisos, sesión) y no los módulos de negocio. Cómo aplicarla: antes de abrir un carril de SPEC,
  comprobar que exista el minado de **ese** módulo; si no, minar primero.
- 2026-12-13: los informes de minado omitían la ruta local de los repos leídos, y hubo que preguntarla. Cómo
  aplicarla: dejar la ruta de cada repo de origen en un lugar que no se versione (el corte de sesión) para el
  siguiente minado.
- 2026-12-14 (pedida por David): los encargos a subagentes y revisores deben llevar **las mismas prohibiciones de
  lectura que el carril**: qué repos, qué rama y solo desde git. Un revisor abrió por su cuenta la carpeta de trabajo
  de Web-LABDEN porque su encargo no lo prohibía.

## 9. Registro de cambios
- 1.0 (2026-12-14): **aprobada por David.** Ronda 5 de `revisor-spec` y `revisor-seguridad`: el importante de la
  ronda 4 quedó cerrado y no hubo nuevos. Menores de la ronda 5 aplicados: orden de las comprobaciones según
  GEN-016, anulación definitiva y con bitácora, autor al reenviar, filas de la sección 5 y de la sección 8.
- 0.8 (2026-12-14): David confirma las lecturas del agente de CLI-020 y CLI-028 y autoriza la ronda 5.
- 0.7 (2026-12-14): ronda 4 de revisores. Importante de `revisor-seguridad`: una invitación de CLI-028 seguía
  sirviendo aunque su autor perdiera el permiso protegido; ahora se anula y se comprueba al aceptar. Menores: orden
  de las comprobaciones, aviso también al reenviar, a qué se ata la reconfirmación, marcas de «lectura del agente»
  en CLI-028, restos del borrador y filas que faltaban en la sección 8.
- 0.6 (2026-12-14): David decide D-CLI-02 a D-CLI-19 (acepta las recomendaciones) y confirma las seis lecturas.
  Cambios de fondo: CLI-028 pasa de «se rechaza» a «solo un titular, con reconfirmación, aviso y bitácora»; aviso
  del historial también en la primera invitación a una ficha con órdenes (CLI-020); «gestionar clientes del portal»
  revoca invitaciones al portal (D-CLI-18); quien ve precios ve las condiciones (CLI-035); CLI-010 no se construye;
  ACC-044 según David. Ronda 4 de revisores autorizada por David, solo sobre estos cambios.
- 0.5 (2026-12-13): tres precisiones menores de la ronda 3 de `revisor-spec` (reenviar y aceptar en CLI-026 y
  CLI-028; rechazo uniforme al aceptar; nota en D-CLI-08) y dos de la ronda 2 de `revisor-seguridad` (el lazo no se
  borra; reabrir una relación con la ficha de baja se rechaza).
- 0.4 (2026-12-13): correcciones de la ronda 2 de `revisor-spec` y de la ronda 1 de `revisor-seguridad`: con la
  ficha de baja no se reactiva al usuario del portal ni se reenvía o acepta su invitación (CLI-026); sin el permiso,
  la edición no puede traer los campos de condiciones con ningún valor (CLI-031); nueva CLI-028 y D-CLI-19 (segundo
  usuario del portal sobre una ficha).
- 0.3 (2026-12-13): correcciones de la ronda 1 de `revisor-spec`: la baja de una ficha pide suspender (no dar de
  baja) al usuario del portal, porque esa baja no tiene vuelta (ACC-053); quién revoca una invitación pasa a
  D-CLI-18; sin el permiso no se puede poner en cero ni quitar una condición al editar (CLI-031); listar segmentos
  declara su permiso; más lecturas por confirmar marcadas.
- 0.2 (2026-12-13): rehecha con el minado de clientes de Web-LABDEN (D-CLI-01, decidida por David). Cada regla
  cita su evidencia; el descuento y los segmentos dejan de estar a ciegas; «crédito» se reduce a lo que WL tiene
  (plazo de pago) y se descartan límite y bloqueo; se agregan CLI-012, CLI-043 a CLI-045 y CLI-061, y la tabla de
  origen de datos para la migración.
- 0.1 (2026-12-13): borrador inicial del carril B, sin minado de clientes. No se publicó.
