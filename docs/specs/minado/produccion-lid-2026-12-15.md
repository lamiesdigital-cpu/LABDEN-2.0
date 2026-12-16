# Minado: PRODUCCIÓN POR ESTACIONES Y RUTAS en LID — 2026-12-15

> Evidencia para que David decida. **No es una SPEC** y no propone cambiar código ni SPEC. Todo lo minado queda
> **«por validar»**: lo que LID hace no es lo que LABDEN 2.0 debe hacer. El sistema se cita siempre como «LID», sin el
> nombre de su cliente. Lo que solo tiene sentido para ese cliente va marcado **«propia del cliente»** y no se propone
> para 2.0. Toda interpretación mía lleva la marca **«lectura del minero»**. No se copió código, datos ni credenciales.
>
> **Aviso sobre los documentos de intención de LID.** `docs/specs/SPEC-PRODUCCION.md` (versión 1.0, aprobada en LID el
> 2026-11-28) y `specs/14-produccion/{spec,plan,tasks}.md` son **documentos, no código**. SPEC-PRODUCCION describe
> pantallas (RP-01 a RP-36, decisiones D-P1 a D-P15) y remite el flujo, la API y los cálculos al código. El `spec.md`
> de 14-produccion (IDs PRO-FR-0xx, pendientes PEND-14-001 a 011, diferencias D-1 a D-18) tiene algunos pendientes que
> dicen «código parcial: ninguno hallado». **Si un documento contradice al código, manda el código** (así se hizo aquí).

## 1. Encabezado

| Dato | Valor |
|---|---|
| Sistema leído | LID, rama local `dev` |
| Commit | `803d37e223b7663ff32a573f33f749215045f06f` (`803d37e`), fecha del commit 2026-12-15 21:18:57 -06:00 |
| Fecha de lectura | 2026-12-15 |
| SPEC contrastadas (LABDEN 2.0, rama `documenta/carril-b-minado-pro-cob`, `93a405d`) | SPEC-GENERAL, SPEC-ORDENES, SPEC-CATALOGO, SPEC-ACCESO, SPEC-NOTIFICACIONES, SPEC-AUDITORIA |
| Alcance | Producción por estaciones y rutas: estaciones, rutas y versiones, elección de ruta, incorporación, flujo de la unidad de producción (UP), escáner de estación, tiempos, tablero, capacidad, salud, permisos, idempotencia, avisos, bitácora |
| Cómo se leyó | Solo `git show dev:<ruta>`, `git grep` y `git ls-tree`, sin checkout, fetch ni pull. No se ejecutó nada de LID ni sus pruebas. |
| No se leyó | `.env*`, carpetas privadas, resultados de pruebas, respaldos, volcados, semillas, datos reales. Tampoco el cuerpo de las pruebas (solo sus títulos), ni las pantallas salvo dos archivos (ver abajo). No se abrió Web-LABDEN ni ninguna otra carpeta. |

**Convención de rutas.** `A/` = `production-board-v2/apps/api/`; `SH/` = `production-board-v2/shared/`;
`M/` = `A/migrations/`; `T/` = `A/test-erp/`. Los números de línea son del commit `803d37e`. Donde solo tengo el rango
de la función, lo cito como rango.

### Archivos leídos (código, completos o en la parte relevante)
`A/src/modulos/produccion.js`, `A/src/dominio/flujo.js`, `A/src/dominio/rutas.js`, `A/src/dominio/ruta-automatica.js`,
`A/src/modulos/rutas.js`, `A/src/modulos/escaneo.js`, `A/src/modulos/tiempos.js`, `A/src/dominio/tiempos.js`,
`SH/flujo/tiempos.js`, `A/src/modulos/tablero-produccion.js`, `A/src/dominio/tablero-produccion.js` (unas 200 de 583
líneas), `A/src/dominio/corte-produccion.js`, `SH/flujo/motor.js` (líneas 1-66 y 144-640 de 876),
`A/src/planificador.js`, `A/src/dominio/custodia.js` (120 de 314), `A/src/dominio/espera-material.js`,
`A/src/commands.js`, `A/src/comun.js` (fragmento), `A/src/dominio/ordenes.js` (1-40),
`A/src/modulos/tablero-ordenes.js` (incorporar, cancelación, entrega), `A/src/modulos/calidad.js` (215-300),
`A/src/modulos/captura-contenido-produccion.js`, `A/src/modulos/captura-instrucciones-produccion.js`,
`A/src/dominio/captura-pruebas-produccion.js`, `A/src/dominio/captura-cambio-productivo-paso.mjs`,
`A/src/dominio/captura-incorporacion.js` (fragmento), `A/src/roles-propuestos.js`, `A/src/ajustes/base.js` (48-85),
`A/src/avisos-catalogo.js`, `SH/produccion-codigo.mjs`, `A/src/security.js` (fragmento).
Migraciones: 022, 032, 040 (primeras 60 líneas), 050, 052, 076, 087 (parcial), 102, 187, 192, 194, 220, 239, 247
(parcial). Pantallas: `EstacionPage.jsx` (líneas 1-90) y `components/flow/accionesUnidad.js`. Documentos de LID:
SPEC-PRODUCCION completo y `14-produccion/spec.md` (secciones 1-2, 4.2, 4.14-4.16, 5-10). Títulos de pruebas (no
cuerpos) de seis archivos, citados abajo.

### Pendiente de minar (no se alcanzó, tope de archivos)
Migraciones 088, 093, 094, 114, 156; `A/src/dominio/custodia.js` (líneas 120-314) y la custodia de inventarios; el resto
de `A/src/dominio/tablero-produccion.js` y de `SH/flujo/motor.js` (líneas 66-144 y 640-876); `EstacionPage.jsx`
(90-209) y `components/produccion`; los cuerpos de las pruebas; la parte de salud de producción más allá de las
proyecciones 087 (cómo se calcula la cobertura en detalle); `plan.md` y `tasks.md` de 14-produccion.

## 2. Resumen de auditoría

No existe aún SPEC-PRODUCCION de 2.0 (SPEC-GENERAL §5: «por escribir», ola 1b). El contraste se hace contra lo que
las SPEC aprobadas ya dicen de producción (ORD-040, ORD-103, ORD-120, CAT-065, GEN y AUD).

| Resultado | Cuántos | Detalle |
|---|---|---|
| Coincide | 3 | GEN-101, CAT-065, GEN-004 (sección 5) |
| Difiere | 6 | ORD-040, GEN-003/102, GEN-100/103, ORD-103, GEN-130, ORD-011 |
| Solo en el código | 104 de 113 reglas | Todas las que no están en las dos filas de arriba; casi todo PRO es nuevo para 2.0 |
| Solo en la SPEC | 3 | ORD-067 (con ACC-056), ORD-122, ORD-124 |
| Riesgos | 10 | Sección 3 |
| Reglas minadas | 113 | `MIN-PRO-LID-001` a `113` (sección 6) |
| Propias del cliente | 9 | Sección 8 |

Nunca declaro que el código «cumple»: «Coincide» significa que la lectura del código y de la SPEC apuntan a la misma
regla, con la evidencia citada. Las pruebas de LID no se ejecutaron.

## 3. Riesgos (siempre arriba)

Cada uno: dónde, caso concreto (entrada → daño). Todos son «lectura del minero» salvo lo literal citado.

| ID | Riesgo | Dónde | Caso concreto |
|---|---|---|---|
| R-01 | **La separación entre laboratorios por RLS se salta.** RLS está activa pero **sin FORCE**, y el dueño de las tablas es superusuario y se salta la regla. | `M/247…:5-6, 94-96` | Una consulta ejecutada con la cuenta dueña (migración, script, error de configuración) lee y escribe UP y rutas de todos los laboratorios. AGENTS §4 pide FORCE y rol sin BYPASSRLS. |
| R-02 | **El laboratorio sale de una constante del servidor, no de la sesión.** Todo el código usa `config.labId` y hay un proceso por laboratorio. | `A/src/modulos/produccion.js` (todas las consultas), `A/src/dominio/flujo.js` (todas) | En 2.0, con un solo sistema para muchos laboratorios, ese supuesto no existe: cada consulta tendría que tomar el laboratorio de la sesión (GEN-003). Copiar el código tal cual mezclaría laboratorios o rompería. |
| R-03 | **Numeración compartida entre laboratorios.** El número de UP (`UP-n`) y el folio de la orden son columnas de identidad globales. | `M/022…:232` (unit_number), folio en la misma migración | En multi-laboratorio, un laboratorio vería saltos en su numeración y podría deducir el volumen de otro. El código `UP-n` del escáner es secuencial y adivinable (acotado por laboratorio). |
| R-04 | **Candados de base globales, sin laboratorio en la clave.** Planificador y recuento de órdenes sin avance. | `A/src/planificador.js:32, 187`; `A/src/modulos/tablero-ordenes.js:900` | Con varios laboratorios, el planificador de uno bloquearía o saltaría la ejecución de otro. |
| R-05 | **El técnico del escáner nunca caduca.** El técnico es el último gafete leído en la tablet. | `A/src/modulos/escaneo.js:59-63` | Un técnico lee su gafete y se va; otra persona escanea UP en esa tablet y todo queda a nombre del primero (inicio, salida, destajo de salud). |
| R-06 | **Gafete sin PIN con lector o cámara.** Solo el modo teclado pide PIN. El código `GAF-<código de empleado>` es predecible. | `A/src/modulos/escaneo.js:72-137`; `SH/produccion-codigo.mjs` | Quien imprima o fotografíe un código de empleado actúa como esa persona en la tablet. No se vio límite de intentos del PIN en el código leído (duda D-09). |
| R-07 | **Datos del paciente y del dentista en listas y búsquedas de producción.** La lista de eventos busca por actor, paciente y folio (`ILIKE`); los motivos libres (causa, espera, cancelación) van a eventos, bitácora y avisos sin filtro. | `A/src/modulos/produccion.js:558-625` | Un motivo escrito como «paciente Juan Pérez…» queda en el evento, en la bitácora y en el cuerpo del aviso. A validar con GEN-131 (las pantallas internas no son los registros técnicos de GEN-130); en el cuerpo de los avisos por correo, ver ORD-106. |
| R-08 | **Código de empleado guardado crudo.** `production_scans.raw_code` guarda lo leído, incluido `GAF-…`. | `M/192…`, `A/src/modulos/escaneo.js:72-137` | La bitácora inmutable de lecturas contiene el identificador de cada persona; no se puede corregir ni borrar. |
| R-09 | **Dispositivos de estación sin caducidad.** La cookie de la tablet vive un año y el dispositivo sigue activo hasta que alguien lo revoca. | `A/src/modulos/escaneo.js:37-38, 52-57, 150` | Una tablet perdida sigue operando estaciones hasta que se revoque a mano. (La BD guarda solo el hash del token y un dispositivo revocado no se reactiva: eso está bien.) |
| R-10 | **Se puede adelantar una UP más allá de Calidad si ya tiene calidad aprobada**, aunque el encabezado de `flujo.js` dice que nunca se omite. | `A/src/dominio/flujo.js:144-164` | Un supervisor adelanta una UP con inspección aprobada de una visita anterior a una estación posterior; el comentario promete otra cosa. Es incongruencia código-comentario (lectura del minero). |

## 4. Errores y huecos de seguridad de LID, y supuestos de «un solo laboratorio» que no sirven en 2.0

### 4.1 Supuestos de un solo laboratorio (no se heredan)
1. `config.labId` constante por proceso (R-02) y proceso por laboratorio con su propio grupo de conexiones.
2. Identidad global de `unit_number` y `folio_number` (R-03).
3. Candados consultivos globales (R-04) y cuenta «Sistema (planificador)» única; el planificador corre dentro de la API
   y su ventana (`scheduler_runs`) es única por laboratorio pero el candado no lo es.
4. Cachés del tablero ligadas a `config` con `WeakMap` (`A/src/dominio/tablero-produccion.js`): una caché por proceso.
5. Una sola zona horaria y un solo calendario por servidor (jornada, `dias_habiles_semana`).
6. Una estación de calidad y una de entrega activas **por laboratorio** (`M/022…:22-23`): no contempla sedes (la
   estación sí tiene `site_id`).
7. El rol de la app y la cuenta dueña (R-01).

### 4.2 Huecos y errores
| Qué | Dónde | Nota |
|---|---|---|
| R-01 a R-10 | arriba | |
| Ajuste `produccion.tablero.medir_tiempo_estacion` definido y sembrado, sin lector encontrado | `A/src/ajustes/base.js:48-85` | Lectura del minero: configuración muerta. `avance_automatico_al_liberar` sí se lee (`A/src/modulos/calidad.js:259`). |
| Estado ASIGNADA existe pero nunca se deriva | `SH/flujo/motor.js:294-301` | Lectura del minero. |
| Esquema Zod admite 400 nodos y el texto dice 200 | `A/src/modulos/rutas.js:650` y `A/src/dominio/rutas.js` | Lectura del minero: tope real incierto (D-05). |
| Tiempo máximo: la BD define `numeric(7,2)` y el código admite 100000 | `M/187…`, `A/src/dominio/tiempos.js` | El valor 100000 exacto no cabe. Borde, lectura del minero. |
| La prioridad de `order_admin` admite «urgente» y el tablero filtra solo normal/alta | `A/src/modulos/tablero-produccion.js` | Decisión de LID (2026-11-18): la prioridad es normal o alta. |
| En `/ordenes/:id/unidades` el 404 se comprueba después de leer las unidades | `A/src/modulos/tablero-produccion.js:136-141` | No filtra datos, pero el orden contradice «comprobar primero» (ORD-102). Lectura del minero. |
| Los tipos de nodo `opcional/condicional/paralelo/decision` se guardan y el motor solo recorre en secuencia | `A/src/dominio/rutas.js` | Decisión de LID (D-4 PRO-01). |
| Orden fijo de líneas «fija, removible, implanto, implante, barras» | `A/src/modulos/rutas.js:230` | Propia del cliente. |

## 5. Contraste contra las SPEC aprobadas de 2.0

### 5.1 Coincide
| # | SPEC | Código | Evidencia |
|---|---|---|---|
| C-1 | GEN-101 (cada dato guarda su laboratorio) | Toda tabla de producción lleva `laboratory_id` | `M/022…`; MIN-PRO-LID-109 |
| C-2 | CAT-065 (el catálogo no define rutas ni tiempos) | El ruteo vive en producción (`catalog_item_routing`, tablas de rutas y tiempos), no en el catálogo | `A/src/modulos/rutas.js:743`; MIN-PRO-LID-017. Nota: LID guarda en su tabla de ruteo una referencia al concepto del catálogo por variante. |
| C-3 | GEN-004 (ajeno = «no encontrado») | Una UP que no existe en el laboratorio, 404 | `A/src/dominio/flujo.js:14-38`; MIN-PRO-LID-043. Como LID tiene un laboratorio por proceso, no prueba el cruce entre laboratorios. |

### 5.2 Difiere (para David, con las tres salidas de REVIEW.md)
| # | Tema | SPEC dice | LID hace | A) prevalece la SPEC | B) prevalece el código y se actualiza la SPEC | C) manda el cliente |
|---|---|---|---|---|---|---|
| D-1 | Estado de la orden | ORD-040: estados y cambios solo los de la tabla; ninguna otra operación (tampoco las estaciones) cambia el estado por fuera | El estado de la orden se **deriva** de sus UP (MIN-PRO-LID-106/107: terminada, entregada, cancelada) y la entrega y la cancelación son registros de producción | PRO no escribe estado; solo pide a ORD el cambio por su tabla | La orden toma «Terminada» automáticamente al estar todas las UP listas | Preguntar si «Terminada» debe ser manual (permiso de ORD-041) o automática |
| D-2 | De dónde sale el laboratorio | GEN-003/102: de la sesión | `config.labId` del servidor (MIN-PRO-LID-110) | Sesión (obligatorio por GEN-003) | No aplica: es un supuesto de un laboratorio por proceso | No hay pregunta al cliente |
| D-3 | Barrera de la base | GEN-100/103: la base impide saltarse la separación; cuenta de la app sin saltos | RLS sin FORCE, dueño superusuario (MIN-PRO-LID-111, R-01) | FORCE y rol sin BYPASSRLS (AGENTS §4) | No aplica | No hay pregunta |
| D-4 | Qué ve el personal de producción | ORD-103: sin «ver todas», solo asignadas y capturadas, y el vínculo caduca | Con `produccion.leer` u `ordenes.leer` se ven **todas** las UP (MIN-PRO-LID-092) | Producción ve por asignación (con PRO se agrega la estación) | Producción ve todas las UP | Preguntar si el técnico debe ver solo lo de su estación |
| D-5 | Datos personales | GEN-130 (registros técnicos) y ORD-106 (avisos por correo); en pantallas internas, a validar con GEN-131 | Búsqueda de eventos por paciente y motivos libres sin filtro (MIN-PRO-LID-113, R-07) | Sin paciente en listas y avisos; motivos con aviso de no escribir datos personales | Se permite en la pantalla interna | No hay pregunta |
| D-6 | Técnico de la orden | ORD-011: técnico asignado a la **orden** (opcional, con permiso) | LID no asigna una persona a la UP: usa la estación, su responsable y el técnico del último gafete (MIN-PRO-LID-062, 047) | Técnico a nivel orden y por estación | Técnico por evento de estación | Preguntar si quieren asignar una UP a una persona |

### 5.3 Solo en la SPEC (el código leído no lo hace)
| # | SPEC | Estado en LID |
|---|---|---|
| S-1 | ORD-067 con ACC-056 (traspaso de órdenes cuando el técnico pierde el acceso, con reintento) | No hallado en producción: la UP no se asigna a una persona. Duda D-04. |
| S-2 | ORD-122 (calendario de carga: minutos por día y por concepto) | LID tiene capacidad por estación y por día, no por concepto. Parcial; ver MIN-PRO-LID-075 a 078. |
| S-3 | ORD-124 (asignación automática de técnico) | No hallada. |

### 5.4 Solo en el código
Las **104 reglas** restantes (todas las de la sección 6 salvo 017, 043, 062, 092, 106, 109, 110, 111 y 113) están solo en el código. De ellas, **8 son de frontera** y van a otros módulos de la ola 2, no a PRO: material (029, 046: INV), bulto y envío (048, 049, 055: LOG) y destajo (041, 056, 095: DES). Las **96** que quedan son
candidatas a requisito nuevo de PRO «por validar». Las propias del cliente (sección 8) no se proponen. Las que
describen un hueco (R-01 a R-10) **no deben pasar** a 2.0 tal como están.

## 6. Reglas minadas (todas «por validar»)

Formato: **Req** (CUANDO→ENTONCES) o **Inv** (invariante). «Entidades» en español llano; los nombres de tabla de LID
están en inglés. «Prueba» = título de prueba de LID que parece cubrirla (no ejecutada). Donde no hay, «sin prueba hallada».

### 6.1 Estaciones y su catálogo
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-001 | Inv | Toda estación es de tipo operativa, calidad o entrega. Solo una de calidad y una de entrega pueden estar activas por laboratorio. | estación | `M/022…:22-23` | `rls-produccion` (estaciones) |
| MIN-PRO-LID-002 | Req | CUANDO quien tiene `produccion.configurar` crea una estación con código `^[a-z][a-z0-9_]{1,30}$`, nombre, tipo, orden, responsable y sede válidos → ENTONCES queda creada; responsable y sede se validan. Escenario: código con mayúscula → 422. | estación, usuario, sede | `A/src/modulos/rutas.js:412-440` | sin prueba hallada |
| MIN-PRO-LID-003 | Req | CUANDO se intenta desactivar o cambiar el tipo de una estación en uso (UP en curso o ruta publicada) → ENTONCES se rechaza. | estación, ruta | `A/src/modulos/rutas.js:471-513` | sin prueba hallada |
| MIN-PRO-LID-004 | Inv | No hay borrado de estaciones; solo se desactivan. | estación | `A/src/modulos/rutas.js:471-513` (lectura del minero: no hay ruta de borrado) | — |
| MIN-PRO-LID-005 | Req | CUANDO se reordenan las estaciones → ENTONCES se guarda un orden único y se revisa la versión. | estación | `A/src/modulos/rutas.js:443-469` | sin prueba hallada |
| MIN-PRO-LID-006 | Inv | Cada estación puede marcar `bloquea_paradas`: nulo o falso solo avisa; verdadero detiene (ver 050). | estación | `M/239…`; `A/src/dominio/flujo.js:54-79` | `escaneo` (DEC-4) |
| MIN-PRO-LID-007 | Req | CUANDO se crea o edita una línea de producción → ENTONCES se valida y se guarda con revisión. | línea | `A/src/modulos/rutas.js:518-564` | sin prueba hallada |
| MIN-PRO-LID-008 | Inv | Cada estación tiene atributos: en tablero (sí/no), responsable, sede, descripción, orden. | estación | `A/src/modulos/produccion.js:353-354` | — |

### 6.2 Rutas y versiones
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-009 | Inv | Una versión de ruta pasa de borrador a publicada y a archivada; hay a lo sumo un borrador y una publicada por ruta. | ruta, versión | `M/022…:61`; `A/src/dominio/rutas.js` | `rutas` |
| MIN-PRO-LID-010 | Req | CUANDO la versión está publicada o archivada → ENTONCES sus nodos no se editan. Los nodos solo cambian en borrador. Máximo declarado 200 nodos. | versión, nodo | `A/src/modulos/rutas.js:650`; `A/src/dominio/rutas.js` | `rutas` |
| MIN-PRO-LID-011 | Req | CUANDO se publica un borrador → ENTONCES se exige: último nodo = Entrega (único), al menos un nodo de Calidad antes, Calidad y Entrega obligatorios, estaciones activas. Escenario: ruta sin nodo de Calidad → rechazada. | versión | `A/src/modulos/rutas.js:671-704`; `A/src/dominio/rutas.js` | `rutas` |
| MIN-PRO-LID-012 | Inv | La base repite la regla de publicación (disparador `guard_route_publication`). | versión | `M/032…` (lectura del minero) | `rutas` |
| MIN-PRO-LID-013 | Req | CUANDO la ruta publicada tiene pasos sin tiempo, está inactiva, no tiene variantes asignadas, tiene recetas con nodo inexistente o no tiene nodo operativo antes de Calidad → ENTONCES solo advierte. | versión | `A/src/modulos/rutas.js:260` | `rutas` |
| MIN-PRO-LID-014 | Inv | Las UP en curso conservan la versión de la ruta con que se crearon aunque se publique otra. | UP, versión | `A/src/dominio/flujo.js:14-38` | `rutas` |
| MIN-PRO-LID-015 | Inv | Los tipos de nodo son obligatorio, opcional, condicional, paralelo y decisión; el motor **solo recorre en secuencia** (los demás son referencia). | nodo | `A/src/dominio/rutas.js` (D-4 PRO-01 de LID) | — |
| MIN-PRO-LID-016 | Inv | El código de ruta cumple `^[A-Z][A-Z0-9-]{2,39}$`; el código de nodo es estable entre versiones (lo usan recetas y tiempos). | ruta, nodo | `A/src/dominio/rutas.js` | — |
| MIN-PRO-LID-017 | Req | CUANDO se asigna una ruta propuesta a una variante de un concepto → ENTONCES queda en el ruteo del catálogo, que es la propuesta por defecto. | ruteo, concepto | `A/src/modulos/rutas.js:743` | `rutas-alternas` |
| MIN-PRO-LID-018 | Req | CUANDO se archiva o descarta una versión → ENTONCES se permiten solo las transiciones borrador→descartada/publicada y publicada→archivada. | versión | `A/src/modulos/rutas.js:707, 724`; `TRANSICIONES_VERSION` | `rutas` |

### 6.3 Elección de la ruta de una orden
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-019 | Req | CUANDO el laboratorio declara una ruta alterna para una variante → ENTONCES debe dar motivo; retirarla también lleva motivo; no se borra. | alterna | `A/src/modulos/rutas.js:786, 823` | `rutas-alternas` |
| MIN-PRO-LID-020 | Req | CUANDO la alterna lleva condición por metal (impreso o colado) o por prueba (código y si lleva prueba) → ENTONCES solo aplica si la orden la cumple. La condición por metal es **propia del cliente**; la de prueba es general (lectura del minero). | alterna | `M/220…`; `A/src/dominio/ruta-automatica.js:21-47` | `ruta-metal-220` |
| MIN-PRO-LID-021 | Req | CUANDO se incorpora sin ruta pedida y el concepto tiene alternas → ENTONCES gana la que cumple más condiciones. Empate → 409 `RUTA_AMBIGUA`. Condición de metal sin metal indicado → 409 `METAL_SIN_INDICAR`. Si ninguna cumple, queda la propuesta. | alterna | `A/src/dominio/ruta-automatica.js:21-47` | `ruta-metal-220` (c, d) |
| MIN-PRO-LID-022 | Req | CUANDO alguien con permiso pide una ruta manual → ENTONCES solo vale hacia una alterna vigente, con motivo y estación inicial activa; prevalece sobre la automática. | alterna | `A/src/dominio/ruta-automatica.js:73-86` | `rutas-alternas` |
| MIN-PRO-LID-023 | Inv | Cada ajuste de ruta (automático o manual) queda en un registro inmutable, en la historia de la orden y en la auditoría. | ajuste | `A/src/dominio/ruta-automatica.js`; `work_route_adjustments` | `rutas-alternas` |
| MIN-PRO-LID-024 | Req | CUANDO una ruta alterna pasa a ser la propuesta → ENTONCES deja de ser alterna (se retira con su motivo). | alterna | `A/src/modulos/rutas.js:786` | `rutas-alternas` (cuarta) |
| MIN-PRO-LID-025 | Req | CUANDO se incorpora y la ruta activa no tiene versión publicada → ENTONCES 409 `RUTA_NO_PUBLICADA`. | ruta | `A/src/dominio/flujo.js:318-340` | `rutas` |

### 6.4 Incorporación a producción
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-026 | Req | CUANDO no está configurado el modo de incorporación (orden completa o por trabajos) → ENTONCES 409 `CONFIGURACION_PENDIENTE`. | ajuste | `A/src/modulos/tablero-ordenes.js:931` | sin prueba hallada |
| MIN-PRO-LID-027 | Req | CUANDO se incorpora → ENTONCES se exige `ordenes.revisar` y orden aprobada. | orden | `A/src/modulos/tablero-ordenes.js:931` | sin prueba hallada |
| MIN-PRO-LID-028 | Req | CUANDO se incorpora un trabajo → ENTONCES se crea **una UP por trabajo** en el nodo 1 de la versión publicada. Escenario: segunda incorporación del mismo trabajo → rechazada por la restricción única (`laboratorio, trabajo`). | UP, trabajo | `A/src/dominio/flujo.js:318-340`; `M/022…:242` | `rutas-alternas` |
| MIN-PRO-LID-029 | Req | CUANDO la UP nace y hay reservas de material en «faltante» → ENTONCES queda **en espera** con motivo «Falta de material», a nombre de la cuenta «Sistema (planificador)»; se libera sola al llegar el material (FIFO, prioridad alta primero). Liberarla a mano exime solo del faltante en curso. | UP, reserva | `A/src/dominio/espera-material.js` | sin prueba hallada |
| MIN-PRO-LID-030 | Inv | El código de UP es `UP-<número>`, con el número como identidad global (ver R-03). | UP | `M/022…:232` | — |

### 6.5 Flujo de la UP: entrada, salida, adelanto, regreso
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-031 | Req | CUANDO se avanza una UP → ENTONCES se completa el nodo actual y entra al siguiente; se completan los retrabajos abiertos de esa estación. | UP, evento | `A/src/dominio/flujo.js:121-141` | `produccion-concurrencia` |
| MIN-PRO-LID-032 | Req | CUANDO la UP está en Calidad y no tiene inspección aprobada → ENTONCES 409 `CALIDAD_PENDIENTE`. | UP | `A/src/dominio/flujo.js:121-141` | sin prueba hallada |
| MIN-PRO-LID-033 | Req | CUANDO se avanza desde el último nodo → ENTONCES 409 `FIN_DE_RUTA`; la entrega es un registro explícito. | UP | `A/src/dominio/flujo.js:121-141` | sin prueba hallada |
| MIN-PRO-LID-034 | Req | CUANDO la UP entra a Calidad → ENTONCES su calidad queda `pendiente`; CUANDO pasa a Entrega con calidad aprobada → ENTONCES queda `lista`. | UP | `A/src/dominio/flujo.js:82-89` | sin prueba hallada |
| MIN-PRO-LID-035 | Inv | Una UP «lista» exige calidad aprobada (la base lo impide). | UP | `M/022…:241` | — |
| MIN-PRO-LID-036 | Req | CUANDO ya se inició la UP en el nodo actual y se inicia otra vez → ENTONCES 409 `YA_INICIADA`. | UP | `A/src/dominio/flujo.js:294-315` | sin prueba hallada |
| MIN-PRO-LID-037 | Req | CUANDO un supervisor adelanta una UP con motivo → ENTONCES el destino debe ser posterior; no puede omitir Calidad si no está aprobada (409 `NO_SE_PUEDE_OMITIR_CALIDAD`); queda un evento `excepcion`. Ver R-10. | UP | `A/src/dominio/flujo.js:144-164`; `A/src/modulos/produccion.js:674-685` | sin prueba hallada |
| MIN-PRO-LID-038 | Req | CUANDO se regresa una UP → ENTONCES exige causa; el destino debe ser anterior; la calidad vuelve a `pendiente`. Tipos: retorno operativo, retrabajo, corrección de ubicación, movimiento excepcional. | UP | `A/src/dominio/flujo.js:255-292` | sin prueba hallada |
| MIN-PRO-LID-039 | Req | CUANDO el tipo es `retrabajo` → ENTONCES se abre un registro de retrabajo `en_proceso` en la estación destino. | retrabajo | `A/src/dominio/flujo.js:255-292` | `cancelacion-produccion` (retrabajo abierto) |
| MIN-PRO-LID-040 | Req | CUANDO el ajuste `produccion.tablero.permitir_devolucion` es falso → ENTONCES solo supervisores regresan (409 `DEVOLUCION_DESHABILITADA`). | ajuste | `A/src/modulos/produccion.js:687-710` | sin prueba hallada |
| MIN-PRO-LID-041 | Inv | Los avances de tipo «corrección de ubicación» o «adelanto» no generan destajo. | visita | `A/src/dominio/flujo.js:112-118` | — |
| MIN-PRO-LID-042 | Req | CUANDO la UP está en espera → ENTONCES no avanza, no regresa, no inicia ni se entrega, y el escáner la rechaza. Poner en espera dos veces → 409 `YA_EN_ESPERA`; liberar sin espera → 409 `SIN_ESPERA`. | UP | `A/src/dominio/flujo.js:294-315`; `A/src/modulos/produccion.js:725-749` | `escaneo` |
| MIN-PRO-LID-043 | Req | CUANDO se actúa sobre una UP → ENTONCES se bloquea la fila, se compara la revisión esperada (409 `REVISION_CAMBIO`) y se rechazan las entregadas, canceladas y en espera; si no existe en el laboratorio, 404. | UP | `A/src/dominio/flujo.js:14-38` | `produccion-concurrencia` |
| MIN-PRO-LID-044 | Inv | Una UP entregada o cancelada no cambia su identidad ni se reabre (disparador `guard_production_unit`). | UP | `M/022…`, `M/052…` | — |
| MIN-PRO-LID-045 | Req | CUANDO se entrega una UP → ENTONCES solo las listas y no en espera; las pruebas abiertas piden confirmar con motivo (422 `AVISO_SIN_MOTIVO`); crea la entrega y sus partidas; cancela las reservas pendientes del trabajo; avisa del material sobrante en custodia. | UP, entrega | `A/src/dominio/flujo.js:344-401`; `A/src/modulos/tablero-ordenes.js:1085-1094` | sin prueba hallada |

### 6.6 Custodia (qué existe en LID)
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-046 | Inv | La «custodia de producción» de LID es de **material** entregado al trabajo (asignado, pendiente, en devolución, devuelto, consumido, perdido, no apto, baja). Pertenece a inventarios, no al flujo de la UP. | custodia | `M/040…` | `custodia-produccion` |
| MIN-PRO-LID-047 | Inv | «Quién tiene el trabajo» se deduce de: la estación actual, su responsable, el técnico del último evento y la custodia del bulto logístico. No hay asignación de la UP a una persona. Lectura del minero. | UP, estación | `A/src/modulos/produccion.js:353-354` | — |
| MIN-PRO-LID-048 | Req | CUANDO la UP está en un bulto sellado o en un envío en ruta → ENTONCES no se mueve ni se cancela (409 `UNIDAD_EN_RUTA`, `BULTO_SELLADO`). | UP, bulto | `A/src/dominio/flujo.js:166-235` | `cancelacion-produccion` (Logística) |
| MIN-PRO-LID-049 | Req | CUANDO se regresa o cancela una UP en un envío abierto → ENTONCES su partida sale del envío con el motivo y se anota en la custodia del bulto. El orden de bloqueo es envíos, luego orden administrativa, luego UP. | UP, envío | `A/src/dominio/flujo.js:166-235` | `cancelacion-produccion` |

### 6.7 Bloqueos que detienen
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-050 | Req | CUANDO una estación con `bloquea_paradas` verdadero tiene un equipo bloqueado vigente y la UP entra → ENTONCES 409 `ESTACION_BLOQUEADA`. Si la estación solo avisa, no detiene. | estación, equipo | `A/src/dominio/flujo.js:54-79` | `escaneo` (DEC-4) |
| MIN-PRO-LID-051 | Req | CUANDO un supervisor fuerza el bloqueo con motivo (hasta 500 caracteres) → ENTONCES se permite; sin permiso 403, sin motivo 422; deja evento `excepcion`, evento de orden y auditoría. | UP | `A/src/dominio/flujo.js:54-79`; `A/src/modulos/produccion.js:649-672` | `escaneo` |
| MIN-PRO-LID-052 | Req | CUANDO la calidad fue rechazada o falta material → ENTONCES el tablero muestra la UP como BLOQUEADA y el escáner no la mueve. | UP | `SH/flujo/motor.js:294-301`; `A/src/modulos/escaneo.js:72-137` | `escaneo` |

### 6.8 Cancelación en producción
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-053 | Req | CUANDO se cancela una orden → ENTONCES sus UP en flujo o listas pasan a canceladas; las entregadas no se tocan; se cancelan los retrabajos abiertos. | orden, UP | `A/src/dominio/flujo.js:415-445`; `A/src/modulos/tablero-ordenes.js:756-782` | `cancelacion-produccion` (1, 2) |
| MIN-PRO-LID-054 | Req | CUANDO la orden llegó alguna vez a «Terminada» → ENTONCES no se cancela (409 `ORDEN_TERMINADA`), aunque una UP haya vuelto a producción. La base lo repite (migración 072). | orden | `A/src/modulos/tablero-ordenes.js:772-776` | `cancelacion-produccion` (3) |
| MIN-PRO-LID-055 | Req | CUANDO una UP está en un bulto sellado o en ruta → ENTONCES no se cancela hasta retirarla. | UP | `A/src/dominio/flujo.js:166-235` | `cancelacion-produccion` (3) |
| MIN-PRO-LID-056 | Inv | El destajo de los pasos hechos se paga normal aunque la orden se cancele. | participación | `A/src/dominio/flujo.js:415-445` | `cancelacion-produccion` (2) |
| MIN-PRO-LID-057 | Inv | La base exige que la orden se cancele en la misma operación que sus UP (disparador diferido). | orden, UP | `M/052…` | — |
| MIN-PRO-LID-058 | Req | CUANDO se cancela un trabajo suelto → ENTONCES solo se cancela su UP con las mismas reglas. | trabajo, UP | `A/src/dominio/flujo.js:449-468` | sin prueba hallada |

### 6.9 Retrabajo y regreso
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-059 | Req | CUANDO Calidad rechaza con no conformidad y devuelve la UP → ENTONCES no exige `produccion.supervisar`; cualquier otro regreso (retrabajo desde el tablero incluido) sí. | UP | `A/src/modulos/produccion.js:687-710`; `A/src/dominio/flujo.js:255-292` | sin prueba hallada |
| MIN-PRO-LID-060 | Req | CUANDO se completa el nodo de la estación con retrabajo abierto → ENTONCES el retrabajo se cierra (`retrabajo_completado`). | retrabajo | `A/src/dominio/flujo.js:91-100` | sin prueba hallada |
| MIN-PRO-LID-061 | Req | CUANDO la inspección aprueba y `avance_automatico_al_liberar` está activo → ENTONCES la UP avanza sola. Pertenece a calidad; se anota por el efecto en el flujo. | UP | `A/src/modulos/calidad.js:259` | sin prueba hallada |

### 6.10 Escáner de estación
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-062 | Req | CUANDO la tablet lee un gafete → ENTONCES ese técnico queda activo en la tablet (sin caducidad). Todo lo que se escanee después va a su nombre. Ver R-05. | tablet, personal | `A/src/modulos/escaneo.js:59-63` | `escaneo` (2 y 3) |
| MIN-PRO-LID-063 | Inv | La estación sale de la cookie de la tablet, nunca del cuerpo; la base guarda solo el hash del token; un dispositivo revocado no se reactiva. | dispositivo | `A/src/modulos/escaneo.js:37-38, 52-57` | `escaneo` (2, 5) |
| MIN-PRO-LID-064 | Req | CUANDO alguien con `produccion.configurar` registra una tablet → ENTONCES queda ligada a una estación; revocarla es definitivo. | dispositivo | `A/src/modulos/escaneo.js:150, 168` | `escaneo` (5) |
| MIN-PRO-LID-065 | Req | CUANDO se lee una UP → ENTONCES se rechaza si: hay lectura igual del mismo dispositivo y UP en menos de 1 s (duplicada), no hay técnico, la UP no está en la estación de la tablet, faltan materiales o la calidad fue rechazada. | UP, lectura | `A/src/modulos/escaneo.js:72-137` | `escaneo` (3, 7) |
| MIN-PRO-LID-066 | Req | CUANDO la UP no está iniciada → ENTONCES la lectura es `inicio`; si ya lo está, `salida` (avanza con las reglas del flujo, sin participación de destajo). | UP | `A/src/modulos/escaneo.js:72-137` | `escaneo` (3) |
| MIN-PRO-LID-067 | Inv | Cada lectura (aceptada o rechazada, con motivo) queda en una bitácora inmutable con el código crudo y la fuente (lector, manual, cámara). | lectura | `M/192…`; `A/src/modulos/escaneo.js:72-137` | `escaneo` |
| MIN-PRO-LID-068 | Req | CUANDO se teclea a mano → ENTONCES se exige el código corto con dígito verificador (Luhn) y el gafete tecleado exige PIN de 4 a 8 dígitos (guardado con scrypt). | UP, gafete | `SH/produccion-codigo.mjs`; `A/src/modulos/escaneo.js:190-215` | `escaneo` (4, 6) |
| MIN-PRO-LID-069 | Req | CUANDO se rechaza un movimiento del escáner → ENTONCES el rechazo se registra sin deshacer la lectura (punto de retorno). | lectura | `A/src/modulos/escaneo.js:72-137` | `escaneo` |

### 6.11 Tiempos y estándares
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-070 | Req | CUANDO quien tiene `produccion.configurar` guarda los tiempos de una ruta (o ruta+producto) → ENTONCES se reemplaza el juego completo, con revisión; no versiona la ruta y vale para las UP en curso. | juego de tiempos | `A/src/modulos/tiempos.js`; `M/187…` | `tiempos` |
| MIN-PRO-LID-071 | Inv | Cada paso lleva mínimo y máximo con unidad (min, h, día) por código de nodo; sin juego, valen los minutos estimados del nodo. | paso | `A/src/dominio/tiempos.js`; `SH/flujo/tiempos.js` | `tiempos` |
| MIN-PRO-LID-072 | Req | CUANDO se calcula un tiempo → ENTONCES se usa el máximo (o el mínimo si solo hay mínimo). «Día» = `jornada_horas` del ajuste de plazos; sin jornada, el resultado es nulo. | paso | `SH/flujo/tiempos.js` | `tiempos` |
| MIN-PRO-LID-073 | Req | CUANDO dos guardados chocan → ENTONCES 409 `REVISION_CAMBIO`; el índice único se traduce al mismo error. | juego | `A/src/modulos/tiempos.js` | `tiempos` |

### 6.12 Planificador, capacidad y SLA
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-074 | Req | CUANDO se calcula el SLA de una UP → ENTONCES holgura = fecha compromiso (fin de día) − estimado de llegada (ahora + espera base + minutos estándar restantes). Holgura menor que cero = incumplido; menor que `umbral_riesgo_horas` = en riesgo; sin umbral no se supone; entregadas: cumplido o incumplido según la entrega. | UP | `SH/flujo/motor.js:144-640` | `consultas-produccion` |
| MIN-PRO-LID-075 | Req | CUANDO se calcula la capacidad de una estación → ENTONCES utilizada = procesadas hoy + en proceso; disponible = total − utilizada (puede ser negativa); reservada = el menor entre disponible y las que llegan; libre = disponible − reservada; utilización = utilizada ÷ total. | estación | `SH/flujo/motor.js` (capacidad); ajuste `produccion.capacidad` | `consultas-produccion` |
| MIN-PRO-LID-076 | Req | CUANDO la utilización supera los umbrales de `produccion.restricciones` → ENTONCES la saturación es normal, alta o saturada. | estación | `SH/flujo/motor.js` | sin prueba hallada |
| MIN-PRO-LID-077 | Inv | El cuello de botella solo se señala si hay pesos configurados (utilización, espera, WIP, riesgo); sin pesos no se señala. Prioridad: crítica ≥75, alta ≥50, media ≥30. | estación | `SH/flujo/motor.js` (DEF-05) | sin prueba hallada |
| MIN-PRO-LID-078 | Req | CUANDO se pide el pronóstico semanal → ENTONCES usa `dias_habiles_semana`; los costos de referencia solo los ve quien tiene permisos de economía. | pronóstico | `SH/flujo/motor.js`; ajuste `produccion.costos` | sin prueba hallada |
| MIN-PRO-LID-079 | Req | CUANDO corre el planificador → ENTONCES solo si está encendido (apagado de fábrica), con frecuencia de 5 a 10080 minutos sin valor de fábrica, interruptor por tarea, una ejecución por ventana, a nombre de la cuenta «Sistema (planificador)». | tarea | `A/src/planificador.js`; `M/076…` | `planificador` |
| MIN-PRO-LID-080 | Req | CUANDO corre la tarea `ordenes.sin_avance` → ENTONCES avisa de órdenes sin avance (la única tarea de órdenes y producción). | aviso | `A/src/planificador.js`; `A/src/modulos/tablero-ordenes.js:900` | `planificador` |

### 6.13 Tablero
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-081 | Inv | Estados mostrados (derivados): CREADA, EN_COLA, ASIGNADA, EN_PROCESO, INSPECCION, RETRABAJO, BLOQUEADA, EN_ESPERA, COMPLETADA, ENTREGADA. ASIGNADA nunca se deriva. | UP | `SH/flujo/motor.js:294-301` | `consultas-produccion` |
| MIN-PRO-LID-082 | Inv | Precedencia: entregada, en espera, retrabajo, bloqueada, completada, inspección, en proceso, en cola. | UP | `SH/flujo/motor.js:294-301` | `consultas-produccion` |
| MIN-PRO-LID-083 | Req | CUANDO se lee el tablero → ENTONCES por «cortes» consultables, con filtros de categoría, prioridad (normal o alta), SLA y vista (tablero, riesgo, inspección); las entregadas se limitan a una ventana de 30 días. | UP | `A/src/modulos/tablero-produccion.js`; `A/src/modulos/produccion.js:243-292` | `consultas-produccion` |
| MIN-PRO-LID-084 | Req | CUANDO quien lee no tiene permiso de economía, costos, comercial, no conformidades o inteligencia → ENTONCES esos campos se recortan de cada fila (`amount_share` incluido). | fila | `A/src/dominio/tablero-produccion.js`; `A/src/modulos/produccion.js:333-338` | `consultas-produccion` |
| MIN-PRO-LID-085 | Req | CUANDO se piden los eventos → ENTONCES se filtran por grupo (asignación, proceso, inspección, regreso, calidad, entrega, excepción, espera, evidencia) con cursor estable. | evento | `A/src/modulos/produccion.js:558-625` | sin prueba hallada |
| MIN-PRO-LID-086 | Req | CUANDO se pide el detalle de una UP o sus eventos y no existe → ENTONCES 404. | UP | `A/src/modulos/produccion.js:541-551`; `A/src/modulos/tablero-produccion.js` | sin prueba hallada |

### 6.14 Salud de producción
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-087 | Inv | Las proyecciones `health_production_facts` y `health_production_state` miden cobertura de «salidas sin técnico», «sin participación» y «con inicio». | proyección | `M/087…` (parcial) | `rls-produccion` |
| MIN-PRO-LID-088 | Inv | La salud falla cerrado sin laboratorio de sesión y las huellas de catálogo se recertifican en cada migración. | proyección | `T/rls-produccion.test.js` (títulos 4-6) | `rls-produccion` |

### 6.15 Versiones
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-089 | Inv | Cada UP lleva su revisión (control optimista) y su versión de ruta. | UP | `A/src/dominio/flujo.js:14-38` | `produccion-concurrencia` |
| MIN-PRO-LID-090 | Req | CUANDO el contenido de una orden cambia en producción → ENTONCES se crea una nueva versión de cabecera que rige desde el siguiente paso **no iniciado** (nunca de uno ya iniciado); genera el evento `contenido_cambiado` y el aviso. Si ya hay un cambio pendiente, error `CAMBIO_PRODUCTIVO_PENDIENTE`. | cabecera | `A/src/dominio/captura-cambio-productivo-paso.mjs` | sin prueba hallada |
| MIN-PRO-LID-091 | Inv | El tablero usa versiones compactas (`production_board_versions`) para lecturas incrementales y verifica que sean idénticas a las completas. | tablero | `M/102…` | `consultas-produccion` |

### 6.16 Quién hace qué (permisos)
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-092 | Inv | Leer producción exige `produccion.leer` u `ordenes.leer`, y ve todas las UP; no hay filtro por asignación. | permiso | `A/src/modulos/produccion.js:17-20` | sin prueba hallada |
| MIN-PRO-LID-093 | Inv | `produccion.operar` avanza, inicia, pone en espera, regresa (con supervisar) y escanea; `produccion.supervisar` adelanta, regresa toda UP, mueve excepcionalmente y fuerza bloqueos. | permiso | `A/src/modulos/produccion.js:649-749` | sin prueba hallada |
| MIN-PRO-LID-094 | Inv | `produccion.configurar` controla estaciones, líneas, rutas, ruteo, tiempos, dispositivos y ajustes de producción. | permiso | `A/src/modulos/rutas.js`; `A/src/modulos/tiempos.js` | `rutas`, `tiempos` |
| MIN-PRO-LID-095 | Req | CUANDO se avanza declarando participación de destajo → ENTONCES exige `destajo.registrar`; personal y técnico deben estar activos en el laboratorio (422). | participación | `A/src/modulos/produccion.js:636-672` | sin prueba hallada |

### 6.17 Idempotencia y concurrencia
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-096 | Req | CUANDO llega la misma clave de operación con el mismo cuerpo → ENTONCES devuelve el resultado guardado y no repite el efecto; con otro cuerpo, 409 `OPERACION_REUTILIZADA`. | operación | `A/src/commands.js` | `produccion-concurrencia` (2), `escaneo` (5) |
| MIN-PRO-LID-097 | Req | CUANDO un movimiento es rechazado por negocio → ENTONCES queda como rechazo terminal para esa clave. | operación | `A/src/commands.js` | sin prueba hallada |
| MIN-PRO-LID-098 | Req | CUANDO dos avances de la misma UP llegan a la vez → ENTONCES uno avanza y el otro recibe el conflicto de revisión, sin duplicar nada. | UP | `A/src/dominio/flujo.js:14-38` | `produccion-concurrencia` (1) |
| MIN-PRO-LID-099 | Inv | Cada comando corre en una transacción con espera de candado de 5 segundos y reintenta hasta 3 veces solo ante interbloqueo o fallo de serialización. | transacción | `A/src/commands.js` | sin prueba hallada |

### 6.18 Avisos
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-100 | Req | CUANDO se publica una ruta → ENTONCES aviso `produccion.ruta_publicada` a quien tiene `produccion.leer`. | aviso | `A/src/avisos-catalogo.js` | sin prueba hallada |
| MIN-PRO-LID-101 | Req | CUANDO cambia el contenido en producción → ENTONCES aviso `produccion.contenido_cambiado` (severidad advertencia) a `produccion.leer`. | aviso | `A/src/avisos-catalogo.js` | sin prueba hallada |
| MIN-PRO-LID-102 | Req | CUANDO hay rechazo o retrabajo de calidad → ENTONCES avisos `calidad.rechazo` (crítica, a `calidad.leer`) y `calidad.retrabajo` (a `produccion.leer`). | aviso | `A/src/avisos-catalogo.js` | `cancelacion-produccion` (2) |

### 6.19 Bitácora
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-103 | Inv | Los eventos de la UP son de solo anexar; el número de secuencia es `máximo + 1` bajo el bloqueo de la UP. | evento | `A/src/dominio/flujo.js:40-46` | `produccion-concurrencia` |
| MIN-PRO-LID-104 | Inv | Tipos de evento: creada, entrada, inicio, salida, regreso, calidad aprobada o rechazada, retrabajo iniciado o completado, lista, entregada, excepción, cancelada, contenido cambiado, espera iniciada o liberada. | evento | `M/022…`, `M/052…`, `M/194…` | — |
| MIN-PRO-LID-105 | Req | CUANDO ocurre un movimiento → ENTONCES se escribe además un evento de la orden y una entrada de auditoría en la misma operación (lectura del minero: no se verificó qué pasa si la auditoría falla; ver D-08). | orden, auditoría | `A/src/dominio/flujo.js:40-46` | sin prueba hallada |

### 6.20 Relación con el estado de la orden
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-106 | Inv | El estado general de la orden se **deriva**: cancelada, en revisión, entregada, aprobada (sin UP), terminada (incorporada y todas las UP listas o entregadas), en proceso. | orden | `A/src/dominio/ordenes.js:8-14` | sin prueba hallada |
| MIN-PRO-LID-107 | Req | CUANDO todas las UP de una orden incorporada están entregadas y no hay pendientes → ENTONCES la orden queda entregada. | orden | `A/src/dominio/flujo.js:344-401` | sin prueba hallada |
| MIN-PRO-LID-108 | Inv | Una orden entregada o terminada tiene `delivered_at` coherente con el estado de la UP (CHECK `entregada` ⇔ fecha de entrega). | UP | `M/022…:241` | — |

### 6.21 Aislamiento (lo que LID hace hoy, para el contraste)
| ID | Tipo | Regla | Entidades | Dónde | Prueba |
|---|---|---|---|---|---|
| MIN-PRO-LID-109 | Inv | Toda tabla de producción lleva `laboratory_id`. | todas | `M/022…` | `rls-produccion` |
| MIN-PRO-LID-110 | Inv | El laboratorio de cada consulta sale de `config.labId`, constante del servidor, no de la sesión ni del token. | todas | `A/src/modulos/produccion.js`, `A/src/dominio/flujo.js` | — |
| MIN-PRO-LID-111 | Inv | RLS activa en las 40 tablas de producción y calidad con política `laboratory_id = laboratorio_sesion()`; sin FORCE; el dueño es superusuario. | todas | `M/247…:94-96` | `rls-produccion` (3) |
| MIN-PRO-LID-112 | Inv | Las lecturas por laboratorio fallan cerradas si no hay variable de sesión. | todas | `T/rls-produccion.test.js` (4, 5) | `rls-produccion` |
| MIN-PRO-LID-113 | Req | CUANDO se busca en el historial de eventos → ENTONCES se busca por actor, paciente y folio (`ILIKE`); la referencia de paciente y el nombre del dentista se muestran. Ver R-07. | evento | `A/src/modulos/produccion.js:558-625` | sin prueba hallada |

## 7. Pertenece a otros módulos o a la ola 2 (no entra en la SPEC de PRO)

- **Calidad y cuarentena (CAL):** inspección, listas de revisión, no conformidades, retrabajo como registro,
  cuarentena de material, liberación de material.
- **Destajo y nómina (DES):** participaciones, origen sin destajo, tablas de pago y nómina.
- **Inventarios (INV):** surtido, custodia de material, consumo, reservas, estado de materiales, diferencias, lotes
  retenidos.
- **Logística:** envíos, bultos, custodia del bulto, resguardo de 48 horas, mensajero, retiro de partidas.
- **Equipos (EQU):** bloqueos de equipo (PRO solo los consulta).
- **Reportes e inteligencia (REP):** KPI ejecutivos, historial por días, pronóstico y su precisión, eficiencia de flujo,
  analítica, costos de referencia y cuello de botella monetario.
- **Captura de órdenes (ORD):** cambio de cabecera, pruebas abiertas, contenido de la UP.
- **Planificador general:** las tareas de finanzas, equipos y logística; PRO solo lleva la tarea de órdenes sin avance.

## 8. Propias del cliente (no se proponen para 2.0)

1. Lista de metales (impreso, colado cerámico, colado NPG) y su deducción.
2. Líneas «fija, removible, implanto, implante, barras» y su orden fijo (`A/src/modulos/rutas.js:230`) y su categorización.
3. Plazos de entrega fijos por línea de producción (valores comerciales del cliente; no se copian).
4. Barras, PF1 y PF2, provisionales.
5. «Nylon = resina impresa».
6. Ocho áreas o puestos fijos (PRO-03, SUP-23 de LID).
7. Código de gafete `GAF-` y la política de PIN solo en teclado (PRO-39, decisión del laboratorio).
8. Sinterizado como tiempo de máquina (D-5, pendiente en LID) y retiro del Code128 a favor de QR (D-1).
9. Reglas de nómina de destajo.

## 9. Tablas principales (sin datos)

| Tabla en LID | Para qué | Notas |
|---|---|---|
| `stations` | Estaciones | Una de calidad y una de entrega activas; no se borra |
| `production_lines` | Líneas de producción | |
| `production_routes`, `route_versions`, `route_nodes` | Rutas, versiones y nodos | Una publicada y un borrador por ruta |
| `catalog_item_routing`, `catalog_item_route_alternates` | Ruta propuesta y alternas por concepto | Alternas con motivo y condición |
| `work_route_adjustments` | Ajustes de ruta | Inmutable |
| `production_units`, `production_unit_events` | UP y sus eventos | Una por trabajo; eventos de solo anexar |
| `reworks` | Retrabajos | `en_proceso` hasta completarse |
| `production_time_sets`, `production_step_times` | Tiempos por ruta | Con revisión |
| `production_scans`, dispositivos de estación, PIN del gafete | Escáner | Bitácora inmutable; solo hash del token |
| `production_board_versions`, `health_production_*` | Tablero y salud | Proyecciones |
| `order_deliveries`, `order_delivery_units` | Entregas | |
| `scheduler_runs`, `operations` | Planificador e idempotencia | |

## 10. Dudas abiertas (lectura del minero)

| ID | Duda |
|---|---|
| D-01 | Si «Terminada» debe ser automática (LID) o manual (ORD-041): decide David con el cliente. |
| D-02 | Si el técnico debe ver solo su estación (ORD-103) o toda la producción (LID). |
| D-03 | Si `produccion.tablero.medir_tiempo_estacion` y ASIGNADA son vestigios o tienen un lector fuera de lo leído. |
| D-04 | Cómo se resolvería el traspaso de UP cuando un técnico pierde acceso (ORD-067): LID no asigna UP a personas. |
| D-05 | Tope real de nodos: 200 en el texto, 400 en el esquema. |
| D-06 | Si el valor máximo de tiempo (100000) cabe en el campo de base. |
| D-07 | Si en 2.0 el técnico del escáner debe caducar y el gafete leído con lector debe pedir PIN. |
| D-08 | Si una falla de auditoría revierte el movimiento (AUD-010/011). Se vio la escritura en la misma operación, no el efecto de un fallo. |
| D-09 | Si existe límite global de intentos de PIN fuera de lo leído. |
| D-10 | Cómo cubre LID un cambio de zona horaria o de jornada con UP en curso. No leído. |
| D-11 | `plan.md` y `tasks.md` de 14-produccion y los pendientes PEND-14-001 a 011 no se leyeron completos. |
