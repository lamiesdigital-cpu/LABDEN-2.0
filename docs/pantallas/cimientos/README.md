# Guiones de las pantallas de los cimientos

- **Estado:** borrador. David contestó el paquete de preguntas el 2026-12-14 y sus respuestas ya están aplicadas (tabla
  del final). Los textos exactos de los mensajes (`M-…`) **no están aprobados**: David los ve en el prototipo.
- **Fecha:** 2026-12-13 · **Hecho por:** carril D (carril de documentos; autorización de David, 2026-12-13).
- **Sirve para:** el paso P10 del plan de cimientos (`docs/planes/cimientos-ola-1a-2026-12-10.md`). Cada pantalla va
  primero como prototipo en Claude Design, que David aprueba (`AGENTS.md` §2.12, `docs/proceso-pantallas.md`). El guion
  es lo que se le pide al prototipo y contra lo que se revisa.
- **Fuentes:** SPEC general, SPEC de LAB (0.3), de ACC (0.10) y de AUD (0.7); ADR-0002 a ADR-0008; plan de cimientos.
  Leídas en `origin/dev` `df4f755`. Las respuestas del 2026-12-14 se aplicaron sobre `origin/dev` `a8ef17d`, que ya
  trae el plan de P5 (`docs/planes/cimientos-p5-inicio-sesion.md`).

## Los guiones

| # | Archivo | Pantallas |
|---|---|---|
| 1 | `01-entrar-segundo-factor-elegir-laboratorio.md` | Entrar, pasar el segundo factor, pedir su reinicio, elegir laboratorio, dar de alta y cambiar el segundo factor, salir y mis sesiones |
| 2 | `02-invitacion-y-activar-cuenta.md` | Abrir una invitación, crear la cuenta o entrar con la que ya existe, y los primeros pasos |
| 3 | `03-recuperar-y-cambiar-contrasena.md` | Pedir el enlace, elegir contraseña nueva, cambiar la propia contraseña |
| 4 | `04-personal-invitaciones-roles.md` | Equipo, invitaciones, acciones del titular sobre una persona, roles, usuarios del portal, mis permisos |
| 5 | `05-configuracion-laboratorio.md` | Datos del laboratorio, contactos de rescate, límite de sesión, si los dentistas independientes usan el portal, y la pantalla mínima del operador («Laboratorios») |
| 6 | `06-bitacora.md` | Bitácora del laboratorio y registro de mi cuenta |
| 7 | `07-correos.md` | Los correos de los cimientos: invitación, activación del primer operador, recuperación de contraseña y avisos de seguridad |

## Cómo leer cada guion

Cada guion separa tres cosas, para no mezclar lo decidido con lo que propone el agente (lección del 2026-12-11,
`docs/LESSONS.md`):

- **Regla.** Lo que ya dice la SPEC o un ADR aceptado, con su ID. No se discute aquí.
- **Redacción propuesta.** El texto exacto que vería la persona. La SPEC casi nunca fija palabras: fija qué se puede
  decir y qué no. Las palabras las propone el agente y **las aprueba David**. Cada mensaje lleva una clave (`M-1.03`)
  para que P10 la cite.
- **Pregunta para David.** Lo que la SPEC no dice. No es regla nueva: mientras David no conteste, esa parte no se
  dibuja como definitiva ni se construye. Van numeradas `P-PAN-nn` y juntas al final de este archivo.
- **Decidido por David.** Una pregunta que David ya contestó. Lleva la fecha y el número de la pregunta, y solo dice
  lo que David dijo: lo que el agente agrega para poder dibujarlo sigue marcado como propuesta o como lectura del
  agente.

Lo que diga la SPEC manda sobre el guion y sobre el prototipo. Si el prototipo muestra algo que la SPEC no tiene, es
una pregunta para David (`docs/proceso-pantallas.md`).

## Reglas comunes a todas las pantallas

| Tema | Regla | De dónde sale |
|---|---|---|
| Idioma | Todo en español. | `AGENTS.md` §8 |
| Un solo sitio | El navegador ve un solo dominio. Lo de entrar vive bajo `/auth/…`. | ADR-0007, ADR-0008 §5 |
| Direcciones | Ninguna dirección web lleva nombres, correos ni datos de pacientes. | GEN-130 |
| Sin sesión | Una pantalla que pide sesión manda a «Entrar». Después de entrar solo se regresa a direcciones de la propia aplicación. | GEN-016, GEN-044 |
| Salir | En toda pantalla con sesión hay un botón «Salir» a la vista. | ADR-0008 §9 (ASVS 7.4.4) |
| Lo que no puedes hacer no se ve | Quien no tiene el permiso no ve el botón ni el menú. Si aun así lo intenta, el servidor lo rechaza. | `AGENTS.md` §6 (3) |
| Lo ajeno no existe | Algo de otro laboratorio se ve igual que algo que no existe. | GEN-004 |
| Sin recordarme | No hay casilla «recordarme»: la sesión se cierra sola a los 30 minutos sin uso y dura 12 horas como máximo (menos si el laboratorio lo endurece). | GEN-037, LAB-020, ADR-0008 §1 (cookie sin `Max-Age`) |
| Campos de contraseña | Se puede pegar, se puede usar un gestor de contraseñas y hay un botón para ver lo que se escribe. | ADR-0008 §9 (ASVS 6.2.x, «P10») |
| Enlaces del correo | La página del enlace no hace nada sola: muestra un botón y solo al pulsarlo se usa el enlace. Así un lector de correo que abre enlaces no lo gasta. | ADR-0008 §4 |
| Datos de ejemplo | Los prototipos usan solo datos inventados (abajo). Nunca datos reales. | `docs/proceso-pantallas.md` |

## Estados que toda pantalla dibuja

| Estado | Qué se ve | Regla |
|---|---|---|
| **Cargando** | Un marcador de espera en el lugar del contenido; los botones de enviar quedan apagados mientras se manda, para no mandar dos veces. | — (redacción y forma: propuesta) |
| **Vacío** | Una frase que dice que no hay nada todavía y, si la persona puede, el botón para crear lo primero. | — (propuesta) |
| **Éxito** | Un aviso corto que dice qué se hizo. | — (propuesta) |
| **Error de un campo** | El texto del error junto al campo, y el campo marcado. | 422 «con el campo» (LAB §5, ACC §5, AUD §5) |
| **Error general** | Un aviso arriba del formulario. Nunca detalles técnicos. | `docs/reglas/estilo.md` regla 13 |

## Mensajes comunes (redacción propuesta)

| Clave | Cuándo | Texto | Regla detrás |
|---|---|---|---|
| M-0.01 | Sin sesión (401) | «Inicia sesión.» | Texto de la SPEC: ACC §5, LAB §5, AUD §5 |
| M-0.02 | La sesión se cerró por tiempo | «Tu sesión se cerró. Vuelve a entrar.» | GEN-037. La API responde lo mismo sea cual sea la causa (`docs/AMENAZAS.md`, P4): la pantalla no puede decir por qué |
| M-0.03 | Sin el permiso (403) | «No tienes permiso para hacer esto.» | GEN-016: sin decir si el recurso existe |
| M-0.04 | Ajeno o inexistente (404) | «No encontramos lo que buscas.» | GEN-004, GEN-016 |
| M-0.05 | Error del servidor (500) | «Algo salió mal. Intenta de nuevo en un momento.» | Sin detalles (estilo, regla 13). No promete «no se hizo ningún cambio»: en la API la petición solo se confirma si no falló (`docs/AMENAZAS.md`, P4), pero el servicio de inicio de sesión anota el intento antes de verificar (ADR-0008 §3) |
| M-0.06 | El servicio está ocupado (503) | «Hay mucha gente entrando en este momento. Intenta de nuevo en unos segundos.» | ADR-0008 §1 (cola de cálculo llena) |
| M-0.07 | La acción pide segundo factor y la sesión no lo ha pasado | «Para esto necesitas tu segundo factor.» con el botón «Configurar mi segundo factor» o «Pasar mi segundo factor», según el caso | ACC-030, GEN-038 |
| M-0.08 | Falta la conexión o el servidor no contesta | «No pudimos conectar. Revisa tu conexión e intenta de nuevo.» | — |

## Reconfirmar la identidad (GEN-039)

Es una ventana que aparece encima de la pantalla cuando la acción es crítica. La usan los guiones 1, 4 y 5.

- **Regla:** pide el **segundo factor** si la persona lo tiene; si no, la **contraseña** (ADR-0004). Vale para **una
  sola acción** y vence pronto (ADR-0004; ADR-0008 §7; plan P6). La confirmación queda atada a la acción y a la persona
  o cosa afectada **que la ventana mostró** (plan, condición A4): por eso la ventana siempre dice qué se va a hacer y
  sobre quién. Los fallos se cuentan por sesión (ADR-0008 §3).
- **No se acepta un código de respaldo** en esta ventana (decidido por David, 2026-12-14, P-PAN-03).
- **Quién la ve con segundo factor siempre:** quien administra los accesos y el operador, porque para ellos el segundo
  factor es obligatorio (GEN-038).

| Elemento | Contenido |
|---|---|
| Título | «Confirma que eres tú» |
| Resumen | Una frase con la acción y el destino. Ejemplo: «Vas a suspender a **Bruno Muestra** en **Laboratorio Dental Aurora**.» |
| Campo (con segundo factor) | Botón «Usar mi llave de acceso» y, como alternativa, «Código de 6 dígitos» de la aplicación |
| Campo (sin segundo factor) | «Tu contraseña» |
| Botones | «Confirmar» y «Cancelar» |

| Clave | Cuándo | Texto |
|---|---|---|
| M-0.10 | Pie de la ventana | «Esta confirmación vale solo para esta acción.» |
| M-0.11 | No se pudo confirmar | «No pudimos confirmar que eres tú. Intenta de nuevo.» |
| M-0.12 | La confirmación venció antes de terminar | «La confirmación venció. Vuelve a confirmar para seguir.» |
| M-0.13 | Se canceló | No se hace nada y la pantalla queda como estaba. |

## Datos de ejemplo para los prototipos (inventados)

- **Laboratorios:** «Laboratorio Dental Aurora» y «Prótesis Dentales Prisma». Zona horaria: «América/Ciudad de México».
- **Personas:** Ana Ejemplo (administra los accesos), Bruno Muestra (Gerente), Carla Demo (Recepción), Dora Prueba
  (Producción), Elías Ficticio (dentista del portal), Omar Ensayo (operador de la plataforma).
- **Correos:** terminan en `@ejemplo.test` (`ana@ejemplo.test`). Ese dominio no existe en internet.
- **Teléfono:** `55 0000 0001`.
- **Roles:** los 7 de partida: Administrador, Gerente, Producción, Ver finanzas, Recepción, Recepción y aprobación,
  Contabilidad (GEN-013).

## Preguntas para David (un solo paquete)

Cada una está explicada en su guion. «Mientras tanto» dice qué hacía el guion antes de la respuesta. La última columna
es la respuesta de David del 2026-12-14; «Se acepta» quiere decir que el «mientras tanto» quedó como decisión. Las
P-PAN-37 a P-PAN-41 (guion 7) las contestó ese mismo día, después del primer paquete. Solo sigue abierta la P-PAN-33.

| ID | Guion | Pregunta | Mientras tanto | Respuesta de David (2026-12-14) |
|---|---|---|---|---|
| P-PAN-01 | Todos | **¿Qué ve una persona justo después de entrar a su laboratorio?** P10 no lista una pantalla de inicio, y los módulos de trabajo (órdenes, clientes) llegan después de los cimientos. | Una página mínima con el nombre del laboratorio y el menú de lo que su permiso le deja ver | Se acepta |
| P-PAN-02 | Todos | **¿Quién escribe los textos de los correos** (invitación, recuperación, avisos de seguridad)? La SPEC de NOT no existe todavía. Estos guiones solo cubren pantallas. | Los correos quedan fuera | **Distinto:** los correos de los cimientos se escriben en el guion 7 (`07-correos.md`), con el mismo formato |
| P-PAN-03 | Todos | En la ventana de reconfirmar, **¿se acepta un código de respaldo** en lugar del segundo factor? ADR-0004 dice «el segundo factor», sin decir si el código de respaldo cuenta. | No se ofrece | Se acepta |
| P-PAN-04 | 1 | Cuando alguien falla el código del segundo factor varias veces y le toca esperar, **¿la pantalla puede decirle cuánto falta?** En la contraseña no se puede (GEN-033 c); del segundo factor la SPEC no dice nada. | Un solo mensaje, sin tiempo | Se acepta |
| P-PAN-05 | 1 | En «elegir laboratorio», **¿se muestra el logotipo** de cada laboratorio o solo el nombre? La SPEC solo habla del nombre (ACC-004; ADR-0008 2.3). | Solo el nombre | Se acepta |
| P-PAN-06 | 1 | Al pedir el reinicio del segundo factor, **¿se le avisa a todos** que, si administran los accesos de algún laboratorio, ese permiso queda suspendido tras el reinicio (ACC-034)? | Se muestra el aviso a todos por igual, marcado como propuesta | Se acepta |
| P-PAN-07 | 1 | **¿Qué le dice la pantalla al operador que perdió su segundo factor?** ACC-035 está pendiente: no hay camino. | La opción de pedir reinicio no aparece para quien no tiene laboratorios; sin mensaje especial | Se acepta |
| P-PAN-08 | 1 | A quien tiene un permiso que exige segundo factor y no lo ha dado de alta, **¿se le avisa al entrar** o solo cuando intenta usar el permiso (ACC-030)? | Solo al intentarlo | **Distinto:** las dos cosas. Aviso al entrar, que se puede cerrar, y bloqueo al intentar usar el permiso |
| P-PAN-09 | 1 | En «mis sesiones», **¿qué se muestra de cada sesión?** ADR-0008 dice «dispositivo aproximado y hora, sin ubicación». ¿Se muestra también el laboratorio de cada una? | Dispositivo aproximado, hora de entrada y laboratorio | Se acepta |
| P-PAN-10 | 2 | Quien abre una invitación, **¿puede saber por la pantalla si ese correo ya tiene cuenta?** Hace falta para pedirle «crea tu contraseña» o «entra con tu cuenta». Quien trae el enlace ya demostró que recibe ese correo. | El guion dibuja los dos caminos y deja la bifurcación como pendiente | **Distinto:** la pantalla **no** revela si el correo ya tiene cuenta. Ofrece los dos caminos y la respuesta es la misma, como en el plan de P5 (T14 y condición F2) |
| P-PAN-11 | 2 | Antes de aceptar, **¿la página muestra el nombre del laboratorio** que invita? | Sí se muestra, marcado como propuesta | Se acepta |
| P-PAN-12 | 2 | **Nombre de la cuenta:** ¿qué límites tiene (mínimo, máximo)? ¿Se pide en un campo o en dos (nombre y apellidos)? | Un solo campo, obligatorio, sin más límites | Se acepta. Largo máximo: 120 caracteres |
| P-PAN-13 | 2 y 3 | Al elegir contraseña, **¿un campo con botón de ver, o dos campos** (escribirla dos veces)? | Un campo con botón de ver | Se acepta |
| P-PAN-14 | 3 | Después de elegir la contraseña nueva con el enlace, **¿la persona queda dentro o vuelve a «Entrar»?** ACC-012 dice que se cierran todas las sesiones; no dice si se abre una. | Vuelve a «Entrar» | Se acepta |
| P-PAN-15 | 4 | **¿Quien administra los accesos ve la lista del equipo aunque no tenga «gestionar el equipo»?** ACC-061 lo da a entender; ACC-060 pide ese permiso para la lista. | Sí la ve | Se acepta |
| P-PAN-16 | 4 | Lista del equipo: **¿se muestran los dados de baja?, ¿hay buscador, orden o páginas?** | Activos y suspendidos a la vista; los dados de baja tras un filtro; orden por nombre; sin buscador | Se acepta |
| P-PAN-17 | 4 | **«Contacto de trabajo»** (ACC-060): ¿qué es exactamente (teléfono, extensión, texto libre) y qué límites tiene? | Un campo de texto libre, opcional | Se acepta. Largo máximo: 120 caracteres |
| P-PAN-18 | 4 | Al invitar personal, **¿es obligatorio elegir al menos un rol?** ¿Y la invitación puede traer ya el permiso de administrar accesos, o ese siempre se da después? | Al menos un rol; el permiso protegido se da después | Se acepta |
| P-PAN-19 | 4 | **Revocar y reenviar una invitación** (ACC-052): ¿piden reconfirmación? ¿Y quién revoca o reenvía las invitaciones al portal: quien las mandó con «gestionar clientes del portal» o solo quien administra los accesos? | Con reconfirmación; las del portal, quien tenga «gestionar clientes del portal» | Las de personal piden reconfirmación. Las del portal las revoca o reenvía quien tenga «gestionar clientes del portal», **sin** reconfirmación y con un «¿seguro?» (David lo da por decidido el 2026-12-14 en D-CLI-18) |
| P-PAN-20 | 4 | **¿Cómo se entera quien administra los accesos de que alguien pidió el reinicio de su segundo factor?** ACC-032 lo deja en la bitácora y avisa a la persona, pero no dice cómo se entera el titular. | Una lista «Solicitudes de reinicio» en la pantalla del equipo | Se acepta |
| P-PAN-21 | 4 | **Nombre de un rol:** ¿puede repetirse dentro del laboratorio?, ¿qué límites tiene? | Obligatorio; no se repite dentro del laboratorio | Se acepta. Largo máximo: 120 caracteres |
| P-PAN-22 | 4 | **Volver después de una baja** (ACC-053): la SPEC dice que exige a un titular y que el cómo lo fija P8. ¿Se dibuja ya? | No se dibuja | Se acepta |
| P-PAN-23 | 4 y 5 | **¿Dónde y con qué permiso decide el laboratorio si sus dentistas independientes usan el portal** (GEN-007; fila 1 de `docs/LISTA-ARRANQUE.md`)? La SPEC de LAB no tiene ese requisito, y sin esa decisión toda invitación al portal se rechaza (ACC-070). | No se dibuja el interruptor; la pantalla de invitar al portal muestra el rechazo | **Distinto:** el interruptor vive en Configuración del laboratorio (guion 5.4); lo cambia quien puede cambiar los datos del laboratorio y queda en la bitácora. Sin valor de fábrica: apagado, se rechaza invitar al portal. Falta ese requisito en la SPEC de LAB |
| P-PAN-24 | 5 | **Logotipo:** los tipos de archivo y el tamaño máximo los fija la SPEC de ARC, que no existe (LAB-012). ¿El logotipo espera a ARC? | Se dibuja el lugar; subirlo queda «en espera» | Se acepta |
| P-PAN-25 | 5 | **Teléfono de rescate:** ¿qué formato se acepta? | Texto con dígitos, espacios y «+», obligatorio | Se acepta |
| P-PAN-26 | 5 | **Límite de sesión:** ¿en qué pasos se elige (de minuto en minuto, de 5 en 5)? ¿Se puede volver a «el de la plataforma»? | Minutos enteros; hay un botón «Usar el de la plataforma» | Se acepta |
| P-PAN-27 | 5 | **Alta de un laboratorio por el operador** (LAB-001 a LAB-007): no está en la lista de P10 ni en los seis grupos, pero sin esa pantalla nadie crea un laboratorio desde el sistema y LAB-001 no cumple la definición de terminado. ¿Entra en los cimientos? ¿Y qué ve el operador al entrar, si la administración de la plataforma (ADM) es de la ola 1b? | Va como anexo del guion 5, sin dibujar hasta que David diga | **Distinto:** sí entra en los cimientos, en versión mínima: al entrar, el operador ve solo «Laboratorios» (la lista y «Crear laboratorio», con reconfirmación) y «Salir». Todo lo demás de ADM sigue en la ola 1b (guion 5.5) |
| P-PAN-28 | 6 | **Horas de la bitácora:** ¿se muestran en la zona horaria del laboratorio (LAB-014)? | Sí, y la pantalla dice qué zona es | Se acepta |
| P-PAN-29 | 6 | **Entradas del operador con filtros puestos:** AUD-036 dice que ningún filtro las oculta. ¿Se muestran siempre arriba, aparte, aunque el filtro pida otra cosa? | Sí: un bloque fijo «Accesos del operador de la plataforma» | Se acepta |
| P-PAN-30 | 6 | **Registro de mi cuenta:** ¿lleva filtros o páginas? La SPEC solo dice qué muestra (AUD-040). | Por páginas, sin filtros | Se acepta |
| P-PAN-31 | 6 | **Nombres de las acciones** de la bitácora en lenguaje llano: la SPEC fija la lista de acciones, no cómo se llaman en pantalla. | La tabla propuesta del guion 6 | Se acepta |
| P-PAN-33 | 1 y 4 | **Reinicio del segundo factor de quien administra los accesos del mismo laboratorio.** ACC-032 dice que el reinicio «no sirve para quien es titular del permiso protegido» y ACC-034 que lo recupera «solo por el rescate… nunca con otro titular»; ADR-0008 2.8 (punto 4) sí lo aplica y deja el permiso suspendido hasta que otro titular lo levante. ¿Cuál manda? | La pantalla de pedirlo no promete nada; en el guion 4 esa acción no se dibuja | **Sin decidir.** David la pasa a la sesión principal para resolverla en el plan de P6, y el 2026-12-15 pidió verla antes de que se resuelva: la sesión principal se la muestra antes de cerrarla en ese plan. Mientras tanto no se dibuja |
| P-PAN-34 | 3 | La contraseña no puede contener «el nombre del laboratorio en el que se registra» (ADR-0008 §8). **Al cambiarla o recuperarla, ¿qué nombre se revisa**, si la persona no se registra en ninguno y puede trabajar con varios? GEN-034 dice que la regla es una sola. | El mensaje nombra el laboratorio; la regla exacta queda pendiente | Ya estaba decidido en D-P5-11: esa regla queda fuera por ahora. El mensaje no nombra al laboratorio |
| P-PAN-35 | 1 | **Entrar con la contraseña correcta pero con demasiadas sesiones a medias** (5 pendientes, o 10 por hora; propuestas de ADR-0008 2.4): ¿qué mensaje ve? Si es distinto del de «no pudimos iniciar tu sesión», confirma que la contraseña era buena. | El mismo mensaje M-1.03 | Alineado con el plan de P5 (T6 y condición F9): se ve el mismo mensaje que un intento frenado, no uno propio |
| P-PAN-36 | 4 | **Acciones sobre usuarios del portal** (invitar, suspender, reactivar, dar de baja): GEN-039 limita la reconfirmación a las acciones del permiso protegido, pero el plan de cimientos (P6 y condición A12) y ADR-0008 §6 piden un comprobante con sello para las acciones sobre otra persona, incluido cerrar sus sesiones por una baja. ¿Reconfirman? | Sin reconfirmar; solo una pregunta de «¿seguro?» | **Distinto:** suspender, reactivar y dar de baja a un usuario del portal **sí** piden reconfirmación (plan de cimientos, P6 y condición A12: comprobante con sello para toda acción sobre otra persona). Invitar, no. Falta poner de acuerdo el texto de GEN-039 |
| P-PAN-32 | 3 | Al cambiar la propia contraseña, **¿se rechaza una nueva igual a la actual?** La SPEC no lo pide; el guion lo propone. | Se rechaza, marcado como propuesta | Se acepta |
| P-PAN-37 | 7 | **¿Con qué nombre y desde qué dirección salen los correos?** Depende del dominio, que todavía no está decidido (pregunta P-STG-1 del plan de staging). | «LABDEN» como nombre; la dirección queda en blanco | **Opción (a):** «LABDEN» y una dirección de «no responder» del dominio (el dominio sigue sin decidir) |
| P-PAN-38 | 7 | **¿Se avisa por correo cuando cambia la contraseña de una cuenta, o cuando se da de alta o se quita un segundo factor?** La SPEC no lo pide: esos movimientos solo quedan en el registro de la cuenta (ACC-081). | No se mandan | **Opción (c):** sí se avisa por correo al cambiar la contraseña y al dar de alta o quitar un segundo factor (guion 7, sección 7.5). La SPEC todavía no lo pide |
| P-PAN-39 | 7 | El enlace de contraseña que manda quien administra los accesos (ACC-041): **¿el correo dice que lo pidió su laboratorio**, o es idéntico al que pide la propia persona? | Idéntico; no dice quién lo pidió | **Opción (b):** el correo dice que lo pidió su laboratorio, con el nombre del laboratorio (M-7.31) |
| P-PAN-40 | 7 | **¿El correo de invitación nombra a la persona que invita**, además del laboratorio? | Solo el laboratorio | **Opción (a):** se acepta |
| P-PAN-41 | 7 | En los avisos de seguridad, **¿a quién se le dice a la persona que acuda** si no reconoce el movimiento? No hay canal de ayuda definido. | «Cambia tu contraseña» y, si aplica, «habla con tu laboratorio»; sin correo ni teléfono de ayuda | **Opción (a):** se acepta |

## Lo que estos guiones no cubren

- Las pantallas del operador para administrar la plataforma, el modo acompañamiento y el rescate: ADM, ola 1b. De los
  cimientos solo es la pantalla mínima «Laboratorios» (guion 5.5; decidido por David, 2026-12-14, P-PAN-27).
- Cambiar de laboratorio sin volver a entrar: ola posterior (ACC-004).
- Clínicas y su personal: ola 2.
- Las sugerencias de permisos nuevos (ACC-044): no se construyen hasta que un módulo agregue el primer permiso.
- Estados del laboratorio, exportación, baja y purga: ola 1b (LAB-030 a LAB-052).
- El reinicio del segundo factor de quien administra los accesos del mismo laboratorio (P-PAN-33, sin decidir).
- Qué hace el operador que pierde su segundo factor (ACC-035, pendiente).
