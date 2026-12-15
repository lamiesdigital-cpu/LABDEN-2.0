# Minado: notificaciones (avisos, correos y push)

Evidencia para que David decida. No es una SPEC ni una decisión. Todo lo minado queda **por validar**.

## 1. Encabezado

| Repo | Rama | Commit | Fecha del commit |
|---|---|---|---|
| Web-LABDEN (WL), fuente principal | `origin/main` (copia local, sin actualizar) | `4c0a32d` | 2026-12-03 02:15 (-06:00) |
| LID (solo buenas prácticas genéricas) | `dev` | `b6836c7c` | 2026-12-10 11:35 (-06:00) |

- **Fecha del minado:** 2026-12-13.
- **SPEC contrastadas** (LABDEN 2.0 en el commit `fb119cc`, 2026-12-13T23:13:04-06:00): SPEC-GENERAL, SPEC-ACCESO, SPEC-LABORATORIO y SPEC-AUDITORIA de LABDEN 2.0 (solo los requisitos que pidió el encargo).
- **Comandos (todos de lectura):** `git rev-parse`, `git log`, `git ls-tree`, `git show`, `git grep`, más `ls`, `grep`, `awk`, `nl`, `sed -n`, `cut` y `wc` sobre esas salidas y sobre las SPEC. No se ejecutó código ni pruebas.
- **Archivos saltados:** ninguno. No se abrió ningún `.env`, credencial, respaldo ni volcado.

**Rutas abreviadas de WL:** `A/` = `apps/api/src/`, `W/` = `apps/app/`, `S/` = `packages/shared/`.

**Leído de WL** (varios solo por tramos):
- `A/modules/notifications/`: los cinco archivos.
- `A/modules/push/`: los seis archivos.
- Correo y tareas: `A/lib/emailService.ts`, `A/services/{billing-dunning,expiration,purge,lab-contact,lab-export-token,pii}.ts`, `A/jobs/dailyCron.ts`.
- Disparadores: `A/modules/orders/{service,messages.service,order-tests.service,repository}.ts`, `A/modules/finance/{routes,webhookHandlers}.ts`, `A/modules/auth/routes.ts`, `A/modules/support-bot/{routes,admin.routes}.ts`, `A/modules/stations/routes.ts`, `A/modules/admin/routes.ts`, `A/modules/users/deactivation.service.ts`.
- Soporte: `A/lib/{middleware,rateLimit,audit}.ts`.
- Esquema: `S/src/schema.ts` y las migraciones `0000`, `0021`, `0038`, `0039` y `0042`.
- Pantalla: `W/public/sw.js`, `W/src/lib/hooks/useNotifications.ts`, `W/src/lib/api/{notifications,client}.ts`, `W/src/lib/pwa/push-client.ts`, `W/src/components/{orders/NotificationBell,pwa/NotificationOptIn}.tsx`.

**Leído de LID** (rutas relativas a la carpeta de la aplicación): `apps/api/src/avisos-catalogo.js`, `apps/api/src/modulos/avisos.js` y tramos de `apps/api/src/comun.js` y `apps/api/src/modulos/configuracion.js`.

## Resumen de auditoría

| Resultado | Cuántos | Cuáles |
|---|---|---|
| Coincide | 0 | — |
| Difiere | 5 | GEN-006, GEN-036, GEN-101, GEN-130, ACC-041 |
| Solo en la SPEC | 11 | GEN-031, GEN-051, GEN-111, ACC-032, ACC-033, ACC-036, ACC-044, ACC-057, LAB-016, LAB sección 8c punto 1, AUD-036 |
| Solo en el código | la mayoría de los MIN-NOT | Las SPEC leídas no hablan de avisos de órdenes, push, leídos ni correos de cobro. La SPEC de notificaciones está «por escribir» (SPEC-GENERAL §5). |
| Riesgos | 15 | R1 a R15 |

## 2. Riesgos, errores y huecos de WL (para NO heredar)

La gravedad es una estimación del agente. Todos salen de leer el código; ninguno se reprodujo.

### Gravedad alta

**R1. El aviso no guarda su laboratorio.**
- Dónde: `S/src/schema.ts:408-417`; `A/modules/notifications/notifications.repository.ts:13-23, 42-47`.
- Caso: un dentista trabaja con los laboratorios A y B. Entra a A y ve en la campanita los avisos de B, con folios e importes de B. El texto dice «el laboratorio», sin decir cuál, y los folios pueden repetirse entre laboratorios.
- Precisión del carril C (revisión del 2026-12-13): en WL, hoy, el sistema impone un solo laboratorio por dentista
  (informe transversal de WL del 2026-12-10, MIN-TEN-007 y fila 2 de su tabla de discrepancias), así que el caso es sobre todo un riesgo para
  LABDEN 2.0, donde una cuenta sí trabaja con varios laboratorios (GEN-006).
- Más daño: «marcar todo» marca los de todos; si el dentista deja de estar vinculado a un laboratorio, sus avisos de ese laboratorio se siguen viendo (la consulta solo filtra por persona).

**R2. Un correo rechazado cuenta como enviado, y el aviso no se vuelve a mandar.**
- Dónde: `A/lib/emailService.ts:933-937` documenta que el proveedor devuelve el error **sin lanzar excepción**. Solo los correos de cobro lo revisan. Los demás lo ignoran (`:168-182, 294-308, 413-429, 520-534, 613-627, 703-717, 817-831`).
- Además, `A/services/expiration.ts:72-100` y `A/services/purge.ts:274-286` ponen la marca «alerta enviada» **aunque el resultado diga que falló**.
- Caso: el proveedor rechaza el aviso «tus datos se eliminarán en 14 días» → queda marcado como enviado → el laboratorio nunca se entera. El borrado exige además aprobación humana (`purge.ts:355-358`), que no se vio que compruebe si los avisos llegaron.
- Lo mismo con el aviso de paso a solo lectura: el estado cambia primero y el correo no se reintenta (`expiration.ts:133-151`).

**R3. Las personas dadas de baja siguen recibiendo avisos.**
- Dónde: la baja suspende y corta sesiones, pero no borra suscripciones push (`A/modules/users/deactivation.service.ts:87-89`; no se encontró ninguna mención a push en ese archivo).
- Tampoco miran el estado: los responsables de estación (`notifications.repository.ts:100-105`), el dentista de la orden (`notification-targets.ts:40-43`) ni el correo al dentista (`A/modules/orders/service.ts:1969-1970`).
- Caso: se da de baja a un técnico que era responsable de una estación → cada orden que entra le manda push a su teléfono con el folio y el nombre de la estación.
- Solo los avisos «a quienes gestionan órdenes» filtran usuarios activos (`notifications.repository.ts:60-65`).

**R4. La suscripción push sobrevive a casi todo lo que cierra una sesión.**
- Dónde: solo el cierre de sesión hecho con el botón desuscribe (`W/src/lib/api/client.ts:824-854`), y desde el navegador. El servidor no borra suscripciones al vencer la sesión, al cambiar o recuperar la contraseña ni al revocar sesiones (no se encontró ningún borrado fuera de `modules/push`).
- Caso: equipo compartido o teléfono perdido; la sesión vence → el aparato sigue mostrando en pantalla importes («registró un pago de …», `notifications.service.ts:192`) y el texto de respuestas de soporte.

### Gravedad media

**R5. Nombre del paciente en el correo al dentista.**
- Dónde: `A/lib/emailService.ts:138, 264`; lo llena `A/modules/orders/service.ts:1977`.
- Caso: el correo del dentista está mal capturado o es un buzón compartido del consultorio → un tercero ve qué paciente tiene un trabajo dental (dato de salud).

**R6. Enlace en un correo que descarga todo el laboratorio.**
- Dónde: `A/services/purge.ts:271-274`; `A/services/lab-export-token.ts:56-76`.
- Caso: el enlace no pide sesión, dura 15 días y no tiene estado en el servidor (no se ve cómo revocarlo ni marcarlo usado). Cada alerta (14, 7, 3 y 1 días) firma uno nuevo. Quien reenvíe el correo o entre al buzón se lleva órdenes, dentistas y pagos. Va a `laboratories.email`, que el laboratorio puede editar.
- La ruta de descarga no se leyó en este informe; sí en el de archivos de la misma fecha (`archivos-2026-12-13.md`, R5, gravedad alta), que describe qué controla y qué no. Es el mismo hueco: vale la gravedad de ese informe.

**R7. Texto libre de soporte que cruza de laboratorio y sale por push.**
- Dónde: `A/modules/support-bot/routes.ts:163-171`; `A/modules/support-bot/admin.routes.ts:62-69`.
- Caso: alguien escribe en la escalación el nombre de un paciente → los primeros 140 caracteres llegan como aviso y push a **todos** los superadministradores. La respuesta vuelve con pregunta y respuesta (hasta 4000 caracteres) dentro del push.

**R8. Escalaciones sin tope propio.**
- Dónde: `A/modules/support-bot/routes.ts:27, 135-171`.
- Caso: un usuario repite «escalar» → cada llamada crea un aviso y un push por cada superadministrador, con el único freno de 100 peticiones por minuto. No hay deduplicación.

**R9. Varias alertas contradictorias en la misma corrida.**
- Dónde: `A/services/expiration.ts:27-31, 70`; `A/services/purge.ts:233-236, 270`.
- Caso: la tarea diaria no corrió varios días y queda 1 día → el mismo destinatario recibe seguidos «faltan 3», «faltan 2» y «faltan 1» (en purga, hasta cuatro: 14, 7, 3 y 1). La condición es «quedan N o menos», sin piso.

**R10. Avisos y correos que se pierden sin rastro.**
- Dónde: `notifications.service.ts:15-24`; se llaman sin esperar (`A/modules/orders/service.ts:849, 1437, 1752, 1760`).
- Caso: el proceso se reinicia o falla la inserción justo después de guardar la orden → no hay aviso, ni reintento, ni registro salvo una línea de consola. No hay cola ni bandeja de salida. Solo los correos de cobro se reintentan.

**R11. Los correos de orden no tienen tope ni deduplicación.**
- Dónde: `A/modules/orders/service.ts:1747-1754, 1810-1813`.
- Caso: cada vez que una orden **cambia** a «pendiente» o a «entregada» sale un correo. Si las reglas de estado permiten ir y volver, el dentista recibe uno por vuelta. No se leyeron las reglas de transición (duda). Además, el de «pendiente» dice «Aprobada» aunque se trate de una vuelta atrás.

### Gravedad baja

**R12. Registros técnicos con objetos de error completos.**
- Dónde: `A/modules/push/push.sender.ts:82`; `notifications.service.ts:23`; `A/lib/emailService.ts:180, 306, 427, 533`.
- Caso: el error de push puede traer la dirección de la suscripción (que sirve como llave); el error de base puede traer título y texto del aviso. Depende de las bibliotecas; por confirmar.
- Las direcciones de correo sí se enmascaran (`A/services/pii.ts:4-16`), dejando el dominio.

**R13. Correo y token en la dirección web.**
- Dónde: `A/modules/auth/routes.ts:354, 501, 797-799`.
- Caso: el enlace de verificación o de recuperación queda en historiales y registros de terceros con el correo de la persona.

**R14. Deduplicación que no resiste dos peticiones a la vez.**
- Dónde: `notifications.service.ts:81-82`; sin índice único.
- Caso: dos mensajes simultáneos → dos avisos. La alerta de abuso del asistente se dispara al contar exactamente 3 (`support-bot/routes.ts:95`): con concurrencia puede saltarse. Además, el «bloqueado» que cuenta lo reporta el propio navegador (`:41-68`).

**R15. La base no separa los avisos por persona ni por laboratorio.**
- Dónde: `S/drizzle/0042_public_schema_rls_hardening.sql:47-59`.
- Caso: hay RLS, pero la política de la cuenta de la aplicación deja pasar todas las filas. Un `WHERE` olvidado en el código expone todo.

## 3. Lo que Web-LABDEN hace (requisitos minados, todos «por validar»)

`(!)` = quizá no debe heredarse. Hay archivos de prueba relacionados en `apps/api/tests/{notifications,push,lib,services}` y `apps/app/tests`; **no se leyeron ni se ejecutaron**, así que no se afirma qué cubren.

### 3.1 Avisos (pregunta 1)

Todo aviso **dentro del sistema** manda además **push** a los dispositivos suscritos de esa persona. Quien hace la acción se excluye donde se indica.

| Aviso (tipo) | Qué lo dispara | A quién | Dentro / push | Correo | Origen (`A/modules/…`) |
|---|---|---|---|---|---|
| Orden recibida (`order_created`) | El dentista crea una orden | Personal activo del laboratorio con `manage_orders` o `lab_admin`, sin el autor | Sí / sí | No | `orders/service.ts:849`; `notifications/notifications.service.ts:90-117` |
| Orden creada a tu nombre (`order_created`) | El laboratorio (o superadmin) crea la orden | El dentista de la orden | Sí / sí | No | ídem |
| Mensaje del dentista (`message_received`) | El dentista escribe en el chat | Igual que «orden recibida»; uno por orden mientras siga sin leer | Sí / sí | No | `orders/messages.service.ts:51`; `notifications.service.ts:56-88` |
| Mensaje del laboratorio (`message_received`) | El laboratorio escribe | El dentista; misma deduplicación | Sí / sí | No | ídem |
| Orden lista (`order_completed`) | El estado cambia a «terminada» | El dentista | Sí / sí | No | `orders/service.ts:1759-1766` |
| Prueba enviada (`order_updated`) | El laboratorio marca una prueba como enviada | El dentista | Sí / sí | No | `orders/order-tests.service.ts:94-102` |
| Importe recalculado (`order_updated`), con importes | El dentista cambia el trabajo y se recalcula | Quien tiene `orders.edit_pricing` o `finance.balances`, sin el autor | Sí / sí | No | `orders/service.ts:1436-1445`; `notification-targets.ts:31-36` |
| Urgencia definida, sin cambio de importe o retirada (`order_updated`), con importes | El laboratorio cambia la urgencia o fija precio final | El dentista | Sí / sí | No | `orders/service.ts:1298-1344, 1447-1455` |
| Orden entra o regresa a una estación (`station_entered`) | Completar, adelantar o devolver estación | Responsables de esa estación, sin el autor | Sí / sí | No | `orders/service.ts:1814-1822, 1862-1868, 1911-1917` |
| Pago registrado (`payment_received`), con importe | El laboratorio registra un pago (no se deduplica) | El dentista de la orden; nada si la orden está borrada | Sí / sí | No | `finance/routes.ts:383-388` |
| Escalación de soporte (`system`), con texto libre | Un usuario escala una pregunta | Todos los superadministradores | Sí / sí | No | `support-bot/routes.ts:162-172` |
| Posible abuso del asistente (`system`) | Tercera pregunta bloqueada en 24 h | Todos los superadministradores | Sí / sí | No | `support-bot/routes.ts:80-106` |
| Soporte respondió (`system`) | El superadministrador responde | Quien preguntó | Sí / sí | No | `support-bot/admin.routes.ts:55-73` |
| Orden aprobada | Estado cambia a «pendiente» | El dentista | No / no | **Sí** | `orders/service.ts:1747-1754, 1960-1989` |
| Orden entregada | Estado cambia a «entregada» o se completa la última estación | El dentista | No / no | **Sí** | `orders/service.ts:1810-1813` |

El tipo `payment_failed` existe en la base, pero no se encontró que se use como aviso.

### 3.2 Correos (pregunta 2)

Proveedor: Resend, desde una sola cuenta. Remitente: una dirección única `[omitido]`; en los correos de orden, el **nombre** visible es el del laboratorio. No se encontraron correos de invitación, de alta de colaborador o dentista, de cambio de contraseña, de exportación por sí sola ni de borrado ya hecho.

| Correo | Disparador | Destinatario | Datos que lleva | Responder a | Origen |
|---|---|---|---|---|---|
| Verificar correo | Alta de laboratorio y reenvío | El correo de la cuenta | Nombre; enlace con token y correo (24 h); días de prueba | Soporte `[omitido]` | `lib/emailService.ts:442-535`; `modules/auth/routes.ts:349-360, 481-525` |
| Recuperar contraseña | «Olvidé mi contraseña» | El correo de la cuenta | Nombre; enlace con token y correo (10 min) | Soporte | `emailService.ts:324-430`; `auth/routes.ts:767-813` |
| Orden aprobada | Cambio de estado | Dentista | Nombre del dentista, **nombre del paciente**, folio, nombre, correo y teléfono del laboratorio. Sin importes ni enlaces | El laboratorio | `emailService.ts:81-183` |
| Orden entregada | Entrega | Dentista | Igual, más fecha y hora de entrega | El laboratorio | `emailService.ts:206-309` |
| Fin de prueba (3, 2, 1 días) | Tarea diaria | Correo del laboratorio; si falta, su administrador o el usuario más antiguo | Nombre del laboratorio; enlace a la pantalla de cobro, sin token | Soporte | `emailService.ts:542-628`; `services/expiration.ts:37-113` |
| Pasó a solo lectura (fin de prueba) | Tarea diaria | Igual | Igual | Soporte | `emailService.ts:630-718`; `expiration.ts:115-164` |
| Aviso de borrado (14, 7, 3, 1 días) | Tarea diaria; solo si el borrado está encendido | Igual | Plazo; enlace de cobro; **enlace con token que descarga los datos (15 días)** | Soporte | `emailService.ts:727-832`; `services/purge.ts:203-299` |
| Cobro fallido | Aviso de la pasarela de pago, al empezar la gracia | Correo del laboratorio, con copia al administrador | Nombre del laboratorio, **importe adeudado**, fecha límite, enlace de cobro | Soporte | `emailService.ts:946-971`; `finance/webhookHandlers.ts:569-586` |
| Gracia vencida | Tarea diaria | Igual | Importe y fecha | Soporte | `emailService.ts:974-993`; `services/billing-dunning.ts:197-228` |

### 3.3 Requisitos e invariantes

**Destinatarios y creación**
- **MIN-NOT-001** — CUANDO ocurre un evento de la tabla 3.1 → ENTONCES se guarda un aviso por destinatario y, solo si se guardó, se intenta el push. `A/modules/notifications/notifications.service.ts:15-24`.
- **MIN-NOT-002** — Un fallo al crear el aviso o al enviar el push DEBE no tumbar la acción principal. `notifications.service.ts:16-23`; `A/modules/push/push.service.ts:37-45`. (!) sin reintento (R10).
- **MIN-NOT-003** — CUANDO el autor es parte de los destinatarios → ENTONCES se le excluye (órdenes, mensajes, pruebas, importes, estaciones y pagos). No aplica a soporte ni a correos. `notifications.logic.ts:11-14`.
- **MIN-NOT-004** — El superadministrador DEBE contar como «lado laboratorio». `notification-targets.ts:15-17`.
- **MIN-NOT-005** — Un aviso con importes dirigido al personal DEBE ir solo a quien fija precios o ve saldos. `notification-targets.ts:25-36`.
- **MIN-NOT-006** — CUANDO la orden no tiene dentista o está borrada (en el caso del pago) → ENTONCES no hay aviso al dentista. `notification-targets.ts:38-43`; `notifications.repository.ts:89-97`.
- **MIN-NOT-007** — CUANDO ya hay un aviso de mensaje sin leer de esa orden para esa persona → ENTONCES no se crea otro. Es la única deduplicación. `notifications.repository.ts:67-84`.
- **MIN-NOT-008** — Los responsables de una estación DEBEN ser colaboradores elegibles del mismo laboratorio **al asignarlos**. `A/modules/stations/routes.ts:160-195`. (!) no se revisa al enviar (R3).
- **MIN-NOT-009** — Un aviso por cambio de urgencia DEBE salir después de guardar el cambio. `orders/service.ts:1298-1300, 1447`.

**Leídos, contador, borrado y paginación (pregunta 5)**
- **MIN-NOT-010** — CUANDO la persona pide su lista → ENTONCES recibe solo las suyas, de la más nueva a la más vieja, 20 por página (máximo 50), con total y número de páginas; puede pedir solo no leídas. `notifications.routes.ts:25-39`; `notifications.logic.ts:3-9`.
- **MIN-NOT-011** — CUANDO marca una como leída y no es suya o no existe → ENTONCES «no encontrada» (404). `notifications.repository.ts:34-40`; `notifications.service.ts:38-42`.
- **MIN-NOT-012** — CUANDO marca todas → ENTONCES quedan leídas todas las suyas sin leer. `notifications.repository.ts:42-47`. (!) incluye las de otros laboratorios (R1). No se encontró ningún botón que lo use: el hook existe (`W/src/lib/hooks/useNotifications.ts:41`) sin uso.
- **MIN-NOT-013** — El contador de la campanita DEBE ser mensajes de chat sin leer más total de avisos sin leer (`W/src/components/orders/NotificationBell.tsx:18-25`). (!) posible doble conteo: un mensaje nuevo cuenta en los dos.
- **MIN-NOT-014** — La pantalla solo muestra la primera página de no leídos; no hay historial de leídos. `useNotifications.ts:16-23`; `NotificationBell.tsx:159-196`.
- **MIN-NOT-015** — CUANDO el aviso tiene orden y se toca → ENTONCES se marca leído y se abre la orden; sin orden, se despliega el texto y se marca a mano. `NotificationBell.tsx:83-99`.
- **MIN-NOT-016** — No existe borrado manual ni plazo de conservación (no encontrados). Los avisos se borran en cascada al borrar al usuario (`S/src/schema.ts:410`); la exportación del laboratorio no los incluye (`A/services/lab-export.ts:25`).

**Push (pregunta 3)**
- **MIN-NOT-017** — CUANDO la persona acepta el cintillo y el permiso del navegador → ENTONCES se registra el componente de fondo, se suscribe y se guarda en el servidor: dirección de entrega, dos llaves, agente del navegador y fechas. Se puede posponer. `W/src/components/pwa/NotificationOptIn.tsx:43-54, 97-137`; `W/src/lib/pwa/push-client.ts:44-59`; `A/modules/push/push.schemas.ts:10-18`.
- **MIN-NOT-018** — En iPhone o iPad el push solo se ofrece con la aplicación instalada en la pantalla de inicio. `push-client.ts:13-22`.
- **MIN-NOT-019** — CUANDO la persona entra y el permiso ya estaba concedido → ENTONCES la suscripción se reenvía y queda a su nombre. `NotificationOptIn.tsx:85-94`.
- **MIN-NOT-020** — La dirección de entrega DEBE ser de un servicio de push de navegador conocido, por HTTPS y puerto estándar; se revisa al guardar y otra vez al enviar (protege contra que el servidor llame a destinos arbitrarios). `push.endpoint.ts:9-33`; `push.sender.ts:50-56`.
- **MIN-NOT-021** — Cada dirección de entrega DEBE pertenecer a una sola persona. Se reasigna a otra solo si presenta las mismas llaves; si no, 409. `push.repository.ts:23-53`; `push.service.ts:15-24`.
- **MIN-NOT-022** — Cada persona DEBE tener como máximo 10 suscripciones; se conservan las más recientes. `push.repository.ts:5-7, 55-75`.
- **MIN-NOT-023** — CUANDO el envío responde 404 o 410 → ENTONCES se borra la suscripción; otros fallos solo se registran, sin reintento. `push.sender.ts:37-94`.
- **MIN-NOT-024** — CUANDO se cierra sesión con el botón → ENTONCES el navegador se desuscribe antes de revocar la sesión, con tiempo máximo de espera. `W/src/lib/api/client.ts:824-854`. (!) no cubre los otros casos (R4).
- **MIN-NOT-025** — El mensaje push lleva el mismo título, texto y datos internos (ids de orden, pago, estación, escalación o conversación) que el aviso. Incluye importes (R4) y texto libre de soporte (R7); los avisos de órdenes no llevan nombre de paciente. `notifications.service.ts:21`.
- **MIN-NOT-026** — En el dispositivo, los avisos de una misma orden se reemplazan entre sí; tocar uno abre la aplicación, no la orden. `W/public/sw.js:28-54`. (!) un mensaje puede tapar un aviso de pago.
- **MIN-NOT-027** — Sin llaves de push configuradas no se envía y se registra; el sistema sigue. `push.sender.ts:18-35, 58`.

**Preferencias (pregunta 4)**
- **MIN-NOT-028** — La persona **no** puede elegir tipos ni canales; solo activar o no el push en ese navegador (o quitarlo desde el navegador). Existe un campo de preferencias de avisos en el usuario, vacío de fábrica, que no se encontró usado (`S/src/schema.ts:224-232`).
- **MIN-NOT-029** — El laboratorio **no** puede configurar avisos ni correos (no encontrado). El dentista no puede dejar de recibir correos de orden (no encontrado). (!)

**Fallos y entrega (pregunta 6)**
- **MIN-NOT-030** — Avisos, push y correos de orden se envían **fuera** de la transacción, después de guardar, sin cola ni reintento. `orders/service.ts:849, 1437, 1752`. Los correos de cuenta se esperan dentro de la petición, pero su fallo no la tumba (`auth/routes.ts:356-372, 781-812`).
- **MIN-NOT-031** — CUANDO falla el correo de verificación → ENTONCES queda en la bitácora y, en el alta, se le dice a la persona. `auth/routes.ts:361-399, 508-519`. (!) un rechazo sin excepción no se detecta (R2).
- **MIN-NOT-032** — CUANDO se manda un aviso de cobro → ENTONCES cada intento queda en la bitácora (enviado o no, y motivo); no se repite uno ya enviado del mismo episodio; el de cobro fallido se reintenta a diario mientras dure la gracia; el de gracia vencida, máximo 3 intentos fallidos. `A/services/billing-dunning.ts:11-26, 53-85, 115-228`.
- **MIN-NOT-033** — Las alertas de prueba y de borrado DEBEN salir una sola vez por umbral (marca por laboratorio). `services/expiration.ts:37-112`; `services/purge.ts:239-293`. (!) R2 y R9.
- **MIN-NOT-034** — CUANDO el borrado de datos está apagado → ENTONCES no se mandan avisos de borrado y se anota cuántos se habrían mandado. `services/purge.ts:205-231`.
- **MIN-NOT-035** — La tarea diaria DEBE aislar el fallo de los correos de cobro, seguir con lo demás y reportar la corrida como degradada. `A/jobs/dailyCron.ts:39-48, 70, 83-89`.
- **MIN-NOT-036** — Un aviso de cobro o de ciclo de vida DEBE nunca ir a un dentista. `A/services/lab-contact.ts:17-22, 68-108`.
- **MIN-NOT-037** — En el ambiente de pruebas, solo se envía correo a direcciones de una lista permitida; sin lista no sale nada. `A/lib/emailService.ts:6-47`.
- **MIN-NOT-038** — Nunca se envía a la dirección de relleno de quien no tiene correo. `emailService.ts:65-69, 327, 445`. (!) las alertas de prueba, solo lectura, borrado y cobro no llaman a esa revisión.
- **MIN-NOT-039** — Los datos que escriben las personas DEBEN escaparse antes de entrar al HTML, y el nombre del remitente se limpia. `emailService.ts:50-63, 170`.

**Aislamiento (pregunta 7)**
- La tabla de avisos **no guarda laboratorio** (R1). Las rutas propias exigen sesión y filtran por la persona de la sesión: listar y marcar todo no reciben ids; marcar una toma el id de la URL y comprueba que sea de esa persona. No comprueban el laboratorio. `notifications.routes.ts:11-64`.
- La suscripción push toma la persona de la sesión, nunca del cuerpo; borrar exige que sea suya (`push.routes.ts:25-48`; `push.repository.ts:90-95`). La tabla tampoco guarda laboratorio.
- En las rutas de `notifications` y `push` no se encontró ninguna que tome un id sin comprobar dueño.
- Los ids de destinatario salen de la orden, la estación o el laboratorio de la orden, no del navegador.
- Dentista con varios laboratorios: la tabla no guarda laboratorio, así que vería todo mezclado. WL hoy impone un solo laboratorio por dentista; es un riesgo para LABDEN 2.0 (R1).

**Datos personales (pregunta 8)**
- **Avisos y push:** folio, nombre de estación, importes; texto libre de pregunta y respuesta de soporte; id de laboratorio en la alerta de abuso. No se vio nombre de paciente salvo el que alguien escriba en el texto libre.
- **Correos:** nombre del dentista, **nombre del paciente**, contacto del laboratorio, importes adeudados, enlaces con token.
- **Registros:** direcciones enmascaradas (deja el dominio); ids de usuario y laboratorio; folio; objetos de error completos (R12).

**Tiempo real, límites y modos (pregunta 9)**
- **MIN-NOT-040** — No hay SSE ni websockets para avisos: la pantalla pregunta cada 20 segundos (`useNotifications.ts:21`); push es el único empuje.
- **MIN-NOT-041** — Las rutas de avisos y de push permiten 100 peticiones por minuto por persona, con contadores separados (`A/lib/rateLimit.ts:269-314`). Sin Redis, el contador vive en memoria del proceso (`:118-128`).
- **MIN-NOT-042** — Recuperar contraseña: 2 por hora por origen y 3 por hora por correo. Reenviar verificación: 3 y 3. La respuesta es la misma exista o no la cuenta (`auth/routes.ts:112-146, 481-525, 776-812`).
- **MIN-NOT-043** — Un laboratorio en solo lectura PUEDE leer, marcar y suscribirse (decisión escrita en `notifications.routes.ts:11-12` y `push.routes.ts:12-13`). Suspendido o inactivo: 403 para laboratorio y dentista (`A/lib/middleware.ts:152-185`).
- **MIN-NOT-044** — En modo fantasma, la sesión es la **persona del superadministrador** con el laboratorio elegido (`A/modules/admin/routes.ts:105-115`): la campanita muestra los avisos del superadministrador, no los de la gente del laboratorio. Las rutas de avisos y push no aplican el candado de solo lectura del modo fantasma, así que puede marcar y suscribirse, pero sobre su propia cuenta. No se encontró aviso al laboratorio de que alguien entró.

**Anti-abuso (pregunta 10)**
- Topes a correos: solo los de recuperación y verificación (MIN-NOT-042), «una vez por umbral o episodio» en ciclo de vida y cobro, y 3 intentos en gracia vencida. Los correos de orden no tienen tope (R11).
- Deduplicación de avisos: solo mensajes (MIN-NOT-007, R14). Sin tope en escalaciones (R8).

## 4. Tablas y campos de WL (pregunta 11)

### `notifications`
| Columna | Tipo | Reglas |
|---|---|---|
| `id` | varchar | llave primaria, uuid generado por la base |
| `user_id` | varchar | obligatorio; llave foránea a `users.id`, borrado en cascada |
| `type` | enum `notification_type` | obligatorio |
| `title` | text | obligatorio |
| `message` | text | obligatorio |
| `data` | json (no jsonb) | por defecto objeto vacío; claves vistas: `orderId`, `paymentId`, `stationId`, `escalationId`, `conversationId` |
| `read` | boolean | obligatorio, falso |
| `read_at` | timestamp sin zona | opcional |
| `created_at` | timestamp sin zona | obligatorio, ahora |

- Índices: `notifications_user_idx` (`user_id`); `notifications_user_unread_idx` (`user_id`, `created_at` descendente) solo para no leídos.
- **Enum `notification_type`:** `order_created`, `order_updated`, `order_completed`, `message_received`, `payment_failed`, `system`, `station_entered`, `payment_received`.
- Sin columna de laboratorio. Origen: `S/src/schema.ts:56-65, 408-426`; `S/drizzle/0000` (líneas 127-137 y 316), `0021`, `0038`.

### `push_subscriptions`
| Columna | Tipo | Reglas |
|---|---|---|
| `id` | varchar | llave primaria, uuid |
| `user_id` | varchar | obligatorio; llave foránea a `users.id`, cascada |
| `endpoint` | text | obligatorio, **único** |
| `p256dh` | text | obligatorio |
| `auth` | text | obligatorio |
| `user_agent` | text | opcional |
| `created_at`, `updated_at` | timestamp sin zona | obligatorios, ahora |

- Índice `push_subscriptions_user_idx` (`user_id`). Origen: `S/src/schema.ts:428-451`; `S/drizzle/0039`.

### Campos relacionados en otras tablas
- `users.preferences` (json) → clave `notifications`, mapa texto → sí/no; sin uso encontrado.
- `laboratories`: `trialAlert3SentAt`, `trialAlert2SentAt`, `trialAlert1SentAt`, `expirationAlertSentAt`, `purgeAlert14SentAt`, `purgeAlert7SentAt`, `purgeAlert3SentAt`, `purgeAlert1SentAt` (nombres del código; no se leyó su definición SQL).
- `audit_logs`: los intentos de correo de cobro viven ahí (`entity` = `subscriptions`, acciones `billing.payment_failed_email` y `billing.grace_expired_email`, `metadata` con `graceEndsAt`, `sent`, `reason`, `cc`).
- `bot_escalations` y `bot_conversations` alimentan los avisos de soporte.

Para la migración: los avisos no traen laboratorio. Solo se podría deducir por `data.orderId` (y para estaciones, escalaciones y sistema, por otras vías o no se puede). Decidir si se migran es de David; aquí no se propone como hecho.

## 5. Buenas prácticas genéricas de LID (por validar)

- **MIN-NOT-L01** — Catálogo único de tipos de aviso en el código, cada uno con su forma de audiencia (por permiso, dirigido a una persona o emitido por la base). Un tipo fuera del catálogo es error, y el archivo dice que una prueba exige que las llamadas coincidan con él (prueba no leída). `apps/api/src/avisos-catalogo.js:1-19, 20-126`.
- **MIN-NOT-L02** — Reglas por laboratorio y por tipo (panel sí/no, correo sí/no, permiso de audiencia), con valores de fábrica; una actualización crea las que falten sin pisar las ajustadas. `avisos-catalogo.js:128-146`.
- **MIN-NOT-L03** — La configuración se edita con permiso propio, control de revisión (evita pisar cambios), lista de permisos que no pueden ser audiencia y registro en auditoría. `apps/api/src/modulos/configuracion.js:633-663`.
- **MIN-NOT-L04** — El aviso se crea **en la misma transacción** que el cambio que lo origina. `modulos/avisos.js:7-9`; `comun.js:224-236`.
- **MIN-NOT-L05** — Destinatarios por **permiso** (se evalúa al leer, así quien recibe o pierde el permiso ve lo que corresponde) o dirigidos a una persona, con posibilidad de excluir a quien originó el asunto. `comun.js:215-236`; `modulos/avisos.js:22-24`.
- **MIN-NOT-L06** — Un aviso dirigido a una persona no lleva importes. `comun.js:217-218`.
- **MIN-NOT-L07** — Un solo aviso y **marcas de lectura por persona**, en vez de una copia por destinatario; se puede volver a «no leído». `modulos/avisos.js:26-29, 66-89`.
- **MIN-NOT-L08** — Un aviso que ya no pide nada se marca como **resuelto** y se ve leído para todos, sin borrarlo. `comun.js:238-262`; `modulos/avisos.js:15-19`.
- **MIN-NOT-L09** — Toda tabla de avisos y marcas lleva el laboratorio y toda consulta lo filtra. `modulos/avisos.js:26-28, 48, 56, 70`.
- **MIN-NOT-L10** — Al marcar leídos, los ids que la persona no puede ver se ignoran sin revelar si existen; máximo 200 por petición, o «todos». `modulos/avisos.js:60-71`.
- **MIN-NOT-L11** — Paginación por cursor, filtros por módulo y «solo no leídos», y contadores de total, no leídos y críticos calculados por el servidor. `modulos/avisos.js:30-57`.
- **MIN-NOT-L12** — Cada aviso lleva gravedad, módulo y referencia a la entidad. `comun.js:224-235`.

Límites de LID, para no copiar de más: no se encontró envío de correo ni push (la preferencia de correo se guarda, pero nada la usa: `configuracion.js:633-634`); `modulos/avisos.js:8-9` lo dice igual.

## 6. Propuestas para LABDEN 2.0

**Todo lo de esta sección es propuesta del agente, no decisión.**

### Contraste con las SPEC

| Requisito | Resultado | Evidencia en WL |
|---|---|---|
| GEN-006 (una cuenta, relación por laboratorio; un laboratorio no se entera de otro) | **Difiere** | Los avisos no guardan laboratorio: con una cuenta en varios laboratorios (GEN-006) se verían mezclados. WL hoy impone un solo laboratorio por dentista, así que ahí no ocurre (R1). |
| GEN-101 (cada dato guarda su laboratorio) | **Difiere** | Ni `notifications` ni `push_subscriptions` lo guardan. |
| GEN-036 (recuperación vence en 15 min) | **Difiere** | 10 min (`auth/routes.ts:793`). Ya decidido. |
| GEN-130 (sin datos personales en registros, direcciones web…) | **Difiere** | Correo en la dirección de los enlaces (R13); objetos de error completos (R12). |
| ACC-041 (sobre la contraseña ajena, solo mandar enlace) | **Difiere** | WL tiene rutas para fijar la contraseña de otra persona (`modules/users/routes.ts:506-600, 873-945`; solo se vieron por búsqueda) y no se vio correo de aviso. Ya corregido por GEN-040. |
| GEN-031 (invitación de un solo uso, 72 h) | Solo en la SPEC | No se encontró correo de invitación. |
| GEN-051 (rescate con avisos 72 h) | Solo en la SPEC | No encontrado. |
| GEN-111 (el laboratorio siempre se entera del acompañamiento) | Solo en la SPEC | No se encontró aviso en el modo fantasma. |
| ACC-032, ACC-033, ACC-036 (correos del segundo factor, freno de 1 cada 5 min) | Solo en la SPEC | WL no tiene segundo factor en lo leído; sus frenos de correo son por hora. |
| ACC-044 (avisos a titulares por permisos nuevos) | Solo en la SPEC | No encontrado. |
| ACC-057 (aviso al cerrar sesiones de otro) | Solo en la SPEC | No encontrado. |
| LAB-016 y sección 8c punto 1 (aviso de cambio de contactos; envío fuera de la cuenta de la aplicación) | Solo en la SPEC | No encontrado; WL envía todo desde el proceso de la aplicación. |
| AUD-036 (el aviso de GEN-111 en la bitácora; el otro canal es NOT) | Solo en la SPEC | No se encontró el otro canal. |

### Tabla de discrepancias para David

| # | Qué choca | Prevalece SPEC | Prevalece código | Manda el cliente | Nota |
|---|---|---|---|---|---|
| 1 | Aviso sin laboratorio (GEN-006, GEN-101) | Avisos con laboratorio; el dentista ve solo los del laboratorio de su sesión | Lista única por persona | — | Se deduce de GEN-006 con GEN-100 y GEN-101 (estos dos, por validar): GEN-006 no habla de avisos. Lectura del agente, por confirmar. |
| 2 | Vigencia de recuperación (GEN-036) | 15 min | 10 min | — | Ya decidido (15 min); no requiere respuesta. |
| 3 | Fijar contraseña ajena (ACC-041, GEN-040) | Solo enlace | Fijarla | — | Ya decidido; no requiere respuesta. |
| 4 | Correo en enlaces y errores en registros (GEN-130) | Enlaces sin correo y errores depurados | Como WL | — | GEN-130 está «por validar». |

### Propuestas (cada una es para discutir en `SPEC-NOTIFICACIONES.md`)

1. Aviso y suscripción con `laboratorio_id`, RLS por laboratorio y prueba de «otro laboratorio recibe 404». Para push de un dentista con varios laboratorios, decidir si el aviso dice de qué laboratorio es.
2. Catálogo de tipos en código con audiencia por permiso y reglas por laboratorio (L01 a L03).
3. Bandeja de salida: escribir aviso y envío pendiente en la misma transacción; un proceso envía, reintenta con tope y deja el resultado. Tratar como fallo el error que el proveedor devuelve sin excepción. Marcar «enviado» solo si lo aceptó.
4. Revisar al **enviar** que la persona siga activa y con relación en ese laboratorio; borrar suscripciones al suspender, cambiar contraseña y revocar sesiones (ligarlas a la sesión).
5. Push sin importes, sin texto libre y sin datos de pacientes: un texto corto y el detalle dentro de la aplicación.
6. Correos sin nombre de paciente (folio e identificador de la orden bastan), salvo que el cliente diga lo contrario. Es pregunta para el cliente o David; las SPEC leídas no lo contestan.
7. Enlaces de descarga de datos con sesión y reconfirmación, o de un solo uso y revocables.
8. Tope y deduplicación por tipo, entidad y persona, garantizados en la base; tope diario de correos por laboratorio.
9. Decidir: preferencias por persona y por laboratorio, conservación y borrado, historial de leídos, «marcar todo».
10. Alertas por umbral: mandar solo la que corresponde al plazo real cuando la tarea se atrasó.

## 7. Dudas

1. ¿Las reglas de transición de estado permiten volver a «pendiente» o a «entregada» varias veces? (R11).
2. Resuelta en el informe de archivos de la misma fecha (R5): la ruta de descarga de datos ya está minada ahí.
3. ¿Qué incluyen realmente los objetos de error de push, correo y base? (R12).
4. ¿`PATCH` de escalaciones puede repetirse y volver a avisar? Por lo leído sí (no revisa el estado anterior, `admin.routes.ts:48-73`); falta confirmar la intención.
5. ¿Alguna vez se usó el tipo `payment_failed` (datos viejos)? Importa para migrar el enum.
6. ¿Qué pasa con los avisos al borrar en definitiva una orden? No tienen llave foránea a la orden; se abrirían a «no encontrado».
7. ¿Existe en producción la configuración de push, de la lista de pruebas y del borrado automático? El código no lo dice.
8. ¿El proveedor de correo guarda el contenido (con nombre de paciente) y por cuánto tiempo? No está en el código.
9. Al anular o corregir un pago no se encontró un aviso contrario; no se revisó todo el módulo de finanzas.

## Pendiente de minar

- WL: reglas de estados de la orden; resto de `modules/users/routes.ts` y de `modules/auth/routes.ts`; `lib/sentry.ts` y el depurador de datos personales; contador de mensajes de chat sin leer; `apps/Chat_context/chat-y-notificaciones.md`; `W/src/lib/pwa/{notification-permission,platform}.ts` e `InstallPrompt.tsx`; el aviso de operación por Sentry (`services/sentry-ops-relay.ts`), que podría ser otro canal de avisos internos; todas las pruebas.
- LID: la especificación de avisos y archivos (solo serviría de mapa), las migraciones de avisos, los disparadores en base y la prueba del catálogo; el alta por invitación (no se revisó si manda correo).
