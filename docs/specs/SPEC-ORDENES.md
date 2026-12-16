# SPEC — Módulo Órdenes de trabajo (prefijo ORD)

- **Versión:** 1.1 · **La 1.0 la aprobó David (2026-12-15)**; la 1.1 aplica decisiones suyas del mismo día y deja una lectura nueva por confirmar (carril C) · **Fecha:** 2026-12-15 · **Depende de:** CLI (el cliente
  de la orden), CAT (conceptos y precios) y ARC (archivos); le entrega eventos a NOT. De él dependen MEN, POR, PRO, COB y REP.
- **Estado de sus dependencias (2026-12-15):** SPEC-ARCHIVOS y SPEC-CLIENTES están **aprobadas** y en `dev`.
  SPEC-CATALOGO está **aprobada por David** (2026-12-15) y en `dev` (PR #53).
- **Fuentes:** SPEC general (GEN-003, GEN-004, GEN-006, GEN-011, GEN-015 a GEN-017, GEN-021, GEN-022, GEN-024,
  GEN-039, GEN-100, GEN-101, GEN-120, GEN-122, GEN-130, GEN-131, GEN-140, GEN-141); SPEC-ACCESO (ACC-054, ACC-056, ACC-060);
  SPEC-AUDITORIA (AUD-003, AUD-010, AUD-011, AUD-023, AUD-035); SPEC-LABORATORIO (LAB-014); SPEC-CLIENTES
  (CLI-005, CLI-007, CLI-020, CLI-030, CLI-036), SPEC-CATALOGO (CAT-012 a CAT-014, CAT-021, CAT-030) y SPEC-ARCHIVOS
  (ARC-R01 a ARC-R04, ARC-013, ARC-014, ARC-040, ARC-051, ARC-055; D-ARC-02, D-ARC-05, D-ARC-15); **minado de órdenes en Web-LABDEN (WL):** `docs/specs/minado/ordenes-web-labden-2026-12-13.md`
  (MIN-ORD-001 a MIN-ORD-048, riesgos RIE-01 a RIE-13, tablas §9), sobre WL `origin/main` `4c0a32d`; y la tabla de
  permisos de WL del minado transversal (`transversal-web-labden-2026-12-10.md`, §7.2.1). **Todo lo minado está «por
  validar».**
- **Minado complementario** (2026-12-14, mismo commit de WL): `ordenes-complemento-web-labden-2026-12-14.md`
  (MIN-ORD-049 a MIN-ORD-085, RIE-14 a RIE-20): pruebas (try-in), precio fuera de fija, listas, técnico, pantallas y
  búsqueda. Ya está en `dev` (PR #52).
- **Convenciones:** «WL lo hace (MIN-ORD-n)» es evidencia, no decisión; «Propuesta (D-ORD-n)» la decide David;
  «Lectura por confirmar» es interpretación del agente; «Pendiente» no se construye.

**Estado de los requisitos (desde la versión 0.7).** David decidió el paquete D-ORD-01 a D-ORD-30 el 2026-12-14
(sección 7) y confirmó **nueve** lecturas (lista en la sección 7): en esas, «lectura por confirmar» se lee «confirmada por David el 2026-12-14». Por eso, en la columna «Fuente»: **«Propuesta
(D-ORD-n)» se lee «decidido por David el 2026-12-14 (D-ORD-n)»**, con la opción que dice la sección 7. El 2026-12-15 David
decidió: cambiar solo la cantidad recalcula el renglón (ORD-073); al aprobar se manda el importe que se vio (ORD-045), regla que **retiró el mismo día** y sustituyó por otra: el importe
solo cambia con un cambio guardado que crea versión nueva; aprobar y avanzar nunca guardan nada en la orden y se
rechazan si falta algún precio; los precios que faltan se ponen con la acción aparte «actualizar precios» (ORD-043,
ORD-045, ORD-060, ORD-086);
qué residuos acepta y qué queda pendiente (secciones 5 y 8). Y confirmó estas cuatro lecturas del agente sobre el
recálculo: «el mismo renglón» es el que conserva diente o
arcada y concepto (ORD-073); un renglón sin precio toma el precio vigente al editar la orden (ORD-073; la parte de «al intentar aprobarla o
avanzarla» la retiró David el mismo día: ORD-043, ORD-086; y después decidió que solo lo toma si quien edita puede
editar el trabajo, igual que «actualizar precios»); cambiar de cliente recalcula toda la orden (ORD-065); en las demás ediciones se conservan el
descuento del cliente y la urgencia (ORD-073). Después confirmó otras tres lecturas: una orden con precio manual y algún renglón sin precio
tampoco se aprueba (ORD-043), el orden de las comprobaciones al aprobar o avanzar (ORD-045) y las siete lecturas
numeradas de «actualizar precios» (ORD-086). Las «lecturas por confirmar» que no están entre las nueve, ni entre
estas cuatro, ni entre estas tres **siguen sin confirmar**. Lo minado de WL sigue siendo evidencia por
validar. Lo que dice «pendiente» no se construye.

## 1. Objetivo
El módulo ORD lleva las **órdenes de trabajo**: el encargo que un cliente le hace al laboratorio para fabricar un
trabajo dental. Guarda quién la pide, para qué paciente, qué trabajo es, en qué estado va, cuánto cuesta y todo lo
que le pasó.

No lleva las fichas de los clientes (CLI), los precios del catálogo (CAT), los archivos (ARC), los mensajes (MEN), los
avisos (NOT), las estaciones de producción (PRO) ni los pagos (COB).

**Qué entra en la ola 1a:** alta por el laboratorio y por el dentista del portal
(3.1), número y folio (3.2), contenido del trabajo (3.3), estados (3.4), cancelación (3.5), edición (3.6), importe
(3.7), fecha de entrega (3.8), lista, búsqueda e impresión (3.9), historial (3.10), pruebas (3.11) y archivos de
la orden (3.12).

**Qué no entra o queda pendiente** (3.13): estaciones de producción, calendario de carga, pagos y vencimientos,
repeticiones y garantías, órdenes de clínica, archivar y eliminar órdenes.

## 2. Usuarios y permisos
Decidido por David (D-ORD-09, 2026-12-14), a partir de la tabla de WL (minado transversal §7.2.1; minado de órdenes §9.7).

| ID | Rol | Puede | No puede |
|---|---|---|---|
| ORD-R01 | Personal con **«ver todas las órdenes»** | Ver la lista y el detalle de todas las órdenes del laboratorio. | Ver importes sin «ver precios» (CAT-R02). |
| ORD-R02 | Personal sin ese permiso | Ver solo las órdenes **no cerradas** (ni Entregadas ni Canceladas) que tiene asignadas o que él mismo capturó, y solo mientras conserve el permiso que lo liga a ellas (ORD-103). | Ver las demás: responden «no encontrado». |
| ORD-R03 | Personal con **«crear órdenes»** | Capturar una orden a nombre de un cliente (ORD-002). | Aprobarla, si no tiene además «aprobar órdenes». |
| ORD-R04 | Personal con alguno de los **tres permisos de edición** | «Editar órdenes»: todo salvo el tipo de trabajo. «Editar datos operativos de órdenes»: paciente, instrucciones, observaciones, notas internas, elementos enviados, fecha, colores, folio, enlace y la marca de urgente. «Editar el trabajo antes de producir»: el trabajo, En revisión y Aprobada (ORD-061). Con «editar órdenes» o «editar el trabajo antes de producir», «actualizar precios» en los estados en que su permiso edita el trabajo (ORD-086). | Cambiar el importe a mano. Lo que no cubre su permiso. |
| ORD-R11 | Personal con **«asignar técnico»** | Elegir o quitar el técnico de una orden entre las personas asignables (ORD-011). | Asignar a quien no es asignable. |
| ORD-R12 | Personal con **«llevar pruebas de órdenes»** | Registrar, enviar y reenviar pruebas (ORD-131, ORD-133). | Responderlas por un cliente que tiene portal. |
| ORD-R05 | Personal con **«aprobar órdenes»** | Pasar una orden de En revisión a Aprobada (ORD-042). | Los demás cambios de estado. |
| ORD-R06 | Personal con **«cambiar estado de órdenes»** | Aprobar y avanzar una orden hasta Entregada (ORD-041). | Cancelar sin «cancelar órdenes». |
| ORD-R07 | Personal con **«cancelar órdenes»** | Cancelar una orden con motivo (ORD-050). | — |
| ORD-R08 | Personal con **«ajustar precios de órdenes»** | Poner descuentos por línea, ajustes, precio manual y el porcentaje de urgencia (ORD-075 a ORD-078). | Hacerlo sin motivo ni sin «ver precios». |
| ORD-R09 | Dentista independiente (portal) | Crear órdenes a su nombre, ver **sus** órdenes con sus importes (GEN-024), editarlas y cancelarlas mientras estén En revisión (ORD-064, ORD-051). | Ver órdenes de otros, notas internas (GEN-022), motivos de ajustes ni nada de otro laboratorio. |
| ORD-R10 | Operador de la plataforma | Nada fuera del modo acompañamiento (GEN-011): no crea, no edita, no cambia estados. | En WL el superadmin hace todo eso sin regla (RIE-08): no se hereda. |

| Permiso | Roles de partida | Qué hace WL hoy |
|---|---|---|
| Ver todas las órdenes | Administrador, Gerente, Recepción, Recepción y aprobación, Contabilidad | Igual. Producción y Ver finanzas no lo tienen |
| Crear órdenes | Administrador, Gerente, Producción, Recepción, Recepción y aprobación | Igual |
| Editar órdenes | Administrador, Gerente | En WL es un solo permiso de edición con tres comportamientos según el rol (minado §9.7). Aquí son **tres permisos**: cambio del agente, porque un permiso no puede llevar un alcance distinto por rol (GEN-012) |
| Editar datos operativos de órdenes | Administrador, Gerente, Producción | Lo que WL deja editar a Producción |
| Editar el trabajo antes de producir | Administrador, Gerente, Recepción | Lo que WL deja editar a Recepción |
| Asignar técnico | Administrador, Gerente, Producción | En WL va dentro de editar (MIN-ORD-029). Permiso aparte: cambio del agente |
| Ser asignable como técnico | Administrador, Producción | Igual: capacidad propia (MIN-ORD-076) |
| Llevar pruebas de órdenes | Administrador, Gerente, Producción | En WL va con editar; Recepción no las envía (MIN-ORD-053). Permiso aparte: cambio del agente |
| Aprobar órdenes | Administrador, Gerente, Producción, Recepción y aprobación | Igual: Recepción y aprobación solo aprueba; los otros tres por «cambiar estado» |
| Cambiar estado de órdenes | Administrador, Gerente, Producción | Igual |
| Cancelar órdenes | Administrador, Gerente | En WL no es permiso aparte: va con «cambiar estado» y solo sirve En revisión |
| Ajustar precios de órdenes | Administrador, Gerente | Igual: «fijar precios» |

- «Ver precios» es de CAT (CAT-R02, D-CAT-07). Producción no ve importes (MIN-ORD-043). Quien tiene «ver precios» ve
  también el descuento del cliente (D-CLI-13, decidida).
- Estos permisos se suman a la plantilla de roles; el mecanismo para laboratorios que ya existen se construye antes
  de que haya laboratorios reales, a más tardar al cierre de la ola 1b (David, 2026-12-14, sobre ACC-044).
- Subir y retirar archivos de una orden usa los dos permisos de ARC (D-ARC-05), no estos (3.12).
- Quien tiene varios roles suma sus permisos (ACC-042); por eso no hay «alcances»: cada permiso dice qué deja hacer.
- Toda operación declara su permiso (GEN-015) y lo comprueba antes de buscar la orden (GEN-016):

| Operación | Personal | Portal |
| --- | --- | --- |
| Listar y leer órdenes | «Ver todas las órdenes»; sin él, solo las no cerradas asignadas o capturadas por él (ORD-103) | Solo las de su ficha (ORD-104) |
| Crear | «Crear órdenes» | Sesión del portal; el cliente sale de la sesión (ORD-003) |
| Editar | El permiso de edición que cubra ese campo y ese estado (ORD-061) | Solo la suya y En revisión (ORD-064) |
| Aprobar, con la fecha de entrega comprometida (ORD-092) | «Aprobar órdenes» o «cambiar estado de órdenes» | No |
| Actualizar precios: llenar los renglones sin precio (ORD-086) | «Editar órdenes» o «editar el trabajo antes de producir», en los estados en que ese permiso edita el trabajo; no hace falta «ver precios» | No (confirmado por David, 2026-12-15) |
| Elegir cliente al capturar (ORD-012) | «Crear órdenes» | No aplica |
| Listar personas asignables y asignar técnico (ORD-011, ORD-067) | «Asignar técnico» | No |
| Precio manual, cambio de cliente y toda otra escritura sobre la orden | Su permiso, y siempre con la versión (ORD-060) | — |
| Marcar o desmarcar «urgente» (ORD-077) | «Editar órdenes» o «editar datos operativos de órdenes»; si ya hay porcentaje mayor que 0, solo «ajustar precios de órdenes» y «ver precios» | Solo la suya, En revisión y sin porcentaje fijado |
| Registrar, enviar y reenviar pruebas | «Llevar pruebas de órdenes» | Registrar, solo En revisión; responder, las de sus órdenes (ORD-133) |
| Catálogo para capturar | El de CAT sin precios (CAT-R03); con precios, «ver precios» | El de CAT-025 |
| Avanzar a En proceso, Terminada y Entregada | «Cambiar estado de órdenes» | No |
| Cancelar | «Cancelar órdenes» (ORD-050) | Solo la suya y En revisión (ORD-051) |
| Descuento o ajuste por renglón, precio manual, porcentaje de urgencia | «Ajustar precios de órdenes» **y** «ver precios» | No |
| Ver importes | «Ver precios» | Los de sus órdenes (GEN-024) |
| Leer el historial de una orden | El mismo que para leer la orden; las cifras y los motivos de ajuste y de precio manual, con «ver precios» | El recorte de ORD-112 |
| Imprimir la hoja | El mismo que para leer la orden | No (lectura por confirmar) |

- **Ajeno e inexistente responden igual:** una orden, un cliente, un concepto o una persona de otro laboratorio
  responden 404, idéntico a uno que no existe. El 422 queda para lo que sí es del laboratorio pero no sirve (dado
  de baja, suspendido, desactivado).
- Las rutas del personal no sirven a usuarios del portal ni al revés. En el portal ninguna petición elige cliente ni
  laboratorio: salen de la sesión.

## 3. Requisitos

### 3.1 Alta (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-001 | Toda orden pertenece a **un laboratorio**, que sale de la sesión (GEN-003), y a **un cliente** de ese laboratorio: una ficha de CLI activa. La base impide ligar una orden con una ficha de otro laboratorio. | Prueba: una ficha de otro laboratorio, 404; una dada de baja, 422; escritura directa a la base cruzando laboratorios, falla. | GEN-003, GEN-100; CLI-007. WL lo comprueba solo en código (MIN-ORD-002, MIN-ORD-003; RIE-10). Sin órdenes nuevas para una ficha dada de baja: decidido por David (D-CLI-06, CLI-007) |
| ORD-002 | **Alta por el laboratorio:** exige «crear órdenes» y elegir al cliente. Si el cliente es nuevo, se da de alta ahí mismo con las reglas y el permiso de CLI-005. | Prueba de API: éxito; 403 sin permiso; 422 sin cliente. | WL lo hace con el dentista **opcional** (MIN-ORD-003). Hacerlo obligatorio: **propuesta (D-ORD-07)** |
| ORD-003 | **Alta por el dentista del portal:** la orden queda ligada a **su** ficha (CLI-020) en el laboratorio de su sesión. No puede elegir otro cliente: si manda un cliente, la petición **se rechaza**, igual que cualquier campo que no le toca (ORD-062). | Prueba: un dentista manda la ficha de otro cliente, 422 y no se crea nada. | WL lo hace (MIN-ORD-002), ignorando el dato; GEN-024. Rechazar en vez de ignorar: lectura por confirmar |
| ORD-004 | El operador de la plataforma no crea órdenes. | Prueba: 403. | WL lo hace (MIN-ORD-004); GEN-011 |
| ORD-005 | **Datos obligatorios:** cliente, nombre del paciente (2 caracteres o más), tipo de trabajo y el trabajo mismo (3.3). Opcionales: edad y género del paciente, fecha y hora de entrega, instrucciones, observaciones, enlace de escaneo, urgencia y folio propio. Todo texto libre tiene longitud máxima y la edad un rango (valores: los fija el plan). Todo texto que escribe una persona se **muestra escapado** en pantallas y en la hoja impresa: nunca se interpreta como código. | Prueba: cada obligatorio ausente, 422; edad no entera, negativa o fecha mal escrita, 422 (nunca 500); un texto más largo que el máximo, 422; unas observaciones con `<script>` se ven como texto en la pantalla del personal y en la hoja. | WL lo hace (MIN-ORD-005), sin topes (RIE-19). Mostrar el texto escapado: lectura por confirmar (hallazgo de `revisor-seguridad`). Los errores 500 por edad o fecha son de WL (§7 del minado): no se heredan. Datos del paciente: **propuesta (D-ORD-22)** |
| ORD-006 | **«Elementos enviados»** (lo que el cliente manda físicamente con la orden: cucharilla, antagonista, fotografías…): al menos uno, elegido de los conceptos de categoría «elemento» del catálogo del laboratorio, más un «otro» con texto corto. El servidor rechaza lo que no esté en esa lista y hay un máximo de elementos. No se cobran. | Prueba: sin elementos, 422; un código que no es del catálogo, 422. | WL exige uno, pero el servidor acepta cualquier texto y sin tope; la lista solo vive en la pantalla (MIN-ORD-069, MIN-ORD-070, RIE-20). **Propuesta (D-ORD-26)** |
| ORD-007 | El **enlace de escaneo** solo admite direcciones `https` de hasta 2048 caracteres sin usuario ni contraseña dentro de la dirección. Se muestra como enlace con su dominio a la vista y se abre en otra pestaña sin pasarle datos de la sesión; el servidor nunca lo abre ni lo descarga. | Prueba: `http:` u otro esquema, 422; una dirección con `usuario:clave@`, 422. | WL lo hace (§6.1 del minado). Que el servidor no lo abra, rechazar usuario y contraseña en la dirección y abrirlo en otra pestaña: lecturas por confirmar |
| ORD-008 | Toda orden **nace En revisión**, la capture quien la capture. | Prueba: alta por laboratorio y por dentista; las dos quedan En revisión. | WL lo hace (MIN-ORD-001). **Propuesta (D-ORD-01)** |
| ORD-009 | El alta es **todo o nada**: la orden, su número, su importe y su entrada de historial se guardan juntos o no se guarda nada. | Prueba: con la bitácora fallando no queda orden. | Corrige a WL (RIE-11); GEN-122, AUD-011 |
| ORD-010 | Repetir el alta por un reintento de la red **no crea dos órdenes**. Cómo se logra lo fija el plan. | Prueba: la misma petición dos veces deja una orden. | Práctica genérica de LID (minado §10). Lectura por confirmar |
| ORD-011 | **Técnico asignado:** la orden puede llevar una persona del equipo asignada, opcional. La elige quien tiene «asignar técnico», entre las personas **asignables**: activas, del laboratorio y con «ser asignable como técnico». La lista de asignables devuelve solo nombre y el identificador de su relación con el laboratorio (no el de su cuenta). Asignación automática: no entra (ORD-124). | Prueba: asignar a una persona de otro laboratorio, 404; a una suspendida o no asignable, 422; listar asignables sin el permiso, 403. | WL asigna solo al que tiene menos órdenes (MIN-ORD-013) y es asignable quien es del laboratorio, está activo y tiene esa capacidad (MIN-ORD-076). ACC-060 deja las asignaciones a ORD. **Propuesta (D-ORD-18)** |
| ORD-012 | **Elegir cliente al capturar:** quien tiene «crear órdenes» puede buscar entre las fichas **activas** del laboratorio y recibe solo **nombre e identificador**: sin contacto ni condiciones comerciales. No hace falta «ver clientes». La búsqueda pide al menos 2 caracteres, devuelve páginas con tamaño máximo y viaja en el cuerpo de la petición, no en la dirección (GEN-130). El nombre del cliente se ve en la orden para quien puede leerla. | Prueba: con «crear órdenes» y sin «ver clientes», la búsqueda no trae teléfono, correo ni descuento; sin «crear órdenes», 403. | CLI-R06 deja a ORD el nombre del cliente en la orden; CLI-008. En WL cualquier colaborador lee los contactos (riesgo R-CLI-3 del minado de clientes): no se hereda. Lectura por confirmar; pide ajustar CLI-R06 (sección 8) |
| ORD-013 | **Límite de altas del portal:** un dentista no puede crear órdenes sin freno: hay un tope de altas por minuto y otro por día, por ficha (valores: los fija el plan). No hay tope de órdenes En revisión a la vez (D-ORD-30, opción a). **Los valores los propone el agente a David antes de construir.** | Prueba: pasar el tope por minuto responde 429; pasar el tope por día, también 429. | Una orden no se borra ni libera su número (ORD-020, ORD-126) y cada alta avisa a NOT. Hallazgo de `revisor-seguridad`. **Propuesta (D-ORD-30)** |

### 3.2 Número y folio (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-020 | Cada orden tiene un **número consecutivo por laboratorio** (el **folio del sistema**), único dentro de él, que se asigna en la misma operación del alta y **nunca se reutiliza**. **Es el folio que usan los avisos y los correos** (precisión de David, 2026-12-14). | Prueba: dos altas a la vez reciben números distintos; el número de una orden cancelada no se vuelve a dar. | WL lo hace (MIN-ORD-014) |
| ORD-021 | El **folio propio** del laboratorio es un texto **aparte y opcional**, sin formato y que puede repetirse; se muestra junto al número y **no** lo sustituye en avisos ni correos. | Prueba: dos órdenes con el mismo folio se guardan. | WL lo hace (MIN-ORD-015). **Propuesta (D-ORD-08)** |
| ORD-022 | El número de otro laboratorio no dice nada: pedir una orden por un número que no es del laboratorio responde «no encontrado». | Prueba de aislamiento: 404 (plantilla de `pruebas/plantillas/`). | GEN-004 |

### 3.3 El trabajo (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-030 | **Una orden es de un solo tipo de trabajo** (los de CAT-003) y el tipo **no cambia** después. Qué tipos puede pedir el dentista lo comprueba el servidor, no solo la pantalla. | Prueba: mandar otro tipo al editar, 422; un dentista pide por la API un tipo que no le toca, 422. | WL lo hace (MIN-ORD-025), salvo que el dentista puede crear por la API un tipo que su pantalla no ofrece (RIE-14). **Propuesta (D-ORD-06)** |
| ORD-031 | El trabajo se guarda como **renglones** (diente o arcada, concepto del catálogo, cantidad y precio aplicado), no como texto suelto. Cada renglón tiene identificador propio y apunta a un concepto **activo** del catálogo del laboratorio (CAT-030, CAT-031). **Excepción:** un renglón que la orden ya tenía guardado se conserva aunque su concepto se haya desactivado después; lo que no se puede es agregar uno nuevo con un concepto desactivado. Cantidad: entero de 1 a 99; hay un máximo de renglones por orden (lo fija el plan). **Cómo salen los renglones** de lo que se captura (dientes, puentes, arcada «ambas», material por diente): como WL, escrito como reglas del servidor (D-ORD-29, opción a); las reglas exactas se cierran con D-CAT-03 y con las órdenes de ejemplo de David (ORD-071). | Prueba: un concepto nuevo desactivado, 422; de otro laboratorio o inexistente, 404; reenviar sin cambios un renglón cuyo concepto se desactivó, se guarda; cantidad 0 o 100, 422. | Corrige a WL, que guarda datos sueltos y, con el catálogo vacío, acepta una lista de fábrica (MIN-ORD-007; riesgo R10 del minado de catálogo). La excepción es lo que WL hace (MIN-ORD-067, MIN-ORD-068) y lo que dice CAT-030. Lectura por confirmar |
| ORD-032 | **Prótesis fija:** lleva al menos un diente con tratamiento o un puente; cada diente con tratamiento lleva material; color de sustrato y color del trabajo son obligatorios y salen de listas cerradas, salvo en los trabajos que el laboratorio marcó como «solo metal». | Prueba: una orden de fija sin dientes ni puentes, 422; tratamiento sin material, 422; trabajo cerámico sin color, 422. | WL lo hace (MIN-ORD-006, MIN-ORD-007); el mínimo de un diente o puente solo lo pide su pantalla (MIN-ORD-083). Las guías de color están fijas en el programa de WL (MIN-ORD-072): las guías son las de WL y «solo metal» es un dato del concepto que marca quien gestiona el catálogo (D-ORD-27, opción a; se pregunta al cliente por otras guías); CAT lo deja a ORD |
| ORD-033 | **Puentes:** cada uno tiene 2 dientes o más; un diente no está en dos puentes ni a la vez suelto con tratamiento. | Prueba: el mismo diente en dos puentes, 422. | WL lo hace (MIN-ORD-008) |
| ORD-034 | **Removible:** exige subtipo y arcada. **Oclusal:** arcada y material de base. **Ortodoncia:** al menos un aparato, con cantidad entera de 1 a 99. | Prueba por tipo: cada obligatorio ausente, 422, también al editar. | WL lo hace (MIN-ORD-009, MIN-ORD-010, MIN-ORD-074). En oclusal y ortodoncia no se acepta odontograma: WL lo acepta y lo cobra (RIE-18), no se hereda |
| ORD-035 | **Dientes válidos:** los 32 permanentes en numeración FDI. Un diente fuera de la lista se rechaza. Dientes temporales: no entran (D-ORD-27, opción a; se pregunta al cliente). | Prueba: el diente 55, 422. | WL lo hace (MIN-ORD-073) |
| ORD-036 | **Caso (fija y removible juntas):** se capturan a la vez **dos órdenes ligadas**, con el mismo cliente y paciente, cada una con su número; se guardan las dos o ninguna. | Prueba: si una falla, no queda ninguna. | WL lo hace (MIN-ORD-011). **Propuesta (D-ORD-06)** |
| ORD-037 | **Pruebas (try-in) de una orden:** sección 3.11 (D-ORD-25). | — | WL (MIN-ORD-049 a MIN-ORD-062) |

### 3.4 Estados (ola 1a)
Estados (D-ORD-02): **En revisión, Aprobada, En proceso, Terminada, Entregada y Cancelada**.

| De | A | Quién |
|---|---|---|
| En revisión | Aprobada | «aprobar órdenes» o «cambiar estado de órdenes» |
| Aprobada | En proceso | «cambiar estado de órdenes» |
| En proceso | Terminada | «cambiar estado de órdenes» |
| Terminada | Entregada | «cambiar estado de órdenes» |
| Las que diga ORD-050 | Cancelada | ORD-050, ORD-051 |

| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-040 | Los estados y sus cambios son **solo los de la tabla**. De Entregada y Cancelada no se sale. No hay atajos: ninguna otra operación (tampoco las estaciones, cuando llegue PRO) cambia el estado por fuera de esta tabla. | Prueba: cada cambio fuera de la tabla, 422. | WL lo hace (MIN-ORD-016, §9.1), pero sus estaciones se saltan la aprobación (RIE-01) y su superadmin no tiene regla (RIE-08): no se heredan |
| ORD-041 | Cada cambio exige su permiso (tabla de arriba). | Prueba por cambio: 403 sin el permiso. | WL lo hace (MIN-ORD-016, MIN-ORD-017) |
| ORD-042 | Quien solo tiene «aprobar órdenes» solo puede pasar de En revisión a Aprobada. La misma persona que capturó puede aprobar, (D-ORD-03, opción a); cuando exista cuatro ojos, cada laboratorio podrá exigir que no sea la misma. | Prueba: con solo ese permiso, marcar Terminada responde 403. | WL lo hace (MIN-ORD-017; minado §11: no hay cuatro ojos) |
| ORD-043 | **No se aprueba ni avanza una orden incompleta.** Para aprobar hace falta que todos sus conceptos tengan precio (o un precio manual) y fecha de entrega (D-ORD-16). La misma condición de importe se comprueba **en cada cambio de estado posterior y en cada edición del trabajo** de una orden ya aprobada: una edición que la dejaría «sin importe» se rechaza. Cancelar no exige importe (lectura por confirmar). **Aprobar y avanzar nunca guardan nada en la orden** (David, 2026-12-15): solo revisan y, si todo está bien, cambian el estado. Si algún renglón no tiene precio, se rechazan con el error de «orden sin importe» (422, D-ORD-15), **aunque el catálogo ya tenga ese precio**; los precios que faltan se ponen con «actualizar precios» (ORD-086). Al aprobar o avanzar no se guarda ningún precio ni importe: solo el cambio de estado con lo que ese cambio lleva por su requisito, es decir, la fecha de entrega comprometida (ORD-092), la fecha de entrega real (ORD-046), la versión nueva, el historial, la bitácora y el evento para NOT (lectura del agente, por confirmar). **Con precio manual** (ORD-076): la regla de David dice «algún renglón sin precio, se rechazan», sin excepción; se toma la opción más conservadora: una orden con precio manual y algún renglón sin precio **tampoco** se aprueba ni avanza (lectura del agente confirmada por David el 2026-12-15; acota el «o un precio manual» de la primera frase). «Actualizar precios» (ORD-086) no cuenta como la edición que dejaría la orden sin importe: si la orden ya estaba sin importe y solo se llenan algunos renglones, se guarda y la orden sigue sin importe. A quien **no tiene «ver precios»**, el rechazo por importe dice solo «falta el importe», sin decir qué concepto; el rechazo por fecha sí dice «falta la fecha de entrega» a cualquiera. | Prueba: aprobar con un concepto sin precio, 422, también si el catálogo ya tiene ese precio, y la orden sigue sin precio ni versión nueva; avanzar una orden migrada con un renglón sin precio, 422, sin guardar nada; una orden con precio manual y un renglón sin precio, aprobar, 422; con «ver precios» el 422 nombra el concepto y sin él no; editar una Aprobada hacia un concepto sin precio, 422; una orden migrada sin importe no pasa a Entregada hasta tener importe. | **Propuesta (D-ORD-15, D-ORD-16)**; D-CAT-04; CAT-016, GEN-017. WL aprueba y entrega órdenes sin importe (MIN-ORD-034, RIE-15) |
| ORD-044 | **Retroceder** un estado: no existe en la ola 1a. | Prueba: En proceso a Aprobada, 422. | WL lo hace por la vía normal (MIN-ORD-016). **Propuesta (D-ORD-04)** |
| ORD-045 | **Todo cambio de estado, cancelación y cambio de una prueba manda la versión** con la que se leyó la orden (ORD-060) y el servidor la compara en la misma operación: si la orden cambió (por ejemplo, el dentista editó el trabajo mientras Recepción la revisaba), no se aplica y responde conflicto. Así nadie aprueba un contenido que no vio. **Aprobar nunca calcula ni guarda precios** (David, 2026-12-15): aprueba exactamente la versión que la persona vio, que debe ser la última, con esta misma comprobación de versión. **Ningún rechazo trae importes, para nadie** (David, 2026-12-15): quien tiene «ver precios» ve el importe al abrir la orden; quien no, nunca recibe cifras. La aprobación no manda importe: si lo trae, 422 con el nombre del campo (ORD-062, ORD-070). **Orden de las comprobaciones al aprobar o avanzar** (lectura del agente confirmada por David el 2026-12-15): permiso (403), petición completa, con versión y, al aprobar, fecha de entrega (422), lectura (404), versión (409), transición válida desde el estado actual (422, ORD-040), importe completo (422, ORD-043). Ninguna de ellas guarda nada si falla. Si dos personas piden el mismo cambio a la vez, solo una escribe. | Prueba: el dentista edita entre la lectura y la aprobación, 409; dos cambios simultáneos dejan un solo cambio en el historial; sin versión, 422; subir un precio del catálogo después de leer una orden con todos sus precios no cambia nada y la aprobación pasa; una orden con un renglón sin precio cuyo precio ya está en el catálogo: aprobar, 422 sin guardar nada; tras «actualizar precios», aprobar con la versión vieja, 409, y con la nueva, pasa; ningún 409 ni 422 trae importes, con o sin «ver precios»; una aprobación que trae un importe, 422 con el nombre del campo; aprobar una Cancelada, 422 sin guardar nada. | WL solo evita el doble cambio de estado (MIN-ORD-018) y su versión es opcional (RIE-12). Hallazgo de `revisor-seguridad` (ronda 1). Aprobar sin calcular ni guardar precios, exigir la última versión y ningún importe en los rechazos: decidido por David el 2026-12-15 (sustituye a su regla de comparar el importe visto y a la de guardar precios al intentar aprobar). Orden de las comprobaciones: confirmado por David el 2026-12-15 |
| ORD-046 | Al pasar a **Entregada** se guarda la fecha y hora de entrega, una sola vez. La fecha de vencimiento del pago es de COB (ORD-121). | Prueba: la orden entregada tiene fecha de entrega y no cambia después. | WL lo hace (MIN-ORD-019) |
| ORD-047 | El **avance** que se muestra sale del estado; nadie lo escribe a mano. | Prueba: mandar un avance en una edición no lo cambia. | Corrige a WL, donde quien edita puede mandar otro (MIN-ORD-021). Lectura por confirmar |
| ORD-048 | Cada cambio de estado **avisa a NOT** (orden aprobada, terminada, entregada, cancelada). A quién se avisa y por qué medio lo fija la SPEC de NOT. Si el aviso falla, el cambio de estado no se deshace. | Prueba: cada cambio deja su evento para NOT. | WL manda correo al aprobar y entregar y aviso interno al terminar (MIN-ORD-020). Que cancelar también avise: lectura por confirmar |

### 3.5 Cancelación (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-050 | **El laboratorio cancela** con «cancelar órdenes» una orden En revisión, Aprobada o En proceso. Terminada y Entregada no se cancelan. | Prueba por estado: éxito en los tres; 422 en Terminada y Entregada; 403 sin permiso. | **Propuesta (D-ORD-05).** En WL el laboratorio solo cancela En revisión (§9.1) |
| ORD-051 | **El dentista cancela** su propia orden solo mientras esté En revisión. Después, se lo pide al laboratorio. | Prueba: su orden Aprobada, 422; la orden de otro, 404. | **Propuesta (D-ORD-05).** En WL el dentista cancela también la Aprobada, y es el único que puede (§9.1) |
| ORD-052 | Cancelar exige un **motivo** de 3 a 500 caracteres, que se guarda **en la orden** y en el historial (los motivos son la excepción a ORD-111: sí se guardan con su texto). Los motivos (cancelación, ajuste, precio manual) son texto libre: pueden traer datos del paciente (la pantalla avisa de no escribirlos; cómo se atiende una petición de borrar uno ya guardado lo fija el plan, porque el historial no se edita), así que **no** van a la bitácora del laboratorio (ahí solo va «hubo motivo») ni a registros técnicos. El motivo de cancelación lo ve quien puede leer la orden, también el dentista (lectura por confirmar: en WL solo vive en la bitácora). Los motivos de ajuste y de precio manual solo los ve quien tiene «ver precios»; el dentista, nunca. | Prueba: motivo de 2 caracteres, 422; la entrada de la bitácora no trae el texto del motivo. | WL lo pide y lo guarda solo en la bitácora (MIN-ORD-022). Guardarlo en la orden: lectura por confirmar |
| ORD-053 | Una orden cancelada **conserva su importe**, pero no cuenta en totales ni en saldos; no se puede deshacer. Qué pasa con lo ya pagado es de COB. | Prueba: una cancelada no suma en el total de la lista. | WL lo hace (MIN-ORD-023, §9.8) |

### 3.6 Edición (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-060 | La **versión** de una orden cambia con **cualquier escritura** sobre ella o sobre sus renglones (edición, estado, técnico, precio manual, ajustes, urgencia, cliente, pruebas, «actualizar precios») y es un valor opaco, no un contador que se pueda adivinar. Toda escritura manda la versión con la que se leyó la orden. **El importe de una orden solo cambia mediante un cambio guardado que crea una versión nueva** (David, 2026-12-15); poner precio a un renglón que no lo tenía también lo es. La respuesta de conflicto no trae datos de la orden, tampoco importes, para nadie (David, 2026-12-15). Si la orden cambió, no se guarda nada y responde conflicto. Sin versión, se rechaza. | Prueba: versión vieja, 409 sin datos; sin versión, 422; cada operación que cambia el importe (edición, «actualizar precios», descuento, ajuste, precio manual, urgencia, cliente) cambia la versión; aprobar y avanzar no cambian el importe. | WL lo hace con la versión **opcional**, y sin ella gana el último (MIN-ORD-030, RIE-12): no se hereda |
| ORD-061 | **Qué edita el laboratorio**, siempre en estados no finales: con «editar órdenes», todo salvo el tipo de trabajo (el cliente, solo como dice ORD-065); con «editar datos operativos de órdenes», paciente, instrucciones, observaciones, notas internas, elementos enviados, fecha, colores, folio, enlace y la marca de urgente (ORD-077); con «editar el trabajo antes de producir», el trabajo (dientes, puentes, materiales, aparatos y sus colores), solo En revisión y Aprobada. El técnico se cambia con «asignar técnico» (ORD-011). Quien capturó la orden no se puede cambiar: sale de la sesión. | Prueba por permiso y estado: cada campo fuera de lo que cubre el permiso, 422 (ORD-062); Recepción manda la marca de urgente al editar, 422 (al capturar sí puede ponerla, ORD-077). | WL lo hace con un solo permiso y tres comportamientos por rol (MIN-ORD-024, MIN-ORD-029, §9.7); ahí Recepción no toca la urgencia. Tres permisos: **propuesta (D-ORD-09)**. Dónde caen notas internas, elementos enviados y urgencia: lectura por confirmar |
| ORD-062 | Lo que alguien manda **que su permiso no cubre se rechaza** con el nombre del campo; no se ignora en silencio. | Prueba: Producción manda un importe, 422 con el nombre del campo. | Corrige a WL, que lo ignora sin avisar (MIN-ORD-024). Confirmada por David el 2026-12-14 solo en lo del dentista; para el personal, lectura por confirmar |
| ORD-063 | Una orden **Entregada o Cancelada no se edita**. | Prueba: cambiar el paciente de una Entregada, 422. | WL lo hace, con dos excepciones: fecha de pago (COB, ORD-121) y precio una vez (MIN-ORD-026, MIN-ORD-034). La segunda no se trae: las órdenes nuevas no llegan a Entregada sin importe (ORD-043). **Las Entregadas sin importe que vengan de WL** quedarían así: qué se hace con ellas es de MIG (sección 8). Lectura por confirmar |
| ORD-064 | **Qué edita el dentista:** su propia orden, **solo En revisión**: todo lo que capturó. Después de aprobada no cambia ningún dato de la orden (responder pruebas y subir archivos tienen sus propias reglas: ORD-133, ORD-141). El servidor lo decide con una **lista de campos permitidos por estado**. | Prueba: su orden Aprobada, cualquier cambio responde 422; por la API directa, igual. | **Propuesta (D-ORD-23).** WL solo frena el trabajo; por la API el dentista cambia fecha, colores y paciente de una orden ya aprobada (MIN-ORD-028, RIE-05): no se hereda |
| ORD-065 | **Cambiar el cliente de una orden:** solo En revisión, con «editar órdenes», hacia otra ficha **activa del mismo laboratorio**; queda en el historial y en la bitácora, y el importe se vuelve a calcular con las condiciones del cliente nuevo **en todos sus renglones** (lectura confirmada por David el 2026-12-15): precio del segmento y descuento del cliente nuevo. Lectura del agente, por confirmar todavía: se conservan el descuento y el ajuste por renglón, el precio manual y la urgencia; si la orden lleva alguno de ellos, el cambio lo hace solo quien también tiene «ajustar precios de órdenes»; tras el recálculo se revalidan los límites de ORD-075 y, si se rompen, 422 sin guardar; el dentista del cliente nuevo ve el historial desde el cambio, sin las cifras anteriores; la entrada del cambio le muestra solo los valores nuevos, sin el descuento ni el nombre del cliente anterior. Después, no: se cancela y se captura otra. | Prueba: cambiarlo en Aprobada, 422; hacia una ficha de otro laboratorio, 404; hacia una dada de baja, 422; sin «editar órdenes», 403; el importe sale con el segmento y el descuento del cliente nuevo; con un precio manual y solo «editar órdenes», 422; el dentista del cliente nuevo no ve los importes anteriores, ni el descuento ni el nombre del cliente anterior. | **Propuesta (D-ORD-10).** En WL nadie del laboratorio lo cambia; solo Soporte (MIN-ORD-027), que en 2.0 no puede escribir (GEN-011) |
| ORD-066 | **Notas internas:** un texto que solo ve y edita el personal del laboratorio. Nunca sale al portal. | Prueba: la respuesta al dentista no trae el campo. | WL lo hace (MIN-ORD-042); GEN-022 |
| ORD-067 | **Persona con órdenes asignadas que pierde el acceso o deja de ser asignable** (baja, suspensión, cambio de rol; ACC-054, ACC-056): **el cambio de ACC nunca se rechaza ni se frena por las órdenes**; cortar el acceso va primero. Desde ese momento la persona ya no lee esas órdenes (ORD-103). Sus órdenes En revisión, Aprobada y En proceso pasan a quien se elija o quedan **sin técnico**, y se pueden filtrar así: se intenta en la misma operación y, si no se puede completar, el corte se confirma igual y el traspaso se reintenta después, hasta terminar. Elegir a quién pasan exige «asignar técnico» y que el destino sea asignable (se vuelve a comprobar al ejecutar el traspaso); sin eso se rechaza solo la elección, nunca el corte, y quedan sin técnico. El traspaso pendiente queda anotado en la misma operación que el corte, con su laboratorio, para que el reintento no dependa de ninguna sesión; cómo corre lo fija el plan. Si la persona recupera el acceso antes de que termine, el traspaso se completa igual. Una Terminada cuyo técnico se fue la entrega quien tiene «ver todas las órdenes». Las Terminadas, Entregadas y Canceladas conservan el nombre de su técnico como dato histórico, que no da acceso. Cada orden tocada deja su entrada en el historial, con quien hizo el cambio en ACC como autor. | Prueba contra base real: tras la baja, ninguna orden activa queda con esa persona y cada una tiene su entrada; **con el historial fallando, la baja ocurre igual** y el traspaso queda pendiente y se completa al reintentar; una Terminada conserva su técnico; elegir destino sin «asignar técnico», 403. | ACC-054, ACC-056, ORD-110. WL lo rechaza con conflicto salvo que se elija a quién pasan, reasigna todo junto, deja un evento por orden y no toca Terminadas ni Entregadas (MIN-ORD-079, MIN-ORD-080). **Propuesta (D-ORD-19)**; pide un cambio en ACC (sección 8). Que el corte vaya primero: hallazgo de los dos revisores (ronda 2) |

### 3.7 Importe (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-070 | **El importe lo calcula siempre el servidor**, con decimales exactos, nunca con coma flotante. El navegador no manda importes: una petición que traiga un importe se rechaza (ORD-062), también al aprobar (ORD-045). El importe de una orden **nunca es negativo** ni pasa del máximo de CAT-010: si la suma lo pasaría, 422. | Prueba: un alta con un importe en la petición, 422. | GEN-140. Corrige a WL: con permiso de precio, el importe del alta lo manda el navegador, incluso negativo (MIN-ORD-032, RIE-02), y el cálculo usa flotantes (RIE-06) |
| ORD-071 | **Orden del cálculo:** por renglón, precio del concepto para ese cliente (CAT-021) por cantidad; menos el descuento del renglón; más o menos el ajuste del renglón; a la suma se le quita el descuento del cliente (CLI-030; un porcentaje entero de 0 a 30, de 5 en 5: D-CLI-12, decidida); al resultado se le suma la urgencia. **Redondeo:** como WL, al centavo en cada paso (D-ORD-11); el desempate del medio centavo lo fijan las órdenes de ejemplo de David (propuesta del agente: que una traiga ese caso). | Casos dorados con resultado confirmado por David o el cliente: **todavía no hay ninguno**. **Pendiente con dueño (David):** una docena de órdenes de ejemplo con su importe correcto, una por tipo de trabajo, antes de construir el cálculo (D-ORD-11, D-ORD-29). | WL lo hace (minado §9.6; MIN-ORD-063, MIN-ORD-064). La unidad de cobro de cada concepto es de CAT (CAT-005); en WL depende del tipo: removible cobra por prótesis y oclusal la base por arcada, y la arcada «ambas» duplica; ganchos y reposiciones, por diente; ortodoncia, por aparato. **Propuesta (D-ORD-11)** |
| ORD-072 | Cada renglón **guarda el precio que se le aplicó**, y la orden guarda el **descuento del cliente que se le aplicó**. El importe queda **congelado**: no cambia porque después cambie el catálogo o las condiciones del cliente (CAT-013, CLI-036). | Prueba: subir un precio del catálogo no cambia una orden existente; cambiar el descuento del cliente tampoco. | WL lo hace con el total (MIN-ORD-033). Guardar el descuento aplicado: lectura por confirmar |
| ORD-073 | Cuando **cambia el trabajo**, se vuelve a calcular. **Solo los renglones nuevos o cambiados** toman el precio de ese día; los que no cambian conservan el suyo (D-ORD-13, opción b). **Una sola regla (David, 2026-12-15): renglón que cambia, renglón que se recalcula.** «El mismo renglón» es el que conserva diente o arcada y concepto. Si además conserva la cantidad, no cambió: conserva su identificador, su precio, su descuento y su ajuste, aunque el servidor vuelva a generar los renglones. Si cambia el concepto, el diente o arcada, **o solo la cantidad**, cambió y toma el precio de ese día. La identidad la decide **el servidor**, comparando diente o arcada y concepto; no acepta identificadores de renglón del navegador. El descuento del cliente guardado en la orden (ORD-072) se conserva al recalcular y solo cambia por ORD-065; el porcentaje de urgencia se conserva y solo lo cambia quien ajusta precios. **Un renglón que quedó sin precio no está congelado:** toma el precio vigente en cuanto exista **al editar la orden** (confirmado por David el 2026-12-15), **solo si quien edita puede editar el trabajo, igual que en «actualizar precios»** (decidido por David el 2026-12-15; ORD-086): «editar órdenes» en estados no finales, o «editar el trabajo antes de producir» En revisión y Aprobada. Una edición hecha solo con «editar datos operativos de órdenes» no lo llena. La edición del dentista desde el portal tampoco lo llena, porque el portal no tiene «actualizar precios» (ORD-086, lectura 5) (lectura del agente, por confirmar). Cuando lo llena, es en la misma operación que la edición, con su versión nueva y su entrada en historial y bitácora (ORD-078); la otra vía, aparte de la edición, es «actualizar precios» (ORD-086). **No lo toma al aprobar ni al avanzar** (David, 2026-12-15, ORD-043). El precio se lee en la misma operación que guarda. A quien no tiene «ver precios» no se le dice qué renglón tomó precio. Residuo aceptado por David (2026-12-15): editar un renglón y, en otra operación, dejarlo como estaba hace que tome el precio de hoy; queda en el historial. Que quien aprueba no apruebe un importe distinto del que vio lo cierra la versión: el importe no cambia sin versión nueva (ORD-045, ORD-060). En WL se recalcula la orden entera. | Prueba: tras subir un precio del catálogo, cambiar un diente no cambia el precio, el descuento ni el ajuste de los demás renglones; cambiar solo la cantidad de un renglón le da el precio de hoy; una edición con «editar el trabajo antes de producir» que cambia el color de un renglón llena, en la misma versión, otro renglón sin precio cuyo precio ya está en el catálogo; una edición con solo «editar datos operativos de órdenes» no lo llena; el dentista edita su orden En revisión con un renglón sin precio: la edición pasa y el renglón sigue sin precio (si se confirma la lectura); para quien no tiene «ver precios», la respuesta de la edición no trae importes ni dice qué renglón tomó precio; aprobar no lo llena; un identificador de renglón mandado por el navegador se rechaza. | WL (MIN-ORD-033). Decidido por David (D-ORD-13, opción b). Confirmado por David el 2026-12-15: qué es el mismo renglón (diente o arcada y concepto), el renglón sin precio y que se conservan descuento y urgencia. Decidido por David el 2026-12-15: la cantidad cuenta como cambio y el residuo de editar en dos pasos. Decidido por David el 2026-12-15: el renglón sin precio no toma precio al aprobar ni al avanzar, y lo toma con «actualizar precios». Confirmado por David el 2026-12-15 (lectura del agente de la versión 0.9): lo toma al editar la orden. Decidido por David el 2026-12-15 (versión 1.1): solo si quien edita puede editar el trabajo, igual que «actualizar precios». Lectura del agente, por confirmar todavía: que la identidad la decida el servidor, que el precio se lea en la misma operación que guarda y que la edición del dentista desde el portal no llene el renglón sin precio |
| ORD-074 | Si algún concepto **no tiene precio**, la orden queda **«sin importe»** (vacío, no cero). No se suma lo que sí tiene precio como si fuera el total. Qué concepto falta lo ve solo quien tiene «ver precios»; a los demás, la marca «sin importe» y cualquier aviso les llegan vacíos, como los importes (ORD-079). Un subtipo de removible sin precio cuenta igual: deja la orden sin importe. | Prueba: una orden con un concepto sin precio no tiene importe; la misma orden leída sin «ver precios» no dice que le falta precio. | Corrige a WL, que guarda el total parcial y descarta el aviso (RIE-15; riesgo R3 del minado de catálogo) y no cobra ni avisa del subtipo removible sin precio (MIN-ORD-066); CAT-012, CAT-016. **Propuesta (D-ORD-15)** |
| ORD-075 | **Descuento y ajuste por renglón:** los pone quien tiene «ajustar precios de órdenes»; el ajuste lleva motivo obligatorio. **Límites:** el descuento no pasa del monto del renglón; el ajuste no deja el renglón por debajo de cero y no pasa del precio máximo de CAT-010. Fuera de rango, 422. Qué renglón es «el mismo» y cuál cuenta como cambiado lo dice ORD-073 (mismo diente o arcada y concepto, decidido por el servidor). **Quien no tiene el permiso no manda esos campos** (tampoco el portal): si los manda, se rechaza con el nombre del campo. **Cuando edita el trabajo quien no puede ajustar precios** (el dentista, Recepción): los renglones que no cambia conservan su descuento y su ajuste; si su edición quitaría o cambiaría un renglón que lleva descuento o ajuste, o la orden tiene precio manual, **se rechaza** y lo resuelve quien sí puede. Ese rechazo deja saber que la orden lleva un ajuste, no cuánto: es un residuo propuesto (sección 5). | Prueba: poner un descuento sin el permiso, 422 con el nombre del campo; ajuste sin motivo, 422; descuento mayor que el renglón, 422; un ajuste enorme, 422 (nunca 500); el dentista edita una orden En revisión que tiene un ajuste y cambia ese renglón, 422; cambia solo el color de otro renglón y la edición pasa, con el ajuste intacto. | WL lo hace con esos dos límites, descartando en silencio lo de quien no puede, y un ajuste enorme le da error 500 (MIN-ORD-037, MIN-ORD-064, RIE-19). La regla de conservar o rechazar: hallazgo de `revisor-seguridad` (ronda 1), lectura por confirmar. **Propuesta (D-ORD-12)** |
| ORD-076 | **Precio manual:** es una operación aparte, con «ajustar precios de órdenes» y motivo. Es el total final de la orden: sustituye al cálculo y a la urgencia, y queda marcado hasta que lo quite o lo cambie quien tiene el mismo permiso. Va de 0.00 al máximo de CAT-010. | Prueba: precio manual negativo o mayor que el máximo, 422; sin motivo, 422. | WL lo hace (MIN-ORD-035); el minado no dice que pida motivo, y en WL se pierde al cambiar el trabajo. Pedir motivo y no perderlo: lectura por confirmar. **Propuesta (D-ORD-12)** |
| ORD-077 | **Urgencia:** una orden se puede marcar urgente. El laboratorio, con «ajustar precios de órdenes», le fija un porcentaje **entero** de 0 a 100 que se suma **una vez** sobre el importe ya descontado. Sin porcentaje fijado, la marca no cambia el importe. La marca la pone quien captura o quien tiene el permiso de ORD-061; **si ya hay un porcentaje mayor que 0, solo quien tiene «ajustar precios de órdenes» y «ver precios» pone o quita la marca**, porque cambia el importe. No hay excepciones por cliente escritas en el programa. | Prueba: 101 o 12.5, 422; el dentista desmarca una urgente con porcentaje, 422. Ejemplo tomado de las pruebas de WL, **no** caso dorado confirmado: base 1000 con 20 % da 1200. | WL lo hace (MIN-ORD-036); sus excepciones de clientes en el código (§7 del minado) no se heredan. **Propuesta (D-ORD-14)** |
| ORD-078 | Todo cambio de importe (cálculo nuevo, descuento, ajuste, precio manual, urgencia) queda con el valor anterior y el nuevo en **dos registros**, en la misma operación: el historial de la orden (ORD-110) y la bitácora del laboratorio (ORD-113). Si alguno no se puede escribir, el cambio no ocurre. En un cambio de cliente (ORD-065) y en «actualizar precios» (ORD-086) y cuando un renglón toma precio al editar (ORD-073), la entrada lleva también el descuento del cliente anterior y el nuevo, y qué renglón tomó precio. Las cifras, **qué renglón tomó precio** y los motivos de ajuste y de precio manual solo los ve quien tiene «ver precios» (ORD-043, ORD-074). | Prueba: cada cambio deja su entrada; con la bitácora fallando no se guarda; con el historial fallando, tampoco; sin «ver precios», el historial de «actualizar precios» y el de una edición en la que un renglón tomó precio (ORD-073) no dicen qué renglón tomó precio. | GEN-120, GEN-122, AUD-010, AUD-035. WL no deja evento del importe puesto al crear (minado §4, D6) |
| ORD-079 | **Quién ve importes:** el personal con «ver precios» y el dentista en sus órdenes (GEN-024). A los demás, importes, descuentos, ajustes y totales les llegan **vacíos**, no en cero, y no pueden filtrar ni ordenar por importe. El dentista ve el importe de cada renglón ya con descuentos y ajustes, el total y su descuento (D-CLI-10, decidida); no ve el motivo de los ajustes ni su segmento. | Prueba: la misma orden con y sin el permiso. | WL lo hace (MIN-ORD-042, MIN-ORD-043); GEN-017 |
| ORD-086 | **«Actualizar precios»** (David, 2026-12-15): acción aparte que **llena únicamente los renglones sin precio** con el precio de hoy del catálogo para ese cliente (CAT-021); los renglones que ya tienen precio no cambian. La hace quien tiene permiso de editar el trabajo de la orden («editar órdenes» en estados no finales, o «editar el trabajo antes de producir» En revisión y Aprobada; ORD-061), solo en los estados en que su permiso edita; no necesita «ver precios», y sin ese permiso no recibe cifras. Manda la versión (ORD-060), crea versión nueva y deja su entrada en el historial y en la bitácora (ORD-078). **Lecturas del agente con la opción más conservadora, confirmadas por David el 2026-12-15:** (1) si ningún renglón sin precio tiene precio en el catálogo, 422 «no hay precios que actualizar», sin guardar nada ni crear versión; si solo algunos lo tienen, se llenan esos y la orden sigue «sin importe»; (2) si la orden tiene precio manual (ORD-076), a quien le falta alguno de los dos, «ajustar precios de órdenes» o «ver precios», recibe 422, como en ORD-075, y quien los tiene llena los renglones sin que cambie el total, que sigue siendo el precio manual; (3) un concepto desactivado no da precio: el renglón sigue sin precio; (4) se aplican el descuento del cliente guardado y la urgencia (ORD-072, ORD-077), y si el importe pasaría del máximo, 422 (ORD-070); (5) el portal no la tiene; (6) **orden de las comprobaciones**: permiso (403), petición completa con versión, sin importes, precios ni renglones (422 con el nombre del campo, ORD-062, ORD-070, ORD-073), lectura (404), versión (409), estado (422), precio manual sin permiso (422), sin precios que poner (422), máximo (422); (7) a quien no tiene «ver precios», los tres últimos 422 le llegan con **un solo mensaje**, «no se pudieron actualizar los precios», sin decir por qué. | Prueba: una orden con un renglón sin precio cuyo precio se fijó después: «actualizar precios» lo llena, deja los demás renglones igual, crea versión nueva y entrada en historial y bitácora; sin «ver precios», la respuesta no trae cifras; sin permiso de editar el trabajo, 403; en una Entregada o Cancelada, o con «editar el trabajo antes de producir» En proceso, 422; versión vieja, 409 sin datos; sin precios que poner, 422 sin versión nueva; con precio manual y sin «ajustar precios», 422; una orden de otro laboratorio, o que esa persona no puede leer, 404 idéntico a una inexistente; una petición que trae un importe, un precio o una lista de renglones, 422 con el nombre del campo; versión vieja y estado inválido a la vez, 409; sin «ver precios», los 422 de precio manual, sin precios y máximo traen el mismo mensaje; dos «actualizar precios» simultáneos dejan una sola versión y una sola entrada; una Aprobada migrada con dos renglones sin precio, de los que solo uno tiene precio en el catálogo: se llena ese, se guarda y la orden sigue sin importe; con «ajustar precios» pero sin «ver precios», o al revés, en una orden con precio manual, 422. | Decidido por David el 2026-12-15 (acción, permiso, estados, solo renglones sin precio, versión, historial, sin cifras). Lo numerado: lecturas del agente confirmadas por David el 2026-12-15 |

### 3.8 Fecha de entrega (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-090 | La **fecha de entrega** (con hora opcional) la escribe quien captura, edita o aprueba (ORD-092), en la zona horaria del laboratorio (LAB-014). El sistema no la calcula. | Prueba: una fecha mal escrita, 422. | WL lo hace (MIN-ORD-038) |
| ORD-091 | La fecha de entrega es **obligatoria para aprobar** y no puede ser anterior al día de la aprobación (D-ORD-16). En WL ni se exige ni se rechaza nada. | Prueba: aprobar sin fecha o con una pasada, 422. | WL (MIN-ORD-038) |
| ORD-092 | La fecha que pide el dentista se guarda aparte como **«fecha solicitada»**; la fecha de entrega comprometida la confirma el laboratorio **al aprobar: la operación de aprobar la recibe como dato**, así que basta el permiso de aprobar (Recepción y aprobación no necesita editar). | Prueba: al aprobar con otra fecha, la solicitada se conserva; con solo «aprobar órdenes» se aprueba fijando la fecha. | WL guarda la marca solo con el calendario activo (MIN-ORD-040). Práctica genérica de LID (minado §10). Lectura por confirmar |

### 3.9 Lista, búsqueda e impresión (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-100 | Lista de órdenes por páginas (con tamaño máximo), de la más nueva a la más vieja y **con desempate fijo**, para que ninguna se repita ni se pierda entre páginas. Filtros: estado, fecha, cliente y «sin importe» (solo con «ver precios»). Búsqueda por paciente, número, cliente o folio, sin distinguir mayúsculas ni acentos. Más filtros (urgencia, técnico): los fija el guion de pantalla. | Prueba: cada filtro devuelve solo lo suyo; dos órdenes con la misma fecha salen una vez cada una al paginar. | WL lo hace, sin desempate (MIN-ORD-085) |
| ORD-101 | **Buscar por paciente** nunca pone el nombre en la dirección web ni en registros técnicos. | Prueba: la búsqueda viaja en el cuerpo de la petición. | GEN-130. Corrige a WL (RIE-09) |
| ORD-102 | Una orden de otro laboratorio, o que a esa persona no le toca ver, responde **«no encontrado»**, igual que una que no existe. Vale también para **toda escritura**: primero se comprueba que puede leerla, y después la versión. | Prueba de aislamiento con base real: 404; cambiar el estado de una orden que no puede ver, 404 con cualquier versión (nunca 409). | GEN-004; `AGENTS.md` §4 |
| ORD-103 | El personal sin «ver todas las órdenes» ve las órdenes **En revisión, Aprobada, En proceso y Terminada** que tiene **asignadas** (mientras conserve «ser asignable como técnico») y las que **él mismo capturó** (mientras conserve «crear órdenes»). Al perder ese permiso, o cuando la orden pasa a Entregada o Cancelada, deja de verla: el vínculo no da acceso para siempre. Sin esto, Producción capturaría una orden sin técnico y ya no podría abrirla. | Prueba: una orden ni asignada ni capturada por él, 404; la que acaba de capturar, la ve; le quitan «crear órdenes» y responde 404; una que capturó y ya está Entregada, 404. | WL muestra las asignadas (MIN-ORD-041), sin límite de estado. Ver lo capturado, y que el vínculo caduque: lecturas por confirmar (D-ORD-18); hallazgo de `revisor-seguridad` (ronda 2). WL además muestra las que están en una estación; eso llega con PRO |
| ORD-104 | **El dentista** ve solo las órdenes de **su ficha en el laboratorio de su sesión**, también en conteos y totales: nunca datos de otro laboratorio con el que trabaje. «Sus órdenes» son **todas las de la ficha**, también las anteriores a que él entrara al portal; por eso invitar a una ficha con órdenes lleva aviso y, si ya tuvo usuario, solo lo hace un titular (CLI-020, CLI-028; D-CLI-19, decidida). No ve notas internas, técnico ni motivos de ajuste; sí ve el motivo de cancelación. | Prueba: un dentista con dos laboratorios ve en cada sesión solo lo de ese. | GEN-006, GEN-022, GEN-024. Corrige a WL (RIE-13). Ocultarle el técnico: lectura por confirmar |
| ORD-105 | **Impresión:** hoja de producción **sin precios**, con número y folio, paciente, cliente, entrega, dientes, colores, materiales y elementos enviados. Lleva también instrucciones y observaciones (D-ORD-20, opción a; se confirma con el cliente). **Nunca** lleva notas internas, y la respuesta no se guarda en caché (lectura del agente, por confirmar: ORD-066, GEN-022). | Prueba: la hoja no trae ningún importe ni notas internas, y la respuesta pide no guardarse en caché. | WL lo hace, sin instrucciones ni observaciones (MIN-ORD-044) |
| ORD-106 | Los **datos del paciente** son datos sensibles de salud (GEN-131): no salen en registros técnicos, mensajes de error, direcciones ni avisos por correo. El borrador de una captura no se guarda en el almacenamiento del navegador (WL lo hace así, MIN-ORD-084). | Revisión de seguridad en cada PR que los toque. | GEN-130, GEN-131. En WL el correo de aprobación lleva el nombre del paciente (MIN-ORD-020): qué lleva el correo lo fija NOT |
| ORD-107 | **«Esta ficha tiene órdenes»:** ORD le da a CLI una consulta interna (no es una ruta para el navegador) que dice si una ficha del laboratorio de la sesión tiene alguna orden. Cuentan **todas**, también las canceladas, y no importa el estado de la ficha. Corre con el laboratorio de la sesión y sus mismas barreras; solo responde sí o no. CLI la usa para el aviso del historial al invitar al portal (CLI-020, CLI-028). | Prueba: ficha sin órdenes, no; con una sola orden cancelada, sí; una ficha de otro laboratorio nunca cuenta. | CLI-020, CLI-028 y sección 8 de SPEC-CLIENTES; condición de David en D-CLI-19 (2026-12-14) |

### 3.10 Historial (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-110 | Cada orden tiene su **historial**: alta, ediciones (antes y después por campo), cambios de estado, cambios de importe y cancelación, con quién y cuándo. Es de **solo anexar** y se escribe en la misma operación que el cambio. **La base misma lo impide:** la cuenta de la aplicación no puede cambiar ni borrar entradas, tampoco por borrado en cascada, igual que la bitácora (AUD-003). El historial es un registro **distinto** de la bitácora del laboratorio: el historial cuenta la vida de la orden a quien puede leerla; la bitácora guarda las acciones de dinero y de seguridad (ORD-113). También recibe entradas de otros módulos: técnico cambiado por una baja (ORD-067), archivos (ORD-143). | Prueba: cada operación deja su entrada; prueba en SQL: UPDATE, DELETE y TRUNCATE sobre el historial fallan con la cuenta de la aplicación. | WL lo hace salvo en el alta (MIN-ORD-045, RIE-11). AUD deja el historial de la orden a ORD (SPEC-AUDITORIA §6); AUD-003, GEN-121 |
| ORD-111 | De los **textos libres y datos del paciente**, el historial solo dice «cambió», sin el valor anterior ni el nuevo. Excepción: los motivos (ORD-052). | Prueba: editar el nombre del paciente deja «cambió». | WL lo hace con los textos libres (MIN-ORD-046). Extenderlo a los datos del paciente: lectura por confirmar (GEN-131) |
| ORD-112 | **El dentista** ve del historial de sus órdenes: alta, cambios de estado, cambios de importe (sin motivos), pruebas y archivos compartidos. No ve técnico, notas internas ni las ediciones campo por campo que hizo el laboratorio. | Prueba: el historial que recibe el dentista no trae esos tipos. | Lectura por confirmar: en WL el dentista sí ve las ediciones por campo (MIN-ORD-046) |
| ORD-113 | **Bitácora del laboratorio.** Además del historial, dejan entrada en la bitácora, en la misma operación (si no se puede escribir, no ocurren: AUD-011): todo **cambio de estado**, la **cancelación**, todo **cambio de importe** (descuento, ajuste, precio manual, urgencia, recálculo, «actualizar precios» de ORD-086), el **cambio de cliente** y la **asignación de técnico**. Los tipos se agregan a la lista cerrada de la bitácora. La entrada no lleva datos del paciente ni el texto de los motivos. | Prueba por tipo: la acción deja su entrada en la bitácora; con la bitácora fallando, la acción no ocurre; la entrada no trae el nombre del paciente. | GEN-120, GEN-122, AUD-010 (dinero), AUD-011, AUD-023 |

### 3.11 Pruebas (try-in) (ola 1a; D-ORD-25)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-130 | Una orden puede llevar **pruebas**: pasos en secuencia (por ejemplo prueba de metal, bizcocho) que el laboratorio manda al cliente antes de terminar. Cada una tiene nombre, número de secuencia, estado e intento. Como máximo 5 por orden, y el servidor lo impone. No tienen precio. | Prueba: la sexta, 422; una prueba con precio no existe. | WL lo hace con el tope solo en la pantalla (MIN-ORD-049, MIN-ORD-052, RIE-16) |
| ORD-131 | Las pruebas se registran al capturar la orden, **en la misma operación**, o después mientras la orden no esté Entregada ni Cancelada, con «llevar pruebas de órdenes» o por el dentista en su orden En revisión. Se pueden agregar o quitar las que sigan pendientes. | Prueba: agregar pruebas a una orden Entregada, 422. | Corrige a WL: se crean una sola vez, en una llamada aparte que puede fallar con la orden ya creada, también sobre órdenes cerradas, y no se pueden corregir (MIN-ORD-050, MIN-ORD-052, RIE-16). Lectura por confirmar |
| ORD-132 | **Estados de una prueba:** pendiente → enviada (laboratorio) → completada o requiere ajuste (cliente) → enviada otra vez (laboratorio; sube el intento). Completada no tiene salida. Pedir ajuste exige una nota de hasta 500 caracteres. | Prueba: cada cambio fuera de la lista, 422; ajuste sin nota, 422. | WL lo hace (MIN-ORD-054, MIN-ORD-055) |
| ORD-133 | **Quién:** el laboratorio envía, con «llevar pruebas de órdenes». El dentista del portal aprueba o pide ajuste en sus órdenes. Si el cliente de la orden no tiene usuario del portal, el laboratorio registra la respuesta del cliente con el mismo permiso. | Prueba: el dentista intenta «enviar», 403; el laboratorio aprueba una prueba de un cliente con portal, 422. | WL lo hace con la orden sin dentista (MIN-ORD-053, MIN-ORD-054). Recepción no las envía en WL (MIN-ORD-053). Adaptarlo a «cliente sin usuario del portal» (que valga también si su usuario está suspendido: por confirmar todavía): lectura por confirmar |
| ORD-134 | Las pruebas **no cambian** el estado de la orden, su importe ni su fecha, y no frenan ningún cambio de estado. Con la orden Entregada o Cancelada no se mueven. | Prueba: una orden con pruebas pendientes se puede terminar. | WL lo hace (MIN-ORD-056, MIN-ORD-058). Si una orden puede entregarse con pruebas pendientes: lectura por confirmar |
| ORD-135 | Cada cambio de una prueba queda en el **historial de la orden** con quién y cuándo, y si dos personas la cambian a la vez solo una escribe (con la versión de ORD-045). | Prueba: dos respuestas simultáneas dejan un solo cambio. | Corrige a WL, que no deja rastro ni autor y deja pasar las dos (MIN-ORD-060, RIE-17) |
| ORD-136 | Enviar una prueba, aprobarla o pedir ajuste **avisa a NOT**. A quién y por qué medio lo fija NOT. | Prueba: cada cambio deja su evento. | WL avisa solo al dentista cuando el laboratorio envía (MIN-ORD-057). Avisar al laboratorio de la respuesta: lectura por confirmar |

### 3.12 Archivos de la orden (ola 1a)
Las reglas de los archivos son de ARC (aprobada). ARC deja a ORD tres cosas: quién accede a los archivos de una orden,
en qué estados se sube y se retira, y qué pasa con ellos si la orden se elimina (ARC-051, ARC-055).

| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ORD-140 | **Quién accede** a los archivos de una orden: quien puede leer esa orden (ORD-R01, ORD-R02, ORD-R09). El personal ve todos; el dentista, solo los **compartidos** de sus órdenes (ARC-040). Subir exige además «subir archivos a órdenes» (ARC-R01); retirar lo que subió otro, «retirar archivos de otros» (ARC-R02). El dentista sube en sus órdenes y **retira solo lo que él subió** (ARC-R04). | Prueba: personal sin acceso a la orden pide sus archivos, 404; el dentista pide un archivo interno de su orden, 404; el dentista retira un archivo que subió el laboratorio, 403. | ARC-R01 a ARC-R04, ARC-040, ARC-051; decidido por David (D-ARC-05, D-ARC-07, D-ARC-15) |
| ORD-141 | **En qué estados se sube y se retira.** El personal sube y retira mientras la orden no esté Entregada ni Cancelada. El dentista **sube** mientras su orden no esté Entregada ni Cancelada (por ejemplo, fotos para una prueba) y **retira lo suyo solo En revisión**: después de aprobada, el laboratorio ya trabaja con esos archivos. En una orden Entregada o Cancelada nadie sube ni retira; los archivos siguen viéndose y descargándose. **Excepción:** quien tiene «retirar archivos de otros» puede retirar y restaurar (ARC-052) también en una orden cerrada, para corregir un archivo puesto por error; queda en la bitácora y en el historial, y el dentista no tiene esta excepción. | Prueba por estado: el dentista retira su archivo con la orden Aprobada, 422; cualquiera sube a una orden Entregada, 422; descargar de una Entregada funciona; retirar en una Entregada sin «retirar archivos de otros», 403, y con él, se retira. | **Propuesta (D-ORD-28).** En WL no depende del estado de la orden (ARC-051, que cita MIN-ARC-016). Orden cerrada sin archivos nuevos: práctica genérica de LID (minado §10) |
| ORD-142 | Tipos, tamaños y cantidad son los de ARC: **modelos 3D de hasta 80 MB**, imágenes y PDF de hasta 10 MiB, y **20 archivos sin retirar por orden** (ARC-013, ARC-014). ORD no los cambia. La subida de modelos 3D no se construye hasta que exista el ADR del almacenamiento (ARC-013). El enlace de escaneo (ORD-007) sigue existiendo para lo que no se sube. | — (criterios en ARC) | Decidido por David (D-ARC-02, D-ARC-03). El tope de tamaño total por orden es una propuesta abierta de ARC (D-ARC-17) |
| ORD-143 | Los archivos se suben **después de crear la orden**, no dentro del alta. Si una subida falla, la orden ya existe y la pantalla lo dice. Subir, retirar y restaurar quedan en la bitácora por ARC (ARC-080); el historial de la orden los muestra, sin el nombre original del archivo (ARC-021). | Prueba: una orden recién creada no tiene archivos; cada subida aparece en su historial. | Lectura por confirmar. En WL los archivos son eventos del historial de la orden (MIN-ORD-046) |
| ORD-144 | Como una orden no se elimina (ORD-126), sus archivos tampoco: una orden Cancelada conserva los suyos. Cuánto tiempo se conservan lo fijará ARC (ARC-053, pendiente). | Prueba: tras cancelar, los archivos siguen descargándose. | ARC-055; D-ARC-09. Corrige a WL, que al eliminar la orden borra sus archivos (RIE-07) |

### 3.13 Pendiente o fuera de la ola 1a
| ID | Requisito | Fuente |
|---|---|---|
| ORD-120 | **Estaciones de producción** y avance por estación: módulo PRO, ola 1b. Cuando llegue, mueve el estado solo por ORD-040. | SPEC general §5; RIE-01 |
| ORD-121 | **Pagos, saldos, plazo y fecha de vencimiento del pago:** módulo COB, ola 1b (D-CLI-16). ORD solo entrega la fecha de entrega y el importe. | MIN-ORD-019; CLI-060 |
| ORD-122 | **Calendario de carga** (minutos por día y por concepto, ocupación que ve el dentista): ola 1b, con PRO (D-ORD-17). | WL (MIN-ORD-039, MIN-ORD-040) |
| ORD-123 | **Repeticiones y garantías:** WL no las tiene como concepto. No entran en la ola 1a y se pregunta al cliente (D-ORD-24); no se construye nada. | WL (minado §9.9) |
| ORD-124 | **Asignación automática de técnico:** con PRO. | MIN-ORD-012, MIN-ORD-013 |
| ORD-125 | **Archivar órdenes: no existe** (D-ORD-21, opción a); se usan filtros por estado y fecha. En WL archivar saca la orden de las consultas de finanzas, y el dentista puede archivar una entregada sin pagar o desarchivar lo que archivó el laboratorio (RIE-03, RIE-04): eso no se hereda. | WL (MIN-ORD-047) |
| ORD-126 | **Eliminar órdenes: no existe.** Una orden no se borra: se cancela. Qué pasa al purgar un laboratorio completo es de LAB (LAB-050 a LAB-052); los archivos siguen ARC-055. | **Propuesta (D-ORD-21).** Corrige a WL, que borra la fila y con ella la cuenta por cobrar (MIN-ORD-048, RIE-07) |
| ORD-127 | **Órdenes de clínica** (sucursal, quién la pidió, casilla de precios): módulo CLN, ola 2. | GEN-007, GEN-025 a GEN-028 |
| ORD-128 | **Modo acompañamiento** del operador sobre órdenes: solo lectura; cómo lee un módulo es un hueco abierto de la SPEC general. | GEN-011, GEN-110 |
| ORD-129 | Qué puede hacer con sus órdenes un laboratorio que no esté en estado normal: pendiente de los estados del laboratorio. | GEN-005, LAB-030 |

## 4. Datos
- **Orden** (con `laboratorio_id` obligatorio, seguridad por filas real y llaves que incluyen el laboratorio): número,
  folio propio, cliente (ficha de CLI), paciente (nombre, edad, género), tipo de trabajo, colores, instrucciones,
  observaciones, notas internas, enlace de escaneo, elementos enviados, estado, técnico, fecha solicitada, fecha y
  hora de entrega, fecha de entrega real, urgencia (marca, porcentaje, monto), importe, precio manual (marca y
  motivo), descuento del cliente aplicado, motivo de cancelación, quién la capturó, caso, versión.
- **Renglón de la orden** (con `laboratorio_id` propio, GEN-101): diente o arcada, concepto, cantidad, precio aplicado,
  descuento, ajuste y su motivo. **Puente:** sus dientes y su material.
- **Prueba de la orden** y **caso** (cada uno con `laboratorio_id` propio y seguridad por filas; en WL la tabla de
  pruebas no lleva laboratorio, y no se hereda): nombre, secuencia, estado, intento, nota de ajuste.
- **Historial de la orden** (con `laboratorio_id` propio): solo anexar, impuesto por la base (ORD-110).
- **Dinero:** decimal exacto, nunca flotante (GEN-140). **Datos personales y de salud:** los del paciente (GEN-131).
- **Para la migración** (minado §6): en WL el trabajo vive en JSON sin validar; el estado `pendiente` es «Aprobada»;
  hay órdenes sin dentista, sin importe y sin fecha; hay urgentes sin monto de urgencia; el motivo de cancelación
  vive solo en la bitácora; hay filas ocultas con pagos; los números se renumeraron una vez; los campos `final_value`,
  `total_amount`, `started_at` y `completed_at` no tienen uso claro (duda 4 del minado).

## 5. Casos de error
Forma: `{ error: { codigo, mensaje } }`. Sin sesión, 401. Sin permiso, 403, antes de buscar la orden. Orden, cliente,
concepto o persona de otro laboratorio o inexistente, 404, idénticos. Datos inválidos, valor fuera de rango, cambio de
estado no permitido, campo que no cubre el permiso o recurso propio que no sirve (dado de baja, desactivado), 422.
Versión vieja o cambio simultáneo, 409. Tope de altas del portal, 429. Historial o bitácora sin escribir: 500 y la
acción no ocurre. **Residuo aceptado por decisión de David** (D-ORD-03, D-ORD-12; propuesta: anotarlo en `docs/AMENAZAS.md`): una
sola persona con los permisos captura, pone precio manual (también 0.00) y aprueba; queda en la bitácora quién hizo
cada paso. **Residuo aceptado por David (2026-12-15):** el folio consecutivo deja calcular a un dentista cuántas órdenes recibe
el laboratorio. **Pendiente (David, 2026-12-15):** una orden no se borra; cómo se borran los datos de un paciente es
**requisito antes de migrar datos reales**, junto con la regla de conservación (GEN-131). Ningún mensaje de error lleva datos del paciente, y a quien no tiene «ver precios» ningún error le
dice qué concepto no tiene precio. **Residuos propuestos** (lectura por confirmar): quien aprueba sin «ver precios» sabe que a la orden le falta importe, y quien hace «actualizar precios» sin «ver precios» sabe si algún renglón tomó precio, y por el rechazo único puede saber que algo impidió llenarlos (sin precios en el catálogo, precio manual o el máximo de CAT-010); repitiéndolo con un renglón por concepto en una orden En revisión, puede saber qué conceptos tienen precio puesto para ese cliente, sin el monto (el mismo dato que ya da el 422 «falta el importe» al aprobar); quien edita el trabajo sin «ajustar precios» sabe que la orden lleva un ajuste o un precio manual; ninguno conoce el monto.

## 6. Fuera de alcance
- Fichas, descuento y segmento del cliente: CLI. Conceptos y precios: CAT. Tipos, tamaños, tope, visibilidad,
  descarga y conservación de los archivos: ARC (aquí solo 3.12). Mensajes de la orden: MEN. Correos y avisos: NOT. Pantallas del dentista: POR.
- Estaciones, técnicos por estación y retrabajo: PRO. Pagos, saldos y vencimientos: COB. Reportes: REP.
- Integración con Exocad: ola 2 (SPEC general §5).

## 7. Decisiones para David (paquete D-ORD)
**Decididas por David el 2026-12-14:** aceptó la recomendación del agente en las 30.
01 (a) · 02 (a) · 03 (a) · 04 (a) · 05 (b) · 06 (a) · 07 (a) · 08 (a) · 09 (a) · 10 (a) · 11 (a) · 12 (a) · 13 (b) ·
14 (a) · 15 (a) · 16 (a) · 17 (a) · 18 (a) · 19 (a) · 20 (a) · 21 (a) · 22 (a) · 23 (a) · 24 (a) · 25 (a) · 26 (a) ·
27 (a) · 28 (a) · 29 (a) · 30 (a), con valores que el agente le propone antes de construir.

Además dictó: (1) **precisión:** el folio que usan los avisos y correos es el del sistema, único dentro del
laboratorio; el folio propio es aparte y opcional (ORD-020, ORD-021); (2) **pendiente con dueño (David):** una docena
de órdenes de ejemplo con su importe correcto, una por tipo de trabajo, antes de construir el cálculo (D-ORD-11 y
D-ORD-29; ORD-071).

**Las nueve lecturas que David confirmó:** quien captura busca clientes y ve solo el nombre (ORD-012); lo que el
dentista manda y no le toca se rechaza, no se ignora (ORD-003; ORD-062 solo en lo del dentista); el motivo de cancelación lo ve también el
dentista (ORD-052); el dentista no ve al técnico ni las ediciones campo por campo (ORD-104, ORD-112); el precio
manual pide motivo y no se pierde al cambiar el trabajo (ORD-076); cancelar no exige importe (ORD-043); los archivos
se suben después de crear la orden (ORD-143); si el cliente no tiene portal, el laboratorio registra su respuesta a
una prueba (ORD-133); las Entregadas sin importe que vengan de WL las resuelve la migración (ORD-063).

La tabla se conserva como registro de las opciones y riesgos que David tuvo a la vista; la última columna coincide
con lo decidido.

| ID | Decisión | Qué hace WL hoy | Opciones | Riesgo | Recomendación del agente |
|---|---|---|---|---|---|
| D-ORD-01 | ¿La orden que captura **el propio laboratorio** pasa por En revisión? | Sí, siempre | (a) Sí, como WL; (b) nace Aprobada; (c) cada laboratorio lo elige | (b) quita el paso donde se confirma precio y fecha. (c) es configuración sin valor de fábrica | **(a)** |
| D-ORD-02 | **Estados** | Seis; el que se muestra «Aprobada» se llama «pendiente» por dentro | (a) Los seis de 3.4; (b) agregar «Devuelta al cliente» para corregir | (b) agrega un flujo que WL no tiene | **(a)** |
| D-ORD-03 | ¿Aprobar puede exigir **cuatro ojos** (que no apruebe quien capturó)? | No existe | (a) No por ahora; (b) cada laboratorio puede exigirlo (GEN-021) | Con (a), una sola persona captura y aprueba | **(a)**; ofrecer (b) cuando exista cuatro ojos |
| D-ORD-04 | **Retroceder** un estado | Por la vía normal, no | (a) No en la ola 1a; (b) con permiso y motivo | Con (a), un error al avanzar solo se corrige cancelando | **(a)**; el retrabajo se decide con PRO |
| D-ORD-05 | **Quién cancela y hasta cuándo** | Laboratorio: solo En revisión. Dentista: En revisión y Aprobada. Nadie después | (a) Como WL; (b) laboratorio hasta En proceso, con permiso propio y motivo; dentista solo En revisión | Con (a), el laboratorio no puede cancelar una orden aprobada por error. Con (b), el dentista ya no cancela solo una aprobada | **(b)** |
| D-ORD-06 | **Un tipo de trabajo por orden** y el «caso» de dos órdenes | Así es | (a) Como WL; (b) una orden con renglones de varios tipos | (b) cambia cálculo, impresión y migración | **(a)** |
| D-ORD-07 | ¿El **cliente es obligatorio** en la orden del laboratorio? | Opcional | (a) Obligatorio; (b) opcional | Con (b) hay órdenes que nadie puede cobrar ni ver en el portal. Con (a), la migración debe decidir qué hace con las órdenes sin dentista | **(a)** |
| D-ORD-08 | **Folio propio** | Texto libre opcional, repetible | (a) Como WL; (b) único por laboratorio; (c) no | (b) rechaza capturas por un folio repetido | **(a)** |
| D-ORD-09 | **Permisos y roles de partida** | Un permiso de edición con tres comportamientos por rol; técnico y pruebas van dentro de editar; cancelar va con cambiar estado | (a) Como la sección 2: tres permisos de edición, y permisos aparte para asignar técnico, ser asignable, llevar pruebas y cancelar; (b) otra | Con (a) hay más permisos que en WL. Sin separarlos, Recepción podría elegir técnico y enviar pruebas, que en WL no puede | **(a)** |
| D-ORD-10 | **Cambiar el cliente** de una orden | Nadie del laboratorio; solo Soporte | (a) Solo En revisión, con permiso e historial; (b) nunca: cancelar y recapturar; (c) también después, con permiso especial | (c) mueve una deuda de un cliente a otro | **(a)** |
| D-ORD-11 | **Orden del cálculo** del importe y **redondeo** | El de ORD-071; redondea al centavo en cada paso | (a) Como WL, con el mismo redondeo; (b) otro | Cambiarlo cambia los importes frente a WL | **(a)**, con casos dorados confirmados por ti o por el cliente antes de construir |
| D-ORD-12 | **Descuentos por renglón, ajustes y precio manual** | Existen; el precio manual no pide motivo | (a) Los tres, con permiso, motivo, topes, historial y bitácora; quien no puede ajustar no los borra al editar (ORD-075); (b) solo precio manual | Con (b) se pierden datos que la migración trae. Con (a), una sola persona con los permisos pone precio 0 y aprueba: se ve en la bitácora | **(a)**; ofrecer cuatro ojos cuando exista |
| D-ORD-13 | Al **cambiar el trabajo**, ¿qué se recalcula? | Toda la orden, con precios de ese día | (a) Como WL; (b) solo los renglones nuevos o cambiados | Con (a), cambiar un diente tras una subida de precios encarece toda la orden | **(b)** |
| D-ORD-14 | **Urgencia** | Marca, y porcentaje de 0 a 100 que fija el laboratorio | (a) Como WL; (b) porcentaje fijo por laboratorio; (c) ola 1b | (b) es configuración sin valor de fábrica | **(a)** |
| D-ORD-15 | **Orden con un concepto sin precio** | Suma lo que sí tiene precio; puede entregarse sin importe | (a) Queda «sin importe» y no se puede aprobar ni, ya aprobada, editar hacia un concepto sin precio; (b) se puede aprobar pero no entregar; (c) como WL | (c) cobra de menos sin avisar. (a) detiene a un laboratorio con el catálogo a medias | **(a)** |
| D-ORD-16 | **Fecha de entrega** | Libre, opcional, admite pasadas | (a) Obligatoria para aprobar, no pasada; (b) como WL | Con (b) hay órdenes en producción sin fecha | **(a)** |
| D-ORD-17 | **Calendario de carga** | Existe, opcional, no bloquea | (a) Ola 1b, con PRO; (b) ola 1a | Sin él, el laboratorio no ve su carga por día | **(a)** |
| D-ORD-18 | **Técnico asignado** en la ola 1a, y qué lo hace asignable | Automático (al de menos carga, solo Producción) o elegido; asignable por capacidad propia | (a) Opcional y a mano, con permiso «asignar técnico»; asignable quien tenga «ser asignable» (Administrador y Producción, como WL); quien no ve todas ve además lo que él capturó, solo mientras la orden esté activa y él conserve el permiso; (b) automático como WL; (c) nada hasta PRO | Con (c), Producción no tiene «sus» órdenes y necesitaría ver todas. Sin «ve lo que capturó», Producción captura y ya no puede abrir la orden | **(a)** |
| D-ORD-19 | Quitar acceso a una persona **con órdenes asignadas** (ACC-056) | Se rechaza, salvo que se elija a quién pasan | (a) Se permite siempre y el corte de acceso va primero: sus órdenes pasan a quien se elija o quedan sin técnico, aunque el traspaso termine después (ORD-067); (b) como WL | (b) impide cortar el acceso de inmediato a quien se va. Con (a) puede haber unos momentos con órdenes aún sin traspasar | **(a)** |
| D-ORD-20 | ¿La **hoja impresa** lleva instrucciones y observaciones? | No | (a) Sí; (b) no, como WL | Las instrucciones pueden traer datos del paciente en papel | **(a)**: es para lo que sirve la hoja; confirmar con el cliente |
| D-ORD-21 | **Archivar y eliminar** | Archivar oculta también en finanzas; se elimina si no hay pagos | (a) Ni archivar ni eliminar: filtros por estado y fecha; (b) archivar como vista personal; (c) como WL | (c) permite desaparecer una cuenta por cobrar | **(a)** |
| D-ORD-22 | **Datos del paciente** | Nombre obligatorio; edad y género opcionales | (a) Como WL; (b) solo nombre | Son datos de salud (GEN-131): menos es menos riesgo; edad y género pueden servir al técnico | **(a)**, a confirmar con el cliente |
| D-ORD-23 | **Qué edita el dentista** y hasta cuándo | El trabajo, solo En revisión; lo demás, siempre (por la API) | (a) Todo, solo En revisión; (b) después de aprobada, aún notas y fecha solicitada | Con (b) el laboratorio trabaja con datos que cambian | **(a)** |
| D-ORD-24 | **Repeticiones y garantías** | No existen | (a) No en la ola 1a y preguntar al cliente; (b) ligar una orden con la original | Inventar la regla (quién paga, plazos) sin el cliente | **(a)** |
| D-ORD-25 | **Pruebas (try-in)** | Existen: hasta 5 por orden, las manda el laboratorio y las responde el dentista | (a) Ola 1a, como la sección 3.11; (b) ola 1b | Con (b), un laboratorio que hoy las use pierde la función al cambiar de sistema (el minado no sabe cuántos las usan) | **(a)** |
| D-ORD-26 | **Elementos enviados** | Al menos uno; lista del catálogo en la pantalla, texto libre en el servidor | (a) Lista del catálogo más «otro», validada; (b) texto libre; (c) no obligatorio | Con (b) se guardan datos sin control | **(a)** |
| D-ORD-27 | **Guías de color, dientes y «solo metal»** | Tres guías de color y una de sustrato fijas en el programa; solo los 32 dientes permanentes; qué trabajos no piden color está fijo en el programa | (a) Como WL, y «solo metal» como dato del concepto que marca quien gestiona el catálogo; (b) guías configurables por laboratorio; (c) aceptar dientes temporales | Con (a), un laboratorio que use otra guía no puede capturarla | **(a)**, y preguntar al cliente |
| D-ORD-28 | **Archivos: en qué estados** se sube y se retira | No depende del estado de la orden | (a) Personal: hasta antes de Entregada. Dentista: sube hasta antes de Entregada y retira lo suyo solo En revisión; (b) como WL: siempre; (c) el dentista también solo sube En revisión | Con (b), alguien retira o agrega archivos a una orden ya entregada. Con (c), el dentista no puede mandar una foto durante una prueba | **(a)** |
| D-ORD-29 | **Cómo se cobra el trabajo capturado** (de dientes, puentes y arcadas a renglones) | Material una vez por diente con tratamiento; puente por número de dientes; removible por prótesis y oclusal la base por arcada, y «ambas» arcadas duplica; ganchos y reposiciones por diente; ortodoncia por aparato | (a) Como WL, escrito como reglas del servidor y con casos dorados; (b) rediseñarlo con la unidad de cobro de CAT (D-CAT-03) | Sin cerrarlo, los importes de 2.0 no coinciden con los de WL. CAT lo deja a ORD (CAT-005) y depende de D-CAT-03 | **(a)**; se cierra junto con D-CAT-03 |
| D-ORD-30 | **Freno a las altas del portal** | No hay ninguno | (a) Un tope de altas por minuto y otro por día, por ficha; (b) además, un máximo de órdenes En revisión a la vez por dentista | Sin freno, un dentista (o quien robe su cuenta) llena el laboratorio de órdenes que no se pueden borrar. Con (b), un dentista legítimo se queda sin poder pedir si el laboratorio tarda en aprobar | **(a)** |

## 8. Para la sesión principal
Salen de las decisiones de David del 2026-12-14. Lo que cambia otra SPEC lo aplica la sesión principal.

- **Fila de la tabla §5 de la SPEC general:** ORD, `SPEC-ORDENES.md`, depende de CLI, CAT y ARC, ola 1a. Estado:
  **aprobada por David (2026-12-15)**. La etapa la marca la sesión principal.
- **Permisos nuevos para la plantilla de roles (ACC-044):** ninguno nuevo por «actualizar precios» (ORD-086), que usa los de edición del trabajo. Los doce de la tabla de la sección 2 (ver todas las
  órdenes, crear, los tres de edición, asignar técnico, ser asignable, llevar pruebas, aprobar, cambiar estado,
  cancelar y ajustar precios), con sus roles de partida. Regla de David del 2026-12-14: en la ola 1a basta con
  sumarlos a la plantilla; el mecanismo para laboratorios que ya existen, a más tardar al cierre de la ola 1b (ese
  plazo falta escribirlo en ACC-044).
- **ACC-054 y ACC-056** (D-ORD-19): la baja, la suspensión y el cambio de rol llaman en la misma operación a la
  reasignación de ORD-067; **si esa reasignación falla, el corte de acceso ocurre igual**.
- **CLI:** ORD-012 fija qué ve del cliente quien captura; CLI-R06 dice hoy que el resto del personal no ve la
  lista de clientes y habría que ajustarlo (nombre e identificador para quien crea órdenes); ORD-107 da la consulta «esta ficha tiene
  órdenes» (CLI-020, CLI-028).
- **CAT:** D-ORD-29 (cobrar como WL) y D-CAT-03 (unidad de cobro visible en el concepto) deben dar el mismo
  importe: lo comprueban las órdenes de ejemplo de David; «solo metal» como dato del concepto
  (D-ORD-27); el máximo de CAT-010 vale también para ajustes y precio manual.
- **AUD-023:** los tipos de acción de ORD-113 entran en la lista cerrada de la bitácora.
- **NOT:** recibe los eventos de ORD-048 y ORD-136.
- **MIG** (trampas de los minados): órdenes sin dentista (D-ORD-07), sin importe (también Entregadas, ORD-063) y
  sin fecha; conceptos ya desactivados dentro de órdenes; colores en texto libre; pruebas guardadas fuera de su
  tabla; importes parciales por RIE-15; motivo de cancelación solo en la bitácora; los ajustes de laboratorio
  «folio propio activado» y «cómo llamar a la orden» de WL, que esta SPEC no recoge. **Regla de David
  (2026-12-15):** la migración de órdenes de WL también cumple que el importe solo cambia con un cambio guardado que
  crea versión nueva, que aprobar exige la última versión y que ningún rechazo trae importes (ORD-045, ORD-060).
- **`docs/LISTA-ARRANQUE.md`:** ninguna fila de ORD (la de precios la propone CAT).
- **Pendiente con dueño (David):** una docena de órdenes de ejemplo con su importe correcto, una por tipo de
  trabajo, antes de construir el cálculo (ORD-071; D-ORD-11, D-ORD-29). Y los valores de los topes de altas desde el
  portal, que el agente le propone antes de construir (D-ORD-30).
- **NOT:** los avisos y correos usan el folio del sistema (ORD-020), no el folio propio.
- **Residuos aceptados por David** (propuesta: anotarlos en `docs/AMENAZAS.md` con su fecha). **El 2026-12-15:** el folio
  deja calcular cuántas órdenes recibe el laboratorio; editar un renglón y, en otra operación, dejarlo como estaba
  toma el precio de hoy. **Aceptado el 2026-12-14** (D-ORD-03, D-ORD-12): una sola persona captura, pone precio
  manual y aprueba. **Propuestos, sin decidir** (sección 5): quien aprueba o edita sin ciertos permisos sabe que
  falta importe, que un renglón tomó precio al actualizar precios o que la orden lleva un ajuste, sin conocer el monto.
- **Pregunta de la ronda 10, resuelta por David (2026-12-15):** el renglón sin precio toma precio al editar solo si
  quien edita puede editar el trabajo, igual que «actualizar precios» (ORD-073, ORD-086). Queda una lectura del
  agente por confirmar: la edición del dentista desde el portal tampoco lo llena (ORD-073).
- **Pendiente con dueño (David), requisito antes de migrar datos reales:** cómo se borran los datos de un paciente,
  junto con la regla de conservación (GEN-131). Toca a GEN y a MIG.
- **`docs/PREGUNTAS-CLIENTE.md`, filas propuestas** (lo que las decisiones o la recomendación aceptada mandan
  preguntar o confirmar con el cliente): repeticiones y garantías (D-ORD-24), datos del paciente (D-ORD-22),
  hoja impresa (D-ORD-20), guías de color y dientes temporales (D-ORD-27).
- **Dudas del minado que siguen abiertas:** para qué sirve el campo de «elementos del dentista» de WL; si la lista
  de elementos enviados existe para tipos que no sean prótesis fija; qué hacer con el tipo «implanto» (D-CAT-01).

## 9. Registro de cambios
- 0.1 (2026-12-14): borrador local del carril B. Sin `revisor-spec`, sin PR. Falta el minado complementario.
- 0.2 (2026-12-14): entra el minado complementario: pruebas (3.11), elementos enviados, dientes, lista y
  búsqueda, técnico asignable; tabla de operación y permiso; D-ORD-25 a D-ORD-27.
- 0.3 (2026-12-14): entran las decisiones de David del 2026-12-14: paquete D-CLI (cliente dado de baja, «sus
  órdenes» por ficha, descuento, quién ve condiciones, ACC-044) y SPEC-ARCHIVOS aprobada (sección 3.12: acceso,
  estados, modelos 3D de 80 MB, el dentista sube y retira solo lo suyo). D-ORD-28.
- 0.4 (2026-12-14): ronda 1 de `revisor-spec` (8 importantes) y `revisor-seguridad` (5 importantes), corregidos:
  tres permisos de edición y permisos propios para técnico y pruebas; elegir cliente y listar asignables (ORD-011,
  ORD-012); ver lo que uno capturó (ORD-103); versión en todo cambio de estado (ORD-045); importe completo en cada
  cambio y sin delatar precios (ORD-043, ORD-074); topes y conservación de ajustes (ORD-075 a ORD-077); historial
  y bitácora como dos registros (ORD-110, ORD-113); ORD-067 en la misma operación que ACC; consulta para CLI
  (ORD-107); concepto desactivado ya guardado (ORD-031); la fecha se fija al aprobar (ORD-092); D-ORD-29.
- 0.5 (2026-12-14): ronda 2 de revisores (los 13 importantes de la ronda 1, cerrados; 3 nuevos, corregidos): el
  acceso por «asignada» o «capturada» caduca con el permiso y con el cierre de la orden (ORD-103); cortar el acceso
  va antes que traspasar órdenes (ORD-067); cada campo tiene su permiso, también urgencia, notas y elementos
  (ORD-061). Menores: la versión cambia con toda escritura; motivos; máximo del importe; D-ORD-30.
- 0.6 (2026-12-14): ronda 3 (última) de los dos revisores: ningún importante abierto. Menores corregidos:
  escrituras sobre órdenes que no se ven (ORD-102), detalles del traspaso (ORD-067), urgencia con porcentaje,
  motivos en el historial, tope diario de altas (D-ORD-30), términos y fuentes.
- 0.7 (2026-12-14): David decide D-ORD-01 a D-ORD-30 (acepta las recomendaciones) y confirma nueve lecturas.
  Cambios de fondo: recálculo solo de lo que cambia (ORD-073); redondeo como WL; folio del sistema en avisos
  (ORD-020); sin archivar; calendario en ola 1b; pendiente de David: órdenes de ejemplo y valores de los topes.
  Ronda 4 de revisores autorizada por David sobre estos cambios.
- 0.8 (2026-12-14): ronda 4 de revisores: 1 importante de `revisor-spec` y 2 de `revisor-seguridad`, los tres
  sobre el recálculo de D-ORD-13 (b), corregidos en el texto: qué es el mismo renglón, renglón sin precio, cambio
  de cliente, qué se conserva (ORD-065, ORD-073). Menores aplicados. **Falta una ronda 5, que necesita el OK de
  David.**
- 0.9 (2026-12-15): David confirma cuatro lecturas del recálculo (mismo renglón, renglón sin precio, cambio de
  cliente, descuento y urgencia: ORD-065, ORD-073) y autoriza la ronda 5 de los dos revisores sobre los cambios
  desde la 0.7.
- 0.10 (2026-12-15): ronda 5. `revisor-spec`: 2 importantes; `revisor-seguridad`: 1 importante; corregidos en el
  texto: ORD-075 ya no contradice a ORD-073 (la identidad del renglón la decide el servidor, por diente o arcada y
  concepto); la cantidad como cambio pasa a pendiente de David; los residuos que David no aceptó se marcan como
  propuestos. Menores: qué conserva el cambio de cliente y quién puede hacerlo si hay ajustes, revalidar límites,
  historial del cliente nuevo, orden de las comprobaciones al aprobar, qué pasa si falla la operación, bitácora del
  recálculo, pruebas de ORD-013, ORD-065 y ORD-105, ORD-062 confirmada solo para el dentista. **Falta una ronda 6,
  que necesita el OK de David.**
- 0.11 (2026-12-15): decisiones de David: cambiar solo la cantidad recalcula el renglón (ORD-073: renglón que
  cambia, renglón que se recalcula); al aprobar se manda el importe que se vio y, si no coincide, se rechaza
  (ORD-045); residuos aceptados (folio, editar en dos pasos); borrar datos del paciente queda pendiente, requisito
  antes de migrar datos reales. Ronda 6 autorizada por David sobre estas correcciones; es la última.
- 0.12 (2026-12-15): ronda 6, la última. `revisor-seguridad`: 0 importantes. `revisor-spec`: 1 importante (ORD-045
  pedía mostrar el importe nuevo y ORD-060 prohibía datos en el conflicto), corregido en el texto con una excepción
  en ORD-060. Menores aplicados: marca del importe opaca y ligada a la orden, cifra en lugar de marca, orden de las
  comprobaciones al aprobar, ORD-070, prueba de ORD-073, nota de estado, fecha de los residuos, historial del
  cliente nuevo. Después, David autorizó la ronda 7.
- 0.13 (2026-12-15): ronda 7. `revisor-seguridad`: 0 importantes; `revisor-spec`: 1 importante (una orden «sin
  importe» al leerla y con precio fijado después no se podía aprobar sin «ver precios»). David retira su regla de
  mandar el importe visto y la excepción de la ronda 6, y decide: el importe solo cambia con un cambio guardado que
  crea versión nueva (también poner precio a un renglón); aprobar nunca calcula precios y aprueba la versión vista; si
  al intentar aprobar hay renglones que ya tienen precio, se guardan como versión nueva y responde conflicto sin
  datos; ningún rechazo trae importes, para nadie (ORD-045, ORD-060, ORD-070, ORD-073). Menores de la ronda 7
  aplicados: residuos de las secciones 5 y 8, encabezado y fechas. Ronda 8 autorizada por David sobre esta regla.
- 0.14 (2026-12-15): ronda 8: los dos revisores, 1 importante (la toma de precio al intentar aprobar podía escribir
  en una orden cerrada). David sustituye esa parte: aprobar y avanzar nunca guardan nada y se rechazan si falta un
  precio, aunque el catálogo ya lo tenga; los precios que faltan se ponen con la acción aparte «actualizar precios»
  (ORD-086), con permiso de editar el trabajo; la migración cumple la misma regla (sección 8). Se quitan la toma de
  precio al aprobar o avanzar y sus menores; los que siguen aplicando, resueltos con la opción más conservadora como
  lecturas del agente (ORD-086). Ronda 9 autorizada por David.
- 0.15 (2026-12-15): ronda 9. `revisor-seguridad`: 0 importantes; `revisor-spec`: 1 importante (una lectura del
  agente dejaba sin efecto la lectura que David confirmó de que el renglón sin precio toma precio al editar),
  corregido sin cambiar decisiones: esa lectura de David vuelve a regir (ORD-073 y encabezado). Menores: orden de
  aprobar con precio manual y renglones sin precio (opción conservadora: no se aprueba); «actualizar precios» parcial
  en una orden ya sin importe; historial sin el renglón para quien no ve precios (ORD-078); orden de las
  comprobaciones, mensaje único y pruebas de ORD-086; bitácora (ORD-113); encabezado. Ronda 10, autorizada por
  David, sobre estas correcciones.
- 1.0 (2026-12-15): ronda 10, limpia: 0 importantes en los dos revisores. Menores aplicados: pruebas de «actualizar
  precios» parcial y de permisos mixtos con precio manual; fuente de ORD-073 separada entre decidido y confirmado;
  alcance de «al editar» aclarado sin acotarlo (pregunta en la sección 8); residuo del rechazo único por concepto.
  **Aprobada por David (2026-12-15).**
- 1.1 (2026-12-15): decisiones de David, aplicadas por el carril C: al editar una orden, un renglón sin precio toma
  el precio de hoy solo si quien edita puede editar el trabajo, igual que «actualizar precios» (ORD-073; resuelve la
  pregunta de la ronda 10). Confirma tres lecturas del carril B: una orden con precio manual y algún renglón sin
  precio tampoco se aprueba ni avanza (ORD-043); el orden de las comprobaciones al aprobar o avanzar (ORD-045); y
  las siete lecturas numeradas de «actualizar precios» (ORD-086), incluida la de que el portal no la tiene (tabla de
  la sección 2). Lectura nueva del agente, por confirmar: la edición del dentista desde el portal no llena el renglón
  sin precio (ORD-073).
