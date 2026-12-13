# SPEC — Módulo Acceso (prefijo ACC)

- **Versión:** 0.10 (aprobada por David) · **Fecha:** 2026-12-12 · **Depende de:** LAB. AUD depende de él.
- **Fuentes:** SPEC general (GEN-006, GEN-009 a GEN-023, GEN-029 a GEN-045, GEN-050 a GEN-052, GEN-120 a GEN-122,
  GEN-130, GEN-202); ADR-0002 (cuentas de base, pertenencias, invitaciones, sesiones), ADR-0003 (identidad y freno de
  intentos), ADR-0004 (segundo factor, reconfirmación y quién reinicia el segundo factor) y ADR-0005 (contraseñas y
  sesiones), ADR-0008 (autenticación propia: D-0008-2, D-0008-8, D-0008-12 y D-0008-13); plan de P3 (D-P3-1); informes de minado de WL (MIN-ROL-002 a MIN-ROL-013, MIN-TEN-005, MIN-TEN-006, MIN-TEN-009, tabla 7.2.1) y
  de LID (MIN-ROL-001 a MIN-ROL-011, MIN-ROL-019, MIN-AUT-014 a MIN-AUT-016); plan de los cimientos (P5, P6, P8,
  condiciones A1, A3, A6, A8 y A12) y **decisión D9 de David (2026-12-10)**.
- **Convenciones:** las mismas de la SPEC general. «Propuesta» quiere decir que ninguna fuente ni decisión lo dice: se
  propone para cerrar un hueco y **David lo decide** (sección 7). «Decidido (D-ACC-n)» quiere decir que David ya la
  decidió el 2026-12-10. Lo que dice «pendiente» no se construye.

**Estado de los requisitos:** **aprobada por David el 2026-12-10**, con sus decisiones de la sección 7. Lo que dice
«pendiente» sigue sin construirse. Este PR además cambia
GEN-038, GEN-039, GEN-040 y GEN-052 de la SPEC general según D9 (sección 8).

## 1. Objetivo
El módulo ACC decide **quién entra y qué puede hacer**: las cuentas de las personas, su relación con cada laboratorio,
el inicio de sesión, el segundo factor, los roles y permisos, y el alta y la baja del personal y de los usuarios del
portal. Las reglas comunes ya están en la SPEC general (GEN-010 a GEN-052); aquí se fija lo que la SPEC general dejó a
este módulo y cómo se comprueba.

**Qué entra en la ola 1a** (cimientos, plan P5, P6 y P8): todo lo de las secciones 3.1 a 3.9, salvo lo marcado como de
otra ola o como pendiente de una decisión de David (sección 7).

**Qué no entra en la ola 1a:**
- el rescate del permiso protegido (GEN-051): ola 1b, con ADM (ACC-090);
- la pantalla para **cambiar** de laboratorio sin volver a entrar (GEN-006): ola posterior (ACC-004);
- las clínicas y su personal (GEN-024 a GEN-029): ola 2, con CLN;
- la recuperación del segundo factor del operador: pendiente (ACC-035).

## 2. Usuarios y permisos
| ID | Rol | Puede | No puede |
|---|---|---|---|
| ACC-R01 | **Operador de la plataforma** | Entrar con segundo factor (GEN-038). Lo de LAB-R01. El rescate (GEN-051, ola 1b). | Pertenecer a un laboratorio ni aceptar una invitación (GEN-011; ADR-0002, pieza 6). Dar, quitar o ver permisos, roles o personas de un laboratorio fuera del rescate. |
| ACC-R02 | **Titular del permiso protegido** (GEN-020) | Todo lo de GEN-052 (sección 8): invitar personal y elegir sus roles; dar y quitar roles; crear, editar y borrar roles; dar y quitar el permiso protegido; suspender, reactivar y dar de baja; mandar a otra persona el enlace de recuperación de su contraseña; reiniciar el segundo factor de otra persona; cerrar las sesiones de otra persona **solo en su laboratorio** (ACC-057). **Cada una con reconfirmación** (GEN-039). | Dar lo que no tiene (GEN-018). Cambiar lo suyo (GEN-019). Fijar, cambiar o conocer la contraseña de otra persona (D9). Quitarse el permiso protegido o quitárselo al último titular (GEN-020). |
| ACC-R03 | Personal con **«gestionar el equipo»** (GEN-009) | Ver la lista del equipo y editar los datos de trabajo que no dan acceso (ACC-060). | Nada de ACC-R02. |
| ACC-R04 | Personal con **«gestionar clientes del portal»** (GEN-050) | Invitar dentistas al portal (ACC-070). Suspender y reactivar usuarios del portal (decidido, D-ACC-6). | Dar permisos internos a nadie (GEN-029). Invitar personal interno ni actuar sobre una relación de personal (ACC-071). |
| ACC-R05 | Todo el personal y los usuarios del portal | Entrar, salir, cerrar en todos lados, cambiar su contraseña, recuperarla, dar de alta y cambiar su segundo factor (con las condiciones de ACC-036), y ver sus propios permisos. | Ver permisos ni datos de acceso de otras personas. |
| ACC-R06 | **Cuentas de procesos automáticos** | Ejecutar su tarea. | Iniciar sesión ni tener permisos de persona (GEN-023). |

Los permisos de este módulo (gestionar el equipo, gestionar clientes del portal) y qué rol de partida los trae están en
ACC-044.

## 3. Requisitos

### 3.1 Cuentas y relación con cada laboratorio
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-001 | Cada persona tiene **una sola cuenta** en el sistema, identificada por su correo, y una **relación aparte con cada laboratorio** con el que trabaja. La relación es un dato de ese laboratorio. | Prueba: una persona invitada por A y por B tiene una cuenta y dos relaciones; A no ve la relación con B. | GEN-006; ADR-0002 (tablas globales) |
| ACC-002 | Un laboratorio **nunca se entera** de que una persona trabaja con otro: ni por las respuestas de invitar (ACC-050), ni por los errores, ni por los datos que ve de ella. | Prueba: invitar un correo que ya tiene cuenta y uno nuevo da la misma respuesta; la lista del equipo de A no muestra nada de B. | GEN-006 |
| ACC-003 | **Nombre de la persona dentro del laboratorio:** cada relación guarda el nombre con el que el laboratorio la conoce, que al aceptar la invitación se copia del nombre de la cuenta. Lo que edita el laboratorio (GEN-009) es ese nombre, **nunca** el de la cuenta: un cambio en A no se ve en B. El nombre de la cuenta solo lo cambia la persona. | Prueba: A cambia el nombre de Ana en su equipo; B sigue viendo el suyo. | GEN-006, GEN-009; plan 5b («la SPEC de ACC decide dónde viven los datos de trabajo»). Decidido (D-ACC-1) |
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
| ACC-011 | **Cambiar la propia contraseña** exige la actual (GEN-040) y la regla de GEN-034. Al cambiarla se cierran **todas las demás sesiones** de la persona, en todos sus laboratorios; la sesión desde la que la cambió sigue, con identificador renovado. | Prueba: tras cambiarla, una sesión abierta en otro dispositivo deja de servir y la actual sigue. | GEN-014, GEN-034, GEN-040; ADR-0005. Conservar la actual: decidido (D-ACC-2) |
| ACC-012 | **Recuperar la contraseña** (GEN-036) cierra **todas** las sesiones de la persona y reinicia la espera del freno (GEN-033). Solo sirve para cuentas activas; la respuesta es la misma exista o no la cuenta (GEN-032). | Prueba: tras recuperar, ninguna sesión anterior sirve. | GEN-014, GEN-032, GEN-033, GEN-036 |
| ACC-013 | Cuando cambian los permisos, los roles o el estado de una persona **en un laboratorio**, su sesión en ese laboratorio **renueva su identificador** en la siguiente petición. | Prueba: tras darle un rol, el identificador de su sesión cambia en la petición siguiente. | ADR-0005 («al cambiar privilegios»); plan 5b |

### 3.3 Segundo factor
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-030 | Quien tenga un permiso de GEN-038 debe tener el segundo factor **dado de alta y pasado en esa sesión** para usar ese permiso. Si recibe el permiso cuando ya había entrado, no lo puede usar hasta pasarlo. | Prueba por la ruta real: dar un permiso de dinero a alguien con sesión abierta sin segundo factor; la acción se rechaza hasta que lo pasa. | GEN-038; ADR-0004; plan A8 |
| ACC-031 | Métodos: llaves de acceso (preferido) y códigos de una aplicación (TOTP), más **códigos de respaldo de un solo uso**. Nunca SMS ni correo como segundo factor. | Prueba: cada código de respaldo sirve una sola vez. | ADR-0004 |
| ACC-032 | **Reinicio del segundo factor de otra persona** (si perdió el factor y sus códigos de respaldo): **solo procede si la persona lo pidió antes**, en ese mismo laboratorio, desde su sesión abierta **con su contraseña** (la sesión que todavía no pasó el segundo factor y solo sirve para esto y para ACC-033, ACC-036). La solicitud queda en la bitácora de ese laboratorio, **se le avisa a la persona por correo en cuanto se crea** (para que sepa si la pidió alguien con su contraseña; decidido, ADR-0008 D-0008-13) y **vence a las 72 horas**; crear la solicitud tiene su freno por cuenta y por origen (GEN-033; ADR-0008 2.3) y el aviso de creación tiene el freno de ACC-033 (decidido, D-ACC-24) (como máximo 1 cada 5 minutos por cuenta, aunque se cancele y se vuelva a crear); **el freno cubre pedir y cancelar en bucle y no vive solo en el intermediario de la red** (decidido por David, 2026-12-12). Cómo se cuenta lo fija P6 con ADR-0008 sección 3 (contadores en la base, por cuenta y por origen); la propuesta del agente es que cancelar cuente en el mismo freno que crear y que el contador sea por cuenta, no por cuenta y laboratorio; termina antes si se atiende, si la persona la cancela o si pasa su factor o un código de respaldo (decidido, D-ACC-19). **Sin solicitud pendiente no hay reinicio unilateral.** Lo hace un **titular del permiso protegido de ese laboratorio, donde la persona tiene una relación activa**, con reconfirmación (GEN-039). Sobre una relación suspendida, dada de baja o de otro laboratorio responde «no encontrado». Queda en la bitácora de ese laboratorio y **se le avisa a la persona** por correo. El reinicio **quita la marca de «segundo factor pasado»** de todas las sesiones abiertas de la persona, en todos sus laboratorios (decidido, D-ACC-15). Nunca se reinicia por un atajo de correo. **No sirve para quien es titular del permiso protegido** (ACC-034). | Prueba: sin solicitud pendiente de la persona en ese laboratorio, el reinicio se rechaza (con la misma respuesta que «no encontrado», D-ACC-19); una solicitud vencida, cancelada o ya atendida no permite el reinicio; una solicitud hecha en A no permite el reinicio desde B; un titular de otro laboratorio, o sobre una relación dada de baja, recibe «no encontrado»; sin reconfirmación se rechaza; el aviso sale al crear la solicitud y otra vez al atenderla; crear, cancelar y volver a crear dentro de 5 minutos no manda un segundo aviso; muchas vueltas de crear y cancelar desde la misma cuenta (también repartidas entre sus laboratorios), o desde el mismo origen con cuentas distintas, llegan al tope y desde ahí ya no crecen las solicitudes ni las entradas de la bitácora, ni salen avisos, también llamando al servicio directo, sin el intermediario de la red; la bitácora lo registra; una sesión abierta en otro laboratorio pierde el uso de sus permisos con segundo factor. | ADR-0004 (David, 2026-12-10); relación activa y marca de las sesiones: Fable, ronda 1 (B4); la solicitud previa: **D-ACC-13 (b), David 2026-12-10** |
| ACC-033 | Después de un reinicio hecho por otra persona, la persona **no puede dar de alta su nuevo segundo factor** hasta abrir un **enlace de un solo uso enviado a su correo**, que vence como el de recuperación (15 minutos, GEN-036). El sistema manda el primero al reiniciar; si vence, la persona **pide otro** desde su sesión (con contraseña), con el freno de GEN-033 (como máximo 1 cada 5 minutos). Mientras tanto no puede usar ningún permiso que exija segundo factor, **en ningún laboratorio**. | Prueba: tras el reinicio, dar de alta el factor sin el enlace se rechaza; con el enlace, se permite; un enlace usado o vencido no sirve; pedir otro funciona y respeta el freno. | **D9 (b), David 2026-12-10**. Cómo se vuelve a pedir: decidido (D-ACC-11) |
| ACC-034 | Un **titular del permiso protegido** que pierde su segundo factor y sus códigos lo recupera **solo por el rescate** (GEN-051, ola 1b), como dice ADR-0004; nunca con otro titular. Como un laboratorio no puede saber si la persona es titular en otro (GEN-006), un reinicio en A sobre alguien que es titular en B (siempre a solicitud de esa persona, ACC-032) **se hace igual y responde lo mismo**, pero el factor nuevo **no le devuelve el permiso protegido en B**: ahí queda **suspendido**. Como dice D-ACC-13 (en cualquiera de sus opciones, aceptado por David): (1) la suspensión vive como **marca de la cuenta global**, no como una escritura en datos de B desde una sesión de A; (2) en la **bitácora de B** queda que el permiso protegido de X está suspendido «por un reinicio de su segundo factor», **sin decir dónde se pidió**; (3) **otro titular de B** puede **levantar la marca** en B, con reconfirmación (no quita ni vuelve a dar el permiso: solo deja que X lo use otra vez); si no hay otro, solo el rescate de B (en la ola 1a, sin rescate, queda suspendido). **Relación con ACC-047:** la marca no quita el permiso ni cuenta como quitárselo: X sigue siendo titular de B para la regla del último titular, que vale para quitar, suspender o dar de baja, y no impide la marca, porque la pidió la propia X (ACC-032). | Prueba: el titular de A reinicia a X, titular en B; la respuesta es idéntica a la de alguien que no es titular; X da de alta su factor y en B el permiso protegido se rechaza; la bitácora de B tiene la entrada sin mencionar a A; otro titular de B levanta la marca con reconfirmación y X lo usa; con X como único titular de B, quitarle el permiso sigue rechazándose. | ADR-0004 (titulares por el rescate); GEN-006. Corrige la versión 0.1, que contradecía ese ADR (revisor, importante 1; Fable B5). Cómo se respeta GEN-006 sin dañar a B: **D-ACC-13 (b), David 2026-12-10**: como el reinicio exige la solicitud previa de la persona (ACC-032), nadie en A puede dejar a B sin titular por su cuenta. |
| ACC-035 | **Operador de la plataforma** que pierde su segundo factor: **pendiente**, decide David (ADR-0004). Mientras tanto no hay camino en el sistema. | — | ADR-0004 |
| ACC-036 | **Cambiar el propio segundo factor:** agregar, cambiar o quitar un factor, y generar códigos de respaldo nuevos, exige haber pasado **en esa sesión** un factor ya dado de alta o un código de respaldo. Solo hay tres excepciones: la **primera alta** (la persona nunca tuvo ninguno), que **siempre** exige abrir antes un **enlace de un solo uso enviado a su correo**, como el de ACC-033, tenga o no la persona un permiso de GEN-038; el sistema lo manda cuando la persona empieza la primera alta (decidido, D-ACC-18 y D-ACC-21), el alta **después de ACC-033** (con el enlace), y el alta **después de quitar el último factor**, que sigue la regla de la primera alta, con un enlace nuevo al correo (decidido, ADR-0008 D-0008-12); con un reinicio pendiente manda ACC-033, no la «primera alta». Al dar de alta un factor desde una sesión sin factor (en cualquiera de las tres excepciones), **se cierran las demás sesiones de la persona**, en la misma operación (decidido, ADR-0008 D-0008-8). **Volver a pedir** el enlace de la primera alta tiene el freno de GEN-033: como máximo 1 cada 5 minutos por cuenta, el tope por origen y la **misma respuesta exista o no la cuenta** (decidido, D-ACC-22). Quien ya tiene un factor dado de alta lo pasa **siempre al entrar**, no solo al usar un permiso que lo exija; por eso, quien pierde su factor y sus códigos no trabaja en ningún laboratorio (su sesión con solo la contraseña sirve únicamente para pedir el reinicio) hasta que se lo reinicien (ACC-032) o, si es titular, hasta el rescate. | Prueba: con un factor dado de alta y una sesión que solo pasó la contraseña, dar de alta otro factor se rechaza; regenerar códigos sin pasar el factor se rechaza; la primera alta sin el enlace se rechaza, tenga o no la persona un permiso de GEN-038; el enlace sale al empezar la primera alta; pedirlo otra vez antes de 5 minutos no manda otro correo y responde igual exista o no la cuenta (cómo se arma esa prueba depende de la ruta, que fija P6); pasar el tope por origen no deja salir más correos; tras quitar el último factor, dar de alta otro sin el enlace se rechaza; tras la primera alta, las otras sesiones de la persona ya no sirven, en todos sus laboratorios, y la sesión que hizo el alta sigue. | Decidido (D-ACC-15, D-ACC-18, D-ACC-21, D-ACC-22; ADR-0008 D-0008-8 y D-0008-12; sugerida por Fable, ronda 1, B1: sin esto, quien obtiene la contraseña da de alta su propio factor y anula GEN-038). Pedirlo siempre al entrar: decidido (D-ACC-11) |

### 3.4 Contraseña de otra persona (decisión D9)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-040 | **Nadie fija, cambia ni conoce la contraseña de otra persona**, ni el operador ni un titular. No existe ninguna operación que reciba la contraseña de otro. | Prueba: no hay ruta que lo acepte (revisión del catálogo de rutas); el catálogo de operaciones no tiene una. | **D9 (1), David 2026-12-10**; corrige WL MIN-ROL-009 y MIN-ROL-010 |
| ACC-041 | Sobre la contraseña de otra persona, lo único que un titular del permiso protegido puede hacer es **mandar el enlace de recuperación** (GEN-036) al correo de una persona con **relación activa** en su laboratorio, con reconfirmación (GEN-039). Queda en la bitácora. Vale el freno de GEN-033 (como máximo 1 enlace cada 5 minutos por cuenta). **Un enlace nuevo invalida los anteriores** de esa cuenta, y cada laboratorio manda **como máximo 20 enlaces al día** (decidido, D-ACC-17); el día es el de la **zona horaria del laboratorio** (LAB-014) y cuentan **solo los enlaces que de verdad salen** (no los frenados por GEN-033); pasado el tope, el envío se rechaza con **429 y un código propio**, que solo ve ese laboratorio (decidido, D-ACC-20). La respuesta es **idéntica se mande o no el correo**, para que nadie sepa si otro laboratorio pidió un enlace. Mandarlo **no cierra** las sesiones de la persona; usarlo, sí (ACC-012). | Prueba: el correo sale solo a la dirección de la cuenta; desde otro laboratorio o sobre una relación dada de baja, «no encontrado»; un segundo envío antes de 5 minutos no manda otro correo y responde igual; tras mandar uno nuevo, el anterior ya no sirve; el envío 21 del día en ese laboratorio se rechaza con 429 y su código propio, y otro laboratorio no ve ese rechazo; el conteo se reinicia con el día de la zona horaria del laboratorio; un envío frenado por GEN-033 no cuenta para el tope. | **D9 (1)**; GEN-033, GEN-036; D-ACC-17 (David, 2026-12-10) |

### 3.5 Roles y permisos
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-042 | Los permisos de una persona en un laboratorio son la **unión** de los de sus roles **más** el permiso protegido si lo tiene. Se consultan en el servidor **en cada petición** (GEN-014) y toda operación declara su permiso o que es pública (GEN-015). | Prueba: quitar un rol vale desde la siguiente petición; una ruta sin declaración responde «prohibido». | GEN-012, GEN-014, GEN-015; LID MIN-ROL-001 a MIN-ROL-003 |
| ACC-043 | Cada laboratorio **crea, edita y borra** sus roles (con el permiso protegido, GEN-052). **Ningún rol puede contener el permiso protegido.** Borrar un rol que alguien tiene le quita esos permisos desde la siguiente petición; queda en la bitácora con la lista de afectados. Si el borrado dejaría un permiso sin portador, **se rechaza completo** (ACC-049). | Prueba: un rol con el permiso protegido se rechaza; borrar un rol en uso quita los permisos; borrar el único rol que da un permiso a su último portador se rechaza y no cambia nada. | GEN-012, GEN-020; LID MIN-ROL-006. Lo de borrar un rol en uso: decidido (D-ACC-3) |
| ACC-044 | **Permisos de los cimientos** y qué rol de partida los trae (el resto de los permisos los agrega la SPEC de cada módulo, partiendo de la tabla 7.2.1 del minado de WL, GEN-013): **configurar el laboratorio** (LAB): Administrador y Gerente; **gestionar el equipo** (GEN-009): Administrador y Gerente; **gestionar clientes del portal** (GEN-050): Administrador, Gerente, Recepción y Recepción y aprobación; **consultar la bitácora** (AUD): lo fija la SPEC de AUD. **Permisos que llegan después:** cuando un módulo agrega un permiso, entra en la plantilla de roles de partida (laboratorios nuevos); en los laboratorios que ya existen, **el rol Administrador lo recibe solo**, porque ese rol se define como «todo menos el permiso protegido» (GEN-013) y no es una persona quien lo otorga: queda en la bitácora del laboratorio y se avisa a sus titulares del permiso protegido. **Qué rol es el Administrador:** el que nació de la plantilla, identificado por su origen y no por su nombre; si el laboratorio lo borró, nadie recibe el permiso solo, y otro rol con ese nombre no cuenta (decidido por David, 2026-12-12, D-ACC-26). **Si el laboratorio editó el rol Administrador** (**lectura del agente, confirmada por David el 2026-12-12:** «editar» es cambiar sus permisos, y renombrarlo no cuenta; y vale para cualquier permiso nuevo, no solo los de dinero, porque así se le presentó la recomendación), el permiso nuevo no le llega solo: pasa a sugerencia, como en los demás roles, para no reabrir lo que el laboratorio cerró (D-ACC-27). **Quién firma:** la entrada de la bitácora de la alta automática tiene como autor al **sistema**, con un tipo reservado a la base (AUD-001) (D-ACC-27). **Nada de esto se construye hasta que un módulo agregue el primer permiso** (David, 2026-12-12). **Los demás roles no cambian solos:** a los titulares de cada laboratorio se les avisa con la sugerencia de a qué roles sumarlo, y la aceptan con un clic, con reconfirmación (GEN-039) y bitácora, respetando GEN-018 (solo la acepta quien ya tenga ese permiso) y GEN-019 (si quien acepta es miembro del rol sugerido, lo acepta otro titular) (decidido por David, 2026-12-11, D-P3-1 y D-ACC-23), con dos excepciones solo para los permisos que llegan después y mientras su sugerencia esté abierta: **un titular del permiso protegido puede aceptarla aunque no tenga el permiso nuevo**, porque si no nadie podría (excepción a GEN-018), y **el único titular puede aceptarla aunque sea miembro del rol sugerido** (excepción a GEN-019) (decidido por David, 2026-12-12, D-ACC-27; que valga solo para el único titular es lectura del agente, confirmada por David el 2026-12-12). **Límites de las dos excepciones** (decididos por David, 2026-12-12): la primera vale solo si **nadie con relación activa en el laboratorio ya tiene ese permiso** (D-ACC-29); la segunda vale solo si quien acepta ya era el único titular cuando se abrió la sugerencia y si el laboratorio **no tuvo más de un titular en los últimos 90 días, contando también a los titulares suspendidos**; y se avisa a cualquier titular suspendido o retirado (D-ACC-28). Quién cuenta como titular en la ventana, desde cuándo se cuentan los 90 días y cuándo sale el aviso son lecturas del agente, confirmadas por David el 2026-12-12, con un ajuste en el aviso: es mínimo y el rechazo queda también en la bitácora (fila D-ACC-28 de la sección 7). Cómo se construyen la sugerencia y su aceptación: condiciones 5 a 14 de la sección 8c. **Sugerencia vieja:** si el rol cambió desde que se mostró la sugerencia, la aceptación se rechaza y la sugerencia se vuelve a mostrar con el rol como está (decidido por David, 2026-12-12, D-ACC-25). | Prueba: un laboratorio nuevo trae esos permisos en esos roles y en ningún otro; tras agregar un permiso nuevo, en un laboratorio existente el rol Administrador lo tiene, con su registro en la bitácora, y los demás roles no cambian; un Administrador renombrado lo recibe igual (renombrar no cuenta como editar); si se borró, ningún rol cambia, y un rol nuevo llamado «Administrador» tampoco lo recibe (D-ACC-26); un Administrador al que se le cambiaron los permisos no lo recibe y le llega como sugerencia (D-ACC-27); la entrada de la bitácora tiene como autor al sistema, y la cuenta de la aplicación no puede insertar ese tipo (AUD-001); el aviso llega solo a los titulares de cada laboratorio existente y nombra los roles sugeridos; aceptar la sugerencia los suma, pide reconfirmación y queda en la bitácora; quien no tiene el permiso no puede aceptarla (GEN-018), salvo un titular del permiso protegido con una sugerencia de permiso nuevo abierta y solo si nadie con relación activa tiene ya ese permiso (D-ACC-29); quien es miembro del rol sugerido no puede aceptarla para ese rol, y otro titular sí (GEN-019), salvo que sea el único titular desde que se abrió la sugerencia y en los últimos 90 días, contando a los suspendidos: si A suspende o da de baja a B, antes o después de abrirse la sugerencia, y acepta sobre su propio rol, se rechaza (D-ACC-28; los 90 días se cuentan hacia atrás desde el momento de aceptar, y quitarle a B el permiso protegido cuenta igual que suspenderlo); el rechazo queda en la bitácora del laboratorio y el aviso a B dice solo que hubo un intento bloqueado, sin detalles del laboratorio; fuera de las sugerencias de permisos nuevos, las dos excepciones no valen (dar un rol o agregar un permiso a mano sigue con GEN-018 y GEN-019); una sugerencia de un laboratorio no se acepta desde otro («no encontrado»); y si el rol cambió desde que se mostró la sugerencia, la aceptación se rechaza, no cambia nada y la sugerencia se vuelve a mostrar (D-ACC-25). | GEN-009, GEN-013, GEN-050; WL tabla 7.2.1 (`manage_team` gestiona el equipo y configura; Gerente y las dos Recepciones gestionan dentistas). Recepción y aprobación: decidido (D-ACC-4) |
| ACC-045 | **Nadie otorga lo que no tiene** (GEN-018): nadie da a otro un rol con un permiso que él no tenga, ni agrega a un rol un permiso que él no tenga, ni invita a alguien con un rol así. Única salvedad: aceptar la sugerencia de un permiso nuevo (ACC-044). | Prueba: un titular sin «ver saldos» no puede dar un rol que lo trae ni agregarlo a un rol. | GEN-018; WL MIN-ROL-008 |
| ACC-049 | **Nadie deja un permiso sin portador.** Con ACC-045 y ACC-046 juntas, un laboratorio podría quedarse sin nadie que tenga un permiso, sin forma de recuperarlo (por ejemplo, el único Administrador sale y el titular que queda no tiene «borrar pagos», así que no lo puede dar). Por eso **nadie quita un permiso a su último portador** con relación activa en el laboratorio, ni quitándole un rol, ni borrando un rol, ni dándolo de baja o suspendiéndolo: la operación se rechaza. Quitar a propósito un permiso de la definición de un rol sí se puede. Como la del último titular (ACC-047), la regla la impone **la base**, con bloqueo, para que dos operaciones a la vez no la burlen. | Prueba en la base: quitar el rol, borrar el rol, suspender o dar de baja al último portador de un permiso se rechaza; dos transacciones que quitan el mismo permiso a sus dos únicos portadores a la vez: una falla. Prueba: quitar el permiso de la definición del rol funciona. | **D-ACC-12 (a), David 2026-12-10**; caso de Fable, ronda 1 (B3). WL exentaba al Administrador de GEN-018 (MIN-ROL-008) |
| ACC-046 | **Nadie cambia lo suyo** (GEN-019): ni sus roles, ni su permiso protegido, ni su estado, ni **un rol del que es miembro**. Única salvedad: el único titular que acepta la sugerencia de un permiso nuevo (ACC-044), con los límites de D-ACC-28. | Prueba: un titular que edita un rol que él tiene recibe «prohibido». | GEN-019; LID MIN-ROL-007 |
| ACC-047 | **Permiso protegido** (GEN-020): se da persona por persona, con reconfirmación, y **solo a personal interno**; lo quita otro titular, nunca uno mismo; **nunca se le quita al último**. Cuentan solo los titulares con **relación activa**. Suspender o dar de baja a un titular cuenta como quitárselo: tampoco se puede con el último. La regla del último titular la impone **la base**, con bloqueo, para que dos titulares no se quiten el permiso a la vez. Al dar el permiso se comprueba que el correo de la cuenta **no sea el de rescate** del laboratorio (LAB-013, momento b); la comparación la hace una función de la base, porque la aplicación no lee el correo de la cuenta (ADR-0002). | Prueba en la base: dos transacciones que quitan el permiso a los dos únicos titulares a la vez; una falla. Prueba: dar el permiso a una cuenta con el correo de rescate se rechaza. | GEN-020; plan 5b (recomendación adoptada); LID MIN-ROL-008. Lo de suspender a un titular: decidido (D-ACC-5) |
| ACC-048 | Toda acción del permiso protegido sobre **otra persona** (GEN-052) exige **reconfirmación** (GEN-039) y es acción crítica: si la bitácora falla, no se hace (GEN-122). La base la impone: la cuenta de la aplicación no escribe directo en roles, permisos ni pertenencias, sino por funciones que exigen modo normal y consumen el sello de la reconfirmación. | Prueba en SQL: la cuenta de la aplicación no puede insertar en esas tablas; la función rechaza sin sello o con el sello de otra sesión. | GEN-039, GEN-052, GEN-122; plan A3, A4 y A12 |

### 3.6 Personal del laboratorio
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-050 | **Invitar personal interno:** un titular invita por correo y elige sus roles (ACC-045). La invitación fija el **tipo de relación** (personal o portal), que no cambia nunca (§4). Al aceptarla se vuelve a comprobar ACC-045 con los permisos que **en ese momento** tiene quien invitó; si ya no los tiene o perdió el permiso protegido, la invitación no se puede aceptar (decidido, D-ACC-14). El tipo fijo: decidido (D-ACC-15). La invitación es **personal** (solo la acepta la cuenta con ese correo), **de un solo uso** y **vence a las 72 horas** (GEN-031). La respuesta es la misma exista o no la cuenta (GEN-006). La relación es **única por persona y laboratorio**: invitar a quien ya tiene una relación con ese laboratorio, en cualquier estado, se rechaza con esa misma respuesta uniforme (decidido, D-ACC-16). | Prueba: invitar a quien ya tiene relación (activa, suspendida o dada de baja) no crea otra y responde igual que cualquier invitación; aceptar con otra cuenta falla; usarla dos veces falla; vencida falla; respuestas idénticas con y sin cuenta; si quien invitó perdió el permiso protegido antes de la aceptación, la aceptación falla. | GEN-006, GEN-031; ADR-0002, pieza 6; LID MIN-AUT-014 |
| ACC-051 | Aceptar una invitación con una cuenta que **ya existe** nunca cambia su contraseña ni su segundo factor; si la cuenta es nueva, la persona fija su contraseña con la regla de GEN-034. | Prueba: la contraseña de una cuenta existente no cambia al aceptar. | Plan 5b; GEN-034 |
| ACC-052 | Una invitación pendiente se puede **revocar** (titular) y se puede **reenviar**: reenviar invalida la anterior. | Prueba: la revocada o la anterior al reenvío no se pueden usar. | Decidido (D-ACC-7) |
| ACC-053 | La relación de una persona con un laboratorio tiene **tres estados:** activa, suspendida y dada de baja. Suspendida no entra a ese laboratorio y se puede reactivar; dada de baja no entra y no se reactiva. Volver tras una baja **exige a un titular** del permiso protegido; la relación sigue siendo única (ACC-050), y cómo se reabre la relación dada de baja lo fija P8 sin crear una segunda (decidido, D-ACC-16). | Prueba: suspendida, reactivada y vuelta a entrar; dada de baja, la reactivación no existe; quien solo tiene «gestionar clientes del portal» no puede devolver a nadie. | WL estados de usuario (activo, inactivo, suspendido); LID MIN-ROL-008. Los tres estados: decidido (D-ACC-8) |
| ACC-054 | **Suspender o dar de baja** corta el acceso **al instante** (la base lo impone en la siguiente consulta) y **cierra las sesiones de la persona en ese laboratorio**, no en los demás. El orden: primero se emite el comprobante y se borran esas sesiones, después se marca el estado, todo en la misma transacción; si algo falla, no se confirma. | Prueba: tras la baja en A, el token de A no sirve y la sesión en B sigue; el token viejo de A no cierra la sesión de B. | GEN-014; ADR-0002 (C2), ADR-0005; plan A1, A6 y N2 |
| ACC-055 | Lo que la persona creó **se queda** en el laboratorio tras su baja, con su nombre en el historial. | Prueba: las filas de la bitácora con su nombre siguen tras la baja. | GEN-002 (el dato es del laboratorio) |
| ACC-056 | Quitar acceso o permisos a un técnico con órdenes activas asignadas: lo decide la SPEC de ORD o PRO. | — | WL MIN-ROL-013 |
| ACC-057 | **Cerrar las sesiones de otra persona:** un titular del permiso protegido puede cerrar las sesiones de una persona con **relación activa** en su laboratorio, **solo las de ese laboratorio**, nunca las de otros (GEN-006). Exige reconfirmación (GEN-039), queda en la bitácora del laboratorio y **se le avisa a la persona**, sin decir nada de sus otros laboratorios. Va por el comprobante de un solo uso de las acciones sobre otra persona (ADR-0008 sección 6): la persona y el laboratorio salen del comprobante, nunca de la petición. No cambia su contraseña, su segundo factor ni su relación (alcance, como ACC-040 y ACC-054). Sobre una relación suspendida o dada de baja (cuyas sesiones ya cerró ACC-054) o de otro laboratorio responde «no encontrado». El aviso usa el correo de la cuenta y tiene el freno de ACC-033 (decidido, D-ACC-24) (como máximo 1 cada 5 minutos por persona; dentro de la ventana no sale otro). | Prueba: con sesiones de la persona en A y en B, tras cerrarlas desde A las de A ya no sirven y las de B siguen; sin reconfirmación se rechaza; quien no tiene el permiso protegido recibe «prohibido»; un titular de otro laboratorio recibe «no encontrado»; el comprobante no sirve para otra persona ni para otro laboratorio; el aviso sale y su texto no menciona otros laboratorios; dos cierres seguidos dentro de 5 minutos mandan un solo aviso; la bitácora lo registra. | Decidido por David (2026-12-11, ADR-0008 D-0008-2, segunda parte); GEN-006, GEN-039, GEN-052 |

### 3.7 Datos de trabajo y lista del equipo
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-060 | Con **«gestionar el equipo»** se ve la lista del personal del laboratorio (nombre en el laboratorio, roles y estado) y se editan sus **datos de trabajo que no dan acceso**: el nombre en el laboratorio (ACC-003) y su contacto de trabajo. Las **asignaciones** (por ejemplo, a estaciones) las define el módulo que las usa (PRO, ORD). Dar acceso no está aquí: es del permiso protegido (GEN-052). | Prueba: con el permiso se edita el contacto de trabajo; sin él, «prohibido»; desde otro laboratorio, «no encontrado». | GEN-009. Otros campos (como el puesto) o mostrar si tiene segundo factor: no se agregan (decidido, D-ACC-9) |
| ACC-061 | El correo que ve un titular en la lista del equipo es **el de la invitación**, que es un dato del laboratorio; la aplicación nunca lee el correo de la cuenta (ADR-0002). Quien solo tiene «gestionar el equipo» **no ve correos**. | Prueba: con solo «gestionar el equipo», la respuesta no trae correos; con el permiso protegido, trae el de la invitación. | GEN-130; ADR-0002. Decidido (D-ACC-9) |

### 3.8 Usuarios del portal (ola 1a: dentista independiente)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-070 | Con **«gestionar clientes del portal»** (no protegido) se invita a un dentista al portal, con las reglas de ACC-050 **salvo elegir roles**: la invitación al portal **nunca lleva roles ni el permiso protegido**, y lo impone la base (prueba en ACC-071). Cada invitación queda en la bitácora. Mientras el laboratorio no haya decidido si sus dentistas independientes usan el portal, **se rechaza** (fila 1 de `docs/LISTA-ARRANQUE.md`). Por la relación única (ACC-050, D-ACC-16), invitar al portal a quien ya tiene **cualquier** relación con el laboratorio, también de personal y también suspendida, se rechaza con la respuesta uniforme. | Prueba: con la opción sin configurar, la invitación se rechaza; con ella encendida, sale; invitar al portal a un empleado suspendido no lo reabre. | GEN-007, GEN-050; LISTA-ARRANQUE fila 1 |
| ACC-071 | Los usuarios del portal **nunca reciben permisos internos** del laboratorio: no se les puede dar un rol ni el permiso protegido. Quien solo tiene «gestionar clientes del portal» **no actúa sobre relaciones de personal**: para él, una relación de personal responde «no encontrado». | Prueba en la base: una invitación al portal con roles se rechaza; dar un rol a un usuario del portal se rechaza. Prueba de API: con solo «gestionar clientes del portal», suspender a alguien del personal responde 404. | GEN-029 (portal sin permisos internos). El 404 sobre relaciones de personal: decidido (D-ACC-15, sugerida por Fable, ronda 1, B2) |
| ACC-072 | El segundo factor es **opcional** para los usuarios del portal (GEN-038). | Prueba: un dentista entra sin segundo factor. | GEN-038 |
| ACC-073 | Suspender, reactivar y dar de baja a un usuario del portal: con «gestionar clientes del portal», solo sobre relaciones de tipo portal (ACC-071), cerrando sus sesiones en ese laboratorio (como ACC-054). | Prueba como ACC-054, más la de ACC-071. | Decidido (D-ACC-6); LID lo exige con `configuracion.usuarios`, que allí es el permiso de administrar accesos (MIN-ROL-019, MIN-ROL-006) |

### 3.9 Bitácora del módulo
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ACC-080 | Quedan en la bitácora, con quién, qué, cuándo, en qué laboratorio y sobre quién: entradas y salidas, intentos fallidos (sin la contraseña), elegir laboratorio, cambios de contraseña propia, envío y uso de enlaces de recuperación, alta y reinicio del segundo factor, solicitudes de reinicio (ACC-032), invitaciones (envío, revocación, aceptación), cambios de roles y permisos, y cambios de estado. Qué ve cada quien de esa bitácora: SPEC de AUD. | Prueba: cada acción deja su fila. | GEN-120 |
| ACC-081 | Lo que pasa **antes de elegir laboratorio** o no es de ningún laboratorio (entrar, fallar, recuperar la contraseña, cambiar la propia contraseña, dar de alta o cambiar el segundo factor, usar un enlace, cierre de todas las sesiones por reutilización de credencial) queda en un registro **de la cuenta**, que ningún laboratorio ve. La lista exacta es la de la función de la base de P3. | Prueba: un intento fallido no aparece en la bitácora de ningún laboratorio. | GEN-006; plan, ronda 2 del auditor («bitácora de cuenta sin laboratorio») |

### 3.10 Rescate del permiso protegido (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ACC-090 | El rescate de GEN-051 se construye en la **ola 1b**, con ADM. Mientras no exista, un laboratorio que pierde a todos sus titulares queda sin quien administre sus accesos; en la ola 1a no hay clientes reales, solo laboratorios de prueba. | — | GEN-051; plan §1. En 1b: decidido (D-ACC-10) |

## 4. Datos
- **Cuenta** (global; solo la lee y escribe el servicio de inicio de sesión, `labden_auth`): correo, nombre de la cuenta,
  hash de la contraseña, segundo factor y códigos de respaldo, sesiones, contadores del freno y enlaces de
  recuperación. La aplicación solo ve el identificador y el nombre de las personas de su laboratorio (ADR-0002).
- **Relación persona–laboratorio** (con `laboratorio_id`): persona, **tipo** (personal o portal; lo fija la invitación
  y no cambia nunca), estado (ACC-053), nombre en el laboratorio y contacto de trabajo (ACC-060), correo de la
  invitación (ACC-061), fecha de alta.
- **Rol** y **permisos del rol** (con `laboratorio_id`). **Permiso protegido** por persona (con `laboratorio_id`).
- **Invitación** (con `laboratorio_id`): hash del token, correo destino, tipo de relación, roles propuestos (vacío y
  sin permiso protegido si es de portal, impuesto por la base), quién invitó, vencimiento, estado.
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
| Dar lo que no tiene, cambiar lo suyo, quitar al último titular o al último portador de un permiso, rol con el permiso protegido, rol a un usuario del portal | 403 con su código propio |
| Tope diario de enlaces de recuperación del laboratorio (ACC-041) | 429 con su código propio (D-ACC-20) |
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

David decidió el 2026-12-10 (columna «Decidido»): D-ACC-12 opción (a), D-ACC-13 opción (b), D-ACC-17 sí a los dos con
tope de 20 enlaces por laboratorio al día, y acepta todas las demás propuestas. Lo que dice «pendiente» sigue pendiente.
D-ACC-19 a D-ACC-21 salieron después, en la ronda 3; David aceptó sus propuestas el 2026-12-10. D-ACC-22 la contestó
David el mismo día, al revisar el PR #15. El 2026-12-11, al aceptar ADR-0008, David aprueba D-0008-8, D-0008-12 y
D-0008-13, que cambian ACC-032 y ACC-036, y decide la segunda parte de D-0008-2 (ACC-041 y ACC-057 nuevo) y D-P3-1
(ACC-044) (sección 9, versión 0.5). Ese mismo día decide D-ACC-23 y D-ACC-24 (versión 0.6). El 2026-12-12 decide D-ACC-25 a D-ACC-27 (versión 0.8).

| ID | Decisión | Decidido (David, 2026-12-10) | Afecta |
|---|---|---|---|
| D-ACC-1 | ¿El nombre que edita el laboratorio vive en la relación con ese laboratorio (no en la cuenta)? | Sí; si viviera en la cuenta, A le cambiaría el nombre a la persona en B | ACC-003, ACC-060 |
| D-ACC-2 | Al cambiar la propia contraseña, ¿la sesión actual sigue (renovada)? Matiza la prueba obligatoria de ADR-0005 («cambiar la contraseña cierra todo») | Sí; las demás se cierran | ACC-011 |
| D-ACC-3 | Borrar un rol en uso: ¿se permite, quitando esos permisos a quien lo tenga? | Sí, con la lista de afectados en la bitácora | ACC-043 |
| D-ACC-4 | ¿«Gestionar clientes del portal» viene también en **Recepción y aprobación**? En WL ese perfil crea dentistas | Sí | ACC-044 |
| D-ACC-5 | Suspender o dar de baja a un titular, ¿cuenta como quitarle el permiso protegido (nunca al último)? | Sí | ACC-047 |
| D-ACC-6 | ¿Quién suspende y da de baja a los usuarios del portal: «gestionar clientes del portal» o el permiso protegido (como en LID)? | «Gestionar clientes del portal» | ACC-073 |
| D-ACC-7 | ¿Una invitación pendiente se puede revocar y reenviar? | Sí | ACC-052 |
| D-ACC-8 | Estados de la relación: activa, suspendida, dada de baja (sin reactivar) | Sí | ACC-053 |
| D-ACC-9 | ¿La lista del equipo oculta los correos a quien no es titular (y el titular ve el de la invitación)? ¿Se agregan otros datos de trabajo, como el puesto, o si la persona tiene segundo factor? (Este último es un dato de la cuenta global: lo que haga otro laboratorio se vería aquí) | Sí a lo primero; no a lo segundo | ACC-060, ACC-061 |
| D-ACC-10 | ¿El rescate (GEN-051) espera a la ola 1b? | Sí; en 1a no hay clientes reales | ACC-090 |
| D-ACC-11 | Segundo factor: ¿se pasa siempre al entrar si la persona lo tiene? Y tras un reinicio, ¿la persona pide otro enlace desde su sesión, con el freno de GEN-033? | Sí a los dos | ACC-033, ACC-036 |
| D-ACC-12 | **Permisos que se pierden sin salida** (ACC-049). Opciones: (a) nadie quita, por rol, baja o suspensión, al **último portador** de un permiso (quitar el permiso de los roles a propósito sí se puede); (b) los titulares del permiso protegido quedan exentos de GEN-018, como el Administrador en WL; (c) el operador lo restituye, con bitácora y aviso | **(a)**: no debilita GEN-018 ni da poder al operador | ACC-043, ACC-049; P8 |
| D-ACC-13 | **Titular que pierde su segundo factor** (ADR-0004: solo por el rescate). Como A no puede saber si X es titular en B (GEN-006), un reinicio pedido en A sobre X se hace igual. **Costo:** si X es el único titular de B, una sola acción en A (por malicia o por equivocarse de persona, sin que X haya perdido nada) deja a B sin nadie que administre sus accesos hasta el rescate de B (72 horas más la verificación; sin salida en la ola 1a), y se puede repetir después de cada rescate. Opciones: (a) aceptar ese costo; (b) el reinicio solo procede si X lo pidió antes desde su sesión con contraseña (se quita el reinicio unilateral); (c) aplicar D9 (b) también a los titulares (enlace al correo), con aviso a los demás titulares de B, ajustando ADR-0004. En cualquiera: el bloqueo vive como marca de la cuenta global, no como una escritura en datos de B desde una sesión de A; en la bitácora de B queda que el permiso protegido de X está suspendido «por un reinicio de su segundo factor», sin decir dónde se pidió; y otro titular de B puede volver a darle el permiso con reconfirmación | **(b)**: cierra el caso sin romper GEN-006 ni ADR-0004; quien de verdad perdió el factor lo pide desde su sesión con contraseña | ACC-032 a ACC-034; P6 ya los construye |
| D-ACC-14 | Invitaciones pendientes de quien pierde el permiso protegido o sale: ¿dejan de poder aceptarse? | Sí; al aceptar se vuelve a comprobar a quien invitó | ACC-050 |
| D-ACC-15 | **Endurecimientos sugeridos por la auditoría** (no vienen de ninguna decisión): cambiar el propio factor exige pasar el existente (ACC-036); el reinicio quita la marca de «factor pasado» en todas las sesiones (ACC-032); el tipo de relación no cambia nunca (ACC-050, §4); quien solo gestiona el portal recibe 404 sobre el personal (ACC-071) | Sí a los cuatro | ACC-032, ACC-036, ACC-050, ACC-071 |
| D-ACC-16 | ¿La relación es **única por persona y laboratorio**, de modo que invitar a quien ya tiene relación (en cualquier estado) se rechaza con la respuesta uniforme, y volver tras una baja exige a un titular? Sin esto, quien solo gestiona el portal podría reabrir a un empleado suspendido | Sí | ACC-050, ACC-053, ACC-070 |
| D-ACC-17 | Enlaces de recuperación que manda un titular: ¿un enlace nuevo invalida los anteriores, y hay un tope diario por laboratorio que los manda? | Sí a los dos; tope de **20 enlaces por laboratorio al día** | ACC-041 |
| D-ACC-19 | **Solicitud de reinicio** (ACC-032; detalle que la ronda 3 de `revisor-spec` encontró sin fuente): ¿cuándo termina o vence?, ¿con qué respuesta se rechaza un reinicio sin solicitud? | **Aceptada la propuesta** (David, 2026-12-10): vence a las 72 horas (como la invitación, GEN-031) y termina antes si se atiende, si la persona la cancela o si pasa su factor o un código de respaldo; sin solicitud, la misma respuesta que «no encontrado» (GEN-016) | ACC-032; P6 |
| D-ACC-20 | **Tope diario de enlaces** (ACC-041; ronda 3): ¿qué día cuenta, qué envíos cuentan y cómo se rechaza? | **Aceptada la propuesta** (David, 2026-12-10): el día de la zona horaria del laboratorio (LAB-014); cuentan solo los enlaces que de verdad salen (no los frenados por GEN-033); se rechaza con 429 y un código propio, que solo ve ese laboratorio | ACC-041; P6 |
| D-ACC-21 | **Primera alta del factor** (ACC-036; ronda 3): ¿cuándo se manda el enlace?, y quien dio de alta su factor **antes** de recibir un permiso de GEN-038 sin enlace, ¿qué hace al recibirlo? | **Aceptada la propuesta** (David, 2026-12-10): exigir el enlace en **toda** primera alta, tenga o no un permiso de GEN-038, y mandarlo cuando la persona empieza la primera alta; así el orden no abre el caso | ACC-030, ACC-036; P6 |
| D-ACC-22 | **Reenviar el enlace de la primera alta** (ACC-036): ¿tiene el freno de GEN-033? | **Sí** (David, 2026-12-10): como máximo 1 cada 5 minutos por cuenta, el tope por origen y respuesta idéntica exista o no la cuenta | ACC-036; P6 |
| D-ACC-23 | **Aceptar la sugerencia de un permiso nuevo** (ACC-044, D-P3-1): ¿cómo se combina con GEN-018 y GEN-019? | **Decidido por David (2026-12-11):** el rol Administrador recibe el permiso nuevo solo (GEN-013: «todo menos el permiso protegido»), con bitácora y aviso a los titulares; en los demás roles la sugerencia respeta GEN-018 (la acepta quien ya tiene el permiso) y GEN-019 (un rol del que es miembro lo acepta otro titular) | ACC-044 |
| D-ACC-24 | **Freno de los avisos** de ACC-032 (al crear la solicitud) y ACC-057 (al cerrar sesiones de otra persona), sugerido por `revisor-seguridad` | **Decidido por David (2026-12-11):** 1 aviso cada 5 minutos por cuenta, como en ACC-033; dentro de la ventana no sale otro | ACC-032, ACC-057 |
| D-ACC-25 | **Sugerencia vieja** (ACC-044): si el rol cambió desde que se mostró la sugerencia, ¿la aceptación se rechaza y se vuelve a mostrar? Sugerida por `revisor-seguridad`: evita que un clic sume un permiso a un rol distinto del que se vio | **Decidido por David (2026-12-12): sí**, se rechaza y se vuelve a mostrar. No se construye antes del primer módulo que agregue un permiso | ACC-044 |
| D-ACC-26 | **Qué rol es «el Administrador»** para recibir los permisos nuevos (ACC-044, D-ACC-23), si el laboratorio lo renombró, lo borró o creó otro con ese nombre (GEN-013 y ACC-043 los hacen editables y borrables); vale también para LAB-005 y GEN-202 | **Decidido por David (2026-12-12):** el que nació de la plantilla, por su origen y no por su nombre; si se borró, nadie lo recibe solo. LAB-005 y GEN-202 usan el mismo criterio al construirse (P3b crea el rol con su origen al dar de alta el laboratorio) | ACC-044 |
| D-ACC-27 | **Choques de D-ACC-23 con otras reglas**, que David pidió conocer: (1) un laboratorio que recortó su Administrador (por ejemplo, le quitó ver saldos) recibiría solo un permiso nuevo de dinero (GEN-012, GEN-017, ACC-043); (2) si el Administrador se borró o se recortó, nadie tiene el permiso nuevo y, por GEN-018, nadie puede aceptar la sugerencia: el permiso queda sin portador (ACC-049 solo cubre quitar); (3) con un solo titular que es miembro del rol sugerido, GEN-019 deja la sugerencia sin quien la acepte; (4) AUD-001 firma cada registro con la persona de la sesión y la alta automática no tiene persona; (5) GEN-018 y ACC-045 no mencionan esta excepción | **Decidido por David (2026-12-12):** (1) si el laboratorio editó el rol Administrador, el permiso nuevo pasa a sugerencia, también el de dinero (qué cuenta como editar, y que valga para todo permiso nuevo y no solo el de dinero, son lecturas del agente, confirmadas por David el 2026-12-12: ver ACC-044); (2) un titular del permiso protegido acepta la sugerencia aunque no tenga el permiso, solo para permisos que llegan después; (3) la misma excepción cuando el titular es miembro del rol sugerido (según la recomendación aceptada, «la misma excepción que en el punto 2»; que valga solo para el único titular es lectura del agente, confirmada por David el 2026-12-12); (4) autor «sistema», con un tipo reservado a la base; (5) la excepción se anota en GEN-018. No se construye hasta que un módulo lo necesite | ACC-044, GEN-018, AUD-001 |
| D-ACC-28 | **Un titular que se vuelve «único» a propósito** (encontrado por `revisor-seguridad` en la excepción (3) de D-ACC-27): con dos titulares, A suspende a B o lo da de baja, queda como único y acepta para su propio rol un permiso nuevo | **Decidido por David (2026-12-12): (a) más (b), con aviso.** (a) «Único» se fija al abrir la sugerencia. (b) La excepción no vale si el laboratorio tuvo más de un titular en los últimos 90 días, contando también a los titulares suspendidos; así cubre tanto suspender a B como quitarlo del todo. Se avisa a cualquier titular suspendido o retirado. **Lecturas del agente, confirmadas por David el 2026-12-12:** (i) cuenta como titular en la ventana toda persona que lo fue en esos 90 días, aunque después la suspendieran, la dieran de baja o le quitaran el permiso protegido (ACC-047 deja que otro titular se lo quite: es un tercer camino para quedar «único»); (ii) los 90 días se cuentan hacia atrás desde el momento de aceptar; (iii) el aviso sale cuando la ventana rechaza un intento de usar la excepción, y llega a quienes la ventana contó como titulares y ya no están activos (suspendidos, dados de baja o sin el permiso protegido). **Ajuste de David a (iii):** el aviso llega aunque esa persona ya no esté activa, porque es la que necesita enterarse, pero es **mínimo**: dice solo que hubo un intento bloqueado, sin detalles del laboratorio; y el rechazo **también queda en la bitácora** del laboratorio, para que detectarlo no dependa solo de alcanzar por correo a un ex miembro. **El día 90 todavía cuenta como «hace poco»** (David, 2026-12-12): ese día la excepción sigue bloqueada y solo se abre a partir del día 91. No se construye hasta que un módulo agregue el primer permiso | ACC-044, ACC-046, GEN-019 |
| D-ACC-29 | **Alcance de la excepción (2) de D-ACC-27** (encontrado por `revisor-seguridad`): tal como estaba, valía aunque otros ya tuvieran el permiso nuevo, y un titular al que el laboratorio le negó un permiso de dinero podría dárselo al rol de otra persona | **Decidido por David (2026-12-12): opción (b).** La excepción solo vale si nadie con relación activa en el laboratorio ya tiene ese permiso. No se construye hasta que un módulo agregue el primer permiso | ACC-044, GEN-018 |
| D-ACC-18 | Quien tiene un permiso de GEN-038 y **nunca** dio de alta su segundo factor: ¿su primera alta exige también el enlace al correo de ACC-033? Si no, quien tenga su contraseña da de alta su propio factor primero | Sí (ampliada por D-ACC-21: toda primera alta) | ACC-030, ACC-036 |
| ADR-0004 | Recuperación del segundo factor del operador | Pendiente | ACC-035 |

## 8. Cambios a la SPEC general en este PR (decisión D9, David 2026-12-10)
- **GEN-038:** se agrega quién reinicia el segundo factor de otra persona, que el titular del permiso protegido va por
  el rescate, y el enlace al correo antes de dar de alta el nuevo (ACC-032 a ACC-034), como pide ADR-0004.
- **GEN-039:** la lista de acciones críticas cambia «cambiar la contraseña de otra persona» por «mandar a otra persona
  el enlace de recuperación de su contraseña o reiniciar su segundo factor», y agrega que **toda acción del permiso
  protegido sobre otra persona** exige reconfirmación (plan A12).
- **GEN-040:** nadie fija, cambia ni conoce la contraseña de otra persona; solo se le manda el enlace de recuperación.
- **GEN-052:** «cambiar la contraseña de otra persona» se sustituye por «mandar el enlace de recuperación y reiniciar
  el segundo factor de otra persona».
- **GEN-038 (ronda 3):** el reinicio ajeno es a solicitud de la persona, en el laboratorio donde lo pidió (D-ACC-13 b).
- **GEN-039 y GEN-052 combinan** estos cambios con los de la SPEC de LAB (D-LAB-1 y D-LAB-3), ya en `dev`.
- **GEN-052 (2026-12-11):** suma «cerrar las sesiones de una persona en su laboratorio» (ACC-057, D-0008-2).

## 8b. Condiciones de la auditoría Fable (ronda 2, se cumplen al implementar)
1. **D-ACC-13 antes de P6:** cumplida; David eligió la opción (b) el 2026-12-10 y ACC-032 a ACC-034 la recogen.
2. El PR es de nivel alto (toca `docs/LISTA-ARRANQUE.md`): OK de David por acción y `revisor-seguridad`.

## 8c. Condiciones de `revisor-seguridad` (se cumplen al implementar)
1. **Ediciones de la relación e invitaciones (ACC-060, ACC-061, ACC-052):** van por funciones de la base o por permisos
   por columna que excluyen `estado`, `tipo` y el correo; nunca un permiso de cambio sobre la tabla entera. Lo mismo
   para leer y revocar invitaciones.
2. **Estados y tipo de la relación:** al pasar de «activa» a tres estados y sumar el tipo, P3 repite las pruebas de la
   prueba de concepto (B1 a B3 y la baja al instante, C2) con el modelo nuevo.
3. **ACC-036 y D-ACC-13 (b):** la sesión con solo contraseña existe y sirve para pedir el enlace y dar de alta el
   factor; P6 no la cierra sin querer.
4. **Pruebas contra Postgres real en P8:** último titular con dos transacciones a la vez, comparación con el correo de
   rescate y el token viejo de A que no cierra la sesión de B.

**De la revisión de D-ACC-25 a D-ACC-27 (2026-12-12), para cuando se construya ACC-044.** Son condiciones técnicas de
`revisor-seguridad`, no decisiones de David.
5. **La sugerencia es una fila del servidor** con su laboratorio, el permiso, la lista cerrada de roles y su estado
   (abierta, aceptada o descartada). Solo la crea la alta de un permiso nuevo. Aceptarla manda solo su identificador:
   nunca identificadores de rol ni de permiso. Se acepta una sola vez y se cierra al aceptarla; una de otro laboratorio
   responde «no encontrado».
6. **«El rol cambió» (D-ACC-25)** se compara con una versión del rol que cuenta sus permisos **y sus miembros**.
7. **Cuándo deja de estar abierta:** al aceptarla, al descartarla o al borrar el rol sugerido; la excepción a GEN-018
   y GEN-019 vale solo mientras esté abierta. Si además vence por tiempo, lo decide David **antes** de construirla.
   Los dos puntos que `revisor-seguridad` encontró en las excepciones (2) y (3) de D-ACC-27 los decidió David el
   2026-12-12 (D-ACC-28 y D-ACC-29). Las excepciones siguen sin construirse hasta que un módulo agregue el primer
   permiso; las lecturas de D-ACC-28 las confirmó David el 2026-12-12.
8. **Marca de «editado»:** el rol guarda una marca que se pone al cambiar sus permisos; no se calcula comparando con la
   plantilla, que cambia cada vez que un módulo agrega un permiso. Los laboratorios que ya existan reciben su origen
   (D-ACC-26) en la misma migración.
9. **Quién ejecuta la alta automática:** una función que ni `labden_app` ni `labden_auth` pueden ejecutar, o la
   migración del módulo con el OK de David. Un `CHECK` permite el autor «sistema» solo con su tipo reservado, y ese
   tipo no admite persona (AUD-001).
10. **Prueba del titular que se vuelve «único» (D-ACC-28):** A suspende a B e intenta aceptar sobre su propio rol: se
    rechaza. La prueba cubre los dos órdenes: A suspende a B **después** de abrirse la sugerencia y **antes** de que
    llegue el permiso nuevo (fijar «único» al abrir la sugerencia no basta para el segundo). Cubre también dar de baja
    a B en lugar de suspenderlo, y el borde de la ventana: si B dejó de ser titular hace menos de 90 días se rechaza, y
    si fue hace más de 90 días, se acepta. Los 90 días se cuentan hacia atrás desde el momento de aceptar, y quitarle a B
    el permiso protegido cuenta igual que suspenderlo o darlo de baja (lecturas (i) y (ii), confirmadas). Cuando la
    ventana rechaza, el rechazo queda en la bitácora del laboratorio y el aviso llega a los titulares que contó y ya no
    están activos; la prueba comprueba que el aviso no lleva detalles del laboratorio (lectura (iii) con el ajuste de
    David). Borde (David, 2026-12-12): si B dejó de ser titular hace exactamente 90 días, todavía se rechaza; a partir
    del día 91, se acepta.
11. **Dónde vive la ventana (propuesta del agente):** la base guarda desde cuándo y hasta cuándo cada persona fue
    titular, y la regla de los 90 días se comprueba en la base, dentro de la misma función que acepta la sugerencia;
    no solo en la aplicación, para que no se pierda en otra capa.
12. **Prueba de D-ACC-29:** un titular sin el permiso nuevo acepta la sugerencia solo si nadie con relación activa lo
    tiene; si otra persona activa ya lo tiene, se rechaza.
13. Las dos excepciones se prueban también por la negativa: fuera de una sugerencia abierta, GEN-018 y GEN-019 rigen
    sin salvedad.
14. La sugerencia de un laboratorio no se lista ni se acepta desde otro (prueba de aislamiento, `AGENTS.md` §4).

## 9. Registro de cambios
- 0.1 (2026-12-10): versión inicial.
- 0.2 (2026-12-10): corregida tras la ronda 1 de `revisor-spec` (1 importante) y de `auditor-fable` (RECHAZADO, B1 a B5):
  - ACC-036 nuevo: cambiar el propio segundo factor exige pasar el que ya existe (B1);
  - tipo de relación fijo desde la invitación; la del portal nunca lleva roles; «gestionar clientes del portal» no
    actúa sobre el personal (B2);
  - ACC-049 y D-ACC-12: permisos que se pueden perder sin salida, para decisión de David (B3);
  - reinicio del segundo factor solo sobre relación activa, quita la marca de las sesiones abiertas, y el enlace se
    puede volver a pedir (B4);
  - ACC-034 sigue ADR-0004: el titular va por el rescate; un reinicio en otro laboratorio no le devuelve el permiso
    protegido (B5 y revisor, importante 1);
  - además: ACC-047 cita LAB-013 (condición de Fable en LAB), titulares con relación activa, respuesta idéntica en
    ACC-041, correo de la invitación en ACC-061, D-ACC-14 (invitaciones de quien sale), lista de ACC-081, «puesto» y
    «segundo factor» como propuesta, atribución a LID corregida y alcance de la ola 1a hasta 3.9.
- 0.2, ronda 2 (2026-12-10): `revisor-spec` sin importantes; `auditor-fable` **APROBADO CON CONDICIONES** (sección 8b).
  Detalles menores corregidos sin otra ronda: los endurecimientos sin decisión quedan como propuesta D-ACC-15; D-ACC-13
  explica su costo para el otro laboratorio y las opciones (a) a (c); precedencia de ACC-033 sobre la «primera
  alta»; prueba de D-ACC-14 en ACC-050; prueba del portal sin roles enlazada; comparación del correo de rescate por
  función de la base; quien pierde su factor no entra hasta el reinicio.
- 0.2, seguridad (2026-12-10): `revisor-seguridad` ronda 1 sin importantes; sus detalles menores van como decisiones
  D-ACC-16 a D-ACC-18 y condiciones en la sección 8c.
- 0.3 (2026-12-10): **aprobada por David**, con sus decisiones (sección 7): D-ACC-12 (a), D-ACC-13 (b), D-ACC-17 con
  tope de 20 enlaces por laboratorio al día, y las demás propuestas aceptadas. Cambia el texto de ACC-032 y ACC-034
  (reinicio solo a solicitud de la persona), ACC-036 (enlace en la primera alta, D-ACC-18), ACC-041 (tope e
  invalidación), ACC-043 y ACC-049 (nadie deja un permiso sin portador), ACC-080 y la tabla de errores.
- 0.3, ronda 3 (2026-12-10): `revisor-spec` encontró 2 importantes: ACC-034 no recogía las tres cláusulas aceptadas de
  D-ACC-13 ni su relación con ACC-047; D-ACC-16 no estaba en ningún requisito. Corregidos en ACC-034, ACC-050,
  ACC-053 y ACC-070 (ronda 4 con OK de David). Detalles sin fuente pasan a D-ACC-19 a D-ACC-21 (pendientes);
  ACC-043 dice que el borrado se rechaza completo; GEN-038 dice que el reinicio es a solicitud de la persona.
- 0.4 (2026-12-10): David acepta las propuestas de D-ACC-19 (la solicitud de reinicio vence a las 72 horas), D-ACC-20
  (día del laboratorio, solo envíos reales, 429) y D-ACC-21 (enlace en toda primera alta). Cambia el texto de ACC-032,
  ACC-036, ACC-041 y la tabla de errores. Ese mismo día David contesta D-ACC-22 (el reenvío del enlace de la primera
  alta tiene el freno de GEN-033); cambia el texto de ACC-036.
- 0.5 (2026-12-11): decisiones de ADR-0008 aprobadas por David. ACC-032 avisa a la persona por correo al crear la
  solicitud de reinicio (D-0008-13). ACC-036 suma una tercera excepción, el alta tras quitar el último factor, con
  enlace al correo (D-0008-12), y cierra las demás sesiones al dar de alta un factor desde una sesión sin factor
  (D-0008-8). Ese mismo día David decide la segunda parte de D-0008-2: ACC-057 nuevo (cerrar las sesiones de otra
  persona solo en el propio laboratorio) y ACC-041 aclara que su «lo único» es sobre la contraseña. Y D-P3-1 (plan de
  P3): ACC-044 dice qué pasa con los permisos que agregan los módulos después.
- 0.6 (2026-12-11): David decide D-ACC-23 (el rol Administrador recibe solo los permisos nuevos; en los
  demás roles, la sugerencia respeta GEN-018 y GEN-019) y D-ACC-24 (freno de 1 aviso cada 5 minutos en ACC-032 y
  ACC-057). Cambian ACC-032, ACC-044 y ACC-057. Quedan para David D-ACC-25 (sugerencia vieja), D-ACC-26 (qué
  rol es el Administrador) y D-ACC-27 (choques de D-ACC-23 con otras reglas).
- 0.7 (2026-12-12, P3b): David pide el freno de pedir y cancelar el reinicio en bucle como requisito con su prueba, y
  que no viva solo en el intermediario de la red. Cambia ACC-032; cómo se cuenta queda como propuesta para P6.
- 0.8 (2026-12-12): David decide D-ACC-25 (la sugerencia vieja se rechaza y se vuelve a mostrar), D-ACC-26 (el
  Administrador es el que nació de la plantilla) y D-ACC-27 (un Administrador editado recibe sugerencia; dos
  excepciones a GEN-018 y GEN-019 solo para aceptar permisos nuevos; autor «sistema» en la bitácora). Cambian ACC-044,
  ACC-045 y ACC-046, y con ellos GEN-018, GEN-019 y AUD-001. `revisor-seguridad` agrega las condiciones 5 a 12 de la
  sección 8c y encuentra dos puntos en las excepciones, que se le presentan a David aparte. Las tres lecturas del agente (qué es
  «editar» el Administrador, que (1) valga para todo permiso nuevo y que (3) valga solo para el único titular) las
  confirma David el 2026-12-12.
- 0.9 (2026-12-12): David decide D-ACC-28 (la excepción del único titular no vale si el laboratorio tuvo más de un
  titular en los últimos 90 días, contando a los suspendidos, y se avisa a los suspendidos o retirados) y D-ACC-29 (la
  excepción a GEN-018 solo vale si nadie con relación activa tiene el permiso). Cambian ACC-044 y ACC-046, y con ellos
  GEN-018 y GEN-019; la sección 8c cambia sus condiciones 7 y 10 y suma la 11 y la 12 (las antiguas 11 y 12 pasan a
  13 y 14). Tres lecturas del agente sobre D-ACC-28 quedan por confirmar.
- 0.10 (2026-12-12): David confirma las tres lecturas de D-ACC-28, con un ajuste en la tercera: el aviso a un titular
  que ya no está activo es mínimo (solo que hubo un intento bloqueado, sin detalles del laboratorio) y el rechazo queda
  también en la bitácora; y decide que el día 90 todavía cuenta como «hace poco» (la excepción se abre a partir del
  día 91). Cambian ACC-044, la fila D-ACC-28, las condiciones 7 y 10 de la sección 8c, y GEN-019.
