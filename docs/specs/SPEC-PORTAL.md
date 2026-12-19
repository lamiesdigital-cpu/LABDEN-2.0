# SPEC — Módulo Portal del cliente (prefijo POR)

- **Versión:** 0.3 (**aprobada por David el 2026-12-18**; escrita por el carril C) · **Fecha:** 2026-12-18 · **Depende de:** ACC
  (invitación, sesión, cuenta), ORD (las órdenes del dentista), CLI (su ficha), CAT (su catálogo), ARC (sus archivos),
  MEN (sus mensajes) y NOT (sus avisos). Usa también COB (pagos, ola 1b) y PRO (ola 1b), que hoy son borradores del
  carril B.
- **Fuentes:**
  - **Base: LID.** Minado `docs/specs/minado/mensajes-portal-lid-2026-12-15.md`, LID `dev` `803d37e`. Los códigos
    `LID-POR-nnn`, `HL-POR-n` y `Cn` remiten a ese informe. Por instrucción de David (chat del 2026-12-15, con su visto
    bueno del 2026-12-18), POR sale principalmente de cómo funciona LID.
  - **Complemento: Web-LABDEN (WL).** Minado `docs/specs/minado/portal-2026-12-13.md`, WL `origin/main` `4c0a32d`.
    Los códigos `MIN-POR-nnn` y `R n` remiten a ese informe.
  - SPEC aprobadas, tal como están hoy en `dev`: SPEC general (GEN-003, GEN-004, GEN-006, GEN-007, GEN-014, GEN-022,
    GEN-024 a GEN-029, GEN-031, GEN-037, GEN-038, GEN-041, GEN-100, GEN-102, GEN-130, GEN-131, GEN-203, GEN-205); ACC
    (ACC-001, ACC-004, ACC-005, ACC-040, ACC-050 a ACC-053, ACC-070 a ACC-073, ACC-R05); LAB (LAB-R05, LAB-012,
    LAB-020 a LAB-022, LAB-030); CLI (CLI-020 a CLI-028); CAT (CAT-025); ORD (sección 2, ORD-003, ORD-008, ORD-010,
    ORD-013, ORD-040, ORD-044, ORD-051, ORD-062, ORD-064, ORD-070 a ORD-079, ORD-100 a ORD-104, ORD-112, ORD-125,
    ORD-126, ORD-133, ORD-140 a ORD-142); ARC (ARC-R04, ARC-010 a ARC-014, ARC-040, ARC-041); NOT (NOT-005, NOT-006,
    D-NOT-03, D-NOT-04); MEN (borrador del carril C, `SPEC-MENSAJES.md`).
  - Borradores del carril B, leídos solo como referencia desde sus ramas: SPEC-PRODUCCION (D-PRO-09, PRO-071,
    PRO-087) y SPEC-COBRANZA (COB-070, COB-072, D-COB-09). Citarlos no los vuelve decididos.
  - `docs/LISTA-ARRANQUE.md`, fila 1 (el código de error lo fija POR).
- **Convenciones:** las mismas de SPEC-MENSAJES: «Decidido» (ya lo decidió David en otra SPEC, que se cita),
  «Propuesta» (David lo decide al aprobar), «Propuesta (D-POR-n)» (va al paquete), «Lectura por confirmar» y
  «Pendiente». Lo minado es evidencia por validar.

**Estado de los requisitos.** **Aprobada por David el 2026-12-18.** Con la aprobación, lo marcado «Propuesta» queda
decidido; el paquete D-POR quedó decidido con las opciones que eligió (sección 8.1) y las lecturas de 8.5 quedaron
confirmadas. Las tres dudas de 8.3 llevan la opción más segura, **por confirmar**. Lo que una decisión cambia en otra
SPEC lo aplica la sesión principal o el carril que la tiene (sección 9); hasta entonces, esa SPEC manda en lo suyo. Casi
todo lo que el dentista puede hacer ya lo
fijó otra SPEC: POR lo reúne, lo cita y cierra lo que falta. **«Decidido» en una fila vale solo para la parte que
la decisión citada dice**; lo que en su SPEC sigue «por validar», «lectura por confirmar» o en borrador se marca así
aquí también, y no se construye hasta confirmarse.

## 1. Objetivo
El portal es la parte del sistema que usa el **cliente del laboratorio**. En la ola 1a ese cliente es el **dentista
independiente** (GEN-007, GEN-024): entra con su cuenta, ve sus órdenes y lo que le toca de ellas, pide trabajos,
contesta pruebas, sube archivos y escribe al laboratorio.

**Qué entra en la ola 1a:** entrada y sesión (3.1), aislamiento (3.2), qué ve (3.3), qué hace (3.4), avisos (3.5) y
topes y errores (3.6).

**Qué no entra en la ola 1a** (3.7): todo lo de las clínicas con su personal (ola 2, CLN), pagos y saldos (ola 1b,
COB), el calendario de disponibilidad (ola 1b, PRO), el push (ola 1b) y lo que la sección 8.4 deja para después.

**Qué corrige de LID y de WL** (no se hereda): la sesión que nunca vence (HL-POR-1); el segundo factor prometido y no
construido (HL-POR-2); el 403 ante lo ajeno (HL-POR-3); el aislamiento solo en el código (HL-POR-4); la invitación
entregada a mano (HL-POR-5) y sin tope de intentos (HL-POR-6); los textos que prometen lo que no hay (HL-POR-7, y en WL
el selector de laboratorios que no funciona); el laboratorio que fija la contraseña del dentista (WL R3); el dentista
que cambia una orden aprobada (WL R1); cerrar sesión que no cierra (WL R2); la cancelación que no avisa al laboratorio
(WL R4); los avisos que siguen llegando a quien se dio de baja (WL R5); los archivos borrados en órdenes en producción
(WL R6); el catálogo con precios base (WL R8).

## 2. Usuarios y permisos
| ID | Rol | Puede | No puede |
|---|---|---|---|
| POR-R01 | Dentista independiente con usuario del portal **activo**, ligado a su ficha (CLI-020, CLI-021) | Lo de las secciones 3.3 y 3.4, solo en el laboratorio de su sesión y solo sobre su ficha. | Recibir permisos internos (ACC-071, GEN-029). Ver otra ficha u otro laboratorio (404). Ver notas internas (GEN-022). |
| POR-R02 | Personal con «gestionar clientes del portal» (GEN-050) | Invitar, suspender, reactivar y dar de baja usuarios del portal (ACC-070, ACC-073; CLI-R05). **Decidido.** | Lo que ACC y CLI le niegan (ACC-071, CLI-028). |
| POR-R03 | Usuarios de clínica (administración, dentista, personal) | **Ola 2, con CLN** (GEN-025 a GEN-029). | Nada en la ola 1a. |
| POR-R04 | Operador de la plataforma | Nada del portal fuera del modo acompañamiento (GEN-011). | Entrar como un dentista. |

- El portal **no agrega permisos internos**. Lo que puede el dentista está fijo por estas SPEC, no por roles
  (ACC-071). Las rutas del portal son propias; las del personal no le sirven, ni al revés (ORD §2, CAT-025).

## 3. Requisitos

### 3.1 Entrada, sesión y cuenta (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| POR-001 | **El laboratorio decide si sus dentistas independientes usan el portal** (configuración sin valor de fábrica, fila 1 de `docs/LISTA-ARRANQUE.md`). Mientras no lo decida, o si decide que no: invitar se rechaza con **422 `portal_sin_habilitar`** (ACC-070), y esa comprobación va **antes** que cualquier otra sobre el correo invitado, para que la respuesta no dependa de si ese correo ya tiene relación (ACC-002). Un dentista con relación **activa** en ese laboratorio **no abre sesión en él**: recibe 403 `portal_sin_habilitar` con un texto fijo («este laboratorio aún no habilita el portal»); a una relación suspendida o dada de baja se le responde como dice ACC. «Portal habilitado» se lee en cada petición (POR-020). | Prueba: con la configuración sin decidir, invitar responde 422 con ese código, igual para un correo con relación y uno sin ella; un dentista con relación activa intenta elegir ese laboratorio y recibe 403 con ese código. | **Decidido:** GEN-007, ACC-070, LISTA-ARRANQUE fila 1. LID hace lo mismo con 422 y texto fijo (LID-POR-028). Los códigos y el orden: lectura confirmada por David (2026-12-18). Qué pasa si el laboratorio lo apaga después: la opción más segura, **por confirmar** (8.3, duda 2): apagarlo corta las sesiones del portal en ese laboratorio desde su siguiente petición, las invitaciones pendientes ya no se pueden aceptar y dejan de salir los avisos del portal; órdenes y mensajes se quedan |
| POR-002 | **Invitación por correo, personal:** el dentista entra por la invitación de ACC-070, que llega al correo de la invitación, vence a las 72 horas, se usa una vez y **solo la acepta la cuenta con ese correo**. Nadie entrega un código a mano. | Prueba: otra cuenta no puede aceptar la invitación; una invitación usada o vencida no sirve. | **Decidido:** GEN-031, ACC-050, ACC-070, CLI-020. Cierra HL-POR-5 (en LID el código se entrega a mano, LID-POR-003; choque C6) |
| POR-003 | **Freno de intentos al aceptar una invitación:** vale el de GEN-033 para «usar invitaciones»: por origen, como máximo 60 intentos fallidos cada 15 minutos, que **baja el ritmo sin rechazar lo correcto**. Además, un freno por invitación contado sobre la **huella de la llave**, nunca sobre el correo ni la ficha, que también **solo baja el ritmo**, para que nadie pueda bloquear la invitación de otro. | Prueba: pasado el tope por origen, los intentos se atienden más despacio y una llave correcta sigue entrando; fallar con llaves al azar no afecta a una invitación ajena. | **Decidido:** GEN-033, que ya cubre las invitaciones. El freno por invitación: lectura confirmada por David (2026-12-18). Cierra HL-POR-6 (LID no frena). Si lo construido en los cimientos difiere, es una discrepancia SPEC–código para David |
| POR-004 | **Sesión con límite:** la del portal vence a los **30 minutos sin uso** y a las **12 horas** como máximo, o antes si el laboratorio fijó un límite más estricto (LAB-020). | Prueba: una sesión del portal sin uso por más del límite deja de servir; con el límite del laboratorio más estricto, vence antes. | **Decidido:** GEN-037, LAB-020 a LAB-022. Cierra HL-POR-1 (en LID no vence, LID-POR-010; choque C7) |
| POR-005 | **Cerrar sesión** (en este dispositivo o en todos) revoca la sesión **en el servidor** y nunca se bloquea por el estado del laboratorio. | Prueba: tras salir, el token anterior no sirve; con el laboratorio en un estado que no deja escribir (cuando exista, GEN-005), salir sigue funcionando. | GEN-041, ACC-R05. Corrige WL R2. Que no dependa del estado del laboratorio: lectura confirmada por David (2026-12-18) |
| POR-006 | **Segundo factor opcional** para el dentista (ACC-072): el portal lo ofrece y ninguna pantalla dice que sea obligatorio. | Prueba: un dentista entra sin segundo factor y puede darlo de alta desde su cuenta. | **Decidido:** GEN-038, ACC-072. Cierra la parte de HL-POR-2 que es una promesa falsa (LID lo promete en su diseño y no lo pide). Que un dentista con la contraseña robada entre sin segundo factor es un **riesgo aceptado** por GEN-038; se vuelve a pesar cuando el dentista vea saldos con COB (ola 1b), en «Para la sesión principal» |
| POR-007 | **Nadie del laboratorio fija, cambia ni conoce la contraseña del dentista.** El laboratorio tampoco ve ni cambia el **correo de su cuenta**: solo maneja el correo de la invitación y el de contacto de la ficha, que son otros datos. | Prueba: no existe ninguna operación del personal que reciba la contraseña de un dentista ni que lea o cambie el correo de su cuenta; editar el correo de contacto no cambia la cuenta. | **Decidido:** ACC-040, GEN-040 (contraseña); CLI-023, ACC-061 (correos). Corrige WL R3 (MIN-POR-001, MIN-POR-039) |
| POR-008 | **Varios laboratorios:** una cuenta, una relación con cada laboratorio; al entrar, si tiene varios, elige uno, y cada elección abre una sesión nueva. Nada de un laboratorio se ve en la sesión de otro. | Prueba: un dentista con relación en A y en B elige A y no ve nada de B; la sesión de A no sirve para B. | **Decidido:** GEN-006, GEN-102, ACC-001, ACC-004. Corrige WL MIN-POR-036 (el selector no cambia de laboratorio) |
| POR-009 | **Suspender o dar de baja** al usuario del portal corta su acceso a ese laboratorio al instante, cierra sus sesiones ahí y deja de mandarle avisos de ese laboratorio. Sus órdenes y mensajes se quedan. | Prueba: tras suspenderlo, el token no sirve en ese laboratorio y un cambio en su orden no le manda correo. | **Decidido:** ACC-073, ACC-054, NOT-005. Corrige WL R5 |
| POR-010 | Toda escritura del portal lleva **protección contra peticiones falsificadas** y una **llave contra duplicados**, acotada por laboratorio, usuario del portal y operación, tomados de la sesión: repetirla con el mismo cuerpo devuelve el mismo resultado sin repetir la acción; con otro cuerpo, 409. | Prueba: sin el token antifalsificación, 403; la misma alta dos veces deja una orden; dos dentistas del mismo laboratorio con la misma llave no reciben el resultado del otro; la misma llave con otro cuerpo, 409, sin devolver el cuerpo ni el resultado de la operación original. | LID-POR-011; ORD-010 (lectura por confirmar en ORD), MEN-014 (borrador). **Propuesta** |
| POR-011 | **Contraseña de un dentista migrado de WL** (D-POR-09 a, con cuidado). La credencial de WL solo vale en una cuenta **creada por la migración**: si el correo ya tiene cuenta en 2.0, la migración no toca su contraseña y la relación con el laboratorio se abre por invitación. La cuenta migrada entra con su contraseña de WL de siempre (GEN-203, GEN-205), pero **en su primera entrada a 2.0 debe poner una contraseña nueva antes de usar nada**: mientras no la cambie, esa sesión solo sirve para **cambiarla y para cerrar sesión** (en este dispositivo o en todos, POR-005); cualquier otra operación, también dar de alta un segundo factor, responde 403 `contrasena_por_cambiar`. La nueva cumple la regla única de GEN-034 y no puede ser la de WL. Al cambiarla se cierran las demás sesiones de la cuenta y la actual sigue, renovada, como en todo cambio de contraseña (ACC-011). Se le **avisa por correo**, al correo de su cuenta, que su contraseña cambió. Si no entra en 90 días, la contraseña de WL deja de servir (GEN-205) y la restablece con el enlace de GEN-036. | Prueba: una cuenta migrada entra con la contraseña de WL y pedir sus órdenes o dar de alta un segundo factor responde 403 `contrasena_por_cambiar`; cerrar sesión funciona; poner la misma contraseña o una que no cumple GEN-034 se rechaza (422); tras cambiarla, las sesiones de otros dispositivos ya no sirven, sus órdenes responden 200 y sale el correo de aviso; recuperar la cuenta con GEN-036 cierra todas las sesiones, también la de quien se adelantó (ACC-012); con un correo que ya tenía cuenta en 2.0, la contraseña de WL no sirve; una cuenta nacida en 2.0 no pasa por esto. | **Decidido (D-POR-09 a, David 2026-12-18):** contraseña nueva en la primera entrada y aviso por correo. Lectura del agente: el aviso sale al cambiarla y no lleva enlace (remite a la recuperación normal, GEN-036); la credencial de WL solo en cuentas creadas por la migración (regla nueva de MIG, sección 9). Cambia el «no se le pide nada al usuario» de GEN-035 para estas cuentas (sección 9). **Riesgo que queda:** quien conocía la contraseña de WL puede entrar antes que el dentista y ponerle una nueva; el dentista lo sabe por el correo y recupera la cuenta con GEN-036, que cierra todas las sesiones (ACC-012), y el atacante no puede dar de alta un segundo factor sin abrir un enlace enviado a ese correo (ACC-036). Si el correo de la cuenta es equivocado o lo controla el laboratorio, nada de esto lo protege |
| POR-012 | **Dentista dado de baja que vuelve** (8.3, duda 1). Sigue ACC-053: la relación es única y dada de baja no se reactiva; volver **exige a un titular** del permiso protegido, que reconfirma su identidad (GEN-039), y la reapertura la fija P8 sin crear una segunda relación. No se le manda una invitación nueva (ACC-050 la rechaza), y nada de su acceso anterior (sesiones, invitaciones, avisos) revive. Al reabrirse vuelve a su misma ficha y ve todo su historial. | Prueba: un usuario dado de baja no vuelve a entrar con su sesión vieja ni con una invitación vieja; quien solo tiene «gestionar clientes del portal» no puede devolverlo; invitarlo de nuevo responde como dice ACC-050. | **Decidido:** ACC-050, ACC-053 (D-ACC-16), CLI-022. **Por confirmar:** si al reabrirse el dentista debe aceptar otra vez por correo (8.3) |

### 3.2 Aislamiento (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| POR-020 | Lo que el dentista puede hacer se **lee de la base en cada petición**: sesión vigente, relación activa con el laboratorio, usuario del portal ligado a una ficha activa y portal habilitado (POR-001). Nada sale del navegador. | Prueba: tras suspenderlo, la siguiente petición falla aunque la pantalla siga abierta. | ACC-054 (decidido: el corte vale en la siguiente consulta); ADR-0002; GEN-014 (por validar). LID-POR-013 lo hace igual |
| POR-021 | El laboratorio y la ficha **salen de la sesión**. Ninguna petición del portal elige laboratorio ni cliente: si la trae, se rechaza con 422 y el nombre del campo, como cualquier campo que no le toca. | Prueba: un alta del portal que manda otra ficha, 422, y no se crea nada. | **Decidido:** GEN-003, ORD-003, ORD-062. LID responde 403 (LID-POR-014, LID-POR-029; choque C11) |
| POR-022 | Lo ajeno responde **404, idéntico a lo inexistente**, en **todas** las operaciones del portal: órdenes, archivos, pruebas, mensajes, cancelación y su ficha. | Prueba contra base real por operación: una orden de otra ficha, una de otro laboratorio y una inexistente dan el mismo código y el mismo cuerpo. | **Decidido:** GEN-004, GEN-104, ORD-102, `AGENTS.md` §4. Cierra HL-POR-3 (LID mezcla 403 y 404, LID-POR-016; choque C8) |
| POR-023 | **La base separa también lo del portal:** toda tabla que el portal lee o escribe tiene seguridad por filas activada y forzada por laboratorio, y la consulta del portal corre con la cuenta de la aplicación y la sesión del dentista, como la del personal. No hay tablas del portal fuera de esa regla. La separación **entre dentistas del mismo laboratorio** (ORD-104) queda en el código; que la base la imponga también, con una política por la ficha de la sesión, es propuesta para el plan. | Prueba contra base real: con la sesión de un dentista de A, cero filas de B en cada tabla que usa el portal; revisión de las migraciones del módulo; prueba de API: un dentista no ve, ni en listas ni en conteos, nada de otra ficha. | `AGENTS.md` §4 y ADR-0002 (vigentes); GEN-100, GEN-101 (por validar). Cierra HL-POR-4 (las migraciones del portal de LID no la tienen). La política por ficha: propuesta |
| POR-024 | El portal recibe **solo los campos que su pantalla necesita**, de una lista cerrada por respuesta, nunca la fila completa de la orden, de la ficha ni del usuario. Las personas que aparecen en el historial o en el hilo salen, como mucho, con su nombre: nunca con el identificador de su cuenta ni su correo. | Prueba: la respuesta del detalle de una orden no trae campos fuera de la lista (técnico, notas internas, motivos de ajuste) ni identificadores de cuenta. | WL manda la fila casi completa (MIN-POR-039; propuesta P8 de su minado). ORD-104, CLI-025, MEN-016, GEN-006, ACC-061. **Propuesta** |

### 3.3 Qué ve el dentista (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| POR-030 | **Sus órdenes:** todas las de su ficha en el laboratorio de su sesión, también las anteriores a que entrara al portal, en una lista por páginas que filtra y busca **en el servidor** (estado, fecha, paciente, número, folio). La búsqueda por paciente viaja en el cuerpo de la petición. | Prueba: la lista trae solo las de su ficha; buscar por paciente no pone el nombre en la dirección; dos órdenes con la misma fecha no se repiten al paginar. | **Decidido:** ORD-100, ORD-101, ORD-104, CLI-020. Corrige WL MIN-POR-010 (carga todo y busca en el navegador) |
| POR-031 | **El detalle de su orden** trae: estado, el nombre del paciente (lo único que se captura, D-ORD-22 b), trabajo, fechas (la solicitada y la comprometida), importes (POR-033), historial recortado (ORD-112), pruebas (ORD-133), archivos **compartidos** (ARC-040) e hilo de mensajes (MEN). **Nunca:** notas internas, técnico asignado, motivos de ajuste ni de precio manual, archivos internos. | Prueba: la respuesta no trae esos campos, tampoco por la API directa. | **Decidido:** GEN-022, ORD-079, ORD-092, ORD-104, ORD-112, ARC-040; D-ORD-22 b. Si la orden está ligada a una original (ORD-145, D-ORD-24 b), en la ola 1a el dentista **no ve la liga** ni su entrada en el historial, y nunca su motivo, como dice ORD-145 (lectura por confirmar: POR toma la salida segura). LID igual en lo que no ve (LID-POR-025) |
| POR-032 | **La estación de producción:** el dentista **no la ve**, ni en la ola 1a ni cuando llegue PRO en la 1b; ve solo el estado de ORD. | Prueba (ola 1b): la respuesta del portal no trae la estación. | **Decidido:** D-PRO-09 (David 2026-12-18). WL la manda por la API (MIN-POR-012) |
| POR-033 | **Importes:** ve los de sus órdenes, por renglón y total, con su descuento (ORD-079). Una orden sin importe dice **«por cotizar»**, nunca 0. | Prueba: una orden con un renglón sin precio muestra «por cotizar» y ningún total. | **Decidido:** GEN-024, ORD-074, ORD-079. WL dice «Por cotizar» (MIN-POR-009); LID avisa que el laboratorio completará el precio (LID-POR-033) |
| POR-034 | **Nombres de los estados:** los mismos de ORD (En revisión, Aprobada, En proceso, Terminada, Entregada, Cancelada). El texto de ayuda de cada uno lo fija el guion de pantalla. | Revisión del guion: cada estado del portal es uno de ORD-040. | ORD-040. WL usa «Listas» y «Enviadas» (MIN-POR-008); LID tiene sus propios nombres (LID-POR-024). Lectura confirmada por David (2026-12-18) |
| POR-035 | **Su ficha**, solo de lectura: nombre, contacto y descuento. | Prueba: no existe operación de edición para el portal. | **Decidido:** CLI-025 |
| POR-036 | **El catálogo para pedir:** conceptos activos con **su** precio ya resuelto, sin el precio base ni el segmento. | Prueba: la respuesta no trae el precio base. | **Decidido:** CAT-025 (que la respuesta no trae precio base ni segmento). Que el dentista vea sus precios antes de pedir: lectura de CAT-025 **confirmada por David (2026-12-18)**. Corrige WL R8 |
| POR-037 | **Del laboratorio** ve su nombre y su logotipo, nada más; nunca con qué otros laboratorios trabaja su cuenta. | Prueba: la respuesta del portal sobre el laboratorio trae solo nombre y logotipo. | **Decidido:** LAB-R05, LAB-012, GEN-006 |
| POR-038 | **Pagos, saldos y estado de cuenta** (ola 1b, con COB): ve lo de COB-070, orden por orden, y arriba un **resumen** con su saldo total, lo vencido y su saldo a favor, **sumado por el servidor** con la ficha de la sesión. No muestra nada que no vea ya orden por orden, ni notas ni motivos. | Prueba (ola 1b): el resumen cuadra con la suma de sus órdenes; no trae nada de otra ficha; la ficha mandada en la petición se rechaza. | **Decidido (D-POR-07 c, David 2026-12-18)**; resuelve D-COB-09. COB-070 (SPEC-COBRANZA). WL suma por orden (MIN-POR-029, MIN-POR-030); LID, estado de cuenta (LID-POR-021) |

### 3.4 Qué hace el dentista (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| POR-040 | **Pedir un trabajo:** crea la orden a nombre de su ficha; nace **En revisión**; el importe lo calcula el servidor; repetirla por un reintento no la duplica; hay tope de altas por minuto y por día. | Las pruebas de ORD-003, ORD-008, ORD-010, ORD-013 y ORD-070. | **Decidido:** ORD-003 (lectura confirmada por David, 2026-12-14), ORD-008 (D-ORD-01), ORD-013 (D-ORD-30), ORD-070. ORD-010 (sin duplicados): lectura por confirmar en ORD. La del dentista nace siempre En revisión, pase lo que pase con la del laboratorio: el cambio de D-ORD-01 que anunció David para la orden que captura el laboratorio todavía no está en ORD (su enmienda es del carril B) y no cambia el portal. LID pasa por borrador, envío y aceptación (choque C1, D-POR-01) |
| POR-041 | **Cambiar su orden:** solo **En revisión**, todo lo que capturó; después de aprobada, ningún dato de la orden (422). Después, se lo pide al laboratorio por el hilo de la orden (MEN; D-POR-02 a). | Prueba: su orden Aprobada, cualquier cambio responde 422, también por la API directa. | **Decidido:** ORD-064 (D-ORD-23). Pedirlo por el hilo: decidido (D-POR-02 a, David 2026-12-18). Corrige WL R1. LID usa solicitudes de cambio (choque C2, D-POR-02) |
| POR-042 | **Cancelar:** su orden, solo **En revisión**, con motivo. Después, se lo pide al laboratorio por el hilo (D-POR-02 a). Cancelar avisa al laboratorio (POR-051). | Prueba: su orden Aprobada, 422; la de otro, 404. | **Decidido:** ORD-051 (D-ORD-05), ORD-052. El aviso al laboratorio: decidido (D-POR-08 a, David 2026-12-18); ORD-048 lo deja como lectura por confirmar en ORD. Corrige WL R4 (no avisa). LID permite también pedir la cancelación con una solicitud (choque C2) |
| POR-043 | **Urgente:** marca o quita «urgente» en su orden En revisión, salvo que el laboratorio ya haya fijado un porcentaje **mayor que 0**. | Prueba: con porcentaje mayor que 0, 422; con 0, la puede quitar. | **Decidido:** ORD §2, ORD-077. LID retiró la urgencia (propia de su cliente, choque C9): no se adopta |
| POR-044 | **Pruebas:** aprueba o pide ajuste (con nota) de las pruebas que el laboratorio le envía. Que además **registre** pruebas en su orden En revisión es lectura por confirmar en ORD-131. | Las pruebas de ORD-132 y ORD-133. | **Decidido:** ORD-132, ORD-133 (D-ORD-25). ORD-131, en lo del dentista: lectura por confirmar (en WL el dentista crea la lista por la API en cualquier estado, R9) |
| POR-045 | **Archivos:** sube en su orden mientras no esté Entregada ni Cancelada, y retira solo lo que él subió y solo En revisión. Lo que sube es siempre **compartido**. | Las pruebas de ORD-140 y ORD-141. | **Decidido:** ARC-R04, ARC-040, ORD-140, ORD-141 (D-ARC-15). Corrige WL R6. LID solo deja subir después de aceptada si va con una solicitud (choque C10, D-POR-04) |
| POR-046 | **Mensajes:** lee y escribe en el hilo de sus órdenes, como dice SPEC-MENSAJES. | Las pruebas de MEN-004 y MEN-020. | SPEC-MENSAJES (aprobada por David, 2026-12-18) |
| POR-047 | **No puede:** aprobar ni cambiar el estado, registrar pagos, ver costos, archivar ni borrar órdenes. | Prueba: cada operación responde 403 por la ruta del personal y no existe en la del portal. | **Decidido:** ORD §2, ORD-125 (no existe archivar, D-ORD-21), ORD-126 |
| POR-048 | **Costo estimado antes de enviar** (D-POR-03 c). Mientras captura, el dentista ve un costo estimado de su orden que **solo informa**: no se guarda ni se acepta, y el importe real lo calcula el servidor al guardar (ORD-070). El cálculo usa la ficha de la sesión (POR-021), devuelve solo los precios de POR-036 y el total, rechaza importes, cliente o ficha en la petición, y tiene tope de peticiones. La pantalla dice que es un estimado y que el precio puede cambiar. | Prueba: el estimado del dentista A no usa precios del segmento de B; mandar un importe o una ficha, 422; pasado el tope, 429; si el precio cambia entre el estimado y el guardado, la orden guarda el precio nuevo. | **Decidido (D-POR-03 c, David 2026-12-18)**; CAT-025 (lectura confirmada). WL lo hace así (MIN-POR-017, MIN-POR-018) |
| POR-049 | **Repetición o garantía:** en la ola 1a el portal **no crea** ligas a una orden original (ORD-145); el dentista la pide por el hilo y la liga la crea el laboratorio. En la 1a el dentista no ve la liga (POR-031). | Prueba: mandar una orden original desde el portal, 422 con el nombre del campo; la respuesta de una orden ligada no trae la liga, su tipo ni su motivo. | ORD-145 (D-ORD-24 b). Que el dentista la pida por mensaje: lectura por confirmar |

### 3.5 Avisos del portal (ola 1a, salvo el push)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| POR-050 | **Avisos al dentista**, dentro del sistema: orden aprobada (con la fecha comprometida), orden terminada, orden entregada, orden cancelada por el laboratorio y prueba enviada. **Por correo:** aprobada y entregada, con solo el folio (D-NOT-03) y apagables (D-NOT-04). El de mensaje, como dice MEN. | Prueba por tipo: el dentista recibe el aviso; el correo trae solo el folio; apagarlo deja de mandarlo. | **Decidido (D-POR-08 a, David 2026-12-18).** WL avisa de creada a su nombre, mensaje, lista, prueba enviada, pago y urgencia, y manda correo al aprobar y al enviar (MIN-POR-046); LID, de aceptada, actualizada, cotización, cambio de fecha y cancelación (LID-POR-052). ORD-048 y ORD-136 dejan a quién se avisa a NOT, y NOT lo deja a cada módulo (NOT §8) |
| POR-051 | **Avisos al laboratorio** por lo que hace el dentista, solo dentro del sistema: orden nueva, orden editada por el dentista, orden cancelada por el dentista y respuesta a una prueba. Llegan a quien puede aprobar la orden («aprobar órdenes» o «cambiar estado de órdenes»); el de la prueba, a quien tiene «llevar pruebas de órdenes». Nunca a quien actuó. | Prueba: el dentista cancela y Recepción y aprobación recibe el aviso; Contabilidad no. | **Decidido (D-POR-08 a, David 2026-12-18).** LID avisa a quien revisa o gestiona órdenes (LID-POR-054); WL avisa al crear (MIN-POR-016) y no al cancelar (R4) |
| POR-052 | Los avisos se revisan **contra el acceso actual** de quien los recibe: quien perdió el acceso no los recibe ni los ve. Ninguno lleva datos del paciente ni importes fuera del sistema. | Las pruebas de NOT-005, NOT-006 y NOT-033. | **Decidido:** NOT-005, NOT-006, NOT-033. LID igual (LID-POR-051) |

### 3.6 Topes, errores y textos (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| POR-060 | **Topes:** los de ORD-013 (altas), MEN-015 (mensajes) y el del costo estimado (POR-048), que son de frecuencia (429), más los de ARC-014 (archivos por orden y tamaño, ya con valor); las listas del portal, como máximo 100 filas por página. El hilo de mensajes tiene su propio máximo (MEN-035). Mientras un tope de frecuencia no tenga valor, el portal **solo se abre a dentistas cuando el ambiente está marcado explícitamente como desarrollo o pruebas**; staging, producción o un ambiente sin marca cuentan como reales: el laboratorio se trata como si no lo hubiera habilitado (POR-001, 403 `portal_sin_habilitar`) (8.3, duda 3). | Prueba: pedir 500 filas de órdenes se limita a 100; pasado cada tope de frecuencia, 429; con un tope sin valor, el dentista recibe 403 `portal_sin_habilitar` en staging y con el ambiente sin marca. | ORD-013, MEN-015, ARC-014; LID-POR-057. El máximo de 100: lectura confirmada por David (2026-12-18). No abrir sin valores: **por confirmar, opción más segura** |
| POR-061 | Los errores del portal salen del **manejador central** con su código y sin datos personales; un error de la base nunca muestra la consulta. | Prueba: con la base fallando, 500 sin detalles. | `docs/reglas/estilo.md`, reglas 10 a 13; LID-POR-059 |
| POR-062 | **Los textos del portal no prometen lo que no hace:** el guion de pantalla revisa cada texto de ayuda contra estas SPEC antes de construir. | Revisión del guion de pantalla. | Cierra HL-POR-7 (LID dice que no hay acceso para clínicas, MIN-POR-036 de WL promete cambiar de laboratorio). **Propuesta** |
| POR-063 | **Laboratorio en un estado no normal:** qué puede hacer el dentista es **pendiente** de GEN-005 y LAB-030. Mientras no se decida, todo laboratorio opera normalmente. | — | GEN-005, LAB-030. WL bloquea escrituras y hasta salir (MIN-POR-043, MIN-POR-044) |

### 3.7 Lo que no entra en la ola 1a
| ID | Qué | Cuándo | Fuente |
|---|---|---|---|
| POR-070 | **Clínicas con su personal:** roles de administración, dentista y personal de clínica, su alcance por dentista o sede, sucursales, la política de la clínica (quién crea), la casilla «mis dentistas ven los precios» y la solicitud de alta de personal. | Ola 2, con CLN | GEN-025 a GEN-029; LISTA-ARRANQUE fila 2; LID-POR-002, LID-POR-015, LID-POR-017, LID-POR-027, LID-POR-048, LID-POR-049 (minado §5) |
| POR-071 | Pagos, saldos y resumen del dentista (POR-038; COB-070 y D-POR-07 c). | Ola 1b, con COB | SPEC-COBRANZA (borrador) |
| POR-072 | **Calendario de disponibilidad** compartido con el dentista. | Ola 1b, con PRO (PRO-087, borrador) | WL MIN-POR-011; LID no lo tiene |
| POR-073 | **Push** de los avisos del portal. | Ola 1b (D-NOT-02, decidido) | NOT-040 |
| POR-074 | Cambiar de laboratorio sin volver a entrar. | Ola posterior (ACC-004) | ACC-004 |
| POR-075 | Lo de la tabla 8.4 marcado «después». | Según 8.4 | — |

## 4. Datos
POR no tiene tablas propias en la ola 1a: usa las de ACC (cuenta, relación del portal), CLI (ficha), ORD, ARC, MEN y
NOT, cada una con su `laboratorio_id` y su seguridad por filas (POR-023). Si una decisión del paquete agrega datos
(por ejemplo, solicitudes de cambio en D-POR-02 opción b), nacen con las mismas reglas.
- **Configuración del laboratorio:** si sus dentistas independientes usan el portal (POR-001). Es de LAB; POR la lee.
- **Datos personales y de salud:** los del paciente (GEN-131) y los de la cuenta del dentista. No van en registros
  técnicos, direcciones web ni errores (GEN-130).
- **Para la migración (D-POR-09):** en WL el laboratorio crea la cuenta del dentista con contraseña y correo dado por
  verificado (MIN-POR-001); hay dentistas con correo de relleno `sin-correo.invalid` (MIN-POR-003); la marca de
  archivado no pasa (ORD-125).

## 5. Casos de error
Forma: `{ error: { codigo, mensaje } }` (`docs/reglas/estilo.md`, regla 11). Los códigos exactos los fija la
implementación y se anotan aquí en su PR, salvo `portal_sin_habilitar`, que pide la fila 1 de `docs/LISTA-ARRANQUE.md`, y `contrasena_por_cambiar` (POR-011).

| Caso | Respuesta |
|---|---|
| Sin sesión o sesión vencida | 401 |
| El laboratorio no habilitó el portal para independientes | 422 `portal_sin_habilitar` al invitar; 403 `portal_sin_habilitar` al elegir ese laboratorio (POR-001) |
| Sin protección antifalsificación | 403 |
| Lo ajeno o inexistente (orden, archivo, prueba, mensaje, ficha) | 404 idéntico (POR-022) |
| Un campo que el portal no puede mandar (otro cliente, un importe, notas internas) | 422 con el nombre del campo (ORD-062) |
| Cambiar o cancelar una orden que ya no está En revisión | 422 (ORD-064, ORD-051) |
| Cuenta migrada de WL que aún no puso su contraseña nueva | 403 `contrasena_por_cambiar` en toda operación salvo cambiarla y cerrar sesión (POR-011) |
| La contraseña nueva es la de WL o no cumple GEN-034 | 422 (POR-011) |
| Tope de frecuencia | 429 |

## 6. Fuera de alcance
- La invitación, la sesión, la contraseña y el segundo factor como mecanismo: ACC (ya construido en los cimientos).
- Las reglas de las órdenes, los archivos, los mensajes y los avisos: ORD, ARC, MEN y NOT. POR no las cambia.
- Pagar en línea: ni LID ni WL lo tienen para el dentista (MIN-POR-032).
- El asistente de ayuda de WL: SOP, ola 2.

## 7. Lo que LID hace distinto y no se adopta (ya decidido)
| Choque | LID | Lo que rige (decidido) |
|---|---|---|
| C5 | Solo la administración de accesos maneja las cuentas del portal; Recepción no (LID-POR-012) | «Gestionar clientes del portal», que puede venir en Recepción: ACC-073 (D-ACC-6), GEN-050 |
| C6 | El código de invitación se entrega a mano (LID-POR-003) | Invitación por correo, personal: ACC-050, ACC-070 (POR-002) |
| C7 | La sesión no vence (LID-POR-010) | 30 minutos sin uso y 12 horas como máximo, o el límite más estricto del laboratorio: GEN-037, LAB-020 (POR-004) |
| C8 | 403 en archivos, pruebas, mensajes y cancelación ante lo ajeno (LID-POR-016, LID-MEN-041) | 404 idéntico: GEN-004, ORD-102 (POR-022) |
| C9 | La urgencia se retiró (propia del cliente de LID, LID-POR-060) | La urgencia existe, con porcentaje: ORD-077 (D-ORD-14) (POR-043) |
| C11 | Un campo que el portal no puede mandar responde 403 (LID-POR-029) | 422 con el nombre del campo: ORD-062 (POR-021) |
| — | (WL) Archivar órdenes desde el portal (MIN-POR-027) | No existe archivar: ORD-125 (D-ORD-21) |
| — | (WL) Un dentista con un solo laboratorio en la práctica (MIN-POR-036) | Una cuenta con varios laboratorios: GEN-006, ACC-004 (POR-008) |

## 8. Decisiones para David (paquete D-POR)

### 8.1 Paquete
| ID | Qué decido | Qué hace LID | Qué hace Web-LABDEN | Opciones | Riesgo | Recomendación del agente |
|---|---|---|---|---|---|---|
| D-POR-01 | **Borrador y orden «devuelta»** (choque **C1**; tabla 8.2) | Borrador → enviar → «por aceptar»; el laboratorio acepta, **devuelve** o pide correcciones; el cliente reenvía con el mismo folio (LID-POR-029, 034, 046) | La orden nace En revisión; el laboratorio pide cambios por el chat (MIN-POR-016) | (a) Como está aprobado: nace En revisión; para corregir, mensaje y el dentista edita mientras siga En revisión; (b) como LID; (c) intermedia: una marca «correcciones pedidas» sobre una orden En revisión | Ver tabla 8.2 | **(a)**. **Decidido por David (2026-12-18): (a)** |
| D-POR-02 | **Cambios y cancelación después de aprobada** (choque **C2**; tabla 8.2) | Solicitud de cambio o de cancelación con motivo y versión; la resuelve el laboratorio; mientras está abierta, no se acepta la orden (LID-POR-036 a 038, 047) | El dentista cambia por la API casi todo (R1); cancela también la Aprobada (MIN-POR-025) | (a) Como está aprobado: no cambia nada; lo pide por el hilo y el laboratorio edita con sus permisos; (b) como LID; (c) intermedia: un botón «pedir cambio» o «pedir cancelación» que escribe un mensaje con plantilla en el hilo | Ver tabla 8.2. Con (b), un dentista con la cuenta robada puede abrir solicitudes que frenan la aprobación de sus órdenes: haría falta un tope de solicitudes abiertas y que el laboratorio pueda cerrarlas | **(a)**; (c) si los laboratorios lo piden. **Decidido por David (2026-12-18): (a)** |
| D-POR-03 | **¿El dentista acepta una cotización antes de enviar?** (choque **C3**; tabla 8.2) | Vista previa con referencia ligada a la sesión; si el precio cambia, 409 con «antes → ahora» y vuelve a aceptar (LID-POR-030 a 032, 035) | Muestra un costo estimado al capturar, sin aceptación; el servidor recalcula al guardar (MIN-POR-017, MIN-POR-018) | (a) Como está aprobado: el servidor calcula al guardar y el dentista ve el importe en su orden; (b) como LID; (c) intermedia, como WL: un cálculo previo que solo informa, sin guardar ni aceptar | Ver tabla 8.2 | **(c)**, si se confirma que el dentista ve precios antes de pedir (lectura de CAT-025). **Decidido por David (2026-12-18): (c); confirma la lectura de CAT-025** |
| D-POR-04 | **Archivos del dentista después de aprobada** (choque **C10**; tabla 8.2) | Solo ligados a una solicitud de cambio abierta propia (LID-POR-036) | En cualquier estado, y borra los suyos en cualquier estado (R6) | (a) Como está aprobado: sube mientras no esté Entregada ni Cancelada; retira solo En revisión (ORD-141); (b) como LID | (b) solo tiene sentido con D-POR-02 (b). Ver tabla 8.2 | **(a)**. **Decidido por David (2026-12-18): (a)** |
| D-POR-05 | **Tipos y tamaños de archivo** (choque **C12**; tabla 8.2) | Admite DICOM; máximo por tipo configurable de 1 a 70 MiB (LID-MEN-049) | Sin DICOM; 32 MB (MIN-POR-033) | (a) Como está aprobado (ARC-010 a ARC-013): sin DICOM, 80 MiB modelos 3D, 10 MiB imágenes y PDF; (b) como LID; (c) intermedia: agregar DICOM como tipo fijo más adelante, si un laboratorio lo pide | Ver tabla 8.2 | **(a)**; preguntar al cliente por DICOM. **Decidido por David (2026-12-18): (a); la pregunta de DICOM va a PREGUNTAS-CLIENTE** |
| D-POR-06 | **Clase «comercial» de archivo** (choque **C13**; tabla 8.2) | Compartida, comercial (solo si ve importes) e interna (LID-MEN-048) | No hay clases: el dentista ve todo (ARC-040) | (a) Como está aprobado: compartido o interno (ARC-040); (b) como LID | Ver tabla 8.2 | **(a)** en las olas 1a y 1b; revisar con CLN. **Decidido por David (2026-12-18): (a)** |
| D-POR-07 | **¿El dentista ve un estado de cuenta?** (D-COB-09; COB-072) | Sí: saldo, vencido y en revisión; detalle por orden; últimos 50 pagos (LID-POR-021) | No: pagos y saldo por orden, con un pie que suma monto, saldo y vencido (MIN-POR-009, 010, 029) | (a) No: solo lo de COB-070, orden por orden; (b) sí, como LID, sin notas ni motivos; (c) intermedia: lo de COB-070 más un resumen arriba con su saldo total, lo vencido y su saldo a favor, sumado por el servidor | (a) obliga a sumar a mano, cosa que hoy WL le da. (b) suma una pantalla y otra consulta. (c) no muestra nada nuevo: suma lo que ya ve | **(c)**, en la ola 1b con COB. **Decidido por David (2026-12-18): (c), en la ola 1b con COB** |
| D-POR-08 | **¿De qué se avisa?** (POR-050, POR-051) | Al cliente: aceptada, actualizada, cotización, fecha cambiada, cancelada. Al laboratorio: solicitud, actualizada o cancelada por el cliente, respuesta a prueba (LID-POR-052, 054) | Al dentista: creada a su nombre, mensaje, lista, prueba, pago, urgencia, y correo al aprobar y al enviar. Al laboratorio: orden nueva; la cancelación no avisa (R4) (MIN-POR-016, 046) | (a) La lista de POR-050 y POR-051; (b) como WL, con el aviso de cancelación; (c) solo los avisos dentro del sistema, sin correos al dentista | (c) deja al dentista sin saber, en la ola 1a, que su orden se aprobó si no entra. (b) suma avisos de urgencia y de creación que el dentista ya sabe | **(a)**. **Decidido por David (2026-12-18): (a)** |
| D-POR-09 | **Contraseñas de los dentistas al migrar** (choque entre **GEN-205** y **GEN-040**; tabla 8.2) | — | El laboratorio crea la cuenta del dentista con la contraseña y el correo (MIN-POR-001, R3): esa contraseña la conoce o la pudo conocer el laboratorio | (a) Como está aprobado (GEN-203, GEN-205): la cuenta de WL entra con su contraseña de siempre, que se vuelve a guardar con el método nuevo al entrar; (b) las cuentas de dentista no traen la contraseña de WL: cada una recibe una invitación para activar su cuenta, como la del dueño (GEN-201), con condiciones (tabla 8.2) | Con (a), quien puso la contraseña puede entrar como el dentista **mientras él no la cambie**, sin plazo, y como la cuenta es una sola para todos sus laboratorios (GEN-006), también en los otros. Con (b), la invitación va a un correo que en WL nadie verificó | **(b)**, con sus condiciones. **Decidido por David (2026-12-18): (a), con un cuidado: en su primera entrada pone una contraseña nueva antes de usar nada y se le avisa por correo (POR-011)** |

### 8.2 Los choques, lado a lado
Lectura del agente sobre lo que implica cada opción.

**C1 — Borrador y orden devuelta (D-POR-01)**
| | (a) Regla aprobada | (b) Como LID | (c) Intermedia |
|---|---|---|---|
| **Qué pasa** | La orden nace En revisión (ORD-008). Si falta algo, el laboratorio escribe en el hilo y el dentista edita mientras siga En revisión (ORD-064) | El cliente guarda borradores; al enviarla queda «por aceptar»; el laboratorio la devuelve y el cliente la reenvía con el mismo folio | La orden sigue En revisión con una marca «correcciones pedidas» que no deja aprobarla hasta que el dentista la quite |
| **Reglas de otra SPEC que cambian** | Ninguna | **Al menos siete:** ORD-008 (nace en borrador), ORD-040 (dos estados nuevos), ORD-044 (devolver es retroceder), ORD-064 y ORD-051 (qué edita y cancela el dentista en cada estado), ORD-020 (si el borrador gasta número) y ORD-104 (el borrador solo lo ve quien lo capturó) | **Dos o tres:** ORD-043 o ORD-045 (una condición más para aprobar), ORD-064 (quitar la marca) y un aviso nuevo |
| **Riesgo** | El dentista se entera de la corrección por el aviso del mensaje (MEN) | Varios parches sobre una tabla de estados ya aprobada | Una marca que alguien olvida quitar frena la orden |

**C2 — Cambios después de aprobada (D-POR-02)**
| | (a) Regla aprobada | (b) Como LID | (c) Intermedia |
|---|---|---|---|
| **Qué pasa** | El dentista no cambia nada después de aprobada (ORD-064); escribe en el hilo; el laboratorio edita con sus permisos y queda en el historial | Una solicitud con motivo y versión; mientras está abierta el laboratorio no puede aceptar la orden; aplicarla crea una versión nueva | Un botón que escribe en el hilo un mensaje con plantilla («pido cambio» o «pido cancelación»); nada más cambia |
| **Reglas de otra SPEC que cambian** | Ninguna | **Al menos cinco:** ORD-064 y ORD-051 (lo que pide el dentista), ORD-041 o ORD-045 (no aprobar con una solicitud abierta), ORD-R09 (lo que puede el dentista), ORD-141 (archivos ligados a la solicitud, C10); más una tabla nueva y tres avisos | Ninguna en ORD: solo MEN (un mensaje con plantilla) |
| **Riesgo** | Un pedido de cancelación por mensaje puede pasar desapercibido; el aviso de mensaje (MEN-041) llega a quien puede contestar | Un flujo nuevo completo | Igual que (a), con el pedido más visible |

**C3 — Cotización (D-POR-03)**
| | (a) Regla aprobada | (b) Como LID | (c) Intermedia, como WL |
|---|---|---|---|
| **Qué pasa** | El servidor calcula el importe al guardar (ORD-070 a ORD-074); el dentista lo ve en su orden | Antes de enviar, una cotización que el dentista acepta; si el precio cambió al guardar, 409 con «antes → ahora» y la vuelve a aceptar | Antes de enviar, el servidor calcula y le muestra el importe estimado; no se guarda ni se acepta; al guardar, vale el cálculo del servidor |
| **Reglas de otra SPEC que cambian** | Ninguna | **Al menos cuatro:** ORD-003 (el alta exige la cotización aceptada), ORD-064 (editar exige otra aceptación), ORD-070 y ORD-073 (qué pasa si el precio cambia entre la cotización y el guardado); más una entidad nueva con vigencia | Ninguna: es una consulta de solo lectura con las reglas de ORD-070 a ORD-074 y CAT-025 |
| **Riesgo** | El dentista no ve el **total** de la orden antes de enviarla (el precio por concepto lo vería si se confirma la lectura de CAT-025) | Varios parches; la cotización vencida estorba | Si el precio cambia entre el cálculo y el guardado, el dentista ve otra cifra en su orden; la pantalla lo dice. El cálculo necesita su propio requisito si se elige: usa la ficha de la sesión (POR-021), devuelve solo lo de POR-036, rechaza importes (ORD-070) y lleva tope de peticiones |

**C10 — Archivos después de aprobada (D-POR-04)**
| | (a) Regla aprobada (ORD-141) | (b) Como LID |
|---|---|---|
| **Qué pasa** | Sube mientras la orden no esté Entregada ni Cancelada (por ejemplo, fotos para una prueba); retira lo suyo solo En revisión | Después de aceptada, solo sube ligado a una solicitud de cambio abierta propia |
| **Reglas de otra SPEC que cambian** | Ninguna | **Dos:** ORD-141 y ARC-R04; y exige D-POR-02 (b) |
| **Riesgo** | El laboratorio recibe un archivo nuevo en una orden en producción; el historial lo muestra (ORD-143) | Sin solicitudes de cambio (D-POR-02 a), el dentista no podría mandar fotos para una prueba |

**C12 — Tipos y tamaños (D-POR-05)**
| | (a) Regla aprobada (ARC-010 a ARC-013) | (b) Como LID | (c) Intermedia |
|---|---|---|---|
| **Qué pasa** | PNG, JPEG, WebP, PDF, STL y PLY; 10 MiB imágenes y PDF; 80 MiB modelos 3D; fijos | Además DICOM; el máximo de cada tipo lo configura el laboratorio, de 1 a 70 MiB | (a) hoy; DICOM se agrega después como tipo fijo, con su propia comprobación de contenido, si un laboratorio lo pide |
| **Reglas de otra SPEC que cambian** | Ninguna | **Cinco:** ARC-010, ARC-011 (comprobar DICOM por contenido), ARC-013 (tamaño configurable y menor que los 80 MiB ya decididos), ORD-142, y una fila nueva en LISTA-ARRANQUE (sin valor, se rechaza) | Ninguna hoy; dos (ARC-010, ARC-011) cuando llegue |
| **Riesgo** | Un laboratorio que recibe tomografías las manda por el enlace de escaneo (ORD-007) | Un tamaño sin configurar rechaza todas las subidas; DICOM trae datos del paciente dentro del archivo | El mismo de (a) mientras tanto |

**C13 — Clase «comercial» (D-POR-06)**
| | (a) Regla aprobada (ARC-040) | (b) Como LID |
|---|---|---|
| **Qué pasa** | Compartido (lo ven el laboratorio y el dentista) o interno (solo el personal) | Además «comercial»: el portal la ve solo si ve importes; en el laboratorio, solo con permiso de precios |
| **Reglas de otra SPEC que cambian** | Ninguna | **Tres:** ARC-040, ARC-041 y ORD-140; y una regla nueva de quién del personal la ve |
| **Riesgo** | Una cotización en PDF que sube el laboratorio como compartida la ve también el personal sin «ver precios» | El dentista independiente siempre ve sus importes (GEN-024): en la ola 1a, «comercial» es igual que «compartido» para él; solo cambia para el personal y para las clínicas (ola 2) |

**Choque entre GEN-205 y GEN-040 — Contraseñas de los dentistas al migrar (D-POR-09)**
| | (a) Regla aprobada (GEN-203, GEN-205) | (b) Invitación para activar |
|---|---|---|
| **Qué pasa** | El dentista entra con su contraseña de WL; al entrar se vuelve a guardar con el método nuevo y sigue siendo la misma. Pasados 90 días sin entrar, deja de servir y la restablece con el enlace de GEN-036 | La contraseña de WL de las cuentas de dentista no se trae. Al migrar su laboratorio, cada dentista con un correo real recibe una invitación para activar su cuenta en 2.0 y fija su contraseña |
| **Qué regla aprobada choca** | GEN-040 y ACC-040: nadie conoce la contraseña de otro, **porque una cuenta trabaja con varios laboratorios** y quien la conociera entraría como esa persona en otro laboratorio. En WL el laboratorio fijó la contraseña de cada dentista (R3) | — |
| **Reglas de otra SPEC que cambian** | Ninguna | **Tres:** GEN-205 (excepción para las cuentas de dentista), la salvedad de GEN-203 y el «no se le pide nada al usuario» de GEN-035. GEN-201 ya lo hace así para los dueños |
| **Riesgo** | Quien en el laboratorio puso la contraseña puede entrar como el dentista mientras él no la cambie, sin plazo. Si el mismo dentista trabaja con otro laboratorio en 2.0, también entra a ese (GEN-006) | La invitación va a un correo que en WL escribió el laboratorio y nadie verificó: si está mal, otra persona ve todo el historial de la ficha. Por eso, **condiciones de (b):** se invita solo a correos cuyo control quedó probado en WL (por ejemplo, una recuperación de contraseña por enlace completada; un inicio de sesión no basta, porque pudo hacerlo el personal), o un titular confirma la lista por lote con el aviso de CLI-028 («quien acepte verá todo el historial»); si el correo ya tiene cuenta en 2.0, la invitación se acepta con esa cuenta (ACC-051); y el laboratorio deja fijada la configuración del portal (POR-001) antes de invitar |
| **En las dos** | Los dentistas con correo de relleno `sin-correo.invalid` (MIN-POR-003) no entran: su contraseña nadie la conoce y su correo no recibe nada. Quedan como fichas sin portal hasta que el laboratorio los invite con un correo real | Igual |
| **Fuera de POR** | El personal de WL tiene el mismo problema: el administrador de WL fija contraseñas (MIN-ROL-009, MIN-ROL-010). Va a MIG y a ACC en «Para la sesión principal» | — |

**Decidido por David (2026-12-18): (a), con un cuidado.** La cuenta migrada entra con su contraseña de WL, pero en su
primera entrada pone una nueva antes de usar nada y se le avisa por correo (POR-011). Las condiciones de (b) ya no
aplican. El personal migrado tiene el mismo problema y se decide en MIG.

### 8.3 Tres dudas, con la opción más segura (por confirmar)
David las dejó para este paquete el 2026-12-18; no detienen la aprobación. Cada una lleva escrita la opción más segura,
marcada «por confirmar».
1. **Dentista dado de baja que vuelve** (POR-012): ACC-053 ya decide que lo devuelve un titular, sin crear otra
   relación. Lo que queda: la opción más segura es que, al reabrirse, el dentista **acepte otra vez con un enlace a su
   correo** antes de entrar, para confirmar que sigue siendo él. La otra opción: que entre directo, porque el titular
   ya reconfirmó su propia identidad.
2. **El laboratorio apaga el portal después de habilitarlo** (POR-001): se cortan las sesiones desde la siguiente
   petición, las invitaciones pendientes dejan de servir y no salen avisos; órdenes y mensajes se quedan. Otras
   opciones: dejar terminar las sesiones abiertas (hasta 12 horas); o solo impedir invitaciones nuevas.
3. **Topes del portal sin valor** (POR-060): el portal solo se abre en un ambiente marcado como desarrollo o pruebas (staging cuenta
   como real) hasta que tengan valor los topes de ORD-013, MEN-015 y POR-048. Otras opciones: que el plan fije valores de partida; o abrir
   sin topes y ponerlos después.

### 8.4 Lo que tiene uno y no el otro (secciones 9 y 10 del minado)
Ninguno se descarta en silencio.

| Qué | Lo tiene | Ola recomendada | Por qué |
|---|---|---|---|
| Borrador, devolver y reenviar | LID | Decisión C1 (D-POR-01) | Choca con ORD |
| Solicitudes de cambio y de cancelación | LID | Decisión C2 (D-POR-02) | Choca con ORD |
| Cotización aceptada | LID | Decisión C3 (D-POR-03) | Choca con ORD |
| Estado de cuenta | LID | **1b**, con COB, en su forma (c) (D-POR-07) | COB es de la 1b |
| Secciones del portal que el laboratorio elige por cliente (LID-POR-019) | LID | **Después**, con CLN | Para el independiente de la 1a solo hay una sección (órdenes) |
| Resumen por tipos de trabajo (LID-POR-023) | LID | **Después** (reportes) | No hace falta para migrar |
| Convertir un presupuesto en orden (LID-POR-044) | LID | **Después**, si se piden presupuestos | 2.0 no tiene presupuestos |
| Recepción automática de un pedido solo digital (LID-POR-045) | LID | **Después** | ORD no tiene registro de recepción |
| Calendario de disponibilidad (MIN-POR-011) | WL | **1b**, con PRO (PRO-087, borrador) | Los laboratorios de WL que lo usan van a migrar |
| Estación actual visible (MIN-POR-012) | WL | Lo decide D-PRO-09 (borrador) | No hay estaciones en la 1a |
| Archivar desde el portal (MIN-POR-027) | WL | No: decidido (D-ORD-21) | — |
| Varios laboratorios por cuenta (MIN-POR-036) | WL, a medias | **1a**: decidido (GEN-006, ACC-004) | — |
| Pagos y saldos por orden (MIN-POR-029, 030) | WL | **1b**, con COB (COB-070, borrador) | — |
| Correo al aprobar y al entregar (MIN-POR-046) | WL | **1a** (D-POR-08) | Sin push en la 1a |

### 8.5 Lecturas confirmadas por David (2026-12-18)
1. Los códigos `portal_sin_habilitar`: 422 al invitar y 403 al elegir el laboratorio (POR-001).
2. Aceptar una invitación tiene tope de intentos (POR-003).
3. Cerrar sesión no depende del estado del laboratorio (POR-005).
4. El portal usa los mismos nombres de estado que ORD (POR-034).
5. El portal recibe solo una lista cerrada de campos por respuesta (POR-024).
6. Las listas del portal traen como máximo 100 filas por página (POR-060).

## 9. Para la sesión principal
Son propuestas: lo que cambia otro documento lo aplica la sesión principal.
- **SPEC general §5, fila POR:** `SPEC-PORTAL.md`; depende de ACC, ORD, CLI, CAT, ARC, MEN y NOT; ola 1a; estado **aprobada (David,
  2026-12-18)**.
- **`docs/LISTA-ARRANQUE.md`, fila 1:** el código de error es `portal_sin_habilitar` (POR-001).
- **`docs/PREGUNTAS-CLIENTE.md`:** si algún laboratorio recibe archivos DICOM (D-POR-05, decidido por David que va ahí).
- **Dudas de 8.3** (dado de baja que vuelve, apagado posterior y topes): opción más segura escrita, por confirmar con
  David; no detienen la fusión.
- **CAT-025:** la lectura «el dentista ve sus precios antes de pedir» quedó confirmada por David (2026-12-18, D-POR-03).
- **GEN-035, GEN-203 y GEN-205** (D-POR-09 a, con cuidado): las cuentas de dentista migradas de WL ponen una contraseña
  nueva en su primera entrada a 2.0 y reciben un correo de aviso (POR-011); cambia el «no se le pide nada al usuario»
  de GEN-035 para ellas, y GEN-203 y GEN-205 lo citan.
- **Catálogo de NOT (NOT-001):** los tipos de POR-050 y POR-051, según D-POR-08, y el aviso «tu contraseña cambió» de
  POR-011.
- **ACC:** el estado «contraseña por cambiar» de las cuentas migradas y su código `contrasena_por_cambiar` (POR-011)
  son una condición nueva del servicio de inicio de sesión, parecida a la de ACC-036.
- **`docs/LISTA-ARRANQUE.md`, fila propuesta:** los topes de frecuencia del portal (ORD-013, MEN-015, POR-048); si
  faltan, el portal rechaza a los dentistas con 403 `portal_sin_habilitar` (POR-060).
- **ORD, ARC y GEN:** D-POR-01 a D-POR-06 quedaron en lo aprobado; no cambian ORD ni ARC.
- **SPEC-COBRANZA (carril B):** D-COB-09 quedó resuelta con D-POR-07 (c): resumen sumado por el servidor, ola 1b (POR-038).
- **SPEC-PRODUCCION (carril B):** D-PRO-09: el dentista no ve la estación (POR-032).
- **MIG y ACC:** el personal migrado de WL tiene el mismo problema de contraseñas fijadas por el administrador; se decide en MIG (D-POR-09).
- **Riesgo aceptado del segundo factor del dentista (POR-006):** volver a pesarlo cuando el dentista vea saldos con COB.
- **MIG:** regla nueva de POR-011: la credencial de WL solo se carga en una cuenta que crea la migración; si el correo
  ya tiene cuenta en 2.0, no se toca su contraseña y la relación se abre por invitación. Antes de invitar o dejar entrar a los dentistas de un laboratorio migrado, ese laboratorio fija la configuración del portal (POR-001, LISTA-ARRANQUE fila 1); D-POR-09; los dentistas con correo de relleno (MIN-POR-003); la marca de archivado no pasa (ORD-125).
- **Decisiones:** registrar las respuestas de David del 2026-12-18 al paquete D-POR (01 a, 02 a, 03 c, 04 a, 05 a,
  06 a, 07 c, 08 a, 09 a con cuidado) y las 6 lecturas confirmadas; y la misma fila de SPEC-MENSAJES sobre la instrucción de David del 2026-12-15 (LID como base).

## 10. Registro de cambios
- 0.1 (2026-12-18): borrador del carril C sobre el minado de LID (base) y el de WL (complemento).
- 0.2 (2026-12-18): ronda 1 de `revisor-spec` y `revisor-seguridad`: D-POR-09 replanteado como choque entre GEN-205 y
  GEN-040, con el riesgo real de (a), las tres reglas que cambia (b) y sus condiciones; «Decidido» solo en lo que la
  decisión dice (POR-020, 023, 036, 040 a 042, 044, 046); urgencia con porcentaje mayor que 0 (POR-043); orden de
  comprobaciones y apagado posterior (POR-001); freno de GEN-033 (POR-003); correos (POR-007); alcance de la llave
  (POR-010); riesgo aceptado del segundo factor (POR-006); separación por ficha (POR-023); identificadores (POR-024);
  riesgos de D-POR-02 (b) y D-POR-03 (c); tope de listas y del hilo (POR-060).
- 0.2.1 (2026-12-18): menores de la ronda 2: versión del encabezado; ORD-003 es lectura confirmada (POR-040);
  condición del correo en D-POR-09 (b) y configuración del portal antes de invitar; el freno por invitación solo
  baja el ritmo (POR-003); el 409 no devuelve la operación original (POR-010).
- 0.3 (2026-12-18): **aprobada por David.** Paquete: 01 a, 02 a, 03 c, 04 a, 05 a, 06 a, 07 c (ola 1b), 08 a, 09 a
  con cuidado; lecturas de 8.5 confirmadas. Nuevos POR-011 (contraseña nueva en la primera entrada del migrado),
  POR-012 (baja que vuelve), POR-048 (costo estimado) y POR-049 (liga a la original); POR-032 y POR-038 decididos;
  tres dudas de 8.3 con la opción más segura, por confirmar; referencias a D-ORD-01, D-ORD-22 y D-ORD-24.
- 0.3.1 (2026-12-18): ronda 3: POR-011 deja cerrar sesión, prohíbe el alta del segundo factor en ese estado, cierra
  todas las sesiones, aplica GEN-034 y solo vale en cuentas creadas por la migración; POR-012 sigue ACC-053 (un
  titular reabre, sin invitación nueva); POR-060 separa los topes de frecuencia y dice cómo se rechaza; liga solo a su
  ficha; ACC, NOT y LISTA-ARRANQUE en la sección 9.
- 0.3.2 (2026-12-18): ronda 4: POR-040 ya no da por hecho el cambio de D-ORD-01 (no está en ORD); POR-011 sigue
  ACC-011 (la sesión actual sigue) y cita ACC-012; la regla de la cuenta existente va a MIG; el dentista no ve la
  liga a la original en la 1a (POR-031, POR-049, ORD-145); POR-060 nombra los ambientes.
