# SPEC — Módulo Notificaciones (prefijo NOT)

- **Versión:** 0.1 (borrador del carril C; **no aprobada**) · **Fecha:** 2026-12-13 · **Depende de:** ACC (personas,
  permisos y correos de la cuenta), LAB (el laboratorio y sus contactos de rescate) y AUD (bitácora). MEN depende de
  este módulo; ORD, COB, PRO, SUS y ADM le agregarán sus avisos.
- **Fuentes:**
  - SPEC general (GEN-003, GEN-006, GEN-014, GEN-017, GEN-031, GEN-033, GEN-036, GEN-051, GEN-101, GEN-110, GEN-111,
    GEN-130, GEN-131); SPEC de ACC (ACC-032, ACC-033, ACC-036, ACC-041, ACC-044, ACC-050, ACC-057, ACC-070; D-ACC-24,
    D-ACC-28); SPEC de LAB (LAB-004, LAB-013, LAB-016, sección 7 «Teléfono», sección 8c punto 1); SPEC de AUD
    (AUD-002, AUD-005, AUD-023, AUD-036); ADR-0002 (la aplicación no lee correos de cuentas), ADR-0004 (sin SMS como
    segundo factor) y ADR-0008 (forma de los enlaces por correo); plan de los cimientos (D7: puerto de envío con una
    implementación local falsa; el proveedor real se decide en el plan de despliegue).
  - **Minado del 2026-12-13** (`docs/specs/minado/notificaciones-2026-12-13.md`): Web-LABDEN (WL) leído en
    `origin/main` `4c0a32d`, y LID leído en `dev` `b6836c7c`. Los códigos `MIN-NOT-nnn`, `MIN-NOT-Lnn` y `R n` remiten
    a ese informe. De LID solo se toman mecanismos genéricos.
- **Convenciones:** las de la SPEC general, más tres marcas propias de este borrador:
  - **«Propuesta (D-NOT-n)»**: ninguna decisión lo dice todavía; se propone y **David lo decide** (sección 7). Lo que
    hace WL es evidencia, no decisión.
  - **«Lectura por confirmar»**: interpretación del agente sobre una regla ya escrita; no es decisión de David.
  - **«Pendiente»**: no se construye hasta que se decida.

**Estado de los requisitos:** todo este borrador está **por validar**. Solo cuentan como decididas las reglas que ya
están en la SPEC general o en una SPEC aprobada, y se citan con su ID.

## 1. Objetivo
El módulo NOT es el **servicio común de avisos**: hace llegar a las personas lo que el sistema tiene que decirles, por
tres canales posibles: **dentro del sistema** (la campanita), **por correo** y **al dispositivo** (push). NOT fija las
reglas comunes: a quién le llega un aviso, qué puede llevar, qué pasa si no se puede entregar y cómo se frena el abuso.

**Cada módulo decide sus propios avisos** (qué hecho avisa y a quién) en su SPEC y los agrega al catálogo. Esta SPEC
solo lista los que ya piden las SPEC aprobadas (sección 3.3).

**Relación con los cimientos:** los correos de la cuenta (invitaciones, recuperación, segundo factor) ya se construyen
en los cimientos, sobre el puerto de envío del plan (D7). Esta SPEC no los reescribe: junta en un solo lugar las reglas
que deben cumplir. Si el código de los cimientos difiere de algo de aquí, es una discrepancia SPEC–código y la decide
David (`AGENTS.md` §3).

**Qué corrige de Web-LABDEN** (no se hereda): avisos que no guardan su laboratorio (R1); correos rechazados que
cuentan como enviados, y avisos que se pierden sin rastro (R2, R10); personas dadas de baja que siguen recibiendo
avisos (R3, R4); el nombre del paciente, importes y texto libre viajando en correos y push (R4, R5, R7); el correo de
la persona en la dirección de los enlaces (R13); y la falta de topes (R8, R11, R14).

**Qué entra en la ola 1a:**
- las reglas comunes (NOT-001 a NOT-008) y la entrega confiable (NOT-010 a NOT-017);
- el correo y los correos que ya piden LAB y ACC (NOT-020 a NOT-024);
- los avisos dentro del sistema, como mecanismo (NOT-030 a NOT-037); sus primeros tipos llegan con ORD y MEN.

**Qué no entra en la ola 1a** (se escribe para no perderlo):
- push, según lo que decida David (NOT-040 a NOT-044);
- las preferencias de avisos (NOT-050), si se aprueban;
- el aviso al teléfono de rescate (NOT-060) y los avisos del rescate y del acompañamiento: ola 1b, con ADM;
- los avisos de cobro del servicio y del ciclo de vida del laboratorio: SUS y LAB, ola 1b (NOT-016 les aplica);
- los avisos del asistente de soporte: SOP, ola 2.

## 2. Usuarios y permisos
| ID | Rol | Puede | No puede |
|---|---|---|---|
| NOT-R01 | Toda persona con sesión en un laboratorio (personal o portal) | Ver **sus** avisos de ese laboratorio y marcarlos como leídos (NOT-030 a NOT-032). | Ver los avisos de otra persona, ni los suyos de otro laboratorio (GEN-006). |
| NOT-R02 | Toda persona | Recibir en su correo los avisos de su cuenta y los que le tocan en cada laboratorio. | Elegir a qué dirección llegan: siempre van al correo de su cuenta. |
| NOT-R03 | Quien origina un hecho | Nada sobre el aviso: lo arma y lo dirige el servidor. | Escribir el destinatario, la dirección ni el canal. |
| NOT-R04 | Operador de la plataforma | Ver el estado de los envíos (entregado, fallido) sin su contenido ni sus direcciones (NOT-013); lo demás, lo que fije ADM (ola 1b). | Ver los avisos de las personas de un laboratorio. En modo acompañamiento: **pendiente** (SPEC general §7). |

NOT no agrega permisos en la ola 1a. Si David aprueba que el laboratorio configure sus avisos (D-NOT-04), eso traería un
permiso propio.

## 3. Requisitos

### 3.1 Reglas comunes (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| NOT-001 | Hay un **catálogo cerrado de tipos de aviso**. Cada tipo dice: qué hecho lo dispara, **a quién** le llega, por **qué canales**, qué datos puede llevar y si lleva un enlace. Un aviso de un tipo que no está en el catálogo **no se puede mandar**. Cada módulo agrega sus tipos en su propio PR, con su prueba. | Prueba: pedir un aviso de un tipo desconocido falla. Revisión: cada tipo del catálogo tiene su prueba. | LID MIN-NOT-L01; AUD-023 (mismo criterio en la bitácora) |
| NOT-002 | Cada aviso **pertenece a un solo laboratorio** y guarda su `laboratorio_id`; la base impide verlo desde otro. Los avisos que no son de ningún laboratorio (recuperar la contraseña, el segundo factor) son **avisos de la cuenta**: van solo al correo de la persona y ningún laboratorio los ve. | Prueba de aislamiento contra base real: desde A, cero avisos de B. Un aviso de la cuenta no aparece en la lista de avisos de ningún laboratorio. | GEN-002, GEN-101, GEN-104; AUD-002 (misma división en la bitácora); corrige WL R1 y R15 |
| NOT-003 | **Un laboratorio nunca se entera de otro por un aviso** (GEN-006): quien trabaja con varios laboratorios ve, en cada sesión, solo los avisos de **ese** laboratorio; y el texto de un aviso nunca menciona los otros laboratorios de la persona. | Prueba: una persona con avisos en A y en B, con sesión en A, solo recibe los de A en la lista y en el contador; el aviso de ACC-057 no menciona otros laboratorios. | GEN-006; ACC-057; corrige WL R1 |
| NOT-004 | El **destinatario** lo decide el servidor a partir del tipo de aviso y del hecho: una persona concreta, quienes tengan cierto permiso, los titulares del permiso protegido o los contactos de rescate. **Nunca** sale de lo que manda el navegador. Quien pide un envío **nunca da la dirección de correo**: da a quién va, y la dirección la resuelve la parte del sistema que sí puede leerla. | Prueba: ninguna operación de la API acepta una dirección ni un destinatario para un aviso. Prueba en la base: la cuenta de la aplicación no puede leer el correo de una cuenta ni los contactos de rescate para armar un envío. | GEN-003; ADR-0002 (la aplicación no lee correos); LAB sección 8c punto 1 (el envío a los contactos de rescate lo hace una función de la lista cerrada) |
| NOT-005 | El destinatario se comprueba **en el momento de enviar**: quien ya no tiene relación activa con el laboratorio, o ya no tiene el permiso que le daba el aviso, **no lo recibe**. Excepción: los tipos que el catálogo marca para llegar a quien ya no está activo (el aviso mínimo de D-ACC-28 y el aviso a los contactos anteriores de LAB-016). | Prueba: se registra un aviso para un permiso, se da de baja a una de las personas y se envía: esa persona no lo recibe por ningún canal. | GEN-014; corrige WL R3 (responsables de estación y dentistas suspendidos siguen recibiendo) |
| NOT-006 | **Qué no lleva nunca un aviso fuera del sistema** (correo o push): contraseñas ni códigos; datos de pacientes; y texto libre escrito por una persona. **Propuesta (D-NOT-03):** tampoco importes ni el nombre del paciente, tampoco en el correo al dentista: llevan el folio y el detalle se ve dentro del sistema. | Revisión del catálogo y prueba por tipo: el correo y el push generados no contienen el nombre del paciente, importes ni el texto libre del hecho. | GEN-130, GEN-131; corrige WL R4, R5 y R7. Que no lleven contraseñas: ACC-040 |
| NOT-007 | Un **enlace con una llave de un solo uso** dentro de un correo (invitación, recuperación, segundo factor) lleva la llave donde no llega al servidor ni a los registros, y **nunca lleva el correo de la persona** en la dirección. Abrir el enlace no lo gasta: se gasta cuando la persona confirma. | Prueba: la dirección del enlace no contiene el correo; un lector de correo que abre el enlace solo no lo consume. | ADR-0008 (enlaces por correo); GEN-130; corrige WL R13 |
| NOT-008 | Los **registros técnicos** del envío no llevan direcciones de correo, el texto del aviso ni la dirección de entrega de un dispositivo. | Prueba: tras un envío fallido, el registro no contiene la dirección ni el texto. | GEN-130; corrige WL R12 (WL enmascara la dirección pero deja el dominio y registra el error completo) |

### 3.2 Entrega confiable y frenos (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| NOT-010 | El aviso **se anota en la misma operación** que el hecho que lo origina: si el hecho no ocurre, no hay aviso; si ocurre, el aviso queda anotado y **no se puede perder** aunque el servidor se reinicie. **Propuesta (D-NOT-06):** si el aviso no se puede anotar, el hecho tampoco ocurre, como con la bitácora (AUD-011). | Prueba: con el guardado del aviso fallando, la acción se revierte; con el servidor reiniciado entre la acción y el envío, el aviso sale después. | LID MIN-NOT-L04; corrige WL R10 (avisos que se pierden sin rastro). WL hace lo contrario: el fallo del aviso nunca tumba la acción (MIN-NOT-002) |
| NOT-011 | El **envío** (correo o push) ocurre después y aparte: si falla, **no deshace** el hecho, y **se reintenta** con un tope. Un envío cuenta como hecho **solo cuando el proveedor lo aceptó**; un rechazo del proveedor es un fallo, se anote como se anote. | Prueba con el envío falso: un rechazo deja el envío como fallido y se reintenta; nada queda marcado «enviado» sin la aceptación. | Corrige WL R2 (un correo rechazado cuenta como enviado, y las alertas se marcan enviadas aunque fallen); GEN-110 (si el aviso del acompañamiento no se puede entregar, la renovación sigue) |
| NOT-012 | Un enlace que vence (72 horas o 15 minutos) **no se manda después de vencido**: si el envío se atrasa más que su vigencia, se da por fallido. | Prueba: un envío de recuperación atrasado más de 15 minutos no sale. | GEN-031, GEN-036; lectura por confirmar |
| NOT-013 | Cada envío deja un **estado** (pendiente, entregado al proveedor, fallido) **sin su contenido ni su dirección**. Los envíos que fallan del todo generan una alerta para operación. **Propuesta (D-NOT-07):** además, quien mandó una invitación ve si no se pudo entregar. | Prueba: un envío que agota sus reintentos queda fallido y aparece en la alerta. | Corrige WL R2 y R10; WL solo lo hace en los correos de cobro (MIN-NOT-032) |
| NOT-014 | **Frenos.** Los frenos que ya fijan las SPEC se cumplen en la base, no solo en la red: como máximo **1 aviso cada 5 minutos por cuenta** en los de ACC-032, ACC-033, ACC-036 y ACC-057 (D-ACC-22, D-ACC-24); los enlaces de recuperación, con los topes de GEN-033 y ACC-041. Además, **dos hechos iguales a la vez no generan dos avisos**: la base lo impide. | Las pruebas de ACC-032, ACC-033, ACC-036, ACC-041 y ACC-057; más: dos peticiones simultáneas que generan el mismo aviso dejan uno solo. | GEN-033; ACC-032, ACC-033, ACC-036, ACC-041, ACC-057; corrige WL R14 (deduplicación que no resiste dos peticiones a la vez) |
| NOT-015 | **Propuesta (D-NOT-08):** cada laboratorio tiene un **tope diario de correos** que su actividad puede provocar, para que una cuenta comprometida o un error no mande correos sin límite. El valor está **pendiente**. Los avisos de seguridad de la cuenta no cuentan para ese tope. | Cuando se fije el valor: el correo que pasa el tope no sale y queda una alerta. | Corrige WL R8 y R11 (escalaciones y correos de orden sin tope). ACC-041 ya fija uno para los enlaces de recuperación (20 al día) |
| NOT-016 | Los avisos **por plazo** (por ejemplo «faltan 3 días») salen **una sola vez por plazo**, se marcan como enviados solo si se enviaron (NOT-011), y si la tarea se atrasó sale **solo el que corresponde** al plazo real, no todos los atrasados juntos. *(Aplica desde la ola 1b.)* | Prueba (ola 1b): con la tarea atrasada varios días, sale un solo aviso. | Corrige WL R9 y R2; WL MIN-NOT-033 |
| NOT-017 | Fuera de producción **ningún aviso llega a una persona real**: en local se usa un envío falso que guarda el mensaje y nunca lo registra; en staging solo se envía a direcciones de una lista permitida, y sin lista no sale nada. | Prueba: en el ambiente de pruebas, un correo a una dirección fuera de la lista no sale. | Plan de los cimientos, D7; WL MIN-NOT-037 |

### 3.3 Correo (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| NOT-020 | Los correos a una persona van **siempre al correo de su cuenta**; los de una invitación, al correo de la invitación; los del laboratorio como tal, a sus contactos de rescate. No hay otra dirección. | Revisión del catálogo: cada tipo de correo usa una de esas tres. | ACC-001, ACC-041 («solo a la dirección de la cuenta»), ACC-050, LAB-013 |
| NOT-021 | **Correos que ya piden las SPEC aprobadas** (ola 1a). Cada uno es un tipo del catálogo: (1) invitación al dueño de un laboratorio (LAB-004, LAB-006); (2) invitación al personal (ACC-050) y al portal (ACC-070), y su reenvío (ACC-052); (3) enlace de recuperación de contraseña, pedido por la persona (GEN-036) o mandado por un titular (ACC-041); (4) enlace para la primera alta del segundo factor (ACC-036); (5) aviso de que se creó una solicitud de reinicio del segundo factor, y de que se atendió (ACC-032); (6) enlace tras el reinicio (ACC-033); (7) aviso de que un titular cerró sus sesiones (ACC-057); (8) aviso de cambio de los contactos de rescate, a los titulares y a los contactos anteriores (LAB-016). | Una prueba por tipo, con el envío falso: sale a la dirección correcta, con el texto de su tipo, y cumple NOT-006 a NOT-008. | Las SPEC citadas en cada punto |
| NOT-022 | **Avisos que piden las SPEC aprobadas y llegan después:** el aviso a los titulares cuando el rol Administrador recibe solo un permiso nuevo (ACC-044) y el aviso mínimo, a quien ya no está activo, de que hubo un intento bloqueado (D-ACC-28); no se construyen hasta que un módulo agregue el primer permiso; el aviso del modo acompañamiento a quien administra los accesos (GEN-111, AUD-036; ola 1b, con ADM); y los avisos del rescate a los titulares y a los contactos de rescate (GEN-051; ola 1b). | — | ACC-044, GEN-051, GEN-111 |
| NOT-023 | El texto que escribió una persona (un nombre, el nombre de un laboratorio) se **escapa** antes de entrar a un correo, y nunca puede cambiar el remitente ni el asunto. | Prueba: un nombre con etiquetas o saltos de línea sale como texto y no altera las cabeceras. | WL MIN-NOT-039 |
| NOT-024 | **Remitente y proveedor: pendiente (D-NOT-01).** Esta SPEC no elige proveedor. Lo que el elegido debe cumplir: dice sin ambigüedad si aceptó o rechazó cada envío (NOT-011); el dominio del remitente está autenticado; y se sabe cuánto tiempo guarda el contenido de los correos. **Propuesta (D-NOT-09):** el nombre visible del remitente es siempre el de la plataforma, no el de un laboratorio. | Cuando se decida: lo comprueba el plan de despliegue. | Plan de los cimientos, D7 (el proveedor real lo decide David en el plan de despliegue); WL usa un solo remitente y, en los correos de orden, pone como nombre visible el del laboratorio (informe, sección 3.2) |

### 3.4 Avisos dentro del sistema (mecanismo en la ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| NOT-030 | Cada persona ve la **lista de sus avisos** en el laboratorio de su sesión: del más nuevo al más viejo, por páginas, con la opción de ver solo los no leídos. | Prueba de API: la lista trae solo los suyos y de ese laboratorio; la paginación no repite ni salta avisos. | WL MIN-NOT-010; LID MIN-NOT-L11 |
| NOT-031 | La persona marca un aviso como **leído**, o **todos**. «Todos» son todos los suyos **en ese laboratorio**. Marcar uno que no es suyo, es de otro laboratorio o no existe responde **«no encontrado»**, igual en los tres casos. | Prueba: marcar todos en A no toca los de B; las tres respuestas de «no encontrado» son idénticas. | GEN-004; WL MIN-NOT-011; corrige WL MIN-NOT-012 (marca los de todos los laboratorios) |
| NOT-032 | El **contador** de avisos sin leer lo calcula el servidor, para ese laboratorio. Un mismo hecho cuenta una sola vez. | Prueba: un hecho que genera un aviso sube el contador en uno. | LID MIN-NOT-L11; corrige WL MIN-NOT-013 (un mensaje nuevo cuenta dos veces). Cómo se cuentan los mensajes de una orden lo fija la SPEC de MEN |
| NOT-033 | Un aviso dirigido **a quienes tienen un permiso** deja de verse para quien pierde ese permiso, y lo ve quien lo recibe después, mientras el aviso siga vigente. | Prueba: tras quitarle el permiso, la persona ya no ve ese aviso en su lista. | GEN-014; LID MIN-NOT-L05. Lectura por confirmar |
| NOT-034 | Un aviso que muestra **importes** solo llega a quien tiene permiso de ver importes (GEN-017). | Prueba: el mismo hecho genera aviso con importe solo para quien puede verlo. | GEN-017; WL MIN-NOT-005; LID MIN-NOT-L06 |
| NOT-035 | Quien origina el hecho **no recibe** su propio aviso. | Prueba: el autor no aparece entre los destinatarios. | WL MIN-NOT-003; LID MIN-NOT-L05 |
| NOT-036 | Un aviso nuevo **aparece sin recargar la página** en un tiempo corto. Cómo se logra lo fija el plan. | Prueba de pantalla: el aviso aparece dentro del tiempo fijado en la prueba. | WL MIN-NOT-040 (la pantalla pregunta cada 20 segundos). El tiempo es lectura por confirmar |
| NOT-037 | **Cuánto se conservan** los avisos y si hay historial de leídos: **pendiente (D-NOT-05)**. Mientras tanto no se borran. Qué hace con sus avisos un laboratorio que no está en estado normal: **pendiente** de GEN-005. | — | WL MIN-NOT-014, MIN-NOT-016 (WL no borra y no muestra historial); material: en WL un laboratorio en solo lectura sí lee y marca (MIN-NOT-043) |

### 3.5 Avisos al dispositivo (push) — pendiente de decisión
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| NOT-040 | **Si hay push y en qué ola: pendiente (D-NOT-02).** WL lo tiene: todo aviso dentro del sistema sale también como push a los dispositivos que la persona activó. | — | WL MIN-NOT-001, MIN-NOT-017 a MIN-NOT-027 |
| NOT-041 | Si se aprueba: el push lleva **un texto corto y fijo por tipo**, sin importes, sin datos de pacientes y sin texto libre; el detalle se ve al abrir el sistema. | Prueba por tipo: el mensaje no contiene importes ni texto del hecho. | NOT-006; corrige WL R4 y R7 |
| NOT-042 | Si se aprueba: la suscripción de un dispositivo **se borra en el servidor** cuando la persona cierra sesión (de cualquier forma), cambia o recupera su contraseña, o es suspendida o dada de baja; y no se envía a quien no pasa NOT-005. Si además se borra al vencer la sesión por tiempo: **pendiente** (D-NOT-02). | Prueba: tras cada uno de esos hechos, un aviso nuevo no llega al dispositivo. | Corrige WL R3 y R4 (la suscripción solo se quita al cerrar sesión con el botón) |
| NOT-043 | Si se aprueba: la dirección de entrega de un dispositivo solo puede ser de un servicio de push conocido; pertenece a una sola persona; cada persona tiene un máximo de dispositivos; y una dirección que el servicio da por vencida se borra. | Pruebas: una dirección arbitraria se rechaza; la de otra persona no se puede tomar. | WL MIN-NOT-020 a MIN-NOT-023 |
| NOT-044 | Si se aprueba: como un dispositivo es de la persona y no de un laboratorio, el push dice **de qué laboratorio** es el aviso solo a esa persona. Lectura por confirmar frente a GEN-006. | — | GEN-006; informe, propuesta 1 |

### 3.6 Preferencias — pendiente de decisión
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| NOT-050 | **Si la persona o el laboratorio pueden apagar avisos: pendiente (D-NOT-04).** En WL nadie puede: ni la persona elige tipos o canales, ni el laboratorio configura nada, ni el dentista puede dejar de recibir los correos de sus órdenes. En cualquier opción, **los avisos de seguridad no se pueden apagar** (propuesta). | — | WL MIN-NOT-028, MIN-NOT-029; LID MIN-NOT-L02, MIN-NOT-L03 (reglas por laboratorio y por tipo) |

### 3.7 Teléfono de rescate (ola 1b) — pendiente de decisión
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| NOT-060 | GEN-051 pide avisar del rescate **al correo y al teléfono** de contacto del laboratorio. **Por qué medio se avisa al teléfono: pendiente (D-NOT-10).** Ninguna fuente lo dice. No bloquea la ola 1a. | — | GEN-051; LAB sección 7, fila «Teléfono» («lo resuelve la SPEC de NOT con su proveedor»). ADR-0004 prohíbe el SMS como segundo factor, no como aviso |

### 3.8 Bitácora del módulo (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| NOT-070 | Los hechos que originan un aviso ya quedan en la bitácora por su propio módulo (ACC-080, LAB-016). NOT **no repite** esa entrada ni guarda en la bitácora el texto ni la dirección de un aviso. Lo que NOT guarda es el estado de cada envío (NOT-013). | Revisión: ningún tipo de acción de la bitácora contiene texto de avisos ni direcciones. | AUD-005 |

## 4. Datos
- **Aviso** (con `laboratorio_id`; seguridad por filas activada y forzada, `AGENTS.md` §4): identificador, tipo (del
  catálogo), a quién va (persona o permiso), el asunto al que se refiere (por ejemplo, una orden), cuándo, y por
  persona si lo leyó y cuándo. El texto sale del tipo y del asunto; no guarda texto libre.
- **Envío** (correo o push): tipo, estado (NOT-013), intentos y fechas. **No guarda** el contenido ni la dirección. Los
  envíos de avisos de la cuenta no tienen laboratorio y no los ve ningún laboratorio.
- **Suscripción de un dispositivo** (si se aprueba el push): persona, dirección de entrega y sus llaves, fechas.
- **Datos personales:** las direcciones de correo (viven en la cuenta, en la invitación o en los contactos de rescate,
  no en NOT) y las direcciones de entrega de los dispositivos. No van en registros técnicos (NOT-008).
- **Dinero:** ninguno propio; un aviso puede referirse a un importe, con la regla de NOT-034.
- **Para la migración** (SPEC de MIG): las tablas y campos de WL están en la sección 4 del informe de minado. Los
  avisos de WL no guardan laboratorio y solo se podría deducir en algunos; si se migran o se empieza de cero es
  decisión de David, dentro de la SPEC de MIG.

## 5. Casos de error
Forma de toda respuesta de error: `{ error: { codigo, mensaje } }` (`docs/reglas/estilo.md`, regla 11). Los códigos
exactos los fija la implementación y se anotan aquí en su PR.

| Caso | Respuesta |
|---|---|
| Sin sesión | 401 «Inicia sesión» |
| Aviso de otra persona, de otro laboratorio o inexistente | 404, igual en los tres casos |
| Filtros o página inválidos | 422 con el campo |
| Frenos de un aviso de seguridad (NOT-014) | La acción responde igual se mande o no el aviso (ACC-041) |
| El envío falla | La persona no ve un error por eso: la acción ya ocurrió; el envío se reintenta (NOT-011) |
| El aviso no se puede anotar | 500 sin detalles; la acción no ocurre (NOT-010, si se aprueba D-NOT-06) |

## 6. Fuera de alcance
- Qué hechos de las órdenes, los mensajes, los pagos y la producción avisan, y a quién: SPEC de ORD, MEN, COB y PRO.
  El informe de minado trae lo que hace WL (sección 3.1) como material para ellas.
- Los correos de cobro del servicio y del ciclo de vida del laboratorio: SPEC de SUS y de LAB, ola 1b.
- El enlace de descarga de los datos de un laboratorio dentro de un correo: SPEC de LAB (LAB-041); en WL es un hueco
  (R6).
- Los avisos del asistente de soporte: SPEC de SOP, ola 2.
- Los mensajes entre el laboratorio y el dentista dentro de una orden: SPEC de MEN.
- Las alertas técnicas para operación (errores, caídas): no son avisos a personas; van en el plan de despliegue.
- Cómo se implementa (cola, tarea de envío, forma de actualizar la pantalla): lo fija el plan o un ADR.
  **Esta SPEC no elige proveedor** (D-NOT-01, D-NOT-10).

## 7. Pendientes y decisiones para David
Ninguna lleva fila en `docs/PREGUNTAS-CLIENTE.md`, salvo que David diga que alguna va al cliente (SPEC general §7).
**Ninguna está decidida.** La columna «Recomendación» es del agente.

| ID | Decisión | Opciones | Riesgo | Recomendación del agente | Afecta |
|---|---|---|---|---|---|
| D-NOT-01 | **Proveedor de correo** (servicio pagado). Esta SPEC no lo elige | (a) el servicio de correo que usa hoy WL; (b) otro servicio de envío de correo | Lo que el elegido debe cumplir está en NOT-024. Con cualquiera, el contenido de los correos pasa por un tercero: por eso NOT-006 | Sin recomendación de producto: decidirlo en el plan de despliegue, como ya dice el plan de los cimientos (D7) | NOT-024 |
| D-NOT-02 | **Push** (avisos al dispositivo) | (a) no en la ola 1a; construirlo en la ola 1b, antes de migrar; (b) desde la ola 1a; (c) no tenerlo | (c): los usuarios de WL que hoy lo usan lo pierden al migrar. (b): más trabajo en el núcleo. En (a) y (b) hay que cumplir NOT-041 y NOT-042, y decidir si la suscripción se borra también al vencer la sesión (más seguro en equipos compartidos, pero la persona deja de recibir avisos en cuanto pasa 30 minutos sin usar el sistema) | **(a)**. Sobre el vencimiento: no borrarla al vencer por tiempo, porque NOT-041 ya deja el push sin datos sensibles | NOT-040 a NOT-044 |
| D-NOT-03 | **Datos en correos y push**: ¿el correo al dentista lleva el nombre del paciente, como en WL? ¿Un aviso fuera del sistema lleva importes? | (a) ni paciente ni importes: solo folio; (b) como WL: nombre del paciente en el correo e importes en el push; (c) lo elige cada laboratorio | (b): un correo mal dirigido o un teléfono a la vista revelan qué paciente tiene un trabajo dental (dato de salud) o cuánto debe alguien. (a): el dentista tiene que entrar al sistema para saber de qué paciente se trata. (c): más configuración y el riesgo queda del lado del laboratorio | **(a)**. Si David prefiere preguntarle a los clientes, va como pregunta al cliente | NOT-006, NOT-041 |
| D-NOT-04 | **Preferencias**: ¿quién puede apagar avisos? | (a) nadie, como WL; (b) cada persona elige qué avisos de operación recibe por correo (y por push); (c) además, el laboratorio configura qué avisos manda y a qué permiso (como LID) | (a): el dentista recibe correos que no puede detener. (b) y (c): alguien apaga un aviso que necesitaba. En todas, los avisos de seguridad no se apagan | **(b)**, cuando lleguen los avisos de órdenes (con ORD); (c) puede esperar | NOT-050 |
| D-NOT-05 | **Conservación** de los avisos dentro del sistema | (a) no se borran, como WL; (b) se borran los leídos después de un plazo; (c) se borran todos después de un plazo | (a): la tabla crece sin tope. (b) y (c): hay que fijar un plazo que ninguna fuente da | **(a)** por ahora, y decidirlo junto con la conservación de la bitácora (AUD-060) antes de migrar | NOT-037 |
| D-NOT-06 | Si el aviso **no se puede anotar**, ¿el hecho tampoco ocurre? | (a) sí, como la bitácora (AUD-011); (b) no: el hecho ocurre y el aviso se pierde, como en WL; (c) sí solo en los avisos de seguridad | (b): un cambio de contactos de rescate o un cierre de sesiones puede quedar sin su aviso, que es justo la defensa. (a): un fallo del módulo de avisos detiene también acciones de operación | **(a)**: anotar el aviso es una escritura en la misma base y la misma operación; si esa falla, lo normal es que falle todo | NOT-010 |
| D-NOT-07 | Cuando un correo **no se puede entregar** del todo, ¿quién se entera? | (a) solo operación (alerta); (b) además, quien mandó una invitación ve «no se pudo entregar» | (a): quien invitó espera sin saber que el correo estaba mal escrito. (b): hay que cuidar que el estado no revele si la cuenta existe (GEN-006): solo dice si el correo salió | **(b)** | NOT-013 |
| D-NOT-08 | **Tope diario de correos por laboratorio** | (a) sin tope general, solo los frenos de cada tipo; (b) con tope, y su valor | (a): un error o una cuenta comprometida manda correos sin límite a los dentistas del laboratorio, y puede dañar la reputación del remitente de todos. (b): un laboratorio muy activo puede toparse con él | **(b)**; el valor se propone cuando se conozca el volumen real, antes de migrar | NOT-015 |
| D-NOT-09 | **Nombre visible del remitente** | (a) siempre la plataforma; (b) el nombre del laboratorio en los correos de sus órdenes, como WL | (b): los nombres de laboratorio no son únicos (LAB-011) y los escribe el propio laboratorio: sirve para hacerse pasar por otro. (a): el dentista ve un remitente que quizá no reconoce | **(a)**, con el nombre del laboratorio dentro del correo | NOT-024 |
| D-NOT-10 | **Aviso al teléfono de rescate** (GEN-051; ola 1b) | (a) mensaje de texto; (b) llamada automática; (c) llamada hecha por el operador, con guion y registro; (d) mensajería | (a), (b) y (d): servicio pagado y un proveedor más que ve el teléfono. (c): depende de una persona, pero el rescate ya exige que el operador verifique la identidad por otro medio | **(c)** para empezar; no hay urgencia: el rescate es de la ola 1b | NOT-060 |

**Lecturas del agente por confirmar** (no son decisiones): un enlace vencido no se manda tarde (NOT-012); un aviso por
permiso deja de verse al perder el permiso (NOT-033); el tiempo en que aparece un aviso nuevo (NOT-036); el push dice
de qué laboratorio es (NOT-044); los avisos de seguridad no se pueden apagar (NOT-050).

## 8. Lo que este borrador pide a otros documentos (no los edita)
Va también en el cuerpo del PR, en «Para la sesión principal». Son propuestas.
- **SPEC general §5:** fila de NOT: hoy dice «Depende de: ACC»; se propone ACC, LAB y AUD, y estado «borrador
  (carril C)».
- **SPEC de LAB:** la fila «Teléfono» de su sección 7 queda como D-NOT-10.
- **SPEC de ORD, MEN, COB y PRO:** cada una decide qué avisos de WL (informe, sección 3.1) pasan a 2.0 y los agrega
  al catálogo (NOT-001). En especial: los correos de «orden aprobada» y «orden entregada» y el aviso de pago.
- **SPEC de MEN:** el contador de mensajes sin leer y su relación con el de avisos (NOT-032).
- **SPEC de LAB y SUS (ola 1b):** sus avisos por plazo siguen NOT-016; el enlace de descarga dentro de un correo sigue
  LAB-041.
- **Cimientos (P5, P6):** comprobar que los correos ya construidos cumplen NOT-007, NOT-008, NOT-011 y NOT-017; lo
  que difiera se le presenta a David como discrepancia.
- **SPEC de MIG:** usa la sección 4 del informe de minado.

## 9. Registro de cambios
- 0.1 (2026-12-13): borrador inicial del carril C, a partir del minado del 2026-12-13.
