# Minado: producción por estaciones (PRO) — Web-LABDEN

**Evidencia para que David decida. No es SPEC aprobada ni cambio de código. Todo lo minado queda «por validar».**
Lo que el código hace no es lo que debe hacer: aquí se retrata el sistema actual, con sus errores incluidos.
Toda interpretación mía va marcada como «lectura del minero».

## 1. Encabezado

| Dato | Valor |
|---|---|
| Repo leído | Web-LABDEN (WL) |
| Rama | `origin/main` |
| Commit | `4c0a32d72b3d014cb94e7417db817d6738c4ffa1` |
| Fecha del commit | 2026-12-03 (02:15, hora de México) |
| Fecha de lectura | 2026-12-15 |
| Destino del contraste | worktree `carril-b2`, rama `documenta/carril-b-minado-pro-cob`, commit `93a405d` |
| SPEC contrastadas | `SPEC-GENERAL`, `SPEC-ORDENES`, `SPEC-ACCESO`, `SPEC-CATALOGO`, `SPEC-NOTIFICACIONES`, `SPEC-AUDITORIA` (todas en `docs/specs/`). **`SPEC-PRODUCCION.md` no existe todavía** (`SPEC-GENERAL.md` §5 la marca «por escribir», ola 1b). |
| Decisiones leídas | `docs/DECISIONES-DISCREPANCIAS-SPEC.md`, `docs/PREGUNTAS-CLIENTE.md` y `docs/decisiones/`: **ninguna toca estaciones, retrabajo ni capacidad.** |

**Cómo se leyó:** todo por Git (`show`, `grep`, `ls-tree` sobre `origin/main`). No se tocó la carpeta de trabajo de WL, no se
ejecutó nada, no se abrió ningún archivo sensible (`.env`, respaldos, volcados, `ops/incidents`). **No se consultó ningún
dato real**, así que este informe no dice cuántos laboratorios usan hoy el modo en serie ni con qué estaciones.

**Alcance:** todo lo que mueve una orden entre estaciones del laboratorio (catálogo de estaciones, responsables, ruta de la
orden, tablero, métricas), la asignación de técnico en lo que se cruza con estaciones, y el calendario de capacidad
(minutos por día) con su aviso al elegir fecha. **Los informes previos ya minaron** el alta de la orden en serie
(`MIN-ORD-012`), el técnico elegible (`MIN-ORD-013`, `MIN-ORD-076`), el calendario visto desde ORD (`MIN-ORD-039`,
`MIN-ORD-040`), la visibilidad (`MIN-ORD-041`) y el riesgo `RIE-01` en `ordenes-web-labden-2026-12-13.md` y
`ordenes-complemento-web-labden-2026-12-14.md`; aquí se citan, no se repiten.

**Abreviaturas de rutas**
- `est/` = `apps/api/src/modules/stations/`
- `ord/` = `apps/api/src/modules/orders/`
- `svc/` = `apps/api/src/services/`
- `dom/` = `packages/shared/src/domain/orders/`
- `app/` = `apps/app/src/`
- `esq` = `packages/shared/src/schema.ts`

### Archivos leídos (completos o en parte)
- API: `est/routes.ts`, `est/stations.logic.ts`, `ord/stations-routing.logic.ts`, `ord/service.ts` (alta en serie, detalle,
  cambio de estado, completar, devolver y adelantar estación, sello de entrega), `ord/repository.ts` (movimientos, línea de
  tiempo, carga por técnico, alcance de lectura, cambio de estado), `ord/routes.ts` (rutas de estación y de capacidad),
  `ord/order-visibility.logic.ts`, `ord/write-verification.logic.ts` (parte), `svc/technician-eligibility.ts`,
  `svc/least-loaded.ts`, `svc/technician-assignment.ts`, `svc/escalation.ts`, `modules/labs/routes.ts` (modo y capacidad),
  `modules/labs/labs.logic.ts`, `modules/notifications/notifications.service.ts` y `.repository.ts` (partes de estación),
  `modules/users/deactivation.service.ts` y `modules/users/routes.ts` (partes de baja), `lib/middleware.ts` (partes),
  `jobs/dailyCron.ts` (solo búsqueda).
- Compartido: `dom/capacity-planning.ts`, `dom/order.rules.ts`, `dom/order.enums.ts`, `dom/order.progress.ts`,
  `packages/shared/src/domain/permissions/capabilities.ts`, `esq` (tablas de estaciones, ajustes del laboratorio, tipo de
  aviso), migraciones `0019`, `0020`, `0021`.
- App: `app/app/lab/produccion/page.tsx`, `components/production/ProductionBoard.tsx`, `StationMetricsPanel.tsx`,
  `components/settings/StationsManager.tsx`, `CapacitySettings.tsx` (inicio), `components/lab/OrderCapacityCalendar.tsx`
  (inicio), `components/orders/OrderStationsTimeline.tsx`, `CapacityDueDateHint.tsx`, `lib/api/stations.ts`,
  `lib/capacity/planning.ts`, `lib/hooks/useOrderStations.ts`, `lib/eligibleTechnicians.ts`, `app/app/lab/DashboardClient.tsx`
  (solo el botón del tablero).
- Documentos (**son documentos, no código; solo dicen la intención**): `apps/Chat_context/produccion-en-serie-estaciones.md`,
  `apps/Chat_context/vista-modo-produccion.md`, `ops/plans/ORDERS-CAPACITY-CALENDAR-20261014.md`.
- Pruebas: solo se listaron los nombres de los casos de `complete-station`, `return-station`, `advance-station`,
  `stations.logic`, `stations-metrics` y `tests-db/orders/capacity`; **no se leyó su cuerpo**, así que lo que dicen no está
  verificado.
- **Tope de archivos rebasado** (unos 50, no 15), como en los informes previos de órdenes; era un módulo que cruza órdenes,
  laboratorios, notificaciones y accesos.

### Pendiente de minar (no se alcanzó o no era de este módulo)
- Cuerpo de las pruebas (`stations-reorder-sql.spec`, `escalation*.spec`, `tests-db`, `QA-CAPACITY-DEMO-20261014.md`).
- `app/components/orders/TechnicianSelect.tsx`, `OrderDetailModal.tsx`, `components/doctor/DoctorAvailabilityCalendar.tsx`
  (solo se vio su llamada), la pantalla de alta de orden (solo la llamada al aviso de fecha) y `lib/api/orders.ts`.
- `ord/order-access.ts` (cómo se calcula quién tiene alcance limitado) y `modules/notifications/notification-targets.ts`.
- `svc/lab-export.ts`: se vio que **exporta las estaciones** (id, nombre, posición, activa, alta) pero no se leyó si exporta
  el historial ni los responsables.
- Listado de usuarios usado por la pantalla de responsables (`useUsers`).

---

## 2. Resumen de auditoría

| Resultado | Cantidad | Qué es |
|---|---|---|
| Reglas minadas | 60 (`MIN-PRO-WL-001` a `060`) | Requisitos e invariantes, todas «por validar» |
| Riesgos (hacia arriba, §3) | 14 | Lo peligroso que hace WL aunque la SPEC lo calle |
| Coincide | 7 | WL y SPEC dicen lo mismo |
| Difiere | 9 | Misma materia, regla distinta: van a David (§4.2) |
| Solo en el código | sin contar uno por uno | WL lo hace y la SPEC no lo menciona; casi todo es el módulo PRO que aún no se escribe (§4.3 lista los grupos) |
| Solo en la SPEC | 6 | La SPEC lo pide y WL no lo hace (§4.4) |

**Lo más importante (cinco puntos):**
1. **Mover una orden por estaciones cambia su estado por fuera de la tabla de estados** (`ORD-040`): salta la aprobación,
   salta «Terminada», y la última estación entrega la orden y sella el cobro. Devolver una estación reabre una «Terminada».
   Es el riesgo `RIE-01` que `SPEC-ORDENES` ya conoce.
2. **No existe «escalamiento por retraso» en WL.** El archivo que se llama «escalation» es otra cosa: una guarda contra
   subirse privilegios. No hay avisos ni tareas programadas por retraso de estación. Tampoco hay tiempo objetivo por estación.
3. **El calendario de carga no tiene nada que ver con las estaciones:** es una cuenta de minutos por día de todo el
   laboratorio. No hay capacidad por estación ni por persona. Tampoco **sugiere** una fecha de entrega: solo juzga la que
   uno elige.
4. **El cambio manual de estado y las estaciones no se hablan:** cancelar o terminar a mano deja la orden en su estación, con
   su evento abierto, y las métricas la siguen contando como «en cola».
5. **El historial de estaciones (`order_station_events`) es el único registro de cuánto tardó cada etapa, quién la cerró y
   cuántas veces hubo retrabajo.** Si no se migra, esa historia se pierde y las métricas empiezan de cero.

---

## 3. Riesgos y huecos de seguridad de WL (para no heredarlos)

Ordenados de más a menos grave. Cada uno con el caso concreto (entrada → daño).

| N.º | Riesgo | Dónde | Caso concreto (entrada → daño) |
|---|---|---|---|
| R-01 | **Las estaciones mueven el estado fuera de la máquina de estados** (alto; SPEC lo conoce como `RIE-01`) | `ord/service.ts:1794-1796, 1856, 1904`; `ord/repository.ts:886-896, 940-950`; la máquina oficial solo se consulta en `ord/service.ts:1693-1700` | Un laboratorio en serie recibe una orden: nace **En revisión** en la primera estación (`ord/service.ts:708, 723-726, 823-826`). Una persona de Producción pulsa «Completar estación»: la orden pasa a **En proceso** sin que nadie la apruebe. Si la estación era la última, pasa directo a **Entregada**, se sella la fecha de entrega y el vencimiento del pago, y sale correo al dentista (`ord/service.ts:1796, 1810-1812`; `1943-1958`), sin importe validado ni «Terminada». Variante: «Devolver a…» sobre una orden **Terminada** la regresa a **En proceso** (`ord/repository.ts:942`). Daño: se produce, entrega y cobra algo que el laboratorio no aprobó. |
| R-02 | **El cambio manual de estado deja a la orden en su estación** (medio) | `ord/service.ts:1648-1745` y `ord/repository.ts:1100-1120` no tocan la estación ni cierran su evento; las métricas cuentan eventos abiertos sin mirar la orden (`est/routes.ts:65-71`); el tablero solo filtra por «tiene estación» (`app/components/production/ProductionBoard.tsx:77, 122`) | El dentista cancela su orden En revisión (permitido) cuando ya está en «Yesos». La tarjeta sigue en el tablero y cuenta en «en cola». Pulsar «Completar» responde «ya finalizada» (`ord/service.ts:1787-1789`) y no hay forma de quitarla. Daño: tarjetas fantasma y un «cuello de botella» falso que lleva al laboratorio a reforzar la estación equivocada. Al revés: una orden puesta **Terminada** a mano y luego «completada» por estación vuelve a **En proceso**. |
| R-03 | **Responsables suspendidos o dados de baja siguen recibiendo avisos; la baja no los limpia** (medio; la SPEC ya lo corrige en `NOT-005`) | `modules/notifications/notifications.repository.ts:100-106` (no mira estado); `modules/users/deactivation.service.ts:64-70` (la baja solo cuenta órdenes asignadas, no responsabilidades de estación) | Se da de baja a un técnico que era responsable de «Fresado». Cada orden que entra a esa estación le genera un aviso interno (y push, según el informe de NOT) con folio y nombre de estación. Daño: avisos a quien ya no pertenece al laboratorio. |
| R-04 | **Las órdenes que entran en estación salen del alcance normal: «cualquiera jala»** (medio) | `ord/repository.ts:334, 428, 464, 535, 602, 1243`; `ord/service.ts:1777-1783` (comentario de la decisión «D5») | El personal sin «ver todas las órdenes» ve, además de las suyas, **todas** las que están en alguna estación, y las puede mover. Daño: más órdenes visibles de las que `ORD-103` quiere; si Producción necesita ver solo lo suyo, WL no lo permite en serie. Es una decisión escrita en el código, no un descuido; hay que validarla. |
| R-05 | **Nombre de paciente en la tarjeta del tablero** (medio, datos personales) | `app/components/production/ProductionBoard.tsx:218` | Cualquier colaborador con acceso al tablero ve el nombre del paciente de cada orden. La guía «Modo Producción» (documento) promete lo contrario para el técnico. Daño: dato de salud visible a quien solo necesita saber el folio (GEN-131). No se vio dato personal en bitácoras técnicas de este módulo. |
| R-06 | **Sin bitácora de la configuración de estaciones** (medio-bajo) | `est/routes.ts` no usa el servicio de auditoría en ninguna ruta (alta, edición, reorden, responsables, eliminación) | Alguien cambia el orden de las estaciones o los responsables y no queda quién ni cuándo. Los **movimientos de orden** sí quedan (`ord/routes.ts:444, 460, 475`). Daño: no se puede reconstruir por qué una orden cambió de ruta. |
| R-07 | **Las rutas de lectura de estaciones solo piden «ser del laboratorio», no un permiso** (bajo) | `est/routes.ts:28, 55`; `est/stations.logic.ts:6-8` | Una persona con solo «Ver finanzas» llama a la lista de estaciones y a las métricas y ve nombres de estaciones, nombres de responsables y cuellos de botella. Daño: organización interna visible a quien no la necesita. |
| R-08 | **El dentista recibe la estación actual de su orden** (bajo) | `ord/service.ts:626-633`; `ord/order-visibility.logic.ts:21` solo vacía la línea de tiempo | Un dentista pide el detalle de su orden en proceso → la respuesta trae el nombre de la estación actual y su identificador. La pantalla se lo oculta; la API no. Ya lo anotó el informe de órdenes (§7). Lectura del minero: no ejecuté la ruta. |
| R-09 | **Los eventos y los responsables no guardan su laboratorio** (medio, estructural; GEN-101) | `esq:281-289` (`station_responsibles`) y `esq:609-620` (`order_station_events`) | El aislamiento depende de cruzarse con la estación o la orden. Las métricas lo hacen bien (`est/routes.ts:69, 80, 92`); una consulta nueva que olvide el cruce mezclaría laboratorios. Hoy no se vio una fuga. |
| R-10 | **No hay prueba con base real de que otro laboratorio recibe «no encontrado» en las rutas de estaciones** (proceso; GEN-104) | `apps/api/tests/stations/*` usan lógica pura; `tests-db` solo tiene `orders/capacity` para este módulo (lectura por nombres, sin leer cuerpos) | El código sí responde «no encontrado» a una estación ajena (`est/routes.ts:153, 176, 270`) y a una orden ajena (`ord/service.ts:1785`); lo que falta es la prueba que lo demuestre. |
| R-11 | **Carrera al reordenar** (bajo; lectura del minero) | `est/routes.ts:223-246` | La lista de estaciones se lee **antes** de abrir la transacción, y el primer paso baja a negativo **todas** las del laboratorio, pero el segundo solo coloca las leídas. Si en otra pestaña se crea una estación entre las dos cosas, esa se queda con posición **negativa** y sin aviso: sale primera en el orden. Daño: ruta mal ordenada. No lo verifiqué con la base. |
| R-12 | **El servidor mueve órdenes aunque el laboratorio esté en modo «taller»** (bajo) | `ord/service.ts:1771-1920` no lee el modo; solo la pantalla lo hace (`ProductionBoard.tsx:174-180`) | Un laboratorio que volvió a «taller» conserva órdenes con estación; por API se pueden seguir moviendo. Lectura del minero: el código no limpia nada al cambiar de modo. |
| R-13 | **Tablero pesado y parcial** (bajo, funcional) | `ProductionBoard.tsx:16-18, 51-85` | El tablero baja hasta 20 páginas de 50 órdenes **de todo tipo** y filtra en el navegador las que tienen estación; si hay más de 1000 muestra un tablero «parcial». Se refresca solo cada 30 s. Daño: con muchas órdenes tarda y puede ocultar tarjetas. |
| R-14 | **Auto-reparto sin candado de carga y con empate fijo** (bajo) | `ord/service.ts:743-758`; `svc/least-loaded.ts:4-10` | Dos altas simultáneas leen la misma carga y eligen a la misma persona; en empate gana siempre la de menor identificador, no se rota. Daño: reparto desigual. Solo aplica fuera de serie. |

**Lo que WL hace bien y conviene conservar** (evidencia de coincidencia, no de mérito):
- El laboratorio sale **siempre del token**, nunca del cuerpo ni de la URL: `est/routes.ts:27, 109, 140, 164, 216, 260`.
- `UPDATE` y `DELETE` de estaciones llevan el laboratorio en el `WHERE`: `est/routes.ts:150, 245, 290`; los movimientos de orden
  también (`ord/repository.ts:882, 891, 936, 945`).
- Estación u orden ajena responde «no encontrada» (404), no «prohibido».
- El permiso se lee **fresco de la base** en cada llamada (`lib/middleware.ts:260-289`), no del token.
- Responsables de otro laboratorio o suspendidos se rechazan al guardar, con respuesta idéntica para «no existe» y «es de
  otro laboratorio» (`est/routes.ts:182-195`).
- El movimiento de estación es atómico y con candado de la fila de la orden (`ord/repository.ts:876-911`).
- El calendario del dentista exige relación vigente con el laboratorio y devuelve solo porcentajes (`ord/routes.ts:228-254`).

---

## 4. Contraste contra las SPEC aprobadas de LABDEN 2.0

### 4.1 Coincide

| N.º | Tema | SPEC | Evidencia en WL |
|---|---|---|---|
| C-1 | Una estación o una orden de otro laboratorio responde «no encontrada» | `GEN-004`, `ORD-102` | `est/routes.ts:153, 176, 270`; `ord/service.ts:1785`. (La prueba con base real que pide `GEN-104` no se encontró: ver R-10.) |
| C-2 | La fecha de entrega se sella una sola vez | `ORD-046` | `ord/service.ts:1947` (si ya tiene fecha de entrega, no sella otra). |
| C-3 | El permiso se comprueba antes de buscar el recurso | `GEN-016` | Las rutas llevan el permiso antes del manejador (`ord/routes.ts:437, 453, 469`; `est/routes.ts:107, 138, 162, 214, 258`). |
| C-4 | El catálogo no define estaciones ni tiempos; los minutos por concepto son de ORD o PRO | `CAT-065` | `modules/labs/routes.ts:281-288`: los minutos viven en los ajustes del laboratorio y solo se **validan** contra los códigos del catálogo. |
| C-5 | El operador de la plataforma (superadmin) no mueve estaciones | `ORD-R10` | `ord/service.ts:1773-1775` (403) y `est/stations.logic.ts:6-8`; cada ruta lo rechaza. En WL el superadmin sí cambia estados fuera de estaciones (`RIE-08`, ya conocido). |
| C-6 | La baja de quien ya no pertenece quita lo que tenía asignado como técnico | `ORD-067` (parcial) | `modules/users/deactivation.service.ts:56-85`: WL reasigna las órdenes activas. **Difiere** en que WL rechaza si no se elige a quién (D-7). |
| C-7 | Cada movimiento de orden queda en la bitácora | `AUD-010` / `AUD-011` (parcial) | `ord/routes.ts:444, 460, 475` y `ord/service.ts:1929-1940`. La configuración de estaciones **no** (R-06). |

### 4.2 Difiere (tabla de discrepancias para David)

Las tres salidas de `REVIEW.md`: **(A) prevalece la SPEC**, **(B) prevalece el código** y se actualiza la SPEC, **(C) manda el
cliente** (fila en `docs/PREGUNTAS-CLIENTE.md`). No decido cuál tiene razón.

| N.º | Tema | WL hace | SPEC dice | A: SPEC | B: código | C: cliente |
|---|---|---|---|---|---|---|
| D-1 | **Estaciones y estado** | Completar, adelantar y devolver escriben el estado directo: En revisión o Aprobada pasan a En proceso, la última estación entrega, devolver reabre una Terminada (R-01) | `ORD-040`: ninguna otra operación, tampoco las estaciones, cambia el estado por fuera de la tabla; `ORD-120`: PRO mueve el estado solo por `ORD-040` | Una orden no entra en estación hasta estar Aprobada; completar la última estación la deja **Terminada**, no Entregada; entregar sigue siendo un paso aparte | Las estaciones mandan: la última estación entrega. Se escribe como excepción en `ORD-040` | Preguntar al laboratorio si «terminar la última estación» equivale a «Terminada» o a «Entregada» |
| D-2 | **Retroceder por retrabajo** | «Devolver a…» regresa la orden a una estación previa y fuerza En proceso | `ORD-044`: retroceder no existe en la ola 1a; `D-ORD-04`: el retrabajo se decide con PRO | El retrabajo mueve la orden de estación **sin** tocar el estado (una orden En proceso se queda En proceso) y no se permite desde Terminada | Se permite regresar de Terminada a En proceso con la regla actual | Preguntar cómo quiere el laboratorio tratar una pieza que vuelve a producción después de «Terminada» |
| D-3 | **Importe y versión al mover** | Mover estación no revisa importe ni pide la versión de la orden; la protección es «sigue en la estación esperada» | `ORD-043`: ninguna orden sin importe avanza; `ORD-045`: todo cambio de estado manda la versión leída | Mover estación exige lo mismo (importe completo y versión) | Se acepta la protección «misma estación» como equivalente para PRO | — |
| D-4 | **Avisos a responsables** | No revisa si siguen activos al enviar (R-03) | `NOT-005`: el destinatario se comprueba al enviar | Prevalece NOT-005 (ya decidido por David, 2026-12-14) | — | — |
| D-5 | **Quién ve las órdenes en estación** | Quien no ve todo ve **todas** las que están en alguna estación | `ORD-103`: solo asignadas o capturadas por él, y la nota dice «lo de las estaciones llega con PRO» | Producción solo ve lo suyo, incluso en serie | En serie, ver todo lo que está en estación (como WL) | Preguntar al laboratorio cómo trabaja su personal de producción |
| D-6 | **Asignación automática de técnico** | En taller (o serie sin estaciones activas) reparte al técnico con menos órdenes; en serie no asigna a nadie | `ORD-124`: asignación automática, con PRO; `D-ORD-18`: propuesta (a) a mano | PRO decide si la asignación automática existe; en ola 1a es a mano | Se hereda tal cual en PRO | Preguntar si el laboratorio quiere reparto automático |
| D-7 | **Baja de quien tiene asignaciones** | Rechaza la baja si hay órdenes activas y no se elige a quién pasan; **no mira** las responsabilidades de estación | `ORD-067` / `D-ORD-19`: el corte de acceso nunca se rechaza; ACC-056 delega la regla a ORD o PRO | Corte inmediato, y sus estaciones quedan sin responsable hasta reasignar | Se conserva el rechazo | — |
| D-8 | **Dentista y estación** | La API le entrega la estación actual (R-08) | `ORD-104`: el dentista no ve lo interno del laboratorio; «ocultarle el técnico: lectura por confirmar» | Oculta; si el dentista debe ver «en producción», es un estado de la tabla, no una estación | El dentista ve el nombre de la estación | Preguntar si el dentista debe ver en qué etapa va su trabajo |
| D-9 | **Laboratorio en cada dato** | Eventos de estación y responsables sin `laboratorio_id` | `GEN-101`: cada dato guarda su laboratorio | Las tablas nuevas de PRO llevan `laboratorio_id` desde el inicio | — | — |

### 4.3 Solo en el código (candidatos a requisito de PRO, por validar)

Son las reglas de la sección 5. Candidatos claros: catálogo de estaciones con orden y activa/inactiva (`004` a `011`),
responsables por estación (`014` a `016`), tablero (`043`, `044`), línea de tiempo en la orden (`045`), métricas de cuello de
botella y retrabajo (`046` a `048`), adelantar saltando estaciones (`024`), retrabajo marcado (`025`), calendario de carga
(`049` a `055`) y aviso al elegir fecha (`057`). **Posible comportamiento que no debe pasar:** `031`, `033`, `035` y `036`.

### 4.4 Solo en la SPEC (WL no lo hace)

| N.º | SPEC | Qué falta en WL |
|---|---|---|
| S-1 | `GEN-104` | Prueba con base real de que otro laboratorio recibe «no encontrado» en las rutas de estaciones (R-10). |
| S-2 | `GEN-100`, `GEN-101` | La base impone el aislamiento; los eventos y responsables guardan su laboratorio (D-9). |
| S-3 | `NOT-005` | Revisar al enviar que el responsable sigue activo (D-4). |
| S-4 | `ORD-040`, `ORD-120` | Mover estación sin salirse de la tabla de estados (D-1). |
| S-5 | `ORD-045` | Versión de la orden al moverla (D-3). |
| S-6 | `SPEC-GENERAL` §5 | **No existe `SPEC-PRODUCCION.md`:** todo lo de §5 de este informe es material para escribirla. |

---

## 5. Reglas minadas (todas «por validar»)

Formato: **requisito** («CUANDO … ENTONCES …», con un escenario) o **invariante** («DEBE cumplirse siempre», sin escenario).
Entidades entre paréntesis. «Prueba» solo cita el nombre del caso; **no se leyó su cuerpo**.

### 5.1 Qué es una estación y el modo de trabajo

**MIN-PRO-WL-001 (invariante)** Una estación es una etapa del proceso **de un solo laboratorio**: tiene nombre (1 a 40
caracteres, sin saltos de línea), una **posición** y un interruptor activa/inactiva. La posición es única dentro del
laboratorio. (lab_stations)
- `est/routes.ts:18-22`; `esq:268-279`; migración `0019`, líneas 1-9 y 26 · por validar.

**MIN-PRO-WL-002 (requisito)** CUANDO quien tiene «configurar el laboratorio» guarda los ajustes ENTONCES elige el **modo de
trabajo**: «taller» (un responsable por orden) o «serie» (la orden recorre estaciones). Sin elegir, se trata como taller.
- Escenario: laboratorio en taller, cambia a serie y guarda → aparece la configuración de estaciones y el botón del tablero.
- `modules/labs/routes.ts:221, 232, 247-261`; `esq:134`; `app/components/production/ProductionBoard.tsx:60`;
  `app/app/lab/DashboardClient.tsx:751` · por validar.

**MIN-PRO-WL-003 (invariante)** La pantalla del tablero y su botón solo existen en modo serie y solo para el personal del
laboratorio; **el servidor no comprueba el modo** al mover órdenes (R-12). (lab, orden)
- `app/app/lab/produccion/page.tsx:11-27`; `ProductionBoard.tsx:174-180`; `ord/service.ts:1771-1920` · por validar.

### 5.2 Alta, edición, orden y baja de estaciones

**MIN-PRO-WL-004 (requisito)** CUANDO quien tiene «configurar el laboratorio» crea una estación con un nombre válido ENTONCES
queda **activa y al final** (posición = la mayor del laboratorio + 1, calculada en el servidor).
- Escenario: laboratorio con 3 estaciones, crea «Pulido» → queda en posición 4.
- `est/routes.ts:107-135` · por validar.

**MIN-PRO-WL-005 (requisito)** CUANDO dos altas chocan en la misma posición ENTONCES la segunda responde 409 «Conflicto de
secuencia, reintenta». Nombre vacío, de más de 40 caracteres o con salto de línea: 400. Sin el permiso: 403.
- `est/routes.ts:18, 107-108, 129-134` · por validar.

**MIN-PRO-WL-006 (requisito)** CUANDO se edita una estación ENTONCES se puede cambiar **solo el nombre y/o activa/inactiva**,
nunca la posición. Una estación de otro laboratorio responde 404.
- `est/routes.ts:21, 138-158` · por validar.

**MIN-PRO-WL-007 (requisito)** CUANDO se desactiva una estación ENTONCES **no se revisa si hay órdenes dentro**: las órdenes
que ya están ahí siguen ahí, la estación se ve atenuada en el tablero mientras tenga órdenes, y a partir de ese momento
las órdenes **se la saltan** al avanzar.
- Escenario: 2 órdenes en «Fresado», se desactiva «Fresado» → el tablero la muestra «(inactiva)» con sus 2 tarjetas; la
  tercera orden que pasa por «Yesos» ya no entra a «Fresado».
- `est/routes.ts:138-158`; `ord/stations-routing.logic.ts:24-34`; `ProductionBoard.tsx:182-186, 314` · por validar.

**MIN-PRO-WL-008 (requisito)** CUANDO se reordenan las estaciones ENTONCES la petición debe traer **todas** las estaciones del
laboratorio, sin repetir ni incluir ajenas (si no, 400 con un código: duplicada, cantidad distinta, desconocida); las
posiciones quedan 1 a N en el orden pedido, en una sola transacción.
- Escenario: 4 estaciones, se manda una lista de 3 → 400 y no cambia nada.
- `est/routes.ts:214-255`; `est/stations.logic.ts:14-32, 155-164` · prueba: `stations.logic.spec` (validaciones) · por validar.

**MIN-PRO-WL-009 (invariante)** La posición es única por laboratorio y la base **no** la deja repetirse ni un instante, por
eso el reorden pasa primero todas a negativo y luego a su valor final. (lab_stations)
- `esq:277`; `est/routes.ts:237-246`; `est/stations.logic.ts:140-154` · por validar.

**MIN-PRO-WL-010 (requisito)** CUANDO se pide **eliminar definitivamente** una estación ENTONCES solo se borra si **nunca tuvo
historial** y **no tiene órdenes vivas** (las eliminadas no cuentan). Si no, 409 con el conteo de órdenes en curso y eventos de
historial y la sugerencia «Desactívala en su lugar». Una estación con historial **nunca se puede borrar**.
- Escenario: estación con 1 orden en curso y 5 eventos → 409 «1 orden(es) en curso y 5 evento(s) de historial».
- `est/routes.ts:258-304`; `est/stations.logic.ts:132-138`; `esq:612` (la llave impide borrar si hay eventos) · prueba:
  `stations.logic.spec` (`stationDeleteBlockReason`) · por validar.

**MIN-PRO-WL-011 (requisito)** CUANDO el personal del laboratorio pide la lista de estaciones ENTONCES recibe **todas**
(activas e inactivas), ordenadas por posición y con sus responsables, **sin comprobar un permiso concreto** (R-07).
- `est/routes.ts:25-48`; `est/stations.logic.ts:6-8, 116-127` · por validar.

**MIN-PRO-WL-012 (requisito)** CUANDO el laboratorio no tiene estaciones ENTONCES la pantalla de configuración ofrece una
**plantilla sugerida de 8 estaciones** (Recepción, Yesos, Fresado, Articulador, Ajuste, Encerillaje, Hornos, Entrega). La
plantilla vive **solo en la pantalla**: crea las 8 una por una; si falla a medias, quedan las que alcanzaron a crearse.
- `app/components/settings/StationsManager.tsx:7, 98-112, 216-226` · por validar.

### 5.3 Responsables por estación

**MIN-PRO-WL-013 (requisito)** CUANDO quien tiene «configurar el laboratorio» fija los responsables de una estación ENTONCES
la lista **reemplaza** a la anterior (la lista vacía los limpia), sin repetidos, en una transacción.
- Escenario: «Fresado» con A y B; se manda solo B → queda solo B.
- `est/routes.ts:162-211`; `esq:281-289` · por validar.

**MIN-PRO-WL-014 (invariante)** Un responsable DEBE ser una persona **del mismo laboratorio, activa, con el permiso de ser
asignable** (gestionar órdenes o administrador). Si alguna no cumple, 400 con la lista de las no elegibles y **no se guarda
nada**. Un Gerente sin ese permiso no puede ser responsable. (station_responsibles)
- `est/routes.ts:182-195`; `est/stations.logic.ts:104-113`; `svc/technician-eligibility.ts:6-15`;
  `domain/permissions/capabilities.ts:44, 48-51` · prueba: `stations.logic.spec` («gerente … inelegible [V9 confirmada por
  David]», nombre del caso) · por validar.

**MIN-PRO-WL-015 (invariante)** Los responsables **no limitan quién puede mover** la orden: sirven para avisar y para el
filtro «mi cola». Cualquier persona con «cambiar estado de órdenes» mueve cualquier orden de cualquier estación.
- `ord/routes.ts:437, 453, 469`; `ord/service.ts:1777`; `ProductionBoard.tsx:191-200` · por validar.

**MIN-PRO-WL-016 (requisito)** CUANDO una persona es responsable de alguna estación ENTONCES el tablero le muestra «Mi cola: N»,
marca «Tu estación» en esas columnas y ofrece la casilla «Solo mi cola». Es **solo presentación**: lo que baja del servidor
no cambia.
- `ProductionBoard.tsx:191-200, 297-305, 315` · por validar.

### 5.4 Ruta de la orden: entrada, avance, adelanto, retrabajo

**MIN-PRO-WL-017 (requisito)** CUANDO se crea una orden en un laboratorio en serie con **al menos una estación activa**
ENTONCES la orden **nace en la primera estación activa** (la de menor posición), con su evento de entrada abierto en la misma
transacción, **sin técnico asignado** y en estado **En revisión**. Vale para quien la cree (lectura del minero: el código
no distingue creador antes de este punto). Ya minado como `MIN-ORD-012`.
- Escenario: laboratorio en serie con «Recepción» activa → la orden nueva tiene estación «Recepción», evento abierto, sin
  técnico.
- `ord/service.ts:718-726, 740, 823-826`; `ord/repository.ts:1027-1033` · por validar.

**MIN-PRO-WL-018 (requisito)** CUANDO el laboratorio está en serie pero **ninguna estación está activa** ENTONCES la orden
nace sin estación y sigue el flujo de taller (técnico elegido o repartido).
- `ord/service.ts:719-720, 728-760` · por validar.

**MIN-PRO-WL-019 (invariante)** Una orden **creada antes** de que el laboratorio pasara a serie no tiene estación, y el
código no la mete en ninguna (lectura del minero: no encontré un proceso que lo haga). Su estación solo cambia con las tres
operaciones de movimiento. (orders.current_station_id)
- `ord/service.ts:722-726`; búsqueda de `current_station_id` en `apps/api/src` · por validar.

**MIN-PRO-WL-020 (requisito)** CUANDO una persona con «cambiar estado de órdenes» **completa la estación** de una orden ENTONCES
se cierra el evento abierto (hora y quién), la orden pasa a la **siguiente estación activa** (la de mayor posición después de
la actual), queda **En proceso** con 60 % de avance, y se abre el evento de la siguiente.
- Escenario: orden en «Yesos» (posición 2), «Fresado» (3) inactiva, «Articulador» (4) activa → pasa a «Articulador».
- `ord/service.ts:1771-1808`; `ord/stations-routing.logic.ts:29-34`; `ord/repository.ts:862-913`;
  `ord/routes.ts:469-482`; `dom/order.progress.ts:3-10` · prueba: `complete-station.spec` (a) (nombre del caso) · por validar.

**MIN-PRO-WL-021 (requisito)** CUANDO se completa la **última** estación activa ENTONCES la orden queda **Entregada** con 100 %
de avance, se sella la fecha de entrega y el vencimiento del pago (con los días de crédito de la orden, del dentista o del
laboratorio), se avisa por correo al dentista, y la orden **sale del tablero** (su estación queda vacía). La pantalla
pide confirmación antes.
- Escenario: orden en «Entrega» (la última) → Entregada, con fecha de entrega.
- `ord/service.ts:1792-1796, 1810-1812, 1943-1958`; `ord/repository.ts:888-907`; `ProductionBoard.tsx:212-214, 222, 261-285` ·
  prueba: `complete-station.spec` (b) · por validar.

**MIN-PRO-WL-022 (requisito)** CUANDO se **adelanta** una orden a una estación **posterior activa** (no necesariamente la
siguiente) ENTONCES se cierra la actual y se abre la destino, **sin pasar por las intermedias**; queda En proceso. Un destino
atrás, igual a la actual, inactivo o desconocido: 400.
- Escenario: orden en posición 1, destino posición 3 → entra a la 3; la 2 no queda registrada.
- `ord/service.ts:1873-1920`; `ord/stations-routing.logic.ts:47-56` · prueba: `advance-station.spec` (a) a (d) · por validar.

**MIN-PRO-WL-023 (requisito)** CUANDO se **devuelve** una orden a una estación **previa activa** (retrabajo) ENTONCES se cierra
la actual, se abre la destino **marcada como retrabajo**, queda En proceso con 60 % y **no** se sella entrega ni se avisa al
dentista. Destino adelante, inactivo o desconocido: 400 «Destino de retrabajo inválido».
- Escenario: orden en «Hornos» devuelta a «Ajuste» → evento de «Ajuste» con marca de retrabajo.
- `ord/service.ts:1827-1871`; `ord/stations-routing.logic.ts:36-45`; `ord/repository.ts:918-965` · prueba:
  `return-station.spec` (a) a (c) · por validar.

**MIN-PRO-WL-024 (invariante)** No se mueve una orden **sin estación** (400 «no está en una estación») ni una **Entregada o
Cancelada** (400 «ya finalizada»); los tres movimientos lo exigen en el servicio **y** en la sentencia de la base.
- `ord/service.ts:1786-1789, 1841-1844, 1887-1890`; `ord/repository.ts:893, 947` · prueba: `complete-station.spec` (c), (d) ·
  por validar.

**MIN-PRO-WL-025 (invariante)** El movimiento solo ocurre **si la orden sigue en la estación que se leyó**; si otra persona la
movió antes, 409. La fila de la orden se bloquea durante el movimiento y el evento se cierra después de actualizar la orden.
- `ord/repository.ts:876-911, 940-959`; `ord/service.ts:1808, 1860, 1909` · prueba: `complete-station.spec` (g) · por
  validar.

**MIN-PRO-WL-026 (requisito)** CUANDO quien mueve no es personal de laboratorio (dentista o superadmin) ENTONCES 403; una orden
de otro laboratorio o inexistente responde 404; el destino se valida **contra las estaciones del laboratorio de quien
mueve**, así que una estación de otro laboratorio da 400, no 404.
- `ord/service.ts:1773-1785, 1891-1895`; `ord/repository.ts:830-835` · prueba: `complete-station.spec` (e), (f) · por validar.

**MIN-PRO-WL-027 (invariante)** El permiso para mover es «cambiar estado de órdenes» (Administrador, Gerente, Producción) y se
lee fresco de la base en cada llamada. Recepción, Contabilidad y Ver finanzas no mueven; la pantalla les oculta los botones.
- `ord/routes.ts:437, 453, 469`; `lib/middleware.ts:260-289`; `domain/permissions/capabilities.ts:21, 44, 48-51`;
  `ProductionBoard.tsx:21-23, 219` · por validar.

**MIN-PRO-WL-028 (invariante)** La estación de una orden **solo cambia por esas tres operaciones** (completar, adelantar,
devolver) o al crearla; el editar-orden no acepta estación.
- Lectura del minero: búsqueda de `currentStationId` en `ord/validators.ts` sin resultados · por validar.

### 5.5 Relación con el estado de la orden

**MIN-PRO-WL-029 (invariante)** Los tres movimientos **escriben el estado y el avance directamente**; la tabla de transiciones
(`canTransitionStatus`) solo la usa el cambio de estado manual. Efectos: En revisión o Aprobada pasan a En proceso sin
aprobación; la última estación pasa a Entregada sin Terminada; devolver reabre una Terminada. Es `RIE-01` y `MIN-ORD-016`.
**Posible comportamiento que no debe pasar (R-01).**
- `ord/service.ts:1793-1794, 1856, 1904`; `ord/repository.ts:888, 942`; `dom/order.rules.ts:3-44` · por validar.

**MIN-PRO-WL-030 (requisito)** CUANDO un movimiento **cambia** el estado ENTONCES se guarda, dentro de la misma transacción,
el evento de cambio de estado en la bitácora (con el estado anterior leído con candado); si el estado no cambia (En proceso a
En proceso) no se guarda. Aparte, cada movimiento deja su propia entrada («estación completada», «adelantada», «devuelta») y,
si falla, una entrada de fallo con el motivo.
- `ord/service.ts:1929-1940`; `ord/repository.ts:909`; `ord/routes.ts:95-123, 444-449, 460-465, 475-480` · prueba:
  `complete-station.spec` («bitácora del cambio de estado», nombre) · por validar.

**MIN-PRO-WL-031 (invariante)** El **cambio manual de estado no toca la estación ni cierra su evento**. Cancelar, terminar o
entregar a mano una orden que está en estación la deja con estación y evento abiertos (R-02).
- `ord/service.ts:1706-1734`; `ord/repository.ts:1100-1120` · por validar.

**MIN-PRO-WL-032 (invariante)** El avance se escribe como 60 % en cualquier movimiento no final y 100 % al entregar; sale de la
tabla de avance por estado, no de las estaciones.
- `ord/service.ts:1803, 1856, 1904`; `dom/order.progress.ts:3-10` · por validar.

### 5.6 Avisos

**MIN-PRO-WL-033 (requisito)** CUANDO una orden entra a una estación (por completar la anterior, adelantar o devolver)
ENTONCES se avisa a los **responsables de esa estación**, **menos a quien hizo el movimiento**: aviso interno de tipo «entrada
a estación» con título «Nueva orden en X» (o «Orden devuelta a X») y texto con el número de orden y el nombre de la estación.
El envío no puede romper el movimiento (si falla, solo se registra). Cuando se completa la última estación **no** hay aviso
de estación; sale el correo de entrega.
- Escenario: orden pasa a «Fresado» con responsables A y B; A hizo el movimiento → solo B recibe el aviso.
- `modules/notifications/notifications.service.ts:228-254`; `ord/service.ts:1814-1821, 1862-1868, 1911-1917`;
  `esq:63`; migración `0021` · por validar. Ver informe de NOT (`MIN-NOT-008`, fila de «entrada a estación»).

**MIN-PRO-WL-034 (invariante)** El aviso de estación lleva solo número de orden, nombre de estación y los identificadores de la
orden y la estación; **no** lleva nombre de paciente.
- `modules/notifications/notifications.service.ts:241-248` · por validar.

**MIN-PRO-WL-035 (invariante)** **No hay aviso al crear la orden** en la primera estación: las únicas tres llamadas al aviso
de estación son completar, devolver y adelantar. Los responsables de la primera estación no se enteran de las órdenes que
nacen ahí (lectura del minero).
- Búsqueda de las llamadas a ese aviso en `ord/service.ts` · por validar.

**MIN-PRO-WL-036 (invariante)** El aviso **no revisa si el responsable sigue activo** al enviarse (R-03).
- `modules/notifications/notifications.repository.ts:100-106` · por validar.

### 5.7 Técnico asignado y su relación con las estaciones

**MIN-PRO-WL-037 (requisito)** CUANDO el laboratorio **no** está en serie (o no tiene estaciones activas) y no se elige técnico
ENTONCES la orden se asigna al técnico con **menos órdenes activas**. Candidatos: personas del laboratorio, activas, con
«gestionar órdenes» (un administrador sin ese permiso queda fuera). «Activa» es una orden **En revisión, Pendiente o En
proceso**, sin eliminar. En empate gana la de menor identificador. Sin candidatos queda sin técnico. Ya minado como
`MIN-ORD-013`; aquí se añaden los detalles.
- Escenario: A con 3 órdenes, B con 1 → B.
- `ord/service.ts:740-760`; `svc/least-loaded.ts:4-10`; `ord/repository.ts:663-676`; `svc/technician-eligibility.ts:20-25` ·
  prueba: `least-loaded.spec` (nombre) · por validar.

**MIN-PRO-WL-038 (invariante)** En serie **la orden no lleva técnico**: se trabaja por estación. El campo de técnico sigue
existiendo y se puede asignar a mano después (lectura del minero: el editar-orden lo permite, no se vio bloqueo por estación).
- `ord/service.ts:729, 740`; `1083-1097` · por validar.

**MIN-PRO-WL-039 (invariante)** Una persona solo es técnico **elegible** si es del laboratorio, de rol de laboratorio, activa y
con el permiso de ser asignable; la asignación toma un candado compartido sobre esa persona y la baja toma el candado
exclusivo, para que no se le asigne trabajo mientras se la da de baja. Ya minado como `MIN-ORD-076`.
- `svc/technician-eligibility.ts:6-15`; `svc/technician-assignment.ts:11-19`; `ord/repository.ts:1012-1014`;
  `modules/users/deactivation.service.ts:41-44` · por validar.

**MIN-PRO-WL-040 (invariante)** La baja de una persona **cuenta solo sus órdenes asignadas**: sus responsabilidades de
estación no impiden la baja ni se limpian (R-03). Ya minado como `MIN-ROL-013` para las asignadas.
- `modules/users/deactivation.service.ts:56-70` · por validar.

### 5.8 Escalamiento y retraso

**MIN-PRO-WL-041 (invariante)** **No existe escalamiento por retraso.** El archivo `svc/escalation.ts` es una guarda contra
**escalada de privilegios** (un Gerente no puede dar ni administrar permisos privilegiados que no tiene), no tiene que ver con
estaciones. La tarea diaria programada tampoco tiene ninguna tarea de estación o de retraso. `bot_escalations` es del bot
de soporte.
- `svc/escalation.ts:1-40`; búsqueda de «escal», «station», «overdue» en `apps/api/src/jobs/*` sin resultados; `esq`
  (nombres de tablas) · por validar.

**MIN-PRO-WL-042 (invariante)** No hay **tiempo objetivo** por estación ni aviso por pasarse de él. Lo único que mide tiempo es
el promedio de las métricas (ver `047`). (lectura del minero)
- `esq:268-279, 609-620` (no hay columna de tiempo objetivo) · por validar.

### 5.9 Lo que ve y puede hacer cada rol

**MIN-PRO-WL-043 (requisito)** CUANDO el personal sin «ver todas las órdenes» abre sus listas ENTONCES ve las órdenes
**asignadas a él o que están en cualquier estación**. Ya minado como `MIN-ORD-041`; es la decisión «cualquiera jala»
(R-04, D-5).
- `ord/repository.ts:334, 428, 464, 535, 602, 1243`; `ord/service.ts:1777` · por validar.

**MIN-PRO-WL-044 (requisito)** CUANDO el personal abre el **tablero** ENTONCES ve una columna por estación (activa, o inactiva
con órdenes) en orden de posición, cada tarjeta con folio y paciente (R-05); las órdenes cuya estación ya no está en la
lista salen en «Sin estación». Los botones «Completar estación», «Adelantar a…» y «Devolver a…» solo aparecen con el
permiso de mover. Se refresca solo cada 30 s con la pestaña visible, sin pisar un movimiento en curso, y baja hasta 1000
órdenes (si hay más, avisa que es parcial).
- `ProductionBoard.tsx:16-18, 51-111, 182-266, 292-296, 306-338`; `app/app/lab/produccion/page.tsx:11-27` (la pantalla solo
  comprueba que sea rol de laboratorio; el servidor protege) · por validar.

**MIN-PRO-WL-045 (requisito)** CUANDO el laboratorio abre el detalle de una orden en estación ENTONCES ve «Va en: X · paso n/N»
(n = estaciones activas hasta la actual, N = activas totales) y el **recorrido**: cada estación con hora de entrada, hora de
salida o «en curso», y una etiqueta de **retrabajo** donde aplique, en la zona horaria del laboratorio. El dentista recibe
la línea de tiempo vacía (la estación actual sí le llega: R-08).
- `ord/service.ts:607-634`; `ord/order-visibility.logic.ts:21`; `app/lib/hooks/useOrderStations.ts:10-36`;
  `app/components/orders/OrderStationsTimeline.tsx:16-47` · prueba: `order-detail-stations.spec` (nombre) · por validar.

### 5.10 Métricas de estación

**MIN-PRO-WL-046 (requisito)** CUANDO el personal del laboratorio abre las métricas ENTONCES ve, por estación (incluidas las que
no tienen movimientos, en cero): órdenes **en cola** (eventos abiertos), **tiempo promedio** de paso (solo eventos cerrados) y
**porcentaje de retrabajo**; y, en global, el retrabajo y la estación **cuello de botella**. El panel no se muestra si no hay
estaciones.
- `est/routes.ts:52-104`; `est/stations.logic.ts:50-97`; `app/components/production/StationMetricsPanel.tsx:44-90` ·
  prueba: `stations-metrics.spec` (nombres C5 a C7) · por validar.

**MIN-PRO-WL-047 (invariante)** Fórmulas: retrabajo por estación = entradas marcadas como retrabajo ÷ entradas totales a esa
estación (cero si no hay entradas); retrabajo global = suma de marcadas ÷ suma de entradas; cuello de botella = la
estación con **más órdenes en cola**, con empate gana la de menor posición, y ninguna si no hay órdenes en cola. La marca de
retrabajo está en la **estación destino**; el promedio de tiempo incluye también las visitas de retrabajo.
- `est/stations.logic.ts:64, 76-94`; `est/routes.ts:84-94` · por validar.

**MIN-PRO-WL-048 (invariante)** Las métricas **cuentan eventos, no órdenes**: no miran el estado de la orden ni si fue eliminada o
cancelada, así que una orden cancelada o puesta Terminada a mano sigue contando «en cola» (R-02).
- `est/routes.ts:65-71` · por validar.

### 5.11 Capacidad diaria, calendario de carga y fecha de entrega

(Ya minado desde ORD como `MIN-ORD-039` y `MIN-ORD-040`; aquí va el detalle de reglas y valores. `ORD-122` y `D-ORD-17` mandan
el calendario a la ola 1b «con PRO».)

**MIN-PRO-WL-049 (requisito)** CUANDO quien tiene «configurar el laboratorio» guarda la **capacidad** ENTONCES define: minutos
productivos por cada día de la semana (0 a 1440), **excepciones por fecha** con etiqueta (máximo 366, sin repetir fecha;
una fecha con 0 minutos es día cerrado o festivo), **minutos por concepto del catálogo propio** (0 a 10 080) y, aparte, el
interruptor del calendario y el permiso de compartir con dentistas. Solo se aceptan conceptos del catálogo del laboratorio
(o los que ya tenía guardados); se guarda solo esa parte de los ajustes, sin pisar otras.
- Escenario: se manda un concepto que no es del catálogo → 400 «Hay trabajos que no pertenecen al catálogo».
- `modules/labs/routes.ts:134-160, 205-216, 277-297`; `app/components/settings/CapacitySettings.tsx:36-60` · prueba:
  `tests-db/orders/capacity.spec` (nombre) · por validar.

**MIN-PRO-WL-050 (invariante)** Valores de fábrica: **calendario apagado**; sin configurar, lunes a viernes 420 minutos (7 h) y
fin de semana 0. Un concepto **sin minutos** queda «sin estimar» y marca el cálculo como incompleto; **0 minutos** es una
declaración expresa de «sin tiempo adicional». (Los 420 los puso el código; ninguna fuente dice que sea lo que quiere el
cliente: dudas §7.)
- `dom/capacity-planning.ts:44-46, 72-114`; `modules/labs/routes.ts:155`; `ord/routes.ts:264`; documento del plan,
  línea 15 · por validar.

**MIN-PRO-WL-051 (requisito)** CUANDO se estima una orden ENTONCES sus minutos son la suma de «minutos del concepto × cantidad»
con las **mismas cantidades que usa el cálculo de precios** (dientes, extras, puentes, removible), nunca sus importes. Un
tipo de trabajo desconocido o sin conceptos reconocidos queda «sin estimar».
- `dom/capacity-planning.ts:72-114` · por validar.

**MIN-PRO-WL-052 (requisito)** CUANDO el personal con «ver todas las órdenes» pide el calendario ENTONCES, solo si está
encendido (si no, 403 «Calendario desactivado»), recibe las órdenes En revisión, Pendiente, En proceso y Terminada **de su
laboratorio**, no archivadas ni eliminadas, con entrega dentro del rango (1 a 43 días) más 90 días de horizonte, hasta 1000
(si hay más, marca «truncado»), más cuántas no tienen fecha y cuántas están vencidas antes del rango. **Sin importes ni datos
del paciente.** Quien solo ve las suyas: 403.
- `ord/routes.ts:178-225, 257-268` · prueba: `tests-db/orders/capacity.spec` (nombres) · por validar.

**MIN-PRO-WL-053 (requisito)** CUANDO se reparte la carga ENTONCES se coloca **hacia atrás desde la fecha de entrega**: cada orden
llena los días abiertos anteriores hasta cubrir sus minutos, sin pasar de lo disponible de ese día, **sin ir antes de hoy
ni más de 90 días antes de la entrega**; lo que no cabe se cuenta como **exceso en la fecha de entrega**. Las órdenes En
revisión cuentan como **provisionales** y se colocan después de las confirmadas; las Terminadas **no consumen carga**
(solo aparecen como entrega); las que no tienen fecha no se colocan.
- Escenario: entrega el viernes, 600 min de trabajo, 420 disponibles el viernes → 420 ese día y 180 el jueves.
- `dom/capacity-planning.ts:160-195` · por validar.

**MIN-PRO-WL-054 (invariante)** Ocupación del día = (confirmado + provisional + exceso) ÷ disponible, tope 100 %; un día sin
minutos no tiene porcentaje (cerrado). Colores: 100 % o más rojo, 70 % o más amarillo, menos verde.
- `dom/capacity-planning.ts:127-134` · por validar.

**MIN-PRO-WL-055 (requisito)** CUANDO faltan tiempos, hay órdenes sin fecha, hay órdenes vencidas antes del rango o se llegó al
tope de 1000 ENTONCES la vista y el aviso quedan marcados **«incompleto»** y **no afirman disponibilidad**.
- `ord/routes.ts:223, 244`; `app/components/lab/OrderCapacityCalendar.tsx:58`; `CapacityDueDateHint.tsx:48, 53-54` · por
  validar.

**MIN-PRO-WL-056 (requisito)** CUANDO el dentista vinculado (de ese laboratorio) pide la disponibilidad ENTONCES, solo si el
calendario está **encendido y compartido** (si no, 403 «Calendario privado»), recibe por día **solo un porcentaje**, si está
cerrado, si es incierto, y si **puede solicitar** esa fecha (hoy o futura, sin incertidumbre y por debajo de 100 %). Nunca
órdenes ajenas. Ya minado como `MIN-ORD-040`.
- `ord/routes.ts:228-254` · por validar.

**MIN-PRO-WL-057 (requisito)** CUANDO el laboratorio elige una fecha de entrega al capturar una orden ENTONCES, solo si el
calendario está encendido y la persona ve todas las órdenes, se le muestra una **estimación informativa**: horas conocidas,
si cae en día cerrado o festivo, cuánto **exceso** produciría, y si el cálculo es incompleto. **No bloquea el alta y no
propone otra fecha**: la «sugerencia» es un juicio sobre la fecha elegida. A quien no ve todo se le dice que solo quien lo ve
puede consultarla.
- `app/components/orders/CapacityDueDateHint.tsx:15-55`; documento del plan, líneas 9 y 17 · por validar.

**MIN-PRO-WL-058 (invariante)** La capacidad es **del laboratorio entero, por día**; no hay capacidad por estación, por
persona ni por máquina, y no se liga a las estaciones en ningún punto. El documento del plan lo dice expreso («no se afirma
que sea programación real por estaciones ni se promete fecha automática»).
- `dom/capacity-planning.ts` (sin referencias a estaciones); documento `ORDERS-CAPACITY-CALENDAR-20261014.md`, líneas 17 y 19
  · por validar.

### 5.12 Cómo lo usan hoy y qué se pierde al migrar

**MIN-PRO-WL-059 (invariante)** Intención documentada (**documento, no código**): el modo en serie es para laboratorios con
línea de producción; la guía al cliente pide asignar responsables porque «sin responsables no hay a quién avisar»; dice que
el dentista no ve las estaciones (la API lo contradice en parte: R-08) y que, al volver a «taller», el recorrido por
estaciones deja de usarse (el código no limpia nada: R-12). El modo «Producción» que describe el otro documento es solo una
**vista de lectura del detalle de la orden**, no tiene que ver con las estaciones.
- `apps/Chat_context/produccion-en-serie-estaciones.md`; `apps/Chat_context/vista-modo-produccion.md` · por validar.

**MIN-PRO-WL-060 (invariante)** Si no se lleva, un laboratorio **pierde**: (1) su lista de estaciones, su orden y cuáles están
activas; (2) los responsables de cada una; (3) **en qué estación está hoy cada orden en curso** (sin eso, las órdenes en
proceso quedan sin lugar en el tablero); (4) **todo el historial de paso por estaciones** (cuándo entró, cuándo salió, quién la
cerró, qué fue retrabajo), que es lo único que alimenta tiempo promedio, retrabajo y cuello de botella; (5) la elección de
modo «serie» (sin ella no se muestra el tablero); (6) la configuración de capacidad (minutos por día, festivos, minutos por
concepto, compartir y encendido); y (7) los avisos de «entrada a estación» ya generados (no llevan laboratorio: ver el
informe de NOT). **El código no dice cuántos laboratorios están en serie ni cuántos usan capacidad:** no se consultó ningún
dato. Las estaciones sí viajan en la exportación del laboratorio; no se leyó si el historial y los responsables también.
- `svc/lab-export.ts:193-198` (solo las estaciones); `esq:117-136, 268-289, 609-620` · por validar.

---

## 6. Pertenece a otros módulos o a la ola 2 (no entra en la SPEC de PRO)

| Tema | Dónde cae | Qué se vio en WL |
|---|---|---|
| Calidad y cuarentena | Ola 2 | **No existe** en WL: ningún nombre de tabla ni ruta lo menciona. Lo más cercano es la marca de retrabajo (`MIN-PRO-WL-023`) y las pruebas de la orden (ORD, `order_tests`). |
| Destajo y nómina | Ola 2 | **No existe.** El evento de estación guarda quién la cerró (`completed_by`), que sería la materia prima, pero WL no calcula pagos por pieza. |
| Inventarios y materiales | Ola 2 | **No existe.** Los materiales son texto dentro de la orden. |
| Logística y entregas | Ola 2 | **No existe** más que el sello de entrega de la orden (ORD, `ORD-046`) y la «estación» de nombre «Entrega» de la plantilla (solo un nombre). |
| Equipos y máquinas | Ola 2 | **No existe**; la capacidad no es por máquina (`058`). |
| Reportes | REP | El panel de métricas (`046` a `048`) es el único reporte de producción; REP decide si lo absorbe. |
| Órdenes | ORD | Estado y tabla de transiciones; sello de entrega y vencimiento de pago (COB, `ORD-121`); alta de la orden en serie; alcance de lectura (`043`); detalle y línea de tiempo (`045`); la vista «Modo Producción» del detalle; el campo «estación actual» en el historial (`dom/order-history.ts:230`, sin leer más). |
| Notificaciones | NOT | Tipo «entrada a estación», correo de entrega, push (`033`, `036`). |
| Acceso | ACC | Permisos y roles (`027`), guarda de escalada de privilegios (`041`), baja de personal (`040`; `ACC-056`, `ACC-060`). |
| Laboratorio | LAB | El modo de trabajo y los ajustes en JSON (`002`, `049`); la exportación (`LAB-040`). |
| Catálogo | CAT | La lista de conceptos que la capacidad usa (`CAT-065`); los minutos viven fuera del catálogo. |
| Auditoría | AUD | Bitácora de movimientos y de la configuración (`030`, R-06). |
| Soporte | — | `bot_escalations` pertenece al bot de soporte, no a estaciones. |

---

## 7. Tablas y campos para la migración (sin datos)

Tipos tal como están en WL. «Texto con identificador» = identificador de texto generado por la base. Las marcas de tiempo
**no** llevan zona horaria en WL (columna «timestamp» sin zona).

### 7.1 `lab_stations` (estaciones del laboratorio) — `esq:268-279`, migración `0019`
| Campo | Tipo | Para qué sirve |
|---|---|---|
| `id` | texto con identificador, llave | Identifica la estación |
| `laboratory_id` | texto, obligatorio, llave foránea a laboratorios (al borrar el laboratorio se borran) | Laboratorio dueño |
| `name` | texto, obligatorio (la API limita a 40) | Nombre visible |
| `sequence` | entero, obligatorio, **único con `laboratory_id`** | Posición en la ruta |
| `is_active` | sí/no, obligatorio, por defecto sí | Si entra a la ruta |
| `created_at`, `updated_at` | marca de tiempo, obligatorias | Altas y cambios |

Índices: único (laboratorio, posición) y por laboratorio.

### 7.2 `station_responsibles` (responsables) — `esq:281-289`, migración `0020`
| Campo | Tipo | Para qué sirve |
|---|---|---|
| `station_id` | texto, llave foránea a estaciones (al borrar la estación se borran) | Estación |
| `user_id` | texto, llave foránea a usuarios (al borrar el usuario se borran) | Persona responsable |
| `created_at` | marca de tiempo | Cuándo se asignó |

Llave primaria compuesta (estación, usuario). **No tiene `laboratory_id`** (R-09).

### 7.3 `order_station_events` (historial de estaciones) — `esq:609-620`, migración `0019`
| Campo | Tipo | Para qué sirve |
|---|---|---|
| `id` | texto con identificador, llave | Identifica el paso |
| `order_id` | texto, obligatorio, llave foránea a órdenes (se borra con la orden) | Orden |
| `station_id` | texto, obligatorio, llave foránea a estaciones (**impide** borrar la estación) | Estación visitada |
| `entered_at` | marca de tiempo, obligatoria, por defecto ahora | Cuándo entró |
| `completed_at` | marca de tiempo, vacía mientras está abierto | Cuándo salió |
| `completed_by` | texto, llave foránea a usuarios (al borrar el usuario queda vacío) | Quién cerró el paso |
| `is_rework` | sí/no, obligatorio, por defecto no | Marca de que **entró** por retrabajo |

**No tiene `laboratory_id`** (R-09). Índices por orden y por estación.

### 7.4 Columna en `orders`
| Campo | Tipo | Para qué sirve |
|---|---|---|
| `current_station_id` | texto, llave foránea a estaciones (al borrar la estación queda vacío), con índice | En qué estación está hoy la orden; vacío = sin estación (taller, ya entregada, o estación borrada) — `esq:296, 354`, migración `0019` |

También se usan de `orders`: el estado, el avance, la fecha de entrega (`due_date`), el tipo de trabajo, el odontograma y
los detalles del trabajo (entradas de la estimación de capacidad), el técnico asignado y la fecha de entrega sellada.

### 7.5 Ajustes del laboratorio (`laboratories.settings`, campo JSON, no tabla) — `esq:117-136`
| Clave | Tipo | Para qué sirve |
|---|---|---|
| `workflowMode` | «taller» o «serie» | Modo de trabajo |
| `capacityPlanning.weekMinutes` | mapa día de la semana (0 a 6) → minutos | Jornada |
| `capacityPlanning.exceptions` | lista de fecha, minutos y etiqueta | Festivos y excepciones |
| `capacityPlanning.minutesByWork` | mapa «tipo de trabajo:código de concepto» → minutos | Tiempo por concepto |
| `capacityPlanning.shareWithDentists` | sí/no | Compartir ocupación con dentistas |
| `capacityPlanning.enabled` | sí/no | Interruptor del calendario |

El tipo es JSON (no binario): en WL se convierte al guardar. Las claves de `minutesByWork` dependen de los **códigos del
catálogo**: al migrar el catálogo hay que conservarlos o traducirlos.

### 7.6 Avisos — `esq:63`, migración `0021`
El tipo de aviso «entrada a estación» (`station_entered`) y un índice por usuario en la tabla de avisos. Los avisos no
guardan laboratorio (informe de NOT).

---

## 8. Dudas abiertas (lo que el código no deja claro)

Ninguna se responde aquí; son para David o el cliente.

1. **¿Mover una estación debe aprobar la orden?** El código la salta (R-01). `ORD-040` pide que no. ¿«Completar la última
   estación» es «Terminada» o «Entregada»? (lectura del minero: las dos lecturas son defendibles).
2. **¿Debe existir el retrabajo desde una orden Terminada o Entregada?** WL lo permite desde Terminada y lo prohíbe desde
   Entregada.
3. **¿Qué pasa con una orden que se cancela o termina a mano mientras está en una estación?** El código no dice (R-02); no hay
   limpieza ni aviso.
4. **¿Un responsable de estación debe poder mover solo lo suyo?** WL deja a cualquiera con permiso de cambiar estado mover
   cualquier orden («cualquiera jala»). El código lo explica con una decisión etiquetada «D5», que no se pudo ver.
5. **¿Cuántos laboratorios usan el modo serie, con cuántas estaciones y con qué nombres?** No se consultó ningún dato.
   Tampoco hay forma de saber si alguien depende del «salto» (adelantar) o solo de «completar».
6. **¿Se debe migrar el historial de estaciones y la estación actual de las órdenes en curso?** Es lo que hace útiles las
   métricas (`060`). Decide David; aquí no se propone como hecho.
7. **Los 420 minutos de lunes a viernes**: ¿valor del cliente o suposición del programador? Con `AGENTS.md` §3 («ausencia no es
   permiso») deberían ser configuración sin valor de fábrica y llevar fila en `docs/LISTA-ARRANQUE.md`.
8. **¿Hay un tope de estaciones o nombres únicos?** No se vio ninguno: dos estaciones pueden llamarse igual y no hay máximo.
9. **¿Qué hace el código cuando se desactivan todas las estaciones con órdenes dentro?** Las órdenes siguen y se pueden mover
   (completar → la última sin siguiente → Entregada), pero las nuevas nacen sin estación (lectura del minero).
10. **¿El aviso de fecha de entrega debe sugerir una fecha?** Hoy solo juzga la elegida; la SPEC (`ORD-122`) habla de
    «calendario de carga», no de sugerencia.
11. **«Escalamiento por retraso»**: el encargo lo menciona; el código no lo tiene (`041`). ¿Es una necesidad del cliente
    nueva o confusión con la guarda de privilegios?
12. **¿Qué decide la exportación de estaciones (`LAB-040`)?** Solo se vio que incluye las estaciones.
13. **Bitácora de configuración de estaciones**: ¿entra en la lista de acciones auditadas de `GEN-039` / `AUD-011`? La SPEC
    no nombra estaciones (R-06).
14. **Pruebas:** no se leyeron los cuerpos; todo lo que aquí se atribuye a una prueba se apoya solo en su nombre.
