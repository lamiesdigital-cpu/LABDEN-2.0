# SPEC — Módulo Laboratorio (prefijo LAB)

- **Versión:** 0.3 (aprobada por David) · **Fecha:** 2026-12-10 · **Depende de:** es la raíz de los datos (el laboratorio), pero
  su alta usa piezas de ACC (invitación, roles, permiso protegido), de AUD (bitácora) y la reconfirmación de P6: las
  tres SPEC se aprueban cada una en su PR y se construyen en el orden del plan (P6, P7, P8, P9).
- **Fuentes:** SPEC general (GEN-004, GEN-005, GEN-006, GEN-008, GEN-011, GEN-013, GEN-020, GEN-031, GEN-037, GEN-051,
  GEN-105, GEN-106, GEN-120, GEN-160, GEN-171); ADR-0002 (tabla de laboratorios, operaciones del operador,
  invitaciones), ADR-0005 (límite de sesión del laboratorio) y ADR-0006 (restaurar un laboratorio); informes de minado
  de WL (MIN-TEN-012 a MIN-TEN-016, MIN-TEN-018, MIN-TEN-020, MIN-ROL-017, R13, D12, D17) y de LID (MIN-TEN-001,
  MIN-TEN-002, MIN-TEN-010); plan de los cimientos (P7).
- **Convenciones:** las mismas de la SPEC general. «Propuesta» quiere decir que ninguna fuente ni decisión lo dice: se
  propone para cerrar un hueco y **David lo decide** (sección 7). «Decidido (D-LAB-n)» quiere decir que David ya la
  decidió el 2026-12-10. Lo que dice «pendiente» no se construye.

**Estado de los requisitos:** **aprobada por David el 2026-12-10**, con sus decisiones de la sección 7. Lo que dice
«pendiente» sigue sin construirse.

## 1. Objetivo
El módulo LAB maneja al **laboratorio como cliente de LABDEN 2.0**: cómo nace, qué datos propios tiene, qué configura
él mismo y, en una ola posterior, cómo se exporta, se da de baja y se restaura. No maneja a las personas ni sus
permisos (ACC) ni la bitácora (AUD).

**Qué entra en la ola 1a** (cimientos, plan P7):
- el alta de un laboratorio por el operador de la plataforma, con sus 7 roles de partida y la invitación a su dueño
  (LAB-001 a LAB-007);
- los datos y la configuración propios del laboratorio (LAB-010 a LAB-016);
- el límite de sesión más estricto del laboratorio (LAB-020 a LAB-023), con el mínimo que fijó David (D-LAB-7).

**Qué no entra en la ola 1a** (se escribe aquí para no perderlo, pero no se construye todavía):
- los estados del laboratorio (LAB-030): pendientes de GEN-005, ola 1b junto con SUS y ADM;
- la exportación de los datos de un laboratorio (LAB-040 a LAB-045): ola 1b;
- la baja, el borrado y la purga (LAB-050 a LAB-052): ola 1b;
- restaurar un solo laboratorio (LAB-060): pendiente de ADR-0006.

## 2. Usuarios y permisos
| ID | Rol | Puede | No puede |
|---|---|---|---|
| LAB-R01 | **Operador de la plataforma** | Crear un laboratorio y mandarle la invitación a su dueño (LAB-001). Ver los datos de cuenta de cada laboratorio (GEN-011; la pantalla es de ADM, ola 1b). | Ver o cambiar datos internos de un laboratorio fuera del modo acompañamiento (GEN-011, GEN-110). Cambiar la configuración de un laboratorio (LAB-010 a LAB-023): eso lo hace el propio laboratorio. |
| LAB-R02 | **Titular del permiso protegido** (GEN-020) | Cambiar los contactos de rescate (LAB-013) y el límite de sesión (LAB-020). Lo de LAB-R03 solo si además tiene «configurar el laboratorio». | Nada de lo de otro laboratorio (GEN-004). |
| LAB-R03 | Personal con el permiso **«configurar el laboratorio»** | Cambiar el nombre, el logotipo y la zona horaria (LAB-011, LAB-012, LAB-014). | Cambiar los contactos de rescate ni el límite de sesión. |
| LAB-R04 | Resto del personal del laboratorio | Ver el nombre, el logotipo y la zona horaria de su laboratorio (decidido, D-LAB-10). | Cambiar nada de LAB. Ver los contactos de rescate (la base lo impone, §4) ni el límite de sesión (lo impone la API; no es dato sensible) (decidido, D-LAB-10). |
| LAB-R05 | Usuarios de los clientes del laboratorio (portal) | Ver el nombre y el logotipo del laboratorio con el que trabajan (decidido, D-LAB-10). | Cualquier otra cosa de LAB (decidido, D-LAB-10). Saber con qué otros laboratorios trabaja la misma cuenta (GEN-006). |

- **«Configurar el laboratorio»** es el permiso que en WL se llama `lab.configure` (MIN-ROL-017). De los 7 roles de
  partida lo traen **Administrador y Gerente**, como en WL (GEN-013, tabla 7.2.1 del minado de WL).
- Cambiar los contactos de rescate y el límite de sesión **es administrar los accesos**: por eso exige el permiso
  protegido y no un rol. Decidido (D-LAB-3); esas dos acciones se suman a GEN-052 y a GEN-039.

## 3. Requisitos

### 3.1 Alta de un laboratorio (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| LAB-001 | Solo el **operador de la plataforma** crea un laboratorio (GEN-008). Da su nombre, su zona horaria, sus contactos de rescate (LAB-013) y el correo de su dueño. **No hay registro abierto.** | Prueba de API: el operador crea un laboratorio; cualquier otra persona (personal de otro laboratorio, usuario del portal, sin sesión) recibe el rechazo de GEN-016 y no se crea nada. Prueba en la base: la cuenta de la aplicación no puede insertar en la tabla de laboratorios (ADR-0002, pieza 5). | GEN-008; ADR-0002 pieza 5; corrige WL MIN-AUT-008 |
| LAB-002 | Crear un laboratorio exige que el operador tenga el **segundo factor** pasado en esa sesión (GEN-038) y **reconfirmar su identidad** para esa acción (GEN-039). | Prueba: sin segundo factor, o sin reconfirmación, se rechaza y no se crea nada. | GEN-038; el alta entra en la lista de GEN-039 (decidido, D-LAB-1) |
| LAB-003 | El laboratorio nuevo nace con los **7 roles de partida editables** de GEN-013 (Administrador, Gerente, Producción, Ver finanzas, Recepción, Recepción y aprobación, y Contabilidad). Lo que trae cada uno lo fija la SPEC de ACC. | Prueba: un laboratorio recién creado tiene exactamente esos 7 roles, y ninguno trae el permiso protegido. | GEN-013 |
| LAB-004 | Al crearlo, el sistema manda al **dueño** una **invitación de un solo uso que vence a las 72 horas** (GEN-031). La respuesta al operador es **la misma exista o no ya una cuenta con ese correo** (GEN-006). | Prueba: la respuesta de crear un laboratorio con el correo de una cuenta existente y con uno nuevo es idéntica (mismo código y mismo contenido). | GEN-006, GEN-031; ADR-0002 pieza 6 |
| LAB-005 | Al aceptar la invitación, el dueño recibe el **permiso protegido** (GEN-020 a) **y el rol Administrador**. Si ya tenía cuenta, entra con ella y **su contraseña no cambia**. La cuenta de un **operador** no puede aceptarla. | Prueba: tras aceptar, el dueño tiene el permiso protegido y el rol Administrador en ese laboratorio y en ningún otro; aceptar con una cuenta existente no cambia su contraseña; aceptar con la cuenta de un operador falla (la base lo impone). | GEN-020 a; GEN-202 (mismo criterio que los dueños migrados); plan 5b. El rol Administrador: decidido (D-LAB-2) |
| LAB-006 | Si la invitación del dueño **vence o se pierde** antes de aceptarse, el operador puede **mandar una nueva**, con reconfirmación; la anterior deja de servir en ese momento. Solo se puede **mientras el laboratorio no tenga ningún titular**: con un titular, la operación se rechaza, y lo impone la función de la base. El reenvío va **al mismo correo**. Si el correo del dueño estaba mal, el operador lo puede **corregir**, con reconfirmación, solo en un laboratorio creado por alta y todavía **sin datos** (sin ninguna persona aceptada y sin más registros que los de su alta); al corregirlo se repite la comprobación (a) de LAB-013, y la corrección funciona como el reenvío de arriba: va una invitación nueva al correo corregido y la anterior deja de servir. En los laboratorios migrados lo fija la SPEC de MIG. Mientras nadie la acepte, el laboratorio **no tiene titular** (el único momento en que se permite) y nadie de él puede entrar. | Prueba: reenviar invalida la invitación anterior (usarla falla como un enlace vencido); con un titular ya activo, el reenvío se rechaza en la base; queda en la bitácora. Corregir el correo en un laboratorio con datos se rechaza; corregirlo a un correo de rescate se rechaza (LAB-013 a). | Decidido (D-LAB-4); el rechazo con titular cierra la condición 1 de Fable (ronda 1) |
| LAB-007 | El alta, cada invitación al dueño y su aceptación quedan en la **bitácora** del laboratorio, con el operador que lo hizo (GEN-120). Si la bitácora no se puede guardar, el alta **no se hace**. | Prueba: con la bitácora fallando, no queda ningún laboratorio a medias. | GEN-120; GEN-122 (el alta es acción crítica, D-LAB-1) |

### 3.2 Datos y configuración del laboratorio (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| LAB-010 | Cada laboratorio **solo ve su propia fila** de datos. El personal consulta y cambia «su laboratorio» **sin identificador en la dirección**: el laboratorio sale de la sesión (GEN-003). Toda operación que sí reciba un identificador de laboratorio responde **«no encontrado»** para uno ajeno, igual que para uno que no existe (GEN-004). | Prueba de aislamiento contra base real (plantilla de `pruebas/plantillas/`): desde A, cero filas de B en la base; toda ruta con identificador responde 404 para B. | GEN-004, GEN-104; ADR-0002 (tablas globales) |
| LAB-011 | **Nombre** del laboratorio: obligatorio. **No tiene que ser único** en el sistema: dos laboratorios pueden llamarse igual, y el sistema nunca dice si un nombre ya existe. | Prueba: crear dos laboratorios con el mismo nombre funciona. | GEN-004 (un rechazo por duplicado revelaría que otro laboratorio existe); ADR-0002 (reglas de `UNIQUE`) |
| LAB-012 | **Logotipo**: opcional. Se sirve **solo con sesión** de ese laboratorio; no hay ruta pública. | Prueba de API: subirlo, cambiarlo y quitarlo; sin sesión, 401. Tipos y tamaño máximo: los fija la SPEC de ARC. | WL capacidad 13. Sin ruta pública: decidido (D-LAB-10) |
| LAB-013 | **Contactos de rescate**: un correo y un teléfono del laboratorio, obligatorios en el alta. Sirven para avisar del rescate del permiso protegido cuando no hay otros titulares (GEN-051), y por eso el correo **nunca puede ser el de la cuenta de un titular** de ese laboratorio. Se comprueba en **cada momento** en que podría coincidir: (a) en el alta, contra el correo del dueño invitado; (b) al aceptar la invitación del dueño y al dar el permiso protegido a alguien, contra el correo de esa cuenta; (c) al cambiar los contactos, contra los correos de todos los titulares; (d) si existe el cambio de correo de una cuenta, contra los contactos de rescate de los laboratorios donde es titular. La comparación ignora en el correo de la cuenta y en el de rescate la parte entre `+` y `@` (`ana+rescate@…` cuenta como `ana@…`); la pantalla avisa que otros proveedores tienen alias que el sistema no puede reconocer. Si coincide, se rechaza. Como la cuenta de la aplicación no lee correos (ADR-0002), la comparación la hace una función de la lista cerrada. | Una prueba por cada momento (a) a (d): en todos, la coincidencia se rechaza y no cambia nada; también con un alias con `+`. | GEN-051 («distintos de la cuenta perdida»; caso de Fable, ronda 1: con el mismo correo, quien tome el buzón frena el rescate). Compararlo con todos los titulares y no solo con el dueño: decidido (D-LAB-5); los alias con `+`: decidido (D-LAB-13) |
| LAB-014 | **Zona horaria**: la da el operador en el alta y sin ella el alta se rechaza. Todo lo que dependa de «la fecha del laboratorio» (vencimientos de día, reportes por día) la usa. Debe ser una zona válida de la base de zonas horarias estándar. Los laboratorios que vienen de WL la traen de la migración (SPEC de MIG), igual que sus contactos de rescate. | Prueba: una zona inválida se rechaza (422); un alta sin zona se rechaza. | WL `tz.ts` (capacidad 13); LID MIN-TEN-010 (sin zona válida no arranca); GEN-200 (los de WL nacen por migración) |
| LAB-015 | Cambiar el nombre, el logotipo o la zona horaria exige **«configurar el laboratorio»**. Cambiar los contactos de rescate exige el **permiso protegido** y **reconfirmación** (GEN-039). | Prueba de API por cada campo: 403 sin el permiso; contactos sin reconfirmación, rechazados. | MIN-ROL-017; la exigencia sobre contactos: decidido (D-LAB-3) |
| LAB-016 | Todo cambio de datos o de configuración del laboratorio queda en la **bitácora**. Los contactos de rescate (datos personales posibles) se registran como «cambió», **sin el valor anterior ni el nuevo**; el nombre, la zona horaria y el límite de sesión, con los dos valores; el logotipo, como «cambió». Cambiar los contactos de rescate **avisa a los titulares** del permiso protegido **y a los contactos anteriores**. | Prueba: cada cambio deja su fila en la bitácora; ninguna fila trae un correo ni un teléfono; el cambio de contactos genera los dos avisos. | GEN-120 solo pide las acciones de seguridad y de dinero: bitacorear todo cambio y la forma de cada uno: decidido (D-LAB-11), alineado con AUD-005; los avisos: decidido (D-LAB-3) |

### 3.3 Límite de sesión del laboratorio (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| LAB-020 | Cada laboratorio puede fijar un límite de sesión **más estricto** que el de la plataforma (30 minutos sin uso y 12 horas como máximo, GEN-037): un tiempo sin uso menor y una duración máxima menor. **Nunca más laxo** y **nunca menor que el mínimo** de LAB-022. Sin configurarlo, vale el de la plataforma. Los dos límites (sin uso y máximo) los **impone la base en cada consulta**, como el de la plataforma. | Prueba: un valor mayor que el de la plataforma o menor que el mínimo se rechaza (422); con el límite fijado, una sesión en ese laboratorio vence según él, comprobado en la base. | GEN-037; ADR-0005. **Dependencia:** ADR-0002 solo fija que el vencimiento no pasa del límite más estricto del laboratorio; el límite **sin uso** propio del laboratorio exige ajustar en P3 el disparador de `sesiones` y `tocar_sesion` (sección 7, «Disparador») |
| LAB-021 | El límite nuevo vale para **todas** las sesiones del laboratorio, también las abiertas, **desde su siguiente petición**. Así, si un laboratorio sospecha de una sesión robada, endurecer el límite la corta. | Prueba en la base: una sesión abierta antes del cambio se acorta en su siguiente consulta. | ADR-0002 (el vencimiento nunca pasa del límite más estricto del laboratorio) y su prueba de concepto (el disparador recalcula el vencimiento en cada cambio de la sesión, `esquema.sql`). Que también lo haga con el límite sin uso es la dependencia de LAB-020. Corrige la versión 0.1, que contradecía ese ADR (Fable, ronda 1, B1) |
| LAB-022 | Hay un **valor mínimo** para cada límite, para que nadie (ni quien tome la sesión de un titular) deje al laboratorio sin poder entrar. El mínimo es **10 minutos sin uso y 1 hora como máximo** (decidido, D-LAB-7). Con ese mínimo, un titular siempre puede entrar a corregir un límite mal puesto. | Prueba: 0, un valor negativo o uno menor que el mínimo se rechazan (422). | Caso de Fable, ronda 1 (B3): con 0 segundos ninguna sesión sobrevive y nadie lo puede revertir. El valor lo fijó David (D-LAB-7) |
| LAB-023 | Cambiar el límite exige el **permiso protegido** y **reconfirmación** (GEN-039), y queda en la bitácora. | Prueba: 403 sin el permiso protegido; sin reconfirmación, rechazado. | Decidido (D-LAB-3) |

### 3.4 Estados del laboratorio (pendiente; ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| LAB-030 | **Pendiente (GEN-005).** Qué estados tiene un laboratorio, qué los cambia, si su gente puede entrar y si puede escribir o solo leer en cada uno, y qué mensaje ve cada usuario. **Mientras no se decida, no se construye ningún estado:** todo laboratorio creado opera normalmente. | — | GEN-005. Material para decidir: WL tiene `trial`, `active`, `read_only`, `suspended`, `inactive` y `archived` (MIN-TEN-012, MIN-TEN-015, MIN-TEN-016; su incoherencia con `archived` en D12), y los cambios por la suscripción van en SUS (MIN-TEN-013). |

### 3.5 Exportación de los datos de un laboratorio (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| LAB-040 | Un laboratorio puede **descargar todos sus datos**. La pide **un titular del permiso protegido, con reconfirmación** (decidido, D-LAB-8). | — | WL capacidad 13 (`lab-export*`) |
| LAB-041 | Si la descarga se entrega con un **enlace que no pide sesión**, ese enlace: se puede **revocar**; deja **rastro de cada uso**; deja de servir al **cerrar sesión en todos lados** o **cambiar la contraseña** quien lo pidió, y también si **pierde el permiso con el que lo pidió o es dado de baja** en ese laboratorio (decidido, D-LAB-12); y **vence a las 24 horas**. El enlace nunca lleva el laboratorio a la vista y nunca sirve como credencial de sesión, ni al revés. | Prueba: enlace revocado, vencido, tras cambiar la contraseña, o con quien lo pidió dado de baja o sin el permiso → no descarga; cada descarga queda en la bitácora. | GEN-105, GEN-106; corrige WL R13 y MIN-TEN-020 (15 días, sin revocación ni rastro) |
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
- **Laboratorio** (tabla global de ADR-0002; la raíz): identificador, nombre, logotipo, zona horaria, límite de sesión
  (sin uso y máximo; vacíos = el de la plataforma), fecha de alta y operador que lo creó. En la ola 1b, el estado
  (LAB-030).
- **Contactos de rescate:** correo y teléfono. **La cuenta de la aplicación no los lee ni los cambia directo:** van
  fuera de la fila que ella puede leer, y se leen y cambian solo por funciones de la lista cerrada que exigen el
  permiso protegido, el modo normal y el sello de la reconfirmación (plan A3), con prueba en SQL. Así una consulta
  descuidada o una inyección desde la sesión de cualquier persona del laboratorio, incluido un usuario del portal, no
  los alcanza (condición 3 de Fable, ronda 1).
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
| Datos inválidos: zona horaria, límite más laxo que el de la plataforma o menor que el mínimo, contactos que faltan o repiten el correo de un titular | 422, con el campo que falla |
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

David decidió el 2026-12-10 (columna «Decidido»): acepta todas las propuestas y fija D-LAB-7 en 10 minutos sin uso y
1 hora como máximo. Lo que dice «pendiente» sigue pendiente.

| ID | Decisión | Decidido (David, 2026-12-10) | Afecta |
|---|---|---|---|
| D-LAB-1 | ¿Crear un laboratorio entra en la lista de acciones con reconfirmación (GEN-039)? | Sí | LAB-002, LAB-007 |
| D-LAB-2 | ¿El dueño recibe también el **rol Administrador** al aceptar? Sin un rol no puede trabajar, y nadie cambia sus propios roles (GEN-019): solo tendría el permiso protegido hasta que otro titular le dé un rol, y al principio no hay otro | Sí, como los dueños migrados (GEN-202) | LAB-005 |
| D-LAB-3 | ¿Cambiar los contactos de rescate y el límite de sesión exige el **permiso protegido** y reconfirmación (y el de contactos, aviso a los titulares y a los contactos anteriores)? Quien controle los contactos puede callar el aviso de un rescate (GEN-051) | Sí; se suman a GEN-052 | LAB-015, LAB-016, LAB-023 |
| D-LAB-4 | Si la invitación del dueño vence sin usarse, ¿el operador puede mandar otra (solo sin titular, al mismo correo)? Y si el correo del dueño estaba mal, ¿se puede corregir? | Sí al reenvío. Corregir el correo: solo en un laboratorio creado por alta y todavía sin datos (sin ninguna persona aceptada y sin más registros que los de su alta), con reconfirmación y repitiendo la comprobación (a) de LAB-013; en los migrados lo fija la SPEC de MIG | LAB-006 |
| D-LAB-5 | El correo de rescate, ¿distinto del de **todos** los titulares, o solo del dueño? | De todos | LAB-013 |
| D-LAB-6 | No existe: el número quedó libre en la versión 0.1 | — | — |
| D-LAB-7 | Valor **mínimo** del límite de sesión del laboratorio | 10 minutos sin uso y 1 hora como máximo; el límite entra en la ola 1a | LAB-020 a LAB-023 |
| D-LAB-8 | Exportación: quién la pide, qué incluye y en qué formato | Un titular con reconfirmación; qué incluye y el formato, pendientes para la ola 1b | LAB-040, LAB-042 (ola 1b) |
| D-LAB-9 | Baja y purga: quién, plazos de gracia y de conservación, exportación previa | Pendiente (GEN-160) | LAB-051 (ola 1b) |
| D-LAB-10 | **Quién ve qué** de LAB: el personal ve nombre, logotipo y zona horaria; el portal, nombre y logotipo; solo los titulares ven contactos de rescate y límite de sesión; el logotipo solo con sesión | Sí | LAB-R04, LAB-R05, LAB-012 |
| D-LAB-11 | ¿Todo cambio de datos del laboratorio va a la bitácora, con los contactos de rescate sin sus valores? | Sí (lo mismo va en la SPEC de AUD, en su PR) | LAB-016 |
| D-LAB-12 | ¿El enlace de exportación muere también cuando quien lo pidió pierde el permiso o es dado de baja? | Sí | LAB-041 (ola 1b) |
| Disparador | El límite **sin uso** propio del laboratorio y el recorte de las sesiones abiertas exigen que el disparador de `sesiones` y `tocar_sesion` lean el límite del laboratorio. Se hace en P3 como ajuste de implementación de ADR-0002; si contradice el ADR, se detiene y se propone uno nuevo | — | LAB-020, LAB-021 |
| D-LAB-13 | Correo de rescate con un alias del correo de un titular (`ana+rescate@…`): ¿se rechaza también? | Sí, comparando sin la parte después de `+`; se avisa que otros proveedores tienen alias que el sistema no puede reconocer | LAB-013 |
| GEN-005 | Estados del laboratorio | Pendiente; ola 1b con SUS y ADM | LAB-030 |
| ADR-0006 | Restaurar un solo laboratorio: reemplazar o combinar, y tablas globales | Pendiente | LAB-060 |
| Teléfono | ¿Por qué medio se avisa al teléfono de rescate (llamada o mensaje)? Lo resuelve la SPEC de NOT con su proveedor | — | Aviso de GEN-051 (no bloquea la ola 1a) |

## 8. Cambios a la SPEC general
Este PR cambia la fila de LAB en la tabla de la sección 5 y, con D-LAB-1 y D-LAB-3 ya decididos, agrega a la lista de
GEN-039 el alta de un laboratorio y el cambio de sus contactos de rescate o de su límite de sesión, y a GEN-052 esas
dos últimas acciones. GEN-039 y GEN-052 también cambian en el PR de ACC (D9): ese PR se rebasa sobre este.

## 8b. Condiciones de la auditoría Fable (ronda 2, se cumplen al implementar)
1. **El límite de sesión lo impone la base (P3, P7):** la cuenta de la aplicación no cambia directo las columnas del
   límite; el cambio va por una función que exige el permiso protegido y consume el sello (plan A3), y el mínimo de
   LAB-022 va también como restricción de la tabla, no solo como 422 de la API.
2. **LAB-013 se cruza con ACC:** el momento (b) vive en la operación de dar el permiso protegido (ACC-047), que debe
   citarlo y traer su prueba. La SPEC de MIG aplica la misma comprobación a los contactos de los laboratorios migrados.
3. **LAB-041 (ola 1b):** su criterio incluye «dado de baja o sin el permiso → no descarga».

## 8c. Condiciones de `revisor-seguridad` (ronda 1, se cumplen al implementar)
1. **Avisos a los contactos de rescate:** el envío (LAB-016, GEN-051) lo hace una función de la lista cerrada
   (`labden_plataforma` o NOT), nunca la cuenta de la aplicación; el valor anterior se retiene solo lo necesario para
   avisar y no se registra.
2. **Comparación de correos en LAB-013:** se recortan espacios y se comparan en minúsculas y en una forma Unicode
   normalizada, con una prueba por variante. Los alias con `+` se tratan como dice LAB-013 (D-LAB-13).
3. **Escritura de nombre, logotipo y zona horaria:** permiso de cambio solo sobre esas columnas para la cuenta de la
   aplicación, con política que exige el laboratorio de la sesión y el modo normal; nunca permiso de cambio sobre la
   fila completa.
4. **Logotipo (LAB-012):** la SPEC de ARC excluye SVG para el logotipo, o lo sirve como descarga, con `nosniff` y una
   política de contenido restrictiva; el nombre del archivo guardado nunca viene del usuario.
5. **LAB-021:** la prueba incluye una petición que no pasa por `tocar_sesion`; la función que valida la sesión lee el
   límite del laboratorio en cada consulta.

## 9. Registro de cambios
- 0.1 (2026-12-10): versión inicial.
- 0.2 (2026-12-10): corregida tras la ronda 1 de `revisor-spec` y de `auditor-fable` (RECHAZADO):
  - LAB-021 ya no contradice ADR-0002: el límite nuevo corta también las sesiones abiertas (B1);
  - LAB-013 comprueba el correo de rescate en el alta, al aceptar, al dar el permiso protegido, al cambiar los
    contactos y al cambiar el correo de una cuenta (B2);
  - el límite de sesión tiene un mínimo propuesto, pide reconfirmación y sale de la ola 1a si David no fija el mínimo
    (B3);
  - quién ve qué y qué va a la bitácora quedan como propuestas D-LAB-10 y D-LAB-11 (revisor, importante 1);
  - reenvío de la invitación del dueño solo sin titular, impuesto por la base; el operador no acepta la invitación;
    contactos fuera del alcance directo de la cuenta de la aplicación; el enlace de exportación muere con la baja de
    quien lo pidió; aviso a los contactos anteriores; «mi laboratorio» sin identificador; logotipo solo con sesión;
    dependencias explicadas; sin «sin valor de fábrica» en la zona horaria.
- 0.2, ronda 2 (2026-12-10): `revisor-spec` sin importantes; `auditor-fable` **APROBADO CON CONDICIONES** (sección
  8b). Detalles menores corregidos sin otra ronda: dependencia del disparador declarada (LAB-020, LAB-021), LAB-041
  marcado como propuesta (D-LAB-12) con su criterio, cita a AUD-005 quitada, cabecera alineada con el plan (una SPEC
  por PR), LAB-R01 hasta LAB-023, «sin datos» definido en D-LAB-4, error del mínimo en la tabla de errores y LAB-R04
  aclarado.
- 0.2, seguridad (2026-12-10): `revisor-seguridad` ronda 1 sin importantes; sus 5 detalles menores van como
  condiciones en la sección 8c y D-LAB-13.
- 0.3 (2026-12-10): **aprobada por David**, con sus decisiones (sección 7): acepta todas las propuestas y fija D-LAB-7
  (10 minutos sin uso y 1 hora como máximo), así que el límite de sesión entra en la ola 1a. Cambia el texto de LAB-006
  (corregir el correo del dueño, D-LAB-4), LAB-013 (alias con `+`, D-LAB-13), LAB-022 (mínimo fijo) y LAB-040 (quién
  pide la exportación, D-LAB-8), y de GEN-039 y GEN-052 (sección 8).
