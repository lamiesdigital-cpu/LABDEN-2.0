# SPEC — Módulo Catálogo de servicios y precios (prefijo CAT)

- **Versión:** 1.0 (**aprobada por David, 2026-12-15**) · **Fecha:** 2026-12-15 · **Depende de:** LAB y CLI (los segmentos de clientes). De él
  depende ORD (el precio de cada orden).
- **Estado de CLI:** SPEC-CLIENTES está aprobada por David (2026-12-14) y en `dev` (PR #47), con D-CLI-13 (quien ve
  precios ve las condiciones de un cliente) y D-CLI-15 (los segmentos viven en CLI) decididas.
- **Fuentes:** SPEC general (GEN-002 a GEN-004, GEN-007, GEN-015, GEN-017, GEN-021, GEN-024, GEN-028, GEN-100,
  GEN-101, GEN-120, GEN-122, GEN-140, GEN-141); SPEC-CLIENTES (CLI-030 a CLI-045);
  **minado de catálogo en Web-LABDEN (WL):** `docs/specs/minado/catalogo-web-labden-2026-12-13.md` (MIN-CAT-001 a
  MIN-CAT-036, riesgos R1 a R10, errores E1 a E9, dudas D1 a D11), sobre WL `origin/main` `4c0a32d`. **Todo lo
  minado está «por validar».**
- **Convenciones:** las de SPEC-CLIENTES: «WL lo hace (MIN-CAT-n)» es evidencia, no decisión; «Propuesta (D-CAT-n)»
  la decide David; «Lectura por confirmar» es interpretación del agente; «Pendiente» no se construye.

**Estado de los requisitos (desde la versión 0.6).** David decidió el paquete D-CAT-01 a D-CAT-12 el 2026-12-14
(sección 7) y confirmó **nueve** lecturas: CAT-006, CAT-007, CAT-008, CAT-010, CAT-025, CAT-031, CAT-050 y las dos de la sección 2. Por eso, en la columna «Fuente»: **«Propuesta (D-CAT-n)» se lee
«decidido por David el 2026-12-14 (D-CAT-n)»**, con la opción que dice la sección 7, y **en esas nueve, «lectura por confirmar» se
lee «lectura confirmada por David el 2026-12-14»**. El 2026-12-15 David decidió además qué se guarda en la carga
masiva con filas malas (CAT-052) y confirmó **solo** estas lecturas del agente: en CAT-052, que el archivo lo lee el
navegador y el servidor valida todo otra vez, el máximo de 200 filas y que cada fila se identifica por tipo de
trabajo y código; en CAT-040, que la plantilla se acepta una sola vez, sobre un catálogo vacío y con «gestionar
catálogo»; CAT-013 y CAT-063. Cada fila dice cuál de sus partes quedó confirmada; lo que diga «por confirmar
todavía» sigue sin confirmar. Lo minado de WL sigue
siendo evidencia por validar.

## 1. Objetivo
El módulo CAT lleva **lo que cada laboratorio ofrece y a qué precio**: sus conceptos (tratamientos, materiales,
extras, pruebas), el precio base de cada uno y los precios distintos por segmento de clientes. De aquí toma ORD los
precios para calcular el importe de una orden.

No calcula el importe de la orden ni decide cuándo se recalcula (ORD), no guarda el descuento ni el segmento de cada
cliente (CLI) y no cobra (COB).

**Qué entra en la ola 1a:** conceptos y su estructura (CAT-001 a CAT-008), precios
(CAT-010 a CAT-016), precios por segmento (CAT-020 a CAT-025), permisos de precio (sección 2), baja y borrado
(CAT-030, CAT-031), catálogo inicial de un laboratorio nuevo (CAT-040, CAT-041) bitácora (CAT-050), listas, tamaños y solo lectura (CAT-051) y la carga masiva de precios desde archivo (CAT-052).

**Qué no entra o queda pendiente:** impuestos y moneda (CAT-060), historial o vigencia programada de precios
(CAT-061), asistente de configuración (CAT-063), precios por clínica (CAT-064),
tiempos de entrega y rutas de producción (CAT-065).

## 2. Usuarios y permisos
Decidido por David (D-CAT-07, 2026-12-14), a partir de lo que WL hace (MIN-CAT-023).

| ID | Rol | Puede | No puede |
|---|---|---|---|
| CAT-R01 | Personal con **«gestionar catálogo»** | Crear, editar, desactivar y eliminar conceptos. Con «ver precios» además: fijar precios base y precios por segmento. | Ver o fijar precios sin «ver precios». Nada de otro laboratorio (GEN-004). |
| CAT-R02 | Personal con **«ver precios»** | Ver los precios del catálogo y de los segmentos. | Cambiarlos sin «gestionar catálogo». |
| CAT-R03 | Todo el personal con relación activa en el laboratorio | Ver los conceptos (código, nombre, tipo, categoría, unidad, estado) para capturar y leer órdenes, **sin ningún precio** (CAT-016). | Ver ningún precio. |
| CAT-R04 | Dentista independiente (portal) | Ver los conceptos activos y **el precio que le toca a él** (CAT-025). | Ver el precio base si a él le toca otro, precios de otros segmentos, ni conceptos desactivados (en WL sí los recibe: riesgo R7). |
| CAT-R05 | Operador de la plataforma | Nada fuera del modo acompañamiento, que es de solo lectura (GEN-011, GEN-110). | Cambiar el catálogo. Ver precios: no, hasta que se decida cómo lee el operador en ese modo (hueco abierto de la SPEC general). |

| Permiso | Roles de partida propuestos | Qué hace WL hoy |
|---|---|---|
| Gestionar catálogo | Administrador, Gerente | Igual: `lab.configure` (MIN-CAT-023) |
| Ver precios | Administrador, Gerente, Ver finanzas, Recepción, Recepción y aprobación, Contabilidad | Igual: `orders.view_prices`; Producción no ve precios (MIN-CAT-023, MIN-CAT-024) |

- «Ver precios» es el mismo permiso que usará ORD para los importes de las órdenes y, por D-CLI-13, para ver las
  condiciones comerciales de un cliente. Se define aquí (D-CAT-07).
- **«Gestionar catálogo» no da «ver precios».** Quien tiene solo el primero administra conceptos sin ver ni tocar
  cifras, y las respuestas que recibe no traen precios. Los roles de partida que lo traen traen los dos.
- En WL, tres consultas del catálogo no declaran permiso (discrepancia 5 del minado). Aquí cada operación declara el
  suyo (GEN-015) y sin él responde 403:

| Operación | Permiso |
|---|---|
| Listar y leer conceptos, sin precios | Ser personal con relación activa en el laboratorio (CAT-R03). Lectura por confirmar: el catálogo sin precios no trae dinero ni datos personales, y hace falta para capturar y leer órdenes |
| Leer precios base y precios por segmento | «Ver precios». La respuesta trae el nombre y el estado de cada segmento con precio, nada más del segmento (lectura por confirmar: CLI-041 reserva la lista de segmentos a quien fija condiciones comerciales) |
| Crear, editar, desactivar, reactivar y eliminar conceptos | «Gestionar catálogo». **Sin «ver precios», estas operaciones no tocan precios** (CAT-016), con una excepción: eliminar un concepto se lleva sus precios por segmento (CAT-031), es legítimo sin «ver precios» y deja su entrada en la bitácora (CAT-050) |
| Fijar un precio base; fijar o quitar un precio por segmento | «Gestionar catálogo» **y** «ver precios» |
| Listar los segmentos en el editor de precios (CLI-041 lo deja a CAT) | «Gestionar catálogo» y «ver precios»; solo nombre y estado del segmento, nunca qué clientes tiene ni cuántos |
| Carga masiva de precios base desde archivo (CAT-052) | «Gestionar catálogo» **y** «ver precios», comprobados antes de leer nada |
| Aceptar la plantilla del catálogo inicial (CAT-040) | «Gestionar catálogo» |
| Catálogo del portal (CAT-025) | Sesión de un dentista independiente del portal de ese laboratorio. Usuarios de clínica: pendiente, con CLN (CAT-064) |
| Leer las entradas de bitácora del catálogo | «Consultar la bitácora» (AUD-030); las cifras, solo con «ver precios» (CAT-050) |

## 3. Requisitos

### 3.1 Conceptos del catálogo (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-001 | Cada laboratorio tiene **su catálogo**. Un concepto tiene código, nombre, tipo de trabajo, categoría, descripción opcional, precio base opcional, estado (activo o desactivado) y orden. Todo concepto pertenece a un laboratorio; no hay conceptos «de nadie». | Prueba de API: crear y leer un concepto; sin laboratorio no se puede guardar (lo impide la base). Prueba de aislamiento con base real: el concepto de otro laboratorio responde 404, igual que uno que no existe. | WL lo hace (MIN-CAT-001). En WL la columna de laboratorio admite vacío (discrepancia 1): no se hereda; GEN-002, GEN-101 |
| CAT-002 | El **código** no se repite dentro del mismo laboratorio y tipo de trabajo. Código y nombre se guardan sin espacios sobrantes; vacíos se rechazan. | Prueba: código repetido en el mismo tipo, 409; el mismo código en otro laboratorio, se guarda. | WL lo hace (MIN-CAT-002, MIN-CAT-007) |
| CAT-003 | **Tipos de trabajo** de la ola 1a: `fija`, `removible`, `ortodoncia` y `oclusal`. `implanto` no se ofrece para conceptos nuevos; existe solo si la migración lo necesita para las filas históricas de WL. Los tipos no los define cada laboratorio. | Prueba: crear un concepto de un tipo fuera de los cuatro, 422. | WL tiene los cinco, `implanto` oculto y con filas históricas (MIN-CAT-003; duda D4). Decidido por David (D-CAT-01, opción a) |
| CAT-004 | **Categorías:** cada tipo de trabajo tiene una lista cerrada de categorías, y el servidor rechaza cualquier otra. Son las de WL (D-CAT-02). | Prueba: una categoría fuera de la lista, 422. | En WL la pantalla ofrece una lista por tipo, pero el servidor acepta cualquier texto (MIN-CAT-004): no se hereda. **Propuesta (D-CAT-02)** |
| CAT-005 | **Unidad de cobro:** cada concepto de una categoría **que puede llevar precio** dice cómo se cobra (por diente, por arcada, por prótesis o por cantidad), **tenga precio o todavía no**. Los de categorías que nunca llevan precio (CAT-007, CAT-008) no la tienen. La regla depende de la categoría, nunca de si el concepto ya tiene precio. Cambiar la unidad de cobro o la categoría de un concepto exige además «ver precios», porque cambia lo que se cobra. | Prueba: un concepto de una categoría que puede llevar precio y sin unidad de cobro, 422, tenga precio o no; cambiar la unidad con solo «gestionar catálogo», 403. | En WL la unidad no es un dato: la decide el cálculo según la categoría (MIN-CAT-009). Hacerla un dato visible es **propuesta (D-CAT-03)**, y las cuatro unidades son una simplificación del agente. Cómo se expresa el modelo «trabajo × material» de WL (MIN-CAT-034): pendiente, se cierra con ORD |
| CAT-006 | Al editar un concepto, **código y tipo de trabajo no cambian**; lo demás sí. | Prueba: mandar otro código al editar, 422. | WL lo hace (MIN-CAT-008). Lectura por confirmar |
| CAT-007 | Las categorías que son solo atributos (por ejemplo colores) **no llevan precio**, y el servidor lo impide. | Prueba: precio en un concepto de esas categorías, 422. | En WL solo lo oculta la pantalla (MIN-CAT-005). Lectura por confirmar |
| CAT-008 | **Pruebas (try-in):** son conceptos de categoría «prueba», por tipo de trabajo, en secuencia y sin precio. No se ligan a un producto. Cómo las usa una orden es de ORD. | Prueba: crear y ordenar pruebas de un tipo; no aceptan precio. | WL lo hace (MIN-CAT-036). Lectura por confirmar |

### 3.2 Precios (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-010 | El precio es un **decimal exacto con 2 decimales**, no negativo y con un máximo, y la base lo impone. **Viaja como texto**, no como número, y nunca pasa por coma flotante, ni al guardarlo ni al calcular con él. El máximo: el de WL, 99,999,999.99 (lectura por confirmar). | Prueba: precio negativo, con 3 decimales, mayor que el máximo o mandado como número, 422; escritura directa a la base con negativo, falla. | GEN-140. WL guarda decimal pero calcula en flotante y la base no tiene límite (MIN-CAT-011, riesgo R8): no se hereda |
| CAT-011 | **«Sin precio» y «cuesta cero» son distintos:** vacío significa que el laboratorio aún no le puso precio; 0 significa que es gratis. | Prueba: un concepto sin precio y otro en 0 se leen distinto. | WL lo hace (MIN-CAT-011) |
| CAT-012 | **Concepto sin precio en una orden:** la orden queda **«sin importe»** y **no se puede aprobar** hasta ponerle precio. Nunca se guarda como total la suma de lo que sí tiene precio. Qué concepto falta lo ve solo quien tiene «ver precios»: a los demás, la marca, el aviso y el rechazo les llegan sin decir qué concepto es (CAT-016). El detalle es de la SPEC de ORD, todavía sin fusionar. | — (criterio en ORD) | Decidido por David (D-CAT-04, opción a). Corrige a WL, donde el total guardado suma solo lo que tiene precio (riesgo R3). Que no delate precios: hallazgo de `revisor-seguridad` (ronda 4); residuo propuesto, por confirmar con David: quien no tiene «ver precios» sabe que a la orden le falta importe, y si la orden tiene un solo concepto, sabe que ese concepto no tiene precio; la salida (ocultar la marca o aceptar el residuo) se cierra con ORD |
| CAT-013 | Cambiar un precio **no cambia** las órdenes ya guardadas. Cuándo una orden vuelve a tomar precios es de ORD. | — (criterio en ORD) | WL lo hace (MIN-CAT-029). Lectura confirmada por David el 2026-12-15 |
| CAT-014 | El precio que ve o usa cada quien lo entrega **el servidor**: el navegador nunca manda un precio de catálogo para una orden. | — (criterio en ORD) | GEN-140. En WL el personal con permiso puede mandar el importe (riesgo R1): no se hereda |
| CAT-015 | Fijar precios **no pide comprobación extra**: bastan los permisos y queda en la bitácora (CAT-050). Cuando exista cuatro ojos (GEN-021), cada laboratorio podrá exigirlo para esta acción; hasta entonces no se construye. | Prueba: con los permisos, el cambio se guarda y deja su entrada. | Decidido por David (D-CAT-08: a ahora, b cuando exista cuatro ojos). GEN-021. WL no pide nada, ni bitácora |
| CAT-016 | A quien no tiene «ver precios», el precio le llega como **«oculto»**, distinto de «sin precio»: no puede saber qué conceptos tienen precio ni cuáles no. Vale también para las respuestas de crear y editar. **Sin «ver precios» nadie cambia un precio:** crear o editar un concepto mandando cualquier campo de precio se rechaza, y editar otros campos **nunca** cambia ni borra el precio guardado. Sin el permiso tampoco se filtra ni se ordena por precio, y ninguna validación responde distinto según el concepto tenga precio o no; tampoco el rechazo al eliminar un segmento (CLI-044, D-CAT-11), que a quien no ve precios no le dice si fue por tener precios o por tener clientes. Las entradas de bitácora de precios (CAT-050) solo se muestran a quien tiene «ver precios». | Prueba: la misma lista con y sin el permiso; sin él, un concepto con precio y otro sin precio se ven iguales. Prueba con solo «gestionar catálogo»: crear con precio, 422; editar el nombre de un concepto con precio deja el precio igual. Prueba por operación de la tabla de la sección 2: 403 sin su permiso. | GEN-017. WL manda el precio vacío (MIN-CAT-024), que se confunde con «sin precio» (CAT-011) |

### 3.3 Precios por segmento (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-020 | Un concepto puede tener, además del precio base, **un precio por cada segmento** de clientes del laboratorio (los segmentos son de CLI, CLI-040). | Prueba: fijar y leer el precio de un concepto en un segmento; un segmento o un concepto de otro laboratorio responde 404, y la base impide ligarlos porque las llaves hacia el concepto y hacia el segmento incluyen el laboratorio. | WL lo hace (MIN-CAT-014). En WL la tabla no guarda laboratorio y la base admitiría cruzar dos laboratorios (riesgo R6): no se hereda |
| CAT-021 | **Qué precio le toca a un cliente:** si su segmento está activo y el concepto tiene precio en ese segmento, ese; si no, el precio base. Sin cliente o con el segmento desactivado, el base. | Prueba con tres casos: con precio de segmento, sin precio de segmento, segmento desactivado. | WL lo hace (MIN-CAT-014, MIN-CAT-015) |
| CAT-022 | **Quitar** un precio de segmento es una operación explícita y se guarda: el concepto vuelve al precio base para ese segmento. | Prueba: tras quitarlo, el cliente de ese segmento cotiza a precio base. | Corrige a WL: la pantalla no manda la celda vacía, dice «guardado» y el precio viejo se sigue cobrando (riesgo R4) |
| CAT-023 | Guardar varios precios de segmento a la vez es **todo o nada**. | Prueba: si uno falla, no se guarda ninguno. | Corrige a WL (error E1) |
| CAT-024 | **Eliminar un segmento que tiene precios** en el catálogo **se rechaza**, sin decir cuántos precios tiene ni cuáles; la base lo impide. Primero se quitan sus precios. | Prueba: eliminar un segmento con un precio, 409 sin detalle; escritura directa a la base, falla. | Decidido por David (D-CAT-11, opción a). WL lo rechaza (MIN-CAT-017). CLI-044 deja esta regla a CAT |
| CAT-025 | **Catálogo del portal.** El dentista lo consulta por una ruta propia, **sin elegir cliente ni segmento**: su ficha sale de la sesión y su segmento, de esa ficha (CLI-034). De cada concepto **activo** recibe un solo precio, ya resuelto con CAT-021, sin decir si es de segmento o base, sin el precio base y sin el segmento. Un concepto activo sin precio le llega como «sin precio». Las rutas del personal no sirven a usuarios del portal. | Prueba: el dentista A no obtiene los precios del segmento de B; un cliente o segmento mandado en la petición se rechaza; un concepto desactivado no aparece; la respuesta no trae precio base ni segmento; una sesión de personal en la ruta del portal, 403. | `AGENTS.md` §4; GEN-004, GEN-024. Corrige a WL, que le entrega el precio base de todo, también lo desactivado (riesgo R7). Si el dentista ve precios antes de pedir: es lo que hace WL; lectura por confirmar |

### 3.4 Baja y borrado (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-030 | **Desactivar** un concepto lo saca de las órdenes nuevas; las órdenes que ya lo usan lo conservan. | Prueba: un concepto desactivado no se ofrece al capturar ni se acepta en una orden nueva, tampoco cuando están desactivados **todos** los de su categoría; una orden que ya lo tenía sigue leyéndose. | WL lo hace (MIN-CAT-026). No se hereda el fallo por el que, al desactivar **todos** los de una categoría, WL vuelve a aceptar lo desactivado (riesgo R10) |
| CAT-031 | **Eliminar definitivamente** un concepto solo procede si ninguna orden ni prueba lo usa; con él se van sus precios por segmento. **Propuesta para ORD (lectura por confirmar):** que la orden apunte al concepto por su identificador, con una llave que incluya el laboratorio, y no por su código en texto, para que sea la base quien lo garantice. | Prueba: eliminar un concepto en uso, 409. | WL lo hace buscando el código como texto, sin garantía de la base (MIN-CAT-027, errores E5 y E6). Si hace falta eliminar o basta desactivar: **propuesta (D-CAT-05)** |

### 3.5 Catálogo inicial (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-040 | **Catálogo inicial de un laboratorio nuevo:** se le ofrece la lista de conceptos de WL **sin ningún precio** (tampoco los cinco que WL deja en 0.00) como **plantilla que el laboratorio acepta o no**. Si no la acepta, empieza con el catálogo vacío. Aceptarla vale **una sola vez y solo sobre un catálogo vacío**; solo inserta, nunca cambia conceptos que ya existan; la acepta quien tiene «gestionar catálogo» y queda en la bitácora con una sola entrada que dice cuántos conceptos cargó. La petición no lleva conceptos: la lista sale solo del servidor. La comprobación de catálogo vacío (sin ningún concepto, tampoco desactivado), la marca de «aceptada», los conceptos y la bitácora van en una sola operación con el laboratorio bloqueado; una carga fallida no cuenta como aceptación. No se acepta en modo acompañamiento ni en solo lectura (CAT-051). La plantilla no va en una migración; dónde vive lo fija el plan. | Prueba: aceptar la plantilla crea los conceptos sin precio y una sola entrada de bitácora; rechazarla deja el catálogo vacío; aceptarla dos veces, o con conceptos ya cargados, 409; dos aceptaciones a la vez, una sale bien y la otra 409; mandar conceptos en la petición, 422; modo acompañamiento, 403. | Decidido por David (D-CAT-06, opción b, sin los cinco en 0.00). WL siembra la lista siempre, con cinco en 0.00 y sin ortodoncia (MIN-CAT-035). `AGENTS.md` §4: sin datos de ejemplo en migraciones. Confirmado por David el 2026-12-15: una vez, catálogo vacío, con «gestionar catálogo», **después del alta** del laboratorio (enmienda de D-CAT-06). Lectura del agente, por confirmar todavía: que solo inserte, la bitácora, la operación única con bloqueo, qué cuenta como vacío y que una carga fallida no cuente. En qué momento de la puesta en marcha se ofrece lo fija LAB |
| CAT-041 | Ningún laboratorio nace **con precios**, tampoco en cero. La plantilla se acepta **después del alta**; si su carga falla, **no queda ningún concepto de ella** y el laboratorio sigue creado, con el catálogo vacío. | Prueba: un laboratorio nuevo no tiene ningún precio; con la carga de la plantilla fallando, no queda ningún concepto de ella, el laboratorio sigue existiendo y se puede volver a aceptar. | Decidido por David (D-CAT-06, enmendada el 2026-12-15: opción b de la pregunta CAT-041 frente a CAT-040). Que se pueda volver a aceptar tras un fallo: lectura del agente, por confirmar (sale de CAT-040: la carga fallida no cuenta). WL nace sin precios salvo cinco en 0.00 (MIN-CAT-035), y si la carga falla sigue en silencio (error E8): no se hereda. No toca el alta del laboratorio |

### 3.6 Bitácora (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| CAT-050 | Quedan en la bitácora: alta, edición, desactivación, reactivación y eliminación de un concepto, la aceptación de la plantilla del catálogo inicial (CAT-040), y **todo cambio de precio** (base o de segmento) con el valor anterior y el nuevo: también **quitar** un precio de segmento (CAT-022), los precios que se pierden al eliminar un concepto y cada precio que cambie la carga masiva (CAT-052). El valor anterior se lee en la misma operación que escribe el nuevo. Las cifras solo las ve quien tiene «ver precios». Si la entrada no se puede escribir, el cambio no ocurre. | Prueba: cada cambio deja su entrada; con la bitácora fallando no se guarda nada; la misma entrada sale con cifras a quien tiene «ver precios» y sin ellas a quien no. | GEN-120, GEN-122, AUD-011, AUD-035. WL no deja ningún rastro de los cambios de precio (riesgo R2). Que un cambio de precio cuente como «dinero» de GEN-120: lectura por confirmar. La aceptación de la plantilla: lectura del agente, por confirmar (CAT-040) |
| CAT-051 | **Listas y tamaños.** La lista de conceptos se entrega por páginas, con un tamaño máximo de página, y nunca se corta sin avisar. Código, nombre y descripción tienen longitud máxima (valores: los fija el plan). El catálogo no se cambia en modo acompañamiento ni cuando el laboratorio esté en un estado de solo lectura (GEN-005, LAB-030: pendiente). | Prueba: un laboratorio con más conceptos que una página los recibe todos al paginar; un nombre demasiado largo, 422; un tamaño de página mayor que el máximo, 422; en modo acompañamiento, cualquier cambio, 403. | Corrige a WL, que corta en 500 sin avisar (error E2). Solo lectura: WL lo hace (MIN-CAT-025) |
| CAT-052 | **Carga masiva de precios desde archivo:** agrega o cambia **precios base** de conceptos que ya existen, hasta 200 filas. Exige «gestionar catálogo» y «ver precios», y el permiso se comprueba antes de leer nada. No carga precios por segmento ni crea conceptos. **Cómo se lee el archivo:** lo lee el navegador; al servidor solo le llegan las filas (como mucho 200, con tope de tamaño de la petición) y **el servidor valida todo otra vez**, sin fiarse de lo que haya leído el navegador. Solo se acepta `.xlsx`; el servidor nunca abre el archivo. **Cada fila** se identifica por **tipo de trabajo y código**; si no coincide con exactamente un concepto activo del laboratorio, se rechaza (un código de otro laboratorio responde igual que uno inexistente). Dos filas del mismo concepto se rechazan las dos. **El precio** debe ser un número limpio: dígitos con hasta 2 decimales, dentro del rango de CAT-010; celda vacía, texto («800 a 900»), fórmula, fecha, notación científica o separadores de miles se rechazan, y nunca se juntan cifras ni se guarda un vacío como 0.00. Valen las mismas reglas que al guardar un precio a mano (CAT-007, CAT-008, CAT-010). **Qué se guarda si hay filas malas:** como WL, **se guardan las filas buenas y se informa de cada mala**, con su número de fila y el motivo (decidido por David el 2026-12-15). Las buenas se guardan juntas, en una sola operación con su bitácora: o entran todas las buenas o ninguna; la validación y la escritura van en esa misma operación, con los conceptos bloqueados, y el valor anterior se lee bajo ese bloqueo. **Antes de guardar** se muestra, por fila, el valor anterior y el nuevo, y qué filas se rechazan; el servidor no se fía de esa vista. Si ninguna fila es buena, no se guarda nada y se responde 422 con el motivo de cada fila. Cada precio cambiado deja su entrada en la bitácora en la misma operación (CAT-050). Los mensajes de rechazo no repiten el texto de la celda en registros ni en la bitácora, y en pantalla se muestra escapado. Hay un tope de cargas por minuto. | Prueba: un archivo con dos filas buenas y una mala guarda las dos, informa la mala con su número de fila y deja dos entradas en la bitácora; «800 a 900» rechaza la fila y no guarda 800900.00; celda vacía no guarda 0.00; el mismo código en dos tipos sin decir el tipo, fila rechazada; fila repetida, las dos rechazadas; la fila 201 o una petición más grande que el tope, 422 o 413 sin procesarla; pasar el tope de cargas por minuto, 429; un archivo sin ninguna fila buena, 422 y nada guardado; dos cargas a la vez sobre el mismo concepto dejan en la bitácora el valor anterior real; solo «gestionar catálogo», 403; código de otro laboratorio, mismo rechazo que uno inexistente; con la bitácora fallando no se guarda nada; modo acompañamiento, 403. | Decidido por David (D-CAT-10, opción a: ola 1a, corrigiendo el fallo; y el 2026-12-15, guardar las buenas e informar de cada mala). WL la tiene: lee el archivo en el navegador, empareja por código y luego por nombre, y guarda las filas válidas (MIN-CAT-033, riesgo R9). Confirmado por David el 2026-12-15: lo lee el navegador y el servidor revalida, 200 filas, fila por tipo y código. Lectura del agente, **por confirmar todavía**: qué es un número limpio, solo `.xlsx`, concepto activo, filas repetidas, permiso antes de leer, vista previa, atomicidad de las buenas, concurrencia, respuesta sin filas buenas y los topes de tamaño y por minuto |

### 3.7 Pendiente o fuera de la ola 1a
| ID | Requisito | Fuente |
|---|---|---|
| CAT-060 | **Impuestos y moneda:** los precios son **importes en pesos, tal como se capturan**, como hoy; el sistema no les suma ni les quita impuestos. **Pendiente ligado a la facturación electrónica:** cuando llegue, cada laboratorio declarará si sus precios incluyen IVA. No se construye nada de impuestos y no va como pregunta al cliente por ahora. | Decidido por David (D-CAT-09, opción a, 2026-12-14). WL no sabe si sus precios llevan IVA y no usa moneda en el precio (MIN-CAT-012; dudas D1, D2, D8) |
| CAT-061 | **Vigencia programada de precios** («a partir del día 1 cuesta X»): no entra en la ola 1a y se pregunta al cliente si la necesita. El historial de cambios queda en la bitácora (CAT-050). | Decidido por David (D-CAT-12, opción a). WL no lo tiene (duda D7) |
| CAT-062 | **Carga masiva desde archivo:** entra en la ola 1a: CAT-052. | D-CAT-10 |
| CAT-063 | **Asistente de configuración** del catálogo: no entra en la ola 1a (lectura confirmada por David el 2026-12-15: es una ayuda de pantalla, no una regla). | WL (MIN-CAT-034) |
| CAT-064 | **Precios por clínica:** ola 2, con CLN. | GEN-007, GEN-028 |
| CAT-065 | **Tiempos de entrega, estaciones y rutas:** el catálogo no los define (tampoco en WL). Los minutos por concepto para el calendario de carga son de ORD o PRO. | WL (minado, §4.7) |

## 4. Datos
- **Concepto** (con `laboratorio_id` obligatorio, seguridad por filas real y llaves que incluyen el laboratorio):
  código, nombre, tipo de trabajo, categoría, unidad de cobro, descripción, precio base (decimal exacto, no
  negativo), estado, orden.
- **Precio por segmento** (con `laboratorio_id` propio y llaves hacia el concepto y hacia el segmento que incluyen
  el laboratorio): concepto, segmento, precio. Uno por concepto y segmento.
- **Dinero:** decimal exacto, nunca flotante (GEN-140). **Datos personales:** ninguno.
- **Para la migración** (tablas de WL en el minado, §6): la exportación de WL no trae los precios por segmento
  (error E7); hay conceptos con categoría vacía o libre y con laboratorio vacío; los de `implanto` son históricos.

## 5. Casos de error
Forma: `{ error: { codigo, mensaje } }`. Sin sesión, 401. Sin permiso, 403. Concepto o segmento de otro laboratorio
o inexistente, 404. Datos inválidos (categoría fuera de lista, precio negativo o mal formado, tipo desconocido), 422.
Código repetido, concepto en uso al eliminar, segmento con precios al eliminarlo (sin decir cuántos; quien ve los clientes de un segmento vacío puede deducir que tiene precios: residuo propuesto, por confirmar con David) o plantilla ya aceptada, 409. Carga masiva: fila inválida, rechazo de esa fila con su motivo; ninguna fila buena o más de 200 filas, 422; petición más grande que el tope, 413; más cargas por minuto que el tope, 429. Bitácora sin escribir: 500 y el cambio no ocurre.

## 6. Fuera de alcance
- El cálculo del importe de una orden, el orden en que entran precio de segmento, descuento del cliente y urgencia, el
  precio manual, y cuándo se recalcula: SPEC de ORD.
- El descuento y el segmento de cada cliente, y la lista de segmentos: SPEC de CLI.
- La urgencia: es un porcentaje por orden, no del catálogo (MIN-CAT-021): SPEC de ORD.
- Qué trabajos piden color («solo metal»): SPEC de ORD.

## 7. Decisiones para David (paquete D-CAT)
**Decididas por David el 2026-12-14.** Aceptó la recomendación del agente en todas, salvo la 09:
01 (a) · 02 (a) · 03 (a) · 04 (a) · 05 (b) · 06 (b), sin los cinco en 0.00 · 07 (a) · 08 (a) ahora y (b) cuando exista
cuatro ojos · **09 (a)** · 10 (a) · 11 (a) · 12 (a).

Sobre la 09, David dijo: importes en pesos tal como se capturan, como hoy; queda como pendiente ligado a la
facturación electrónica (entonces cada laboratorio declarará si sus precios incluyen IVA); no va como pregunta al
cliente por ahora. David confirmó además las nueve lecturas por confirmar que el agente le presentó.

**Enmienda de D-CAT-06 (David, 2026-12-15).** La recomendación aceptada el 2026-12-14 decía que, si la carga del
catálogo inicial falla, falla entera el alta del laboratorio. Eso chocaba con que la plantilla la acepte quien tiene
«gestionar catálogo». David eligió: la plantilla se acepta **después del alta**, por quien tiene ese permiso; si su
carga falla, no queda ningún concepto de ella y el laboratorio sigue creado (CAT-040, CAT-041).

La tabla se conserva como registro de las opciones y riesgos que David tuvo a la vista; la última columna es la
recomendación del agente, que en la 09 **no** es lo decidido.

| ID | Decisión | Qué hace WL hoy | Opciones | Riesgo | Recomendación del agente |
|---|---|---|---|---|---|
| D-CAT-01 | **Tipos de trabajo** de la ola 1a | Cinco: fija, removible, ortodoncia, oclusal e implanto (oculto, con filas históricas) | (a) Los cuatro visibles, e implanto solo si la migración lo necesita; (b) los cinco; (c) que cada laboratorio defina los suyos | (c) cambia todo el cálculo de precios, que en WL depende del tipo | **(a)** |
| D-CAT-02 | **Categorías** por tipo de trabajo | La pantalla ofrece una lista por tipo; el servidor acepta cualquier texto | (a) Lista cerrada, la de WL; (b) texto libre | (b) deja conceptos que no aparecen al capturar (error E9) | **(a)** |
| D-CAT-03 | **Unidad de cobro** | No es un dato: la decide el cálculo según la categoría | (a) Dato visible del concepto, con cuatro unidades (simplificación del agente sobre el cálculo de WL); (b) como WL, escondida en el cálculo | Con (b) nadie puede saber cómo se cobra un concepto sin leer el programa | **(a)** |
| D-CAT-04 | **Concepto sin precio en una orden** | El total guardado suma solo lo que tiene precio; lo demás queda en una lista informativa | (a) La orden queda «sin importe», avisa qué concepto falta y no se puede aprobar hasta ponerle precio; (b) queda «sin importe» pero se puede aprobar; (c) como WL | (c) guarda como total una suma incompleta. (a) detiene la aprobación en un laboratorio que aún no llena su catálogo | **(a)**; se cierra en ORD |
| D-CAT-05 | **Eliminar definitivamente** conceptos | Se puede si nada lo usa | (a) Solo desactivar; (b) eliminar si nada lo usa, como WL | (a) deja en la lista los conceptos creados por error | **(b)** |
| D-CAT-06 | **Catálogo inicial** de un laboratorio nuevo | Lista de fábrica sin precios (cinco en 0.00); ortodoncia vacía | (a) Catálogo vacío; (b) la lista de WL sin precios, como plantilla que el laboratorio puede aceptar o no; (c) la lista de WL sembrada siempre | (a) obliga a capturar cientos de conceptos. (c) impone nombres y códigos que no todos usan | **(b)**, sin los cinco en 0.00. Con (b) o (c) va también CAT-041: si la carga del catálogo inicial falla, falla entera el alta del laboratorio (toca a LAB). **Enmendado por David el 2026-12-15:** la plantilla se acepta después del alta y, si falla, el laboratorio sigue creado |
| D-CAT-07 | **Permisos** «gestionar catálogo» y «ver precios», sus roles, y si «ver precios» se define aquí o en ORD | Los mismos dos permisos y roles; pero tres consultas no piden permiso y el dentista recibe el precio base de todo | (a) Como la sección 2, y «ver precios» se define aquí porque CAT llega antes que ORD; (b) «ver precios» en ORD | Con (b), CAT no puede ocultar precios hasta que exista ORD | **(a)**. Cambia a WL en dos cosas: fijar precios pide los dos permisos (en WL basta `lab.configure`, MIN-CAT-023) y todo el personal puede leer el catálogo sin precios |
| D-CAT-08 | ¿**Cambiar precios** pide comprobación extra? | Nada, ni bitácora | (a) Permiso y bitácora; (b) cada laboratorio puede exigir cuatro ojos (GEN-021) | Con (a), un error o una sesión robada cambia precios; se ve después en la bitácora | **(a)** ahora; ofrecer (b) cuando exista cuatro ojos |
| D-CAT-09 | **IVA y moneda** | Ni impuesto ni moneda en el precio; la plantilla dice «MXN» | (a) Los precios son importes sin más, en pesos; lo fiscal llega con facturación; (b) cada laboratorio declara si sus precios llevan IVA (sin valor de fábrica); (c) preguntarlo al cliente | Decidirlo mal obliga a recapturar precios cuando llegue la facturación | **(c)**: es regla fiscal y nadie la ha confirmado |
| D-CAT-10 | **Carga masiva** de precios desde archivo | Existe (Excel, 200 filas, solo precios) | (a) Ola 1a, corrigiendo el fallo de las celdas con texto; (b) ola 1b; (c) no | Sin ella, un laboratorio nuevo captura sus precios uno por uno. Es la función que hace usable el catálogo inicial | **(a)**, si D-CAT-06 es (b) o (c) |
| D-CAT-11 | **Eliminar un segmento que tiene precios** en el catálogo | Se rechaza | (a) Se rechaza, sin decir cuántos precios tiene ni cuáles, y la base lo impide: primero se quitan sus precios; (b) se elimina y se van sus precios, con bitácora | (b) borra de un golpe una lista de precios entera | **(a)** |
| D-CAT-12 | **Vigencia programada** de precios | No existe | (a) No en la ola 1a, y preguntar al cliente si la necesita; (b) ola 1a | Sin ella, un cambio de precios se captura el mismo día que entra en vigor | **(a)** |

## 8. Para la sesión principal
- **Fila de la tabla §5 de la SPEC general:** CAT, `SPEC-CATALOGO.md`, depende de LAB y CLI, ola 1a. Estado: David dio
  su aprobación el 2026-12-14 condicionada a una ronda limpia y al CI; la ronda 4 no salió limpia; la ronda 5
  tampoco; la ronda 6 (la última, autorizada por David el 2026-12-15) salió limpia y David la **aprobó** (David,
  2026-12-15) con el CI en verde. La etapa la marca la sesión principal.
- **Permisos nuevos para la plantilla de roles (ACC-044):** «gestionar catálogo» y «ver precios», con los roles de la
  sección 2. Regla de David del 2026-12-14: en la ola 1a basta con sumarlos a la plantilla; el mecanismo para
  laboratorios que ya existen, a más tardar al cierre de la ola 1b. Ese plazo falta escribirlo en ACC-044.
- **ORD** (su SPEC aún no está en `dev`): recibe la regla de «sin importe» (CAT-012), los riesgos R1 y R3 del
  minado, que la orden apunte al concepto por identificador (CAT-031) y el modelo «trabajo × material» (CAT-005).
- **LAB:** en qué momento de la puesta en marcha se ofrece la plantilla del catálogo (CAT-040). El alta del
  laboratorio **no** depende de la plantilla: se acepta después y, si su carga falla, el laboratorio sigue creado
  (CAT-041; enmienda de D-CAT-06, David, 2026-12-15).
- **CLI:** CLI-044 (eliminar un segmento) se cierra con CAT-024; quien tiene «ver precios» lee el nombre del segmento
  junto al precio (sección 2), aunque CLI-041 reserve la lista de segmentos.
- **AUD-023:** los cambios de precio, la aceptación de la plantilla y los tipos de CAT-050 entran en la lista cerrada de la bitácora.
- **MIG:** qué hacer con `implanto` y sus filas históricas (CAT-003); los cinco precios en 0.00 de WL no se traen
  como precio (CAT-041).
- **`docs/LISTA-ARRANQUE.md`, fila propuesta:** «Precios del catálogo»: no tienen valor de fábrica y cada laboratorio
  los captura antes de operar. Si faltan, **rechaza**: la orden queda «sin importe» y no se puede aprobar (CAT-012).
- **`docs/AMENAZAS.md`, propuesta:** anotar como riesgo aceptado que cambiar precios no pide comprobación extra
  (D-CAT-08) y que la carga masiva cambia hasta 200 de una vez; queda la bitácora.
- **Pendiente ligado a la facturación electrónica:** si los precios de cada laboratorio incluyen IVA (CAT-060;
  David, 2026-12-14). No es pregunta al cliente por ahora.
- **`docs/PREGUNTAS-CLIENTE.md`, fila propuesta:** si el cliente necesita vigencia programada de precios (D-CAT-12,
  opción a: «preguntar al cliente»).
- **Carga masiva con filas malas** (CAT-052): decidido por David el 2026-12-15: se guardan las buenas y se informa de
  cada mala, como WL.

## 9. Registro de cambios
- 0.1 (2026-12-13): borrador local del carril B, escrito mientras David decide el paquete D-CLI. Sin `revisor-spec`.
- 0.2 (2026-12-14): David da paso a catálogo («Apruebo cliente»). Se anota el estado de CLI; sin cambios de fondo.
- 0.3 (2026-12-14): ronda 1 de `revisor-spec` y `revisor-seguridad`. Tabla de operación y permiso; catálogo del
  portal (CAT-025); precio «oculto» (CAT-016); listas y tamaños (CAT-051); unidad de cobro solo con precio; CAT-031 y
  CAT-041 marcadas como propuesta; D-CAT-11 y D-CAT-12.
- 0.4 (2026-12-14): ronda 2 de los dos revisores. Sin «ver precios» nadie cambia un precio (CAT-016); unidad de
  cobro por categoría; nombre del segmento al leer precios; portal solo para dentista independiente; tamaño máximo de
  página; CAT-041 dentro de D-CAT-06.
- 0.5 (2026-12-14): correcciones menores tras la ronda 3 (sin importantes abiertos): fila CAT-R05, eliminar un
  concepto con precios, rechazo del segmento sin pista, cambiar la unidad de cobro pide «ver precios».
- 0.6 (2026-12-14): David decide D-CAT-01 a D-CAT-12 (acepta las recomendaciones, salvo la 09: opción a) y
  confirma las lecturas. Cambios de fondo: tipos de trabajo (CAT-003), «sin importe» (CAT-012), catálogo inicial
  como plantilla sin precios (CAT-040), eliminar segmento con precios (CAT-024), importes en pesos sin impuestos
  (CAT-060), carga masiva en la ola 1a (CAT-052). Ronda 4 de revisores autorizada por David sobre estos cambios.
- 0.7 (2026-12-14): ronda 4 de revisores: 3 importantes de `revisor-spec` y 3 de `revisor-seguridad`, corregidos
  en el texto: carga masiva (cómo se lee el archivo, cómo se identifica la fila, número limpio, y «qué se guarda»
  como pendiente de David); la confirmación de David se acota a sus nueve lecturas; fila propuesta de
  LISTA-ARRANQUE; «sin importe» sin delatar precios. **Falta una ronda 5, que necesita el OK de David.**
- 0.8 (2026-12-15): David decide la carga masiva con filas malas (se guardan las buenas y se informa de cada mala,
  como WL: CAT-052) y confirma las lecturas que decían «por confirmar todavía» (CAT-013, CAT-040, CAT-052, CAT-063).
  Ronda 5 de revisores autorizada por David sobre los cambios desde la 0.6.
- 0.9 (2026-12-15): ronda 5 de los dos revisores. `revisor-seguridad`: 0 importantes. `revisor-spec`: 2 importantes.
  Uno corregido en el texto: la confirmación de David del 2026-12-15 se acota a lo que se le preguntó (CAT-052,
  CAT-040). El otro necesita a David: CAT-041 frente a CAT-040 (si falla la carga de la plantilla). Menores
  aplicados: vista previa, atomicidad, concurrencia y respuesta sin filas buenas en CAT-052 (lectura del agente);
  residuos «propuestos», no «aceptados»; filas de la carga masiva y de la plantilla en la tabla de permisos; 413 y
  429; la aceptación de la plantilla va a la bitácora.
- 0.10 (2026-12-15): David enmienda D-CAT-06: la plantilla se acepta después del alta, por quien tiene «gestionar
  catálogo»; si su carga falla, no queda ningún concepto de ella y el laboratorio sigue creado (CAT-040, CAT-041,
  sección 8). Ronda 6 autorizada por David sobre estas correcciones; es la última.
- 1.0 (2026-12-15): ronda 6 limpia (0 importantes en `revisor-spec` y en `revisor-seguridad`). Menores aplicados:
  CAT-040 en una sola operación con bloqueo, concurrencia, sin conceptos en la petición, una entrada de bitácora,
  modo acompañamiento; volver a aceptar tras un fallo como lectura del agente; marcas de CAT-013, CAT-050 y
  CAT-063; estado de la sección 8. **Aprobada por David (2026-12-15).**
