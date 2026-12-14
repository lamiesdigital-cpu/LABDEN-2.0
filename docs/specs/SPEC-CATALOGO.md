# SPEC — Módulo Catálogo de servicios y precios (prefijo CAT)

- **Versión:** 0.2 (borrador) · **Fecha:** 2026-12-14 · **Depende de:** LAB y CLI (los segmentos de clientes). De él
  depende ORD (el precio de cada orden).
- **Estado de CLI:** David escribió «Apruebo cliente» el 2026-12-14 y con eso dio paso a este borrador. Las decisiones
  D-CLI-02 a D-CLI-19 siguen sin respuesta (lectura del agente: aprobó seguir, no cada propuesta). Varias reglas de
  aquí cambian según D-CLI-12 (descuento), D-CLI-13 (quién ve condiciones) y D-CLI-15 (dónde viven los segmentos).
- **Fuentes:** SPEC general (GEN-002 a GEN-004, GEN-007, GEN-015, GEN-017, GEN-021, GEN-024, GEN-028, GEN-100,
  GEN-101, GEN-120, GEN-122, GEN-140, GEN-141); borrador de SPEC-CLIENTES (CLI-030 a CLI-045);
  **minado de catálogo en Web-LABDEN (WL):** `docs/specs/minado/catalogo-web-labden-2026-12-13.md` (MIN-CAT-001 a
  MIN-CAT-036, riesgos R1 a R10, errores E1 a E9, dudas D1 a D11), sobre WL `origin/main` `4c0a32d`. **Todo lo
  minado está «por validar».**
- **Convenciones:** las de SPEC-CLIENTES: «WL lo hace (MIN-CAT-n)» es evidencia, no decisión; «Propuesta (D-CAT-n)»
  la decide David; «Lectura por confirmar» es interpretación del agente; «Pendiente» no se construye.

**Estado de los requisitos:** todo este borrador está **por validar**. Nada aquí está aprobado ni decidido.

## 1. Objetivo
El módulo CAT lleva **lo que cada laboratorio ofrece y a qué precio**: sus conceptos (tratamientos, materiales,
extras, pruebas), el precio base de cada uno y los precios distintos por segmento de clientes. De aquí toma ORD los
precios para calcular el importe de una orden.

No calcula el importe de la orden ni decide cuándo se recalcula (ORD), no guarda el descuento ni el segmento de cada
cliente (CLI) y no cobra (COB).

**Qué entra en la ola 1a** (si David acepta las propuestas): conceptos y su estructura (CAT-001 a CAT-008), precios
(CAT-010 a CAT-015), precios por segmento (CAT-020 a CAT-024), permisos de precio (sección 2), baja y borrado
(CAT-030, CAT-031), catálogo inicial de un laboratorio nuevo (CAT-040, CAT-041) y bitácora (CAT-050).

**Qué no entra o queda pendiente:** impuestos y moneda (CAT-060), historial o vigencia programada de precios
(CAT-061), carga masiva desde archivo (CAT-062), asistente de configuración (CAT-063), precios por clínica (CAT-064),
tiempos de entrega y rutas de producción (CAT-065).

## 2. Usuarios y permisos
Propuesta (D-CAT-07), a partir de lo que WL hace (MIN-CAT-023).

| ID | Rol | Puede | No puede |
|---|---|---|---|
| CAT-R01 | Personal con **«gestionar catálogo»** | Crear, editar, desactivar y eliminar conceptos; fijar precios base y precios por segmento. | Nada de otro laboratorio (GEN-004). |
| CAT-R02 | Personal con **«ver precios»** | Ver los precios del catálogo y de los segmentos. | Cambiarlos. |
| CAT-R03 | Resto del personal | Ver los conceptos (nombre, tipo, categoría) para capturar órdenes, **con el precio vacío**. | Ver ningún precio. |
| CAT-R04 | Dentista independiente (portal) | Ver los conceptos activos y **el precio que le toca a él** (su segmento o el base). | Ver el precio base si a él le toca otro, precios de otros segmentos, ni conceptos desactivados (en WL sí los recibe: riesgo R7). |

| Permiso | Roles de partida propuestos | Qué hace WL hoy |
|---|---|---|
| Gestionar catálogo | Administrador, Gerente | Igual: `lab.configure` (MIN-CAT-023) |
| Ver precios | Administrador, Gerente, Ver finanzas, Recepción, Recepción y aprobación, Contabilidad | Igual: `orders.view_prices`; Producción no ve precios (MIN-CAT-023, MIN-CAT-024) |

- «Ver precios» es el mismo permiso que usará ORD para los importes de las órdenes y, según D-CLI-13, para ver las
  condiciones comerciales de un cliente. Dónde se define (aquí o en ORD): D-CAT-07.
- En WL, tres consultas del catálogo no declaran permiso (discrepancia 5 del minado): aquí toda operación lo declara
  (GEN-015).

## 3. Requisitos

### 3.1 Conceptos del catálogo (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-001 | Cada laboratorio tiene **su catálogo**. Un concepto tiene código, nombre, tipo de trabajo, categoría, descripción opcional, precio base opcional, estado (activo o desactivado) y orden. Todo concepto pertenece a un laboratorio; no hay conceptos «de nadie». | Prueba de API: crear y leer un concepto; sin laboratorio no se puede guardar (lo impide la base). | WL lo hace (MIN-CAT-001). En WL la columna de laboratorio admite vacío (discrepancia 1): no se hereda; GEN-002, GEN-101 |
| CAT-002 | El **código** no se repite dentro del mismo laboratorio y tipo de trabajo. Código y nombre se guardan sin espacios sobrantes; vacíos se rechazan. | Prueba: código repetido en el mismo tipo, 409; el mismo código en otro laboratorio, se guarda. | WL lo hace (MIN-CAT-002, MIN-CAT-007) |
| CAT-003 | **Tipos de trabajo** de la ola 1a: pendiente (D-CAT-01). WL tiene `fija`, `removible`, `ortodoncia`, `oclusal` e `implanto` (este último oculto y con filas históricas). | — | WL (MIN-CAT-003; duda D4) |
| CAT-004 | **Categorías:** cada tipo de trabajo tiene una lista cerrada de categorías, y el servidor rechaza cualquier otra. Cuáles son: D-CAT-02. | Prueba: una categoría fuera de la lista, 422. | En WL la pantalla ofrece una lista por tipo, pero el servidor acepta cualquier texto (MIN-CAT-004): no se hereda. **Propuesta (D-CAT-02)** |
| CAT-005 | **Unidad de cobro:** cada concepto dice cómo se cobra (por diente, por arcada, por prótesis o por cantidad). | Prueba: un concepto sin unidad de cobro, 422. | En WL la unidad no es un dato: la decide el cálculo según la categoría (MIN-CAT-009). Hacerla un dato visible: **propuesta (D-CAT-03)** |
| CAT-006 | Al editar un concepto, **código y tipo de trabajo no cambian**; lo demás sí. | Prueba: mandar otro código al editar, 422. | WL lo hace (MIN-CAT-008). Lectura por confirmar |
| CAT-007 | Las categorías que son solo atributos (por ejemplo colores) **no llevan precio**, y el servidor lo impide. | Prueba: precio en un concepto de esas categorías, 422. | En WL solo lo oculta la pantalla (MIN-CAT-005). Lectura por confirmar |
| CAT-008 | **Pruebas (try-in):** son conceptos de categoría «prueba», por tipo de trabajo, en secuencia y sin precio. No se ligan a un producto. Cómo las usa una orden es de ORD. | Prueba: crear y ordenar pruebas de un tipo; no aceptan precio. | WL lo hace (MIN-CAT-036). Lectura por confirmar |

### 3.2 Precios (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-010 | El precio es un **decimal exacto con 2 decimales**, no negativo, y la base lo impone. Nunca pasa por números de coma flotante, ni al guardarlo ni al calcular con él. | Prueba: precio negativo o con 3 decimales, 422; escritura directa a la base con negativo, falla. | GEN-140. WL guarda decimal pero calcula en flotante y la base no tiene límite (MIN-CAT-011, riesgo R8): no se hereda |
| CAT-011 | **«Sin precio» y «cuesta cero» son distintos:** vacío significa que el laboratorio aún no le puso precio; 0 significa que es gratis. | Prueba: un concepto sin precio y otro en 0 se leen distinto. | WL lo hace (MIN-CAT-011) |
| CAT-012 | **Qué pasa cuando una orden usa un concepto sin precio: pendiente (D-CAT-04).** En WL el total guardado simplemente lo omite, como si la suma fuera completa (riesgo R3). | — | WL (riesgo R3). La regla es compartida con ORD |
| CAT-013 | Cambiar un precio **no cambia** las órdenes ya guardadas. Cuándo una orden vuelve a tomar precios es de ORD. | — (criterio en ORD) | WL lo hace (MIN-CAT-029). Lectura por confirmar |
| CAT-014 | El precio que ve o usa cada quien lo entrega **el servidor**: el navegador nunca manda un precio de catálogo para una orden. | — (criterio en ORD) | GEN-140. En WL el personal con permiso puede mandar el importe (riesgo R1): no se hereda |
| CAT-015 | Si fijar precios pide comprobación extra (cuatro ojos): pendiente (D-CAT-08). | — | GEN-021. WL no pide nada |

### 3.3 Precios por segmento (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-020 | Un concepto puede tener, además del precio base, **un precio por cada segmento** de clientes del laboratorio (los segmentos son de CLI, CLI-040). | Prueba: fijar y leer el precio de un concepto en un segmento; un segmento de otro laboratorio responde 404 y la base impide ligarlo. | WL lo hace (MIN-CAT-014). En WL la tabla no guarda laboratorio y la base admitiría cruzar dos laboratorios (riesgo R6): no se hereda |
| CAT-021 | **Qué precio le toca a un cliente:** si su segmento está activo y el concepto tiene precio en ese segmento, ese; si no, el precio base. Sin cliente o con el segmento desactivado, el base. | Prueba con tres casos: con precio de segmento, sin precio de segmento, segmento desactivado. | WL lo hace (MIN-CAT-014, MIN-CAT-015) |
| CAT-022 | **Quitar** un precio de segmento es una operación explícita y se guarda: el concepto vuelve al precio base para ese segmento. | Prueba: tras quitarlo, el cliente de ese segmento cotiza a precio base. | Corrige a WL: la pantalla no manda la celda vacía, dice «guardado» y el precio viejo se sigue cobrando (riesgo R4) |
| CAT-023 | Guardar varios precios de segmento a la vez es **todo o nada**. | Prueba: si uno falla, no se guarda ninguno. | Corrige a WL (error E1) |
| CAT-024 | Eliminar un segmento que tiene precios en el catálogo: pendiente, se decide junto con D-CLI-15. En WL se rechaza. | — | WL (MIN-CAT-017) |

### 3.4 Baja y borrado (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-030 | **Desactivar** un concepto lo saca de las órdenes nuevas; las órdenes que ya lo usan lo conservan. | Prueba: un concepto desactivado no se ofrece al capturar; una orden que ya lo tenía sigue leyéndose. | WL lo hace (MIN-CAT-026). No se hereda el fallo por el que, al desactivar **todos** los de una categoría, WL vuelve a aceptar lo desactivado (riesgo R10) |
| CAT-031 | **Eliminar definitivamente** un concepto solo procede si ninguna orden ni prueba lo usa. La orden apunta al concepto por su identificador, no por su código en texto, para que la base lo garantice. | Prueba: eliminar un concepto en uso, 409. | WL lo hace buscando el código como texto, sin garantía de la base (MIN-CAT-027, errores E5 y E6). Si hace falta eliminar o basta desactivar: **propuesta (D-CAT-05)** |

### 3.5 Catálogo inicial (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-040 | **Qué catálogo recibe un laboratorio nuevo: pendiente (D-CAT-06).** En WL recibe una lista de conceptos sin precio (salvo cinco que nacen en 0.00, sin razón clara) y nada de ortodoncia. | — | WL (MIN-CAT-035). `AGENTS.md` §3: lo de fábrica necesita confirmación; `AGENTS.md` §4: sin datos de ejemplo en migraciones |
| CAT-041 | Ningún laboratorio nace **con precios**. Si hay catálogo inicial y su carga falla, el alta del laboratorio falla o queda marcada; no sigue en silencio. | Prueba: un laboratorio nuevo no tiene ningún precio. | Sin precios: WL lo hace (MIN-CAT-035). El fallo silencioso es de WL (error E8): no se hereda |

### 3.6 Bitácora (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-050 | Quedan en la bitácora: alta, edición, desactivación y eliminación de un concepto, y **todo cambio de precio** (base o de segmento) con el valor anterior y el nuevo. Las cifras solo las ve quien tiene «ver precios». Si la entrada no se puede escribir, el cambio no ocurre. | Prueba: cada cambio deja su entrada; con la bitácora fallando no se guarda nada. | GEN-120, GEN-122, AUD-011, AUD-035. WL no deja ningún rastro de los cambios de precio (riesgo R2). Que un cambio de precio cuente como «dinero» de GEN-120: lectura por confirmar |

### 3.7 Pendiente o fuera de la ola 1a
| ID | Requisito | Fuente |
|---|---|---|
| CAT-060 | **Impuestos y moneda: pendiente (D-CAT-09).** WL no sabe si sus precios llevan IVA y no usa moneda en el precio. No se construye nada de impuestos. | WL (MIN-CAT-012; dudas D1, D2, D8) |
| CAT-061 | **Historial y vigencia programada de precios** («a partir del día 1 cuesta X»): no entra. El historial de cambios queda en la bitácora (CAT-050). | WL no lo tiene (duda D7) |
| CAT-062 | **Carga masiva desde archivo: pendiente (D-CAT-10).** WL la tiene (Excel, hasta 200 filas, solo agrega o cambia precios), con un fallo que junta cifras de celdas con texto (riesgo R9). | WL (MIN-CAT-033) |
| CAT-063 | **Asistente de configuración** del catálogo: no entra en la ola 1a. | WL (MIN-CAT-034) |
| CAT-064 | **Precios por clínica:** ola 2, con CLN. | GEN-007, GEN-028 |
| CAT-065 | **Tiempos de entrega, estaciones y rutas:** el catálogo no los define (tampoco en WL). Los minutos por concepto para el calendario de carga son de ORD o PRO. | WL (minado, §4.7) |

## 4. Datos
- **Concepto** (con `laboratorio_id` obligatorio, seguridad por filas real y llaves que incluyen el laboratorio):
  código, nombre, tipo de trabajo, categoría, unidad de cobro, descripción, precio base (decimal exacto, no
  negativo), estado, orden.
- **Precio por segmento** (con `laboratorio_id` propio): concepto, segmento, precio. Uno por concepto y segmento.
- **Dinero:** decimal exacto, nunca flotante (GEN-140). **Datos personales:** ninguno.
- **Para la migración** (tablas de WL en el minado, §6): la exportación de WL no trae los precios por segmento
  (error E7); hay conceptos con categoría vacía o libre y con laboratorio vacío; los de `implanto` son históricos.

## 5. Casos de error
Forma: `{ error: { codigo, mensaje } }`. Sin sesión, 401. Sin permiso, 403. Concepto o segmento de otro laboratorio
o inexistente, 404. Datos inválidos (categoría fuera de lista, precio negativo o mal formado, tipo desconocido), 422.
Código repetido o concepto en uso al eliminar, 409. Bitácora sin escribir: 500 y el cambio no ocurre.

## 6. Fuera de alcance
- El cálculo del importe de una orden, el orden en que entran precio de segmento, descuento del cliente y urgencia, el
  precio manual, y cuándo se recalcula: SPEC de ORD.
- El descuento y el segmento de cada cliente, y la lista de segmentos: SPEC de CLI.
- La urgencia: es un porcentaje por orden, no del catálogo (MIN-CAT-021): SPEC de ORD.
- Qué trabajos piden color («solo metal»): SPEC de ORD.

## 7. Decisiones para David (paquete D-CAT)
**Ninguna está decidida.** La recomendación es del agente.

| ID | Decisión | Qué hace WL hoy | Opciones | Riesgo | Recomendación del agente |
|---|---|---|---|---|---|
| D-CAT-01 | **Tipos de trabajo** de la ola 1a | Cinco: fija, removible, ortodoncia, oclusal e implanto (oculto, con filas históricas) | (a) Los cuatro visibles, e implanto solo si la migración lo necesita; (b) los cinco; (c) que cada laboratorio defina los suyos | (c) cambia todo el cálculo de precios, que en WL depende del tipo | **(a)** |
| D-CAT-02 | **Categorías** por tipo de trabajo | La pantalla ofrece una lista por tipo; el servidor acepta cualquier texto | (a) Lista cerrada, la de WL; (b) texto libre | (b) deja conceptos que no aparecen al capturar (error E9) | **(a)** |
| D-CAT-03 | **Unidad de cobro** | No es un dato: la decide el cálculo según la categoría | (a) Dato visible del concepto, con las cuatro unidades de WL; (b) como WL, escondida en el cálculo | Con (b) nadie puede saber cómo se cobra un concepto sin leer el programa | **(a)** |
| D-CAT-04 | **Concepto sin precio en una orden** | El total guardado lo omite y parece completo | (a) La orden queda «sin importe» y avisa qué concepto falta; (b) no se puede aprobar la orden hasta ponerle precio; (c) como WL | (c) cobra de menos sin que nadie lo note. (b) detiene la captura de un laboratorio que aún no llena su catálogo | **(a)** al capturar y **(b)** al aprobar; se cierra en ORD |
| D-CAT-05 | **Eliminar definitivamente** conceptos | Se puede si nada lo usa | (a) Solo desactivar; (b) eliminar si nada lo usa, como WL | (a) deja en la lista los conceptos creados por error | **(b)** |
| D-CAT-06 | **Catálogo inicial** de un laboratorio nuevo | Lista de fábrica sin precios (cinco en 0.00); ortodoncia vacía | (a) Catálogo vacío; (b) la lista de WL sin precios, como plantilla que el laboratorio puede aceptar o no; (c) la lista de WL sembrada siempre | (a) obliga a capturar cientos de conceptos. (c) impone nombres y códigos que no todos usan | **(b)**, sin los cinco en 0.00 |
| D-CAT-07 | **Permisos** «gestionar catálogo» y «ver precios», sus roles, y si «ver precios» se define aquí o en ORD | Como en la sección 2 | (a) Como la sección 2, y «ver precios» se define aquí porque CAT llega antes que ORD; (b) «ver precios» en ORD | Con (b), CAT no puede ocultar precios hasta que exista ORD | **(a)** |
| D-CAT-08 | ¿**Cambiar precios** pide comprobación extra? | Nada, ni bitácora | (a) Permiso y bitácora; (b) cada laboratorio puede exigir cuatro ojos (GEN-021) | Con (a), un error o una sesión robada cambia precios; se ve después en la bitácora | **(a)** ahora; ofrecer (b) cuando exista cuatro ojos |
| D-CAT-09 | **IVA y moneda** | Ni impuesto ni moneda en el precio; la plantilla dice «MXN» | (a) Los precios son importes sin más, en pesos; lo fiscal llega con facturación; (b) cada laboratorio declara si sus precios llevan IVA (sin valor de fábrica); (c) preguntarlo al cliente | Decidirlo mal obliga a recapturar precios cuando llegue la facturación | **(c)**: es regla fiscal y nadie la ha confirmado |
| D-CAT-10 | **Carga masiva** de precios desde archivo | Existe (Excel, 200 filas, solo precios) | (a) Ola 1a, corrigiendo el fallo de las celdas con texto; (b) ola 1b; (c) no | Sin ella, un laboratorio nuevo captura sus precios uno por uno. Es la función que hace usable el catálogo inicial | **(a)**, si D-CAT-06 es (b) o (c) |

## 8. Para la sesión principal
Se llenará al abrir el PR. Adelanto: la fila §5 de la SPEC general no cambia (CAT depende de LAB y CLI); ORD recibe
de CAT los riesgos R1 y R3 del minado; no hay filas nuevas de LISTA-ARRANQUE salvo que David elija D-CAT-09 (b);
candidata a `docs/PREGUNTAS-CLIENTE.md`: IVA y moneda (D-CAT-09).

## 9. Registro de cambios
- 0.1 (2026-12-13): borrador local del carril B, escrito mientras David decide el paquete D-CLI. Sin `revisor-spec`.
- 0.2 (2026-12-14): David da paso a catálogo («Apruebo cliente»). Se anota el estado de CLI; sin cambios de fondo.
