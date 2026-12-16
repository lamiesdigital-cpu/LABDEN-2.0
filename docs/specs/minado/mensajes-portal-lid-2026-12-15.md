# Minado: MENSAJES de la orden y PORTAL del cliente en LID — 2026-12-15

> Evidencia para que David decida. **No es una SPEC** ni propone cambios de código. Todo lo minado queda **«por
> validar»**: lo que LID hace no es lo que LABDEN 2.0 debe hacer. El sistema se cita como «LID», sin el nombre de su
> cliente. Las reglas que solo tienen sentido para ese cliente van marcadas **«propia del cliente»** y no se proponen
> para 2.0.
>
> **Por qué este informe** (instrucción de David al carril C en el chat del 2026-12-15; no está todavía en un archivo de decisiones): SPEC-MENSAJES y SPEC-PORTAL salen **principalmente de LID** y se
> enriquecen con Web-LABDEN (WL). Para estos dos módulos queda sin efecto la condición anterior de tomar de LID «solo
> buenas prácticas genéricas». Lo de WL está en `mensajes-2026-12-13.md` y `portal-2026-12-13.md`.

## 1. Encabezado

| Fuente | Rama | Commit | Fecha del commit |
|---|---|---|---|
| LID | `dev`, tal como está en la copia local de David | `803d37e` | 2026-12-15 21:18:57 -06:00 |
| LABDEN 2.0 (contrastado) | `origin/dev` | `c43bb3e` | 2026-12-15 |

- **Comandos:** solo lectura desde git (`git show <commit>:<ruta>`, `git ls-tree`, `git grep`), sin checkout, fetch ni
  pull, y sin ejecutar nada de LID. Ningún archivo de LID se cambió.
- **Quién leyó:** tres agentes de búsqueda en solo lectura (uno por módulo y un tercero que completó los archivos de la orden), con las prohibiciones de David en su
  encargo; el carril C comprobó seis citas al azar contra el código (todas coinciden: chat, sesión, cotización,
  lecturas, solicitudes de cambio, retiro de la urgencia).
- **Saltado:** `.env`, respaldos, volcados, semillas y archivos con datos reales (no se abrió ninguno). Tampoco se
  leyeron las pantallas `ChatOrden.jsx` y `NotificationsPanel.jsx`, ni el cuerpo de las pruebas. Del módulo de
  archivos se leyeron las partes citadas en la sección 3.8 (clases, tipos, tamaños, retiro), no el resto.
- **Todo es deducido del código, nada se reprodujo.** «(infiero)» marca lo que sale de comentarios o títulos.

### Convención de rutas
`A/` = `production-board-v2/apps/api/` · `W/` = `production-board-v2/apps/web/src/components/` · `SH/` =
`production-board-v2/shared/` · `D/` = `docs/` de LID · `DIS` = `D/tareas/CAPTURA-PORTAL-ALTA-DISENO.md` · `SPEC-LID`
= `D/specs/SPEC-CAPTURA-ORDEN.md`. Los números de línea son del commit `803d37e`.

### Qué cambió frente al minado anterior de LID (`b6836c7c`, 2026-12-10)
En mensajes sigue igual todo lo de `mensajes-2026-12-13.md` §6 (L01 a L17). Nuevo o precisado: el largo se cuenta por
puntos de código (LID-MEN-015); el portal recibe 403 y el laboratorio 404 ante una orden ajena (LID-MEN-041); el chat
de una clínica depende de que el laboratorio confirme la configuración de su portal (LID-MEN-006); los avisos se
revalidan al listar, contar y marcar (LID-MEN-034); nota interna inicial en el alta (LID-MEN-014). En el portal, el
minado anterior solo tomó 12 patrones genéricos (`portal-2026-12-13.md` §6); este cubre el funcionamiento completo.
`A/src/dominio/tablero-hilo-cliente.js` **no es el chat**: es un hilo de ejecución del tablero; solo coincide el nombre.

## 2. Resumen

| Qué | Cuántos |
|---|---|
| Reglas de mensajes (LID-MEN; 048 a 050 son de archivos) | 50 |
| Reglas del portal (LID-POR) | 60 |
| Huecos de seguridad o de diseño de LID (para no heredar) | 5 en mensajes, 7 en el portal |
| Partes solo de clínicas (ola 2 en 2.0) | sección 5 |
| Propias del cliente (no se proponen) | sección 7 |
| Choques con SPEC aprobadas de 2.0 (van a David) | 13 en la sección 8 (C5, ya decidido, se lista solo para constancia) |

## 3. Mensajes de la orden en LID

### 3.1 Quién escribe y quién lee
| ID | Regla | Origen |
|---|---|---|
| LID-MEN-001 | Un solo hilo por orden, entre el laboratorio y el cliente (dentista independiente o clínica). Cada mensaje es del lado «laboratorio» o del lado «cliente». | `A/migrations/110_captura_mensajes.sql:3-14`; SPEC-LID:260, 1164-1176 |
| LID-MEN-002 | Del lado del laboratorio, **leer y escribir piden el mismo permiso** («leer órdenes», alcance de laboratorio). No hay permiso aparte para escribir; todos los roles lo tienen. | `A/src/dominio/captura-mensajes.js:20`; SPEC-LID:545, 591 |
| LID-MEN-003 | Del lado del cliente: dentista independiente, dentista de clínica, administración de clínica y personal de clínica; necesitan «leer órdenes» de su contexto y que la orden esté dentro de su alcance. | `captura-mensajes.js:8-9, 19-20, 27` |
| LID-MEN-004 | El personal de clínica puede tener alcance por dentista o por sede; se comprueba al leer, escribir y elegir a quién avisar. | `captura-mensajes.js:117-118`; SPEC-LID:565 |
| LID-MEN-005 | Quitar el permiso de leer quita el hilo y la escritura al instante; no se guarda un permiso viejo. | `D/tareas/CAPTURA-S2A-PERMISOS.md:21, 41` |
| LID-MEN-006 | En una orden de clínica, el chat del portal exige que el laboratorio haya confirmado la configuración del portal de esa clínica y que muestre «órdenes»; si no, 409 «configuración pendiente». | `captura-mensajes.js:29-31` |
| LID-MEN-007 | En un presupuesto, quien no puede ver presupuestos recibe 403. | `captura-mensajes.js:32-33` |

### 3.2 Notas internas frente a mensajes
| ID | Regla | Origen |
|---|---|---|
| LID-MEN-008 | **El chat no tiene canal interno.** Lo interno va en las **notas internas**, otra tabla que nunca llega al cliente. Las dos partes ven todo el hilo. | SPEC-LID:398, 591; `A/migrations/022_flujo.sql:307-308` |
| LID-MEN-009 | La nota interna tiene texto de 1 a 4000 caracteres (por puntos de código, recortado), categoría, tipo (aviso, tarea, recordatorio, incidencia), prioridad (baja, normal, alta, crítica) y estado (abierta, resuelta, cancelada, archivada); puede llevar responsable, fecha límite, enlaces y hasta 20 menciones. | `022_flujo.sql:308-326`; `A/migrations/159_captura_correccion_motivo_500.sql:14-17`; `A/src/modulos/tablero-ordenes.js:1118-1124` |
| LID-MEN-010 | Las notas se **editan con control de versión** (si cambió, 409); **no se borran**: terminan archivadas y de ahí no salen. | `tablero-ordenes.js:1155-1170`; `022_flujo.sql:328-338` |
| LID-MEN-011 | Estados de la nota: abierta → resuelta, cancelada o archivada; resuelta o cancelada → archivada; otro cambio, 409. | `tablero-ordenes.js:1171-1186`; `022_flujo.sql:332-334` |
| LID-MEN-012 | Escribir notas pide un permiso de gestión de órdenes, de producción o de calidad; leerlas, uno de lectura de órdenes o de producción. Responsable y menciones deben ser personas activas (si no, 422). Mencionar **no avisa**. | `tablero-ordenes.js:1125, 1135-1139` |
| LID-MEN-013 | En una orden cancelada o entregada no se crean ni se editan notas (409). | `tablero-ordenes.js:201-208, 1144` |
| LID-MEN-014 | Al capturar, el laboratorio puede dejar una nota inicial; el portal no (403). | `A/src/dominio/captura-ordenes.js:128-129, 233-237`; `A/src/modulos/captura-ordenes.js:165` |

### 3.3 Qué lleva un mensaje
| ID | Regla | Origen |
|---|---|---|
| LID-MEN-015 | Texto recortado, no vacío (422), de hasta 2000 **puntos de código** (400), sin truncar. Antes contaba en UTF-16 (cambió con la migración 156). | `captura-mensajes.js:10-15`; `A/migrations/156_captura_chat_escaneo_revision_longitud.sql:21-22` |
| LID-MEN-016 | **Solo texto plano:** sin adjuntos, formato, edición ni borrado. Los archivos de la orden van aparte (visibilidad compartida o interna; el laboratorio reclasifica, retira y restaura con motivo). | `110…sql:3-17`; `A/src/modulos/captura-mensajes.js:38`; `A/src/dominio/captura-adjuntos.js:15, 24-38` |
| LID-MEN-017 | Un mensaje puede **señalar un trabajo** de la misma orden; si es de otra, 422. | `captura-mensajes.js:43`; `110…sql:11` |
| LID-MEN-018 | Los mensajes son **inmutables en la base**: un disparador rechaza cambiarlos o borrarlos. | `110…sql:20` |
| LID-MEN-019 | Autor, nombre, rol y hora los pone la base al guardar (el nombre y el rol quedan **congelados**). | `110…sql:67-86`; `captura-mensajes.js:44-45` |
| LID-MEN-020 | **Envío idempotente** (una llave única por autor y operación) y número consecutivo por orden. | `110…sql:9, 12`; `captura-mensajes.js:46, 62` |
| LID-MEN-021 | **No hay tope de frecuencia** ni de total por orden. | No se encontró |

### 3.4 Estados de la orden
| ID | Regla | Origen |
|---|---|---|
| LID-MEN-022 | Un borrador sin enviar no tiene chat; una orden descartada, tampoco (409). | `captura-mensajes.js:28, 35-36`; `110…sql:72` |
| LID-MEN-023 | Cancelada o entregada: **solo lectura** (409), reforzado por la base; la respuesta dice si se puede escribir. | `captura-mensajes.js:41-42, 80`; `110…sql:71` |
| LID-MEN-024 | Un presupuesto ya publicado sí tiene chat, con la restricción de LID-MEN-007. | `captura-mensajes.js:28-33` |

### 3.5 Leídos y no leídos
| ID | Regla | Origen |
|---|---|---|
| LID-MEN-025 | La lectura es **por persona**, no por lado. | `110…sql:21-26` |
| LID-MEN-026 | Se guarda «hasta qué número leí»: solo avanza, no pasa del último mensaje (422), no se borra. | `captura-mensajes.js:64-73`; `110…sql:28-37` |
| LID-MEN-027 | No leídos = mensajes de **otras personas** posteriores a mi marca; los míos no cuentan (tampoco los de mis compañeros de lado: cuentan como de otras personas). | `captura-mensajes.js:79, 92` |
| LID-MEN-028 | **Leer no marca leído**: se marca con una operación aparte, que la pantalla manda al abrir el hilo. | `captura-mensajes.js:74-81`; `A/src/modulos/captura-mensajes.js:25-29, 43-48`; `W/captura/CapturaChatPanel.jsx:9, 25` |
| LID-MEN-029 | Contador para listas: una consulta de hasta 100 órdenes a la vez, con la misma autorización por orden; omite sin decirlo las que no se pueden abrir; no marca leído. | `A/src/modulos/captura-mensajes.js:30-36`; `captura-mensajes.js:82-97` |
| LID-MEN-030 | El hilo se pide por páginas desde un número (50 por defecto, 200 como máximo). | `A/src/modulos/captura-mensajes.js:26`; `captura-mensajes.js:74-81` |

### 3.6 Avisos
| ID | Regla | Origen |
|---|---|---|
| LID-MEN-031 | Si escribe el cliente: un aviso al personal con el permiso de **revisar órdenes**, sin el autor. | `captura-mensajes.js:51`; `A/src/avisos-catalogo.js:33` |
| LID-MEN-032 | Si escribe el laboratorio: un aviso a **quien envió la orden y quien la pidió** (con usuario y contexto activos), revalidado con la autorización del hilo; uno por persona; no al autor. | `captura-mensajes.js:53-60`; `avisos-catalogo.js:34` |
| LID-MEN-033 | El aviso lleva el folio y el nombre de quien escribió; **nunca** el texto ni el paciente. **Uno por mensaje**, sin agrupar. | `captura-mensajes.js:50-51, 58` |
| LID-MEN-034 | Cada aviso al cliente queda ligado a su contexto; al listar, contar o marcar se revalida hoy el contexto, el permiso y el alcance. | `110…sql:38-62`; `captura-mensajes.js:98-119`; `A/src/modulos/avisos.js:22-24` |
| LID-MEN-035 | Canal: **solo dentro del sistema**. El correo existe como preferencia, apagado de fábrica; no hay push. | `avisos-catalogo.js:3, 134-139`; `A/src/comun.js:224-236` |
| LID-MEN-036 | El aviso se marca leído por persona. | `comun.js:246-262`; `avisos.js:25-29` |
| LID-MEN-037 | Sin permisos de laboratorio, la lista de avisos solo abre con un contexto de cliente activo que pueda leer órdenes. | `avisos.js:41-42`; `captura-mensajes.js:120` |

### 3.7 Aislamiento, bitácora y eventos
| ID | Regla | Origen |
|---|---|---|
| LID-MEN-038 | El laboratorio sale de la sesión y se compara con la configuración del servidor; toda consulta filtra por laboratorio. | `captura-mensajes.js:16-17, 21-24` |
| LID-MEN-039 | Seguridad por filas en mensajes, lecturas, contextos de aviso y notas, por laboratorio, en lectura y escritura; activada **sin forzar** para el dueño; el rol de la aplicación no es superusuario; una prueba falla si una tabla de órdenes queda sin ella. | `A/migrations/245_rls_etapa2_captura_ordenes.sql:1-8, 69, 78-80` |
| LID-MEN-040 | Permisos mínimos de la base: mensajes, solo leer e insertar; lecturas, cambiar solo tres columnas; notas, cambiar solo las columnas editables. | `110…sql:63-65`; `A/src/privilegios/110_captura_mensajes.js:2`; `022_flujo.sql:360` |
| LID-MEN-041 | Orden ajena o inexistente: el **portal recibe 403** y el laboratorio 404. | `captura-mensajes.js:25, 27` |
| LID-MEN-042 | La autorización se comprueba **antes** de validar el cuerpo de la petición. | `A/src/modulos/captura-mensajes.js:9-23` |
| LID-MEN-043 | El contexto del cliente viaja en la petición, pero se valida contra el usuario de la sesión y la base lo vuelve a revisar. | `captura-mensajes.js:18, 44-45`; `110…sql:76-79` |
| LID-MEN-044 | Cada mensaje deja un evento de la orden y una entrada de bitácora, **sin el texto**. | `captura-mensajes.js:48-50`; SPEC-LID:1182 |
| LID-MEN-045 | Marcar leído no deja evento ni bitácora. | `captura-mensajes.js:64-73` |
| LID-MEN-046 | La nota interna deja evento al crearla, **con los primeros 200 caracteres de su texto**, y al cambiar de estado; editarla no deja evento. | `tablero-ordenes.js:1150, 1184`; `captura-ordenes.js:236` |
| LID-MEN-047 | Cada evento lleva una «audiencia del portal» que pone la base; por omisión, ninguna; el historial del portal solo muestra los eventos marcados para el cliente. (Infiero que mensajes y notas quedan sin audiencia; no lo confirmé.) | `A/migrations/170_captura_historia_contextual.sql:2-4, 20-27`; `A/src/dominio/captura-historia.js:43-49` |

No se encontraron mensajes automáticos del sistema dentro del chat.

### 3.8 Archivos de la orden (lo que toca a mensajes y portal)
Leído por un tercer agente de búsqueda; el carril comprobó las tres citas de abajo contra el código.
| ID | Regla | Origen |
|---|---|---|
| LID-MEN-048 | Cada archivo de la orden tiene una clase: **compartida** (la ve el portal), **comercial** (el portal la ve solo si ve importes; el laboratorio, solo con permiso de economía), **interna** (nunca sale al portal) y una clase histórica. El portal sube solo compartida o comercial. | `A/migrations/113_captura_adjuntos.sql:2-4`; `A/src/modulos/archivos.js:110-118` |
| LID-MEN-049 | Tipos admitidos, comprobados por la firma del contenido: PNG, JPEG, WebP, PDF, STL, PLY y **DICOM**; el tamaño máximo es **por tipo y configurable** (de 1 a 70 MiB; sin valor, 409); el máximo de archivos por orden también es configurable. | `A/src/dominio/archivos.js:22-32`; `A/src/ajustes/base.js:102-106` |
| LID-MEN-050 | Reclasificar es solo del laboratorio; el cliente retira o restaura **solo lo suyo** y **solo antes de que el laboratorio acepte**; todo con motivo de 1 a 500; orden cerrada, 409. | `SH/captura-adjuntos.mjs:16-28` |

## 4. Portal del cliente en LID

### 4.1 Entrada y sesión
| ID | Regla | Origen |
|---|---|---|
| LID-POR-001 | El laboratorio da de alta a cada usuario del portal **con una invitación** que fija cliente, rol del portal y alcance. | DIS:7, 21-22; `A/migrations/173_captura_usuarios_portal.sql:43-73` |
| LID-POR-002 | Cuatro roles: administrador de clínica, dentista de clínica, personal de clínica y **dentista independiente** (que no tiene personal). | DIS:8; `173…sql:50` |
| LID-POR-003 | La invitación es de un solo uso y vence a las 72 horas; el código se muestra una vez y **se entrega a mano, sin correo**; la base guarda solo su huella. | `A/src/oidc.js:262-298`; `W/configuracion/PortalUsuarios.jsx:48, 71` |
| LID-POR-004 | La cuenta vive en un proveedor de identidad externo; LID no guarda contraseñas ni tiene recuperación propia (infiero que la da el proveedor). | `oidc.js:203-229, 259-298` |
| LID-POR-005 | Al aceptar, el contexto del cliente nace en la misma operación, revalidando cliente, vínculo y alcance; si algo falla, nada cambia y la invitación sigue pendiente. | `173…sql:81-113`; DIS:22 |
| LID-POR-006 | Si la cuenta ya está vinculada, la invitación no se consume; una sola cuenta de portal por persona. | `oidc.js:215-217`; `173…sql:95` |
| LID-POR-007 | Una cuenta del portal **nunca recibe roles ni permisos internos** por ninguna vía. | `173…sql:188-195` |
| LID-POR-008 | Ciclo: activo ↔ suspendido, y baja sin vuelta; cada paso pide motivo; nadie cambia su propia cuenta; suspender o dar de baja corta sus sesiones; la baja conserva la historia. | `173…sql:138-143`; `A/src/modulos/captura-usuarios-portal.js:11-12, 50-59`; DIS:23 |
| LID-POR-009 | Una cuenta con todos sus contextos suspendidos no abre sesión. | `oidc.js:230-240` |
| LID-POR-010 | **La sesión no vence** por tiempo ni por inactividad (decisión del dueño de LID); dura mientras el navegador siga abierto. | `oidc.js:5, 243-247` |
| LID-POR-011 | Toda escritura exige protección contra peticiones falsificadas y una **llave de repetición**: repetirla devuelve el mismo resultado. | `A/src/comun.js:17, 90, 102` |
| LID-POR-012 | Solo la administración de accesos del laboratorio lista y administra las cuentas del portal; Recepción no. | `captura-usuarios-portal.js:37-38`; DIS:45 |

### 4.2 Aislamiento y permisos
| ID | Regla | Origen |
|---|---|---|
| LID-POR-013 | La autoridad se **lee de la base en cada petición** (sesión, contexto activo, cliente activo, vínculo con el dentista activo); nunca del navegador. Sin eso, 403. | `A/src/customer-access.js:13-45` |
| LID-POR-014 | El laboratorio sale de la configuración del servidor; el cliente, del contexto del usuario. Si la petición trae otro cliente, 403. | `customer-access.js:109-118`; `captura-usuarios-portal.js:21` |
| LID-POR-015 | El independiente (y el administrador de clínica) ve **todas las órdenes de su cliente**; el filtro se aplica antes de paginar. | `customer-access.js:79-93`; DIS:8 |
| LID-POR-016 | Orden ajena e inexistente responden igual dentro de cada operación, pero **no con el mismo código**: la lectura de órdenes da 404; archivos, pruebas y cancelación del portal dan 403. | `A/src/dominio/captura-ordenes.js:51-54`; `A/src/dominio/captura-archivos.js:21-23` |
| LID-POR-017 | Permisos cerrados del portal: crear y leer órdenes, para todos; **ver importes**, el administrador de clínica y el independiente. | DIS:22; `A/src/order-access.js:35-37` |
| LID-POR-018 | Sin el permiso de importes, el servidor no manda importes. | `customer-access.js:6-9, 31-34`; `A/src/modulos/captura-clientes.js:36-43` |
| LID-POR-019 | El laboratorio fija por cliente **qué secciones ve el portal** (órdenes, estado de cuenta, historial, tipos de trabajo, alertas); «órdenes» no se puede quitar; sin configuración confirmada, el portal dice que el laboratorio aún no termina de configurarlo. | `captura-clientes.js:91, 95-96`; `captura-archivos.js:25-27` |

### 4.3 Qué ve el cliente
| ID | Regla | Origen |
|---|---|---|
| LID-POR-020 | Sus órdenes, estados e historial. Un borrador (o una orden descartada) solo lo ve quien lo capturó. | `captura-archivos.js:24`; `captura-ordenes.js:54` |
| LID-POR-021 | **Estado de cuenta:** saldo, vencido y saldo en revisión; detalle por orden (importe, pagos, notas de crédito, saldo); últimos 50 pagos. El independiente siempre lo tiene. | `captura-clientes.js:34-64`; `W/captura/CuentaPortalCaptura.jsx` |
| LID-POR-022 | El saldo de una orden cancelada que el laboratorio aún revisa sale «en revisión», nunca como vencido. | `W/dentistas/PortalClinica.jsx:113-114` |
| LID-POR-023 | Resumen por **tipos de trabajo**, sin las canceladas; solo si la sección está activada. | `A/test-erp/dentistas-portal-tipos.test.js:31`; `PortalClinica.jsx:124` |
| LID-POR-024 | Estados que ve el cliente: «Por aceptar», «Devuelta», «Aceptada», «Correcciones solicitadas por el laboratorio», más avisos de trabajos listos o entregados. | `PortalClinica.jsx:25-27, 162-197` |
| LID-POR-025 | Notas internas y alertas comerciales **nunca** salen al portal. | `A/src/modulos/dentistas.js:747` |

### 4.4 Qué hace y qué pide el cliente
| ID | Regla | Origen |
|---|---|---|
| LID-POR-026 | Al crear una orden, el dentista debe estar vinculado, activo y con **un solo cliente activo** en el laboratorio (si tiene dos, se rechaza en lugar de elegir). | `customer-access.js:119-141, 95-103` |
| LID-POR-027 | En una clínica, su política dice quién crea (solo dentistas, solo la clínica o ambos). | `A/src/dominio/captura-actores.js:5-13` |
| LID-POR-028 | El independiente solo usa el portal si el laboratorio lo enciende; si no, 422 con texto fijo, y tampoco se le invita. | `customer-access.js:10-11, 131-135`; `173…sql:55` |
| LID-POR-029 | **Borrador → enviar.** El cliente no fija prioridad ni nota interna (403). Enviar exige los datos obligatorios y al menos un elemento, y revisa duplicados. | `captura-ordenes.js:164-165, 185-191` (módulo) |
| LID-POR-030 | **Cotización previa** (solo quien ve importes): una vista previa que no crea orden ni folio y devuelve una referencia opaca ligada a la sesión, el cliente, el dentista y el contenido, con vigencia. | `A/src/modulos/captura-portal-cotizacion.js:12-21`; `A/src/dominio/captura-portal-cotizacion.js:11-27` |
| LID-POR-031 | Al guardar o enviar se revalida: si cambió el contenido o un precio, 409 con la lista «antes → ahora»; el cliente revisa y vuelve a aceptar. Se guarda lo aceptado. | `captura-portal-cotizacion.js:28-45, 53-55` (dominio) |
| LID-POR-032 | Quien no ve importes crea y envía sin cotización; si manda una referencia, 403. | `captura-portal-cotizacion.js:49-50`; `captura-ordenes.js:190` (módulo) |
| LID-POR-033 | Renglones sin precio: la pantalla dice que el laboratorio los completará antes de aceptar la orden. | `W/captura/VistaCostoPortal.jsx:10` |
| LID-POR-034 | Una orden **devuelta** se puede reenviar con cotización nueva y conserva su folio. | `A/test-erp/captura-portal-reenvio.test.js:49` |
| LID-POR-035 | Editar (antes de que el laboratorio acepte) exige, a quien ve importes, vista previa y aceptación del precio final, ligada a la versión de la orden. | `A/src/dominio/captura-edicion-portal.js:7-37`; `A/src/modulos/captura-edicion-portal.js:12-16` |
| LID-POR-036 | **Orden ya aceptada: no se edita; se pide el cambio con una solicitud.** Los archivos nuevos solo se ligan a una solicitud abierta propia. | `captura-archivos.js:35-39` |
| LID-POR-037 | **Solicitud de cambio o de cancelación:** solo sobre una orden aceptada, no cancelada ni entregada; pide motivo y la versión vista (409 si cambió); no hay solicitud de cancelación si ya se terminó; solo quien la pidió la retira. | `A/src/dominio/captura-solicitudes-cambio.js:39-48, 54`; `A/src/modulos/captura-solicitudes-cambio.js:13` |
| LID-POR-038 | Con una solicitud abierta, el laboratorio no puede aceptar ni incorporar la orden. | `captura-solicitudes-cambio.js:8-10` |
| LID-POR-039 | **Cancelación directa** solo antes de que el laboratorio acepte; motivo de catálogo y texto de 1 a 500. | `SH/captura-cancelacion.mjs:3-9, 18-21`; `A/src/dominio/captura-cancelacion.js:6, 13-17` |
| LID-POR-040 | Reabrir, descancelar y anular una devolución son solo del laboratorio. | `captura-cancelacion.mjs:3`; `captura-cancelacion.js:37-47` |
| LID-POR-041 | **Pruebas:** solo el dentista dueño aprueba o pide ajuste (con nota); el portal cancela una prueba solo antes de la aceptación. | `A/src/dominio/captura-pruebas.js:74, 76-77` |
| LID-POR-042 | El laboratorio responde una prueba «en nombre del dentista», con el canal por el que lo supo, **solo si el dentista no tiene portal activo**. | `captura-pruebas.js:79-84` |
| LID-POR-043 | **Enlaces de escaneo:** el cliente los agrega y retira; la dirección se valida (no se visita); cada acción deja evento y bitácora. | `captura-archivos.js:7-10, 57-70` |
| LID-POR-044 | Un presupuesto se convierte en orden «tal cual» o con una propuesta editada; la conversión no se duplica al reintentar. | `W/captura/ConversionPortalPanel.jsx:20, 38-48` |
| LID-POR-045 | Un pedido solo digital registra su recepción al enviarse; con algún elemento físico, no. | `A/test-erp/captura-s42-portal-recepcion.test.js:33, 43` |

### 4.5 Qué revisa el laboratorio
| ID | Regla | Origen |
|---|---|---|
| LID-POR-046 | La orden enviada queda **por aceptar**; el laboratorio la **acepta, la devuelve o pide correcciones**. El cliente no aprueba su propia orden. | `PortalClinica.jsx:25`; `A/src/dominio/captura-avisos-cambio.js:26` |
| LID-POR-047 | Las solicitudes las resuelve solo el personal con «revisar órdenes», nunca el portal; aplicar un cambio crea versión nueva de la orden. | `captura-solicitudes-cambio.js:11-14, 56-65` |
| LID-POR-048 | (Clínica) El administrador de clínica **solo solicita** el alta de su personal; el laboratorio decide. | `captura-usuarios-portal.js:60-75`; `173…sql:21, 31, 167-172`; `W/captura/SolicitudAltaPortal.jsx:24` |
| LID-POR-049 | (Clínica) La clínica lee solo sus solicitudes; otra clínica, 403. | `captura-usuarios-portal.js:76-97` |
| LID-POR-050 | La configuración del portal de un cliente la guarda el laboratorio con motivo y control de versión; queda en la bitácora. | `captura-clientes.js:89-102`; `dentistas.js:979-997` |

### 4.6 Avisos
| ID | Regla | Origen |
|---|---|---|
| LID-POR-051 | Cada aviso se **revalida contra el acceso actual** de quien lo recibe; si lo perdió, no sale. Uno por persona. | `captura-avisos-cambio.js:40-48`; `A/src/dominio/captura-cancelacion-avisos.js:7-9` |
| LID-POR-052 | Avisos al cliente: pedido aceptado, orden actualizada, cotización actualizada, cambio de fecha comprometida, trabajo cancelado, orden cancelada. | `captura-avisos-cambio.js:20-24, 36-46` |
| LID-POR-053 | El aviso de cotización lleva importes solo a quien puede verlos; el de cancelación, nunca paciente ni importe. | `captura-avisos-cambio.js:44`; `A/test-erp/captura-cancelacion-avisos.test.js:37` |
| LID-POR-054 | Avisos al laboratorio: solicitud abierta, orden actualizada o cancelada por el cliente, respuesta de prueba; a quien revisa o gestiona órdenes, menos a quien actuó. | `captura-solicitudes-cambio.js:36`; `captura-avisos-cambio.js:12`; `captura-cancelacion-avisos.js:6`; `captura-pruebas.js:92` |
| LID-POR-055 | El resultado de una solicitud (aplicada, rechazada, retirada) se avisa solo a quien la pidió, con texto genérico; si perdió el acceso, no se manda. | `A/src/dominio/captura-solicitudes-avisos.js:4-12` |
| LID-POR-056 | Al enviar una prueba se avisa al dentista dueño. | `captura-pruebas.js:89-91` |

### 4.7 Topes y bitácora
| ID | Regla | Origen |
|---|---|---|
| LID-POR-057 | Topes: listas de 100 o 200 filas, búsqueda de dentistas de 50, motivos de 1 a 500 caracteres. | `captura-usuarios-portal.js:28-29, 91, 95`; `A/src/modulos/captura-solicitudes-cambio.js:13`; `oidc.js:278` |
| LID-POR-058 | Cada acción deja evento en la orden y bitácora (quién, qué, motivo); los cambios de cuenta del portal quedan con motivo. | `captura-solicitudes-cambio.js:34-35`; `A/test-erp/captura-usuarios-portal.test.js:155` |
| LID-POR-059 | Los errores de la base se traducen a códigos controlados; nunca se muestra la consulta. | `captura-usuarios-portal.js:13-18`; `captura-clientes.js:12` |
| LID-POR-060 | **Propia del cliente:** la urgencia se retiró por completo (2026-12-06); queda una prioridad que el cliente no fija. | `A/migrations/257_retiro_urgencia.sql:1-8` |

**No se encontró:** recuperación de cuenta propia, tope de intentos propio, seguridad por filas en las migraciones del
portal leídas (173 y 130), nada más: la subida de archivos desde el portal sí existe y está en la sección 3.8 y en C10.

## 5. Partes solo de clínicas con su personal (en 2.0, ola 2; la ola 1a es el dentista independiente)
- Roles de administración, dentista y personal de clínica, con su alcance por dentista o sede (LID-MEN-003, 004;
  LID-POR-002, 015, 017, 027, 041). `173…sql:62-73`; `captura-actores.js:14-17`; `customer-access.js:35-36`.
- Sucursales y dentista asignado a sucursal: `captura-clientes.js:65-68, 104-121`.
- Política de la clínica (quién crea, quién aprueba cargos, visibilidad, responsable financiero): `dentistas.js:356-357,
  858, 967`.
- Casilla «mis dentistas ven los precios»: `customer-access.js:6-9`; `captura-clientes.js:36-43`.
- Solicitud de alta de personal (LID-POR-048, 049).
- Chat y portal condicionados a la configuración confirmada de la clínica (LID-MEN-006; LID-POR-019 en lo que es de
  clínica); avisos a varias personas de la clínica (LID-MEN-032; aviso de «pedido aceptado»,
  `captura-avisos-cambio.js:43`).

## 6. Errores o huecos de LID (para no heredar)
Deducidos del código, ninguno reproducido. Gravedad estimada por el agente.

**Mensajes**
- **HL-MEN-1 (media).** Escribir al cliente pide lo mismo que leer (LID-MEN-002). *Caso:* una persona de solo
  consulta del laboratorio escribe al dentista en nombre del laboratorio, y nada lo distingue. En LID es decisión de
  su dueño (SPEC-LID:545); en 2.0 se decide si escribir lleva permiso propio (LID sí declara un permiso, el mismo que leer).
- **HL-MEN-2 (baja).** El portal recibe 403 y el laboratorio 404 ante una orden ajena (LID-MEN-041). *Caso:* no
  filtra datos (ajena e inexistente dan lo mismo dentro del portal), pero 2.0 exige 404 para el recurso ajeno
  (`AGENTS.md` §4, GEN-004).
- **HL-MEN-3 (media).** La nota interna copia sus primeros 200 caracteres al evento de la orden (LID-MEN-046). *Caso:*
  una nota con un dato clínico queda duplicada en otra tabla; si un evento así llegara a tener audiencia del portal, el
  cliente lo leería. No se confirmó la audiencia (LID-MEN-047).
- **HL-MEN-4 (alta para 2.0, no para LID).** Seguridad por filas sin forzar para el dueño de las tablas
  (LID-MEN-039). *Caso:* un script que corra con el rol dueño lee mensajes de todos los laboratorios. LID tiene un solo
  laboratorio; 2.0 es multi-cliente y su regla pide forzarla (`AGENTS.md` §4).
- **HL-MEN-5 (media).** Sin tope de frecuencia ni de tamaño del hilo, y un aviso por mensaje (LID-MEN-021, 033).
  *Caso:* un cliente (o quien robe su cuenta) manda mensajes en bucle: llena el hilo y la campanita del laboratorio.

**Portal**
- **HL-POR-1 (alta).** La sesión no vence nunca (LID-POR-010). *Caso:* un dentista entra desde una computadora
  compartida o robada y deja el navegador abierto: acceso sin plazo a pacientes e importes. En LID es decisión de su
  dueño; en 2.0 rigen los límites de sesión de ACC.
- **HL-POR-2 (media).** El documento de diseño exige segundo factor a quien ve importes y el código no lo pide a nadie
  (DIS:26, 40 frente a `oidc.js:243-245`). *Caso:* con la contraseña robada de quien ve importes se entra sin segundo
  factor, aunque el documento prometa lo contrario.
- **HL-POR-3 (baja).** 403 y 404 mezclados según la operación (LID-POR-016). 2.0 pide 404 siempre para lo ajeno.
- **HL-POR-4 (alta para 2.0).** En las migraciones del portal leídas no hay seguridad por filas: el aislamiento es solo
  del código. Sin efecto en LID (un laboratorio); en 2.0 no se hereda (GEN-100).
- **HL-POR-5 (media).** El código de invitación se entrega a mano (LID-POR-003). *Caso:* el código se pega en un chat
  inseguro y otra persona crea la cuenta antes que el dentista; no vi que se compare el correo invitado con la
  identidad que acepta (infiero). En 2.0 la invitación es personal: solo la acepta la cuenta con ese correo (ACC-050).
- **HL-POR-6 (baja).** No se vio un tope de intentos al canjear la invitación (`oidc.js:281-290`; infiero). *Caso:*
  adivinar códigos; poco probable por su tamaño, pero sin acotar.
- **HL-POR-7 (baja).** Texto de pantalla desactualizado: dice que no hay acceso externo para clínicas
  (`PortalClinica.jsx:31, 61`), falso desde la migración 173.

## 7. Propias del cliente de LID (no se proponen para 2.0)
- Retiro total de la urgencia (LID-POR-060).
- Listas cerradas de categorías y tipos de nota interna, sus enlaces a partidas, estaciones, incidencias, logística e
  inventario, y los permisos de producción y calidad para escribirlas (`022_flujo.sql:311-312`;
  `tablero-ordenes.js:1122, 1125`).
- Sucursal exigida siempre que la clínica tenga alguna activa (`customer-access.js:96`).
- La casilla de precios para dentistas que además abre el estado de cuenta al personal (`captura-clientes.js:36-38`).
- Textos y reglas fijas de su propia SPEC (`customer-access.js:11`; `captura-clientes.js:14-16, 95-96`).
- Catálogos de motivos de cancelación y de canales de contacto (`captura-cancelacion.js:11-17`;
  `captura-pruebas.js:79-80`).
- Texto «no requiere aprobación de la clínica» en el aviso de cotización y el formato de importes
  (`captura-avisos-cambio.js:21-22, 45`).
- Avisos de aprobación de la clínica retirados (`avisos.js:20-21`).

## 8. Choques con SPEC aprobadas de 2.0 (no se resuelven aquí: van a David)
| # | Tema | SPEC aprobada de 2.0 | LID |
|---|---|---|---|
| C1 | Estados de la orden pedida desde el portal | ORD-003 y ORD-040: nace **En revisión**; solo los estados de la tabla; no hay retroceso (ORD-044) | Borrador → enviar → «por aceptar»; el laboratorio **devuelve** o **pide correcciones** y el cliente reenvía con el mismo folio (LID-POR-029, 034, 046) |
| C2 | Cambiar una orden ya aprobada | ORD-064 (D-ORD-23): el dentista no cambia nada después de aprobada | No se edita, pero el cliente **pide el cambio o la cancelación** con una solicitud que el laboratorio resuelve (LID-POR-036 a 038, 047) |
| C3 | Precio que ve el dentista al pedir | ORD-070 a ORD-074: el importe lo calcula el servidor; el dentista lo ve en sus órdenes (ORD-079) | **Cotización previa** que el cliente acepta; si cambia, 409 con «antes → ahora» (LID-POR-030 a 032, 035) |
| C4 | Notas internas | ORD-066: un **texto** de la orden que solo ve el personal | Una **tabla de notas** con autor, tipo, prioridad, estado, responsable y menciones (LID-MEN-008 a 014) |
| C5 | Quién administra los usuarios del portal | **Ya decidido:** ACC-073 (D-ACC-6) y GEN-050: «gestionar clientes del portal», que puede venir en Recepción. Se lista solo para que conste que se vio | Solo la administración de accesos; Recepción no (LID-POR-012) |
| C6 | Cómo llega la invitación | ACC-050 y ACC-070: por correo, personal (solo la acepta la cuenta con ese correo) | Código que se entrega a mano (LID-POR-003) |
| C7 | Vida de la sesión | Límite de sesión de la plataforma y del laboratorio (LAB-020; SPEC-ACCESO) | No vence (LID-POR-010) |
| C8 | Respuesta ante lo ajeno | GEN-004 y `AGENTS.md` §4: 404 idéntico | En el portal: 403 en mensajes, archivos, pruebas y cancelación; 404 en la lectura de órdenes (LID-MEN-041, LID-POR-016) |
| C9 | Urgencia | ORD-077 (D-ORD-14, en la SPEC aprobada): existe, con porcentaje | Retirada (propia del cliente, LID-POR-060) |
| C10 | Archivos del dentista después de aprobada | ORD-141 y ARC-R04: el dentista sube mientras la orden no esté Entregada ni Cancelada (por ejemplo, fotos para una prueba) | Después de aceptada, el portal solo sube ligado a una solicitud de cambio abierta propia (`A/src/dominio/captura-archivos.js:35-39`) |
| C11 | Rechazo de un campo que el portal no puede mandar | ORD-062: 422 con el nombre del campo | 403 (LID-POR-029) |
| C12 | Tipos y tamaños de archivo | ARC-010 a ARC-013 (D-ARC-02): sin DICOM; modelos 3D hasta 80 MiB, imágenes y PDF 10 MiB, fijos | Admite DICOM; máximo configurable de 1 a 70 MiB (LID-MEN-049) |
| C13 | Clases de visibilidad de un archivo | ARC-040 (D-ARC-07): compartido o interno | Además «comercial», ligada a ver importes (LID-MEN-048) |

C1, C2, C9 y C10 se apoyan en requisitos que en la SPEC de ORD llevan la marca «Propuesta (D-ORD-n)»: David aprobó esa SPEC
el 2026-12-15 con sus recomendaciones (D-ORD-04, D-ORD-14, D-ORD-23, D-ORD-28), así que hoy rigen como decididos.

**No son choques, son temas que fija SPEC-MENSAJES:** los canales del aviso de mensaje (LID solo avisa dentro del
sistema, LID-MEN-035; NOT ofrece correo con folio, D-NOT-03, y push en la ola 1b, NOT-040) y si se avisa una vez
por mensaje o se agrupa (LID-MEN-033; NOT-014 y NOT-032 lo dejan a MEN).

## 9. Lo que LID tiene y WL no (para decidir ola 1a o después)
- Lectura por persona con «hasta dónde leí», y leer separado de marcar (WL: por lado y al abrir la orden, R4 de
  `mensajes-2026-12-13.md`).
- Mensajes inmutables por la base, con nombre y rol congelados, idempotentes y con su laboratorio (WL: R3, R12, R13).
- Señalar un trabajo concreto desde el mensaje (LID-MEN-017).
- Notas internas como registro con autor y estado (C4).
- Aviso al laboratorio por permiso de revisar órdenes y al cliente por quien envió o pidió la orden (WL: R6).
- Cotización previa y aceptación del precio (C3); solicitudes de cambio y cancelación después de aprobada (C2);
  devolver la orden al cliente (C1).
- Secciones del portal configurables por cliente (LID-POR-019) y estado de cuenta en el portal (LID-POR-021; WL
  muestra pagos y saldos por orden, `portal-2026-12-13.md` MIN-POR-029, 030).
- Resumen por tipos de trabajo (LID-POR-023) y recepción automática de pedidos solo digitales (LID-POR-045).

## 10. Lo que WL tiene y LID no (no se descarta en silencio: va a David en cada SPEC)
- Avisos de mensaje por correo y push (WL manda push, no correo; `mensajes-2026-12-13.md` MIN-MEN-025).
- «Marcar como no leído» (MIN-MEN-020).
- Calendario de disponibilidad compartido con el dentista (MIN-POR-011).
- Estación actual visible para el dentista (MIN-POR-012).
- Archivar órdenes desde el portal (MIN-POR-027; en 2.0 D-ORD-21 ya decidió que no hay archivar).
- Varios laboratorios por dentista en una cuenta (en WL a medias, MIN-POR-036; en 2.0 ya decidido por GEN-006).

## 11. Dudas y pendiente de minar
- Qué audiencia del portal tienen los eventos de mensaje y de nota (LID-MEN-047).
- El resto del módulo de archivos (más allá de lo citado en la sección 3.8).
- Aceptación por trabajo (migraciones 166, 168 y 184): solo se leyeron encabezados.
- Las pantallas del chat y de avisos, y el cuerpo de las pruebas.
