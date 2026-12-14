# Minado: catálogo de servicios y precios (CAT) — Web-LABDEN

Evidencia para que David decida. No es SPEC aprobada ni cambio de código. Todo lo minado está **«por validar»**.

## 0. Encabezado

| Repo | Referencia | Commit | Fecha del commit |
|---|---|---|---|
| Web-LABDEN (fuente principal) | `origin/main` (copia local) | `4c0a32d` | 2026-12-03 |
| Repo LID (ruta omitida), solo prácticas genéricas | `dev` local | `6cf92988` | 2026-12-12 |
| Destino (contraste) | árbol de trabajo del carril | `fb119cc` | 2026-12-13 |

- SPEC contrastada: `docs/specs/SPEC-GENERAL.md` (IDs `GEN-*`). No existe SPEC-CATALOGO.
- Todo se leyó con `git show`, `git grep` y `git ls-tree`; no se tocó el árbol de trabajo de esos repos.
- Abreviaturas: `API` = `apps/api/src`; `APP` = `apps/app/src`; `SH` = `packages/shared/src`;
  `CAT/` = `API/modules/catalog`; `ORD/` = `API/modules/orders`.

**Leído (entero o por tramos):** `CAT/routes.ts`, `CAT/repository.ts`, `CAT/bulk.logic.ts`, `CAT/seed.ts`;
semillas `*-catalog.data.ts` (solo estructura); `SH/schema.ts` (tablas del módulo); `SH/domain/catalog/*`;
`SH/domain/orders/{computeOrderCost,computeRemovibleCost,work-types.data,urgency,capacity-planning}.ts`;
`SH/domain/permissions/capabilities.ts`; `ORD/{segment-price,price-freeze,price-map-access,delivered-unpriced}.logic.ts`;
`ORD/{repository,service,routes,validators,recompute}.ts` (tramos); `API/modules/{users,labs,auth}/routes.ts` (tramos);
`API/lib/middleware.ts` (tramos); migraciones `0042` y referencias en `0000`–`0024`;
`APP/lib/catalog-upload/*`, `APP/lib/catalog-wizard/*`, `APP/components/settings/{CatalogSettings,
AddCatalogItemModal,SegmentPricesEditor,CatalogUpload,SegmentsManager}.tsx` (tramos).

**Pendiente de minar (se superó el tope de 15 archivos por capacidad):**
- Ninguna prueba se leyó: donde se cita una, solo consta que el archivo existe.
- `CatalogWizard.tsx`, `catalog-wizard/questions.ts`, `CatalogSetupCard.tsx`, resto de `parseWorkbook.ts`.
- `work-fingerprint.ts` (qué cuenta como «cambió el trabajo»), `work-details.ts` (descuentos y ajustes por línea).
- Pantallas de alta y detalle de orden; hooks `use*Catalog` (solo tramos).
- `apps/Chat_context/*.md` (catálogo, segmentos), `ops/plans/MANUAL-PRICE-FINAL-TOTAL-20261104.md`,
  `scripts/backfill-*catalog*.ts`, `services/lab-deletion.ts`.

**Archivos saltados por sensibles:** no se abrió ningún `.env`, credencial, respaldo ni volcado. Hay comentarios
que remiten a `ops/incidents/*`; no se abrieron. Aviso: una búsqueda en `specs/` del repo LID devolvió líneas de
`specs/00-trazabilidad-laboratorio/` con contenido de su cliente; no se usó ni se copió nada de eso aquí.

## 1. Resumen de auditoría

| Resultado | Cuántos |
|---|---|
| Coincide | 4 |
| Difiere | 5 |
| Solo en el código | 36 (todos los `MIN-CAT`, sin SPEC de catálogo que los recoja) |
| Solo en la SPEC | 3 |
| Riesgos | 10 |

**Coincide**
- `GEN-003`: el laboratorio sale de la sesión en las rutas de catálogo (`CAT/routes.ts:95-549`).
- `GEN-004`: un concepto o segmento ajeno responde 404 en editar, borrar y uso
  (`CAT/routes.ts:158-236`, `391-460`). Excepción menor en la duda D9.
- `GEN-017` / `GEN-141`: ver importes es permiso aparte (`orders.view_prices`) en lista de catálogo, precios por
  segmento y mapa de precios (`CAT/routes.ts:246`, `334`; `ORD/routes.ts:305-312`).
- `GEN-024`: el dentista ve precios (`ORD/order-access.ts:92-104`); ver además riesgo R7.

**Solo en la SPEC**
- `GEN-021` (cuatro ojos configurable): los cambios de precio no tienen aprobación.
- `GEN-028` (la clínica decide si su gente ve precios): no existe en el código leído.
- `GEN-007` (cliente «clínica»): precio, segmento y descuento cuelgan solo del dentista.

## 2. Riesgos

| # | Dónde | Entrada → daño |
|---|---|---|
| R1 | `ORD/service.ts:776-808`; `ORD/validators.ts:111` | Personal con `orders.edit_pricing` crea una orden fija, removible o implanto y el navegador manda `estimatedValue` cualquiera → se guarda tal cual, sin comparar con el catálogo, sin marca de precio manual y sin bitácora. El validador solo pide texto (no se vio revisión de signo ni de formato; la tabla no tiene `CHECK`). |
| R2 | `CAT/routes.ts` (ninguna llamada a bitácora); `SH/schema.ts:534-576` | Alguien cambia el precio base, un precio por segmento o sube un archivo → no queda quién, cuándo ni el valor anterior. No hay historial de precios. |
| R3 | `ORD/recompute.ts:65`; `computeOrderCost.ts:206-208`, `224-228` | Orden con dos conceptos y uno sin precio → se guarda la suma solo del que tiene precio, como si fuera el total. El sin precio queda en una lista informativa. |
| R4 | `APP/components/settings/SegmentPricesEditor.tsx:44-48` | El usuario borra el precio de un segmento y guarda → la pantalla no manda la celda vacía, dice «Precios guardados» y el precio viejo se sigue cobrando. |
| R5 | `packages/shared/drizzle/0042_public_schema_rls_hardening.sql:40-63` | La política del rol de la app es «todo permitido» (`USING (true)`) → un filtro olvidado en código expone catálogo y precios de otro laboratorio. |
| R6 | `SH/schema.ts:565-576` | `services_catalog_segment_prices` no tiene columna de laboratorio ni llave compuesta → la base admite ligar un concepto de un laboratorio con un segmento de otro; solo lo impide el código. |
| R7 | `CAT/routes.ts:300-337` | Un dentista pide `GET /catalog` → recibe el precio **base** de todos los conceptos, también desactivados, aunque a él le toque precio de segmento. |
| R8 | `CAT/repository.ts:255`, `311`; `computeOrderCost.ts:66`, `91`, `114` | Precios `numeric` se convierten a coma flotante para multiplicar, descontar y redondear (la urgencia sí usa centavos enteros) → posible diferencia de un centavo en casos límite. No se reprodujo un caso. |
| R9 | `APP/lib/catalog-upload/normalize.ts:38` | Celda «800 a 900» o «2 x 500» → se quitan las letras y se juntan las cifras (800900.00; 2500.00). La vista previa lo muestra, pero nada lo rechaza. |
| R10 | `ORD/service.ts:112-146`, `238-243` | El laboratorio desactiva **todos** los ganchos, repuestos, materiales o tratamientos de una categoría → la validación cae a la lista de fábrica y vuelve a aceptar lo desactivado (y, sin precio en catálogo, no lo cobra). |

## 3. Discrepancias SPEC–código (para David)

Salidas posibles en cada fila: **(a)** prevalece la SPEC · **(b)** prevalece el código y se actualiza la SPEC ·
**(c)** manda el cliente (fila en `docs/PREGUNTAS-CLIENTE.md`).

| # | SPEC | Lo que dice | Lo que hace Web-LABDEN | Evidencia |
|---|---|---|---|---|
| 1 | `GEN-002`, `GEN-101` | Cada dato pertenece a un laboratorio y lo guarda él mismo. | `services_catalog.laboratory_id` admite vacío; precios por segmento sin columna de laboratorio. | `SH/schema.ts:536`, `565-576` |
| 2 | `GEN-100` | La base impide ver datos de otro laboratorio. | Solo filtra el código; la política de la base permite todo al rol de la app. | `drizzle/0042:40-63` |
| 3 | `GEN-140` | Sin coma flotante; los importes los decide el servidor. | Cálculo en flotante; en el alta, el laboratorio con permiso de precio manda el importe. | R1, R8 |
| 4 | `GEN-120`, `GEN-122` | Toda acción de dinero queda en bitácora; si no se guarda, no se hace. | Cambiar precios no deja bitácora. **Duda:** si cambiar un precio es «acción de dinero» para la SPEC. | R2 |
| 5 | `GEN-015` | Toda operación declara su permiso o se niega. | `GET /catalog`, `GET /catalog/segments` y `GET /:id/segment-prices` no declaran capacidad con `requirePermission`. | `CAT/routes.ts:95`, `240`, `300` |

## 4. Lo que Web-LABDEN hace (todo «por validar»)

Formato: **ID** · regla · dónde · prueba (archivo que existe; no leído). «E:» es el escenario.

### 4.1 Estructura del concepto (entidad: concepto de catálogo)

- **MIN-CAT-001** (invariante) Un concepto tiene laboratorio, código, nombre y tipo de trabajo; categoría,
  descripción y precio son opcionales; además activo y orden. `SH/schema.ts:534-549`.
- **MIN-CAT-002** (invariante) El código es único por laboratorio + código + tipo de trabajo (la categoría no
  cuenta). `SH/schema.ts:548`; `CAT/routes.ts:360-373`.
- **MIN-CAT-003** (invariante) Tipos de trabajo: `fija`, `removible`, `ortodoncia`, `implanto`, `oclusal`.
  «Servicios» no es tipo: es la vista de `fija` + categoría `extra`; «reparaciones» es `removible` + `extra`;
  las pruebas son la categoría `prueba`. `SH/constants.ts:67`; `CatalogSettings.tsx:23-46`.
- **MIN-CAT-004** (invariante) Categorías que ofrece el alta manual: fija (`tratamiento`, `material`, `elemento`,
  `extra`); removible (`subtipo`, `material`, `conector`, `gancho`, `color_diente`, `color_encia`, `repuesto`,
  `extra`); ortodoncia (`extra`); implanto (`prueba`, pestaña oculta); oclusal (`material`, `extra`).
  El servidor acepta cualquier texto como categoría. `CatalogSettings.tsx:35`, `51-57`; `CAT/routes.ts:40`, `50`.
- **MIN-CAT-005** (invariante) `elemento`, `color_diente` y `color_encia` son atributos sin precio: la pantalla
  oculta el campo; el servidor no lo impide. `CatalogSettings.tsx:65-66`, `196`.
- **MIN-CAT-006** (requisito) CUANDO se da de alta a mano ENTONCES la pantalla exige código y nombre; el precio,
  si se escribe, no negativo. E: nombre vacío → no se envía. `AddCatalogItemModal.tsx:61-73`.
- **MIN-CAT-007** (requisito) CUANDO el código o el nombre traen espacios Unicode o de ancho cero en los extremos
  ENTONCES se recortan y normalizan; vacío tras recortar → 400. E: código «A1 » con «A1» existente → 409.
  `SH/domain/catalog/normalize.ts:30-49`; `CAT/routes.ts:34`, `353-373`. Prueba: `tests/domain/catalog-normalize`.
- **MIN-CAT-008** (requisito) CUANDO se edita un concepto ENTONCES código y tipo de trabajo no cambian; nombre,
  categoría, descripción, precio, activo y orden sí. No se exige nombre único. `CAT/routes.ts:48-55`, `391-411`.
- **MIN-CAT-009** (invariante) La unidad de cobro **no es un campo**: la decide el motor según la categoría.
  Fija: por diente (tratamiento + material se suman), puente por número de dientes, extra por cantidad.
  Removible: base por arcada, conector por prótesis (dos si el caso lleva dos arcadas con conector inferior),
  gancho y repuesto por diente, reparación por cantidad. `computeOrderCost.ts:135-179`, `222-238`;
  `computeRemovibleCost.ts:57-79`; `catalog-wizard/diagnosis.ts:56-90`.
- **MIN-CAT-010** (requisito) CUANDO un tratamiento o material de fija se llama como algo metálico o se marca
  «solo metal» ENTONCES no pide color; las marcas viven en los ajustes del laboratorio.
  E: desmarcar uno detectado por nombre → vuelve a pedir color. `API/modules/labs/routes.ts:299-336`.

### 4.2 Precio, segmento y descuento

- **MIN-CAT-011** (invariante) El precio es `numeric(10,2)`, no negativo en la API, máximo 99,999,999.99, texto
  con hasta 2 decimales. Vacío = «sin precio»; 0 = «cuesta cero». `CAT/routes.ts:27-30`;
  `normalize.ts:107-129`; `computeOrderCost.ts:190-192`.
- **MIN-CAT-012** (invariante) No hay moneda por concepto ni impuesto. La plantilla rotula «MXN»; los ajustes
  del laboratorio tienen un campo de moneda que el precio no usa. `buildWorkbook.ts:13`; `SH/schema.ts:119`.
- **MIN-CAT-013** (requisito) CUANDO se crea un segmento ENTONCES su nombre es único entre los activos del
  laboratorio (409). E: desactivar «A» y crear otro «A» → permitido. `CAT/routes.ts:124-155`;
  `SH/schema.ts:561`.
- **MIN-CAT-014** (requisito) CUANDO el dentista tiene un segmento activo del laboratorio y el concepto tiene
  precio en ese segmento ENTONCES ese precio sustituye al base; si el segmento no tiene precio para el concepto,
  se usa el base. Un precio de segmento vale aunque no haya base.
  E: segmento sin precio para una corona → precio base. `ORD/segment-price.logic.ts:13-24`;
  `ORD/repository.ts:278-312`. Prueba: `tests/orders/segment-price.logic`.
- **MIN-CAT-015** (requisito) CUANDO el segmento está desactivado, o es de otro laboratorio, o no hay dentista
  ENTONCES se cotiza con precio base. `ORD/repository.ts:283-297`. Prueba:
  `tests-db/pricing/segment-inactive-price-map`.
- **MIN-CAT-016** (requisito) CUANDO se desactiva un segmento ENTONCES la pantalla avisa cuántos dentistas y
  órdenes abiertas toca; los importes guardados no cambian. `CAT/repository.ts:144-173`;
  `SegmentsManager.tsx:13`, `93`.
- **MIN-CAT-017** (requisito) CUANDO se borra definitivamente un segmento con dentistas o precios ENTONCES 409.
  `CAT/routes.ts:197-236`.
- **MIN-CAT-018** (requisito) CUANDO se asigna un segmento a un dentista ENTONCES debe ser del mismo laboratorio
  y activo (salvo que ya lo tenga). `users/routes.ts:425-437`, `612-634`;
  `services/user-mutation-policy.ts:44-53`.
- **MIN-CAT-019** (invariante) El descuento del dentista es un entero de 0 a 30 en pasos de 5, por laboratorio;
  descuento o segmento los fija quien tiene `dentists.pricing`. `users/users.schemas.ts:21`, `42`;
  `users/routes.ts:386-389`; `SH/schema.ts:246-259`.
- **MIN-CAT-020** (requisito) CUANDO se calcula una orden ENTONCES el orden es: precio de segmento o base ×
  cantidad → descuento de línea (porcentaje o monto) → ajuste manual de línea (suma o resta, mínimo 0) → suma →
  descuento % del dentista sobre el subtotal → urgencia % sobre el neto. Redondeo a 2 decimales en cada paso.
  `computeOrderCost.ts:86-129`, `193-250`. Prueba: `tests/orders/price-authority-baseline`.
- **MIN-CAT-021** (invariante) La urgencia no es del catálogo: es un % por orden que fija el laboratorio y se
  cobra una sola vez. `SH/schema.ts:328-339`; `SH/domain/orders/urgency.ts:1-12`.
- **MIN-CAT-022** (invariante) El «segmento por defecto» se guarda pero no interviene en el precio ni asigna
  dentistas en el código leído. `CAT/routes.ts:145`; `SH/schema.ts:555`.

### 4.3 Permisos de precio

- **MIN-CAT-023** (invariante) Cambiar catálogo y segmentos exige `lab.configure` (Administrador y Gerente).
  Ver precios exige `orders.view_prices` (Administrador, Gerente, Ver finanzas, Recepción, Recepción y
  aprobación, Contabilidad); Producción no. El dentista sí ve. `capabilities.ts:40-62`;
  `ORD/order-access.ts:92-104`.
- **MIN-CAT-024** (requisito) CUANDO quien lista el catálogo no ve precios ENTONCES recibe los conceptos con el
  precio vacío. `CAT/routes.ts:332-336`.
- **MIN-CAT-025** (requisito) CUANDO el laboratorio está en solo lectura o en modo acompañamiento ENTONCES no se
  puede cambiar el catálogo. `API/lib/middleware.ts:236-250`.

### 4.4 Baja y borrado

- **MIN-CAT-026** (requisito) CUANDO se «elimina» (borrado normal) ENTONCES el concepto queda inactivo; no se
  ofrece en órdenes nuevas, las que ya lo usan conservan el código y pueden editarse con su precio actual.
  E: editar una orden con un concepto desactivado → se acepta. `CAT/routes.ts:414-433`;
  `ORD/service.ts:102-103`; `ORD/repository.ts:236-259`. Prueba:
  `tests-db/pricing/edit-order-deactivated-concept`.
- **MIN-CAT-027** (requisito) CUANDO se pide borrado permanente y alguna orden no eliminada (archivadas
  incluidas) o prueba usa el código ENTONCES 409; si no, se borra (en cascada sus precios por segmento).
  E: código usado en una orden de otro tipo de trabajo → también bloquea. `CAT/repository.ts:40-96`, `106-133`.
  Prueba: `tests-db/catalog/catalog-delete-usage-lock`.

### 4.5 Precio de la orden y «congelado»

- **MIN-CAT-028** (invariante) La orden guarda **solo el total** (`estimated_value`) y el monto de urgencia; no
  guarda precios unitarios ni lista usada. `SH/schema.ts:319-339`.
- **MIN-CAT-029** (requisito) «Congelado»: CUANDO cambian precios, segmentos o descuentos ENTONCES ninguna orden
  guardada cambia. CUANDO se edita una orden y **cambia el trabajo** ENTONCES se recalcula **entera** con el
  catálogo, segmento y descuento de ese momento (no solo lo agregado). Sin cambio de trabajo se conserva.
  E: cambiar notas tras subir precios → mismo importe; agregar un diente → todo a precios nuevos.
  `ORD/price-freeze.logic.ts:6-31`, `162-189`; `ORD/service.ts:1212-1225`. Prueba: `tests-db/pricing/edit-freeze`.
- **MIN-CAT-030** (requisito) CUANDO la orden es `oclusal` u `ortodoncia` ENTONCES el precio lo pone el servidor
  para todos; no hay precio manual del total. `work-types.data.ts:96-102`, `133-136`; `ORD/service.ts:776-792`.
- **MIN-CAT-031** (requisito) CUANDO el laboratorio con permiso escribe precio manual **al editar** una orden
  (fija, removible, implanto) ENTONCES es el total final, retira la urgencia y queda en la bitácora de la orden.
  En el alta no: el importe que manda el navegador se guarda sin esa marca ni ese rastro (R1).
  `ORD/price-freeze.logic.ts:141-160`.
- **MIN-CAT-032** (requisito) CUANDO el dentista, o personal sin permiso de precio, crea la orden ENTONCES el
  servidor calcula con el catálogo y descarta descuentos y ajustes de línea que manden.
  `ORD/service.ts:661-662`, `776-805`. Una orden entregada sin importe admite precio una vez
  (`ORD/delivered-unpriced.logic.ts:6-23`).

### 4.6 Carga masiva, asistente, fábrica y pruebas

- **MIN-CAT-033** (requisito) CUANDO se sube el archivo ENTONCES: el navegador lee `.xlsx`, `.xls` o `.numbers`,
  muestra vista previa y manda hasta 200 filas (512 kB); el servidor empareja por código y luego por nombre,
  **agrega o cambia solo el precio** (nunca borra, desactiva, renombra ni reactiva) y escribe lo válido en una
  transacción; cada fila mala se devuelve con su motivo y no frena a las demás.
  E: dos filas del mismo concepto con precios distintos → se rechazan ambas; nombre ambiguo → rechazada;
  catálogo cambiado desde la vista previa → rechazada. `CatalogUpload.tsx:128`, `152`;
  `SH/domain/catalog/upload.ts:20-50`, `252-394`; `CAT/routes.ts:62-71`, `466-549`.
  Prueba: `tests/domain/catalog-upload`. No carga precios por segmento.
- **MIN-CAT-034** (requisito) CUANDO el laboratorio usa el asistente ENTONCES responde qué hace y cómo cobra
  (fija: por producto terminado trabajo × material, aditivo o por material; removible: por prótesis o por piezas)
  y se descarga un archivo con la columna de precio vacía. El estado «no volver a mostrar» se guarda solo en el
  navegador. `catalog-wizard/diagnosis.ts:40-90`; `buildWorkbook.ts:11-13`; `wizardState.ts:1-9`.
- **MIN-CAT-035** (requisito) CUANDO nace un laboratorio (registro o alta del operador) ENTONCES recibe conceptos
  **sin precio**, salvo cinco tratamientos de fija en 0.00. Trae: fija (`tratamiento`, `material`, `elemento`,
  `extra`), removible (ocho categorías), oclusal (`material`, `extra`) y pruebas; **ortodoncia no trae nada**.
  La siembra no duplica; si falla, el alta sigue y solo queda un registro de error.
  `CAT/seed.ts:12-102`; `auth/routes.ts:343-347`; `labs/routes.ts:505-507`.
- **MIN-CAT-036** (requisito) Catálogo de pruebas (try-in): conceptos de categoría `prueba` por tipo de trabajo,
  en secuencia (`sort_order`), sin precio; no se ligan a un producto concreto. CUANDO una prueba de orden trae
  código ENTONCES debe ser una prueba activa del mismo tipo; sin código se acepta texto libre.
  `CAT/seed.ts:44-60`; `pruebas-catalog.data.ts:12-35`; `ORD/order-tests.service.ts:35-55`; `SH/schema.ts:591-607`.

### 4.7 Tiempos, estaciones y rutas

El catálogo **no define** días de entrega, estaciones ni rutas (no hay columnas: `SH/schema.ts:534-549`). Lo único
cercano son los **minutos por concepto** (`tipo:código`) en los ajustes del laboratorio, para el calendario de
carga; no calculan la fecha compromiso. `capacity-planning.ts:71-113`; `labs/routes.ts:277-297`. Ya recogido en
`transversal-web-labden-2026-12-10.md` (bloque de capacidad); no se repite como requisito.

## 5. Errores y huecos de Web-LABDEN (para no heredar)

Además de R1–R10:

| # | Dónde | Caso concreto |
|---|---|---|
| E1 | `CAT/routes.ts:285-292` | Guardar varios precios de segmento sin transacción: si falla el segundo, el primero ya quedó. |
| E2 | `CAT/routes.ts:319` | La lista corta en 500 filas sin avisar; los conceptos de más no se ven. |
| E3 | `CAT/routes.ts:307` | `work_type` de la URL sin validar: un valor desconocido llega a la base (error de enum, no 400). |
| E4 | `CAT/routes.ts:158-173` | Renombrar o reactivar un segmento con un nombre activo ya usado no atrapa la violación de unicidad (a diferencia del alta). Respuesta final sin verificar. |
| E5 | `CAT/repository.ts:91-97` | Borrado permanente no atómico: una orden guardada entre el conteo y el borrado queda con un código inexistente (lo reconoce el propio comentario). |
| E6 | `CAT/repository.ts:40-89` | «En uso» se decide buscando el código como texto dentro de datos sueltos de la orden (sin llave foránea): la orden apunta al catálogo por cadena, no por id. |
| E7 | `services/lab-export.ts:147-207`, `250` | La exportación del laboratorio trae conceptos y segmentos pero **no los precios por segmento** (importante para migrar). |
| E8 | `auth/routes.ts:343-347` | Si la siembra falla, el laboratorio nace con catálogo incompleto y nadie se entera salvo en el registro. |
| E9 | `CatalogUpload.tsx:129-131`; `CAT/routes.ts:67` | Alta por archivo sin categoría: la pantalla lo frena, el servidor la acepta vacía y el concepto no aparece al capturar. |

## 6. Tablas y campos (sin datos)

`?` = admite vacío. Todos los `id` son `varchar` con UUID por defecto.

### `services_catalog`
| Columna | Tipo | Obligatoria / defecto | Claves |
|---|---|---|---|
| `id` | varchar | sí | PK |
| `laboratory_id` | varchar | **no** | FK `laboratories.id`, sin cascada |
| `code` | text | sí | UNIQUE (`laboratory_id`,`code`,`work_type`) |
| `name` | text | sí | |
| `description`, `category` | text | ? | categoría es texto libre, no enum |
| `base_price` | numeric(10,2) | ? | sin `CHECK` |
| `is_active` | boolean | ? (defecto verdadero) | vacío cuenta como inactivo en la carga |
| `work_type` | enum `work_type` | sí (`fija`) | `fija`, `removible`, `ortodoncia`, `implanto`, `oclusal` |
| `sort_order` | integer | sí (0) | |
| `created_at`, `updated_at` | timestamp sin zona | sí | |

### `client_segments`
| Columna | Tipo | Obligatoria / defecto | Claves |
|---|---|---|---|
| `id` | varchar | sí | PK |
| `laboratory_id` | varchar | sí | FK `laboratories.id` (cascada) |
| `name` | text | sí | único por laboratorio entre activos (índice parcial) |
| `is_default` | boolean | sí (falso) | sin unicidad |
| `sort_order` | integer | sí (0) | |
| `is_active` | boolean | sí (verdadero) | |
| `created_at`, `updated_at` | timestamp | sí | |

### `services_catalog_segment_prices`
| Columna | Tipo | Obligatoria | Claves |
|---|---|---|---|
| `id` | varchar | sí | PK |
| `catalog_id` | varchar | sí | FK `services_catalog.id` (cascada) |
| `segment_id` | varchar | sí | FK `client_segments.id` (cascada) |
| `price` | numeric(10,2) | ? (vacío = usar base) | UNIQUE (`catalog_id`,`segment_id`) |
| `created_at`, `updated_at` | timestamp | sí | |

### Columnas relacionadas en otras tablas
| Tabla | Columna | Tipo | Nota |
|---|---|---|---|
| `doctor_laboratories` | `discount_percentage` | integer ? (0) | rango solo en la API |
| `doctor_laboratories` | `segment_id` | varchar ? | FK `client_segments.id` (al borrar, vacío) |
| `orders` | `estimated_value`, `final_value` | numeric(10,2) ? | importe guardado |
| `orders` | `total_amount` | numeric(12,2) ? | uso no minado |
| `orders` | `urgency_percent` / `urgency_amount` | numeric(5,2) ? / numeric(10,2) ? | |
| `orders` | `services`, `materials`, `odontogram`, `work_details` | json | guardan códigos del catálogo, sin FK |
| `order_tests` | `catalog_code` | text ? | sin FK; estado enum `order_test_status` |
| `laboratories` | `settings` (json) | ? | `noShadeCodes`, `shadeRequiredCodes`, `capacityPlanning.minutesByWork`, `currency` |

Todas estas tablas tienen RLS activado con una política que permite todo al rol de la app (R5).

## 7. Buenas prácticas genéricas del repo LID (ruta omitida)

Muestreo corto de migraciones y specs; no se verificó su aplicación en ejecución.

- Los precios viven en **listas de precios** por laboratorio (moneda, activa, una sola predeterminada activa por
  índice parcial) separadas del concepto. `production-board-v2/apps/api/migrations/021_clientes.sql:8-17`.
- Precio obligatorio en la fila, `numeric(14,2)` con `CHECK` no negativo; llaves foráneas **compuestas con el
  laboratorio**. `021_clientes.sql:20-26`.
- Número de revisión que solo avanza de uno en uno (concurrencia optimista) e identidad de la fila de precio
  inmutable, forzados en la base. `021_clientes.sql:18`, `28-31`.
- Retirar un precio es lógico: quién, cuándo, por qué y con qué operación; retirar no cambia el importe.
  `037_retiro_precios.sql:1-21`.
- La orden conserva **líneas de precio** (no solo el total) con el origen del precio; redondeo declarado al
  centavo, mitad hacia arriba. `specs/13-ordenes/spec.md:108`, `123`.
- Un concepto sin precio deja la cotización **sin total**, se nombra y bloquea la aprobación, diciendo quién
  puede resolverlo. `specs/13-ordenes/spec.md:58`, `62`, `104`.
- Instalación real sin datos de ejemplo; lo de fábrica es una lista corta y explícita.
  `specs/16-configuracion/spec.md:44`, `72`.

## 8. Sugerencias para 2.0 (propuesta del agente, no son decisiones)

1. `laboratorio_id` obligatorio en las tres tablas, llaves compuestas y RLS real (cumple `GEN-100`, `GEN-101`).
2. Dinero en decimal exacto o centavos de punta a punta, con `CHECK` no negativo y una sola regla de redondeo.
3. Historial de precios (quién, cuándo, antes, después, origen: pantalla o archivo); decidir si hay vigencia.
4. Guardar en la orden las líneas con precio unitario, cantidad, segmento y descuento aplicados.
5. Que la orden referencie el concepto por id, no por código en texto; así el borrado se controla con llaves.
6. Decidir qué pasa con un concepto sin precio (bloquear, avisar o total parcial) antes de construir.
7. Tipo, categoría y unidad de cobro como datos validados, no texto libre ni reglas escondidas en el motor.
8. Preguntar si al editar una orden debe repreciarse todo o solo lo que cambió (MIN-CAT-029).
9. Importación: rechazar celdas con texto ambiguo y decidir si incluye precios por segmento.

## 9. Dudas

- **D1.** ¿Los precios llevan IVA incluido o no? No hay impuesto en el código; la carga acepta «más IVA» en una
  celda y lo descarta (`normalize.ts:33-38`).
- **D2.** ¿Se necesita más de una moneda? Hay un ajuste de moneda que el precio no usa.
- **D3.** ¿Para qué sirve el segmento «por defecto»? No se vio ningún efecto (MIN-CAT-022).
- **D4.** ¿Migran los conceptos de `implanto` (pestaña oculta)? El comentario habla de filas históricas
  (`CatalogSettings.tsx:30-34`).
- **D5.** `services`, `materials` y `dentistItems` de la orden: en los tramos leídos no vi que se validen contra
  el catálogo ni contra conceptos desactivados. Falta minar `ORD/service.ts` completo.
- **D6.** `orders.final_value` y `total_amount`: no se determinó quién los escribe.
- **D7.** Vigencia o programación de precios: no existe en el código; ¿el cliente la necesita?
- **D8.** ¿Impuestos o datos fiscales por concepto (claves para facturar)? No existen.
- **D9.** Guardar precios con un segmento ajeno o inexistente responde 400 y no 404
  (`CAT/routes.ts:277-283`); no revela existencia, pero difiere de la letra de `GEN-004`.
- **D10.** ¿Precios por clínica? `GEN-007` introduce clínicas; hoy segmento y descuento son del dentista.
- **D11.** `GEN-104` (prueba de «otro laboratorio recibe no encontrado»): no se leyeron las pruebas.
