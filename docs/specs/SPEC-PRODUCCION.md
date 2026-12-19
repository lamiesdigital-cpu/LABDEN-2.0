# SPEC — Módulo Producción por estaciones (prefijo PRO)

- **Versión:** 1.1 · **La 1.0 la aprobó David (2026-12-18)**; la 1.1 aplica su último paquete del mismo día y espera su aprobación · **Fecha:** 2026-12-18 · **Depende de:** ORD (la orden y sus
  estados), LAB (zona horaria y ajustes), ACC (personas y permisos), NOT (avisos), AUD (bitácora) y CAT (conceptos
  del calendario de carga). Ola 1b.
- **Base elegida por David (2026-12-16):** la base es **Web-LABDEN (WL)** y la enriquece **LID**. De LID entran cuatro
  reglas: una estación se apaga y nunca se borra; devolver o saltar una estación exige motivo; una operación repetida
  no hace nada dos veces; ninguna estación cambia el estado de la orden por su cuenta (los estados los gobierna
  SPEC-ORDENES). Fuera de la ola 1b: rutas con versiones, avance por trabajo, escáner con gafetes, planificador y la
  estación de calidad. No se hereda de WL: que mover una orden de estación le cambie el estado, ni que los responsables
  dados de baja sigan recibiendo avisos.
- **Fuentes:** minado de WL `docs/specs/minado/produccion-web-labden-2026-12-15.md` (MIN-PRO-WL-001 a 060, riesgos
  R-01 a R-14), sobre WL `origin/main` `4c0a32d`; minado de LID `docs/specs/minado/produccion-lid-2026-12-15.md`
  (MIN-PRO-LID-001 a 113, riesgos R-01 a R-10), sobre LID `dev` `803d37e`. SPEC aprobadas: SPEC-GENERAL (GEN-004,
  GEN-006, GEN-011, GEN-012, GEN-015, GEN-016, GEN-100, GEN-101, GEN-104, GEN-120, GEN-121, GEN-130, GEN-131),
  SPEC-ORDENES (ORD-011, ORD-040, ORD-044, ORD-052, ORD-060, ORD-067, ORD-071, ORD-079, ORD-092, ORD-102 a ORD-104,
  ORD-110, ORD-120, ORD-122, ORD-124), SPEC-ACCESO (ACC-044, ACC-054, ACC-056, ACC-060), SPEC-NOTIFICACIONES
  (NOT-001, NOT-005, NOT-006, NOT-010, NOT-011), SPEC-AUDITORIA (AUD-003, AUD-011, AUD-023), SPEC-LABORATORIO
  (LAB-014) y SPEC-CATALOGO (CAT-065). **Todo lo minado está «por validar».**
- **Convenciones:** «WL lo hace (MIN-PRO-WL-n)» y «LID lo hace (MIN-PRO-LID-n)» son evidencia, no decisión.
  «Decidido por David (2026-12-16)» es su elección de base. «Propuesta (D-PRO-n)» la decide David (sección 7).
  «Lectura por confirmar» es interpretación del agente. «Pendiente» no se construye.

**Estado de los requisitos (desde la versión 1.0).** David decidió el paquete D-PRO-01 a D-PRO-15 el 2026-12-18
(sección 7): en la columna «Fuente», **«Propuesta (D-PRO-n)» se lee «decidido por David el 2026-12-18 (D-PRO-n)»**,
con la opción que dice la sección 7. Ese día confirmó también **todas las lecturas por confirmar de la versión 0.3,
salvo la 7**, que cambió: la tarjeta del tablero **sí** lleva el nombre del paciente y el folio propio (PRO-050). En
esas lecturas, «lectura por confirmar» se lee «confirmada por David el 2026-12-18». Las lecturas nuevas de la versión
1.0 siguen por confirmar y van aparte en la sección 7. Y decidió el punto abierto de la ronda 3: la regla de que una
operación repetida no hace nada dos veces compara **siempre el último movimiento** de la orden (PRO-037).

## 1. Objetivo
PRO lleva el **paso de una orden por las estaciones del laboratorio**: qué estaciones tiene, en qué orden, quién es
responsable de cada una, en qué estación va cada orden, cuánto tardó en cada una y qué volvió por retrabajo. También
lleva el **calendario de carga** (minutos de trabajo por día) que ORD dejó para la ola 1b (ORD-122).

PRO **no** cambia el estado, el importe, la fecha ni el técnico de una orden: eso es de ORD (ORD-040, ORD-120).

**Qué entra en la ola 1b:** modo de trabajo (3.1), estaciones (3.2), responsables (3.3), recorrido de la orden
(3.4), registro del recorrido (3.5), tablero y métricas (3.6), avisos (3.7), quién ve qué (3.8) y calendario de
carga (3.9).

**Qué no entra** (3.11): rutas por tipo de trabajo y sus versiones, avance por trabajo, escáner con gafetes y
tabletas, planificador, capacidad por estación, estación de calidad, esperas por material, destajo, bultos y
envíos, bloqueos de equipo y escalamiento por retraso. La sección 3.10 dice qué del diseño de la 1b deja abierto el
camino a rutas por tipo de trabajo y avance por trabajo.

## 2. Usuarios y permisos
Permisos nuevos, uno por acción (GEN-012). Roles de partida: decidido por David (2026-12-18, D-PRO-06 a).

| ID | Rol | Puede | No puede |
|---|---|---|---|
| PRO-R01 | Personal con **«configurar producción»** | Elegir el modo de trabajo, crear, renombrar, apagar, encender y reordenar estaciones, fijar responsables y llenar el calendario de carga. | Mover órdenes, si no tiene además «mover órdenes entre estaciones». |
| PRO-R02 | Personal con **«ver producción»** | Ver las estaciones, el tablero, las métricas y las órdenes que están en una estación (PRO-070). | Ver importes sin «ver precios» (ORD-079). |
| PRO-R03 | Personal con **«mover órdenes entre estaciones»** | Completar la estación de una orden, saltarla hacia adelante o devolverla por retrabajo, con motivo en los dos últimos (3.4). | Cambiar el estado de la orden: eso es de ORD (ORD-040, ORD-041). |
| PRO-R04 | Personal con «ver todas las órdenes» (ORD-R01) | Ver el calendario de carga y el aviso de fecha (3.9). | — |
| PRO-R05 | Dentista independiente (portal) | Ver la ocupación por día del laboratorio de su sesión, si el laboratorio la comparte (PRO-087). | Ver estaciones, recorrido, responsables ni métricas (PRO-071). |
| PRO-R06 | Operador de la plataforma | Nada fuera del modo acompañamiento (GEN-011). | Configurar ni mover. WL ya se lo impide (minado de WL, C-5). |

| Permiso | Roles de partida (D-PRO-06) | Qué hace WL hoy |
|---|---|---|
| Configurar producción | Administrador, Gerente | WL usa «configurar el laboratorio» (MIN-PRO-WL-002, 004, 049) |
| Ver producción | Administrador, Gerente, Producción, Recepción, Recepción y aprobación | WL no pide permiso: basta ser personal del laboratorio (R-07) |
| Mover órdenes entre estaciones | Administrador, Gerente, Producción | WL usa «cambiar estado de órdenes» (MIN-PRO-WL-027), porque en WL mover cambia el estado |

Toda operación declara su permiso (GEN-015) y lo comprueba antes de buscar el recurso (GEN-016):

| Operación | Personal | Portal |
|---|---|---|
| Leer y cambiar el modo de trabajo (PRO-001) | Leer: «ver producción»; cambiar: «configurar producción» | No |
| Contar las órdenes que saldrían al pasar a taller (PRO-003) | «Configurar producción». Devuelve solo un número, sin folios ni pacientes. Prueba: sin el permiso, 403 | No |
| Listar estaciones con sus responsables (PRO-017) | «Ver producción» o «configurar producción» | No |
| Crear, renombrar, apagar, encender y reordenar estaciones; usar la plantilla | «Configurar producción» | No |
| Fijar responsables (PRO-020) y listar a quién se puede elegir | «Configurar producción» | No |
| Ver el tablero y las métricas | «Ver producción» | No |
| Ver el recorrido y la hoja de producción de una orden | Quien puede leer la orden (ORD-102, ORD-103); con solo «ver producción», mientras la orden siga en producción (PRO-070). Si ninguna de las dos vías alcanza a esa orden, 404 | No |
| Meter a producción una orden En proceso sin estación (D-PRO-15 a) | «Mover órdenes entre estaciones» y poder leer la orden. Pruebas: sin el permiso, 403; sin lectura o de otro laboratorio, 404; la misma llamada dos veces no la mete dos veces (PRO-037) | No |
| Reabrir por retrabajo una orden Terminada (PRO-039) | El permiso de ORD «reabrir órdenes por retrabajo» (ORD-044) y poder leer la orden; no pide «mover órdenes entre estaciones», porque no elige estación (lectura por confirmar) | No |
| Completar, saltar o devolver | «Mover órdenes entre estaciones» **y** poder leer la orden (ORD-102: por ORD-103 o por PRO-070); si no la puede leer, 404 | No |
| Leer y llenar los ajustes del calendario de carga (PRO-080) | «Configurar producción» | No |
| Ver el calendario de carga y el aviso de fecha (PRO-086, PRO-088) | «Ver todas las órdenes» | Solo la ocupación por día, si se comparte (PRO-087) |

- **Ajeno e inexistente responden igual:** una estación, una orden o una persona de otro laboratorio responde 404,
  idéntico a una que no existe (GEN-004). El 422 queda para lo que sí es del laboratorio pero no sirve (apagada, no
  elegible, en el estado que no toca).
- Los permisos se suman a la plantilla de roles (ACC-044) como los de ORD; quien tiene varios roles suma sus permisos.

## 3. Requisitos

### 3.1 Modo de trabajo (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| PRO-001 | Cada laboratorio trabaja en **modo «taller»** (sin estaciones: cada orden con su técnico, ORD-011) o en **modo «en serie»** (las órdenes recorren estaciones). Mientras nadie elija, es taller. | Prueba: un laboratorio nuevo está en taller; con «configurar producción» pasa a en serie; sin él, 403. | WL lo hace (MIN-PRO-WL-002). LID no tiene modo taller: siempre usa rutas; su «modo de incorporación» (orden completa o por trabajos, MIN-PRO-LID-026) es otra cosa y va con el avance por trabajo (3.10) |
| PRO-002 | **El servidor comprueba el modo:** en taller ninguna operación mueve órdenes entre estaciones (422). Las estaciones se pueden preparar en cualquier modo. | Prueba: en taller, completar una estación responde 422. | Corrige a WL, que solo lo comprueba en la pantalla (R-12, MIN-PRO-WL-003). Preparar en cualquier modo: lectura por confirmar |
| PRO-003 | **Pasar a taller con órdenes dentro de estaciones** se permite (decidido por David el 2026-12-18, D-PRO-08 a): en la misma operación, cada orden en producción sale con la fila «salió de producción» y la causa «cambio de modo» (PRO-038). **Orden en producción** es toda orden En proceso de un laboratorio en serie: en una estación, sin estación o con el recorrido terminado; el conteo y el tope cuentan todas ellas (confirmado por David el 2026-12-18). Es todo o nada, con un **tope** de órdenes (decidido por David el 2026-12-18): cuenta todas las órdenes en producción, porque la operación escribe una salida por cada una (PRO-038); el plan lo fija **midiendo**, muy por encima del máximo de órdenes En proceso del laboratorio más grande de WL, con una prueba de tiempo a ese volumen; el tope cabe con margen en el tiempo máximo de transacción de la cuenta de la aplicación, y el conteo del rechazo se toma con el bloqueo exclusivo de los ajustes ya tomado (lectura por confirmar); pasado el tope, la operación responde 422, dice **cuántas órdenes sobran** (sin folios) y no hace nada. Antes de confirmar, la pantalla **avisa cuántas órdenes saldrán**; ese conteo solo lee y no guarda nada. El cambio de modo toma el bloqueo de los ajustes de producción del laboratorio en modo exclusivo, antes de los recorridos (PRO-037) (confirmado por David el 2026-12-18). | Prueba: con 3 órdenes en estaciones y 1 sin estación, el aviso dice 4 y pasar a taller deja las 4 fuera del tablero, cada una con su salida en el recorrido; si una salida no se puede guardar, el modo no cambia; el conteo del aviso no guarda nada; pasar a taller mientras ORD pasa una orden a En proceso: la orden no queda en una estación de un laboratorio en taller; con una orden más que el tope, 422 que dice que sobra 1, y el modo no cambia; prueba de tiempo con el volumen medido. | WL no limpia nada al volver a taller (R-12) |

### 3.2 Estaciones (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| PRO-010 | Una **estación** es una etapa del proceso **de un solo laboratorio**: nombre de 1 a 40 caracteres sin saltos de línea, una **posición** única dentro del laboratorio y un interruptor encendida o apagada. El nombre puede repetirse. Hay un máximo de estaciones por laboratorio (valor: lo fija el plan). | Prueba: nombre vacío, de 41 caracteres o con salto de línea, 422; dos estaciones con la misma posición no pueden existir (la base lo impide); sin «configurar producción», crear, editar, apagar, encender, reordenar y usar la plantilla responden 403. | WL lo hace (MIN-PRO-WL-001), sin máximo (duda 8 del minado). Que el máximo exista: lectura por confirmar |
| PRO-011 | **Alta:** la estación nace encendida y al final; la posición la calcula el servidor. Si dos altas chocan, una gana y la otra responde conflicto sin crear nada. | Prueba: con 3 estaciones, la nueva queda en la posición 4; de dos altas a la vez, una queda creada y la otra responde 409 sin crear nada. | WL lo hace (MIN-PRO-WL-004, MIN-PRO-WL-005) |
| PRO-012 | **Edición:** se cambian el nombre y el interruptor; la posición solo cambia al reordenar (PRO-015). | Prueba: mandar una posición al editar, 422 con el nombre del campo. | WL lo hace (MIN-PRO-WL-006), ignorando la posición. Rechazar en vez de ignorar: igual que ORD-062, lectura por confirmar |
| PRO-013 | **Una estación nunca se borra: se apaga.** No existe la operación de borrar. | Prueba: no hay ruta que borre estaciones (revisión del catálogo de rutas). | **Decidido por David (2026-12-16).** LID lo hace (MIN-PRO-LID-004). WL la borra si nunca tuvo historial (MIN-PRO-WL-010): no se hereda |
| PRO-014 | **Apagar una estación con órdenes dentro** no se rechaza: las órdenes que ya están ahí siguen ahí y salen con los movimientos normales; las demás se la saltan desde ese momento; el tablero la muestra como apagada mientras tenga órdenes. Ningún movimiento puede tener como destino una estación apagada. | Prueba: con una orden en «Fresado», apagar «Fresado» se guarda; esa orden se puede completar; otra orden que completa la estación anterior pasa a la siguiente encendida; saltar hacia «Fresado» apagada, 422. | WL lo hace (MIN-PRO-WL-007). LID rechaza apagar una estación en uso (MIN-PRO-LID-003). Decidido por David (2026-12-18, D-PRO-14 a) |
| PRO-015 | **Reordenar:** la petición trae **todas** las estaciones del laboratorio, sin repetidas ni ajenas, y la versión de la lista con la que se leyó; las posiciones quedan de 1 a N en el orden pedido, todo o nada. Si la lista cambió mientras tanto (alguien creó una estación), conflicto y no cambia nada. | Prueba: mandar 3 de 4 estaciones, 422; una estación de otro laboratorio en la lista, 404; con la versión vieja, 409; ninguna estación queda con posición negativa ni repetida. | WL lo hace sin versión (MIN-PRO-WL-008, MIN-PRO-WL-009), con una carrera (R-11). La versión: LID (MIN-PRO-LID-005); traerla a la 1b es lectura por confirmar |
| PRO-016 | **Plantilla sugerida** de estaciones para un laboratorio que no tiene ninguna (decidido por David el 2026-12-18, D-PRO-11 a): la de WL, que el laboratorio edita antes de crearla; se crea completa o nada. | Prueba: con estaciones ya creadas, la plantilla se rechaza (422); si una estación de la plantilla falla, no se crea ninguna. | WL ofrece 8, solo en la pantalla, y puede quedar a medias (MIN-PRO-WL-012) |
| PRO-017 | La **lista de estaciones** trae encendidas y apagadas, en orden de posición, con sus responsables (solo nombre en el laboratorio y si siguen siendo elegibles, PRO-022). | Prueba: sin «ver producción» ni «configurar producción», 403. | WL lo hace sin pedir permiso (MIN-PRO-WL-011, R-07): no se hereda |

### 3.3 Responsables (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| PRO-020 | Cada estación puede tener **responsables**. Quien tiene «configurar producción» manda la lista completa, que **reemplaza** a la anterior (la vacía la limpia), sin repetidos, todo o nada. Solo se puede elegir a una persona **elegible**: con relación activa en el laboratorio y con «ser asignable como técnico» (ORD). Si alguna no lo es, 422 con la lista de las que no sirven y no se guarda nada; una persona de otro laboratorio, 404 idéntico a una que no existe. | Prueba: mandar solo B donde estaban A y B deja solo B; una persona suspendida, 422 y nada cambia; una de otro laboratorio, 404; sin «configurar producción», 403. | WL lo hace (MIN-PRO-WL-013, MIN-PRO-WL-014) con su permiso de asignable. ACC-060 deja las asignaciones a estaciones a PRO. Que una persona de otro laboratorio responda 404 y no 422: GEN-004 (WL da la misma respuesta a las dos) |
| PRO-021 | Los responsables **sirven para avisar** (PRO-060) y para el filtro «mi cola» del tablero (PRO-051). **No limitan quién mueve:** cualquiera con «mover órdenes entre estaciones» mueve cualquier orden que puede ver. | Prueba: una persona con el permiso, que no es responsable de «Yesos», completa una orden en «Yesos». | WL lo hace (MIN-PRO-WL-015, MIN-PRO-WL-016). Decidido por David (2026-12-18, D-PRO-05 a) |
| PRO-022 | **Un responsable que deja de ser elegible** (baja, suspensión o pérdida de «ser asignable como técnico») **deja de contar desde ese momento**, sin que nadie lo quite: no recibe avisos de estación (se comprueba al enviar, NOT-005; para este aviso, el destinatario debe tener además «ver producción», para no recibir el folio de una orden que no puede abrir) y la lista lo muestra como «ya no elegible». La baja, la suspensión o el cambio de rol **nunca se rechazan ni se frenan** por ser responsable de una estación. | Prueba: se suspende a un responsable de «Fresado»; una orden entra a «Fresado» y él no recibe aviso; la suspensión no pidió nada sobre estaciones. | **Decidido por David (2026-12-16): no se hereda** que los dados de baja sigan recibiendo avisos (WL R-03, MIN-PRO-WL-036, MIN-PRO-WL-040). NOT-005. ACC-056 deja la regla a ORD o PRO; que no frene la baja sigue a D-ORD-19 (ORD-067). Que vuelva a contar si recupera la elegibilidad y que el aviso pida además «ver producción»: lecturas por confirmar |

### 3.4 Recorrido de la orden (ola 1b)
**Una sola regla de fondo** (decidido por David, 2026-12-16; ORD-040): las estaciones nunca cambian el estado de la
orden. El estado lo cambia solo ORD, con su tabla, sus permisos y sus comprobaciones. PRO solo dice en qué estación
está la orden **mientras está En proceso**.

| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| PRO-030 | **Entrada a producción.** Cuándo entra una orden a la primera estación (decidido por David el 2026-12-18, D-PRO-01 a): cuando la orden pasa de Aprobada a En proceso por ORD (con su permiso y sus comprobaciones), si el laboratorio está en serie y tiene alguna estación encendida, la orden entra en la **primera estación encendida** en la misma operación. Sin estaciones encendidas, o en taller, queda En proceso sin estación (como WL). **El recorrido nace siempre en esa misma operación** (o en cualquier entrada a producción que lo encuentre faltante, también la reapertura de PRO-039), en cualquier modo, con una primera fila «entrada a producción» (con estación o sin ella): así toda orden En proceso tiene recorrido y un último movimiento que comparar (PRO-037) (confirmado por David el 2026-12-18). **Al instalar PRO** (la migración que crea sus tablas), toda orden que ya esté En proceso recibe su recorrido con su primera fila «entrada a producción» sin estación, con autor «sistema» y la fecha de la instalación, para que pueda entrar con «meter a producción» (confirmado por David el 2026-12-18). Las órdenes que ya estaban En proceso cuando el laboratorio pasó a serie, o cuando no había estaciones encendidas, quedan sin estación: entran después con «meter a producción» (decidido por David el 2026-12-18, D-PRO-15 a; fila de la sección 2 y PRO-036). | Prueba: pasar una orden a En proceso en un laboratorio en serie la deja en la primera estación encendida, con su entrada en el recorrido; en taller, la deja sin estación y con su recorrido creado; si esa entrada no se puede guardar, la orden no cambia de estado; tras instalar PRO, una orden que ya estaba En proceso tiene recorrido y se puede meter a producción. | WL mete la orden en la primera estación al crearla, todavía En revisión (MIN-PRO-WL-017 a MIN-PRO-WL-019). LID la incorpora a producción ya aprobada (MIN-PRO-LID-027, MIN-PRO-LID-028) |
| PRO-031 | **Completar la estación:** la orden pasa a la **siguiente estación encendida** (la de posición mayor más cercana). Se guarda quién y cuándo. | Prueba: con «Fresado» apagada, completar «Yesos» la deja en «Articulador»; el estado de la orden no cambia; sin «mover órdenes entre estaciones», 403 en completar, saltar y devolver. | WL lo hace (MIN-PRO-WL-020), pero además cambia el estado (MIN-PRO-WL-029): no se hereda |
| PRO-032 | **Completar la última estación** deja el **recorrido terminado**: la orden sigue En proceso, ya sin estación, y aparece en el tablero como «recorrido terminado» hasta que alguien la marca Terminada con ORD (decidido por David el 2026-12-18, D-PRO-02 a). | Prueba: completar la última estación no cambia el estado ni la fecha de entrega, ni avisa al dentista. | **Decidido por David (2026-12-16):** no se hereda que la última estación entregue la orden (WL R-01, MIN-PRO-WL-021). LID termina en un registro de entrega aparte (MIN-PRO-LID-033) |
| PRO-033 | **Saltar** a una estación **posterior encendida**, sin pasar por las de en medio: exige **motivo** de 3 a 500 caracteres (el largo es el de ORD-052; lectura por confirmar). Las estaciones saltadas no quedan como visitadas. | Prueba: sin motivo, 422; hacia atrás, hacia la misma o hacia una apagada, 422; el recorrido guarda el salto con su motivo. | WL lo hace sin motivo (MIN-PRO-WL-022). Motivo obligatorio: **decidido por David (2026-12-16)**, como LID (MIN-PRO-LID-037) |
| PRO-034 | **Devolver por retrabajo** a una estación **anterior encendida**: exige **motivo** de 3 a 500 caracteres (como en saltar) y la entrada queda **marcada como retrabajo**. Solo con la orden En proceso. | Prueba: sin motivo, 422; hacia adelante o hacia una apagada, 422; la entrada lleva la marca y el motivo; una orden con el recorrido terminado se puede devolver a cualquier estación encendida (confirmado por David, 2026-12-18). | WL lo hace sin motivo y reabre una Terminada (MIN-PRO-WL-023, R-01). Motivo obligatorio: **decidido por David (2026-12-16)**, como LID (MIN-PRO-LID-038). El retrabajo de una Terminada no es un movimiento de PRO: lo abre ORD (PRO-039) |
| PRO-035 | **Ningún movimiento de estación cambia nada de la orden:** ni su estado, ni su avance, ni su importe, ni su fecha de entrega, ni su técnico. Por eso no cambia la versión de la orden (ORD-060) ni pide la de la orden: un movimiento no choca con la edición que hace Recepción a la vez. | Prueba: completar, saltar y devolver dejan la orden con el mismo estado, importe y versión. | **Decidido por David (2026-12-16)**; ORD-040, ORD-120. Que no cambie ni pida la versión de la orden: decidido por David (2026-12-18, D-PRO-07 a) (ORD-060 nombra las escrituras sobre la orden y sus renglones, y el recorrido es aparte). Que mover no exija el importe completo (ORD-043 lo pide para aprobar, y la mitad «importe» de la discrepancia D-3 del minado de WL): lectura por confirmar |
| PRO-036 | **Qué se puede mover y en qué orden se comprueba** (como ORD-045): (1) el permiso de mover, 403; (2) que la petición esté bien formada (con el motivo que pida, PRO-033 y PRO-034), revisando solo lo que trae, sin consultar la base: si no, 422; (3) que la persona **pueda leer la orden** (ORD-102, por ORD-103 o PRO-070): si no, o si la orden, la visita o la estación destino son de otro laboratorio o no existen, 404 idéntico; (4) que el **último movimiento** que la persona vio siga siendo el último del recorrido (PRO-037): si no, 409. Un movimiento que no es de esa orden responde 404, igual que uno inexistente; el 409 es solo para un movimiento de esa orden que ya no es el último; (5) que la orden esté **En proceso** en un laboratorio en serie (PRO-002): en una estación, con el recorrido terminado (solo para devolver) o sin estación (solo para «meter a producción»), y que el destino sirva: si no, 422. El primero que falla decide la respuesta. | Prueba: mover una orden Aprobada (sin recorrido todavía: el movimiento que manda no es de esa orden), 404; una estación destino de otro laboratorio, 404 (nunca 422 ni 400); con «mover» pero sin poder leer la orden, 404 en los tres movimientos, también si no está En proceso; dos personas completan la última estación a la vez: la segunda recibe 409. | WL lo hace con 400 y responde 400 a una estación ajena (MIN-PRO-WL-024, MIN-PRO-WL-026): se corrige con GEN-004 |
| PRO-037 | **Una operación repetida no hace nada dos veces**, con **una sola regla** (decidido por David (2026-12-18): se compara **siempre el último movimiento** de la orden, haya estación abierta o no. El **recorrido** de la orden (una fila por orden, sección 4) guarda cuál es su último movimiento; esa fila **sí cambia** y es la que se compara y se bloquea. Todo movimiento que pide una persona en PRO (completar, saltar, devolver y «meter a producción») lleva el identificador del último movimiento que vio; toda orden En proceso tiene recorrido (PRO-030). Solo se escribe si ese sigue siendo el último: en la misma operación anexa la fila nueva y apunta el recorrido a ella. Si ya no es el último, no se mueve nada y responde 409; si para entonces la persona ya no puede leer la orden, 404 (PRO-036, paso 3). La base impide un segundo recorrido de la misma orden. **PRO comprueba el estado de la orden (PRO-036, paso 5) con el bloqueo del recorrido ya tomado**, y toda operación de ORD que cambia la producción de una orden toma ese bloqueo antes de terminar; el orden de bloqueo es fijo: la orden (si la operación es de ORD), los ajustes de producción del laboratorio (el modo, PRO-003) y el recorrido. Todo movimiento y toda entrada a producción leen el modo con el bloqueo de los ajustes en modo compartido; el cambio de modo lo toma exclusivo (confirmado por David el 2026-12-18). Los movimientos que nacen de una operación de ORD (entrada a producción, PRO-030; salida, PRO-038; vuelta por retrabajo, PRO-039) no llevan ese identificador, porque los protege la versión de la orden (ORD-045): toman el mismo bloqueo del recorrido y lo apuntan a su fila, así que un movimiento de PRO que llegue después con lo que vio antes recibe 409. Además, la base impide que una visita (la fila que metió la orden en una estación, PRO-040) tenga dos salidas. Si dos personas mueven la misma orden a la vez, solo una escribe; si la misma petición llega dos veces por un reintento de la red, la segunda responde 409 y la pantalla vuelve a leer el recorrido. | Prueba: dos «completar» simultáneos dejan un solo movimiento; la misma petición dos veces avanza una sola estación; completar «Yesos», devolver a «Yesos» y reintentar el primer «completar»: 409 (el último movimiento es otro); dos «devolver» a la vez desde el recorrido terminado: uno escribe y el otro recibe 409; dos «meter a producción» a la vez: uno escribe y el otro recibe 409; cancelar en ORD mientras alguien hace «meter a producción»: solo uno escribe y la orden cancelada no queda en ninguna estación; una petición vieja después de una salida de ORD, 409; cancelar en ORD mientras alguien completa: solo uno escribe. | **Decidido por David (2026-12-16)**, como LID (MIN-PRO-LID-096, MIN-PRO-LID-098). Comparar siempre el último movimiento: **decidido por David (2026-12-18)**, salida 1 del punto abierto de la ronda 3. WL compara la estación esperada (MIN-PRO-WL-025), que no basta con retrabajo |
| PRO-038 | **La orden sale de producción** cuando ORD la pasa de En proceso a otro estado (Terminada o Cancelada) o cuando el laboratorio deja el modo en serie (PRO-003): **en la misma operación**, con el mismo bloqueo del recorrido que PRO-037, se anexa la fila de salida con la marca «salió de producción», la causa (cambio de estado o cambio de modo), quién y cuándo, y el recorrido apunta a ella. Esa fila cierra la visita abierta, si la hay; con el recorrido terminado o sin estación no hay visita que cerrar y la fila se anexa igual, para que el último movimiento cambie (extensión del agente de D-PRO-03 y D-PRO-08: lectura por confirmar). Si eso no se puede guardar, el cambio de ORD no ocurre. Así no quedan tarjetas fantasma. | Prueba: cancelar una orden que está en «Yesos» la quita del tablero y deja la salida en el recorrido; las métricas ya no la cuentan en cola; cancelar mientras otra persona completa la misma orden: solo una de las dos escribe sobre la visita. | Corrige a WL (R-02, MIN-PRO-WL-031, MIN-PRO-WL-048). LID cierra sus unidades al cancelar (MIN-PRO-LID-053, 057). Cerrar en la misma operación: lectura por confirmar. Terminar con el recorrido a medias: decidido por David (2026-12-18, D-PRO-03 a). Pide una línea en ORD (sección 8) |
| PRO-039 | **Vuelta a producción por retrabajo** (decidido por David el 2026-12-18, D-PRO-04 b): una orden sale de producción para siempre, **salvo** una Terminada que ORD regresa a En proceso **por retrabajo**, con su permiso propio y motivo (ORD-044, enmendado el 2026-12-18). En esa misma operación de ORD, si el laboratorio está en serie y tiene estaciones encendidas, la orden entra a la **primera estación encendida**, como en PRO-030 (una sola regla), con la entrada **marcada como retrabajo** y la **referencia a la entrada del historial de ORD** que guarda el motivo: **el motivo no se copia al recorrido** (decidido por David el 2026-12-18); PRO lo lee de ahí en cada consulta, con las reglas de PRO-041 (lo ve también quien tiene «ver producción», como en devolver); si ese texto se borra del historial (GEN-131), el recorrido muestra que hubo motivo, sin texto (lectura por confirmar); para llevarla a otra estación se usan los movimientos de PRO, con su permiso y su motivo; si el laboratorio está en taller o no tiene estaciones encendidas, queda En proceso sin estación (PRO-030). En cualquier modo, la reapertura **anexa su fila** «vuelta por retrabajo» (con estación o sin ella) y crea el recorrido si la orden no tenía, así que el último movimiento siempre cambia (confirmado por David el 2026-12-18). Si la entrada no se puede guardar, la orden no cambia de estado. Una orden Entregada o Cancelada nunca vuelve (ORD-040). Mover una orden Terminada con los movimientos de PRO sigue sin existir. | Prueba: reabrir una Terminada la deja en la primera estación encendida, con la marca de retrabajo y la referencia a la entrada del historial, en la misma operación, sin copia del texto del motivo en los movimientos; con «Recepción» apagada, entra a la siguiente encendida; en taller, queda En proceso sin estación y con su fila de vuelta; reabrir una Terminada que nunca tuvo recorrido la deja En proceso, con recorrido y movible; tras reabrir, un movimiento con el último movimiento visto antes, 409; devolver con PRO una Terminada, 422; con la entrada fallando, la orden sigue Terminada. | ORD-044 enmendado (David, 2026-12-18). WL reabre una Terminada al devolverla, sin motivo (R-01). LID deja volver una unidad terminada (MIN-PRO-LID-054). Que entre a la primera estación encendida y que baste el permiso de reabrir, sin el de mover: lecturas por confirmar |

### 3.5 Registro del recorrido (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| PRO-040 | Cada movimiento queda como **una fila nueva** en los **movimientos del recorrido** de la orden: estación de la que sale, estación a la que entra, tipo (entrada a producción, completar, saltar, devolver, vuelta por retrabajo, salió de producción), motivo si lo lleva (saltar y devolver) o la referencia a la entrada del historial de ORD (vuelta por retrabajo, PRO-039), quién y cuándo. Cada fila guarda su `laboratorio_id`. Es de **solo anexar** y la base lo impone: la cuenta de la aplicación no cambia ni borra filas, tampoco por borrado en cascada. Los tiempos de cada visita salen de estas filas. El último movimiento se guarda en la fila del **recorrido** (PRO-037), que no es de solo anexar: la cuenta de la aplicación solo cambia en ella la columna del último movimiento, no la borra ni la trunca, y esa columna apunta a un movimiento de la misma orden y del mismo laboratorio (llave compuesta). | Prueba en SQL: UPDATE, DELETE y TRUNCATE sobre los movimientos fallan con la cuenta de la aplicación; en el recorrido, cambiar algo distinto del último movimiento, borrar o truncar, falla; prueba de aislamiento: desde otro laboratorio, cero filas. | WL guarda visitas que se cierran al salir y no llevan laboratorio (MIN-PRO-WL-060 §7.3, R-09); se corrige con GEN-101 y el mismo criterio de ORD-110 y AUD-003. LID lleva eventos de solo anexar (MIN-PRO-LID-103) |
| PRO-041 | Los **motivos** de saltar y devolver son texto libre (el de la vuelta por retrabajo no vive aquí: vive en el historial de ORD, PRO-039): pueden traer datos del paciente. La pantalla avisa de no escribirlos. No van a la bitácora (los movimientos no van a ella, PRO-044), ni a los avisos, ni a registros técnicos. Los ve quien puede ver el recorrido. Como los movimientos son de solo anexar, un motivo con datos del paciente no se puede corregir: cuánto se conserva y cómo se atiende una petición de borrado queda **pendiente** de GEN-131. | Prueba: el aviso de «orden devuelta» no trae el motivo; ningún error ni registro técnico lo trae. | Mismo criterio que ORD-052 y GEN-130. LID manda los motivos a eventos, bitácora y avisos sin filtro (R-07): no se hereda |
| PRO-042 | El **detalle de la orden** muestra al personal «Va en: X · paso n de N» (N = estaciones encendidas) y el **recorrido**: cada estación con su hora de entrada y de salida (o «en curso»), y las marcas de retrabajo y de salto, en la zona horaria del laboratorio (LAB-014). Lo ve quien puede leer la orden (ORD-R01, ORD-R02); con solo «ver producción», junto con la hoja de producción y mientras siga en producción (PRO-070). | Prueba: una orden devuelta muestra la marca de retrabajo; las horas salen en la zona del laboratorio; sin ninguna de las dos vías, el recorrido responde 404. | WL lo hace (MIN-PRO-WL-045) |
| PRO-043 | Los movimientos del recorrido **son** su registro: el historial de la orden (ORD-110) no repite cada movimiento. | — | Lectura por confirmar. En WL el historial de la orden tiene un campo de estación actual (minado de WL §6) |
| PRO-044 | **Bitácora** (AUD-011): dejan entrada, en la misma operación, el cambio de modo, el alta, el cambio de nombre, apagar y encender, reordenar, el cambio de responsables y el cambio del calendario de carga. Si la entrada no se puede escribir, el cambio no ocurre. Los movimientos de órdenes no van a la bitácora: su registro son los movimientos del recorrido, que tampoco se pueden cambiar. | Prueba por tipo: cada cambio deja su entrada; con la bitácora fallando, no ocurre. | Corrige a WL, que no registra la configuración (R-06). WL sí lleva los movimientos a la bitácora (MIN-PRO-WL-030): dejarlos solo en el recorrido es lectura por confirmar |

### 3.6 Tablero y métricas (ola 1b)
Las consultas del tablero, del recorrido y de las métricas **solo leen: no guardan nada**.

| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| PRO-050 | **Tablero:** una columna por estación (encendida, o apagada si todavía tiene órdenes), en orden de posición, más una columna «recorrido terminado» (PRO-032) y otra «sin estación» para las En proceso sin estación de un laboratorio en serie (D-PRO-15 a, PRO-070). Cada tarjeta lleva folio del sistema, **folio propio, nombre del paciente**, tipo de trabajo, fecha de entrega y la marca de urgente, para quien tiene «ver producción»; **sin importes ni notas internas** (decidido por David el 2026-12-18, que cambió la lectura 7 del agente). El servidor arma el tablero por páginas, con un tamaño máximo de página que fija el plan, y filtra; el navegador no baja todas las órdenes. Los botones de mover solo aparecen con «mover órdenes entre estaciones». El nombre y el folio propio **se leen de la orden en cada consulta: PRO no los guarda**; las respuestas del tablero, la hoja y el recorrido piden no guardarse en caché (`no-store`), y ningún filtro lleva datos del paciente en la dirección (lectura por confirmar). | Prueba: la tarjeta trae el nombre del paciente y el folio propio, y no trae importes ni notas internas; la respuesta pide no guardarse en caché; editar el paciente en ORD cambia la tarjeta; sin «ver producción», 403; con muchas órdenes, el tablero responde por páginas. | WL lo hace, con el nombre del paciente en la tarjeta (R-05) y filtrando en el navegador hasta 1000 órdenes (R-13, MIN-PRO-WL-044). Paciente y folio propio en la tarjeta: **decidido por David (2026-12-18)**; GEN-131 |
| PRO-051 | **«Mi cola»:** a un responsable el tablero le marca sus estaciones y le ofrece ver solo esas. Es solo un filtro: no cambia lo que puede ver ni mover. | Prueba: con el filtro, el tablero trae solo las estaciones de las que es responsable elegible. | WL lo hace (MIN-PRO-WL-016) |
| PRO-052 | **Métricas por estación**, también las que no tienen movimientos (en cero): órdenes **en cola** (las que están ahí ahora), **tiempo promedio** de paso (solo visitas cerradas) y **porcentaje de retrabajo** (entradas marcadas como retrabajo entre entradas totales a esa estación; cero si no hubo). En global: el retrabajo de todo el laboratorio y la estación **cuello de botella** (la que tiene más órdenes en cola; si empatan, la de menor posición; ninguna si no hay órdenes en cola). Solo cuentan las órdenes que están en producción (PRO-038). | Prueba con un recorrido de ejemplo: las cifras salen como dicen las fórmulas; una orden cancelada no cuenta en cola; sin «ver producción», 403. | WL lo hace (MIN-PRO-WL-046, MIN-PRO-WL-047), contando también las canceladas (R-02, MIN-PRO-WL-048): no se hereda. Si REP absorbe las métricas: lectura por confirmar (sección 8) |

### 3.7 Avisos (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| PRO-060 | **Aviso de entrada a estación:** cuando una orden entra a una estación (también la primera, al entrar a producción) se avisa dentro del sistema a los **responsables elegibles** de esa estación que tienen «ver producción» (PRO-022), **menos a quien hizo el movimiento**. Si entró por retrabajo, el aviso lo dice («orden devuelta a X»). Lleva el folio del sistema y el nombre de la estación: **sin paciente, sin importes y sin el motivo**. El destinatario se comprueba al enviar (NOT-005); el aviso se anota en la misma operación que el movimiento (NOT-010) y si el envío falla no se deshace el movimiento (NOT-011). Por push, cuando exista (NOT, sección 3.5). | Prueba: una orden entra a «Fresado» con responsables A y B; la movió A; solo B recibe el aviso, con folio y estación y sin paciente. | WL lo hace salvo en la primera estación (MIN-PRO-WL-033 a MIN-PRO-WL-035) y sin comprobar si el responsable sigue activo (R-03): no se hereda (David, 2026-12-16). Avisar también en la primera estación: lectura por confirmar. NOT-001, NOT-006 |
| PRO-061 | **No hay escalamiento por retraso** ni tiempo objetivo por estación en la ola 1b. | — | WL no lo tiene (MIN-PRO-WL-041, MIN-PRO-WL-042). LID mide plazos con su planificador (MIN-PRO-LID-074), que queda fuera (3.11) |

### 3.8 Quién ve qué (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| PRO-070 | **Quién ve las órdenes que están en una estación** (decidido por David el 2026-12-18, D-PRO-05 a), como WL: quien tiene «ver producción» ve en el tablero todas las órdenes que están en una estación **o con el recorrido terminado** (PRO-032) y las En proceso **sin estación** de un laboratorio en serie (D-PRO-15 a), en una columna propia del tablero, y puede abrir su **hoja de producción** (lo mismo que lleva la hoja impresa de ORD-105: sin precios ni notas internas) y su **recorrido** (PRO-042), **solo mientras la orden siga en producción**; no abre el resto de la orden (mensajes, archivos, notas, historial); al salir (PRO-038), vuelve a valer solo ORD-103. | Prueba: una persona de Producción sin «ver todas las órdenes» abre la hoja de una orden que está en «Yesos» y la de una con el recorrido terminado; la respuesta no trae precios ni notas internas; cuando la orden pasa a Terminada, la hoja y el recorrido responden 404; pedir la orden completa (no la hoja), 404. | WL lo hace sin límite de estado ni permiso propio («cualquiera jala», R-04, MIN-PRO-WL-043). ORD-103 dejó esto a PRO. LID deja ver todas las unidades con su permiso de lectura (MIN-PRO-LID-092) |
| PRO-071 | **El dentista no recibe** la estación, el recorrido, los responsables ni las métricas de sus órdenes: ve solo el estado de ORD (decidido por David el 2026-12-18, D-PRO-09 a). | Prueba: el detalle de su orden en producción no trae la estación actual, tampoco por la API directa; un dentista que llama a una ruta de producción del personal recibe 403. | Corrige a WL, que se la manda por la API aunque la pantalla la oculte (R-08) |
| PRO-072 | Toda operación con datos de un laboratorio tiene su **prueba de aislamiento** contra base real: desde otro laboratorio, «no encontrado». Las referencias entre tablas de PRO (movimiento a estación, responsable a estación, recorrido a orden, recorrido a su último movimiento y, desde la 1.1, movimiento de vuelta por retrabajo a su entrada del historial de ORD, con la misma orden y el mismo laboratorio en la llave; esa entrada es del tipo «reapertura por retrabajo» y PRO solo lee de ella el motivo (lectura por confirmar)) incluyen el laboratorio en la llave, para que no se pueda apuntar a una fila de otro laboratorio. | Prueba con la plantilla de `pruebas/plantillas/`, por operación; una referencia a una estación de otro laboratorio falla igual que a una que no existe; una referencia a una entrada del historial de otra orden o de otro laboratorio también falla, y también una a una entrada de otro tipo de la misma orden (por ejemplo, la de cancelación). | GEN-104. WL no la tiene (R-10) |

### 3.9 Calendario de carga (ola 1b; ORD-122, D-ORD-17)
Es la cuenta de **minutos de trabajo por día de todo el laboratorio**; no depende de las estaciones (WL
MIN-PRO-WL-058). Las consultas del calendario y el aviso de fecha **solo leen: no guardan nada**.

| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| PRO-080 | **Ajustes del calendario,** con «configurar producción»: minutos productivos por cada día de la semana (enteros de 0 a 1440); excepciones por fecha con etiqueta de largo máximo que fija el plan (como máximo 366, sin repetir fecha; 0 minutos es día cerrado); **minutos por concepto** del catálogo del laboratorio (enteros de 0 a 10 080; CAT-065); el interruptor del calendario y el de compartir con los dentistas. Solo se aceptan conceptos del catálogo del laboratorio. Se guarda todo o nada. | Prueba: un concepto de otro laboratorio, 404; 1441 minutos, 422; dos excepciones con la misma fecha, 422; sin «configurar producción», leer o guardar los ajustes, 403. | WL lo hace (MIN-PRO-WL-049), con los minutos ligados al código del concepto; aquí al concepto mismo (lectura por confirmar: al migrar se traducen, sección 8) |
| PRO-081 | **Sin valores de fábrica en la jornada** (D-PRO-12): el calendario nace apagado y no se puede encender mientras falten los minutos de algún día de la semana. Un concepto sin minutos queda «sin estimar»; 0 minutos es «sin tiempo adicional», dicho a propósito. | Prueba: encender el calendario sin la jornada completa, 422. | WL pone 420 minutos de lunes a viernes y 0 el fin de semana sin que ninguna fuente lo diga (MIN-PRO-WL-050; duda 7). AGENTS.md §3 («ausencia no es permiso»). Decidido por David (2026-12-18, D-PRO-12 a) |
| PRO-082 | **Minutos de una orden:** la suma de «minutos del concepto × cantidad» con las mismas cantidades que usa el cálculo del importe (ORD-071, D-ORD-29), nunca con importes. Un concepto sin minutos deja la orden «sin estimar». | Prueba: una orden con 3 coronas de 60 minutos suma 180. | WL lo hace (MIN-PRO-WL-051) |
| PRO-083 | **Reparto de la carga:** cada orden se coloca **hacia atrás desde su fecha de entrega**, llenando los días abiertos anteriores sin pasar de lo disponible, sin ir antes de hoy ni más de 90 días antes de la entrega; lo que no cabe cuenta como **exceso** en la fecha de entrega. Las órdenes En revisión cuentan como provisionales y se colocan después de las confirmadas (Aprobada y En proceso); las Terminadas no consumen carga; las que no tienen fecha no se colocan y se cuentan aparte. Los días son los de la zona horaria del laboratorio (LAB-014). | Prueba con el ejemplo de WL (no es caso dorado): entrega el viernes, 600 minutos, 420 disponibles el viernes: 420 el viernes y 180 el jueves. | WL lo hace (MIN-PRO-WL-053) |
| PRO-084 | **Ocupación del día** = (confirmado + provisional + exceso) ÷ disponible, con tope de 100 %; un día sin minutos se muestra cerrado. Colores: 100 % o más, rojo; 70 % o más, amarillo; menos, verde. | Prueba: un día con 300 de 420 minutos ocupados sale amarillo. | WL lo hace (MIN-PRO-WL-054) |
| PRO-085 | Si faltan minutos de algún concepto, hay órdenes sin fecha o vencidas antes del rango, o se llegó al tope de órdenes de la consulta, el calendario y el aviso quedan **«incompletos»** y no afirman que haya lugar. | Prueba: con un concepto sin minutos, la respuesta dice «incompleto». | WL lo hace (MIN-PRO-WL-055) |
| PRO-086 | **Quién ve el calendario:** el personal con «ver todas las órdenes», solo si está encendido. Trae órdenes de su laboratorio En revisión, Aprobada, En proceso y Terminada, con entrega dentro del rango pedido y un horizonte, hasta un tope (WL: de 1 a 43 días, 90 de horizonte y 1000 órdenes; los valores los confirma el plan), **sin importes ni datos del paciente**. | Prueba: sin «ver todas las órdenes», 403; con el calendario apagado, 422; la respuesta no trae importes ni paciente. | WL lo hace (MIN-PRO-WL-052), con 403 cuando está apagado. El 422 sigue la regla de la sección 2 (lectura por confirmar) |
| PRO-087 | **El dentista** ve, solo si el calendario está encendido y compartido, por cada día: un porcentaje, si está cerrado, si es incierto y si **puede pedir** esa fecha (hoy o después, sin incertidumbre y por debajo de 100 %). Nunca órdenes ajenas, y solo del laboratorio de su sesión (GEN-006). La ocupación se calcula con una consulta de agregado que devuelve solo cifras por día, sin identificadores de órdenes ni de clientes, con los mismos topes de rango y horizonte que el personal (PRO-086); lee órdenes de todos los clientes del laboratorio, no solo las del dentista, así que el plan revisa que esa consulta no le abra al dentista la lectura de otras fichas (ORD-104); si es una función, lleva `search_path` fijo y `EXECUTE` revocado (AGENTS.md §4). Lo que pida sigue siendo «fecha solicitada» (ORD-092). | Prueba: con el calendario sin compartir, el dentista recibe 422; la respuesta no trae órdenes; un rango mayor que el tope, 422. | WL lo hace (MIN-PRO-WL-056) |
| PRO-088 | **Aviso al elegir la fecha de entrega:** al capturar una orden y al aprobarla (cuando se fija la fecha comprometida, ORD-092), quien ve el calendario recibe una estimación: horas de la orden, si el día está cerrado, cuánto exceso produciría y si el cálculo está incompleto. **No bloquea y no propone otra fecha.** | Prueba: elegir un día saturado no impide guardar la orden. | WL lo hace al capturar (MIN-PRO-WL-057). Mostrarlo también al aprobar: lectura por confirmar |

### 3.10 Lo que la 1b deja preparado para la ola 2
Pedido por David (2026-12-16): no se construye, pero el diseño de la 1b no debe cerrarles el camino. **Todo lo de esta
sección es lectura por confirmar.**

**Rutas por tipo de trabajo (como LID, MIN-PRO-LID-009 a 025).** En la 1b hay una sola ruta implícita por
laboratorio: las estaciones encendidas, en su orden. Para sumar rutas habría que: agregar la ruta como lista ordenada
de estaciones ligada a un tipo de trabajo; que cada orden guarde, al entrar a producción, qué ruta (y qué versión)
le tocó, para que cambiar una ruta no mueva las órdenes en curso (LID, MIN-PRO-LID-014). Lo que evita la 1b para que
eso salga barato:
- **Una sola regla** del servidor decide cuál es la siguiente estación; nada más la calcula (ni la pantalla ni el
  calendario). Con rutas, se cambia en ese punto.
- El recorrido guarda **la estación por su identificador**, nunca su posición: reordenar o tener varias rutas no
  rompe la historia.
- **Ninguna regla depende del nombre ni de la posición de una estación** («Recepción», «Entrega», «la última»): la
  última estación no tiene ningún efecto especial (PRO-032).

**Avance por trabajo (como las unidades de producción de LID, MIN-PRO-LID-028).** En la 1b recorre la orden entera.
Para sumar avance por trabajo habría que permitir varios recorridos por orden, uno por trabajo. Lo que evita la 1b:
- La estación actual **no** se guarda como dato de la orden: vive en su **recorrido**, que en la 1b es uno por
  orden. Las filas del recorrido apuntan al recorrido, no a la orden.
- Las métricas cuentan **recorridos** en cola (en la 1b es lo mismo que órdenes).
- El estado de la orden **no se deduce** de las estaciones (decidido por David): tener varios recorridos no cambia
  la tabla de estados de ORD. Cuándo una orden con varios trabajos se marca Terminada seguiría siendo de ORD.
- La regla de que una operación repetida no hace nada dos veces (PRO-037) es la que un escáner de estación
  necesitaría después.

Lo que **sí costaría** cambiar en la ola 2: la pantalla del tablero (una tarjeta por trabajo) y el calendario, si
llega a ser por estación. Los recorridos de la 1b quedan como el único recorrido de cada orden, sin migrar nada.

### 3.11 Fuera de la ola 1b
| ID | Tema | Fuente |
|---|---|---|
| PRO-090 | **Rutas por tipo de trabajo**, sus versiones y rutas alternas con motivo. | Decidido por David (2026-12-16). LID (MIN-PRO-LID-009 a 025) |
| PRO-091 | **Avance por trabajo** (varias unidades por orden). | Decidido por David (2026-12-16). LID (MIN-PRO-LID-028) |
| PRO-092 | **Escáner con gafetes y tabletas** de estación. Si llega, el gafete no se puede adivinar y la sesión de la tableta caduca (LID R-05, R-06, R-09). | Decidido por David (2026-12-16). LID (MIN-PRO-LID-062 a 069) |
| PRO-093 | **Planificador**, plazos por paso, holgura y capacidad por estación. | Decidido por David (2026-12-16). LID (MIN-PRO-LID-070 a 080) |
| PRO-094 | **Estación de calidad** e inspección antes de la entrega: módulo CAL, ola 2. | Decidido por David (2026-12-16). LID (MIN-PRO-LID-001, 011, 032 a 035) |
| PRO-095 | **Esperas por material** (INV), **bultos y envíos** (LOG), **destajo** (DES) y **bloqueos de equipo** (EQU): ola 2. | SPEC general §5. LID (MIN-PRO-LID-029, 046, 048 a 052, 056, 095) |
| PRO-096 | **Escalamiento por retraso** y tiempo objetivo por estación. | PRO-061 |
| PRO-097 | **Asignación automática de técnico** (ORD-124): no en la 1b; el técnico se elige a mano (ORD-011) (decidido por David el 2026-12-18, D-PRO-10 a). | WL (MIN-PRO-WL-037) |
| PRO-098 | De LID, sin entrar a la 1b: **iniciar paso** como movimiento aparte (MIN-PRO-LID-036), **poner en espera a mano** (MIN-PRO-LID-042) y los **tipos de regreso** distintos de retrabajo (MIN-PRO-LID-038). En la 1b, una orden entra a la estación y la completa, la salta o la devuelve por retrabajo. **Lectura por confirmar** | LID |
| PRO-099 | De WL, sin heredarse: el **avance de 60 % y 100 %** que fija mover (MIN-PRO-WL-032; PRO-035 lo deja fuera) y las **entradas de fallo** de los movimientos en la bitácora (MIN-PRO-WL-030; PRO-044). **Lectura por confirmar** | WL |

## 4. Datos
- **Ajustes de producción del laboratorio** (con `laboratorio_id`): modo de trabajo; calendario de carga (minutos por
  día de la semana, excepciones por fecha, encendido, compartir). En WL viven en un JSON de ajustes del laboratorio
  (minado de WL §7.5); aquí son datos de PRO (SPEC-LABORATORIO §6 los deja a PRO, ORD y CAT).
- **Minutos por concepto** (con `laboratorio_id`): concepto del catálogo del laboratorio y minutos.
- **Estación** (con `laboratorio_id`, seguridad por filas real): nombre, posición (única en el laboratorio),
  encendida o apagada. Sin borrado.
- **Responsable de estación** (con `laboratorio_id` propio, GEN-101; en WL no lo lleva, R-09): estación y la relación
  de la persona con el laboratorio.
- **Recorrido** (con `laboratorio_id`): uno por orden en la 1b, único por orden (la base lo impone), creado al pasar la orden a En proceso, al instalar PRO o al reabrir si faltaba (PRO-030, PRO-039); la orden a la que pertenece y su **último movimiento**. Es la única fila de PRO que cambia con los movimientos (PRO-037).
- **Movimiento del recorrido** (con `laboratorio_id`; solo anexar, impuesto por la base): recorrido, estación de
  salida, estación de entrada, la visita que cierra (única: una visita, una salida), tipo, marca de retrabajo, motivo (saltar y devolver) o referencia a la entrada del historial de ORD (vuelta por retrabajo), quién, cuándo. **Todo movimiento tiene su propio identificador**, que es el que el recorrido guarda como último (PRO-037). Una visita es la fila que mete la orden en una estación; las filas que no abren estación (completar la última, salir de producción) no abren visita, pero sí son último movimiento.
- **Llaves entre tablas** con el laboratorio incluido (PRO-072).
- **Dinero:** PRO no guarda importes. **Datos personales y de salud:** los motivos (PRO-041); el nombre del paciente y el
  folio propio aparecen en la tarjeta del tablero para quien tiene «ver producción» (PRO-050, decidido por David el
  2026-12-18), nunca en los avisos ni en el calendario.
- **Fechas:** con zona horaria; los días del calendario son los del laboratorio (LAB-014). En WL las marcas de tiempo
  no llevan zona (minado de WL §7).

## 5. Casos de error
Forma: `{ error: { codigo, mensaje } }`. Sin sesión, 401. Sin permiso, 403, antes de buscar nada. Un movimiento sigue el orden de comprobaciones de PRO-036. Estación, orden o
persona de otro laboratorio o inexistente, 404, idénticos. Datos inválidos, laboratorio en taller, orden que no está
En proceso o que no está donde el movimiento lo pide, destino apagado o en la dirección equivocada, persona no elegible, calendario apagado o sin
compartir, jornada incompleta al encender, 422. El último movimiento que se vio ya no es el último (PRO-037), lista de estaciones
cambiada al reordenar, alta simultánea en la misma posición, 409, sin datos de la orden. Bitácora o recorrido sin
escribir: 500 y la acción no ocurre. Ningún error lleva el nombre del paciente ni el texto de un motivo.

## 6. Fuera de alcance
- Estados, permisos de estado, técnico, importe y fecha de la orden: ORD. Avisos y sus canales: NOT. Bitácora: AUD.
  Personas, roles y bajas: ACC. Zona horaria: LAB. Conceptos: CAT.
- Todo lo de 3.11. Reportes de producción más allá de las métricas de 3.6: REP.

## 7. Decisiones para David (paquete D-PRO)
**Decidido por David (2026-12-18):** 01 (a) · 02 (a) · 03 (a) · **04 (b)** · 05 (a) · 06 (a) · 07 (a) · 08 (a), con el aviso
en pantalla · 09 (a) · 10 (a) · 11 (a) · 12 (a) · 13 (a) · 14 (a) · 15 (a). **D-PRO-04 (b), precisado por David:** una orden
Terminada puede volver a En proceso solo por retrabajo, con un permiso propio y motivo obligatorio, y queda en el
recorrido y en el historial; nunca desde Entregada ni Cancelada (PRO-039; ORD-044 enmendado en su propio PR). La
tabla queda como se presentó.

| ID | Qué decido | Qué hace LID | Qué hace Web-LABDEN | Opciones | Riesgo | Recomendación del agente |
|---|---|---|---|---|---|---|
| D-PRO-01 | **Cuándo entra la orden a la primera estación** (PRO-030) | La incorpora a producción ya aprobada, con permiso de revisar (MIN-PRO-LID-027) | Al crearla, todavía En revisión (MIN-PRO-WL-017) | (a) Al pasar a En proceso por ORD; (b) al aprobarse; (c) al crearse, como WL | (c) produce algo sin aprobar. (b) deja dos verdades: en estación pero «Aprobada». Con (a), un laboratorio que hoy usa su primera estación para revisar la orden debe revisarla antes de pasarla a En proceso | **(a)** |
| D-PRO-02 | **Qué pasa al completar la última estación** (PRO-032) | Termina el recorrido; la entrega es un registro aparte (MIN-PRO-LID-033) | Entrega la orden y sella la fecha (MIN-PRO-WL-021) | (a) Recorrido terminado; la orden sigue En proceso hasta que alguien la marca Terminada con ORD; (b) la misma operación pide además a ORD pasarla a Terminada, con su permiso, su versión y su comprobación de importe; si algo falla, no se mueve nada | (a) es un clic más. (b) une dos operaciones con dos permisos y dos versiones: más reglas que sostener | **(a)** |
| D-PRO-03 | **Terminar o cancelar una orden con el recorrido a medias** (PRO-038) | No se cancela si alguna vez llegó a Terminada; cancelar cierra sus unidades (MIN-PRO-LID-053, 054) | Se puede, y la orden se queda en su estación como tarjeta fantasma (R-02) | (a) Se permite: la estación abierta se cierra en la misma operación con la marca «salió de producción», la causa, quién y cuándo; (b) Terminada exige el recorrido completo; cancelar siempre se permite | Con (a), quien solo puede cambiar el estado en ORD termina una orden sin pasar por todas las estaciones y sin motivo, a diferencia de saltar (PRO-033); queda en el recorrido. Con (b), una estación mal configurada impide terminar | **(a)** |
| D-PRO-04 | **Retrabajo de una orden Terminada** (PRO-034, PRO-039) | Una unidad puede volver a producción después de Terminada (MIN-PRO-LID-054) | «Devolver» reabre una Terminada a En proceso (R-01) | (a) No en la 1b: solo se devuelve una orden En proceso; (b) reabrir Terminada a En proceso con permiso y motivo | **(b) choca con ORD-044** (tabla de abajo). Con (a), una pieza que vuelve después de Terminada se recaptura o se cancela y recaptura | **(a)**; si hace falta, (b) se decide como cambio de ORD |
| D-PRO-05 | **Quién ve y quién mueve las órdenes en estación** (PRO-021, PRO-070) | Con permiso de lectura se ven todas las unidades; con el de operar se mueve cualquiera (MIN-PRO-LID-092, 093) | «Cualquiera jala»: quien no ve todo ve todas las que están en una estación y cualquiera con permiso mueve cualquiera (R-04, MIN-PRO-WL-015) | (a) Como WL: «ver producción» ve todas las órdenes en estación mientras estén en producción; cualquiera con «mover» mueve cualquiera; (b) cada responsable ve y mueve solo lo de sus estaciones; (c) nada más que ORD-103 | (a) deja ver a más personas los datos de esas órdenes (personal del laboratorio). (b) frena al laboratorio cuando falta alguien. (c) deja a Producción sin ver lo que tiene que mover | **(a)** |
| D-PRO-06 | **Permisos y roles de partida** (sección 2) | Leer, operar, supervisar (saltar y devolver) y configurar (MIN-PRO-LID-093, 094) | «Configurar el laboratorio» para configurar; «cambiar estado de órdenes» para mover; leer sin permiso | (a) Tres permisos nuevos (configurar, ver y mover), con los roles de la sección 2; saltar y devolver con el mismo permiso de mover, más motivo; (b) además un permiso aparte para saltar y devolver, como LID | Con (a), quien completa también salta y devuelve (queda el motivo). (b) suma un permiso | **(a)** |
| D-PRO-07 | **Qué hacen los movimientos con la versión de la orden** (PRO-035) | Cada unidad tiene su propia revisión (MIN-PRO-LID-089) | Mover no pide la versión de la orden; compara la estación esperada (MIN-PRO-WL-025) | (a) El recorrido es aparte: mover no cambia ni pide la versión de la orden; (b) mover es una escritura sobre la orden y cambia su versión | Con (b), un técnico que mueve una orden hace fallar la edición que Recepción tenía abierta | **(a)** |
| D-PRO-08 | **Pasar a taller con órdenes en estaciones** (PRO-003) | No tiene modos | Se permite y no limpia nada: el servidor sigue moviéndolas (R-12) | (a) Se permite: las estaciones abiertas se cierran con la marca «salió de producción», en la misma operación; (b) se rechaza mientras haya órdenes en estaciones | Con (a) se pierde en qué estación iba cada una (queda en el recorrido), y quien solo configura saca de golpe todas las órdenes de producción, sin el permiso de mover; el cambio es todo o nada, con un tope de órdenes que fija el plan. Con (b), el laboratorio no puede cambiar de modo hasta terminar todo | **(a)**, con aviso en la pantalla de cuántas órdenes saldrán |
| D-PRO-09 | **¿El dentista ve en qué estación va su orden?** (PRO-071) | No se minó el portal de LID | La pantalla la oculta; la API se la manda (R-08) | (a) No: ve solo el estado de ORD; (b) sí, el nombre de la estación | (b) muestra la organización interna del laboratorio | **(a)**; preguntar al cliente si lo quiere |
| D-PRO-10 | **Asignación automática de técnico** (ORD-124, PRO-097) | No la tiene | En taller, al de menos órdenes activas; con carreras y empate fijo (MIN-PRO-WL-037, R-14) | (a) No en la 1b: el técnico se elige a mano (ORD-011); (b) como WL, corrigiendo la carrera | Con (a), un laboratorio en taller que hoy deja que WL reparta tendrá que asignar a mano | **(a)**; preguntar al cliente si lo usa |
| D-PRO-11 | **Plantilla sugerida de estaciones** (PRO-016) | Ocho áreas fijas, propias de su cliente | Ofrece 8 (Recepción, Yesos, Fresado, Articulador, Ajuste, Encerillaje, Hornos, Entrega) solo en la pantalla; puede quedar a medias | (a) Se ofrece la de WL, editable, y se crea completa o nada; (b) no hay plantilla | La plantilla es de WL, no de una fuente del cliente | **(a)** |
| D-PRO-12 | **Jornada de fábrica del calendario** (PRO-081) | Capacidad por estación (MIN-PRO-LID-075); sin valor de fábrica para la frecuencia del planificador (MIN-PRO-LID-079) | 420 minutos de lunes a viernes y 0 el fin de semana (MIN-PRO-WL-050) | (a) Sin valor de fábrica: no se enciende sin jornada (fila en `docs/LISTA-ARRANQUE.md`); (b) como WL | (b) inventa la jornada de cada laboratorio | **(a)** |
| D-PRO-13 | **Qué se migra de WL** (sección 8) | No aplica | Estaciones, responsables, estación actual de cada orden, historial de estaciones, modo y calendario (MIN-PRO-WL-060) | (a) Todo; (b) solo estaciones, responsables, modo y calendario | Con (b) las métricas empiezan de cero y las órdenes en curso pierden su lugar en el tablero | **(a)** |
| D-PRO-14 | **Apagar una estación con órdenes dentro** (PRO-014) | Se rechaza (MIN-PRO-LID-003) | Se permite; las órdenes que están ahí salen con los movimientos normales (MIN-PRO-WL-007) | (a) Como WL; (b) como LID: primero se sacan las órdenes | (b) obliga a mover cada orden antes de apagar una estación | **(a)** |
| D-PRO-15 | **Cómo entra a una estación una orden En proceso que quedó sin estación** (PRO-030: ya estaba En proceso cuando el laboratorio pasó a serie, o no había estaciones encendidas) | No aplica: incorpora al aprobar (MIN-PRO-LID-027) | No hay forma: quedan sin estación (MIN-PRO-WL-019) | (a) Una operación «meter a producción», con el permiso de mover (fila en la sección 2), que la deja en la primera estación encendida; PRO-070 cubre también esas órdenes mientras el laboratorio esté en serie, para que Producción las vea; (b) como WL: no entran nunca y siguen solo con ORD | Con (b), esas órdenes no aparecen en el tablero ni en las métricas mientras no se terminen | **(a)** |

**Lo que chocaba con una SPEC aprobada** (resuelto por David el 2026-12-18 con la enmienda de ORD-044):

| Tema | SPEC aprobada | Lo que pediría la opción | Quién decide |
|---|---|---|---|
| Retrabajo de una orden Terminada (D-PRO-04, opción b) | ORD-044: «Retroceder un estado: no existe en la ola 1a»; D-ORD-04: «el retrabajo se decide con PRO» | Que una Terminada vuelva a En proceso por retrabajo, con permiso y motivo | David eligió (b) (2026-12-18): ORD-044 se enmienda en su propio PR, que se fusiona antes que este |

**Lecturas de la versión 0.3:** confirmadas por David el 2026-12-18, salvo la 7, que cambió (abajo, tachada en palabras):
1. Las estaciones se pueden preparar en cualquier modo (PRO-002).
2. Hay un máximo de estaciones por laboratorio que fija el plan (PRO-010).
3. Mandar una posición al editar se rechaza en vez de ignorarse (PRO-012).
4. Un responsable que recupera la elegibilidad vuelve a contar (PRO-022).
5. El recorrido es el registro de los movimientos y el historial de la orden no los repite (PRO-043).
6. La configuración va a la bitácora; los movimientos se quedan en el recorrido (PRO-044).
7. ~~La tarjeta del tablero no lleva el nombre del paciente ni el folio propio~~. **David decidió lo contrario (2026-12-18):** la tarjeta lleva el nombre del paciente y el folio propio para quien tiene «ver producción», sin precios ni notas internas (PRO-050).
8. Las métricas se quedan en PRO aunque REP llegue después (PRO-052).
9. Avisar también al entrar a la primera estación (PRO-060).
10. Los minutos se ligan al concepto, no a su código (PRO-080).
11. Con el calendario apagado responde 422 y no 403 (PRO-086).
12. El aviso de fecha sale también al aprobar (PRO-088).
13. Todo lo de 3.10.
14. El movimiento no exige el importe completo de la orden (PRO-035).
15. El motivo de 3 a 500 caracteres, el largo de ORD-052 (PRO-033).
16. Reordenar lleva la versión de la lista, como LID (PRO-015).
17. La salida de producción se cierra en la misma operación de ORD (PRO-038).
18. El reintento responde 409 (PRO-037). Lo que se compara lo decidió David el 2026-12-18: el último movimiento, no la visita.
19. Para recibir el aviso de estación hace falta además «ver producción» (PRO-022).
20. Lo de LID y WL que no entra (PRO-098, PRO-099).
21. Una orden con el recorrido terminado se puede devolver por retrabajo (PRO-034).
22. Con «ver producción», la hoja de producción y el recorrido, no la orden completa (PRO-070).

**Lecturas nuevas de la versión 1.0, por confirmar:**
23. Al reabrir por retrabajo, la orden entra a la primera estación encendida (la misma regla de PRO-030), y basta el
    permiso de reabrir de ORD, sin «mover órdenes entre estaciones» (PRO-039). El motivo **no se copia** al recorrido
    (decidido por David el 2026-12-18): PRO lo lee del historial de ORD y lo ve también quien tiene «ver producción».
24. El movimiento de vuelta por retrabajo apunta a la entrada del historial de ORD-044 que guarda el motivo, uno solo
    (PRO-039); si el texto se borra por GEN-131, el recorrido muestra que hubo motivo, sin texto.
25. Los movimientos que nacen de ORD no llevan el último movimiento visto: los protege la versión de la orden (PRO-037).
26. El recorrido nace al pasar a En proceso en cualquier modo, también en taller (PRO-030); PRO comprueba el estado con
    el bloqueo del recorrido tomado, con orden fijo de bloqueo (PRO-037).
27. La fila «salió de producción» se anexa también con el recorrido terminado o sin estación (PRO-038).
28. El tablero lee el paciente de la orden en cada consulta, sin caché ni datos del paciente en la dirección (PRO-050).
29. Al instalar PRO, toda orden En proceso recibe su recorrido; toda entrada a producción y la reapertura lo crean si falta (PRO-030, PRO-039).
30. La reapertura anexa su fila en cualquier modo (PRO-039).
31. «Orden en producción» incluye las sin estación y con el recorrido terminado, para el aviso y el tope (PRO-003); bloqueo de los ajustes compartido o exclusivo (PRO-037).

**Confirmadas por David el 2026-12-18:** 26, 29, 30 y 31; la 23 cambia por su decisión (el motivo no se copia).

## 8. Para la sesión principal
Son propuestas: lo que cambia otro documento lo aplica la sesión principal.

- **Fila de la tabla §5 de la SPEC general:** PRO, `SPEC-PRODUCCION.md`, depende de ORD, ola 1b. Estado:
  **aprobada por David (2026-12-18)**. La etapa de `docs/AVANCE.md` la marca la sesión principal.
- **Plan de cimientos §6:** falta la ruta `docs/specs/SPEC-PRODUCCION.md` entre las asignadas al carril B (ya se
  avisó en el PR #71).
- **ORD:** (1) la transición de Aprobada a En proceso mete la orden en la primera estación en la misma operación
  (PRO-030, D-PRO-01 a); (2) las transiciones que sacan una orden de En proceso cierran su estación
  abierta en la misma operación (PRO-038); (3) ORD-103 agrega que «ver producción» abre la **hoja de producción y el recorrido** de las órdenes en producción, **no la orden completa** (PRO-070, D-PRO-05 a); (4) ORD-124: sin asignación automática en la 1b (D-PRO-10 a). El regreso de Terminada a En
  proceso por retrabajo ya no va aquí: lo enmienda ORD-044 en su propio PR (David, 2026-12-18).
- **Permisos nuevos para la plantilla de roles (ACC-044):** configurar producción, ver producción y mover órdenes
  entre estaciones, con los roles de partida de la sección 2 (D-PRO-06 a). El de reabrir por retrabajo es de ORD
  («reabrir órdenes por retrabajo», ORD-044) y lo lista el PR de esa enmienda.
- **ACC-056:** las responsabilidades de estación no frenan una baja (PRO-022).
- **NOT:** tipo de aviso «entrada a estación» (y su variante de retrabajo, también al reabrir, PRO-039) para el catálogo (NOT-001), dentro del
  sistema y por push cuando exista (PRO-060).
- **AUD-023:** tipos de la bitácora de PRO-044 para la lista cerrada.
- **`docs/LISTA-ARRANQUE.md`:** fila «jornada del calendario de carga»: sin valor de fábrica; si falta, el calendario
  no se puede encender (rechaza) (PRO-081, D-PRO-12 a).
- **MIG** (trampas del minado de WL): estaciones, posiciones, encendidas, responsables (sin laboratorio en WL); la
  estación actual de cada orden en curso y el historial de estaciones (`order_station_events`, con marcas de tiempo
  sin zona) (D-PRO-13 a: se migra todo); las órdenes de WL que están en una estación **todavía En revisión o Aprobada**
  (WL las mete al crearlas) no encajan con PRO-030: la migración decide cómo quedan; el modo y los ajustes de
  capacidad, cuyos minutos están ligados al **código** del concepto y hay que traducir al concepto migrado; las
  estaciones borradas en WL dejaron órdenes con estación vacía.
- **Condiciones para el plan** (menores de la ronda 6, sin decidir aquí): el tope de PRO-003 se fija midiendo, con prueba de
  tiempo al volumen del laboratorio más grande de WL, y el rechazo dice cuántas órdenes sobran (decidido por David el 2026-12-18); el cambio de modo relee estado y visita abierta
  con cada recorrido bloqueado y se salta las que ya salieron; la fila de ajustes de producción existe siempre (o el
  bloqueo es de aviso por laboratorio) y los bloqueos se toman después de los pasos 1 a 3 de PRO-036; el relleno de la
  instalación corre con la RLS forzada, por laboratorio, bloqueando las órdenes, y se prueba con dos laboratorios con
  órdenes En proceso; pruebas de cambio de modo contra completar y contra una salida de ORD, y del conteo con una orden
  con el recorrido terminado.
- **REP:** si absorbe las métricas de PRO-052.
- **LAB-042:** si la exportación del laboratorio incluye estaciones, responsables y recorridos (duda 12 del minado de WL).
- **GEN-131:** plazo de conservación de los motivos del recorrido (PRO-041). **Para la lista de preguntas al asesor
  legal** (decidido por David el 2026-12-18): los motivos de saltar y devolver (PRO-033, PRO-034) sí viven en el recorrido, que no se borra;
  el de la vuelta por retrabajo vive en el historial de ORD y el recorrido solo lo referencia.
- **MIG, además:** los avisos de «entrada a estación» ya generados en WL (MIN-PRO-WL-060, punto 7) y las órdenes En proceso sin estación (D-PRO-15); toda orden En proceso migrada llega con su recorrido creado (PRO-030).
- **ORD-044:** el choque con PRO-039 lo resolvió David el 2026-12-18: vale PRO. Toda orden En proceso tiene recorrido
  en cualquier modo y la reapertura siempre anexa su fila, también en taller; la frase de ORD-044 se corrige en el
  mismo PR que esta versión.
- **`docs/PREGUNTAS-CLIENTE.md`, filas propuestas** (las recomendaciones mandan preguntar): si el dentista quiere ver
  la etapa de su orden (D-PRO-09); si el laboratorio usa hoy el reparto automático de técnico (D-PRO-10).

## 9. Registro de cambios
- 0.1 (2026-12-16): borrador del carril B sobre las bases que eligió David (WL base, LID enriquece).
- 0.2 (2026-12-16): ronda 1 de revisión local: orden de comprobaciones y lectura antes de mover (PRO-036), idempotencia por visita (PRO-037), recorrido terminado visible (PRO-070), hoja de producción en vez del detalle, sin folio propio en la tarjeta, aviso solo con «ver producción», llaves con laboratorio, D-PRO-14 y D-PRO-15, PRO-098 y PRO-099.
- 0.3 (2026-12-16): ronda 2: la visita abierta vive en el recorrido, que es lo que se bloquea; «ver producción» abre la hoja y el recorrido, no la orden completa; orden de comprobaciones completo; devolver desde el recorrido terminado.
- 1.0 (2026-12-18): decisiones de David. Paquete D-PRO-01 a 15 decidido (04 en b, con la reapertura por retrabajo
  de ORD-044: PRO-039; 08 con el aviso en pantalla: PRO-003). La idempotencia compara siempre el último movimiento
  (PRO-037, PRO-036, PRO-038, PRO-040, secciones 4 y 5). La tarjeta del tablero lleva paciente y folio propio
  (PRO-050). Lecturas de la 0.3 confirmadas salvo la 7; lecturas nuevas 23 a 25. **Aprobada por David (2026-12-18).**
- 1.0, ronda 5 (2026-12-18): hallazgos de la ronda 4 corregidos sin cambiar decisiones: todo movimiento tiene su
  identificador; el recorrido nace al pasar a En proceso en cualquier modo (sin «ninguno»); PRO comprueba el estado con
  el bloqueo del recorrido y orden fijo de bloqueo; reabrir entra a la primera estación encendida; columna «sin
  estación»; tablero sin caché y sin copiar al paciente; permiso del conteo de PRO-003. Lecturas 26 a 28.
- 1.0, ronda 6 (2026-12-18, autorizada por David): N5-1 corregido sin cambiar decisiones: al instalar PRO toda orden
  En proceso recibe recorrido y toda entrada a producción lo crea si falta; la reapertura anexa su fila en cualquier
  modo; «orden en producción» definida para el aviso y el tope; bloqueo de los ajustes. Lecturas 29 a 31. La ronda 6 salió con 0 importantes en los dos revisores; menores: textos de la sección 4 y PRO-037,
  autor y fecha del relleno, y condiciones para el plan en la sección 8.
- 1.1 (2026-12-18): último paquete de David: el tope de PRO-003 cuenta todas las En proceso y se fija midiendo; el motivo
  de la vuelta por retrabajo no se copia (referencia al historial de ORD); vale PRO frente a ORD-044; lecturas de la
  ronda 6 confirmadas. Ronda 1 de revisión: llave de la referencia al historial en PRO-072, tope dentro del tiempo
  máximo de transacción, encabezado de versión.
