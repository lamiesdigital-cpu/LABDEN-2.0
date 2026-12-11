# SPEC — Módulo Laboratorio (prefijo LAB)

- **Versión:** 0.1 (borrador) · **Fecha:** 2026-12-10 · **Depende de:** ninguno (es la raíz). ACC y AUD dependen de
  él.
- **Fuentes:** SPEC general (GEN-004, GEN-005, GEN-006, GEN-008, GEN-011, GEN-013, GEN-020, GEN-031, GEN-037, GEN-051,
  GEN-105, GEN-106, GEN-120, GEN-160, GEN-171); ADR-0002 (tabla de laboratorios, operaciones del operador,
  invitaciones), ADR-0005 (límite de sesión del laboratorio) y ADR-0006 (restaurar un laboratorio); informes de minado
  de WL (MIN-TEN-012 a MIN-TEN-016, MIN-TEN-018, MIN-TEN-020, MIN-ROL-017, R13, D12, D17) y de LID (MIN-TEN-001,
  MIN-TEN-002, MIN-TEN-010); plan de los cimientos (P7).
- **Convenciones:** las mismas de la SPEC general. «Propuesta» quiere decir que ninguna fuente ni decisión lo dice: se
  propone para cerrar un hueco y **David lo decide** (sección 7). Lo que dice «pendiente» no se construye.

**Estado de los requisitos:** todo está **por validar** hasta que David apruebe esta SPEC.

## 1. Objetivo
El módulo LAB maneja al **laboratorio como cliente de LABDEN 2.0**: cómo nace, qué datos propios tiene, qué configura
él mismo y, en una ola posterior, cómo se exporta, se da de baja y se restaura. No maneja a las personas ni sus
permisos (ACC) ni la bitácora (AUD).

**Qué entra en la ola 1a** (cimientos, plan P7):
- el alta de un laboratorio por el operador de la plataforma, con sus 7 roles de partida y la invitación a su dueño
  (LAB-001 a LAB-007);
- los datos y la configuración propios del laboratorio (LAB-010 a LAB-016);
- el límite de sesión más estricto del laboratorio (LAB-020 a LAB-022).

**Qué no entra en la ola 1a** (se escribe aquí para no perderlo, pero no se construye todavía):
- los estados del laboratorio (LAB-030): pendientes de GEN-005, ola 1b junto con SUS y ADM;
- la exportación de los datos de un laboratorio (LAB-040 a LAB-045): ola 1b;
- la baja, el borrado y la purga (LAB-050 a LAB-052): ola 1b;
- restaurar un solo laboratorio (LAB-060): pendiente de ADR-0006.

## 2. Usuarios y permisos
| ID | Rol | Puede | No puede |
|---|---|---|---|
| LAB-R01 | **Operador de la plataforma** | Crear un laboratorio y mandarle la invitación a su dueño (LAB-001). Ver los datos de cuenta de cada laboratorio (GEN-011; la pantalla es de ADM, ola 1b). | Ver o cambiar datos internos de un laboratorio fuera del modo acompañamiento (GEN-011, GEN-110). Cambiar la configuración de un laboratorio (LAB-010 a LAB-022): eso lo hace el propio laboratorio. |
| LAB-R02 | **Titular del permiso protegido** (GEN-020) | Cambiar los contactos de rescate (LAB-013) y el límite de sesión (LAB-020). Lo de LAB-R03 solo si además tiene «configurar el laboratorio». | Nada de lo de otro laboratorio (GEN-004). |
| LAB-R03 | Personal con el permiso **«configurar el laboratorio»** | Cambiar el nombre, el logotipo y la zona horaria (LAB-011, LAB-012, LAB-014). | Cambiar los contactos de rescate ni el límite de sesión. |
| LAB-R04 | Resto del personal del laboratorio | Ver el nombre, el logotipo y la zona horaria de su laboratorio (los necesita para trabajar). | Cambiar nada de LAB. Ver los contactos de rescate ni el límite de sesión. |
| LAB-R05 | Usuarios de los clientes del laboratorio (portal) | Ver el nombre y el logotipo del laboratorio con el que trabajan. | Cualquier otra cosa de LAB. Saber con qué otros laboratorios trabaja la misma cuenta (GEN-006). |

- **«Configurar el laboratorio»** es el permiso que en WL se llama `lab.configure` (MIN-ROL-017). De los 7 roles de
  partida lo traen **Administrador y Gerente**, como en WL (GEN-013, tabla 7.2.1 del minado de WL).
- Cambiar los contactos de rescate y el límite de sesión **es administrar los accesos**: por eso exige el permiso
  protegido y no un rol. *Propuesta* (D-LAB-3); suma esas dos acciones a la lista de GEN-052.

## 3. Requisitos

### 3.1 Alta de un laboratorio (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| LAB-001 | Solo el **operador de la plataforma** crea un laboratorio (GEN-008). Da su nombre, su zona horaria, sus contactos de rescate (LAB-013) y el correo de su dueño. **No hay registro abierto.** | Prueba de API: el operador crea un laboratorio; cualquier otra persona (personal de otro laboratorio, usuario del portal, sin sesión) recibe el rechazo de GEN-016 y no se crea nada. Prueba en la base: la cuenta de la aplicación no puede insertar en la tabla de laboratorios (ADR-0002, pieza 5). | GEN-008; ADR-0002 pieza 5; corrige WL MIN-AUT-008 |
| LAB-002 | Crear un laboratorio exige que el operador tenga el **segundo factor** pasado en esa sesión (GEN-038) y **reconfirmar su identidad** para esa acción (GEN-039). | Prueba: sin segundo factor, o sin reconfirmación, se rechaza y no se crea nada. | GEN-038; *propuesta* de sumar el alta a la lista de GEN-039 (D-LAB-1) |
| LAB-003 | El laboratorio nuevo nace con los **7 roles de partida editables** de GEN-013 (Administrador, Gerente, Producción, Ver finanzas, Recepción, Recepción y aprobación, y Contabilidad). Lo que trae cada uno lo fija la SPEC de ACC. | Prueba: un laboratorio recién creado tiene exactamente esos 7 roles, y ninguno trae el permiso protegido. | GEN-013 |
| LAB-004 | Al crearlo, el sistema manda al **dueño** una **invitación de un solo uso que vence a las 72 horas** (GEN-031). La respuesta al operador es **la misma exista o no ya una cuenta con ese correo** (GEN-006). | Prueba: la respuesta de crear un laboratorio con el correo de una cuenta existente y con uno nuevo es idéntica (mismo código y mismo contenido). | GEN-006, GEN-031; ADR-0002 pieza 6 |
| LAB-005 | Al aceptar la invitación, el dueño recibe el **permiso protegido** (GEN-020 a) **y el rol Administrador**. Si ya tenía cuenta, entra con ella y **su contraseña no cambia**. | Prueba: tras aceptar, el dueño tiene el permiso protegido y el rol Administrador en ese laboratorio y en ningún otro; aceptar con una cuenta existente no cambia su contraseña. | GEN-020 a; GEN-202 (mismo criterio que los dueños migrados); plan 5b. El rol Administrador es *propuesta* (D-LAB-2) |
| LAB-006 | Si la invitación del dueño **vence o se pierde** antes de aceptarse, el operador puede **mandar una nueva**; la anterior deja de servir en ese momento. Mientras nadie la acepte, el laboratorio **no tiene titular** y nadie de él puede entrar. | Prueba: reenviar invalida la invitación anterior (usarla falla como un enlace vencido); queda en la bitácora. | *Propuesta* (D-LAB-4) |
| LAB-007 | El alta, cada invitación al dueño y su aceptación quedan en la **bitácora** del laboratorio, con el operador que lo hizo (GEN-120). Si la bitácora no se puede guardar, el alta **no se hace** (GEN-122, por ser acción crítica según LAB-002). | Prueba: con la bitácora fallando, no queda ningún laboratorio a medias. | GEN-120, GEN-122 |

### 3.2 Datos y configuración del laboratorio (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| LAB-010 | Cada laboratorio **solo ve su propia fila** de datos. Pedir los datos de otro laboratorio por su identificador responde **«no encontrado»**, igual que uno que no existe (GEN-004). | Prueba de aislamiento contra base real (plantilla de `pruebas/plantillas/`): desde A, el laboratorio B responde 404. | GEN-004, GEN-104; ADR-0002 (tablas globales) |
| LAB-011 | **Nombre** del laboratorio: obligatorio. **No tiene que ser único** en el sistema: dos laboratorios pueden llamarse igual, y el sistema nunca dice si un nombre ya existe. | Prueba: crear dos laboratorios con el mismo nombre funciona. | GEN-004 (un rechazo por duplicado revelaría que otro laboratorio existe); ADR-0002 (reglas de `UNIQUE`) |
| LAB-012 | **Logotipo**: opcional. Lo ven el personal y los usuarios del portal de ese laboratorio. | Prueba de API: subirlo, cambiarlo y quitarlo; desde otro laboratorio, 404. Tipos y tamaño máximo: los fija la SPEC de ARC. | WL capacidad 13 |
| LAB-013 | **Contactos de rescate**: un correo y un teléfono del laboratorio, obligatorios desde el alta. Sirven para avisar del rescate del permiso protegido cuando no hay otros titulares (GEN-051). El correo **no puede ser el de la cuenta de ningún titular** del permiso protegido de ese laboratorio. | Prueba: el alta sin correo o sin teléfono se rechaza; usar el correo de un titular se rechaza. | GEN-051 («distintos de la cuenta perdida»); la comprobación contra todos los titulares es *propuesta* (D-LAB-5) |
| LAB-014 | **Zona horaria**: obligatoria desde el alta, sin valor de fábrica. Todo lo que dependa de «la fecha del laboratorio» (vencimientos de día, reportes por día) la usa. Debe ser una zona válida de la base de zonas horarias estándar. | Prueba: una zona inválida se rechaza (422). | WL `tz.ts` (capacidad 13); LID MIN-TEN-010 (sin zona válida no arranca) |
| LAB-015 | Cambiar el nombre, el logotipo o la zona horaria exige **«configurar el laboratorio»**. Cambiar los contactos de rescate exige el **permiso protegido** y **reconfirmación** (GEN-039). | Prueba de API por cada campo: 403 sin el permiso; contactos sin reconfirmación, rechazados. | MIN-ROL-017; la exigencia sobre contactos es *propuesta* (D-LAB-3) |
| LAB-016 | Todo cambio de datos o de configuración del laboratorio queda en la **bitácora** con su valor anterior y el nuevo, salvo el logotipo (solo «cambió»). Cambiar los contactos de rescate **avisa a los titulares** del permiso protegido. | Prueba: cada cambio deja su fila en la bitácora; el cambio de contactos genera el aviso. | GEN-120; el aviso es *propuesta* (D-LAB-3) |

### 3.3 Límite de sesión del laboratorio (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| LAB-020 | Cada laboratorio puede fijar un límite de sesión **más estricto** que el de la plataforma (30 minutos sin uso y 12 horas como máximo, GEN-037): un tiempo sin uso menor y una duración máxima menor. **Nunca más laxo.** Sin configurarlo, vale el de la plataforma. | Prueba: un valor mayor que el de la plataforma se rechaza (422); con el límite fijado, una sesión nueva en ese laboratorio vence según él. | GEN-037; ADR-0005 |
| LAB-021 | El límite nuevo aplica a las sesiones que se abran **después** del cambio en ese laboratorio. Las abiertas conservan el suyo hasta vencer. | Prueba: una sesión abierta antes del cambio no se acorta; la siguiente sí. | ADR-0005 («al entrar a un laboratorio que lo endureció, aplica su límite»); *propuesta* de no acortar las abiertas (D-LAB-6) |
| LAB-022 | Cambiar el límite exige el **permiso protegido** y queda en la bitácora. Cuál es el valor **mínimo** aceptable (por ejemplo, que nadie fije 1 minuto sin uso por error): **pendiente**, decide David. | Prueba: 403 sin el permiso protegido. | *Propuesta* (D-LAB-3); mínimo pendiente (D-LAB-7) |

### 3.4 Estados del laboratorio (pendiente; ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| LAB-030 | **Pendiente (GEN-005).** Qué estados tiene un laboratorio, qué los cambia, si su gente puede entrar y si puede escribir o solo leer en cada uno, y qué mensaje ve cada usuario. **Mientras no se decida, no se construye ningún estado:** todo laboratorio creado opera normalmente. | — | GEN-005. Material para decidir: WL tiene `trial`, `active`, `read_only`, `suspended`, `inactive` y `archived` (MIN-TEN-012, MIN-TEN-015, MIN-TEN-016; su incoherencia con `archived` en D12), y los cambios por la suscripción van en SUS (MIN-TEN-013). |

### 3.5 Exportación de los datos de un laboratorio (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| LAB-040 | Un laboratorio puede **descargar todos sus datos**. Quién la pide: **pendiente** (D-LAB-8); *propuesta*: un titular del permiso protegido, con reconfirmación. | — | WL capacidad 13 (`lab-export*`) |
| LAB-041 | Si la descarga se entrega con un **enlace que no pide sesión**, ese enlace: se puede **revocar**; deja **rastro de cada uso**; deja de servir al **cerrar sesión en todos lados** o **cambiar la contraseña** quien lo pidió; y **vence a las 24 horas**. El enlace nunca lleva el laboratorio a la vista y nunca sirve como credencial de sesión, ni al revés. | Prueba: enlace revocado, vencido o tras cambiar la contraseña → no descarga; cada descarga queda en la bitácora. | GEN-105, GEN-106; corrige WL R13 y MIN-TEN-020 (15 días, sin revocación ni rastro) |
| LAB-042 | Qué incluye la exportación (qué tablas, si van los archivos clínicos) y en qué formato: **pendiente** (D-LAB-8). Lo que lleve datos de pacientes sigue GEN-131. | — | WL capacidad 13; GEN-131 |
| LAB-045 | La exportación y cada descarga quedan en la **bitácora** (GEN-120). | Prueba: una descarga sin registro en la bitácora no ocurre. | GEN-120; corrige WL D17 (sin bitácora de descarga) |

### 3.6 Baja, borrado y purga (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| LAB-050 | Dar de baja, borrar o purgar los datos de un laboratorio exige **reconfirmación** (GEN-039) y queda en la **bitácora** (GEN-160). Si la bitácora no se puede guardar, no se hace (GEN-122). | Prueba: sin reconfirmación o con la bitácora fallando, no se borra nada. | GEN-039, GEN-122, GEN-160 |
| LAB-051 | Quién da de baja un laboratorio (el propio laboratorio, el operador o los dos), los **plazos de gracia** y de **conservación**, y si antes de purgar se ofrece la exportación (LAB-040): **pendiente** (GEN-160, D-LAB-9). | — | GEN-160. Material: WL pasa a solo lectura y purga a los 30 días tras vencer la prueba (MIN-TEN-016) |
| LAB-052 | La purga solo la ejecuta la tarea programada de la plataforma (`labden_plataforma`), nunca la cuenta de la aplicación. | Prueba en la base: la cuenta de la aplicación no puede borrar un laboratorio. | ADR-0002 (cuentas de base) |

### 3.7 Restaurar un solo laboratorio (pendiente)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| LAB-060 | Se puede restaurar un solo laboratorio sin afectar a los demás (GEN-171). **Pendiente**, como dice ADR-0006: si las filas restauradas **reemplazan** o se **combinan** con las actuales, y qué pasa con las tablas globales (cuentas). No se da por cumplido hasta su primera prueba real. | — | GEN-171; ADR-0006 |

## 4. Datos
- **Laboratorio** (tabla global de ADR-0002; la raíz): identificador, nombre, logotipo, zona horaria, correo y teléfono
  de rescate, límite de sesión (sin uso y máximo; vacíos = el de la plataforma), fecha de alta y operador que lo creó.
  En la ola 1b, el estado (LAB-030).
- **Datos personales:** el correo y el teléfono de rescate son del laboratorio, pero pueden ser de una persona: no van
  en registros técnicos ni en mensajes de error (GEN-130), y el operador solo los ve durante un rescate (GEN-011).
- **Invitación del dueño:** la de ACC (GEN-031), con el hash de su token (ADR-0002, pieza 6).
- **Dinero:** ninguno en este módulo.

## 5. Casos de error
Forma de toda respuesta de error: `{ error: { codigo, mensaje } }` (`docs/reglas/estilo.md`, regla 11). Los códigos
exactos los fija la implementación y se anotan aquí en el PR de P7.

| Caso | Respuesta |
|---|---|
| Sin sesión | «Inicia sesión» (401) |
| Sin el permiso que pide la acción | «Prohibido» (403), sin decir si el recurso existe (GEN-016) |
| Laboratorio ajeno o inexistente | «No encontrado» (404) |
| Datos inválidos: zona horaria, límite más laxo que el de la plataforma, contactos que faltan o repiten el correo de un titular | 422, con el campo que falla |
| Acción que exige reconfirmación sin ella | Rechazo que pide reconfirmar (lo fija P6) |
| La bitácora no se puede guardar en una acción crítica | 500 sin detalles; la acción no ocurre (GEN-122) |

## 6. Fuera de alcance
- Personas, roles, permisos e invitaciones del personal: SPEC de ACC.
- La bitácora y quién la consulta: SPEC de AUD.
- La pantalla del operador con la lista de laboratorios y sus cifras: SPEC de ADM (ola 1b).
- El plan contratado y el cobro: SPEC de SUS (ola 1b).
- Qué acciones exigen cuatro ojos (GEN-021): la SPEC de cada módulo.
- La configuración de producción, capacidad y catálogo que en WL vive en los ajustes del laboratorio (MIN-TEN-018,
  MIN-TEN-019): SPEC de PRO, ORD y CAT.
- El registro abierto de laboratorios: etapa «después» (GEN-008).

## 7. Pendientes y decisiones para David
Ninguna lleva fila en `docs/PREGUNTAS-CLIENTE.md`: las decide David como dueño del producto (SPEC general §7).

| ID | Decisión | Propuesta | Bloquea |
|---|---|---|---|
| D-LAB-1 | ¿Crear un laboratorio entra en la lista de acciones con reconfirmación (GEN-039)? | Sí | LAB-002 |
| D-LAB-2 | ¿El dueño recibe también el **rol Administrador** al aceptar? Sin un rol no puede trabajar, y nadie cambia sus propios roles (GEN-019): solo tendría el permiso protegido hasta que otro titular le dé un rol, y al principio no hay otro | Sí, como los dueños migrados (GEN-202) | LAB-005 |
| D-LAB-3 | ¿Cambiar los contactos de rescate y el límite de sesión exige el **permiso protegido** (y los contactos, reconfirmación y aviso a los titulares)? Quien controle los contactos puede callar el aviso de un rescate (GEN-051) | Sí; se suman a GEN-052 | LAB-013, LAB-015, LAB-016, LAB-020, LAB-022 |
| D-LAB-4 | Si la invitación del dueño vence sin usarse, ¿el operador puede mandar otra? | Sí, invalidando la anterior | LAB-006 |
| D-LAB-5 | El correo de rescate, ¿distinto del de **todos** los titulares, o solo del dueño? | De todos | LAB-013 |
| D-LAB-6 | Al endurecer el límite de sesión, ¿se acortan también las sesiones abiertas? | No; aplica a las nuevas | LAB-021 |
| D-LAB-7 | Valor **mínimo** del límite de sesión del laboratorio | Pendiente; sin propuesta | LAB-022 |
| D-LAB-8 | Exportación: quién la pide, qué incluye y en qué formato | Un titular con reconfirmación; el resto, al escribir la ola 1b | LAB-040, LAB-042 (ola 1b) |
| D-LAB-9 | Baja y purga: quién, plazos de gracia y de conservación, exportación previa | Pendiente (GEN-160) | LAB-051 (ola 1b) |
| GEN-005 | Estados del laboratorio | Pendiente; ola 1b con SUS y ADM | LAB-030 |
| ADR-0006 | Restaurar un solo laboratorio: reemplazar o combinar, y tablas globales | Pendiente | LAB-060 |
| Teléfono | ¿Por qué medio se avisa al teléfono de rescate (llamada o mensaje)? Lo resuelve la SPEC de NOT con su proveedor | — | Aviso de GEN-051 (no bloquea la ola 1a) |
