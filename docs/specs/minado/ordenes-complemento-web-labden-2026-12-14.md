# Minado complementario: órdenes de trabajo (ORD) — Web-LABDEN

**Evidencia para que David decida. No es SPEC aprobada ni cambio de código. Todo lo minado está «por validar».**
Complementa `ordenes-web-labden-2026-12-13.md` (en adelante «el primer informe») y `catalogo-web-labden-2026-12-13.md`.
Cubre lo que el primer informe dejó como «pendiente de minar». No repite lo ya dicho: cuando amplía algo, cita su MIN-ORD,
MIN-CAT o MIN-ROL.

## 1. Encabezado

| Repo | Referencia | Commit | Fecha del commit |
|---|---|---|---|
| Web-LABDEN (WL) | `origin/main` | `4c0a32d` | 2026-12-03 |
| Destino (contraste) | worktree del carril B, rama `documenta/carril-…` | `a8ef17d` | 2026-12-14 |

- **Fecha del informe:** 2026-12-14. **Autorización:** David, 2026-12-13 (minado de WL para clientes, catálogo y órdenes).
- **SPEC contrastada:** `docs/specs/SPEC-GENERAL.md` 0.1 (no existe SPEC-ORDENES). También `SPEC-ACCESO.md` (solo ACC-056).
- **Cómo se leyó:** todo desde Git (`show`, `grep`, `ls-tree`) sobre `origin/main`. No se leyó la carpeta de trabajo de WL,
  no se hizo checkout, fetch ni ningún comando que escriba. No se abrió ningún otro repositorio.
- **Archivos sensibles saltados:** uno, `scripts/backfill-order-tests-from-jsonb.ts`, por ser un script de datos (solo
  se anota que existe). No se abrió `.env`, respaldos, volcados ni datos de clientes.
- **Aviso de lenguaje:** los comentarios de código de WL traen referencias a laboratorios y casos reales (por ejemplo,
  en `work-details.ts`, `work-types.data.ts` y `order-tests.service`). Se leyeron como código y no se copian aquí.
- **Tope de archivos:** se leyeron unos 40 (algunos solo en parte), por encima del tope de unos 30. Se declara.
  Las pruebas automáticas no se leyeron: donde se nombra una prueba, **no está verificada**.
- **No se copió código, datos ni credenciales.** Cada regla va en lenguaje llano con `archivo:línea`.

### Abreviaturas de rutas
`orders/` = `apps/api/src/modules/orders/` · `dom/` = `packages/shared/src/domain/orders/` · `app/` = `apps/app/src/`

### Archivos leídos (Web-LABDEN, `origin/main`)
- Pruebas: `orders/order-tests.routes.ts`, `.validators.ts`, `.service.ts`, `.build.ts`, `.repository.ts`;
  `dom/order-tests.ts`; `app/lib/hooks/useOrderTests.ts`; `schema.ts` (enum y tabla `order_tests`);
  `OrderDetailModal.tsx` (solo la sección de pruebas); `notifications.service.ts` (solo `notifyTestSent`);
  `middleware.ts` (solo `requirePermission`); `catalog/repository.ts` (solo el conteo de uso).
- Precio: `dom/computeRemovibleCost.ts`, `dom/computeOrderCost.ts` (de la línea 55 a la 251), `dom/work-types.data.ts`,
  `dom/work-types.ts`, `dom/work-details.ts`, `orders/recompute.ts`, `orders/segment-price.logic.ts`,
  `orders/removible-validation.ts`, `orders/repository.ts` (mapas de precio y descuento, filtros, lista, búsqueda),
  `orders/service.ts` (validaciones, alta, técnico y edición, en partes).
- Listas: `packages/shared/src/constants.ts`, `dom/order.constants.ts`, `dom/order-history.ts` (partes),
  `dom/shade-guides.ts` (hasta la línea 140), `dom/odontogram.ts`, `orders/validators.ts` (partes),
  `app/lib/hooks/useFijaCatalog.ts` (parte), `domain/permissions/capabilities.ts` (parte).
- Técnico: `services/technician-eligibility.ts`, `services/technician-assignment.ts`, `services/least-loaded.ts`,
  `modules/users/deactivation.service.ts`, `app/lib/eligibleTechnicians.ts`.
- Pantallas y lista: `app/lib/orders/useOrderDraft.ts`, `app/app/lab/orders/new/page.tsx` y `app/app/doctor/orders/new/page.tsx`
  (validaciones y alta, en partes), `dom/order-search.ts`.

### Pendiente de minar
| Tema | Ruta | Por qué importa |
|---|---|---|
| Resto de guías de color | `dom/shade-guides.ts` desde la línea 140 (`orderNeedsShade`); `ops/plans/SHADE-GUIDES-20261106.md` | Regla exacta de «sin color» |
| Carga activa del técnico | `orders/repository.ts` `getActiveLoadByTechnician` (cerca de la línea 663) | Qué cuenta como «activa» (solo se vio el comentario) |
| Quitar permisos a un técnico | `modules/users/routes.ts:655-663` | Amplía MIN-ROL-013 (aquí solo se leyó la baja) |
| Respaldo de pruebas desde JSON | `scripts/backfill-order-tests-from-jsonb.ts` | Indica que las pruebas vivieron en un JSON; ver duda D-C |
| Pantallas de edición | `app/app/lab/orders/[id]/edit`, `app/app/doctor/orders/[id]/edit` | Validaciones solo de pantalla al editar |
| Odontograma y selectores | `Odontogram.tsx`, `RemovibleOdontogram.tsx`, `ShadeSelect` | Qué ofrece cada pieza en pantalla |
| Catálogos de oclusal y ortodoncia | `catalog/oclusal-catalog.data.ts`, `useOclusalCatalog`, `useOrtodonciaCatalog` | Conceptos de fábrica |
| Lista en pantalla | tablero, calendario, `lib/orders/*` (filtros, columnas visibles) | Solo se vio el servidor |
| Pruebas automáticas | `tests/orders/order-tests-*.spec.ts`, `technician-eligibility.spec.ts`, `tests-db/orders/order-search.spec.ts` | Cobertura de lo minado |
| `order_station_events` y estaciones | ver primer informe | Fuera de este encargo |

## 2. Resumen de auditoría

Contraste solo de lo nuevo de este complemento. Las cifras del primer informe no se suman.

| Resultado | Cuántos | Detalle |
|---|---|---|
| Coincide | 1 | GEN-004 aplicado a pruebas: una orden ajena responde «Orden no encontrada» (`order-tests.service.ts:22-24`). No se corrió ninguna prueba |
| Difiere | 3 | GEN-101 (las pruebas no guardan laboratorio), GEN-140 (precios con coma flotante) y GEN-012 (técnico elegible y envío de pruebas salen de permisos fijos). Amplían D5, D9 y D3 del primer informe (filas D10 a D12 de la sección 4) |
| Solo en el código | 37 | `MIN-ORD-049` a `MIN-ORD-085` (sección 6). La SPEC solo define «prueba (try-in)» en su glosario |
| Solo en la SPEC | 0 | No se encontró nada nuevo. ACC-056 deja a ORD la decisión sobre el técnico con órdenes activas |
| Riesgos | 7 | `RIE-14` a `RIE-20` (sección 3) |

## 3. Riesgos nuevos (numerados desde RIE-14)

Arriba el más dañino. Todos con caso concreto (entrada, daño). Ninguno se probó contra una base real: se lee del código.

1. **RIE-15 · Total parcial silencioso.** Evidencia: `orders/recompute.ts:65`; `dom/computeOrderCost.ts:203-209`;
   no hay ningún uso de la lista de «conceptos sin precio» en `apps/api/src`.
   - Entrada: un dentista (o el laboratorio sin permiso de precio) crea una orden con un concepto con precio y otro sin precio
     configurado.
   - Daño: el servidor guarda solo la suma de lo que sí tiene precio, descarta la lista de lo que quedó sin cobrar y no deja
     marca. La orden no sale en el filtro «Sin importe» (porque sí tiene importe) y se cobra de menos sin que nadie lo vea.
     Solo la pantalla del laboratorio con permiso de precio avisa antes de guardar.
2. **RIE-14 · El dentista puede crear «implantología» por la API.** Evidencia: `doctorCanCreate` solo se usa en la pantalla
   del dentista (`app/app/doctor/orders/new/page.tsx:504`); no aparece en `apps/api/src`; el esquema de creación acepta los cinco tipos
   (`orders/validators.ts:114`); `work-types.data.ts:111-124`.
   - Entrada: sesión de dentista, `POST /orders` con tipo de trabajo `implanto`.
   - Daño: se crea una orden de un tipo que la configuración dice que el dentista no puede pedir, calculada con el motor de
     fija, sin validar sus detalles (`none-legacy`, `validators.ts:155-157`).
3. **RIE-18 · Odontograma colado en guardas y ortodoncia.** Evidencia: `dom/computeRemovibleCost.ts:67-72`;
   `work-types.data.ts:125-143` (`validatesClaspOdontogram` y `validatesRemovibleCatalog` en falso para `oclusal`);
   `validators.ts:103` (el odontograma es opcional en cualquier tipo).
   - Entrada: orden `oclusal` con odontograma que trae un gancho o un material de reposición con un código que existe en el
     catálogo de oclusal.
   - Daño: el motor de removible lo cobra como línea por diente aunque una guarda no lleva odontograma, y nadie valida ese
     código ni el material de base de la guarda contra el catálogo. El importe no corresponde a lo pedido. No se probó.
4. **RIE-17 · Pruebas: cambios sin condición, sin rastro y sin autor.** Evidencia: `order-tests.repository.ts:34-46` (el
   `UPDATE` no exige el estado leído); `order-tests.service.ts:62-92` (revisa y luego escribe); no hay bitácora en el servicio.
   - Entrada: el dentista aprueba una prueba «enviada» desde dos pestañas a la vez, una como «completada» y otra como
     «requiere ajuste».
   - Daño: las dos pasan la revisión porque leyeron «enviada»; gana la última, pero quedan las fechas de ambas (completada y
     rechazada) y ningún registro de quién hizo qué.
5. **RIE-16 · Pruebas sin tope y sin freno de orden cerrada al crear.** Evidencia: `order-tests.validators.ts:3-10` (sin
   máximo de elementos ni de largo del nombre); `order-tests.service.ts:33-54` (no mira el estado de la orden; el tope de 1 a 5
   está solo en la pantalla, `dom/order-tests.ts:7-8`).
   - Entrada: un dentista manda 5 000 pruebas con nombres largos a una orden ya Entregada que aún no tenía pruebas.
   - Daño: se crean miles de filas pendientes en una orden cerrada. Por el candado de «solo crear una vez», no se puede corregir
     después (no hay ruta para borrar ni cambiar pruebas).
6. **RIE-20 · «Elementos enviados» y «elementos del dentista» son texto libre en el servidor.** Evidencia:
   `orders/validators.ts:102,105` (lista de cadenas sin máximo ni lista cerrada); en `orders/service.ts` solo se usa para juntar
   códigos ya guardados (línea 98).
   - Entrada: `POST /orders` con 10 000 cadenas arbitrarias en `services`.
   - Daño: datos basura o abuso de almacenamiento en una columna JSON; el historial los trata como «otro elemento»
     (`dom/order-history.ts:112-113`).
7. **RIE-19 · Entradas numéricas y de texto sin tope.** Evidencia: `validators.ts:99-111` (`patientAge` es número sin rango ni
   entero, `instructions` y `observations` sin largo) contra `schema.ts:302` (`patient_age` es entero) y `schema.ts:319`
   (`estimated_value` es decimal de 10 con 2); `dom/work-details.ts:40-58` (monto de ajuste de precio sin tope).
   - Entrada: edad 12.5 o -3; un ajuste de precio de 1 000 000 000 000.
   - Daño: error 500 de base de datos, o dato clínico absurdo guardado. No se probó cuál de los dos ocurre.

Riesgos del primer informe que este complemento **confirma o amplía**: RIE-06 (flotante): además del motor, los precios se leen
con `parseFloat` (`orders/repository.ts:242-259`, `278-313`) y los descuentos de línea y el ajuste usan aritmética flotante
(`dom/computeOrderCost.ts:90-106`); RIE-10 (laboratorio en tablas hijas): `order_tests` tampoco guarda laboratorio
(`schema.ts:591-606`).

## 4. Tabla de discrepancias para David

Salidas: **(a)** prevalece la SPEC · **(b)** prevalece el código y se actualiza la SPEC · **(c)** manda el cliente.
Filas nuevas; las D1 a D9 son las del primer informe.

| # | SPEC | Qué dice la SPEC | Qué hace el código | Evidencia | Salida |
|---|---|---|---|---|---|
| D10 | GEN-101 (amplía D5) | Cada dato guarda su laboratorio, también los que cuelgan de otro | `order_tests` solo guarda la orden; se llega al laboratorio cruzando con `orders` | `schema.ts:591-606`; `order-tests.repository.ts:28-46` | a / b / c |
| D11 | GEN-140 (amplía D9) | Nunca coma flotante | Precios leídos con `parseFloat` y sumados con flotantes redondeados a 2 decimales en cada paso | `orders/repository.ts:242-259`; `computeOrderCost.ts:66,90-129,203-250`; `computeRemovibleCost.ts:18,107` | a / b / c |
| D12 | GEN-012 (amplía D3) | Roles que cada laboratorio crea y edita | Quién es «técnico elegible» y quién envía pruebas sale de dos permisos fijos (`manage_orders`, `lab_admin`) y de la capacidad `orders.assignable` | `technician-eligibility.ts:6-25`; `capabilities.ts:24,44` | a / b / c |

Pendiente de David (no es discrepancia, es hueco de SPEC): **ACC-056** («quitar acceso a un técnico con órdenes activas: lo decide
ORD o PRO») queda con evidencia en MIN-ORD-079 a MIN-ORD-082.

## 5. Lo que Web-LABDEN hace (resumen por tema)

Cada requisito o invariante está en la sección 6. Aquí van las respuestas a las preguntas del encargo.

### 5.1 Pruebas (try-in) de una orden
- **Qué es:** una lista corta de hitos de prueba en el paciente (por ejemplo «Prueba de metal», «Prueba de bizcocho»). Cada una
  tiene número de secuencia, nombre libre, código de catálogo opcional, estado, número de intento, y fechas y nota de ajuste.
- **Quién la crea:** quien da de alta la orden (la app hace una segunda llamada justo después de crear la orden si el
  usuario activó «requiere pruebas»). Solo se crean una vez por orden; luego no se pueden agregar, quitar ni renombrar.
- **Estados:** pendiente, enviada, completada, requiere ajuste. El laboratorio envía; el dentista aprueba o pide ajuste;
  tras un ajuste el laboratorio reenvía y el intento sube. «Completada» es final.
- **Relación con la orden:** ninguna. No cambian el estado de la orden, el avance ni el precio, y no bloquean la entrega.
  No tienen precio. El catálogo solo sirve para validar el código y para saber si un concepto está en uso.
- **Qué ve el dentista:** todas las pruebas de su orden, con la nota de ajuste y el intento.
- **Bitácora:** ninguna. Solo un aviso interno al dentista cuando el laboratorio envía.

### 5.2 Motor de precio fuera de fija
Ver MIN-ORD-063 a MIN-ORD-069. Resumen de la unidad de cobro:

| Tipo | Unidad de cobro | ¿Se multiplica por arcada? |
|---|---|---|
| Fija | Por tratamiento en cada diente; el material una vez por diente con tratamiento; puente por número de dientes; servicios por cantidad | No existe arcada |
| Removible | Subtipo y material de base por prótesis; conector por prótesis; gancho y reposición por diente; reparación por cantidad | Sí, solo «por prótesis»: con «ambas», subtipo ×2, base superior más base inferior, y un segundo conector si se eligió |
| Oclusal (guarda) | Material de base por arcada; extras por cantidad | Sí: «ambas» cobra la base dos veces |
| Ortodoncia | Aparato (precio plano por unidad, cantidad de 1 a 99) | No |
| Implantología | Motor de fija; no muestra costo | No |

### 5.3 Listas cerradas
Ver MIN-ORD-070 a MIN-ORD-075. «Elementos enviados» (`services`) y «elementos del dentista» (`dentist_items`) **no son listas
cerradas en el servidor**: la pantalla las ofrece cerradas, el servidor acepta texto.

### 5.4 Técnico asignado
Ver MIN-ORD-076 a MIN-ORD-082.

### 5.5 Pantallas de alta y borrador
Ver MIN-ORD-083 y MIN-ORD-084.

### 5.6 Lista y búsqueda
Ver MIN-ORD-085.

## 6. Requisitos e invariantes minados (todos «por validar»)

Formato: entidades · dónde se hace cumplir · prueba por nombre (no leída) o «sin prueba localizada».
Numeración desde `MIN-ORD-049`.

### 6.1 Pruebas (try-in)

**MIN-ORD-049 (invariante)** Una prueba pertenece a una sola orden y lleva número de secuencia, nombre, código de catálogo
opcional, estado (por omisión «pendiente»), intento (por omisión 1), fecha de completada, fecha de rechazo y nota de ajuste.
La pareja orden más secuencia es única.
- `order_tests` · `schema.ts:75,591-606`; llave foránea a la orden con borrado en cascada · por validar.

**MIN-ORD-050 (requisito)** CUANDO se registran las pruebas de una orden ENTONCES cada una nace «pendiente», se renumeran de 1
a N en el orden recibido (el número enviado se ignora) y el nombre, sin espacios sobrantes, es obligatorio. Solo se permite si la
orden no tiene pruebas; si ya tiene, se rechaza con 409.
- Escenario: lista con números 7 y 9 → quedan 1 y 2. Segunda llamada → «La orden ya tiene pruebas».
- `order-tests.build.ts:17-33`; `order-tests.service.ts:33-54`; `order-tests.repository.ts:14-26` ·
  `tests/orders/order-tests-build.spec.ts` (no leída) · por validar.
- Nota: la inserción ignora conflictos de número, así que dos llamadas simultáneas pueden devolver una lista vacía con 201.

**MIN-ORD-051 (requisito)** CUANDO una prueba trae código de catálogo ENTONCES debe ser una prueba **activa** del laboratorio y del
**mismo tipo de trabajo** de la orden; sin código se acepta texto libre. Amplía MIN-CAT-036.
- Escenario: código de otro tipo de trabajo → 400 «Prueba de catálogo inválida».
- `order-tests.service.ts:44-51` · por validar.
- Nota: la app nunca manda código de catálogo (`useOrderTests.ts:32-47`; `lab/orders/new/page.tsx:448-455`): solo secuencia y nombre.
  Hoy el catálogo de pruebas solo se alcanza por la API directa.

**MIN-ORD-052 (requisito)** CUANDO el usuario activa «requiere pruebas» en el alta ENTONCES la pantalla propone nombres por
omisión según el tipo de trabajo (y, en removible, según el subtipo), permite editarlos y fija la cantidad entre 1 y 5; tras crear la
orden la app llama aparte a crear las pruebas. Si esa llamada falla, la orden ya existe y se avisa «No se pudieron registrar las
pruebas» (no se revierte la orden).
- Nombres de fábrica: fija (metal, bizcocho); implantología (pilares, estructura, dientes en cera, bizcocho, entrega); ortodoncia y
  oclusal («Prueba 1», «Prueba 2»); removible total (rodetes, enfilado), esquelético (estructura metálica, dientes en cera),
  parcial acrílica y flexible (dientes en cera, terminado); cualquier otro, dos genéricas.
- `dom/order-tests.ts:7-52`; `lab/orders/new/page.tsx:448-455,1020-1070`; `doctor/orders/new/page.tsx:378-383,808-860` ·
  `tests/domain/order-tests-domain.spec.ts` (no leída) · por validar.
- El servidor **no** impone el tope de 5 (RIE-16) y acepta pero ignora un campo «required» (`order-tests.validators.ts:4`).

**MIN-ORD-053 (requisito)** CUANDO alguien crea o cambia el estado de una prueba ENTONCES se exige: superadmin, o dentista (cualquiera
pasa la puerta de la ruta y luego solo ve sus órdenes), o personal con la capacidad de editar órdenes (`orders.edit`: Producción,
Gerente, Administrador). Recepción y Recepción con aprobación **no** la tienen. Leer las pruebas no pide permiso aparte: basta ver
la orden.
- `order-tests.routes.ts:26-69`; `middleware.ts:260-286`; `capabilities.ts:18,44,49-51` · por validar.
- Escenario: usuario de Recepción intenta enviar una prueba → 403 «No tienes permiso para esta acción».

**MIN-ORD-054 (requisito)** CUANDO cambia el estado de una prueba ENTONCES solo valen estas transiciones, por quién la hace:
laboratorio: pendiente a enviada, y requiere ajuste a enviada. Dentista: enviada a completada, y enviada a requiere ajuste.
Todo lo demás se rechaza con 400. El superadmin cuenta como laboratorio. **Si la orden no tiene dentista, el laboratorio también
puede aprobar o pedir ajuste.** «Completada» no tiene salida.
- Escenario: el laboratorio intenta pasar a completada una prueba de una orden con dentista → «Transición de prueba no permitida (lab)».
- `order-tests.build.ts:35-63`; `order-tests.service.ts:67-69` · `order-tests-domain.spec.ts` (no leída) · por validar.

**MIN-ORD-055 (requisito)** CUANDO se pide ajuste ENTONCES la nota es obligatoria (no vacía tras recortar, hasta 500 caracteres) y se
guarda con la fecha de rechazo. CUANDO se aprueba ENTONCES se guarda la fecha de completada. CUANDO el laboratorio reenvía una
prueba que estaba en ajuste ENTONCES el intento sube en uno. La nota y la fecha de rechazo **no se borran** al reenviar.
- Escenario: pedir ajuste con nota vacía → 400 «La nota de ajuste es obligatoria».
- `order-tests.service.ts:71-90`; `order-tests.validators.ts:12-15` · por validar.

**MIN-ORD-056 (requisito)** CUANDO la orden está Entregada o Cancelada ENTONCES no se cambia el estado de sus pruebas (400). No hay
ese freno al **crear** pruebas ni si la orden está archivada.
- `order-tests.service.ts:10,58-60,33-54` · por validar.

**MIN-ORD-057 (requisito)** CUANDO el laboratorio (o el superadmin) envía una prueba ENTONCES se crea un aviso interno para el
dentista de la orden («El laboratorio envió la prueba de la orden n»), solo si la orden tiene dentista y sin esperar a que se
guarde. **No se manda aviso al laboratorio** cuando el dentista aprueba o pide ajuste. No se vio correo para este evento.
- `order-tests.service.ts:94-102`; `notifications.service.ts:145-170` · por validar.

**MIN-ORD-058 (invariante)** Las pruebas no cambian el estado de la orden, su porcentaje de avance, su precio ni su entrega, y no
bloquean ninguna transición. En el código fuente de la API, fuera de sus propios archivos, solo el catálogo las consulta (para
saber si un código de prueba está en uso y bloquear su borrado).
- `catalog/repository.ts:70-80`; búsqueda de `orderTests` en `apps/api/src` · por validar. Cierra la duda del primer informe sobre
  «no verificado».

**MIN-ORD-059 (requisito)** CUANDO se consultan o cambian pruebas de una orden ajena o inexistente ENTONCES se responde «Orden no
encontrada» (404), igual en los dos casos. Para **leer**, el técnico de producción en modo serie ve las pruebas aunque la orden no
esté en su estación; para **escribir**, se aplica el alcance normal.
- `order-tests.service.ts:13-31` · por validar. Coincide con GEN-004 (ver sección 2).

**MIN-ORD-060 (invariante)** Ningún cambio de pruebas queda en la bitácora de la orden ni en su historial, y la prueba no guarda quién
hizo el cambio. Solo guarda las fechas de completada y de rechazo y la fecha de actualización.
- No hay llamada de auditoría en `order-tests.service.ts` ni columna de autor en `schema.ts:591-606` · por validar.

**MIN-ORD-061 (requisito)** CUANDO se abre el detalle de una orden con pruebas ENTONCES se muestra «n/total completadas» y una línea
de progreso con el color del estado; mientras la orden no esté cerrada, el laboratorio ve «Enviar al doctor» en las pendientes o en
ajuste, el dentista (o el laboratorio si no hay dentista) ve «Aprobar» y «Requiere ajuste» en las enviadas, y la nota del ajuste se
muestra en rojo con el número de intento.
- `OrderDetailModal.tsx` (aprox. líneas 167, 370-380 y 861-960) · por validar.

**MIN-ORD-062 (requisito)** CUANDO el laboratorio quiere borrar un concepto del catálogo ENTONCES el conteo de uso incluye las
pruebas de órdenes que lo usan por código; el criterio es conservador (puede contar de más) y ante la duda se bloquea y se
ofrece desactivar. Amplía MIN-CAT-026 y MIN-CAT-027.
- `catalog/repository.ts:25-33,70-80` · por validar.

### 6.2 Motor de precio fuera de fija

**MIN-ORD-063 (invariante)** La unidad de cobro la decide el motor del tipo de trabajo (amplía MIN-CAT-009):
- **Removible:** subtipo, solo si tiene precio configurado, ×1 o ×2 con arcada «ambas»; material de base: uno, o dos con «ambas»
  (el inferior cae al superior si no se eligió otro); conector mayor uno, y un segundo solo con «ambas» y conector inferior elegido;
  ganchos y reposición por diente (reposición sin código usa el concepto «dientes de stock»); reparaciones por cantidad de 1 a 99,
  sin multiplicar por arcada. No cobra tratamientos del odontograma.
- **Oclusal (guarda):** usa el motor de removible, sin subtipo ni conector: base por arcada (dos con «ambas») más extras por cantidad.
- **Ortodoncia:** usa el motor de fija con solo extras: aparatos con precio plano por unidad, mínimo un aparato, cantidad entera de 1 a 99.
- **Implantología:** motor de fija, sin mostrar costo.
- `dom/computeRemovibleCost.ts:44-79`; `dom/work-types.data.ts:88-143`; `dom/work-details.ts:66-71,105-112,138-142`;
  `orders/recompute.ts:34-36,54-63` · por validar.
- Escenario: guarda con arcada «ambas», una sola base elegida y base a 500 → dos líneas del mismo código, cantidad 2, 1 000.

**MIN-ORD-064 (requisito)** CUANDO se cobra una línea ENTONCES un descuento o un ajuste solo aplica a la **primera** entrada que
coincida con su código (sin dientes) o, en los puentes, con los mismos dientes; el descuento nunca pasa del monto de la línea y el
ajuste nunca deja la línea por debajo de 0. El descuento del cliente se limita a 0 a 100 % y la urgencia a 0 a 100 %. El orden de cálculo es el
de MIN-CAT-020 (confirmado).
- Escenario: dos descuentos para el mismo código → solo cuenta el primero.
- `dom/computeOrderCost.ts:76-129,203-250`; `dom/computeRemovibleCost.ts:98-134` · por validar.

**MIN-ORD-065 (requisito)** CUANDO un concepto no tiene precio configurado (no existe, o su precio base está vacío) ENTONCES no se
suma como cero: el motor lo lista como «sin precio». Un precio configurado en 0 es un cero real. **El servidor guarda el total de los
conceptos que sí tienen precio y descarta la lista** (RIE-15); si ninguno tiene precio, la orden queda sin importe.
- `dom/computeOrderCost.ts:203-218`; `orders/recompute.ts:65`; `orders/repository.ts:242-259` ·
  `tests/orders/price-authority-baseline.spec.ts` (no leída) · por validar.

**MIN-ORD-066 (requisito)** CUANDO el subtipo de un removible no tiene precio ENTONCES no se cobra y **no** entra en la lista de
«sin precio»; solo se informa aparte, para que el laboratorio sepa que no se cobra.
- `dom/computeRemovibleCost.ts:50-53,121-133` · por validar.

**MIN-ORD-067 (invariante)** El mapa de precios de una orden sale del precio base del catálogo para ese tipo de trabajo, con los
precios del segmento activo del cliente encima (un precio vacío del segmento conserva el base). Incluye conceptos desactivados: la
validación de las órdenes nuevas exige activos, pero una orden que ya los usa conserva su precio. Sin cliente o sin segmento, vale
el mapa base y el descuento es 0.
- `orders/segment-price.logic.ts:13-24`; `orders/repository.ts:242-313` · por validar.

**MIN-ORD-068 (requisito)** CUANDO la orden trae servicios, reparaciones o aparatos (extras) ENTONCES cada código debe ser un concepto
«extra» **activo** del laboratorio para el tipo de trabajo de la orden, o ya estar guardado en la orden; con el catálogo de extras
vacío se rechaza («Servicio o reparación inválido»). La cantidad es entera de 1 a 99.
- `orders/service.ts:180-199`; `dom/work-details.ts:66-71` · por validar.

**MIN-ORD-069 (invariante)** Los «elementos enviados» (cucharilla, antagonista, fotografías y similares) **no se cobran**: el servidor
no se los pasa al motor. El motor de fija sí los cobraría si se los pasaran, así que la regla vive en quien lo llama.
- `orders/recompute.ts:19-23`; `dom/computeOrderCost.ts:156` · por validar.

### 6.3 Listas cerradas

**MIN-ORD-070 (invariante)** «Elementos enviados» (`services`) y «elementos del dentista» (`dentist_items`) son listas de códigos
guardadas en columnas JSON de la orden. El servidor exige al menos un elemento enviado y **no valida** ninguna de las dos contra
una lista. La pantalla ofrece los conceptos «elemento» activos del catálogo de fija o, si no hay, ocho de fábrica: cucharilla,
modelo de estudio, articulador, muestra de color, antagonista, registro oclusal, fotografías y «otro». «Otro» siempre aparece y
abre una captura de texto.
- `orders/validators.ts:102,105`; `packages/shared/src/constants.ts:27-38`; `dom/order.constants.ts:3-12`;
  `app/lib/hooks/useFijaCatalog.ts` (cerca de las líneas 13-16, 36-60); `lab/orders/new/page.tsx:888` · por validar.
- Las pantallas de alta leídas solo capturan `services`; `dentist_items` no aparece en ellas (solo en tipos y en el historial). Ver duda D-A.

**MIN-ORD-071 (requisito)** CUANDO se muestra el historial de una orden ENTONCES los elementos que no son conceptos «elemento» del
catálogo ni de la lista de fábrica se agrupan como «otro elemento» del dentista, sin mostrar su texto.
- `dom/order-history.ts:112-113,196-203`; `orders/repository.ts:201-205` · por validar.

**MIN-ORD-072 (invariante)** Guías de color de fija, en código y no editables por laboratorio: trabajo con VITA clásica (A1 a D4 más
cuatro de blanqueamiento), VITA 3D-Master o Chromascop (20 códigos); sustrato con Natural Die (ND1 a ND9) o VITA clásica. Un color enviado
debe estar en su lista, salvo que sea idéntico al ya guardado en la orden (se conserva el texto de órdenes anteriores). Solo aplica
a trabajos de fija. En el alta ambos colores son obligatorios salvo que el trabajo sea de metal (MIN-CAT-010).
- `dom/shade-guides.ts:9-75`; `orders/service.ts:201-228` · `tests/domain/shade-guides.spec.ts`, `tests-db/orders/shade.spec.ts`
  (no leídas) · por validar.

**MIN-ORD-073 (invariante)** Las piezas válidas son las 32 permanentes en notación FDI (11 a 18, 21 a 28, 31 a 38, 41 a 48). Una
clave fuera de esa lista en el odontograma se rechaza («Número de diente FDI inválido»); también se usa para los dientes de los
puentes. **No hay dientes temporales** (51 a 85). Un «póntico» exige que el diente esté marcado como ausente.
- `packages/shared/src/constants.ts:81-94`; `orders/validators.ts:43-71`; `orders/service.ts:170` · por validar.

**MIN-ORD-074 (invariante)** Subtipos de removible de fábrica: parcial acrílica, esquelético (Cr-Co), total y flexible; el
laboratorio los edita desde el catálogo y la orden se valida contra su catálogo activo (o contra los de fábrica si no configuró
ninguno). Las arcadas son tres y **no son editables**: maxilar, mandibular y ambas. Los mismos códigos de fábrica valen para
material, colores de diente y de encía, conector, gancho y repuesto.
- `dom/work-details.ts:3-17,75-96`; `orders/service.ts:105-133,230-248`; `orders/removible-validation.ts:8-72` · por validar.
- Cuidado: las funciones puras dejan pasar todo si su lista llega vacía, pero el servicio nunca se las manda vacías (usa los de fábrica).

**MIN-ORD-075 (invariante)** Los tipos de trabajo son cinco y cerrados en el código y la base: fija, removible, ortodoncia,
implantología y oclusal. Cada uno tiene una tabla de capacidades (motor de costo, esquema de detalles, autoridad de precio, si el
navegador recalcula al editar, si valida ganchos, si el dentista puede crearlo, insignia en la lista). Agregar uno exige cambio de
código y de la enumeración de la base, y el orden de la lista importa para no reconstruir la enumeración.
- `packages/shared/src/constants.ts:59-71`; `dom/work-types.data.ts:57-144`; `dom/work-types.ts:12-46` · por validar.

### 6.4 Técnico asignado (amplía MIN-ORD-013 y MIN-ROL-013)

**MIN-ORD-076 (invariante)** Un técnico **elegible** es una persona del mismo laboratorio de la orden, con rol de laboratorio,
activa (no suspendida ni invitada) y con la capacidad `orders.assignable`, que dan Producción (`manage_orders`) y el Administrador.
- `services/technician-eligibility.ts:6-15`; `capabilities.ts:24,44` · `tests/orders/technician-eligibility.spec.ts` (no leída) · por validar.

**MIN-ORD-077 (requisito)** CUANDO el sistema reparte solo ENTONCES solo entran los elegibles que además tengan literalmente el
permiso de Producción: el Administrador que solo tiene el permiso de administración **queda fuera** del reparto automático, aunque la
asignación manual sí puede darle órdenes. Gana el de menor carga activa; en empate, el de menor identificador. Si no hay candidatos,
la orden queda sin técnico (no es error). La carga activa usa el mismo conjunto de estados que el bloqueo de baja:
pendiente, en revisión y en proceso (por el comentario del código; su consulta no se leyó).
- Escenario: tres técnicos con 0, 2 y 2 órdenes activas → el de 0. Con dos órdenes hermanas de un «caso», la segunda cuenta la
  asignación de la primera.
- `services/technician-eligibility.ts:17-25`; `services/least-loaded.ts:4-10`; `orders/service.ts:740-760` ·
  `tests/orders/least-loaded.spec.ts` (no leída) · por validar.

**MIN-ORD-078 (requisito)** CUANDO el laboratorio elige técnico a mano, al crear o al editar, ENTONCES debe ser elegible (si no, 400
«Técnico no elegible para este laboratorio»). **Solo el personal del laboratorio puede elegir técnico**: el dentista no. Con estaciones
(modo en serie) no se asigna técnico al crear. La elección toma un candado compartido sobre la fila del técnico hasta guardar, para que
una baja simultánea no le deje asignar trabajo a quien se está suspendiendo.
- `orders/service.ts:729-738,1375-1378`; `services/technician-assignment.ts:11-19`; `orders/repository.ts:1013` · por validar.

**MIN-ORD-079 (requisito)** CUANDO se da de baja a un colaborador que tiene órdenes activas asignadas (pendiente, en revisión o en
proceso, no borradas) y no se elige a quién reasignarlas ENTONCES se rechaza con 409 y el código `HAS_ACTIVE_ASSIGNED_ORDERS`
(«Reasígnalas primero»). Sin órdenes activas, la baja procede.
- `modules/users/deactivation.service.ts:10-19,64-70` · por validar.

**MIN-ORD-080 (requisito)** CUANDO se da de baja eligiendo a un destinatario ENTONCES, en **una sola transacción**, el destinatario
debe ser elegible y del mismo laboratorio, todas las órdenes activas pasan a él (sube su versión), cada una deja un evento de
actualización con antes y después, el usuario queda suspendido y su versión de sesión sube. Después se revocan sus sesiones; si la
revocación falla, se deja un evento aparte y la revocación durable ya quedó hecha.
- `modules/users/deactivation.service.ts:56-109`; `orders/repository.ts:191-199` · por validar.
- Las órdenes Terminadas o Entregadas **conservan** al técnico suspendido. No se vio aviso al nuevo técnico.

**MIN-ORD-081 (invariante)** Nadie puede darse de baja a sí mismo, ni nombrarse destinatario de su propia baja; la baja se rechaza si el
destinatario o la persona de baja no es del laboratorio del actor (salvo superadmin), y se toman candados en orden estable para dos bajas
cruzadas.
- `modules/users/deactivation.service.ts:35-62` · por validar.

**MIN-ORD-082 (invariante)** La pantalla filtra a los técnicos elegibles con los **nombres de permiso**, no con la capacidad: activos,
de laboratorio, con Producción o Administrador. El servidor es la autoridad. Hoy los dos criterios coinciden; son dos copias de la regla.
- `app/lib/eligibleTechnicians.ts:5-12` · por validar. Ver duda D-H (elegibilidad).

### 6.5 Pantallas de alta y borrador

**MIN-ORD-083 (requisito)** CUANDO se guarda desde la pantalla de alta (laboratorio o dentista) ENTONCES la pantalla exige, **además** de
lo que ya exige el servidor: en fija, **al menos una pieza con tratamiento o un puente** («Debe seleccionar al menos una condición dental o
armar un puente»), que el servidor **no** pide; los colores y el material por pieza; subtipo y arcada en removible y en el trabajo
removible de un «caso»; arcada y material en guarda; un aparato en ortodoncia; y un elemento enviado. Antes de guardar, el laboratorio
con permiso de precio recibe un aviso si hay conceptos sin precio y debe confirmar. **No exige** fecha de entrega, dentista, folio,
técnico ni días de crédito en ninguna de las dos pantallas.
- `lab/orders/new/page.tsx:337-404`; `doctor/orders/new/page.tsx:277-340` · por validar.
- Escenario: por la API, una orden de fija con odontograma vacío pero con un elemento enviado se acepta.

**MIN-ORD-084 (requisito)** CUANDO se captura una orden ENTONCES el borrador vive **solo en la memoria de la pestaña**, no en el
almacenamiento del navegador: un único borrador por pestaña, ligado a quién captura (tipo de formulario, persona, rol, laboratorio,
modo y época de sesión). Incluye todo el formulario (nombre del paciente, odontograma, instrucciones, enlace de escaneo), pero no
archivos. Se descarta al crear la orden (justo después de que existe), al cerrar sesión o cambiar de ligadura, al salir de la página, y
al recargar o cerrar la pestaña se pierde (con aviso del navegador si hay cambios). Al retroceder en el historial se pide
confirmación.
- `app/lib/orders/useOrderDraft.ts:7-66,68-89,96-121,134-136`; `lab/orders/new/page.tsx:435-440` · por validar.
- Los datos del paciente no se guardan fuera de la memoria de la pestaña (coherente con GEN-130 y GEN-131).

### 6.6 Lista y búsqueda

**MIN-ORD-085 (requisito)** CUANDO se pide la lista de órdenes ENTONCES:
- **Filtros:** estado (los seis), dentista (o «sin dentista»), archivadas (incluir, o solo archivadas, que prevalece), con saldo,
  «sin importe» (se ignora si quien pregunta no ve precios; excluye canceladas) y búsqueda. Una orden borrada nunca sale; las
  archivadas no salen salvo que se pidan.
- **Alcance:** laboratorio ve las suyas; el técnico con alcance limitado ve las asignadas o las que están en estación; el dentista ve las
  suyas del laboratorio activo y solo si existe la relación; el laboratorio sin identificador devuelve lista vacía.
- **Orden y página:** de la más nueva a la más vieja por fecha de creación, **sin criterio de desempate**; página y límite (20 por
  omisión, tope 50); el total cuenta órdenes distintas.
- **Columnas:** la fila de la orden sin los cinco campos JSON pesados (elementos, materiales, elementos del dentista, odontograma y
  detalles), más folio, nombre del dentista, nombre y zona horaria del laboratorio, su etiqueta de orden y el monto pagado (solo si
  se pueden ver saldos).
- **Búsqueda:** sin espacios en los extremos; vacía no filtra. Si empieza con «#» es **exacta**: coincide el número de orden (solo si
  son de 1 a 9 dígitos) o el folio igual. Si no, **contiene**: nombre del paciente, número de orden, nombre del dentista o folio.
  Ignora mayúsculas y los acentos de las cinco vocales (y la diéresis de la u), no los de la «ñ»; escapa los comodines; sin largo mínimo.
- Escenario: buscar «#123» → la orden 123 y las de folio «123»; buscar «jose» → nombres con «José».
- `orders/validators.ts:12-32` (aprox.); `orders/repository.ts:133-187,315-405`; `dom/order-search.ts:1-26` ·
  `tests/domain/order-search.spec.ts`, `tests-db/orders/order-search.spec.ts` (no leídas) · por validar.
- El orden sin desempate puede repetir u omitir órdenes con la misma fecha de creación entre páginas (no se probó).

## 7. Errores y huecos de WL para NO heredar (con caso concreto)

| Qué | Caso (entrada → daño) | Evidencia |
|---|---|---|
| Total parcial sin aviso al servidor | concepto con precio más concepto sin precio → se guarda el total parcial sin marca (RIE-15) | `recompute.ts:65` |
| Reglas solo en la pantalla | fija sin piezas ni puentes por la API → se acepta; dentista crea implantología por la API (RIE-14) | `lab/orders/new/page.tsx:361-365`; `validators.ts:114` |
| Pruebas sin condición de estado, sin autor ni bitácora | doble envío desde dos pestañas → quedan fechas contradictorias sin rastro (RIE-17) | `order-tests.repository.ts:34-46` |
| Pruebas sin tope ni freno de orden cerrada al crear, y sin ruta para corregir | miles de pruebas en una orden entregada (RIE-16) | `order-tests.validators.ts:3-10` |
| Listas «cerradas» que el servidor no valida | `services` con texto arbitrario (RIE-20) | `validators.ts:102,105` |
| Odontograma aceptado y cobrado en guardas | gancho con código de catálogo en una guarda (RIE-18) | `computeRemovibleCost.ts:67-72` |
| Entradas sin rango | edad 12.5 o -3; ajuste enorme → error o dato absurdo (RIE-19) | `validators.ts:99-111` |
| Regla de elegibilidad duplicada (pantalla y servidor) | un permiso nuevo con `orders.assignable` no aparecería en la lista de la pantalla | `eligibleTechnicians.ts:5-12` |
| Reparto: administrador sin permiso de Producción nunca recibe reparto automático | sorpresa operativa, no daño | `technician-eligibility.ts:20-25` |
| Dientes temporales no existen | un laboratorio que atiende odontopediatría no puede capturar la pieza | `constants.ts:81-94` |
| Arcada no editable y subtipos de fábrica | un laboratorio con una arcada o prótesis distinta no puede configurarla | `work-details.ts:12-17` |
| Orden de lista sin desempate | páginas con filas repetidas u omitidas | `repository.ts:383` |
| Rutas de pruebas arman su propia respuesta de error | contra `docs/reglas/estilo.md` reglas 10 a 12 | `order-tests.routes.ts:16-22,31-34` |

## 8. Tablas y campos sin datos (para la migración)

- **`order_tests`** (`schema.ts:591-606`): `id`, `order_id` (obligatoria, cascada), `seq` (obligatoria), `name` (obligatoria),
  `catalog_code`, `status` (enumeración `order_test_status`: pendiente, completada, requiere_ajuste, enviada; por omisión pendiente),
  `completed_at`, `attempt` (obligatoria, por omisión 1), `rejected_at`, `rejection_note`, `created_at`, `updated_at`. Índice por orden;
  único (orden, seq). **No tiene laboratorio ni autor.**
- **`orders`**: columnas JSON `services`, `materials`, `dentist_items` (listas de cadenas, `dentist_items` por omisión vacía),
  `odontogram` y `work_details` (llaves de precio: `extras`, `lineDiscounts`, `priceAdjustments`, `bridges`, `arcada`, `subtype`,
  `baseMaterial`, `baseMaterialLower`, `majorConnector`, `majorConnectorLower`, `toothShade`, `gumShade`, `terminationLine`);
  `patient_age` entero; `patient_gender` texto libre; `estimated_value` decimal(10,2).
- **Catálogo** (`services_catalog`): categorías que alimentan estas listas: `prueba`, `elemento`, `extra`, `subtipo`, `material`,
  `color_diente`, `color_encia`, `conector`, `gancho`, `repuesto`, `tratamiento`; precios por segmento en
  `services_catalog_segment_prices`; del cliente: `doctor_laboratories.segment_id` y `discount_percentage`.
- **Del laboratorio** (`laboratories.settings`): marcas de «solo metal» y «lleva color» (leídas por la regla de colores).
- **Trampas para la migración** (ampliar las del primer informe): (1) una orden puede traer **códigos de catálogo desactivados**, que la
  edición acepta si ya estaban guardados; (2) colores de órdenes anteriores pueden ser **texto libre** fuera de las guías;
  (3) las **pruebas** de órdenes antiguas pueden vivir fuera de `order_tests` (ver duda D-C); (4) una prueba «requiere ajuste» ya
  reenviada **conserva** nota y fecha de rechazo; (5) órdenes con importe parcial por RIE-15 no se distinguen de las completas.

## 9. Sugerencias para 2.0 (propuestas del agente, **no decisiones**)

No son requisitos ni decisiones. Quedan para que David y el cliente las acepten o descarten.

1. **Pruebas:** que cada prueba guarde su laboratorio (GEN-101), quién hizo cada cambio y su bitácora; que el cambio de estado se
   haga con condición («solo si sigue en el estado leído») para evitar RIE-17; tope de cantidad y largo en el servidor; decidir si
   se pueden agregar o quitar pruebas tras crear la orden y si una orden cerrada admite pruebas nuevas.
2. **Aviso inverso:** decidir si el laboratorio debe enterarse cuando el dentista aprueba o pide ajuste (hoy solo hay aviso de ida).
3. **Precio:** céntimos enteros en lugar de flotantes (GEN-140); decidir si una orden con conceptos sin precio se rechaza, se guarda
   marcada como «precio incompleto» o se avisa, pero que el servidor lo sepa; validar el odontograma por tipo de trabajo.
4. **Listas:** que el servidor valide `services` y `dentist_items` contra el catálogo del laboratorio (con «otro» como texto acotado
   y separado); resolver con el cliente si hay dientes temporales y si las arcadas o subtipos son configurables.
5. **Tipos de trabajo:** que «quién puede crear qué tipo» lo haga cumplir el servidor, no solo la pantalla.
6. **Técnico (ACC-056):** reutilizar la idea de WL (rechazo con 409 o reasignación transaccional con evento por orden), pero decidir
   si el reparto automático debe poder considerar a quien tiene solo el permiso de administración, y qué pasa con las órdenes
   Terminadas de quien se da de baja.
7. **Lista:** desempate por identificador para que la paginación sea estable.
8. **Pantalla:** mantener el borrador solo en memoria (cumple GEN-130 y GEN-131).

## 10. Contraste contra la SPEC (lo demás)

- **SPEC-GENERAL:** solo define «Prueba (try-in)» en el glosario (línea 80). No dice estados, quién las hace, bitácora ni aviso: todo
  MIN-ORD-049 a 061 es «solo en el código».
- **GEN-120 y GEN-122** (bitácora de seguridad y dinero): las pruebas no mueven dinero ni seguridad; **no hay discrepancia**, pero
  si ORD quiere bitácora de pruebas es requisito nuevo.
- **GEN-130 y GEN-131:** el borrador de captura no guarda datos del paciente fuera de la memoria; la búsqueda sí los manda en la
  dirección (RIE-09 del primer informe).
- **ACC-056:** queda con evidencia (MIN-ORD-079 a 082); la decisión es de la SPEC de ORD o PRO.

## 11. Dudas

- **D-A.** ¿`dentist_items` (elementos del dentista) se captura todavía en alguna pantalla, o es un campo heredado? Las dos pantallas de
  alta leídas solo capturan `services`. Si se captura, ¿dónde se guarda el texto de «otro»?
- **D-B.** ¿Qué «elementos enviados» se ofrecen para removible, guarda u ortodoncia? La semilla de «elemento» es solo de fija
  (`catalog/seed.ts:20`) y el servidor exige al menos uno siempre.
- **D-C.** ¿Las pruebas de órdenes antiguas viven en otro lado (JSON de la orden)? Existe un script de respaldo desde JSON a la tabla
  (`scripts/backfill-order-tests-from-jsonb.ts`, no leído). ¿Quedan órdenes sin migrar?
- **D-D.** ¿Es intencional que Recepción y Recepción con aprobación no puedan enviar pruebas, que no haya forma de corregir la lista
  de pruebas después de crearla y que la nota del ajuste no se limpie al reenviar?
- **D-E.** Al quitar permisos (no dar de baja) a un técnico con órdenes activas, ¿se ofrece reasignar como en la baja? Solo se vio el
  rechazo de MIN-ROL-013; el código de `users/routes.ts:655-663` no se leyó aquí.
- **D-F.** ¿El alta valida el formato del importe que manda el navegador (signo, decimales)? El esquema de creación lo acepta como
  texto libre; la validación de formato que se vio es de la edición con precio manual (`validators.ts:171-173`). No se leyó el
  tratamiento previo del importe en `service.ts` (cerca de la línea 690).
- **D-G.** ¿La guarda (oclusal) debe validar el material de base contra su catálogo? Hoy no (`validatesRemovibleCatalog` en falso);
  si el código no tiene precio, la orden queda sin importe.
- **D-H.** ¿Es intencional que el reparto automático excluya al Administrador sin permiso de Producción? El comentario del código dice
  que sí («gestiona, no trabaja»).
- **D-I.** ¿Hay laboratorios con pediatría que necesiten dientes temporales, o arcadas y subtipos distintos?
- **D-J.** Para qué sirve el número de intento más allá de mostrarlo: ¿hay reportes sobre intentos o rechazos? No se vio ninguno.
