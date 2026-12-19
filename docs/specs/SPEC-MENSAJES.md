# SPEC — Módulo Mensajes de la orden (prefijo MEN)

- **Versión:** 0.4 (**aprobada por David el 2026-12-18**; escrita por el carril C) · **Fecha:** 2026-12-18 · **Depende de:** ORD (la
  orden, quién la lee y sus estados), NOT (los avisos), ACC (personas, permisos y usuarios del portal) y CLI (la ficha
  del dentista y su usuario del portal).
- **Fuentes:**
  - **Base: LID.** Minado `docs/specs/minado/mensajes-portal-lid-2026-12-15.md`, LID `dev` `803d37e`. Los códigos
    `LID-MEN-nnn`, `HL-MEN-n` y `Cn` remiten a ese informe. Por instrucción de David (chat del 2026-12-15, con su visto
    bueno del 2026-12-18), MEN sale principalmente de cómo funciona LID.
  - **Complemento: Web-LABDEN (WL).** Minado `docs/specs/minado/mensajes-2026-12-13.md`, WL `origin/main` `4c0a32d`.
    Los códigos `MIN-MEN-nnn` y `R n` remiten a ese informe.
  - SPEC aprobadas, tal como están hoy en `dev`: SPEC general (GEN-003, GEN-004, GEN-005, GEN-006, GEN-011, GEN-012,
    GEN-014 a GEN-016, GEN-022, GEN-024, GEN-100 a GEN-104, GEN-110, GEN-130, GEN-131); ACC (ACC-044, ACC-054,
    ACC-055, ACC-070, ACC-071, ACC-073); CLI (CLI-020, CLI-021); ORD (ORD-R01, ORD-R02, ORD-R09, ORD-040, ORD-063,
    ORD-066, ORD-102 a ORD-104, ORD-110, ORD-126); ARC (ARC-040); NOT (NOT-001, NOT-005, NOT-006, NOT-010, NOT-014,
    NOT-030 a NOT-036, NOT-040, NOT-041, NOT-050; D-NOT-02, D-NOT-03, D-NOT-04); AUD (AUD-005, AUD-011, AUD-023);
    LAB (LAB-030, LAB-042).
- **Convenciones:** las de la SPEC general, más estas marcas:
  - **«Decidido»**: ya lo decidió David en otra SPEC o decisión, que se cita. No se vuelve a preguntar.
  - **«Propuesta»**: ninguna decisión lo dice todavía; LID y WL coinciden, o es la forma de cerrar un hueco. David lo
    decide al aprobar la SPEC.
  - **«Propuesta (D-MEN-n)»**: va en el paquete de decisiones (sección 8) con sus opciones.
  - **«Lectura por confirmar»**: interpretación del agente sobre una regla ya escrita; no es decisión de David.
  - **«Pendiente»**: no se construye hasta que se decida.
  - Lo minado de LID y de WL es **evidencia por validar**, no decisión.

**Estado de los requisitos.** **Aprobada por David el 2026-12-18.** Con la aprobación, lo marcado «Propuesta» queda
decidido, salvo lo marcado **pendiente**, que se decide antes de construir; el paquete D-MEN quedó decidido con las opciones que eligió (sección 8.1) y las lecturas de la sección 8.4
quedaron confirmadas. Se apoya en las SPEC aprobadas tal como están en `dev`. Lo que una decisión de D-MEN cambia en
otra SPEC (la excepción a NOT §1 de D-MEN-03, la bitácora de D-MEN-06 y las notas internas de D-MEN-08) lo aplica la
sesión principal o el carril que la tiene asignada (sección 9); hasta entonces, esa SPEC manda en lo suyo. Las reglas de
otras SPEC que se citan **conservan el estado que tienen en su documento**.

## 1. Objetivo
El módulo MEN lleva la **conversación de cada orden** entre el laboratorio y su cliente: un hilo de mensajes de texto
que leen las dos partes, con su marca de leído y su aviso.

**No lleva:** las notas internas del laboratorio (son de ORD, ORD-066; por D-MEN-08 c pasan a ser una lista con autor y
hora, solo anexar, que escribe el carril B en ORD; nunca van en el hilo ni llegan al dentista, MEN-057), los archivos de la orden (ARC; un mensaje no
lleva adjuntos), los avisos como mecanismo (NOT) ni las pantallas del portal (POR).

**Qué entra en la ola 1a:** el hilo, quién lee y escribe, el contenido, los estados, los leídos, el aviso dentro del
sistema y el correo al dentista (D-MEN-03), el aislamiento y los topes (secciones 3.1 a 3.7).

**Qué no entra en la ola 1a** (sección 3.8): el push (ola 1b, D-NOT-02), «marcar como no leído», señalar un trabajo
concreto desde el mensaje, los mensajes de las clínicas (ola 2, CLN) y el modo acompañamiento del operador (con ADM).

**Qué corrige de LID y de WL** (no se hereda): escribir con el mismo permiso que leer (HL-MEN-1, R8); la lectura por
lado que se marca al abrir la orden (R4); el aviso que deja de sonar tras el primer mensaje (R1); el mensaje que no
guarda su laboratorio y la separación solo en el código (R3, HL-MEN-4); el 403 del portal ante una orden ajena
(HL-MEN-2); copiar texto libre a otros registros (HL-MEN-3); la falta de topes (HL-MEN-5, R13); el operador que lee
chats sin rastro (R2); el nombre del autor calculado al leer (R12); el historial que se borra (R9); los errores que no
llegan al manejador central (R10).

## 2. Usuarios y permisos
| ID | Rol | Puede | No puede |
|---|---|---|---|
| MEN-R01 | Personal que **puede leer la orden** (ORD-R01; ORD-R02 con ORD-103) | Leer el hilo de esa orden, marcar hasta dónde leyó y ver sus contadores de no leídos. | Escribir sin el permiso de MEN-R02. Leer hilos de órdenes que no puede leer (404). |
| MEN-R02 | Personal que puede leer la orden **y** tiene «escribir mensajes a clientes» | Escribir en el hilo en nombre del laboratorio. **Decidido (D-MEN-01, David 2026-12-18).** | Editar ni borrar un mensaje, suyo o ajeno. |
| MEN-R03 | Dentista independiente (portal), en las órdenes de **su ficha** (ORD-104, CLI-020) | Leer y escribir en el hilo de sus órdenes, marcar hasta dónde leyó y ver sus contadores. | Ver hilos de otras fichas ni de otro laboratorio (404). Ver notas internas (GEN-022, ORD-066). |
| MEN-R04 | Operador de la plataforma | **Nada fuera del modo acompañamiento** (GEN-011). En ese modo, solo leer, como fije ADM (GEN-110). | Escribir, marcar leídos, ni leer fuera del modo. En WL lee cualquier chat con su sesión normal y sin rastro (R2): no se hereda. |

| Permiso nuevo | Roles de partida (decidido, D-MEN-01 a) | Qué hace LID | Qué hace WL |
|---|---|---|---|
| Escribir mensajes a clientes | Administrador, Gerente, Recepción, Recepción y aprobación, Producción | No existe: escribe quien lee la orden; todos los roles (LID-MEN-002) | No existe: escribe quien ve la orden, también Contabilidad (MIN-MEN-006, R8) |

- Toda operación declara su permiso (GEN-015) y lo comprueba **antes** de buscar la orden (GEN-016), como hace LID
  (LID-MEN-042):

| Operación | Personal | Portal |
|---|---|---|
| Leer el hilo | El mismo que para leer la orden (ORD-102 a ORD-103) | Sus órdenes (ORD-104) |
| Escribir | «Escribir mensajes a clientes» y poder leer la orden | Sus órdenes |
| Marcar hasta dónde leyó | El mismo que para leer el hilo | Sus órdenes |
| Contadores de no leídos | El mismo que para leer cada orden | Sus órdenes |

- El permiso nuevo se suma a la plantilla de roles como dice ACC-044. Es de operación: no mueve dinero ni muestra
  importes, así que no activa el segundo factor (GEN-038).

## 3. Requisitos

### 3.1 El hilo y quién participa (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| MEN-001 | Cada orden tiene **un solo hilo** entre el laboratorio y su cliente. No hay chat fuera de una orden. Cada mensaje es del lado **laboratorio** o del lado **cliente**. | Prueba: dos órdenes del mismo dentista tienen dos hilos separados; un mensaje de una orden no aparece en otra. | LID-MEN-001; WL MIN-MEN-001. **Propuesta** (coinciden) |
| MEN-002 | **Escribir** en nombre del laboratorio exige el permiso «escribir mensajes a clientes» y poder leer la orden. Leer no basta. | Prueba de API: con el permiso, 201; sin él, 403 antes de buscar la orden; con el permiso y sin acceso a la orden, 404. | **Decidido (D-MEN-01, David 2026-12-18).** Cierra HL-MEN-1 y R8 (en LID y WL escribe cualquiera que lea la orden) |
| MEN-003 | **Leer** el hilo y marcar hasta dónde se leyó los puede hacer quien lee la orden. Quien puede leer siempre puede marcar: ningún contador queda trabado. | Prueba: una persona que lee la orden y no tiene el permiso de escribir marca leído y su contador baja. | Cierra WL R7 (en WL un técnico de estación lee pero no puede marcar y su contador nunca baja). **Propuesta** |
| MEN-004 | El **dentista** lee y escribe en el hilo de las órdenes de su ficha (ORD-104), en el laboratorio de su sesión. No necesita un permiso aparte: los usuarios del portal no reciben permisos internos (ACC-071). | Prueba: el dentista escribe en su orden, 201; en la orden de otra ficha, 404. | LID-MEN-003 (en lo del dentista independiente); WL MIN-MEN-003; ORD-104; ACC-071. **Propuesta** |
| MEN-005 | **Cliente sin usuario del portal activo:** el laboratorio puede escribir en el hilo, y la pantalla le avisa que el cliente no lo verá mientras no tenga acceso al portal. Nada se manda a su correo de contacto: los avisos van solo al correo de una cuenta (NOT-R02, NOT-020). | Prueba: con la ficha sin usuario del portal, el mensaje se guarda, la respuesta lo indica y no sale ningún correo. | NOT-R02, NOT-020; CLI-023 (el correo de contacto no es el de una cuenta). Lectura confirmada por David (2026-12-18) |
| MEN-006 | Perder el acceso a la orden (permiso quitado, baja, suspensión, la orden sale de su alcance) quita el hilo, la escritura y los contadores **desde la siguiente petición**. Lo que la persona escribió se queda, con su nombre (ACC-055). | Prueba: tras quitarle «ver todas las órdenes», el hilo de una orden no asignada responde 404; sus mensajes siguen en el hilo. | LID-MEN-005; GEN-014; ACC-054, ACC-055, ACC-073. **Propuesta** |

### 3.2 Qué lleva un mensaje (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| MEN-010 | **Solo texto**, de 1 a 2000 caracteres contados por **puntos de código** (un emoji simple cuenta como uno; uno compuesto, como sus partes), tras quitar los espacios de los extremos. Fuera de eso se **rechaza**, no se trunca. No admite caracteres de control salvo el salto de línea, ni los que cambian la dirección de lectura (U+200E, U+200F, U+202A a U+202E, U+2066 a U+2069) ni U+FEFF. La unión de ancho cero y los selectores de variación sí se aceptan, porque forman los emojis compuestos. El cuerpo de la petición tiene un tope de bytes (valor **pendiente**, lo fija el plan) que se revisa **antes** de contar caracteres. Todo esto se valida en la aplicación **antes de llegar a la base**, para que un rechazo de la base no escriba el texto en su registro. La respuesta 422 nunca repite el texto enviado. | Prueba: solo espacios, 422; 2001 caracteres, 422; 2000 emojis se aceptan; un carácter de control o uno de cambio de dirección, 422; un emoji compuesto (como 👩‍⚕️) se acepta y cuenta por sus puntos de código; un cuerpo mayor que el tope de bytes, 413; la respuesta 422 no contiene el texto. | LID-MEN-015 (puntos de código); WL MIN-MEN-010 (cuenta en UTF-16 y no filtra caracteres de control); `docs/AMENAZAS.md` (el `DETAIL` de un error de la base trae la fila). **Propuesta**; el rechazo de caracteres de control y de cambio de dirección: lectura confirmada por David (2026-12-18) |
| MEN-011 | El texto se **muestra escapado**, como texto plano: nunca se interpreta como código ni como formato, y las direcciones web no se vuelven enlaces. | Prueba: un mensaje con `<script>` o con una dirección web se ve como texto en la pantalla del laboratorio y en la del portal. | LID-MEN-016; WL MIN-MEN-010. Que no se vuelvan enlaces: lectura confirmada por David, 2026-12-18 (evita que un mensaje lleve a una página falsa) |
| MEN-012 | **Sin adjuntos, sin edición y sin borrado.** Los archivos van en los archivos de la orden (ARC, ORD-140 a ORD-144). Un mensaje no se puede cambiar ni borrar: **la base lo impide**, también a la cuenta de la aplicación. | Prueba en la base: `UPDATE` y `DELETE` sobre un mensaje fallan con la cuenta de la aplicación; no existe operación de editar ni de borrar. La cuenta dueña de la base sí podría cambiarlo: es el hallazgo ya aceptado de `docs/AMENAZAS.md` (2026-12-11), que esta SPEC no amplía (ver D-MEN-06). | LID-MEN-016, LID-MEN-018 (la base lo impide); WL MIN-MEN-011, MIN-MEN-013 (solo porque no hay botón). ARC deja los adjuntos a MEN (SPEC-ARCHIVOS §1). **Propuesta** |
| MEN-013 | Cada mensaje guarda **quién lo escribió** (su relación con el laboratorio), su lado, y su **nombre y rol tal como eran al escribirlo**; la hora la pone la base. Nada de eso sale de lo que manda el navegador. Cambiar después el nombre o el rol de la persona no cambia los mensajes viejos. | Prueba: se renombra a la persona y el mensaje viejo conserva el nombre de entonces; mandar otro autor u otra hora en la petición, 422. | LID-MEN-019; corrige WL R12 (nombre y rol actuales). GEN-003. **Propuesta** |
| MEN-014 | **Envío sin duplicados:** cada envío lleva una llave (un UUID) que es única por laboratorio, autor y orden. Repetirla con el mismo texto devuelve el mismo mensaje sin crear otro; repetirla con otro texto responde 409. Cada mensaje lleva un número consecutivo dentro de su orden. | Prueba: la misma petición dos veces, a la vez, deja un mensaje; la misma llave con otro texto, 409; la llave de otra persona no devuelve su mensaje. | LID-MEN-020; corrige WL R13 (un reintento duplica). **Propuesta** |
| MEN-015 | **Topes:** como máximo N mensajes por persona por minuto y M **por persona y orden** por día (así nadie agota el cupo de la otra parte); pasarlos responde 429. El tope se revisa **después** de la sesión, el permiso y el acceso a la orden: a quien no puede leer la orden le responde 404, nunca 429. Los valores los propone el agente a David **antes de construir** (en WL: 60 por minuto por persona; en LID, ninguno). El tope se cuenta en el servidor, no en la memoria de un solo proceso. | Prueba: el mensaje N+1 en un minuto responde 429; el M+1 del día de una persona en una orden, también, y la otra parte sigue escribiendo; una orden ajena con el tope agotado responde 404. | Cierra HL-MEN-5 y WL R13. **Propuesta**; valores **pendientes** |
| MEN-016 | **Qué ve cada parte del autor.** El dentista ve, de cada mensaje del laboratorio, el lado, la hora y el **nombre** con que el laboratorio conoce a esa persona (ACC-003), congelado al escribir (MEN-013); **nunca** el rol, el identificador de la relación ni otro dato de la persona del laboratorio. El personal ve del dentista el nombre de su ficha (CLI-024). La respuesta del portal se arma con una lista cerrada de campos. | Prueba: la respuesta del hilo al dentista no trae rol ni identificador de quien escribió en el laboratorio, y sí trae su nombre congelado; un campo fuera de la lista cerrada no sale. | **Decidido (D-MEN-09 a, David 2026-12-18).** LID manda nombre y rol a las dos partes (`captura-mensajes.js:78`); WL muestra al dentista el nombre del personal (MIN-POR-034 de `portal-2026-12-13.md`). ORD-104 deja el técnico fuera de lo que ve el dentista (lectura por confirmar en ORD) |

### 3.3 Estados de la orden (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| MEN-020 | Se escribe en las órdenes **En revisión, Aprobada, En proceso y Terminada**. En **Entregada y Cancelada** el hilo es **de solo lectura**: se lee y se marca leído, no se escribe (422). La respuesta del hilo dice si se puede escribir. | Prueba por estado: escribir en una Entregada, 422; leer y marcar, sí. | LID-MEN-023; WL MIN-MEN-015 (coinciden). ORD-040 (estados), ORD-063 (Entregada y Cancelada no se editan). **Propuesta** |
| MEN-021 | El estado se comprueba **en la misma operación** que guarda el mensaje, con la orden bloqueada: si la orden se cancela mientras tanto, el mensaje no se guarda. | Prueba: con una cancelación a la vez que un envío, o se guarda el mensaje antes de cancelar o se rechaza; nunca queda un mensaje posterior a la cancelación. | LID-MEN-023 (la base lo refuerza); corrige WL R15. **Propuesta** |
| MEN-022 | Qué pasa con el hilo en un laboratorio que no está en estado normal: **pendiente** de GEN-005 y LAB-030. Mientras no se decida, todo laboratorio opera normalmente (LAB-030). | — | GEN-005, LAB-030. WL: en solo lectura no se escribe ni se marca (MIN-MEN-016, R11) |

### 3.4 Leídos y no leídos (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| MEN-030 | La lectura es **por persona**: cada persona guarda «hasta qué mensaje leí» en ese hilo. La marca solo avanza y no pasa del último mensaje. | Prueba: dos personas del laboratorio; una lee y el contador de la otra no cambia; marcar más allá del último, 422; marcar hacia atrás no cambia nada. | LID-MEN-025, LID-MEN-026; corrige WL MIN-MEN-018 y R4 (una sola marca por lado). **Decidido (D-MEN-05, David 2026-12-18)** |
| MEN-031 | **Leer no marca leído.** La marca se manda con una operación aparte, cuando el hilo **está a la vista** en la pantalla, y solo hasta el último mensaje mostrado. Abrir la orden sin ver el hilo no marca nada. | Prueba de pantalla: abrir el detalle de la orden con el hilo fuera de la vista no mueve la marca; un mensaje que llega después de cargar no queda marcado. | LID-MEN-028; corrige WL R4 y MIN-MEN-019. «A la vista»: lectura confirmada por David (2026-12-18) |
| MEN-032 | **No leídos** de una persona en una orden: los mensajes **del otro lado** posteriores a su marca. Sus mensajes y los de sus compañeros de lado no cuentan. | Prueba: un compañero del laboratorio escribe al dentista y mi contador no sube; el dentista escribe y sube. | **Decidido (D-MEN-05, David 2026-12-18).** LID cuenta también los de los compañeros: cuenta todo mensaje cuyo autor no es la persona (LID-MEN-027; el carril C lo comprobó en `captura-mensajes.js:79, 92`); WL cuenta por lado (MIN-MEN-018) |
| MEN-033 | **Contador para listas:** la lista de órdenes trae, por orden, cuántos mensajes no leídos tiene quien mira. Lo calcula el servidor con la misma autorización de cada orden, como máximo para 100 órdenes por consulta, y omite las que la persona no puede leer. Pedirlo no marca leído. | Prueba: una orden que la persona no puede leer no aparece en la respuesta; pedir el contador no mueve la marca. | LID-MEN-029; WL MIN-MEN-021. **Propuesta** |
| MEN-034 | La **campanita** cuenta avisos (NOT-032), no mensajes: un mensaje nuevo suma como mucho **un** aviso, y el número de mensajes no leídos se ve en cada orden (MEN-033). | Prueba: un mensaje nuevo sube la campanita en uno, no en dos. | NOT-032 (le deja a MEN cómo se cuentan los mensajes); corrige WL R14. **Propuesta** |
| MEN-035 | El hilo se pide **por páginas** a partir de un número de mensaje: 50 por defecto y 200 como máximo. Un mensaje nuevo aparece sin recargar la página en el tiempo que fije el plan para los avisos (NOT-036). | Prueba: con 250 mensajes, la primera página trae 50 y pedir 500 se limita a 200; un mensaje nuevo aparece en la otra pantalla dentro del tiempo fijado. | LID-MEN-030; corrige WL R13 (descarga todo el hilo cada 20 segundos); NOT-036. **Propuesta** |

### 3.5 Avisos de mensaje (ola 1a, salvo el push)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| MEN-040 | Un mensaje nuevo genera el aviso «mensaje nuevo en una orden», un tipo del catálogo de NOT (NOT-001), **de operación** (NOT-050). El aviso se anota en la misma operación que el mensaje (NOT-010): si no se puede anotar, el mensaje no se guarda. Quien escribe no recibe su propio aviso (NOT-035). | Prueba: con el aviso fallando al anotarse, el mensaje no queda; el autor no está entre los destinatarios. | NOT-001, NOT-010 (decidido, D-NOT-06), NOT-035, NOT-050. LID anota el aviso en la misma operación que el mensaje (`captura-mensajes.js:48-60`, comprobado por el carril C); WL no espera al aviso (MIN-MEN-023) |
| MEN-041 | **A quién le llega:** si escribe el laboratorio, al usuario del portal de la ficha de la orden, si está activo (CLI-020, CLI-021). Si escribe el dentista, a quienes tienen «escribir mensajes a clientes» y pueden leer esa orden (ORD-103). El aviso de mensaje es **por persona**: el servidor resuelve los destinatarios al anotarlo y deja uno para cada uno (NOT-004 permite «una persona concreta»). Se revisa al enviar (NOT-005) y al mostrar: quien ya no puede leer la orden no lo recibe ni lo ve. | Prueba: un mensaje del dentista avisa a Recepción (con el permiso) y no a Contabilidad (sin él); a un técnico que no tiene la orden asignada, no le llega; tras quitarle el acceso a la orden, el aviso desaparece de su lista. | **Decidido (D-MEN-02, David 2026-12-18).** LID avisa a quien tiene «revisar órdenes» (LID-MEN-031) y a quien envió o pidió la orden (LID-MEN-032); WL avisa solo a Producción y Administrador (R6). Aviso por persona en vez de por permiso, y revisarlo también al mostrar (como LID-MEN-034): lectura confirmada por David (2026-12-18) (lo pide MEN-042) |
| MEN-042 | **Agrupar:** cada persona tiene, como mucho, **un** aviso de mensaje sin leer por orden. El aviso recuerda hasta qué mensaje cubre: mientras siga sin leer, un mensaje nuevo de esa orden lo extiende y no crea otro (ni otro correo ni otro push). Queda leído cuando la persona lee el hilo **hasta ese mensaje**; un mensaje que llegue después vuelve a avisar. Que nunca haya dos avisos sin leer de la misma orden para la misma persona lo garantiza la base o una operación atómica, y cómo se evita que una carrera entre enviar y marcar pierda un aviso lo fija el plan (por ejemplo, una comparación atómica sobre la marca, sin bloquear la orden); un choque de dos envíos nunca descarta el mensaje. | Prueba: tres mensajes seguidos dejan un aviso; la persona lee el hilo y el siguiente mensaje crea un aviso nuevo; dos mensajes a la vez dejan un aviso y dos mensajes; con un envío y una marca simultáneos, el mensaje nuevo queda con su aviso sin leer. | **Decidido (D-MEN-04, David 2026-12-18).** Corrige WL R1 (leer el chat no apaga el aviso y ya no vuelve a sonar) y HL-MEN-5 (LID manda uno por mensaje). NOT-014 deja a MEN qué se agrupa |
| MEN-043 | **Qué lleva el aviso, por canal.** Dentro del sistema: el folio de la orden y de qué lado vino el mensaje («del laboratorio» o «del cliente»). **Correo:** el folio para identificar la orden (D-NOT-03), el texto fijo del tipo y el nombre del laboratorio dentro del correo, como todo correo de la plataforma (D-NOT-09). **Push (1b):** el texto corto y fijo de NOT-041, que nombra al laboratorio (NOT-044), sin folio. **Nunca**, en ningún canal, el texto del mensaje, el nombre del paciente ni el de quien escribió. | Prueba por canal: ningún aviso contiene el texto, el paciente ni el autor; el correo solo identifica la orden por su folio. | D-NOT-03, NOT-006, NOT-041 (fuera del sistema). Dentro del sistema: LID-MEN-033 (folio y autor, nunca el texto ni el paciente); WL muestra el paciente en la campanita (MIN-MEN-021). Dentro del sistema sin paciente: lectura confirmada por David (2026-12-18) |
| MEN-044 | **Canales:** dentro del sistema, siempre; **correo, solo al dentista**, con el contenido de MEN-043, y apagable por él (D-NOT-04): para eso, la preferencia de este correo entra en la ola 1a con él, como excepción a NOT §1, que solo adelanta la del correo de órdenes; **push**, a las dos partes, desde la ola 1b (D-NOT-02). El personal del laboratorio no recibe correo por mensajes. Este correo **no se enciende en un ambiente real** hasta que tengan valor el tope diario de NOT-015 y los de MEN-015 **y** la preferencia para apagarlo exista en NOT (excepción a NOT §1). | Prueba: un mensaje del laboratorio manda un correo al dentista que identifica la orden solo por su folio y no lleva paciente, importes ni texto del mensaje; pasado el tope diario, el correo no sale; un mensaje del dentista no manda correos al personal; el dentista apaga el correo y deja de recibirlo. | **Decidido (D-MEN-03 a, David 2026-12-18)**, también la excepción a NOT §1. LID: solo dentro del sistema (LID-MEN-035); WL: dentro del sistema y push, sin correo (MIN-MEN-025) |

### 3.6 Aislamiento y seguridad (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| MEN-050 | Mensajes y marcas de lectura guardan **su propio** `laboratorio_id` (GEN-101) y la base impide leerlos o escribirlos desde otro laboratorio: seguridad por filas **activada y forzada**, con políticas de lectura y de escritura. La política de escritura de las marcas solo deja escribir la de la persona de la sesión (que ADR-0002 admita una política por persona lo confirma el plan). Orden, autor y marca se ligan con llaves foráneas que incluyen `laboratorio_id`, así que la base impide ligar un mensaje con una orden o una persona de otro laboratorio. | Prueba contra base real: desde A, cero mensajes de B, también con la cuenta dueña de las tablas mientras `FORCE` esté activo (quitarlo es el hallazgo aceptado de `docs/AMENAZAS.md`); insertar un mensaje de A sobre una orden de B, o con un autor de B, falla en la base; escribir la marca de otra persona falla. | **Derivado de reglas vigentes:** GEN-100, GEN-101; `AGENTS.md` §4. Cierra HL-MEN-4 (LID no la fuerza) y WL R3 (WL no guarda el laboratorio ni separa en la base) |
| MEN-051 | **Permisos mínimos en la base:** la cuenta de la aplicación solo lee e inserta mensajes; en las marcas de lectura, solo inserta y cambia **la columna de la marca** (permiso por columna). Que la marca solo avance y no pase del último mensaje lo impone también la base. Nunca `GRANT` a `PUBLIC`. | Revisión de la migración y prueba en SQL: `UPDATE` de un mensaje falla; `DELETE` de una marca falla; cambiar otra columna de la marca falla; bajar la marca o pasarla del último, falla en la base. | LID-MEN-040; `AGENTS.md` §4. **Propuesta** |
| MEN-052 | El laboratorio sale de la sesión y el autor de la sesión (GEN-003). La petición solo trae el texto, la orden y la llave contra duplicados. | Prueba: mandar otro laboratorio, otro autor u otro lado en la petición, 422. | LID-MEN-038; WL MIN-MEN-005 (coinciden). GEN-003. **Propuesta** |
| MEN-053 | Un dentista que trabaja con varios laboratorios ve, en cada sesión, **solo** los hilos, contadores y avisos de **ese** laboratorio. | Prueba: un dentista con órdenes en A y en B, con sesión en A, no recibe nada de B en hilos, contadores ni avisos. | GEN-006 (decidido); GEN-102 (por validar); NOT-003. Corrige WL R5 y MIN-MEN-022 |
| MEN-054 | Una orden de otro laboratorio, de otra ficha o que la persona no puede leer responde **404, idéntico** a una que no existe, en todas las operaciones de MEN y por las dos vías (laboratorio y portal). Cada operación tiene su prueba contra base real de que otro laboratorio recibe 404. | Prueba de aislamiento contra base real por operación (leer, escribir, marcar, contadores): mismo código, mismo cuerpo. | **Decidido:** GEN-004, GEN-104, `AGENTS.md` §4, ORD-102. Corrige LID-MEN-041 y HL-MEN-2 (el portal recibe 403; C8) |
| MEN-055 | Las rutas del personal no sirven a usuarios del portal ni al revés (como en ORD). En el portal ninguna petición elige cliente ni laboratorio. | Prueba: un usuario del portal llama a la ruta del personal, 403. | ORD sección 2; LID-MEN-043 (el contexto viaja en la petición pero se revalida): en 2.0 no viaja. **Propuesta** |
| MEN-056 | **Operador de la plataforma:** fuera del modo acompañamiento no lee hilos (GEN-011). Dentro, solo lee, no marca leídos ni escribe, y cada consulta queda en la bitácora (GEN-110, AUD-022, con ADM). | Prueba (ola 1a): el operador no tiene sesión de ningún laboratorio, así que toda operación de MEN le responde 403, como dice GEN-016 (401 queda para quien no tiene sesión), antes de buscar la orden, y nunca recibe un mensaje. | **Decidido:** GEN-011, GEN-110. Corrige WL R2 y MIN-MEN-008 |
| MEN-057 | **Las notas internas no se mezclan con el hilo.** Las notas del laboratorio (ORD-066; por D-MEN-08 c, una lista con autor y hora, solo anexar) viven en ORD: nunca aparecen en el hilo, ni en sus contadores, avisos, correos o respuestas del portal, y escribir una nota no genera aviso de mensaje. | Prueba de API: tras agregar una nota, el hilo, el contador y los avisos no cambian; la respuesta del hilo al dentista y al personal no trae notas; el detalle, el historial (ORD-112) y la exportación que recibe el dentista no traen notas. | **Decidido (D-MEN-08 c, David 2026-12-18)**; GEN-022, ORD-066. La forma de la nota la escribe el carril B en ORD |

### 3.7 Conservación, registros y datos personales (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| MEN-060 | **Los mensajes no se borran** desde la aplicación: una orden no se elimina (ORD-126), y ninguna llave foránea borra mensajes en cascada. Qué pasa al purgar un laboratorio es de LAB (LAB-051, LAB-052). Cómo se atiende una petición de borrar un mensaje que trae datos del paciente: **pendiente** de GEN-131, como los motivos de ORD-052. | Prueba en la base: no hay borrado en cascada hacia los mensajes; la cuenta de la aplicación no puede borrarlos. | ORD-126; corrige WL R9 y MIN-MEN-029 (borra el chat con la orden). **Propuesta** |
| MEN-061 | **El texto de un mensaje es un dato sensible** (puede traer datos del paciente, GEN-131): vive solo en el hilo. No se copia a avisos, correos, push, historial de la orden, bitácora, registros técnicos (también el de la base: MEN-010), direcciones web, mensajes de error ni analítica. Las respuestas del hilo piden **no guardarse en caché** (tampoco en el almacenamiento de la aplicación instalada en el teléfono). | Revisión de seguridad y prueba: tras enviar un mensaje con un texto marcado, ese texto no aparece en ningún aviso, entrada de bitácora, historial ni registro técnico; la respuesta del hilo lleva `Cache-Control: no-store`. | **Derivado de reglas vigentes:** GEN-130, GEN-131, AUD-005, NOT-006. No guardar en caché: lectura confirmada por David (2026-12-18), como ORD-105. Cierra HL-MEN-3 (LID copia 200 caracteres de la nota al evento) |
| MEN-062 | **Bitácora e historial:** marcar leído no deja entrada en ningún lado, y enviar un mensaje no deja entrada en el historial de la orden (el hilo ya cuenta la conversación). Enviar sí deja entrada en la bitácora del laboratorio (D-MEN-06 b): cada envío deja en la misma operación una entrada (en la ola 1a, sin encadenar; la cadena llega con AUD-062 en la 1b; el tipo «mensaje enviado» debe estar en la lista cerrada de AUD-023 antes de construir MEN) con la orden, el número del mensaje, el lado y la **huella del mensaje, nunca su texto**: una huella con clave (HMAC) que cubre orden, número, lado, autor, hora y texto, para que nadie que lea la bitácora pueda adivinar un texto corto. Así entra en las huellas encadenadas de AUD-062. | Prueba: enviar deja una entrada sin el texto y con la huella; la huella de «ok» no es la misma en dos mensajes; el plan mide que la cadena de AUD-062 no frene los envíos; con la bitácora fallando, el mensaje no se guarda (AUD-011); marcar leído no deja entrada. | **Decidido (D-MEN-06 b, David 2026-12-18)**; entra con AUD-062 (ola 1b). LID deja evento y bitácora sin el texto (LID-MEN-044); WL no deja nada (§4.6 del minado). AUD-023 solo obliga a las acciones de seguridad y de dinero |
| MEN-063 | Los errores de MEN llegan al **manejador central**, con su código y sin datos personales (`docs/reglas/estilo.md`, reglas 10 a 13). Un error del servidor queda registrado sin el texto del mensaje. | Prueba: con la base fallando al guardar, la respuesta es 500 sin detalles y el error queda en el registro técnico sin el texto. | Corrige WL R10 (las rutas atrapan todo y no registran nada). **Derivado de** `docs/reglas/estilo.md` |
| MEN-064 | **Exportación de los datos del laboratorio:** qué incluye es de LAB (LAB-042, pendiente). MEN propone que los mensajes vayan en ella; lo decide LAB. | — | LAB-042. WL no los exporta (MIN-MEN-030). Va en «Para la sesión principal» |

### 3.8 Lo que no entra en la ola 1a
| ID | Qué | Cuándo | Fuente |
|---|---|---|---|
| MEN-070 | **Push** del aviso de mensaje, a las dos partes, con el texto corto y fijo de NOT-041. | Ola 1b (D-NOT-02, decidido) | NOT-040, NOT-041; WL MIN-MEN-025 |
| MEN-071 | **«Marcar como no leído»:** la persona regresa su propia marca a un mensaje anterior. Solo mueve su marca, no la de nadie más. | **Propuesta: ola 1b** (sección 8.3) | WL MIN-MEN-020 (para todo su lado); LID no lo tiene (LID-MEN-026: la marca solo avanza) |
| MEN-072 | **Señalar un trabajo** de la orden desde un mensaje («esto es por el puente 14-16»). | **Propuesta: después de la ola 1b** (sección 8.3) | LID-MEN-017; WL no lo tiene |
| MEN-073 | **Mensajes de las clínicas** (administración, dentistas y personal de clínica, su alcance por dentista o sede, y el chat condicionado a la configuración del portal de la clínica). | Ola 2, con CLN | LID-MEN-003, LID-MEN-004, LID-MEN-006; GEN-007, GEN-025 a GEN-029 |
| MEN-074 | **Modo acompañamiento** del operador sobre los hilos. | Con ADM (ola 1b) | GEN-110; SPEC general §7 |

## 4. Datos
- **Mensaje** (con `laboratorio_id`; seguridad por filas activada y forzada): orden, número consecutivo en la orden,
  lado, quién lo escribió (su relación con el laboratorio), nombre y rol congelados, texto, hora (la pone la base) y
  la llave contra duplicados. Sin columna de adjuntos. No se cambia ni se borra.
- **Marca de lectura** (con `laboratorio_id`; seguridad por filas activada y forzada): persona, orden y hasta qué
  número leyó. Una por persona y orden.
- **Avisos:** los de NOT (NOT-002), con la orden como asunto; MEN no guarda avisos propios.
- **Dinero:** ninguno.
- **Datos personales:** el texto (sensible, MEN-061) y el nombre congelado del autor (GEN-130: no va en registros
  técnicos ni en errores).
- **Para la migración (D-MEN-07):** en WL un mensaje no guarda su laboratorio (se deduce de su orden), la lectura es
  por lado y el nombre del autor se calcula al leer (`mensajes-2026-12-13.md` §5).

## 5. Casos de error
Forma: `{ error: { codigo, mensaje } }` (`docs/reglas/estilo.md`, regla 11). Los códigos exactos los fija la
implementación y se anotan aquí en su PR.

| Caso | Respuesta |
|---|---|
| Sin sesión | 401 |
| Sin el permiso de la operación (MEN-002) | 403, antes de buscar la orden (GEN-016) |
| Orden ajena, de otra ficha, que no puede leer o inexistente | 404 idéntico (MEN-054) |
| Texto vacío, largo o con caracteres de control; campo que la petición no debe traer | 422 con el campo |
| Escribir en una orden Entregada o Cancelada | 422 (MEN-020) |
| Marca más allá del último mensaje | 422 (MEN-030) |
| Cuerpo de la petición mayor que el tope de bytes | 413 (MEN-010) |
| La misma llave contra duplicados con otro texto | 409 (MEN-014) |
| Tope de frecuencia | 429 (MEN-015), solo después de comprobar el acceso a la orden |
| El aviso no se puede anotar | 500 sin detalles; el mensaje no se guarda (MEN-040) |

## 6. Fuera de alcance
- Notas internas del laboratorio: ORD (ORD-066). David eligió D-MEN-08 (c): una lista con autor y hora, solo anexar,
  sin tipos ni estados; la enmienda de ORD la escribe el carril B. MEN solo garantiza que no se mezclen con el hilo
  (MEN-057).
- Archivos de la orden: ARC y ORD (ORD-140 a ORD-144). Los choques de archivos con LID (C10, C12, C13) van en el
  paquete de SPEC-PORTAL.
- El mecanismo de los avisos, el correo y el push: NOT.
- Pantallas del portal: POR.
- El asistente de soporte de WL (bot): no es chat entre laboratorio y dentista (WL §4.8 del minado); SOP, ola 2.
- Mensajería externa (WhatsApp u otra): ni LID ni WL la tienen.

## 7. Lo que LID hace distinto y no se adopta (ya decidido en otra SPEC)
| Choque | LID | Lo que rige (decidido) |
|---|---|---|
| C8 | El portal recibe 403 ante una orden ajena en el chat (LID-MEN-041) | 404 idéntico: GEN-004, `AGENTS.md` §4, ORD-102 (MEN-054) |
| — | Sesión del portal sin vencimiento, invitación por código y los demás choques del portal (C5, C6, C7, C9, C11) | Se tratan en SPEC-PORTAL |

## 8. Decisiones para David (paquete D-MEN)

### 8.1 Paquete
| ID | Qué decido | Qué hace LID | Qué hace Web-LABDEN | Opciones | Riesgo | Recomendación del agente |
|---|---|---|---|---|---|---|
| D-MEN-01 | **¿Escribir al cliente pide un permiso propio?** (MEN-002) | No: escribe quien lee la orden, todos los roles (LID-MEN-002) | No: escribe quien ve la orden, también Contabilidad (R8) | (a) Permiso propio «escribir mensajes a clientes», con Administrador, Gerente, Recepción, Recepción y aprobación y Producción de partida; (b) como LID y WL: basta leer la orden | Con (b), alguien de solo consulta escribe al dentista en nombre del laboratorio y no hay cómo quitárselo sin quitarle la orden (HL-MEN-1). Con (a), un permiso más en la plantilla | **(a)**. **Decidido por David (2026-12-18): (a)** |
| D-MEN-02 | **¿A quién del laboratorio le avisa un mensaje del dentista?** (MEN-041) | A quien tiene «revisar órdenes» (LID-MEN-031) | A Producción y Administrador; Recepción no se entera (R6) | (a) A quienes pueden escribirle (D-MEN-01) y pueden leer esa orden; (b) a un permiso aparte «recibir avisos de mensajes»; (c) solo al técnico asignado y a quien capturó | (b) suma otro permiso. (c) deja sin aviso una orden sin técnico. Con (a) el aviso llega a quien puede contestar | **(a)**. **Decidido por David (2026-12-18): (a)** |
| D-MEN-03 | **Canales del aviso de mensaje** (MEN-044; NOT lo deja a MEN) | Solo dentro del sistema (LID-MEN-035) | Dentro del sistema y push; sin correo (MIN-MEN-025) | (a) Dentro del sistema para todos; correo solo al dentista, con el folio (D-NOT-03) y apagable (D-NOT-04), con su preferencia adelantada a la 1a como excepción a NOT §1; push para todos en la 1b; (b) como (a) sin correo; (c) correo también al personal | Con (b), en la ola 1a (sin push) un dentista que no entra al sistema no se entera. Con (c), el personal recibe un correo por cada conversación. Con (a), una cuenta del laboratorio comprometida podría mandar correos a muchos dentistas: los frena la agrupación (D-MEN-04), los topes (MEN-015) y el tope diario por laboratorio ya decidido (NOT-015, D-NOT-08) | **(a)**. **Decidido por David (2026-12-18): (a)**, correo agrupado y apagable |
| D-MEN-04 | **¿Se agrupan los avisos?** (MEN-042; NOT-014 lo deja a MEN) | Uno por mensaje, sin agrupar (LID-MEN-033) | Uno por orden mientras siga sin leer, pero leer el chat no lo apaga: tras el primero ya no suena (R1) | (a) Uno por orden y persona mientras siga sin leer; leer el hilo lo apaga y el siguiente mensaje vuelve a avisar; (b) uno por mensaje, como LID | (b) llena la campanita y el correo del dentista con una conversación larga, y es más simple de construir. (a) cuesta una regla más: el aviso recuerda hasta qué mensaje cubre y leer el hilo lo apaga; sin eso, vuelve el defecto R1 de WL | **(a)**. **Decidido por David (2026-12-18): (a)** |
| D-MEN-05 | **¿Cómo se cuentan los leídos?** (MEN-030, MEN-032) | Por persona; cuentan los mensajes de cualquier otra persona, también de los compañeros (LID-MEN-027; comprobado en `captura-mensajes.js:79, 92`) | Por lado: una sola marca para todo el laboratorio, puesta al abrir la orden (R4) | (a) Por persona; cuentan solo los del otro lado; (b) por persona, como LID; (c) por lado, como WL | (c) da por leído lo que nadie vio (R4). (b) hace que cada respuesta de un compañero sume al contador de todo el laboratorio | **(a)**. **Decidido por David (2026-12-18): (a)** |
| D-MEN-06 | **¿Cada mensaje deja entrada en la bitácora o en el historial de la orden?** (MEN-062) | Sí, sin el texto (LID-MEN-044) | No (§4.6 del minado) | (a) No: el hilo, que no se edita ni se borra, ya es el registro; (b) sí, sin el texto, con una huella con clave del mensaje | (b) duplica un registro que ya es de solo anexar y agranda la bitácora. Con (a), el hilo **no entra** en las huellas encadenadas de la bitácora (AUD-062, ola 1b): un cambio hecho directo en la base con la cuenta dueña (hallazgo aceptado de `docs/AMENAZAS.md`) no se detectaría en una disputa con un dentista. Con (b), la huella en la bitácora sí lo deja ver | **(b)**: la entrada no lleva el texto, solo la huella del mensaje, y así una disputa se puede comprobar. **Decidido por David (2026-12-18): (b)** |
| D-MEN-07 | **¿Qué se migra de WL?** | — | El chat de cada orden, sin laboratorio propio, con lectura por lado y nombre del autor calculado al leer | (a) Todos los mensajes de las órdenes que se migren, con su laboratorio sacado de la orden, **su hora original**, el nombre y rol que tenga cada autor el día de la migración, y todo marcado como leído para todos en esa fecha. Como la hora la pone la base (MEN-013) y los mensajes no se cambian (MEN-012), la migración los escribe por una vía propia de MIG, registrada y con el OK de David; (b) lo mismo, pero conservando como no leído lo que el otro lado no había leído; (c) no migrar los mensajes | (c) pierde la conversación de órdenes vivas. (b) convierte una marca por lado en marcas por persona, una regla más y dudosa. Con (a) nadie ve como nuevo un mensaje viejo | **(a)**. **Decidido por David (2026-12-18): (a)** |
| D-MEN-08 | **Notas internas: ¿texto o registro?** (choque **C4** con ORD-066; tabla 8.2) | Una tabla de notas con autor, tipo, prioridad, estado, responsable y menciones; no se borran (LID-MEN-008 a 014) | Un texto de la orden que solo ve el personal (MIN-MEN-014) | (a) Como está aprobado: un texto (ORD-066); (b) como LID; (c) salida intermedia: una lista de notas con autor y hora, solo anexar, sin tipos, estados ni responsables | Ver tabla 8.2 | **(a)** para la ola 1a. **Decidido por David (2026-12-18): (c)** |
| D-MEN-09 | **¿Qué ve el dentista de quien le escribe en el laboratorio?** (MEN-016) | Nombre y rol de la persona, congelados (`captura-mensajes.js:78`) | El nombre de la persona (MIN-POR-034 de `portal-2026-12-13.md`) | (a) El nombre con que el laboratorio conoce a la persona (ACC-003), sin rol; (b) solo «Laboratorio», sin nombre; (c) como LID, nombre y rol | (b) le quita al dentista saber con quién habla, que hoy tiene en WL. (c) muestra la organización interna. Con (a) ve un nombre, como hoy | **(a)**. **Decidido por David (2026-12-18): (a)** |

### 8.2 C4, lado a lado
| | (a) Regla aprobada (ORD-066) | (b) Como LID | (c) Salida intermedia |
|---|---|---|---|
| **Qué es** | Un texto de la orden, que solo ve y edita el personal | Una tabla de notas con autor, tipo, prioridad, estado (abierta, resuelta, cancelada, archivada), responsable, fecha límite y menciones; se editan con versión y no se borran | Una lista de notas: cada una con autor y hora; se agregan, no se editan ni se borran |
| **Quién sabe qué escribió quién** | El historial dice «cambió» con quién y cuándo, sin el texto (ORD-110, ORD-111) | Cada nota tiene su autor | Cada nota tiene su autor |
| **Reglas de otras SPEC que cambian** | Ninguna | **Cuatro:** ORD-066, ORD-061 y ORD-R04 (notas como campo de «editar datos operativos») y ORD-111 (historial de la nota); además se agregan un permiso y la máquina de estados de la nota | **Cuatro:** ORD-066, ORD-061, ORD-R04 y ORD-111 |
| **Lo que es propio del cliente de LID** | — | Las listas fijas de categorías y tipos, sus enlaces a partidas, estaciones e inventario (minado §7): no se proponen | — |
| **Migración desde WL** | Directa: el texto pasa igual | El texto de WL entraría como una sola nota sin tipo | El texto de WL entra como una sola nota |
| **Riesgo** | Se puede sobrescribir lo que escribió otro | Varios parches y un flujo de tareas que ningún laboratorio de WL usa hoy | Poco: una tabla de solo anexar |

**Recomendación:** (a) en la ola 1a, porque no cambia nada aprobado y WL funciona así; si los laboratorios migrados
piden saber quién escribió cada nota, (c) después. (b) necesita más de un parche; por tu regla de mantenerlo simple,
no la recomiendo.

**Decidido por David (2026-12-18): (c).** Las notas pasan a ser una lista con autor y hora, solo anexar, sin tipos ni
estados. La enmienda de ORD-066, ORD-061, ORD-R04 y ORD-111 la escribe el carril B; MEN no edita ORD y solo fija que
las notas siguen fuera del hilo y nunca llegan al dentista (MEN-057).

### 8.3 Lo que tiene uno y no el otro (secciones 9 y 10 del minado)
Ninguno se descarta en silencio. Lo que dice «ola 1a» ya está escrito como requisito; lo demás, en 3.8.

| Qué | Lo tiene | Ola (aprobada con la SPEC) | Por qué |
|---|---|---|---|
| Lectura por persona, separada de abrir la orden | LID | **1a** (MEN-030, MEN-031; D-MEN-05) | Corrige R4 de WL |
| Mensajes que la base no deja cambiar, con autor congelado y sin duplicados | LID | **1a** (MEN-012 a MEN-014) | Cierra R12 y R13 de WL |
| Aviso a quien puede contestar | LID (por permiso) | **1a** (MEN-041; D-MEN-02) | Corrige R6 de WL |
| Señalar un trabajo de la orden | LID | **Después de la 1b** (MEN-072) | WL no lo tiene; no hace falta para migrar |
| Notas internas como registro | LID | **En ORD**; la ola la fija la enmienda del carril B (D-MEN-08 c: lista con autor y hora, sin tipos ni estados) | Enmienda de ORD a cargo del carril B |
| Correo del aviso de mensaje | Ninguno (NOT lo permite) | **1a, solo al dentista** (D-MEN-03) | Sin push en la 1a, es la única forma de que el dentista se entere fuera del sistema |
| Push del aviso de mensaje | WL | **1b** (MEN-070; decidido, D-NOT-02) | — |
| «Marcar como no leído» | WL | **1b** (MEN-071) | WL lo ofrece (MIN-MEN-020) y sus laboratorios van a migrar; si lo usan, por confirmar. No hace falta el primer día y es una sola regla |
| Cotización, solicitudes de cambio, devolución, secciones del portal, estado de cuenta, resumen por tipos, recepción de pedidos solo digitales (minado §9); calendario, estación visible, archivar y varios laboratorios (minado §10) | LID o WL | Van en SPEC-PORTAL, sección 8.4 | Son del portal |

### 8.4 Lecturas confirmadas por David (2026-12-18)
1. El laboratorio puede escribir a un cliente sin usuario del portal; la pantalla le avisa que no lo verá (MEN-005).
2. Se rechazan los caracteres de control salvo el salto de línea (MEN-010).
3. Las direcciones web de un mensaje no se vuelven enlaces (MEN-011).
4. «A la vista» quiere decir que el hilo se ve en la pantalla, no que la orden esté abierta (MEN-031).
5. El aviso dentro del sistema tampoco lleva el nombre del paciente (MEN-043).
6. Los topes se cuentan por persona por minuto y por persona y orden por día; los valores, antes de construir (MEN-015).
7. El aviso de mensaje es uno por persona, no uno por permiso (MEN-041).
8. Se rechazan los caracteres de cambio de dirección de lectura (MEN-010) y las respuestas del hilo no se guardan en caché (MEN-061).
9. La misma llave con otro texto responde 409 (MEN-014).

## 9. Para la sesión principal
Son propuestas: lo que cambia otro documento lo aplica la sesión principal.
- **SPEC general §5, fila MEN:** `SPEC-MENSAJES.md`; depende de ORD, NOT, ACC y CLI; ola 1a; estado **aprobada (David,
  2026-12-18)**.
- **Permisos nuevos (ACC-044):** «escribir mensajes a clientes», con los roles de D-MEN-01.
- **Catálogo de NOT (NOT-001):** el tipo «mensaje nuevo en una orden», de operación, por persona, con los canales de
  D-MEN-03 y la agrupación de D-MEN-04.
- **NOT §1:** por D-MEN-03 (a), la preferencia del correo de mensajes entra en la ola 1a junto con la del
  correo de órdenes.
- **AUD-023 y AUD-062:** por D-MEN-06 (b), el tipo «mensaje enviado» (sin texto, con la huella del
  mensaje) entra en la lista cerrada de la bitácora.
- **LAB-042:** que la exportación del laboratorio incluya los mensajes (MEN-064).
- **ORD (carril B):** por D-MEN-08 (c), la enmienda de ORD-066, ORD-061, ORD-R04 y ORD-111: las notas internas
  como lista con autor y hora, solo anexar, sin tipos ni estados, fuera del hilo y nunca al portal. El carril C no edita
  ORD. Que la enmienda lleve la prueba de que el detalle y el historial del portal no traen notas (MEN-057), y que
  diga qué pasa con un dato del paciente mal anotado en una nota de solo anexar (pendiente de GEN-131, como los
  mensajes, MEN-060) y con qué autor entran las notas de WL, que no lo guarda.
- **MIG:** la decisión D-MEN-07 y las trampas de `mensajes-2026-12-13.md` §5.
- **`docs/LESSONS.md`** (OK de David, 2026-12-18): «2026-12-15 · Un subagente `minero-spec` no puede leer otro
  repositorio ni escribir fuera de `docs/specs/minado/` de su propio repositorio, y escribió su informe en la carpeta
  principal. Para minar otro repositorio se usa un agente de búsqueda en solo lectura que devuelve texto, y su encargo
  dice qué carpetas no puede tocar.»
- **Decisiones:** registrar las respuestas de David del 2026-12-18 al paquete D-MEN (01 a, 02 a, 03 a, 04 a, 05 a,
  06 b, 07 a, 08 c, 09 a) y las 9 lecturas confirmadas; registrar la instrucción de David del 2026-12-15 (MEN y POR salen principalmente de LID, con WL como
  complemento) y su visto bueno del 2026-12-18 donde la sesión principal guarde las decisiones de producto.

## 10. Registro de cambios
- 0.1 (2026-12-18): borrador del carril C sobre el minado de LID (base) y el de WL (complemento).
- 0.2 (2026-12-18): ronda 1 de `revisor-spec` y `revisor-seguridad`: contenido del aviso por canal (MEN-043) y
  preferencia del correo como excepción a NOT §1 (MEN-044); qué ve el dentista del autor (MEN-016, D-MEN-09); aviso por
  persona y sin pérdidas por una carrera entre enviar y marcar (MEN-041, MEN-042); topes por persona y orden, y su
  orden de comprobación (MEN-015); alcance de la llave contra duplicados (MEN-014); el texto no llega al registro de la
  base ni a la caché (MEN-010, MEN-061); reglas de base de las marcas (MEN-050, MEN-051); operador sin sesión de
  laboratorio (MEN-056); D-MEN-06 recomienda ahora (b) por las huellas de AUD-062; hora original en la migración
  (D-MEN-07); marcas de estado y citas corregidas.
- 0.3 (2026-12-18): ronda 2: la unión de ancho cero se acepta (MEN-010, emojis compuestos); el push no lleva folio
  (MEN-043, NOT-041); el correo no se enciende sin los topes (MEN-044); MEN-042 se simplifica y D-MEN-04 dice su costo;
  huella con clave (MEN-062); criterios de MEN-016, MEN-050 y MEN-056; tope de bytes pendiente; citas de MEN-041.
- 0.3.1 (2026-12-18): menores de la ronda 3 de `revisor-spec`: conteo de emojis compuestos (MEN-010), quién
  garantiza un aviso por orden (MEN-042) y 403 para el operador (MEN-056).
- 0.4 (2026-12-18): **aprobada por David.** Respuestas al paquete: 01 a, 02 a, 03 a, 04 a, 05 a, 06 b, 07 a, 08 c,
  09 a; lecturas de 8.4 confirmadas. Notas internas fuera del hilo (MEN-057, D-MEN-08 c).
- 0.4.1 (2026-12-18): menores de la ronda 4 de `revisor-spec` y la 3 de `revisor-seguridad`: MEN-016 con la opción (a);
  ola de las notas la fija el carril B; «pendiente» se exceptúa en el encabezado; el correo pide también la
  preferencia (MEN-044); MEN-057 cubre detalle, historial y exportación; bitácora sin cadena en la 1a (MEN-062); notas
  de WL y datos del paciente en «Para la sesión principal».
