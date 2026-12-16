# SPEC — Módulo Notificaciones (prefijo NOT)

- **Versión:** 1.1 (**la 1.0 la aprobó David el 2026-12-14**; la 1.1 aplica sus decisiones del 2026-12-15; escrita por el carril C) · **Fecha:** 2026-12-15 · **Depende de:** ACC (personas,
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
- **Convenciones:** las de la SPEC general, más cuatro marcas propias:
  - **«Decidido (D-NOT-n)»**: lo decidió David el 2026-12-14 (paquete D-NOT, sección 7.1). Lo que hace WL es
    evidencia, no decisión.
  - **«Propuesta»**: ninguna decisión lo dice todavía; se propone y **David lo decide**.
  - **«Lectura por confirmar»**: interpretación del agente sobre una regla ya escrita; no es decisión de David.
  - **«Pendiente»**: no se construye hasta que se decida.

**Estado de los requisitos:** David aprobó esta SPEC el 2026-12-14, con las decisiones de la sección 7.1. Las reglas
de otras SPEC que se citan con su ID **conservan el estado que tienen en su documento** (decidido, por validar o
pendiente): citarlas aquí no las vuelve decididas. Lo que sigue abierto va marcado como lectura por confirmar o
pendiente (sección 7.2) y no se construye hasta resolverse.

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
- las reglas comunes (NOT-001 a NOT-008) y la entrega confiable (NOT-010 a NOT-018, salvo NOT-016, que aplica desde
  la ola 1b);
- el correo y los correos que ya piden LAB y ACC (NOT-020 a NOT-024);
- los avisos dentro del sistema, como mecanismo (NOT-030 a NOT-037); sus primeros tipos llegan con ORD y MEN.

**Qué no entra en la ola 1a** (se escribe para no perderlo):
- push: se construye en la ola 1b, antes de migrar (NOT-040 a NOT-044; D-NOT-02);
- las preferencias de avisos (NOT-050; D-NOT-04), salvo la del correo de órdenes, que entra con ORD si esos correos
  llegan en la ola 1a;
- el aviso al teléfono de rescate (NOT-060) y los avisos del rescate y del acompañamiento: ola 1b, con ADM;
- los avisos de cobro del servicio y del ciclo de vida del laboratorio: SUS y LAB, ola 1b (NOT-016 les aplica);
- los avisos del asistente de soporte: SOP, ola 2.

## 2. Usuarios y permisos
| ID | Rol | Puede | No puede |
|---|---|---|---|
| NOT-R01 | Toda persona con sesión en un laboratorio (personal o portal) | Ver **sus** avisos de ese laboratorio y marcarlos como leídos (NOT-030 a NOT-032). | Ver los avisos de otra persona, ni los suyos de otro laboratorio (GEN-006). |
| NOT-R02 | Toda persona | Recibir en su correo los avisos de su cuenta y los que le tocan en cada laboratorio. | Elegir a qué dirección llegan: siempre van al correo de su cuenta. |
| NOT-R03 | Quien origina un hecho | Nada sobre el aviso: lo arma y lo dirige el servidor. Las únicas direcciones que escribe una persona son las que ya piden otras SPEC, dentro de la operación de su módulo: el correo de una invitación (ACC-050, ACC-070, LAB-004) y los contactos de rescate (LAB-013). | Elegir el destinatario, la dirección ni el canal de un aviso. |
| NOT-R04 | Operador de la plataforma | **Decidido (D-NOT-13):** de los envíos ve solo cifras agregadas. GEN-011 dice que fuera del modo acompañamiento solo ve datos de cuenta, cifras agregadas y la bitácora técnica; por eso ve **solo cifras agregadas** (cuántos envíos fallaron), nunca la lista de envíos de un laboratorio (NOT-013). Lo demás, lo que fije ADM (ola 1b). | Ver los avisos de las personas de un laboratorio, ni qué invitaciones o reinicios se mandaron en él. En modo acompañamiento: **pendiente** (SPEC general §7). |

NOT no agrega permisos en la ola 1a. Que el laboratorio configure sus avisos (opción (c) de D-NOT-04) no quedó
decidido; si llega, traería un permiso propio.

## 3. Requisitos

### 3.1 Reglas comunes (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| NOT-001 | Hay un **catálogo cerrado de tipos de aviso**. Cada tipo dice: qué hecho lo dispara, **a quién** le llega, por **qué canales**, qué datos puede llevar y si lleva un enlace. Un aviso de un tipo que no está en el catálogo **no se puede mandar**. Cada módulo agrega sus tipos en su propio PR, con su prueba. | Prueba: pedir un aviso de un tipo desconocido falla. Revisión: cada tipo del catálogo tiene su prueba. | LID MIN-NOT-L01; AUD-023 (mismo criterio en la bitácora) |
| NOT-002 | Cada aviso **pertenece a un solo laboratorio** y guarda su `laboratorio_id`; la base impide verlo desde otro. Los avisos que no son de ningún laboratorio (recuperar la contraseña, el segundo factor) son **avisos de la cuenta**: van solo al correo de la persona y ningún laboratorio los ve. | Prueba de aislamiento contra base real: desde A, cero avisos de B. Un aviso de la cuenta no aparece en la lista de avisos de ningún laboratorio. | GEN-002, GEN-101, GEN-104; AUD-002 (misma división en la bitácora); corrige WL R1 y R15 |
| NOT-003 | **Un laboratorio nunca se entera de otro por un aviso** (GEN-006): quien trabaja con varios laboratorios ve, en cada sesión, solo los avisos de **ese** laboratorio; y el texto de un aviso nunca menciona los otros laboratorios de la persona. | Prueba: una persona con avisos en A y en B, con sesión en A, solo recibe los de A en la lista y en el contador; el aviso de ACC-057 no menciona otros laboratorios. | GEN-006; ACC-057; corrige WL R1 |
| NOT-004 | El **destinatario** lo decide el servidor a partir del tipo de aviso y del hecho: una persona concreta, quienes tengan cierto permiso, los titulares del permiso protegido, los contactos de rescate o el correo de una invitación. **Ninguna operación de avisos** recibe del navegador un destinatario ni una dirección. Las direcciones que una persona sí escribe (el correo de una invitación, los contactos de rescate) entran por la operación de su módulo, con sus reglas, y NOT las toma de ahí. Quien pide un envío da **a quién va**, no la dirección: la resuelve la parte del sistema que sí puede leerla. | Prueba: ninguna operación de la API de avisos acepta una dirección ni un destinatario. Prueba en la base: la cuenta de la aplicación no puede leer el correo de una cuenta ni los contactos de rescate para armar un envío. | GEN-003; ADR-0002 (la aplicación no lee correos de cuentas); LAB sección 8c punto 1 (el envío a los contactos de rescate lo hace una función de la lista cerrada); ACC-050, ACC-070, LAB-004, LAB-013 |
| NOT-005 | Cuando el aviso va a **miembros de un laboratorio** (una persona con relación en él, o quienes tienen un permiso), el destinatario se comprueba **en el momento de enviar**: quien ya no tiene relación activa con el laboratorio, o ya no tiene el permiso que le daba el aviso, **no lo recibe**. No aplica a los avisos que por su naturaleza van a quien no es miembro activo: una invitación, los avisos de la cuenta (NOT-002), los contactos de rescate, vigentes o anteriores (LAB-016, GEN-051), y el aviso mínimo de D-ACC-28. | Prueba: se registra un aviso para un permiso, se da de baja a una de las personas y se envía: esa persona no lo recibe por ningún canal. Una invitación a un correo sin cuenta sí sale. | GEN-014; corrige WL R3 (responsables de estación y dentistas suspendidos siguen recibiendo). Lectura confirmada por David (2026-12-14) |
| NOT-006 | **Qué no lleva nunca un aviso fuera del sistema** (correo o push): contraseñas ni códigos. **Decidido (D-NOT-03):** tampoco datos de pacientes (ni su nombre, tampoco en el correo al dentista), importes ni texto libre escrito por una persona: identifican la orden **por su folio** y el detalle se ve dentro del sistema (precisión de David, 2026-12-14: sin nombre del paciente y sin importes, ni en el correo ni en el push). GEN-130 y GEN-131 protegen esos datos, pero no hablan del contenido de los correos. | Prueba por tipo: ningún correo ni push contiene una contraseña ni un código. Tampoco el nombre del paciente, importes ni el texto libre del hecho. | ACC-040 (nadie conoce la contraseña de otro); GEN-130, GEN-131 (por validar); corrige WL R4, R5 y R7 |
| NOT-007 | Un **enlace con una llave de un solo uso** dentro de un correo (invitación, recuperación, segundo factor) lleva la llave donde no llega al servidor ni a los registros, y **nunca lleva el correo de la persona** en la dirección. Abrir el enlace no lo gasta: se gasta cuando la persona confirma. | Prueba: la dirección del enlace no contiene el correo; un lector de correo que abre el enlace solo no lo consume. | ADR-0008 (enlaces por correo); GEN-130; corrige WL R13 |
| NOT-008 | Los **registros técnicos** del envío no llevan direcciones de correo, el texto del aviso ni la dirección de entrega de un dispositivo. | Prueba: tras un envío fallido, el registro no contiene la dirección ni el texto. | GEN-130; corrige WL R12 (WL enmascara la dirección pero deja el dominio y registra el error completo) |

### 3.2 Entrega confiable y frenos (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| NOT-010 | **Decidido (D-NOT-06):** un **aviso de un laboratorio** se anota **en la misma operación** que el hecho que lo origina: si el hecho no ocurre, no hay aviso; si ocurre, el aviso queda anotado aunque el servidor se reinicie; y si el aviso no se puede anotar, el hecho tampoco ocurre, como con la bitácora (AUD-011). **Precisión de David (2026-12-14):** «anotar» es guardar el aviso pendiente en la misma transacción que la acción; el envío va después y su fallo no deshace la acción (NOT-011). **No aplica** a: (1) los **correos que se piden sin sesión** (recuperar la contraseña): siguen el plan del inicio de sesión, donde la respuesta es la misma exista o no la cuenta y no espera al correo ni a escribir nada; un fallo del aviso nunca cambia esa respuesta; (2) los **correos con un enlace de un solo uso** (NOT-011). | Con el guardado del aviso fallando, la acción se revierte; con el servidor reiniciado entre la acción y el envío, el aviso sale después. La prueba de «misma respuesta exista o no la cuenta» de la recuperación sigue pasando. | LID MIN-NOT-L04; corrige WL R10 (avisos que se pierden sin rastro). WL hace lo contrario: el fallo del aviso nunca tumba la acción (MIN-NOT-002). Excepción (1): GEN-033, ACC-041 y plan `cimientos-p5-inicio-sesion.md` (T12b, prueba 31) |
| NOT-011 | El **envío** (correo o push) ocurre después y aparte: si falla, **no deshace** el hecho. Un envío cuenta como hecho **solo cuando el proveedor lo aceptó**; un rechazo del proveedor es un fallo, se anote como se anote. Los avisos sin enlace **se reintentan** con un tope. Los **correos con un enlace de un solo uso** (invitación, recuperación, segundo factor) **no se guardan para reintentar**: el sistema no guarda la llave del enlace ni el contenido del correo (ADR-0008, sección 4), así que no puede volver a armarlo. Si fallan, queda el estado «fallido» (NOT-013) y se pide otro con las reglas ya decididas (ACC-033, ACC-036, ACC-041, ACC-052, LAB-006). **Decidido (D-NOT-11):** el sistema no reintenta solo estos correos. | Prueba con el envío falso: un rechazo deja el envío como fallido; un aviso sin enlace se reintenta; nada queda marcado «enviado» sin la aceptación; tras un envío fallido de recuperación, en la base no hay ninguna llave ni enlace en claro. | Corrige WL R2 (un correo rechazado cuenta como enviado, y las alertas se marcan enviadas aunque fallen); GEN-110 (si el aviso del acompañamiento no se puede entregar, la renovación sigue); ADR-0008 sección 4 |
| NOT-012 | Un enlace que vence (72 horas o 15 minutos) **no se manda después de vencido**. | Prueba: un envío de recuperación que no pudo salir dentro de sus 15 minutos no sale después. | GEN-031, GEN-036; lectura confirmada por David (2026-12-14) |
| NOT-013 | Cada envío deja un **estado** (pendiente, entregado al proveedor, fallido) **sin su contenido, su dirección ni la llave de un enlace**. El envío se anota como pendiente **en la misma operación que lo origina** (por ejemplo, al guardar la invitación), también el de un correo con enlace; en lo que se pide sin sesión, después de responder (NOT-010). Un correo con enlace que sigue pendiente pasado un plazo corto (valor **pendiente**, lo fija el plan; siempre menor que la vigencia del enlace) pasa a fallido; un aviso sin enlace, al agotar sus reintentos. Los envíos que fallan del todo generan una alerta técnica para operación, **en cifras, sin decir de qué laboratorio ni de qué persona** (GEN-011). **Decidido (D-NOT-07):** además, quien mandó una invitación ve si no se pudo entregar; ese estado solo dice si el correo salió, nunca si la cuenta existe (GEN-006). | Prueba: un envío que agota sus reintentos queda fallido y suma en la alerta; con el servidor reiniciado justo antes de mandar una invitación, ese envío aparece como fallido y no se pierde sin rastro; la alerta no trae laboratorio, persona ni dirección; el estado que ve quien invitó es el mismo exista o no una cuenta con ese correo, y solo lo ve quien puede ver esa invitación en su laboratorio (para los demás, 404). | Corrige WL R2 y R10; WL solo lo hace en los correos de cobro (MIN-NOT-032); GEN-011 |
| NOT-014 | **Frenos.** Los frenos que ya fijan las SPEC se cumplen en la base, no solo en la red: como máximo **1 aviso cada 5 minutos por cuenta** en los de ACC-032, ACC-033, ACC-036 y ACC-057 (D-ACC-22, D-ACC-24); los enlaces de recuperación, con los topes de GEN-033 y ACC-041. Además, **un mismo hecho no genera dos avisos** aunque su petición llegue dos veces o a la vez: la base lo impide. «El mismo hecho» es el mismo tipo de aviso sobre la misma ocurrencia (ese pago, ese mensaje, esa creación de la solicitud), nunca dos hechos distintos que se parecen ni dos momentos distintos del mismo registro (crear una solicitud y atenderla son dos avisos, ACC-032). Qué avisos se **agrupan** (por ejemplo, varios mensajes sin leer de una orden) lo fija cada tipo en su SPEC. | Las pruebas de ACC-032, ACC-033, ACC-036, ACC-041 y ACC-057; más: la misma petición repetida a la vez deja un solo aviso; dos pagos distintos del mismo importe dejan dos. | GEN-033; ACC-032, ACC-033, ACC-036, ACC-041, ACC-057; corrige WL R14 (deduplicación que no resiste dos peticiones a la vez) |
| NOT-015 | **Decidido (D-NOT-08):** cada laboratorio tiene un **tope diario de correos** que su actividad puede provocar, para que una cuenta comprometida o un error no mande correos sin límite. El valor está **pendiente**: se fija antes de migrar. Los avisos de seguridad de la cuenta no cuentan para ese tope. | Cuando se fije el valor: el correo que pasa el tope no sale y queda una alerta. | Corrige WL R8 y R11 (escalaciones y correos de orden sin tope). ACC-041 ya fija uno para los enlaces de recuperación (20 al día) |
| NOT-016 | Los avisos **por plazo** (por ejemplo «faltan 3 días») salen **una sola vez por plazo**, se marcan como enviados solo si se enviaron (NOT-011), y si la tarea se atrasó sale **solo el que corresponde** al plazo real, no todos los atrasados juntos. *(Aplica desde la ola 1b.)* | Prueba (ola 1b): con la tarea atrasada varios días, sale un solo aviso. | Corrige WL R9 y R2; WL MIN-NOT-033 |
| NOT-017 | Fuera de producción **ningún aviso llega a una persona real**: en local se usa un envío falso que guarda el mensaje y nunca lo registra; en staging solo se envía a direcciones de una lista permitida, y sin lista no sale nada. | Prueba: en el ambiente de pruebas, un correo a una dirección fuera de la lista no sale. | Plan de los cimientos, D7; WL MIN-NOT-037 |
| NOT-018 | **Aviso a los contactos de rescate anteriores** (LAB-016): tiene que llegar a la dirección **anterior**, que ya no está en el laboratorio cuando se envía. Por eso el valor anterior **se retiene solo para ese aviso**, fuera del alcance de la cuenta de la aplicación, y se borra al terminar el envío (aceptado o con los reintentos agotados). Es la única excepción a «NOT no guarda direcciones» (sección 4). **Decidido (D-NOT-12):** como máximo, 24 horas. | Prueba: tras cambiar los contactos, el aviso sale a la dirección anterior aunque el envío ocurra después; terminado el envío, la dirección anterior ya no está en ninguna tabla; la cuenta de la aplicación no puede leerla en ningún momento; pasadas las 24 horas, la dirección anterior ya no está aunque el envío siga pendiente. | LAB-016; LAB sección 8c punto 1 («el valor anterior se retiene solo lo necesario para avisar y no se registra») |

### 3.3 Correo (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| NOT-020 | Los correos a una persona van **siempre al correo de su cuenta**; los de una invitación, al correo de la invitación; los del rescate y los del cambio de contactos, a los contactos de rescate (GEN-051, LAB-016). **A qué dirección van otros avisos al laboratorio como tal** (cobro del servicio, ciclo de vida): **pendiente**, lo fijan SUS y LAB en la ola 1b; los contactos de rescate se crearon solo para el rescate (LAB-013). | Revisión del catálogo: cada tipo de correo de la ola 1a usa una de esas tres. | ACC-001, ACC-041 («solo a la dirección de la cuenta»), ACC-050, LAB-013 |
| NOT-021 | **Correos que ya piden las SPEC aprobadas** (ola 1a). Cada uno es un tipo del catálogo: (1) invitación al dueño de un laboratorio (LAB-004, LAB-006); (2) invitación al personal (ACC-050) y al portal (ACC-070), y su reenvío (ACC-052); (3) enlace de recuperación de contraseña, pedido por la persona (GEN-036) o mandado por un titular (ACC-041); (4) enlace para la primera alta del segundo factor (ACC-036); (5) aviso de que se creó una solicitud de reinicio del segundo factor, y de que se atendió (ACC-032); (6) enlace tras el reinicio (ACC-033); (7) aviso de que un titular cerró sus sesiones (ACC-057); (8) aviso de cambio de los contactos de rescate, a los titulares y a los contactos anteriores (LAB-016). | Una prueba por tipo, con el envío falso: sale a la dirección correcta, con el texto de su tipo, y cumple NOT-006 a NOT-008. | Las SPEC citadas en cada punto |
| NOT-022 | **Avisos que piden las SPEC aprobadas y llegan después:** el aviso a los titulares cuando el rol Administrador recibe solo un permiso nuevo y el aviso con la sugerencia de a qué otros roles sumarlo (ACC-044), y el aviso mínimo, a quien ya no está activo, de que hubo un intento bloqueado (D-ACC-28); no se construyen hasta que un módulo agregue el primer permiso; el aviso del modo acompañamiento a quien administra los accesos (GEN-111, AUD-036; ola 1b, con ADM); y los avisos del rescate: a los demás titulares y, **solo si el laboratorio no tiene otros titulares**, a los contactos de rescate (GEN-051; ola 1b). | — | ACC-044, GEN-051, GEN-111 |
| NOT-023 | El texto que escribió una persona (un nombre, el nombre de un laboratorio) se **escapa** antes de entrar a un correo, y nunca puede cambiar la **dirección** del remitente ni agregar cabeceras o destinatarios. El nombre visible del remitente es D-NOT-09. | Prueba: un nombre con etiquetas o saltos de línea sale como texto y no altera las cabeceras. | WL MIN-NOT-039 |
| NOT-024 | **Proveedor (decidido, D-NOT-01):** se elige en el plan de despliegue; hasta entonces, **pendiente**. Esta SPEC no lo elige. Lo que el elegido debe cumplir: dice sin ambigüedad si aceptó o rechazó cada envío (NOT-011); el dominio del remitente está autenticado; y se sabe cuánto tiempo guarda el contenido de los correos. **Decidido (D-NOT-09):** el nombre visible del remitente es siempre el de la plataforma, no el de un laboratorio; el nombre del laboratorio va dentro del correo. | Cuando se decida: lo comprueba el plan de despliegue. | Plan de los cimientos, D7 (el proveedor real lo decide David en el plan de despliegue); WL usa un solo remitente y, en los correos de orden, pone como nombre visible el del laboratorio (informe, sección 3.2) |

### 3.4 Avisos dentro del sistema (mecanismo en la ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| NOT-030 | Cada persona ve la **lista de sus avisos** en el laboratorio de su sesión: del más nuevo al más viejo, por páginas, con la opción de ver solo los no leídos. | Prueba de API: la lista trae solo los suyos y de ese laboratorio; la paginación no repite ni salta avisos. | WL MIN-NOT-010; LID MIN-NOT-L11 |
| NOT-031 | La persona marca un aviso como **leído**, o **todos**. «Todos» son todos los suyos **en ese laboratorio**. Marcar uno que no es suyo, es de otro laboratorio o no existe responde **«no encontrado»**, igual en los tres casos. | Prueba: marcar todos en A no toca los de B; las tres respuestas de «no encontrado» son idénticas. | GEN-004; WL MIN-NOT-011; corrige WL MIN-NOT-012 (marca los de todos los laboratorios) |
| NOT-032 | El **contador** de avisos sin leer lo calcula el servidor, para ese laboratorio. Un mismo hecho cuenta una sola vez. | Prueba: un hecho que genera un aviso sube el contador en uno. | LID MIN-NOT-L11; corrige WL MIN-NOT-013 (un mensaje nuevo cuenta dos veces). Cómo se cuentan los mensajes de una orden lo fija la SPEC de MEN |
| NOT-033 | Un aviso dirigido **a quienes tienen un permiso** deja de verse para quien pierde ese permiso, y lo ve quien lo recibe después, mientras el aviso siga vigente. | Prueba: tras quitarle el permiso, la persona ya no ve ese aviso en su lista. | GEN-014; LID MIN-NOT-L05. Lectura confirmada por David (2026-12-14) |
| NOT-034 | Un aviso que muestra **importes** solo llega a quien tiene permiso de ver importes (GEN-017). | Prueba: el mismo hecho genera aviso con importe solo para quien puede verlo. | GEN-017; WL MIN-NOT-005 |
| NOT-035 | En los avisos **de operación** dentro del sistema, quien origina el hecho **no recibe** su propio aviso. No aplica a los avisos de seguridad: ahí la persona afectada o el titular reciben el aviso aunque el hecho lo haya originado su propia cuenta (por ejemplo ACC-032 y LAB-016), porque sirven justo para detectar que alguien más la usó. | Prueba: el autor de un hecho de operación no aparece entre los destinatarios; el aviso de ACC-032 sí le llega a quien creó la solicitud. | WL MIN-NOT-003; LID MIN-NOT-L05; ACC-032, LAB-016 |
| NOT-036 | Un aviso nuevo **aparece sin recargar la página** en un tiempo corto. **El tiempo máximo: pendiente**, lo fija el plan con David (en WL, 20 segundos). Cómo se logra lo fija el plan. | Prueba de pantalla: el aviso aparece dentro del tiempo fijado en la prueba. | WL MIN-NOT-040 (la pantalla pregunta cada 20 segundos). Lectura confirmada por David (2026-12-14): aparece en un tiempo corto, cuyo máximo fija el plan |
| NOT-037 | **Cuánto se conservan** los avisos y si hay historial de leídos (decidido, D-NOT-05): por ahora **no se borran**; el plazo se decide antes de migrar, junto con la conservación de la bitácora (AUD-060), y hasta entonces queda **pendiente**. Qué hace con sus avisos un laboratorio que no está en estado normal: **pendiente** de GEN-005. | — | WL MIN-NOT-014, MIN-NOT-016 (WL no borra y no muestra historial); material: en WL un laboratorio en solo lectura sí lee y marca (MIN-NOT-043) |

### 3.5 Avisos al dispositivo (push) — ola 1b
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| NOT-040 | **Decidido (D-NOT-02):** hay push; no entra en la ola 1a y se construye en la ola 1b, antes de migrar. WL lo tiene: todo aviso dentro del sistema sale también como push a los dispositivos que la persona activó. | — | WL MIN-NOT-001, MIN-NOT-017 a MIN-NOT-027 |
| NOT-041 | **Decidido (D-NOT-03):** el push lleva **un texto corto y fijo por tipo**, sin importes, sin datos de pacientes y sin texto libre; el detalle se ve al abrir el sistema. | Prueba por tipo: el mensaje no contiene importes ni texto del hecho. | NOT-006; corrige WL R4 y R7 |
| NOT-042 | La suscripción de un dispositivo es de la **cuenta**, no de un laboratorio. **Decidido (D-NOT-02, precisión de David del 2026-12-14):** la suscripción **se corta siempre** al dar de baja o suspender a la persona, al cambiar su contraseña, al salir de todos lados y al cerrar sus sesiones por reutilización de una credencial (GEN-042). Cómo se cumple: los hechos de la cuenta (cerrar sesión en ese dispositivo o en todos lados, cambiar o recuperar la contraseña, y el cierre de todas las sesiones por una credencial reutilizada) **borran la suscripción en el servidor** («cerrar sesión en ese dispositivo» y «recuperar la contraseña» no están en la lista de David: los añade el agente, lectura por confirmar; GEN-042 sigue «por validar» en su SPEC). **Decidido (David, 2026-12-15):** la baja o la suspensión, que son de **un** laboratorio (ACC-054), cortan al instante los avisos de **ese** laboratorio (NOT-005) y no vuelven solos al reactivar a la persona, pero no borran la suscripción, porque la persona puede seguir activa en otro laboratorio (GEN-006); un laboratorio no decide sobre los avisos de otro. **Decidido (David, 2026-12-15):** cuando la persona **ya no tiene relación activa en ningún laboratorio** (por cualquier causa: baja, suspensión o fin de su último laboratorio), la suscripción **se borra**; si después la reactivan, vuelve a activar los avisos desde una sesión nueva. Tras el cierre de sus sesiones por un titular (ACC-057), que no cambia la relación, los dispositivos suscritos **antes** del cierre dejan de recibir avisos de ese laboratorio hasta que la persona los vuelva a activar desde una sesión nueva en él (lectura confirmada por David, 2026-12-14). **Decidido (D-NOT-02):** la suscripción no se borra al vencer la sesión por tiempo, porque el push ya no lleva datos sensibles (NOT-041). | Prueba: tras cada hecho de la cuenta, ningún aviso llega al dispositivo. Tras la baja en A y su reactivación, el dispositivo suscrito antes no vuelve a recibir avisos de A hasta que la persona lo activa de nuevo; tras la baja en A, el dispositivo no recibe avisos de A y sigue recibiendo los de B; tras el cierre de sesiones por un titular de A, igual, hasta que la persona lo reactiva desde una sesión nueva de A; tras la baja o la suspensión en el único laboratorio activo de la persona, la suscripción ya no existe en el servidor. | Corrige WL R3 y R4 (la suscripción solo se quita al cerrar sesión con el botón); GEN-006, GEN-042, ACC-054, ACC-057 |
| NOT-043 | La dirección de entrega de un dispositivo solo puede ser de un servicio de push conocido; pertenece a una sola persona; cada persona tiene un máximo de dispositivos (valor **pendiente**; en WL, 10); y una dirección que el servicio da por vencida se borra. | Pruebas: una dirección arbitraria se rechaza; la de otra persona no se puede tomar. | WL MIN-NOT-020 a MIN-NOT-023 |
| NOT-044 | Como un dispositivo es de la persona y no de un laboratorio, el push dice **de qué laboratorio** es el aviso solo a esa persona. Lectura confirmada por David (2026-12-14). | El push de un aviso de A, visto por una persona con relación en A y en B, nombra a A; ningún dato de B aparece en él. | GEN-006; informe, propuesta 1 |

### 3.6 Preferencias
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| NOT-050 | **Decidido (D-NOT-04):** cada persona elige qué avisos **de operación** recibe por correo y por push. Que el laboratorio configure qué avisos manda y a qué permiso no quedó decidido (sección 7.2). En WL nadie puede: ni la persona elige tipos o canales, ni el laboratorio configura nada, ni el dentista puede dejar de recibir los correos de sus órdenes. **Los avisos de seguridad no se pueden apagar** (lectura confirmada por David, 2026-12-14); cada tipo del catálogo (NOT-001) dice si es de seguridad o de operación. | Prueba, cuando entre: una persona apaga el correo de un tipo de aviso de operación y deja de recibirlo; el servidor rechaza apagar un tipo de seguridad. | WL MIN-NOT-028, MIN-NOT-029; LID MIN-NOT-L02, MIN-NOT-L03 (reglas por laboratorio y por tipo) |

### 3.7 Teléfono de rescate (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| NOT-060 | GEN-051 pide avisar del rescate **al correo y al teléfono** de contacto del laboratorio cuando este **no tiene otros titulares**. **Decidido (D-NOT-10):** para empezar, con una llamada hecha por el operador, con guion y registro. Ninguna otra fuente lo dice. No bloquea la ola 1a. | — | GEN-051; LAB sección 7, fila «Teléfono» («lo resuelve la SPEC de NOT con su proveedor»). ADR-0004 prohíbe el SMS como segundo factor, no como aviso |

### 3.8 Bitácora del módulo (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| NOT-070 | Los hechos que originan un aviso ya quedan en la bitácora por su propio módulo (ACC-080, LAB-016). NOT **no repite** esa entrada ni guarda en la bitácora el texto ni la dirección de un aviso. Lo que NOT guarda es el estado de cada envío (NOT-013). | Revisión: ningún tipo de acción de la bitácora contiene texto de avisos ni direcciones. | AUD-005 |

## 4. Datos
- **Aviso** (con `laboratorio_id`; seguridad por filas activada y forzada, `AGENTS.md` §4): identificador, tipo (del
  catálogo), a quién va (persona o permiso), el asunto al que se refiere (por ejemplo, una orden), cuándo, y por
  persona si lo leyó y cuándo. El texto sale del tipo y del asunto; no guarda texto libre.
- **Envío** (correo o push; el de un laboratorio lleva `laboratorio_id` y seguridad por filas; guarda a quién va por
  su identificador, nunca por su dirección): tipo, estado (NOT-013), intentos y fechas. **No guarda** el contenido, la dirección ni la
  llave de ningún enlace. Única excepción: la dirección anterior de NOT-018, mientras dura ese envío. Los envíos de
  avisos de la cuenta no tienen laboratorio y no los ve ningún laboratorio.
- **Suscripción de un dispositivo** (con el push, ola 1b): cuenta, dirección de entrega y sus llaves, fechas; y por
  laboratorio, desde cuándo vale ahí (NOT-042).
- **Tablas sin laboratorio:** los envíos de avisos de la cuenta y las suscripciones son de la cuenta, no de un
  laboratorio. ADR-0002 deja las tablas sin laboratorio fuera del alcance de la cuenta de la aplicación, y a
  ellas solo se llega por funciones de su lista cerrada: agregarlas exige un ADR o un PR de riesgo alto (sección 8).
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
| El envío falla | La persona no ve un error por eso: la acción ya ocurrió. Los avisos sin enlace se reintentan; los correos con enlace quedan «fallidos» y se pide otro (NOT-011) |
| El aviso no se puede anotar | 500 sin detalles; la acción no ocurre (NOT-010). Nunca en lo que se pide sin sesión: ahí la respuesta no cambia |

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
  **Esta SPEC no elige proveedor** (D-NOT-01).

## 7. Decisiones de David y lo que sigue abierto

### 7.1 Paquete D-NOT: decidido por David el 2026-12-14
Son decisiones del dueño del producto (SPEC general §7); ninguna lleva fila en `docs/PREGUNTAS-CLIENTE.md`. David
aceptó la recomendación del agente en las 13. Las opciones, los riesgos y la recomendación que tuvo a la vista están
en la versión 0.3 de este documento (historial del PR #49).

| ID | Tema | Decisión de David (2026-12-14) | Afecta |
|---|---|---|---|
| D-NOT-01 | Proveedor de correo (servicio pagado) | Se decide en el plan de despliegue; esta SPEC no lo elige | NOT-024 |
| D-NOT-02 | Push | No entra en la ola 1a; se construye en la ola 1b, antes de migrar. La suscripción no se borra al vencer la sesión por tiempo. Precisión de David: la suscripción se corta siempre al dar de baja o suspender a la persona, al cambiar su contraseña, al salir de todos lados y al cerrar sus sesiones por reutilización. El 2026-12-15 fijó que la baja o suspensión en un laboratorio corta solo los avisos de ese laboratorio, y que la suscripción se borra cuando la persona ya no tiene relación activa en ningún laboratorio | NOT-040 a NOT-044 |
| D-NOT-03 | Datos en correos y push | Ni paciente ni importes: solo folio. Precisión de David: el correo al dentista identifica la orden por su folio; sin nombre del paciente y sin importes, ni en el correo ni en el push | NOT-006, NOT-041 |
| D-NOT-04 | Preferencias | Cada persona elige qué avisos de operación recibe por correo y por push. Si los avisos de órdenes llegan en la ola 1a con ORD, la preferencia de su correo entra con ellos. Que el laboratorio configure sus avisos puede esperar: no quedó decidido | NOT-050 |
| D-NOT-05 | Conservación de los avisos | No se borran por ahora; se decide antes de migrar, junto con la conservación de la bitácora (AUD-060) | NOT-037 |
| D-NOT-06 | Aviso que no se puede anotar | El hecho tampoco ocurre, como con la bitácora. Precisión de David: «anotar» es guardar el aviso pendiente en la misma transacción que la acción; el envío va después y su fallo no deshace la acción | NOT-010, NOT-011 |
| D-NOT-07 | Correo que no se puede entregar | Se entera operación y, además, quien mandó una invitación ve «no se pudo entregar» | NOT-013 |
| D-NOT-08 | Tope diario de correos por laboratorio | Sí hay tope; el valor se fija antes de migrar | NOT-015 |
| D-NOT-09 | Nombre visible del remitente | Siempre la plataforma, con el nombre del laboratorio dentro del correo | NOT-024 |
| D-NOT-10 | Aviso al teléfono de rescate (ola 1b) | Para empezar, llamada hecha por el operador, con guion y registro | NOT-060 |
| D-NOT-11 | Correo con enlace que no se pudo entregar | No se reintenta solo: queda «fallido» y se pide otro, con los frenos ya decididos | NOT-011 |
| D-NOT-12 | Retención del contacto de rescate anterior | Hasta que termine el envío, con un máximo de 24 horas | NOT-018 |
| D-NOT-13 | Qué ve el operador de los envíos | Solo cifras agregadas, sin laboratorio ni persona | NOT-R04, NOT-013 |

**Lecturas del agente que David confirmó (2026-12-14):** la comprobación al enviar vale para miembros del laboratorio
y no para invitaciones ni contactos (NOT-005); un enlace vencido no se manda tarde (NOT-012); un aviso por permiso
deja de verse al perder el permiso (NOT-033); un aviso nuevo aparece en un tiempo corto, cuyo máximo fija el plan
(NOT-036); el push dice de qué laboratorio es (NOT-044); tras el cierre de sesiones por un titular, el push de ese
laboratorio se corta hasta reactivarlo (NOT-042); los avisos de seguridad no se pueden apagar (NOT-050).

### 7.2 Lo que sigue abierto
Nada de esto está decidido.

| Tema | Qué falta | Quién y cuándo | Afecta |
|---|---|---|---|
| Proveedor de correo | Elegirlo (servicio pagado) | David, en el plan de despliegue (D-NOT-01) | NOT-024 |
| Valor del tope diario de correos por laboratorio | Fijarlo con el volumen real | David; antes de migrar (D-NOT-08) | NOT-015 |
| Plazo de conservación de los avisos | Fijarlo | David; antes de migrar, con AUD-060 (D-NOT-05) | NOT-037 |
| Que el laboratorio configure qué avisos manda y a qué permiso | Decidir si se hace; traería un permiso propio | David; puede esperar (opción (c) de D-NOT-04) | NOT-050 |
| Plazo en que un correo con enlace pendiente pasa a «fallido» | Fijar el valor, menor que la vigencia del enlace | Plan de NOT | NOT-013 |
| Tiempo máximo en que aparece un aviso nuevo | Fijar el valor (en WL, 20 segundos) | Plan de NOT, con David | NOT-036 |
| Máximo de dispositivos por persona | Fijar el valor (en WL, 10) | Con el push, ola 1b | NOT-043 |
| A qué dirección van otros avisos al laboratorio como tal | Decidirlo | SPEC de SUS y de LAB, ola 1b | NOT-020 |
| Operador en modo acompañamiento | Cómo lee el operador un módulo | SPEC general §7 | NOT-R04 |
| Laboratorio que no está en estado normal | Qué hace con sus avisos | Estados del laboratorio (GEN-005) | NOT-037 |

## 8. Lo que este documento pide a otros documentos (no los edita)
Va también en el cuerpo del PR, en «Para la sesión principal». Son propuestas, salvo donde se cita una decisión de
David.
- **SPEC general §5:** fila de NOT: hoy dice «Depende de: ACC»; se propone ACC, LAB y AUD, y estado «aprobada (David,
  2026-12-14)».
- **SPEC de LAB:** la fila «Teléfono» de su sección 7 queda resuelta por D-NOT-10: llamada hecha por el operador, con
  guion y registro.
- **Plan de despliegue (carril D):** elegir el proveedor de correo con lo que pide NOT-024 (D-NOT-01).
- **Pendientes que se deciden antes de migrar** (para `docs/AVANCE.md` o donde la sesión principal los lleve): el
  valor del tope diario de correos (D-NOT-08), la conservación de los avisos (D-NOT-05) y construir el push en la ola
  1b (D-NOT-02).
- **SPEC de ORD, MEN, COB y PRO:** cada una decide qué avisos de WL (informe, sección 3.1) pasan a 2.0 y los agrega
  al catálogo (NOT-001). En especial: los correos de «orden aprobada» y «orden entregada» y el aviso de pago. Esos
  correos identifican la orden por su folio, sin nombre del paciente ni importes (D-NOT-03), y traen la preferencia
  para apagarlos (D-NOT-04).
- **SPEC de MEN:** el contador de mensajes sin leer y su relación con el de avisos (NOT-032).
- **SPEC de LAB y SUS (ola 1b):** sus avisos por plazo siguen NOT-016; el enlace de descarga dentro de un correo sigue
  LAB-041.
- **Cimientos (P5, P6):** comprobar que los correos ya construidos cumplen NOT-007, NOT-008, NOT-011 y NOT-017; lo
  que difiera se le presenta a David como discrepancia.
- **ADR-0002:** los envíos de avisos de la cuenta y, con el push, las suscripciones, son tablas sin laboratorio: hay
  que decidir qué cuenta de la base las maneja y con qué funciones de la lista cerrada, con ADR o PR de riesgo alto y
  sus auditorías.
- **SPEC de MIG:** usa la sección 4 del informe de minado.

## 9. Registro de cambios
- 0.1 (2026-12-13): borrador inicial del carril C, a partir del minado del 2026-12-13.
- 0.2 (2026-12-13): correcciones de la ronda 1 de `revisor-spec`: las invitaciones y los contactos quedan fuera de la
  comprobación de miembros (NOT-004, NOT-005); los correos con enlace no se guardan para reintentar y lo que se pide
  sin sesión no cambia su respuesta (NOT-010, NOT-011, D-NOT-11); retención del contacto anterior (NOT-018,
  D-NOT-12); pasan a propuesta las frases que prejuzgaban D-NOT-03, D-NOT-06 y D-NOT-09; la dirección de otros avisos
  al laboratorio queda pendiente (NOT-020); el operador solo ve cifras (NOT-R04, NOT-013); y la suscripción de push se borra solo por
  hechos de la cuenta (NOT-042).
- 0.3 (2026-12-13): ronda 2 de `revisor-spec`: el cierre de sesiones por un titular también corta el push de ese
  laboratorio (NOT-042); todo envío se anota antes de intentarse (NOT-013); «el mismo hecho» se define por tipo y
  ocurrencia (NOT-014); y lo que ve el operador pasa a ser D-NOT-13.
- 1.0 (2026-12-14): David decide el paquete D-NOT (sección 7.1), acepta la recomendación en las 13 y aprueba la SPEC.
  Precisiones suyas: «anotar» es guardar el aviso pendiente en la misma transacción que la acción (NOT-010); el correo
  al dentista identifica la orden por su folio (NOT-006); y la suscripción de push se corta siempre con la baja, la
  suspensión, el cambio de contraseña, salir de todos lados y el cierre por reutilización (NOT-042). Confirma las siete
  lecturas del agente. Queda una lectura nueva por confirmar: qué significa «cortar» en la baja de un solo laboratorio.
- 1.1 (2026-12-15): decisiones de David: la baja o la suspensión en un laboratorio cortan solo los avisos de ese
  laboratorio, sin borrar la suscripción (NOT-042); y la suscripción se borra cuando la persona ya no tiene relación
  activa en ningún laboratorio, contando la suspensión (NOT-042).
