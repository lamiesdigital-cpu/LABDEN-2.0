# SPEC — Módulo Acceso (prefijo ACC)

- **Versión:** 0.1 (borrador) · **Fecha:** 2026-12-10 · **Depende de:** LAB. AUD depende de él.
- **Fuentes:** SPEC general (GEN-006, GEN-009 a GEN-023, GEN-029 a GEN-045, GEN-050 a GEN-052, GEN-120 a GEN-122,
  GEN-130, GEN-202); ADR-0002 (cuentas de base, pertenencias, invitaciones, sesiones), ADR-0003 (identidad y freno de
  intentos), ADR-0004 (segundo factor, reconfirmación y quién reinicia el segundo factor) y ADR-0005 (contraseñas y
  sesiones); informes de minado de WL (MIN-ROL-002 a MIN-ROL-013, MIN-TEN-005, MIN-TEN-006, MIN-TEN-009, tabla 7.2.1) y
  de LID (MIN-ROL-001 a MIN-ROL-011, MIN-ROL-019, MIN-AUT-014 a MIN-AUT-016); plan de los cimientos (P5, P6, P8,
  condiciones A1, A3, A6, A8 y A12) y **decisión D9 de David (2026-12-10)**.
- **Convenciones:** las mismas de la SPEC general. «Propuesta» quiere decir que ninguna fuente ni decisión lo dice: se
  propone para cerrar un hueco y **David lo decide** (sección 7). Lo que dice «pendiente» no se construye.

**Estado de los requisitos:** todo está **por validar** hasta que David apruebe esta SPEC. Este PR además cambia
GEN-038, GEN-039, GEN-040 y GEN-052 de la SPEC general según D9 (sección 8).

## 1. Objetivo
El módulo ACC decide **quién entra y qué puede hacer**: las cuentas de las personas, su relación con cada laboratorio,
el inicio de sesión, el segundo factor, los roles y permisos, y el alta y la baja del personal y de los usuarios del
portal. Las reglas comunes ya están en la SPEC general (GEN-010 a GEN-052); aquí se fija lo que la SPEC general dejó a
este módulo y cómo se comprueba.

**Qué entra en la ola 1a** (cimientos, plan P5, P6 y P8): todo lo de las secciones 3.1 a 3.7, salvo lo marcado como de
otra ola.

**Qué no entra en la ola 1a:**
- el rescate del permiso protegido (GEN-051): ola 1b, con ADM (ACC-090);
- la pantalla para **cambiar** de laboratorio sin volver a entrar (GEN-006): ola posterior (ACC-004);
- las clínicas y su personal (GEN-024 a GEN-029): ola 2, con CLN;
- la recuperación del segundo factor del operador: pendiente (ACC-035).

## 2. Usuarios y permisos
| ID | Rol | Puede | No puede |
|---|---|---|---|
| ACC-R01 | **Operador de la plataforma** | Entrar con segundo factor (GEN-038). Lo de LAB-R01. El rescate (GEN-051, ola 1b). | Pertenecer a un laboratorio ni aceptar una invitación (GEN-011; ADR-0002, pieza 6). Dar, quitar o ver permisos, roles o personas de un laboratorio fuera del rescate. |
| ACC-R02 | **Titular del permiso protegido** (GEN-020) | Todo lo de GEN-052 (sección 8): invitar personal y elegir sus roles; dar y quitar roles; crear, editar y borrar roles; dar y quitar el permiso protegido; suspender, reactivar y dar de baja; mandar a otra persona el enlace de recuperación de su contraseña; reiniciar el segundo factor de otra persona. **Cada una con reconfirmación** (GEN-039). | Dar lo que no tiene (GEN-018). Cambiar lo suyo (GEN-019). Fijar, cambiar o conocer la contraseña de otra persona (D9). Quitarse el permiso protegido o quitárselo al último titular (GEN-020). |
| ACC-R03 | Personal con **«gestionar el equipo»** (GEN-009) | Ver la lista del equipo y editar los datos de trabajo que no dan acceso (ACC-060). | Nada de ACC-R02. |
| ACC-R04 | Personal con **«gestionar clientes del portal»** (GEN-050) | Invitar dentistas al portal (ACC-070). Suspender y reactivar usuarios del portal (*propuesta*, D-ACC-6). | Dar permisos internos a nadie (GEN-029). |
| ACC-R05 | Todo el personal y los usuarios del portal | Entrar, salir, cerrar en todos lados, cambiar su contraseña, recuperarla, dar de alta y cambiar su segundo factor, y ver sus propios permisos. | Ver permisos ni datos de acceso de otras personas. |
| ACC-R06 | **Cuentas de procesos automáticos** | Ejecutar su tarea. | Iniciar sesión ni tener permisos de persona (GEN-023). |

Los permisos de este módulo (gestionar el equipo, gestionar clientes del portal) y qué rol de partida los trae están en
ACC-044.

## 3. Requisitos

### 3.1 Cuentas y relación con cada laboratorio
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-001 | Cada persona tiene **una sola cuenta** en el sistema, identificada por su correo, y una **relación aparte con cada laboratorio** con el que trabaja. La relación es un dato de ese laboratorio. | Prueba: una persona invitada por A y por B tiene una cuenta y dos relaciones; A no ve la relación con B. | GEN-006; ADR-0002 (tablas globales) |
| ACC-002 | Un laboratorio **nunca se entera** de que una persona trabaja con otro: ni por las respuestas de invitar (ACC-050), ni por los errores, ni por los datos que ve de ella. | Prueba: invitar un correo que ya tiene cuenta y uno nuevo da la misma respuesta; la lista del equipo de A no muestra nada de B. | GEN-006 |
| ACC-003 | **Nombre de la persona dentro del laboratorio:** cada relación guarda el nombre con el que el laboratorio la conoce, que al aceptar la invitación se copia del nombre de la cuenta. Lo que edita el laboratorio (GEN-009) es ese nombre, **nunca** el de la cuenta: un cambio en A no se ve en B. El nombre de la cuenta solo lo cambia la persona. | Prueba: A cambia el nombre de Ana en su equipo; B sigue viendo el suyo. | GEN-006, GEN-009; plan 5b («la SPEC de ACC decide dónde viven los datos de trabajo»). *Propuesta* (D-ACC-1) |
| ACC-004 | **Elegir laboratorio:** al entrar, si la persona trabaja con un solo laboratorio, entra directo a él; si trabaja con varios, elige uno. Cada elección abre **una sesión nueva** para ese laboratorio (GEN-102); una sesión nunca cambia de laboratorio. Cambiar de laboratorio sin volver a entrar: pantalla de una ola posterior. | Prueba: con dos laboratorios, la lista que ve son solo los suyos; elegir uno ajeno es imposible (la base lo rechaza, ADR-0002); la sesión de A no sirve para B. | GEN-006, GEN-102; ADR-0002; plan P5 |
| ACC-005 | Una persona sin ningún laboratorio activo (y que no es operador) puede entrar solo para ver que no tiene laboratorios; no ve datos de ninguno. | Prueba: con todas sus relaciones dadas de baja, `mis laboratorios` responde vacío. | ADR-0002 («antes de tener laboratorio») |
| ACC-006 | El operador de la plataforma **no tiene relación** con ningún laboratorio. Una invitación dirigida a la cuenta de un operador **no se puede aceptar**. | Prueba en la base: aceptar con la cuenta de un operador falla. | GEN-011; ADR-0002, pieza 6 |
| ACC-007 | Las **cuentas de procesos automáticos** no pueden iniciar sesión ni recibir permisos de persona, y no aparecen en la lista del equipo. | Prueba: intentar entrar con una de ellas falla como cualquier credencial inválida. | GEN-023; LID MIN-AUT-016 |

### 3.2 Inicio de sesión y sesiones
Las reglas son las de GEN-030 a GEN-045 y ADR-0003 y ADR-0005; este módulo las cumple **todas** y cada una tiene su
prueba con su ID. Aquí solo va lo que la SPEC general dejó abierto.

| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-010 | Cada requisito de GEN-030 a GEN-045 tiene al menos una prueba de aceptación con su ID en el nombre. | El manifiesto de aceptación (`scripts/kit/manifiesto-aceptacion.mjs`) cuenta cubiertos GEN-030 a GEN-045. | `AGENTS.md` §6; SPEC general |
| ACC-011 | **Cambiar la propia contraseña** exige la actual (GEN-040) y la regla de GEN-034. Al cambiarla se cierran **todas las demás sesiones** de la persona, en todos sus laboratorios; la sesión desde la que la cambió sigue, con identificador renovado. | Prueba: tras cambiarla, una sesión abierta en otro dispositivo deja de servir y la actual sigue. | GEN-014, GEN-034, GEN-040; ADR-0005. Conservar la actual es *propuesta* (D-ACC-2) |
| ACC-012 | **Recuperar la contraseña** (GEN-036) cierra **todas** las sesiones de la persona y reinicia la espera del freno (GEN-033). Solo sirve para cuentas activas; la respuesta es la misma exista o no la cuenta (GEN-032). | Prueba: tras recuperar, ninguna sesión anterior sirve. | GEN-014, GEN-032, GEN-033, GEN-036 |
| ACC-013 | Cuando cambian los permisos, los roles o el estado de una persona **en un laboratorio**, su sesión en ese laboratorio **renueva su identificador** en la siguiente petición. | Prueba: tras darle un rol, el identificador de su sesión cambia en la petición siguiente. | ADR-0005 («al cambiar privilegios»); plan 5b |

### 3.3 Segundo factor
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-030 | Quien tenga un permiso de GEN-038 debe tener el segundo factor **dado de alta y pasado en esa sesión** para usar ese permiso. Si recibe el permiso cuando ya había entrado, no lo puede usar hasta pasarlo. | Prueba por la ruta real: dar un permiso de dinero a alguien con sesión abierta sin segundo factor; la acción se rechaza hasta que lo pasa. | GEN-038; ADR-0004; plan A8 |
| ACC-031 | Métodos: llaves de acceso (preferido) y códigos de una aplicación (TOTP), más **códigos de respaldo de un solo uso**. Nunca SMS ni correo como segundo factor. | Prueba: cada código de respaldo sirve una sola vez. | ADR-0004 |
| ACC-032 | **Reinicio del segundo factor de otra persona** (si perdió el factor y sus códigos de respaldo): lo hace un **titular del permiso protegido de un laboratorio con el que esa persona trabaja**, con reconfirmación (GEN-039). Queda en la bitácora de ese laboratorio y **se le avisa a la persona** por correo. Nunca se reinicia por un atajo de correo. | Prueba: un titular de otro laboratorio recibe «no encontrado»; sin reconfirmación se rechaza; el aviso sale; la bitácora lo registra. | ADR-0004 (David, 2026-12-10) |
| ACC-033 | Después de un reinicio hecho por otra persona, la persona **no puede dar de alta su nuevo segundo factor** hasta abrir un **enlace de un solo uso enviado a su correo**, que vence como el de recuperación (15 minutos, GEN-036). Mientras tanto no puede usar ningún permiso que exija segundo factor, **en ningún laboratorio**. | Prueba: tras el reinicio, intentar dar de alta el factor sin el enlace se rechaza; con el enlace, se permite; un enlace usado o vencido no sirve. | **D9 (b), David 2026-12-10** |
| ACC-034 | Un **titular del permiso protegido** que pierde su segundo factor y sus códigos lo recupera con **otro titular de su laboratorio** (ACC-032). Si no hay otro titular, por el **rescate** (GEN-051, ola 1b). | Prueba (ola 1a): con dos titulares, uno reinicia el factor del otro. | ADR-0004 |
| ACC-035 | **Operador de la plataforma** que pierde su segundo factor: **pendiente**, decide David (ADR-0004). Mientras tanto no hay camino en el sistema. | — | ADR-0004 |

### 3.4 Contraseña de otra persona (decisión D9)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-040 | **Nadie fija, cambia ni conoce la contraseña de otra persona**, ni el operador ni un titular. No existe ninguna operación que reciba la contraseña de otro. | Prueba: no hay ruta que lo acepte (revisión del catálogo de rutas); el catálogo de operaciones no tiene una. | **D9 (1), David 2026-12-10**; corrige WL MIN-ROL-009 y MIN-ROL-010 |
| ACC-041 | Lo único que un titular del permiso protegido puede hacer es **mandar el enlace de recuperación** (GEN-036) al correo de una persona de su laboratorio, con reconfirmación (GEN-039). Queda en la bitácora. Vale el freno de GEN-033 (como máximo 1 enlace cada 5 minutos por cuenta). Mandarlo **no cierra** las sesiones de la persona; usarlo, sí (ACC-012). | Prueba: el correo sale solo a la dirección de la cuenta; desde otro laboratorio, «no encontrado»; un segundo envío antes de 5 minutos no manda otro correo. | **D9 (1)**; GEN-033, GEN-036 |

### 3.5 Roles y permisos
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-042 | Los permisos de una persona en un laboratorio son la **unión** de los de sus roles **más** el permiso protegido si lo tiene. Se consultan en el servidor **en cada petición** (GEN-014) y toda operación declara su permiso o que es pública (GEN-015). | Prueba: quitar un rol vale desde la siguiente petición; una ruta sin declaración responde «prohibido». | GEN-012, GEN-014, GEN-015; LID MIN-ROL-001 a MIN-ROL-003 |
| ACC-043 | Cada laboratorio **crea, edita y borra** sus roles (con el permiso protegido, GEN-052). **Ningún rol puede contener el permiso protegido.** Borrar un rol que alguien tiene le quita esos permisos desde la siguiente petición; queda en la bitácora con la lista de afectados. | Prueba: un rol con el permiso protegido se rechaza; borrar un rol en uso quita los permisos. | GEN-012, GEN-020; LID MIN-ROL-006. Lo de borrar un rol en uso es *propuesta* (D-ACC-3) |
| ACC-044 | **Permisos de los cimientos** y qué rol de partida los trae (el resto de los permisos los agrega la SPEC de cada módulo, partiendo de la tabla 7.2.1 del minado de WL, GEN-013): **configurar el laboratorio** (LAB): Administrador y Gerente; **gestionar el equipo** (GEN-009): Administrador y Gerente; **gestionar clientes del portal** (GEN-050): Administrador, Gerente, Recepción y Recepción y aprobación; **consultar la bitácora** (AUD): lo fija la SPEC de AUD. | Prueba: un laboratorio nuevo trae esos permisos en esos roles y en ningún otro. | GEN-009, GEN-013, GEN-050; WL tabla 7.2.1 (`manage_team` gestiona el equipo y configura; Gerente y las dos Recepciones gestionan dentistas). Recepción y aprobación es *propuesta* (D-ACC-4) |
| ACC-045 | **Nadie otorga lo que no tiene** (GEN-018): nadie da a otro un rol con un permiso que él no tenga, ni agrega a un rol un permiso que él no tenga, ni invita a alguien con un rol así. | Prueba: un titular sin «ver saldos» no puede dar un rol que lo trae ni agregarlo a un rol. | GEN-018; WL MIN-ROL-008 |
| ACC-046 | **Nadie cambia lo suyo** (GEN-019): ni sus roles, ni su permiso protegido, ni su estado, ni **un rol del que es miembro**. | Prueba: un titular que edita un rol que él tiene recibe «prohibido». | GEN-019; LID MIN-ROL-007 |
| ACC-047 | **Permiso protegido** (GEN-020): se da persona por persona, con reconfirmación; lo quita otro titular, nunca uno mismo; **nunca se le quita al último**. Suspender o dar de baja a un titular cuenta como quitárselo: tampoco se puede con el último. La regla del último titular la impone **la base**, con bloqueo, para que dos titulares no se quiten el permiso a la vez. | Prueba en la base: dos transacciones que quitan el permiso a los dos únicos titulares a la vez; una falla. | GEN-020; plan 5b (recomendación adoptada); LID MIN-ROL-008. Lo de suspender a un titular es *propuesta* (D-ACC-5) |
| ACC-048 | Toda acción del permiso protegido sobre **otra persona** (GEN-052) exige **reconfirmación** (GEN-039) y es acción crítica: si la bitácora falla, no se hace (GEN-122). La base la impone: la cuenta de la aplicación no escribe directo en roles, permisos ni pertenencias, sino por funciones que exigen modo normal y consumen el sello de la reconfirmación. | Prueba en SQL: la cuenta de la aplicación no puede insertar en esas tablas; la función rechaza sin sello o con el sello de otra sesión. | GEN-039, GEN-052, GEN-122; plan A3, A4 y A12 |

### 3.6 Personal del laboratorio
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-050 | **Invitar personal interno:** un titular invita por correo y elige sus roles (ACC-045). La invitación es **personal** (solo la acepta la cuenta con ese correo), **de un solo uso** y **vence a las 72 horas** (GEN-031). La respuesta es la misma exista o no la cuenta (GEN-006). | Prueba: aceptar con otra cuenta falla; usarla dos veces falla; vencida falla; respuestas idénticas con y sin cuenta. | GEN-006, GEN-031; ADR-0002, pieza 6; LID MIN-AUT-014 |
| ACC-051 | Aceptar una invitación con una cuenta que **ya existe** nunca cambia su contraseña ni su segundo factor; si la cuenta es nueva, la persona fija su contraseña con la regla de GEN-034. | Prueba: la contraseña de una cuenta existente no cambia al aceptar. | Plan 5b; GEN-034 |
| ACC-052 | Una invitación pendiente se puede **revocar** (titular) y se puede **reenviar**: reenviar invalida la anterior. | Prueba: la revocada o la anterior al reenvío no se pueden usar. | *Propuesta* (D-ACC-7) |
| ACC-053 | La relación de una persona con un laboratorio tiene **tres estados:** activa, suspendida y dada de baja. Suspendida no entra a ese laboratorio y se puede reactivar; dada de baja no entra y no se reactiva (volver requiere una invitación nueva). | Prueba: suspendida, reactivada y vuelta a entrar; dada de baja, la reactivación no existe. | WL estados de usuario (activo, inactivo, suspendido); LID MIN-ROL-008. Los tres estados son *propuesta* (D-ACC-8) |
| ACC-054 | **Suspender o dar de baja** corta el acceso **al instante** (la base lo impone en la siguiente consulta) y **cierra las sesiones de la persona en ese laboratorio**, no en los demás. El orden: primero se emite el comprobante y se borran esas sesiones, después se marca el estado, todo en la misma transacción; si algo falla, no se confirma. | Prueba: tras la baja en A, el token de A no sirve y la sesión en B sigue; el token viejo de A no cierra la sesión de B. | GEN-014; ADR-0002 (C2), ADR-0005; plan A1, A6 y N2 |
| ACC-055 | Lo que la persona creó **se queda** en el laboratorio tras su baja, con su nombre en el historial. | Prueba: las filas de la bitácora con su nombre siguen tras la baja. | GEN-002 (el dato es del laboratorio) |
| ACC-056 | Quitar acceso o permisos a un técnico con órdenes activas asignadas: lo decide la SPEC de ORD o PRO. | — | WL MIN-ROL-013 |

### 3.7 Datos de trabajo y lista del equipo
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-060 | Con **«gestionar el equipo»** se ve la lista del personal del laboratorio (nombre en el laboratorio, roles, estado y si tiene segundo factor) y se editan sus **datos de trabajo que no dan acceso**: el nombre en el laboratorio (ACC-003), el teléfono y el puesto. Dar acceso no está aquí: es del permiso protegido (GEN-052). | Prueba: con el permiso se edita el puesto; sin él, «prohibido»; desde otro laboratorio, «no encontrado». | GEN-009 |
| ACC-061 | La lista del equipo **no muestra el correo** de la persona a quien no tiene el permiso protegido. | Prueba: con solo «gestionar el equipo», la respuesta no trae correos. | GEN-130 (mínimo de datos personales); ADR-0002 (la aplicación no lee correos). *Propuesta* (D-ACC-9) |

### 3.8 Usuarios del portal (ola 1a: dentista independiente)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-070 | Con **«gestionar clientes del portal»** (no protegido) se invita a un dentista al portal, con las reglas de ACC-050. Cada invitación queda en la bitácora. Mientras el laboratorio no haya decidido si sus dentistas independientes usan el portal, **se rechaza** (fila 1 de `docs/LISTA-ARRANQUE.md`). | Prueba: con la opción sin configurar, la invitación se rechaza; con ella encendida, sale. | GEN-007, GEN-050; LISTA-ARRANQUE fila 1 |
| ACC-071 | Los usuarios del portal **nunca reciben permisos internos** del laboratorio: no se les puede dar un rol ni el permiso protegido. | Prueba: dar un rol a un usuario del portal se rechaza. | GEN-029 |
| ACC-072 | El segundo factor es **opcional** para los usuarios del portal (GEN-038). | Prueba: un dentista entra sin segundo factor. | GEN-038 |
| ACC-073 | Suspender, reactivar y dar de baja a un usuario del portal: con «gestionar clientes del portal», cerrando sus sesiones en ese laboratorio (como ACC-054). | Prueba como ACC-054. | *Propuesta* (D-ACC-6); LID lo pone en el permiso protegido (MIN-ROL-019) |

### 3.9 Bitácora del módulo
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-080 | Quedan en la bitácora, con quién, qué, cuándo, en qué laboratorio y sobre quién: entradas y salidas, intentos fallidos (sin la contraseña), elegir laboratorio, cambios de contraseña propia, envío y uso de enlaces de recuperación, alta y reinicio del segundo factor, invitaciones (envío, revocación, aceptación), cambios de roles y permisos, y cambios de estado. Qué ve cada quien de esa bitácora: SPEC de AUD. | Prueba: cada acción deja su fila. | GEN-120 |
| ACC-081 | Lo que pasa **antes de elegir laboratorio** (entrar, fallar, recuperar la contraseña) no es de ningún laboratorio: queda en un registro **de la cuenta**, que ningún laboratorio ve. | Prueba: un intento fallido no aparece en la bitácora de ningún laboratorio. | GEN-006; plan, ronda 2 del auditor («bitácora de cuenta sin laboratorio») |

### 3.10 Rescate del permiso protegido (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ACC-090 | El rescate de GEN-051 se construye en la **ola 1b**, con ADM. Mientras no exista, un laboratorio que pierde a todos sus titulares queda sin quien administre sus accesos; en la ola 1a no hay clientes reales, solo laboratorios de prueba. | — | GEN-051; plan §1. En 1b es *propuesta* (D-ACC-10) |

## 4. Datos
- **Cuenta** (global; solo la lee y escribe el servicio de inicio de sesión, `labden_auth`): correo, nombre de la cuenta,
  hash de la contraseña, segundo factor y códigos de respaldo, sesiones, contadores del freno y enlaces de
  recuperación. La aplicación solo ve el identificador y el nombre de las personas de su laboratorio (ADR-0002).
- **Relación persona–laboratorio** (con `laboratorio_id`): persona, estado (ACC-053), nombre en el laboratorio,
  teléfono y puesto (ACC-060), fecha de alta.
- **Rol** y **permisos del rol** (con `laboratorio_id`). **Permiso protegido** por persona (con `laboratorio_id`).
- **Invitación** (con `laboratorio_id`): hash del token, correo destino, roles propuestos, vencimiento, estado.
- **Datos personales:** correo, nombre y teléfono. No van en registros técnicos, direcciones ni mensajes de error
  (GEN-130).
- **Dinero:** ninguno. Los permisos de dinero (GEN-017) los define cada módulo.

## 5. Casos de error
Forma: `{ error: { codigo, mensaje } }` (`docs/reglas/estilo.md`, regla 11). Los códigos los fija la implementación y
se anotan aquí en el PR de P8.

| Caso | Respuesta |
|---|---|
| Sin sesión | 401 «Inicia sesión» |
| Sin el permiso | 403, sin decir si la persona o el rol existen (GEN-016) |
| Persona, rol o invitación de otro laboratorio o inexistente | 404 |
| Dar lo que no tiene, cambiar lo suyo, quitar al último titular, rol con el permiso protegido, rol a un usuario del portal | 403 con su código propio |
| Invitación usada, vencida, revocada o de otra cuenta | El mismo rechazo para todos los casos |
| Credenciales inválidas, cuenta inexistente, espera del freno | La misma respuesta (GEN-032, GEN-033) |
| Acción que exige reconfirmación sin ella, o permiso que exige segundo factor sin pasarlo | Rechazo que pide reconfirmar o pasar el factor (lo fija P6) |
| Datos inválidos (contraseña fuera de GEN-034, correo mal formado) | 422 con el campo |
| La bitácora falla en una acción crítica | 500 sin detalles; la acción no ocurre (GEN-122) |

## 6. Fuera de alcance
- Las clínicas, su personal y la aprobación de sus altas (GEN-024 a GEN-029): CLN, ola 2.
- La consulta de la bitácora: AUD.
- El modo acompañamiento del operador (GEN-110, GEN-111): ADM, ola 1b; la base ya lo impone (ADR-0002).
- Qué acciones exigen cuatro ojos y el permiso para desactivarlo (GEN-021): la SPEC de cada módulo.
- Los permisos de dinero y los de cada módulo: la SPEC de cada módulo.

## 7. Pendientes y decisiones para David
Ninguna lleva fila en `docs/PREGUNTAS-CLIENTE.md`: las decide David (SPEC general §7).

| ID | Decisión | Propuesta | Bloquea |
|---|---|---|---|
| D-ACC-1 | ¿El nombre que edita el laboratorio vive en la relación con ese laboratorio (no en la cuenta)? | Sí; si viviera en la cuenta, A le cambiaría el nombre a la persona en B | ACC-003, ACC-060 |
| D-ACC-2 | Al cambiar la propia contraseña, ¿la sesión actual sigue (renovada)? | Sí; las demás se cierran | ACC-011 |
| D-ACC-3 | Borrar un rol en uso: ¿se permite, quitando esos permisos a quien lo tenga? | Sí, con la lista de afectados en la bitácora | ACC-043 |
| D-ACC-4 | ¿«Gestionar clientes del portal» viene también en **Recepción y aprobación**? En WL ese perfil crea dentistas | Sí | ACC-044 |
| D-ACC-5 | Suspender o dar de baja a un titular, ¿cuenta como quitarle el permiso protegido (nunca al último)? | Sí | ACC-047 |
| D-ACC-6 | ¿Quién suspende y da de baja a los usuarios del portal: «gestionar clientes del portal» o el permiso protegido (como en LID)? | «Gestionar clientes del portal» | ACC-073 |
| D-ACC-7 | ¿Una invitación pendiente se puede revocar y reenviar? | Sí | ACC-052 |
| D-ACC-8 | Estados de la relación: activa, suspendida, dada de baja (sin reactivar) | Sí | ACC-053 |
| D-ACC-9 | ¿La lista del equipo oculta los correos a quien no es titular? | Sí | ACC-061 |
| D-ACC-10 | ¿El rescate (GEN-051) espera a la ola 1b? | Sí; en 1a no hay clientes reales | ACC-090 |
| ADR-0004 | Recuperación del segundo factor del operador | Pendiente | ACC-035 |

## 8. Cambios a la SPEC general en este PR (decisión D9, David 2026-12-10)
- **GEN-038:** se agrega quién reinicia el segundo factor de otra persona y el enlace al correo antes de dar de alta el
  nuevo (ACC-032, ACC-033), como pide ADR-0004.
- **GEN-039:** la lista de acciones críticas cambia «cambiar la contraseña de otra persona» por «mandar a otra persona
  el enlace de recuperación de su contraseña o reiniciar su segundo factor», y agrega que **toda acción del permiso
  protegido sobre otra persona** exige reconfirmación (plan A12).
- **GEN-040:** nadie fija, cambia ni conoce la contraseña de otra persona; solo se le manda el enlace de recuperación.
- **GEN-052:** «cambiar la contraseña de otra persona» se sustituye por «mandar el enlace de recuperación y reiniciar
  el segundo factor de otra persona».
