# Minado: órdenes de trabajo (ORD) — Web-LABDEN y LID

**Evidencia para que David decida. No es SPEC aprobada ni cambio de código. Todo lo minado está «por validar».**

## 1. Encabezado

| Repo | Referencia | Commit | Fecha del commit |
|---|---|---|---|
| Web-LABDEN (principal) | `origin/main` (copia local) | `4c0a32d` | 2026-12-03 |
| repo LID (ruta omitida), secundario | rama local `dev` | `6cf92988` | 2026-12-12 |
| Destino (contraste) | rama `documenta/carril-…` del worktree | `fb119cc` | 2026-12-13 |

- **SPEC contrastada:** `docs/specs/SPEC-GENERAL.md` 0.1. No existe SPEC-ORDENES.
- **Decisiones leídas:** `docs/DECISIONES-DISCREPANCIAS-SPEC.md` (ninguna toca órdenes).
- **Autorización del minado:** David, 2026-12-13, dictada en la sesión del carril B (decisión D-CLI-01 del paquete
  de `SPEC-CLIENTES.md`, que llega en otro PR del mismo carril).
- **Todo se leyó desde Git** (`show`, `grep`, `ls-tree`). No se escribió nada en los repos de origen.
- **Archivos sensibles saltados:** ninguno (no se abrió ninguno de las rutas prohibidas).
- **Aviso:** `orders/urgency.logic.ts:38-55` y algunos comentarios del código traen identificadores, números de orden
  y nombres de laboratorios reales. Se leyeron como código; no se copiaron aquí.
- **Tope de archivos rebasado:** se leyeron unos 45 (completos o en parte), no 30. Las pruebas no se leyeron: donde
  se cita una es por su nombre y **no está verificada**.

### Abreviaturas de rutas
`orders/` = `apps/api/src/modules/orders/` · `dom/` = `packages/shared/src/domain/orders/`

### Archivos leídos (Web-LABDEN)
- `orders/`: `routes`, `service`, `repository`, `validators`, `order-access`, `order-visibility.logic`,
  `concurrency.logic`, `doctor-lock.logic`, `price-freeze.logic`, `delivered-unpriced.logic`, `urgency.logic`,
  `case.logic`, `audit-actions`, `stations-routing.logic`, `bridges-validation.logic`, `recompute`,
  `history-view.logic`, `history-diff.logic`, `history.repository`, `history-cursor.logic`.
- `dom/`: `order.rules`, `order.enums`, `order.constants`, `order.permissions`, `order.progress`, `computeOrderCost`,
  `odontogram`, `work-types.data`, `work-details`, `work-fingerprint` (parte), `urgency`, `balance`,
  `capacity-planning`, `order-correction`.
- Otros: `domain/permissions/capabilities.ts`, `schema.ts` (tablas del módulo), `apps/api/src/lib/middleware.ts`
  (parte), `services/order-scope.ts`, `modules/admin/order-correction.ts`, migraciones 0013, 0042 (parte) y 0045.
- App (parte o solo búsqueda): `OrderPrintSheet.tsx`, `formatOrderNumber.ts`, `finalStatusConfirm.ts`,
  `useOrderDraft.ts`, `OrderDetailModal.tsx`, `doctor/orders/[id]/edit`, altas de laboratorio y dentista.
- LID: `specs/13-ordenes/spec.md` (cerca de los primeros 28 000 caracteres).

### Pendiente de minar
| Tema | Ruta | Frontera con la orden |
|---|---|---|
| Archivos | `orders/files.*`, `upload-detect`, `thumbnail`, `signed-url-cache` | `order_files.order_id`; eventos en el historial; se borran con la orden |
| Mensajes | `orders/messages.*` | `messages.order_id`; contador de no leídos en la lista |
| Pruebas (try-in) | `orders/order-tests.*` | `order_tests` con estado propio; no cambia el estado de la orden (no verificado) |
| Producción | `modules/*stations*`, `lab_stations`, `station_responsibles` | `current_station_id`; mueve el estado de la orden |
| Finanzas | `modules/finance/*`, `services/payment-terms.ts`, `payments` | `estimated_value`, `payment_due_date`, `delivered_at`, `archived`, `deleted_at` |
| Exocad | no localizado en este módulo | sin dato |
| Precio removible | `dom/computeRemovibleCost.ts`, `removible-validation.ts`, `segment-price.logic.ts` | cálculo de `estimated_value` |
| Técnico | `services/technician-*.ts`, `least-loaded.ts` | `assigned_to_id` |
| Catálogo | `dom/work-types.ts`, `shade-guides.ts`, `order-tests.ts`, `order-history.ts`, `order-search.ts` | listas cerradas y campos del historial |
| App | pantallas de alta, edición, lista, calendario y `lib/orders/*` | validaciones solo de pantalla |
| Pruebas automáticas | `apps/api/tests/orders/`, `tests-db/orders/` | ninguna leída ni corrida |
| Corrección de Soporte en la app | `components/admin/OrderDoctorCorrection.tsx` | usa la edición normal (no verificado) |

## 2. Resumen de auditoría

| Resultado | Cuántos | Detalle |
|---|---|---|
| Coincide | 7 | GEN-003, 004, 014, 016, 017, 022, 024 (solo en lo de órdenes) |
| Difiere | 9 | GEN-006, 011, 012, 100, 101, 120, 122, 130, 140 (tabla §4) |
| Solo en el código | 48 | requisitos e invariantes `MIN-ORD` (§5); casi todo, como se esperaba |
| Solo en la SPEC | 4 | clínicas (GEN-007, 025-028), cuatro ojos (GEN-021), reconfirmación (GEN-039), salud (GEN-131) |
| Riesgos | 13 | §3 |

«Coincide» significa que el código leído hace lo que pide la línea en órdenes; no se corrieron pruebas.

| Coincide | Evidencia |
|---|---|
| GEN-003 | El laboratorio del alta y la edición sale de la sesión (`orders/service.ts:688,697`). |
| GEN-004 | Orden ajena = «no encontrada» (`orders/repository.ts:413-453`; `service.ts:983`). |
| GEN-014 | Permisos releídos de la base en cada petición (`order-access.ts:92-105`; `middleware.ts:260`). |
| GEN-016 | El permiso se comprueba antes de buscar el recurso (`orders/routes.ts:383-413`). |
| GEN-017 | Ver importes y ver saldos son permisos distintos (`order-visibility.logic.ts:58-92`). |
| GEN-022 | El dentista no recibe notas internas (`order-visibility.logic.ts:18-35`). |
| GEN-024 | El dentista ve sus órdenes con importes (`repository.ts:336-350`; `order-access.ts:93`). |

## 3. Riesgos (arriba por importancia)

Detalle con caso concreto en §7 (errores y huecos para no heredar). Aquí el índice:

1. **RIE-01** Las estaciones permiten producir y entregar una orden **sin aprobarla**.
2. **RIE-02** Al crear, el laboratorio con permiso de precio **impone el importe desde el navegador**.
3. **RIE-03** El dentista puede **archivar una entregada** y sacarla de las consultas de finanzas.
4. **RIE-04** El dentista puede **desarchivar** órdenes que archivó el laboratorio.
5. **RIE-05** Por la API, el dentista cambia **fecha de entrega, colores y paciente** de una orden ya aprobada.
6. **RIE-06** El cálculo de precios usa **coma flotante**.
7. **RIE-07** Borrar permanentemente una entregada sin pagos **destruye la cuenta por cobrar**.
8. **RIE-08** El superadmin ve y modifica cualquier orden de cualquier laboratorio, en cualquier estado.
9. **RIE-09** El **nombre del paciente viaja en la dirección** de la búsqueda.
10. **RIE-10** La base no separa laboratorios (RLS «todo permitido») y varias tablas hijas no guardan laboratorio.
11. **RIE-11** El alta se audita fuera de la transacción: puede no quedar rastro.
12. **RIE-12** Edición sin versión: **el último que guarda gana**.
13. **RIE-13** Con varios laboratorios, el dentista vería órdenes de otro en estadísticas y no leídos.

## 4. Discrepancias para David

Salidas para cada fila: **(a)** prevalece la SPEC · **(b)** prevalece el código y se actualiza la SPEC ·
**(c)** manda el cliente.

| # | SPEC | Qué dice la SPEC | Qué hace el código | Evidencia | Salida |
|---|---|---|---|---|---|
| D1 | GEN-006 | Un dentista trabaja con varios laboratorios, relación por relación | Estadísticas y no leídos del dentista no filtran por laboratorio activo | `repository.ts:466-477, 537-546` | a / b / c |
| D2 | GEN-011 | El operador solo ve datos en modo acompañamiento | El superadmin lista, edita, cambia estado y borra órdenes directamente | `repository.ts:315-353`; `service.ts:1036, 1693` | a / b / c |
| D3 | GEN-012 | Roles que cada laboratorio crea y edita | Permisos fijos con tabla de capacidades en el código | `capabilities.ts:40-62` | a / b / c |
| D4 | GEN-100 | La base impide cruzar laboratorios | Solo filtra el código; la política de la base deja pasar todo | migración `0042`; `MIN-TEN-011` | a / b / c |
| D5 | GEN-101 | Cada dato guarda su laboratorio | Estaciones, pruebas, archivos, mensajes y pagos solo guardan la orden | `schema.ts:365-620`; riesgo R8 transversal | a / b / c |
| D6 | GEN-120 | Toda acción de dinero queda en bitácora | El importe puesto al crear por el laboratorio no deja evento de precio | `service.ts:776-808, 830-847` | a / b / c |
| D7 | GEN-122 | Sin bitácora no se hace el movimiento de dinero | Alta auditada después y sin transacción; edición y estado sí van juntos | `routes.ts:95-123, 383-396` | a / b / c |
| D8 | GEN-130 | Sin datos de pacientes en direcciones web | La búsqueda manda el nombre del paciente como parámetro de la URL | `validators.ts:24`; `repository.ts:153-164` | a / b / c |
| D9 | GEN-140 | Nunca coma flotante; el importe lo decide el servidor | Motor de costo con números flotantes; alta acepta el importe del navegador | `computeOrderCost.ts:66`; `repository.ts:255`; `service.ts:807` | a / b / c |

## 5. Lo que Web-LABDEN hace (todo «por validar»)

Cada uno: entidades · dónde se hace cumplir · prueba por nombre (no leída). «Sin prueba localizada» = no hay un
nombre de prueba evidente en el árbol, no que no exista.

### 5.1 Alta

**MIN-ORD-001 (requisito)** CUANDO se crea una orden ENTONCES nace **En revisión**, la cree quien la cree.
- Escenario: un administrador captura una orden en mostrador → queda En revisión, pendiente de aprobar.
- `orders` · `orders/service.ts:708, 825` · `tests/orders/serie-create.spec.ts` · por validar.

**MIN-ORD-002 (requisito)** CUANDO quien crea es un dentista ENTONCES la orden queda ligada a él y al laboratorio de
su sesión, siempre que exista la relación dentista-laboratorio; si no, se rechaza.
- Escenario: dentista sin vínculo con el laboratorio → «No autorizado para este laboratorio».
- `orders`, `doctor_laboratories` · `service.ts:671-689` · por validar.

**MIN-ORD-003 (requisito)** CUANDO quien crea es personal del laboratorio ENTONCES necesita `orders.create` y el
dentista es **opcional**; si lo elige, debe tener relación con ese laboratorio.
- Escenario: id de un dentista de otro laboratorio → rechazo «El dentista no trabaja con este laboratorio».
- `capabilities.ts:44-58`; `routes.ts:383`; `service.ts:320-326, 699-702` · por validar.

**MIN-ORD-004 (requisito)** CUANDO el superadmin intenta crear ENTONCES se rechaza (solo dentistas y laboratorios).
- Escenario: alta con sesión de superadmin → 403. · `service.ts:704-706` · por validar.

**MIN-ORD-005 (requisito)** CUANDO se crea ENTONCES son obligatorios: nombre del paciente (2 caracteres o más), al
menos un «elemento enviado» (`services`) y el tipo de trabajo (por omisión, `fija`).
- Escenario: sin `services` → «Selecciona al menos un servicio».
- Opcionales: edad, género, dentista, fecha, hora, instrucciones, observaciones, enlace de escaneo, urgencia,
  técnico, días de crédito, folio, elementos del dentista.
- `validators.ts:98-137` · por validar.

**MIN-ORD-006 (requisito)** CUANDO el tipo es `fija` ENTONCES color de sustrato y color de trabajo salen de listas
cerradas y son obligatorios, salvo que el trabajo sea solo de metal según la configuración del laboratorio.
- Escenario: corona cerámica sin color → «El color del sustrato es requerido».
- `service.ts:208-228` · `tests-db/orders/shade.spec.ts` · por validar.

**MIN-ORD-007 (requisito)** CUANDO un diente de `fija` lleva tratamiento ENTONCES debe llevar material, y ambos deben
estar activos en el catálogo del laboratorio (si el catálogo está vacío, vale una lista de fábrica).
- Escenario: diente con tratamiento sin material → «Falta material en el diente N».
- `service.ts:134-163` · `tests/orders/fija-material-required.spec.ts` · por validar.

**MIN-ORD-008 (requisito)** CUANDO hay puentes ENTONCES cada uno tiene 2 o más dientes válidos, ningún diente está en
dos puentes ni a la vez suelto con tratamiento, y su material es del catálogo.
- Escenario: diente 11 en un puente y con tratamiento suelto → rechazo.
- `bridges-validation.logic.ts:24-46` · `tests/orders/bridges-validation.logic.spec.ts` · por validar.

**MIN-ORD-009 (requisito)** CUANDO el tipo es `removible` ENTONCES exige subtipo y arcada; ganchos, materiales de
reposición, colores, conector y material de base se validan contra el catálogo.
- Escenario: gancho que no existe → «Gancho inválido».
- `dom/work-details.ts:75-96`; `service.ts:108-132, 230-248` · `removible-*-validation.spec.ts` · por validar.

**MIN-ORD-010 (requisito)** CUANDO el tipo es `oclusal` ENTONCES exige arcada y material de base; CUANDO es
`ortodoncia` ENTONCES exige al menos un aparato (cantidad entera de 1 a 99).
- Escenario: ortodoncia con lista vacía → rechazo, también al editar.
- `dom/work-details.ts:66-71, 105-142`; `service.ts:1068-1074` · por validar.

**MIN-ORD-011 (requisito)** CUANDO se captura un «caso» ENTONCES nacen **dos órdenes** (fija y removible) con el mismo
identificador de caso, el mismo paciente, el mismo dentista y folios propios, las dos o ninguna.
- Escenario: nombres de paciente distintos entre secciones → rechazo.
- `orders.case_id` · `case.logic.ts:12-24`; `service.ts:863-904` · por validar.

**MIN-ORD-012 (requisito)** CUANDO el laboratorio trabaja «en serie» y tiene estaciones activas ENTONCES la orden
nace en la primera estación y no se asigna técnico.
- Escenario: laboratorio en serie, alta → con estación y sin técnico, todavía En revisión.
- `service.ts:721-726` · `tests/orders/serie-create.spec.ts` · por validar.

**MIN-ORD-013 (requisito)** CUANDO no hay estación y no se elige técnico ENTONCES se asigna al técnico elegible con
menos órdenes activas; si el laboratorio elige uno, debe ser elegible y de ese laboratorio.
- Escenario: dos técnicos con 3 y 1 órdenes → se asigna al de 1.
- `service.ts:728-760` · `tests/orders/least-loaded.spec.ts` · por validar.

### 5.2 Folio

**MIN-ORD-014 (invariante)** El número de orden es un entero **consecutivo por laboratorio**, único dentro de él y
**nunca se reutiliza**, aunque se borre la última.
- `orders.order_number`, `laboratories.order_number_seq` · `repository.ts:1004-1064`; índice
  `orders_lab_order_number_uq` · `tests-db/orders/delete-numbering.spec.ts` · por validar.

**MIN-ORD-015 (invariante)** El «folio propio» del laboratorio es un texto libre opcional dentro de los detalles; **no
es único ni tiene formato**, y se muestra como «Orden N - folio».
- `orders.work_details.folio` · `formatOrderNumber.ts`; búsqueda `repository.ts:156-163` · por validar.

### 5.3 Estados

**MIN-ORD-016 (requisito)** CUANDO se cambia el estado por la vía normal ENTONCES solo valen las transiciones de §9.1;
de Entregada y Cancelada no se sale.
- Escenario: laboratorio intenta En proceso → Aprobada → «Transición de estado no permitida».
- `dom/order.rules.ts:3-44`; `service.ts:1693-1700` · por validar.

**MIN-ORD-017 (requisito)** CUANDO quien aprueba solo tiene `orders.approve_in_review` ENTONCES solo puede pasar de En
revisión a Aprobada una orden no archivada.
- Escenario: ese usuario intenta marcar Terminada → 403.
- `service.ts:1677-1691` · por validar.

**MIN-ORD-018 (requisito)** CUANDO dos personas cambian el estado a la vez ENTONCES solo una escribe; la otra recibe
éxito si ya quedó en lo que pidió, o «La orden cambió de estado; recarga».
- `service.ts:1708-1744`; `repository.ts:1100-1120` · `tests/orders/change-status-atomic.spec.ts` · por validar.

**MIN-ORD-019 (requisito)** CUANDO la orden pasa por primera vez a Entregada ENTONCES se sella la fecha de entrega y,
si no la tenía, la fecha compromiso de pago según los días de crédito (de la orden, del dentista o del
laboratorio), en la zona horaria del laboratorio.
- Escenario: entregar una orden sin fecha de pago → queda con fecha de entrega y vencimiento.
- `orders.delivered_at`, `payment_due_date` · `service.ts:1943-1958` · precedencia de días no verificada · por validar.

**MIN-ORD-020 (requisito)** CUANDO se aprueba o se entrega ENTONCES el dentista recibe un correo; CUANDO queda
Terminada, un aviso dentro de la aplicación.
- Escenario: aprobación → correo con número de orden y nombre del paciente.
- `service.ts:1747-1766, 1960-1989` · por validar.

**MIN-ORD-021 (invariante)** El porcentaje de avance sale del estado (15, 30, 60, 80, 100; cancelada 0), pero quien
cambia el estado o edita puede mandar otro.
- `dom/order.progress.ts`; `service.ts:1715-1716`; `validators.ts:209, 240` · por validar.

### 5.4 Cancelación

**MIN-ORD-022 (requisito)** CUANDO se cancela ENTONCES exige motivo de 3 a 500 caracteres, que se guarda **solo en la
bitácora**, no en la orden.
- Escenario: motivo «no» → «Escribe el motivo de la cancelación».
- `validators.ts:226-247`; `service.ts:1656-1661, 1729` · por validar.

**MIN-ORD-023 (invariante)** Una orden cancelada conserva su importe, pero no suma en montos, saldos ni ingresos; lo
ya pagado queda «a favor» del dentista.
- `orders.status`, `payments` · `repository.ts:90-101`; `dom/balance.ts:28-54` · por validar.

### 5.5 Edición y concurrencia

**MIN-ORD-024 (requisito)** CUANDO se edita ENTONCES el alcance depende del permiso (tabla §9.7); lo que no toca a ese
alcance se ignora sin error. (Amplía `MIN-ROL-016` del minado transversal.)
- Escenario: Producción manda un importe nuevo → se guarda lo operativo y el importe no cambia.
- `order-access.ts:50-60`; `service.ts:278-307, 953-961` · por validar.

**MIN-ORD-025 (invariante)** El tipo de trabajo de una orden no cambia nunca.
- `service.ts:1048-1051` · `tests/orders/update-work-type-route.spec.ts` · por validar.

**MIN-ORD-026 (requisito)** CUANDO la orden está Entregada ENTONCES solo admite cambiar la fecha compromiso de pago o
ponerle importe una vez (MIN-ORD-034); Cancelada no admite nada. Excepción: el superadmin.
- Escenario: laboratorio cambia el paciente de una entregada → «No se puede modificar…».
- `service.ts:999-1041` · por validar.

**MIN-ORD-027 (requisito)** CUANDO la orden ya tiene dentista ENTONCES nadie del laboratorio puede cambiarlo ni
quitarlo; solo Soporte (superadmin real) lo corrige. Sin dentista, sí se le puede asignar. En un caso, el
dentista se propaga a la orden hermana.
- Escenario: laboratorio cambia de dentista A a B → 400 con la instrucción de cancelar o pedir corrección.
- `doctor-lock.logic.ts:22-60`; `service.ts:337-385`; `modules/admin/order-correction.ts` ·
  `tests-db/orders/doctor-lock.spec.ts` · por validar.

**MIN-ORD-028 (requisito)** CUANDO el dentista edita ENTONCES el cambio de **trabajo** (lo que se cobra, o en qué
diente o arcada va) solo se admite En revisión; después: «pide el cambio al laboratorio».
- Escenario: mover una corona del 11 al 21 en una orden Aprobada → 403, aunque cueste igual.
- `price-freeze.logic.ts:211-222`; `dom/work-fingerprint.ts:135-246`; `service.ts:1171-1185` · por validar.

**MIN-ORD-029 (requisito)** CUANDO quien edita es Recepción (`orders.edit_in_review`) ENTONCES solo En revisión o
Aprobada; después corrige el Administrador o el Gerente.
- `service.ts:985-989` · por validar.

**MIN-ORD-030 (requisito)** CUANDO el guardado trae la versión con la que se abrió el formulario y la orden cambió
ENTONCES no se guarda nada y responde `ORDEN_MODIFICADA`.
- Escenario: dos usuarios abren la versión 4; el segundo en guardar recibe 409.
- `orders.version` · `concurrency.logic.ts`; `repository.ts:38, 62-67` · `tests-db/orders/concurrent-edit.spec.ts` ·
  por validar.

### 5.6 Precio

**MIN-ORD-031 (requisito)** CUANDO crea un dentista, o personal sin `orders.edit_pricing`, o el tipo es de precio
fijado por el servidor (`oclusal`, `ortodoncia`) ENTONCES el importe lo calcula el servidor con catálogo,
precios del segmento del cliente y su descuento; si ningún concepto tiene precio, queda **sin importe**.
- Escenario: dentista manda importe 1 → se guarda el calculado.
- `service.ts:774-808`; `recompute.ts`; `repository.ts:242-313` ·
  `tests/orders/price-authority-baseline.spec.ts` · por validar.

**MIN-ORD-032 (requisito)** CUANDO crea personal con `orders.edit_pricing` una orden `fija`, `removible` o `implanto`
(los tipos sin precio fijado por el servidor) ENTONCES se guarda el importe que manda la pantalla, con sus
descuentos, ajustes y días de crédito.
- Ver RIE-02. · `service.ts:776, 807, 818`; `dom/work-types.data.ts:63, 77, 116` · por validar.

**MIN-ORD-033 (requisito)** CUANDO se edita ENTONCES el importe guardado **se congela**, salvo que cambie el trabajo
(se recalcula) o quien tiene alcance completo escriba un precio manual marcado como tal.
- Escenario: cambiar el nombre del paciente tras subir el catálogo → mismo importe.
- `price-freeze.logic.ts:126-209` · `tests/orders/edit-price-freeze.spec.ts` · por validar.

**MIN-ORD-034 (requisito)** CUANDO una orden Entregada quedó sin importe y no está archivada ENTONCES quien tiene
alcance completo puede ponérselo **una sola vez** ($0 vale); solo `fija`, `removible` y demás sin precio de
servidor.
- Escenario: dos personas a la vez → una guarda, la otra recibe 409.
- `delivered-unpriced.logic.ts:66-75`; `service.ts:999-1034, 1386-1393` ·
  `tests-db/orders/delivered-unpriced.spec.ts` · por validar.

**MIN-ORD-035 (invariante)** Un precio manual es el **total final**: retira la urgencia, y queda marcado hasta que un
cambio de trabajo recalcule.
- `price-freeze.logic.ts:145-160`; `service.ts:1228-1265` · por validar.

**MIN-ORD-036 (requisito)** CUANDO se marca urgente (dentista o laboratorio al crear; después solo el dentista y
mientras no tenga porcentaje) y el laboratorio fija un porcentaje de 0 a 100 ENTONCES se suma **una vez** sobre
el precio ya descontado, al centavo; al crear nunca lleva porcentaje.
- Escenario: base 1000 con 20 % → importe 1200 y monto de urgencia 200; aviso al dentista.
- `dom/urgency.ts:71-102`; `service.ts:1107-1122`; `urgency.logic.ts` · `tests/orders/urgency.logic.spec.ts` ·
  por validar.

**MIN-ORD-037 (invariante)** Descuentos por línea y ajustes de precio (con motivo obligatorio) solo los pone quien
tiene autoridad de precio; lo que mande otro se descarta y se conserva lo guardado.
- `service.ts:309-313, 1138-1151`; `dom/work-details.ts:20-57` ·
  `tests/orders/price-adjustment-authorization.spec.ts` · por validar.

### 5.7 Fecha de entrega y capacidad

**MIN-ORD-038 (invariante)** La fecha de entrega la escribe quien crea o edita; el sistema **no la calcula, no la
exige y no la rechaza** por capacidad, día cerrado, urgencia ni por estar en el pasado.
- `validators.ts:110`; `service.ts:827, 1365` · por validar.

**MIN-ORD-039 (requisito)** CUANDO el laboratorio activa el calendario ENTONCES ve la carga por día: minutos
disponibles por día de la semana más excepciones, y minutos configurados por concepto, repartidos hacia atrás
desde cada entrega (máximo 90 días); En revisión cuenta como provisional y Terminada no consume.
- Escenario: día con 0 minutos → cerrado, no se le asigna trabajo.
- `dom/capacity-planning.ts:44-195`; `routes.ts:257-268` · `tests-db/orders/capacity.spec.ts` · por validar.

**MIN-ORD-040 (requisito)** CUANDO el calendario está activo y compartido ENTONCES el dentista vinculado ve solo
porcentajes de ocupación por día, nunca órdenes ajenas; lo que pide queda marcado como «fecha solicitada».
- `routes.ts:227-254`; `service.ts:669, 1152-1162` · por validar.

### 5.8 Visibilidad, búsqueda e impresión

**MIN-ORD-041 (requisito)** CUANDO el personal no tiene `orders.view_all` ENTONCES ve sus órdenes asignadas y las que
estén en alguna estación; para editar o cambiar estado, solo las asignadas. (Completa `MIN-ROL-015`.)
- `repository.ts:331-335, 423-432` · `tests/orders/order-scope.spec.ts` · por validar.

**MIN-ORD-042 (requisito)** CUANDO mira un dentista ENTONCES solo ve sus órdenes del laboratorio activo, sin notas
internas, sin «valor final», sin la línea de tiempo de estaciones y sin el motivo de los ajustes.
- `order-visibility.logic.ts:18-35`; `repository.ts:435-448` · por validar.

**MIN-ORD-043 (requisito)** CUANDO el personal no tiene `orders.view_prices` ENTONCES importes, descuentos, ajustes y
totales llegan vacíos (no en cero), y no puede filtrar por «sin precio».
- `order-visibility.logic.ts:47-69`; `routes.ts:157-172, 282-296, 305-312` ·
  `tests/orders/order-prices-redaction.spec.ts` · por validar.

**MIN-ORD-044 (requisito)** CUANDO se imprime ENTONCES sale una «orden interna de producción» sin precios: número y
folio, paciente, dentista, entrega con hora, odontograma, colores, material, elementos enviados, extras, puentes
y espacios de firma. **No aparecen instrucciones ni observaciones.** Un caso imprime sus dos órdenes.
- `OrderPrintSheet.tsx:80-230`; páginas `lab/orders/[id]/print` y `case/[caseId]/print` · por validar.

### 5.9 Historial, archivo y borrado

**MIN-ORD-045 (invariante)** Cada cambio de estado, edición, cambio de precio, archivo y borrado de la orden deja un
evento, en la misma transacción que el cambio (el alta no: RIE-11).
- `audit_logs` · `service.ts:1374-1434, 1497-1509, 1723-1731, 1929-1941` ·
  `tests-db/orders/audit-atomic.spec.ts` · por validar.

**MIN-ORD-046 (requisito)** CUANDO se consulta el historial ENTONCES se muestran creación, ediciones (antes y después
por campo; de textos libres solo «cambió»), estados, precio, archivo, estaciones y archivos; el dentista no ve
archivo, estaciones, adjuntos ni motivos, ni lo anterior a que se le asignara la orden.
- `history-view.logic.ts:107`; `history.repository.ts:9, 46`; `history-diff.logic.ts:46` ·
  `tests-db/orders/history-read.spec.ts` · por validar.

**MIN-ORD-047 (requisito)** CUANDO se archiva ENTONCES la orden sale de listas, estadísticas y calendario sin cambiar
de estado; el laboratorio puede en cualquier estado y el dentista solo Entregada o Cancelada. «Borrar» normal es
archivar.
- `dom/order.rules.ts:51-59`; `service.ts:1460-1527`; `routes.ts:510-525` · por validar.

**MIN-ORD-048 (requisito)** CUANDO se elimina permanentemente ENTONCES exige `orders.delete_permanent` (solo
Administrador) o superadmin y orden archivada; sin pagos se **borra la fila** (con archivos, mensajes, pruebas y
eventos de estación); con pagos se marca borrada y se oculta. La bitácora permanece.
- `service.ts:1529-1616`; `repository.ts:1289-1335`; borrado del laboratorio completo en
  `services/lab-deletion.ts:131` · `tests/orders/permanent-delete.spec.ts` · por validar.

## 6. Tablas y campos (para la migración; sin datos)

«Obl.» = no admite vacío en la base. No hay `CHECK` sobre `orders` en el esquema leído.

### 6.1 `orders` (`schema.ts:291-363`)

| Columna | Tipo | Obl. | Nota |
|---|---|---|---|
| `id` | varchar (uuid) | sí | llave primaria |
| `order_number` | serial / entero | sí | único con `laboratory_id` |
| `laboratory_id` | varchar | sí | FK `laboratories`, sin cascada |
| `doctor_id` | varchar | no | FK `users`; al borrar el usuario queda vacío |
| `assigned_to_id` | varchar | no | FK `users`; idem |
| `current_station_id` | varchar | no | FK `lab_stations`; idem |
| `case_id` | varchar | no | agrupa hermanas; **sin FK** |
| `patient_name` | texto | no | obligatorio solo en la API |
| `patient_age` | entero | no | sin límites |
| `patient_gender` | texto | no | libre |
| `services` | json (lista) | sí, `[]` | «elementos enviados»; no se cobran |
| `odontogram` | json | no | por diente FDI permanente |
| `work_type` | enum `work_type` | sí, `fija` | `fija`, `removible`, `ortodoncia`, `implanto`, `oclusal` |
| `work_details` | json | no | ver 6.2 |
| `materials` | json (lista) | no | material general |
| `dentist_items` | json (lista) | no | lo que envía el dentista |
| `substrate_color`, `work_color` | texto | no | guía de color |
| `instructions`, `observations` | texto | no | libres |
| `internal_notes` | texto | no | solo laboratorio |
| `scan_3d_link` | texto | no | solo `https`, hasta 2048 |
| `status` | enum `order_status` | sí, `pendiente` | ver 9.1 (la app siempre crea `en_revision`) |
| `progress_percentage` | entero | no | 0 a 100 |
| `estimated_value` | decimal(10,2) | no | el precio de la orden; vacío = «sin precio» |
| `final_value` | decimal(10,2) | no | solo se escribe por edición del laboratorio; uso no verificado |
| `total_amount` | decimal(12,2) | no | no se vio quién lo escribe |
| `due_date` | fecha | no | entrega prometida |
| `started_at`, `completed_at` | timestamp | no | no se vio quién los escribe |
| `delivered_at` | timestamp sin zona | no | se sella una vez |
| `net_days` | entero | no | crédito de esta orden |
| `payment_due_date` | fecha | no | vencimiento de pago |
| `is_urgent` | boolean | sí, falso | |
| `urgency_percent` | decimal(5,2) | no | |
| `urgency_amount` | decimal(10,2) | no | vacío en urgentes anteriores al cálculo nuevo |
| `archived`, `archived_at` | boolean / timestamp | sí falso / no | |
| `version` | entero | sí, 1 | concurrencia |
| `deleted_at` | timestamp con zona | no | borrado lógico (tenía pagos) |
| `created_at`, `updated_at` | timestamp sin zona | sí | |

Estados (`order_status`): `pendiente` (se muestra «Aprobada»), `en_revision`, `en_proceso`, `terminada`,
`entregada`, `cancelada`.

### 6.2 Llaves dentro de los JSON
- `odontogram`, por diente: `treatments`, `material`, `replace`, `replaceCode`, `clasp`, `absent`, `ponticType`
  (`anatomico`, `reducido`, `prensado`). Dato antiguo posible: el diente es directamente una lista de tratamientos.
- `work_details`: `bridges[{teeth, material}]`, `extras[{code, qty}]`, `lineDiscounts[{workType, code, teeth,
  discountPct | discountAmount, label}]`, `priceAdjustments[{workType, code, teeth, amount, reason, label}]`,
  `subtype`, `arcada` (`maxilar`, `mandibular`, `ambas`), `baseMaterial`, `baseMaterialLower`, `toothShade`,
  `gumShade`, `majorConnector`, `majorConnectorLower`, `terminationLine`, `folio`, `dueTime`, `manualPrice`,
  `calendarRequestedDueDate`. La base no valida nada y sobreviven llaves no declaradas.

### 6.3 Tablas ligadas

| Tabla | Columnas | Llaves y unicidad |
|---|---|---|
| `order_station_events` | `id`, `order_id`, `station_id`, `entered_at` (obl.), `completed_at`, `completed_by`, `is_rework` (obl.) | FK orden (cascada), estación (restringe), usuario (vacía) |
| `order_tests` | `id`, `order_id`, `seq`, `name`, `status` (obl.; `pendiente`, `completada`, `requiere_ajuste`, `enviada`), `catalog_code`, `completed_at`, `attempt` (obl.), `rejected_at`, `rejection_note`, fechas | único (`order_id`, `seq`); FK orden (cascada) |
| `order_files` | `id`, `order_id`, `file_name`, `file_type`, `mime_type`, `file_size`, `file_url` (obl.), `thumbnail_path`, `uploaded_by_id`, `description`, `created_at`, `deleted_at` | FK orden (cascada), usuario |
| `payments` (frontera) | `id`, `order_id`, `amount` decimal(12,2) (obl.), `paid_at`, `method` (`cash`, `transfer`, `card`), `notes`, `created_at` | FK orden (cascada) |
| `audit_logs` | `id`, `user_id`, `user_email`, `action`, `entity`, `entity_id`, `laboratory_id`, `changes` json, `metadata` json, `ip_address`, `user_agent`, `created_at` | sin FK a la orden |
| `messages` (frontera) | `order_id`, `sender_id`, `read_at` y otras no minadas | FK orden (cascada) |

Del laboratorio: `order_number_seq` (obl., entero) y en `settings`: `timezone`, `orderLabel`, `workflowMode`
(`taller`, `serie`), `customFolioEnabled`, `defaultNetDays`, `noShadeCodes`, `shadeRequiredCodes`,
`capacityPlanning` (`enabled`, `shareWithDentists`, `weekMinutes`, `exceptions`, `minutesByWork`).
Del vínculo dentista-laboratorio (`doctor_laboratories`, llave doble): `net_days`, `discount_percentage` (entero),
`segment_id`. Precios: `services_catalog` (único laboratorio + código + tipo) y
`services_catalog_segment_prices` (único concepto + segmento).

Eventos de bitácora de órdenes (`audit-actions.ts`): `order.create` (y `.FAILED`, `.LOST_WRITE`), `order.update`,
`order.status_change`, `order.archive`, `order.unarchive`, `order.permanent_delete`, `order.file_upload`,
`order.file_delete`, `order.estimated_value_overridden`, `_recomputed`, `_manual`, `order.urgency_percent_set`,
`order.price_adjustment`.

### 6.4 Trampas para la migración
- El **motivo de cancelación** vive solo en `audit_logs.metadata`; si no se migra la bitácora, se pierde.
- Los números de orden se **renumeraron** por laboratorio (migración 0013): documentos antiguos pueden traer otro.
- El historial detallado existe desde 2026-10-08; antes solo hay eventos sueltos (`history.repository.ts:9`).
- Hay urgentes sin `urgency_amount`: no se sabe si su importe ya incluye la urgencia.
- Hay filas con `deleted_at` (ocultas, con pagos) que no deben reaparecer como activas.
- Órdenes sin dentista, sin importe o sin fecha son válidas en el origen.

## 7. Errores y huecos de seguridad de Web-LABDEN (para no heredar)

| ID | Evidencia | Caso concreto (entrada → daño) |
|---|---|---|
| RIE-01 | `service.ts:1771-1825` | Orden en serie **En revisión**: un usuario con permiso de cambiar estado «completa estación» → pasa a En proceso, o a Entregada si era la última (se sella entrega y cobro y se avisa al dentista). Salta aprobación y Terminada. |
| RIE-02 | `service.ts:807`; `validators.ts:111` | Alta de laboratorio con `estimatedValue` «-500» o cualquier cifra → se guarda tal cual, sin evento de precio. Un texto no numérico acaba en error 500. |
| RIE-03 | `order.rules.ts:51-59`; `routes.ts:484-495`; `modules/finance/analytics.ts:56,103,146,217,270,363` | El dentista archiva su orden Entregada sin pagar → las consultas de finanzas filtran `archived=false` y deja de aparecer. |
| RIE-04 | `service.ts:1512-1527`; `routes.ts:497-508` | El laboratorio archiva una orden; el dentista llama a «desarchivar» (sin regla de estado) → vuelve al tablero. |
| RIE-05 | `service.ts:969-974, 1365`; la pantalla solo ofrece editar En revisión | Orden En proceso: el dentista manda por la API `dueDate` de mañana, otro color u otro nombre de paciente → se guarda. El candado solo mira trabajo y precio. |
| RIE-06 | `dom/computeOrderCost.ts:66-115`; `repository.ts:255, 299`; `dom/balance.ts:28-32` | Precios y saldos pasan por números flotantes con redondeo manual → diferencias de centavos. |
| RIE-07 | `service.ts:1557-1605` | Administrador archiva y elimina una Entregada con importe y sin pagos → desaparece la deuda, los archivos y los mensajes; queda solo el evento. |
| RIE-08 | `service.ts:1036, 1693`; `repository.ts:315-353`; `middleware.ts:260` | Sesión de superadmin (sin segundo factor, R2) → lista órdenes de todos, edita canceladas y entregadas y cambia cualquier estado a cualquier otro, sin motivo. |
| RIE-09 | `validators.ts:24`; `repository.ts:153-164` | Buscar un paciente → su nombre queda en la URL y potencialmente en registros de acceso. |
| RIE-10 | migración `0042`; `schema.ts:365-620` (riesgos R1 y R8 transversales) | Una consulta que olvide el filtro → la base entrega órdenes de otro laboratorio. |
| RIE-11 | `routes.ts:92-123, 383-396`; `service.ts:839` | La base de bitácora falla tras el alta → orden sin evento de creación; el historial la atribuye a «sistema». |
| RIE-12 | `validators.ts:223`; `repository.ts:44-67` | Un guardado sin `expectedVersion` (es opcional) sobre una orden cambiada → pisa los cambios del otro. |
| RIE-13 | `repository.ts:466-477, 537-546` | Dentista con dos laboratorios en la sesión del A → conteos, montos y órdenes con no leídos del B. Hoy el minado transversal dice que WL impone un solo laboratorio; en 2.0 (GEN-006) sí pasaría. |

### Otros defectos, menor gravedad
- `service.ts:626-633` con `order-visibility.logic.ts:21`: al dentista se le vacía la línea de tiempo pero **sí
  recibe la estación actual** con su nombre.
- `validators.ts:100, 110`: edad decimal o fecha mal escrita no se validan y acaban en error 500.
- `validators.ts:144-145`: una edición parcial sin tipo de trabajo **no valida** los detalles.
- `validators.ts:210`: «valor final» acepta cualquier texto, sin bitácora propia de dinero.
- `service.ts:572-582`: el historial responde 500 si falta una variable de entorno.
- `urgency.logic.ts:38-70`: excepciones de clientes reales **escritas en el código** (datos de producción).
- `routes.ts:61-81`: cada ruta arma su respuesta de error (contrario a `estilo.md`, regla 10).

## 8. Sugerencias para 2.0 (propuestas del agente, **no decisiones**)

1. Una sola máquina de estados en el servidor por la que pasen también las estaciones; sin aprobación no hay
   producción. Definir qué retrocesos existen, con permiso y motivo.
2. El importe **siempre** lo calcula el servidor; el precio manual es una operación aparte, con permiso, motivo y
   evento. Aritmética decimal o en centavos enteros.
3. Separar «archivar» (vista de cada quien) de cualquier efecto en cuentas por cobrar.
4. Ninguna orden con entrega, importe o pagos se borra: se cancela o anula dejando rastro.
5. Candado del dentista por **lista permitida** de campos según estado, no por lista de prohibidos.
6. Versión obligatoria en toda escritura; folio con contador por laboratorio creado en la misma transacción.
7. Guardar el motivo de cancelación en la propia orden además de la bitácora.
8. Renglones de la orden en tabla (diente, concepto, cantidad, precio aplicado) en vez de JSON libre, para congelar
   el precio por renglón y poder auditar.
9. Buscar pacientes sin poner el texto en la URL (GEN-130).
10. Decidir con David o el cliente: repeticiones y garantías, fecha prometida contra capacidad, quién cancela en
    cada estado, y si la orden capturada por el laboratorio necesita revisión.

## 9. Respuestas a las preguntas

### 9.1 Estados y transiciones

| De | A | Quién | Condiciones |
|---|---|---|---|
| (alta) | En revisión | dentista, o laboratorio con `orders.create` | siempre |
| En revisión | Aprobada | laboratorio con `orders.change_status` o `orders.approve_in_review` | el permiso estrecho: no archivada |
| En revisión | Cancelada | laboratorio con `orders.change_status`; dentista dueño | motivo |
| Aprobada | En proceso | laboratorio con `orders.change_status` | — |
| Aprobada | Cancelada | **solo** dentista dueño | motivo |
| En proceso | Terminada | laboratorio con `orders.change_status` | — |
| Terminada | Entregada | laboratorio con `orders.change_status` | sella entrega y vencimiento |
| cualquiera | cualquiera | superadmin | sin regla; motivo si cancela |
| no final, con estación | En proceso | laboratorio con `orders.change_status` | avanzar, devolver o completar estación |
| no final, en la última estación | Entregada | idem | completar estación |

- **Retroceder:** por la vía normal, no. Por excepción sí: el superadmin a cualquier estado, y «devolver
  estación» regresa una Terminada a En proceso (`service.ts:1842`, `repository.ts:942`).
- En proceso y Terminada **no se pueden cancelar** por nadie del laboratorio ni el dentista.

### 9.2 Quién crea y diferencias

| | Dentista | Laboratorio |
|---|---|---|
| Estado inicial | En revisión | En revisión (también) |
| Aprueba | — | quien tenga cambiar estado o aprobar (puede ser la misma persona que la capturó) |
| Dentista de la orden | él | opcional |
| Precio | servidor | navegador si tiene permiso de precio y es `fija`, `removible` o `implanto`; si no, servidor |
| Descuentos, ajustes, días de crédito | se descartan | solo con permiso de precio |
| Técnico | automático | elegible o automático |
| Fecha | queda además como «fecha solicitada» | fecha a secas |

### 9.3 Obligatorios y datos del paciente
Ver MIN-ORD-005 a 010. Del paciente solo: nombre (un campo libre), edad y género opcionales. Más datos pueden
ir en instrucciones, observaciones, archivos y mensajes (no minado).

### 9.4 Piezas, puentes y varios productos
Odontograma JSON por número FDI (permanentes; no hay temporales en la lista válida según el validador; **duda**
si el catálogo `ALL_TEETH` incluye más). Puentes aparte, como listas de dientes. **Una orden = un tipo de trabajo**
con muchos dientes, tratamientos y «extras». Dos tipos distintos = un caso de dos órdenes (solo fija + removible).
No hay renglones en tabla.

### 9.5 Folio
Entero consecutivo por laboratorio, único por laboratorio, no se reutiliza. Folio propio opcional, repetible.

### 9.6 Precio
Se calcula al crear y al cambiar el trabajo. Orden del cálculo en el motor de fija: líneas (precio del segmento
o de lista), descuento y ajuste por línea, descuento general del cliente, urgencia. Se congela al guardar
(MIN-ORD-033). «Entregada sin precio»: orden entregada con `estimated_value` vacío (nadie puso precio de
catálogo ni manual); no aparece en cuentas por cobrar y admite precio una vez (MIN-ORD-034). El segmento solo
aplica si está activo y es del laboratorio. El descuento es un entero por vínculo dentista-laboratorio; sin
dentista, precio de lista y sin descuento.

### 9.7 Qué se edita y quién

| Quién | Estados | Puede |
|---|---|---|
| Administrador, Gerente | todo menos finales | todo menos tipo de trabajo y cambio de dentista |
| Producción (`manage_orders`) | no finales | paciente, instrucciones, observaciones, fecha, hora, colores, folio, escaneo, avance, técnico |
| Recepción | En revisión y Aprobada | el trabajo (recalcula precio); no precio manual, urgencia, dentista, técnico, avance ni notas |
| Contabilidad | cualquiera salvo Cancelada | solo fecha compromiso de pago |
| Recepción y aprobación, Ver finanzas | — | no editan |
| Dentista | no finales (la pantalla solo En revisión) | paciente, notas, colores, fecha, urgencia; trabajo solo En revisión |
| Superadmin | todos | todo, incluido corregir dentista |
| Entregada | — | fecha de pago; precio una vez |

Concurrencia: versión opcional (MIN-ORD-030, RIE-12); estado y estaciones condicionados a lo leído.

### 9.8 Cancelación
Ver 9.1 y MIN-ORD-022/023. Efectos: deja de sumar dinero, avance 0, motivo en bitácora; no libera técnico ni
estación (no se vio código que lo haga). No se avisa por correo (solo aprobada y entregada). No se puede deshacer.

### 9.9 Correcciones, repeticiones y garantías
**No existen como concepto**: no hay orden de repetición ni de garantía ni campo que ligue con la original (búsqueda
en esquema y módulo). Lo más cercano: devolver estación (`is_rework`), prueba rechazada con nuevo intento (no
minado), corrección de dentista por Soporte y ajustes de precio.

### 9.10 Fecha, capacidad, días hábiles y urgencias
Ver MIN-ORD-036 y 038 a 040. No hay tope diario que bloquee ni festivos como tales: se capturan como excepciones
con 0 minutos. La urgencia no cambia la fecha ni la prioridad en el calendario.

### 9.11 «Bloqueo por dentista»
Es un candado sobre **quién es el dentista de una orden** (MIN-ORD-027): impide reasignarla o dejarla sin dentista.
**No** es un bloqueo comercial: en órdenes no se vio nada que impida crear órdenes a un dentista por adeudo o
suspensión. **Duda:** si eso existe en la gestión de dentistas o finanzas (no minado).

### 9.12 Qué ve el dentista
Ve sus órdenes, importes, descuentos, montos de ajustes, pagado y vencimiento; instrucciones, observaciones,
paciente y estado; historial recortado (MIN-ORD-046). No ve notas internas, valor final, línea de tiempo de
estaciones ni motivos de ajuste. Sí recibe la estación actual (defecto de §7).

### 9.13 Historial
MIN-ORD-045 y 046; lista de eventos en 6.3.

### 9.14 Borrado
Sí se borra: MIN-ORD-048, y al purgar un laboratorio completo.

## 10. Buenas prácticas genéricas de LID

Anonimizadas, de su spec de órdenes. Son ideas, no reglas para 2.0 (no se verificó su código). Cada una cita la
línea de `specs/13-ordenes/spec.md` del repo LID (rama `dev`, `6cf92988`) de donde sale.

- Estado general **derivado** de hechos (revisión, producción, entrega, cancelación), no un campo que alguien pisa
  (`:49`).
- Revisión con **devolución**: la orden devuelta se corrige y vuelve a revisión; el cliente ve un estado propio y
  comprensible, distinto de los estados internos (`:34`, `:115`).
- **Versión esperada y llave de idempotencia obligatorias** en toda escritura (`:87`).
- Historial y versiones **de solo anexar** (`:55`, `:93`).
- Cancelar exige motivo, se prohíbe tras Terminada y libera lo que dependía (reservas, unidades) (`:35`, `:36`,
  `:70`).
- La base también impide una cancelación prohibida (`:95`).
- Importes y datos de pacientes con permisos propios, también en exportaciones (`:53`, `:86`).
- Un concepto sin precio deja la cotización sin total, y el rechazo dice quién puede resolverlo (`:58`, `:104`).
- Fecha propuesta separada de la fecha comprometida, con historial de cambios y motivo (`:99`).
- Orden cerrada: no admite notas ni archivos nuevos; sigue legible (`:109`).
- Lista de órdenes «sin avance» y conteo de días de atraso (`:84`, `:85`).
- Respuestas en orden fijo: sin sesión, sin permiso, datos inválidos (`:112`).

## 11. Contraste: lo demás

### Solo en la SPEC
| SPEC | Qué falta en Web-LABDEN |
|---|---|
| GEN-007, 025 a 028 | clínicas: no hay orden de clínica, sucursal ni casilla de precios |
| GEN-021 | no hay cuatro ojos en ninguna acción de órdenes (quien captura puede aprobar) |
| GEN-039 | ninguna acción de órdenes pide reconfirmar identidad |
| GEN-131 | no se vio trato especial de datos de salud en órdenes (no verificado fuera del módulo) |

### Puntos que las SPEC ya aprobadas dejan a ORD
- ACC-056 (técnico con órdenes activas): en WL se rechaza quitarle acceso o se reasignan sus órdenes
  `en_revision`, `pendiente` y `en_proceso` (`repository.ts:189-199`; `MIN-ROL-013`).
- SPEC-AUDITORIA (historial de la orden): ver MIN-ORD-045 y 046.

## 12. Dudas

1. ¿Es intencional que la captura del propio laboratorio pase por «En revisión»?
2. ¿Es intencional que el laboratorio no pueda cancelar una orden Aprobada y el dentista sí?
3. ¿Saltarse aprobación y Terminada por estaciones es un caso conocido o un error?
4. ¿Para qué son `final_value`, `total_amount`, `started_at` y `completed_at`? ¿Hay datos que migrar?
5. ¿`implanto` se usa? El dentista no puede crearlo según la configuración de tipos, pero la API no se vio
   bloquearlo (`dom/work-types.data.ts:111-124`).
6. ¿El precio de removible y oclusal se multiplica por arcada? Solo se vio en un comentario; motor no leído.
7. ¿Qué pide como obligatorio la pantalla (fecha, dentista) que el servidor no exige?
8. ¿El folio propio se valida en la pantalla?
9. ¿El «bloqueo por dentista» del encargo se refería a un bloqueo por adeudo? En este módulo no existe.
