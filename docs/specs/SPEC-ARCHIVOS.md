# SPEC — Módulo Archivos (prefijo ARC)

- **Versión:** 0.3 (borrador del carril C; **no aprobada**) · **Fecha:** 2026-12-13 · **Depende de:** LAB (el
  laboratorio y su logotipo), ACC (permisos) y AUD (bitácora). ORD depende de este módulo.
- **Fuentes:**
  - SPEC general (GEN-002 a GEN-004, GEN-012, GEN-015 a GEN-017, GEN-022, GEN-100, GEN-101, GEN-104 a GEN-106, GEN-110,
    GEN-130, GEN-131, GEN-133, GEN-150, GEN-160, GEN-170 a GEN-173); SPEC de LAB (LAB-012, LAB-016, LAB-041, sección 8c
    punto 4); SPEC de AUD (AUD-005, AUD-011, AUD-023, AUD-034); ADR-0007 (protecciones del navegador).
  - **Minado del 2026-12-13** (`docs/specs/minado/archivos-2026-12-13.md`): Web-LABDEN (WL) leído en `origin/main`
    `4c0a32d`, y LID leído en `dev` `b6836c7c`. Los códigos `MIN-ARC-nnn`, `MIN-ARC-Lnn` y `R n` remiten a ese informe.
    De LID solo se toman mecanismos genéricos.
- **Convenciones:** las de la SPEC general, más tres marcas propias de este borrador:
  - **«Propuesta (D-ARC-n)»**: ninguna decisión lo dice todavía; se propone y **David lo decide** (sección 7). Lo que
    hace WL es evidencia, no decisión.
  - **«Lectura por confirmar»**: interpretación del agente sobre una regla ya escrita; no es decisión de David.
  - **«Pendiente»**: no se construye hasta que se decida.

**Estado de los requisitos:** todo este borrador está **por validar**. Las reglas de otras SPEC que se citan con su ID
**conservan el estado que tienen en su documento** (decidido, por validar o pendiente): citarlas aquí no las vuelve
decididas. Lo que aquí es nuevo va marcado como propuesta, lectura por confirmar o pendiente.

## 1. Objetivo
El módulo ARC es el **servicio común de archivos**: recibe, guarda, entrega y retira los archivos que usan los demás
módulos. En la ola 1a son dos usos: el **logotipo del laboratorio** (LAB-012) y los **archivos de una orden**
(escaneos, fotos, recetas; módulo ORD). Los archivos de una orden pueden llevar datos de pacientes, que son datos
sensibles de salud (GEN-131).

ARC **no decide quién tiene acceso a una orden**: eso lo fija la SPEC de ORD. ARC fija las reglas que valen para todo
archivo: a qué laboratorio pertenece, qué se acepta, cómo se comprueba, cómo se entrega y qué pasa al retirarlo.

**Qué corrige de Web-LABDEN** (no se hereda): archivos sin laboratorio propio en la base (R13); logotipo en un almacén
público y aceptando cualquier dirección (R4, R12); personal que sube y borra sin ningún permiso (R3); enlaces de
descarga que sirven sin sesión y con el nombre del archivo en la dirección (R6, R9); una comprobación de tipo que
puede dejar el servicio sin responder (R1); y una limpieza que se atasca (R2).

**Qué entra en la ola 1a:**
- las reglas comunes de pertenencia, guardado y aislamiento (ARC-001 a ARC-006);
- qué se acepta y cómo se comprueba (ARC-010 a ARC-019);
- la subida (ARC-020 a ARC-025) y la entrega (ARC-030 a ARC-035);
- retirar un archivo (ARC-050 a ARC-052);
- la visibilidad de un archivo, **si David la aprueba** (ARC-040, ARC-041): nace con ARC, porque ORD y POR, que la
  usan, también son de la ola 1a;
- el logotipo (ARC-060 a ARC-063) y la bitácora del módulo (ARC-080, ARC-081).

**Qué no entra en la ola 1a** (se escribe para no perderlo):
- el borrado físico y los plazos de conservación: pendientes (ARC-053 a ARC-056);
- los enlaces sin sesión, si llegan con la exportación de un laboratorio en la ola 1b (ARC-070);
- el antivirus, según lo que decida David (ARC-018);
- la cuota de almacenamiento por laboratorio (ARC-015);
- adjuntos en mensajes (en WL la columna existe pero no se usa; lo decide la SPEC de MEN) y la integración con
  Exocad (EXO, ola 2).

## 2. Usuarios y permisos
| ID | Rol | Puede | No puede |
|---|---|---|---|
| ARC-R01 | Personal con acceso a la orden (lo fija ORD) y el permiso **«subir archivos a órdenes»** (propuesta, D-ARC-05) | Subir archivos a esa orden. Retirar los que él mismo subió. | Retirar archivos que subió otra persona. |
| ARC-R02 | Personal con acceso a la orden y el permiso **«retirar archivos de otros»** (propuesta, D-ARC-05) | Retirar cualquier archivo de esa orden, también el que subió el dentista. Restaurarlo, si David aprueba la restauración (ARC-052). | Borrarlo físicamente: nadie lo hace desde la aplicación (ARC-053). |
| ARC-R03 | Personal con acceso a la orden, sin esos permisos | Ver y descargar sus archivos, según la visibilidad (ARC-040). | Subir ni retirar. |
| ARC-R04 | Dentista independiente (portal) | **Propuesta (D-ARC-15)**, como en WL: en **sus** órdenes, ver, descargar y subir archivos, y retirar **solo los que él subió** (WL MIN-ARC-013, MIN-ARC-015). | Ver archivos internos del laboratorio, si existen (ARC-040). Nada de órdenes ajenas (GEN-004, GEN-024). |
| ARC-R05 | Personal con **«configurar el laboratorio»** (LAB-R03) | Subir, cambiar y quitar el logotipo (ARC-060). | — |
| ARC-R06 | Todo el personal y los usuarios del portal de ese laboratorio | Ver el logotipo de su laboratorio (LAB-R04, LAB-R05). | Ver el de otro laboratorio. |
| ARC-R07 | Operador de la plataforma | En modo acompañamiento, solo ver y descargar, y cada consulta queda en la bitácora (GEN-110). **Pendiente** de cómo lee el operador un módulo (SPEC general §7). | Subir, retirar o restaurar. Ver archivos fuera del modo acompañamiento (GEN-011). |

- En WL el personal **no necesita ningún permiso** para subir ni para borrar archivos: quien ve la orden puede borrar
  el escaneo que mandó el dentista (R3). GEN-012 y GEN-015 piden un permiso por acción; por eso se proponen dos.
- **Qué roles de partida traen cada permiso** es propuesta (D-ARC-05), no decisión.
- **Efecto de agregar permisos (ACC-044):** un permiso nuevo entra en la plantilla de los laboratorios nuevos; en un
  laboratorio que ya existe solo lo recibe solo el rol Administrador (si no fue editado), y a los demás roles les llega
  como **sugerencia** que un titular acepta. Ese mecanismo de sugerencias todavía no está construido: lo estrena el
  primer módulo que agregue un permiso. Si ARC es ese módulo, lo construye o espera a quien lo construya (D-ARC-05).

## 3. Requisitos

### 3.1 Pertenencia, guardado y aislamiento (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-001 | Cada archivo, y cada miniatura, pertenece a **un solo laboratorio** y guarda su propio `laboratorio_id`. No depende de cruzarse con la orden para saber de quién es. La base impide leerlo o cambiarlo desde otro laboratorio. | Prueba de aislamiento contra base real (plantilla de `pruebas/plantillas/`): desde A, cero archivos de B; insertar un archivo con el laboratorio de B se rechaza. | GEN-002, GEN-100, GEN-101; corrige WL MIN-ARC-031 y R13 |
| ARC-002 | Cada archivo cuelga de **un solo registro dueño** (hoy: un laboratorio, por su logotipo, o una orden). **La base impone que el dueño sea del mismo laboratorio** que el archivo (llave compuesta con el laboratorio, ADR-0002); por eso cada tipo de dueño tiene su propia referencia, no una referencia genérica. Lo mismo vale para la miniatura respecto de su archivo y para quien lo subió. Toda operación sobre un archivo comprueba primero el acceso de la sesión a ese registro, con la regla del módulo dueño. Un archivo ajeno, de otra orden o inexistente responde **«no encontrado»**, igual en los tres casos. | Prueba en SQL contra base real: insertar un archivo con el laboratorio A que cuelga de una orden de B se rechaza; igual una miniatura o un «quién lo subió» de otro laboratorio. Prueba de API por operación (listar, subir, descargar, retirar): con un identificador de archivo de otro laboratorio, de otra orden del mismo laboratorio y uno inexistente, las tres respuestas son idénticas (404). | GEN-004, GEN-100, GEN-101, GEN-104; ADR-0002 («Reglas para cada migración»: las tablas hijas llevan llave compuesta); WL MIN-ARC-031 (tabla de rutas: WL ya responde 404); LID MIN-ARC-L08 |
| ARC-003 | El lugar donde se guarda el contenido lo pone **el servidor**: lleva el laboratorio y un identificador aleatorio. **Nunca** lleva el nombre que dio el usuario ni datos personales. La base comprueba que ese lugar empieza por el laboratorio de la fila, y no se puede cambiar después. | Prueba: subir un archivo con un nombre con datos personales; el lugar guardado no lo contiene. Prueba en SQL: una fila cuyo lugar no empieza por su laboratorio se rechaza; cambiar el lugar se rechaza. | GEN-130; LAB sección 8c punto 4; WL MIN-ARC-022 (ya lo cumple); LID MIN-ARC-L13 |
| ARC-004 | Todo el contenido se guarda en un almacén **privado**: ningún archivo, tampoco el logotipo, tiene una dirección pública. Solo el servidor habla con el almacén. | Prueba: pedir el contenido sin sesión responde 401; no existe ninguna dirección que entregue un archivo sin pasar por las reglas de la sección 3.4. Revisión de la configuración del almacén en el plan de despliegue. | LAB-012 (logotipo solo con sesión, decidido D-LAB-10); corrige WL MIN-ARC-033 y R12 |
| ARC-005 | El almacén al que se escribe sale **solo de la configuración del servidor**. Fuera del desarrollo local no hay valor por omisión: si falta, el sistema no arranca. Un archivo no se sobrescribe nunca: cada subida crea uno nuevo. | Prueba: arrancar sin el destino configurado falla con error de configuración; subir dos veces el mismo archivo crea dos. | GEN-150; LID MIN-ARC-L13, MIN-ARC-L14; WL MIN-ARC-020 (sin sobrescritura) |
| ARC-006 | El contenido **viaja cifrado** entre las partes del sistema (GEN-132). **Propuesta (D-ARC-06):** además se guarda **cifrado en el almacén**; GEN-132 solo habla de las conexiones. **Pendiente** (D-ARC-12): si los archivos entran en los objetivos de respaldo de GEN-170 a GEN-173 y en la restauración de un solo laboratorio (GEN-171). | Revisión en el plan de despliegue: la conexión con el almacén verifica el certificado y no tiene opción de desactivarlo; si se aprueba, el almacén tiene el cifrado en reposo activado. El respaldo, cuando se decida. | GEN-132 (por validar); cifrado en reposo: LID MIN-ARC-L13; GEN-170 a GEN-173 no dicen si cubren archivos |

### 3.2 Qué se acepta y cómo se comprueba (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-010 | Hay una **lista cerrada de tipos** por uso. Lo que no está en la lista se rechaza. **Propuesta (D-ARC-01)** para archivos de orden: imágenes PNG, JPEG y WebP; PDF; y modelos 3D STL y PLY, como WL. Para el logotipo: PNG, JPEG y WebP, **nunca SVG**. HTML, SVG, comprimidos y programas no están en ninguna lista. | Prueba por tipo: cada tipo de la lista se acepta; SVG, HTML, ZIP y un ejecutable se rechazan (422). El caso de un archivo disfrazado con el inicio de un tipo permitido está en ARC-011. | WL MIN-ARC-001, MIN-ARC-032; LAB sección 8c punto 4 (sin SVG) |
| ARC-011 | El tipo de un archivo se decide por **su contenido**, no por su nombre ni por el tipo que declara el navegador. Si el contenido no es de un tipo de la lista, se rechaza. **Hueco conocido de WL (R7), que no se hereda en silencio:** WL reconoce un PDF o un modelo PLY solo por su inicio, así que un programa o un comprimido que empiece con ese inicio se guarda tal cual. **Propuesta (D-ARC-11):** para PDF, STL y PLY se comprueba la **estructura del archivo completo**, con el costo acotado de ARC-016. Mientras David no lo decida, el hueco queda **pendiente** y declarado. | Prueba: un programa renombrado a `.png` se rechaza; una imagen PNG con nombre `.pdf` se guarda como PNG. Si se aprueba la propuesta: un comprimido y un programa precedidos del inicio de un PDF y de un PLY se rechazan. | WL MIN-ARC-007, MIN-ARC-008; WL R7. Lectura por confirmar: LID exige además que la extensión coincida (MIN-ARC-L01); aquí se propone lo de WL |
| ARC-012 | **Propuesta (D-ARC-16)**, como WL: las **imágenes se vuelven a codificar** antes de guardarlas: se guarda la versión nueva, enderezada y **sin metadatos** (por ejemplo, sin ubicación ni datos de la cámara). Se rechazan las animadas, las dañadas y las que pasen un máximo de píxeles (valor: D-ARC-02). | Prueba: una imagen que pasa el máximo de píxeles se rechaza sin agotar la memoria; una foto con metadatos de ubicación se guarda sin ellos; una imagen animada y una dañada se rechazan. | WL MIN-ARC-009; LID MIN-ARC-L06 |
| ARC-013 | Cada tipo tiene un **tamaño máximo**, y hay un máximo absoluto para la petición completa (valor: D-ARC-02), que se rechaza **antes de leerla**. Los límites se imponen en el servidor; el navegador solo avisa antes. **Propuesta (D-ARC-02)**: los de WL: 10 MiB para imágenes y PDF, 30 MiB para modelos 3D, 2 MiB para el logotipo. | Prueba por tipo: un archivo justo en el límite se acepta y uno que lo pasa se rechaza (413), también llamando al servicio sin el navegador. | WL MIN-ARC-002, MIN-ARC-003, MIN-ARC-006, MIN-ARC-009, MIN-ARC-032; LID MIN-ARC-L02 |
| ARC-014 | Una orden tiene un **máximo de archivos sin retirar**. El conteo se hace en la misma operación que guarda el archivo, para que varias subidas a la vez no lo pasen. **Propuesta (D-ARC-03)**: 20, como WL. | Prueba contra base real: con la orden en el máximo menos uno, dos subidas a la vez: una entra y la otra se rechaza. | WL MIN-ARC-004; corrige R8 (caso 2) |
| ARC-015 | **Cuota de almacenamiento por laboratorio: pendiente (D-ARC-03).** WL no tiene. Desde la ola 1a el sistema **lleva la cuenta** de cuánto ocupa cada laboratorio, contando también lo retirado que siga guardado, para poder decidir después. El contenido huérfano (ARC-020) **queda fuera** de esa cuenta, porque no tiene registro: lo mide la revisión de ARC-056. | Prueba: tras subir y retirar, el total del laboratorio refleja lo que sigue guardado. | WL MIN-ARC-005; R8 (caso 1) |
| ARC-016 | Comprobar un archivo **nunca puede dejar el servicio sin responder**: toda comprobación de contenido tiene un costo acotado y proporcional al tamaño del archivo. | Prueba: el archivo más grande permitido de cada tipo, armado para el peor caso de la comprobación, se acepta o se rechaza dentro de un tiempo máximo fijado en la prueba, y otras peticiones se atienden mientras tanto. | Corrige WL R1 (un solo archivo puede dejar sin servicio a todos los laboratorios; deducido del código, no reproducido) |
| ARC-017 | El servidor comprueba la **sesión, el permiso y el acceso al registro dueño antes de leer el contenido** y antes de comprobarlo. | Prueba: una subida sin permiso, o a una orden ajena, se rechaza sin que el servidor procese el archivo (la respuesta llega aunque el archivo sea inválido). | LID MIN-ARC-L03; corrige el orden de WL (R1: valida el contenido antes de comprobar la orden) |
| ARC-018 | **Antivirus o análisis del contenido: pendiente (D-ARC-11).** WL no tiene (R7). Es probable que sea un servicio pagado: lo decide David. No sustituye la comprobación de estructura de ARC-011. | — | WL R7; LID tampoco lo tiene en lo leído |
| ARC-019 | Los PDF y los modelos 3D se guardan **tal cual** llegaron (no se pueden limpiar como las imágenes). Por eso **nunca se muestran dentro de la página**: siempre se entregan como descarga (ARC-031). | Prueba: la respuesta de un PDF trae la indicación de descarga, no de vista en línea. | WL MIN-ARC-010, MIN-ARC-019 |

### 3.3 Subida (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-020 | Una subida termina **completa o no deja nada a la vista**: si el contenido se guardó pero el registro no, ese contenido queda **sin registro** (huérfano, ARC-056): no aparece en ninguna lista, no se puede descargar por ninguna ruta y no cuenta para el máximo de la orden. La aplicación **no lo borra** (ARC-053). Si la orden dejó de existir o de ser accesible mientras tanto, responde «no encontrado». | Prueba: con el guardado del registro (o de la bitácora, ARC-080) fallando, no queda registro, la lista no cambia y ninguna ruta entrega ese contenido. | WL MIN-ARC-024 (WL sí borra el contenido; aquí no, por ARC-053). Lectura por confirmar |
| ARC-021 | El **nombre original** y la **descripción** que escribe el usuario son datos del laboratorio y pueden traer el nombre de un paciente: se tratan como **datos personales**. El nombre se guarda saneado y con un largo máximo; nunca aparece en el lugar de guardado (ARC-003), en una dirección web, en registros técnicos ni en la bitácora. | Prueba: subir un archivo con nombre de 300 caracteres, barras y saltos de línea; se guarda saneado y recortado. Revisión de las respuestas y registros: el nombre solo aparece en el cuerpo de la respuesta a quien puede ver el archivo. | GEN-130; WL MIN-ARC-023; LID MIN-ARC-L04; corrige WL R6. El largo máximo (200, como LID) es lectura por confirmar |
| ARC-022 | **Propuesta (D-ARC-13):** de cada archivo se guarda su **huella** (SHA-256) al subirlo y se comprueba al entregarlo; si no coincide, no se entrega y queda un aviso para operación. Sirve también para comprobar la migración. | Prueba: alterar el contenido guardado hace que la descarga falle sin entregar nada. | LID MIN-ARC-L12; WL no lo tiene |
| ARC-023 | **Propuesta (D-ARC-16)**, como WL: de cada **imagen** se genera una **miniatura**. Si falla, la subida sigue y la lista muestra el archivo sin miniatura. La miniatura sigue las mismas reglas de pertenencia, guardado, entrega y retiro que su archivo. | Prueba: con la miniatura fallando, el archivo queda subido; la miniatura de un archivo ajeno responde 404. | WL MIN-ARC-011, MIN-ARC-012 |
| ARC-024 | Hay un **tope de subidas por persona** en un periodo corto. **Propuesta (D-ARC-14)**: 10 por minuto, como WL. | Prueba: la subida que pasa el tope responde 429 y no guarda nada. | WL MIN-ARC-036 |
| ARC-025 | **Propuesta (D-ARC-14):** repetir una subida por un reintento de la red **no crea un duplicado**. Cómo se logra lo fija el plan. | Si se aprueba: la misma subida enviada dos veces con la misma marca deja un solo archivo. | LID MIN-ARC-L05; WL no lo tiene |

### 3.4 Entrega (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-030 | Ver o descargar un archivo exige **sesión**, y el acceso se comprueba **en cada entrega**: quien pierde el acceso (baja, suspensión, cambio de permisos, cierre de sesión) deja de poder descargar desde su siguiente petición, y un archivo retirado deja de entregarse al instante. **Propuesta (D-ARC-04):** la entrega pasa por la aplicación; no se reparten direcciones del almacén. | Prueba: con una dirección de descarga obtenida antes, tras cerrar sesión, tras la baja y tras retirar el archivo, la descarga falla. | GEN-014; LAB-012; LID MIN-ARC-L09; corrige WL R9 (el enlace sirve 15 minutos sin sesión, también tras la baja o el retiro). Si D-ARC-04 elige enlaces firmados, este requisito se reescribe |
| ARC-031 | La respuesta de una entrega lleva las protecciones del navegador: el tipo sale de la lista cerrada (nunca del archivo); se indica **no adivinar el tipo**; todo lo que no sea una imagen ya recodificada se entrega **como descarga**; lleva una política de contenido que no deja ejecutar nada; y **no se guarda en caché** compartida. | Prueba: cabeceras de la respuesta para una imagen, un PDF y un modelo 3D. | GEN-133; ADR-0007; LAB sección 8c punto 4; LID MIN-ARC-L10; WL MIN-ARC-019 |
| ARC-032 | El nombre con el que se descarga un archivo viaja en la respuesta, **nunca en la dirección**. | Prueba: ninguna dirección de descarga contiene el nombre original. | GEN-130; corrige WL R6 |
| ARC-033 | La **lista de archivos** de un registro devuelve, de cada uno: identificador, nombre original, tipo, tamaño, quién lo subió (su nombre en el laboratorio, ACC-003) y cuándo. **No devuelve** el lugar de guardado. | Prueba: la respuesta no trae el lugar de guardado ni correos. | GEN-130; informe de minado, sección 3, viñeta posterior a MIN-ARC-021 (WL sí devuelve la ruta interna de guardado; no se hereda) |
| ARC-034 | **Propuesta (D-ARC-08):** cada **descarga** de un archivo de una orden queda en la bitácora del laboratorio (quién, qué archivo, cuándo). Ver la lista y las miniaturas no. | Prueba: descargar deja una entrada; listar no. | GEN-131 (datos sensibles de salud); LID MIN-ARC-L11. WL no registra (MIN-ARC-021). GEN-120 no pide registrar lecturas, y AUD-034 decidió no registrar las consultas de la bitácora |
| ARC-035 | En **modo acompañamiento** el operador solo ve y descarga, y cada consulta queda en la bitácora (GEN-110). Subir y retirar se rechazan. **Pendiente** de cómo lee el operador un módulo (SPEC general §7). | Cuando se resuelva el pendiente: prueba de que subir y retirar se rechazan y de que cada descarga deja su entrada. | GEN-110, GEN-011; WL MIN-ARC-013 (el modo fantasma ve y no escribe); corrige WL R10 |

### 3.5 Visibilidad de un archivo (propuesta; si se aprueba, ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ARC-040 | **Propuesta (D-ARC-07):** cada archivo de una orden tiene una **clase de visibilidad**: *compartido* (lo ven el laboratorio y el cliente) o *interno* (solo el personal del laboratorio). Lo que sube un usuario del portal es siempre compartido; el personal elige la clase al subir. Si se aprueba, la clase **nace con ARC en la ola 1a**, para que ORD y POR (también de la ola 1a) no se construyan sin ella. En WL no existe: el dentista ve todo lo que sube el laboratorio (MIN-ARC-014). | Si se aprueba: un archivo interno no aparece en la lista del portal y su descarga desde el portal responde 404; un archivo subido desde el portal queda compartido. | GEN-022 (el portal nunca ve las notas internas; extenderlo a archivos es lectura por confirmar); LID MIN-ARC-L07, MIN-ROL-017 |
| ARC-041 | Si se aprueba ARC-040: la clase es **obligatoria** al guardar (no hay archivos sin clase); si por un error existiera uno, se niega al portal. Cambiar la clase exige «retirar archivos de otros» (propuesta, D-ARC-05) y queda en la bitácora. | Prueba: guardar un archivo de orden sin clase se rechaza en la base; un archivo interno no se entrega al portal. | LID MIN-ROL-017 («sin clasificación verificada se niega») |

### 3.6 Retirar, restaurar y conservar
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-050 | **Propuesta (D-ARC-09):** **retirar** un archivo lo quita de las listas y de las descargas **al instante**, pero no borra su contenido. Queda quién lo retiró y cuándo. Dos retiros a la vez dejan un solo registro. *(Ola 1a.)* | Prueba: tras retirarlo, no aparece ni se descarga (404); la bitácora tiene una sola entrada aunque se pida dos veces. | WL MIN-ARC-026; LID MIN-ARC-L15 |
| ARC-051 | **Quién retira un archivo de una orden (propuesta, D-ARC-05 y D-ARC-15):** cada quien, lo que él mismo subió; lo que subió otra persona, solo el personal con «retirar archivos de otros». Un usuario del portal nunca retira lo que no subió. Quien **no puede ver** un archivo (por ejemplo, el portal ante uno interno, ARC-040) recibe «no encontrado», no «prohibido», para no revelar que existe. En qué estados de la orden se puede subir y retirar lo fija la SPEC de ORD. Esta regla **no aplica al logotipo** (ARC-063). *(Ola 1a.)* | Prueba de API: un dentista que retira un archivo compartido del laboratorio recibe 403 y, si el archivo es interno, 404; personal sin el permiso que retira el archivo de otro recibe 403; con el permiso, se retira. | WL MIN-ARC-015; corrige WL R3; WL MIN-ARC-016 (en WL no depende del estado de la orden) |
| ARC-052 | **Propuesta (D-ARC-10):** un archivo retirado se puede **restaurar** mientras su contenido siga guardado, con el permiso «retirar archivos de otros». Si la orden ya está en su máximo de archivos (ARC-014), la restauración se rechaza. Queda en la bitácora. WL no tiene restauración (R3). | Si se aprueba: restaurar lo devuelve a la lista; sin el permiso, 403; con la orden en su máximo, se rechaza (409). | Propuesta nueva; WL R3 («no se encontró ruta para restaurarlo») |
| ARC-053 | **Borrado físico y plazo de conservación: pendiente (D-ARC-09).** Depende de las obligaciones sobre datos de pacientes (GEN-131) y de la purga (GEN-160). **Mientras no se decida, no se borra físicamente ningún contenido**, y nadie puede borrarlo desde la aplicación. | Prueba en la ola 1a: no existe operación que borre contenido; la cuenta de la aplicación no puede borrar del almacén. | GEN-131, GEN-160; AUD-060 (mismo criterio en la bitácora). Material: WL borra a los 30 días del retiro, pero con la limpieza apagada (MIN-ARC-027, R2) |
| ARC-054 | Cuando exista la limpieza: trabaja **por lotes, avanza siempre** aunque haya muchos pendientes, y **avisa si falla**; un fallo suyo no tumba otras tareas. | Prueba (cuando se construya): con más pendientes que un lote, cada corrida borra un lote. | Corrige WL R2 (con más de 100 pendientes no borra ninguno, todos los días) |
| ARC-055 | Qué pasa con los archivos al **eliminar una orden** lo fija la SPEC de ORD; al **purgar un laboratorio**, la de LAB (LAB-051). ARC da la operación: primero se marca en la base y después se borra el contenido, con reintentos, para que nunca queden registros que apunten a contenido borrado. **Pendiente** con ARC-053. | — | Corrige WL R11; material: WL MIN-ARC-028 (al eliminar una orden borra sus archivos aunque la orden se conserve por tener pagos) y MIN-ARC-029 |
| ARC-056 | Contenido **huérfano** (guardado sin registro): una revisión periódica lo detecta y lo informa. Borrarlo sigue ARC-053. **Pendiente.** | — | WL MIN-ARC-030 (programa manual) |

### 3.7 Logotipo del laboratorio (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-060 | El logotipo es una imagen PNG, JPEG o WebP (ARC-010), **siempre** se vuelve a codificar, decida lo que decida David en D-ARC-16 para las imágenes de orden (LAB sección 8c punto 4 pide que el logotipo no pueda traer contenido activo) y tiene su tamaño máximo (ARC-013). Subirlo, cambiarlo o quitarlo exige «configurar el laboratorio» (LAB-015). | Prueba de API: subir, cambiar y quitar; sin el permiso, 403; se rechazan un SVG, un logotipo animado y uno que pasa el máximo de píxeles de D-ARC-02 (MIN-ARC-032). | LAB-012, LAB-015; WL MIN-ARC-032, MIN-ARC-035 |
| ARC-061 | El logotipo **solo puede ser un archivo subido** al sistema. **Nunca se acepta una dirección** (ni externa ni interna) como logotipo. | Prueba: mandar una dirección en lugar de un archivo se rechaza (422) y no cambia nada. | Corrige WL MIN-ARC-034 y R4 (un laboratorio puede provocar que se borre el logotipo de otro, y cargar direcciones externas en la pantalla de los demás) |
| ARC-062 | El logotipo se entrega **solo con sesión de ese laboratorio** (personal y portal), con las reglas de la sección 3.4. No hay ruta pública. | Prueba: sin sesión, 401; con sesión de otro laboratorio, 404. | LAB-012, LAB-R04, LAB-R05 (decidido, D-LAB-10); corrige WL MIN-ARC-033 |
| ARC-063 | Al cambiar o quitar el logotipo, **el anterior se retira** en la misma operación y deja de entregarse. Basta «configurar el laboratorio», lo haya subido quien lo haya subido: no se pide «retirar archivos de otros». El cambio deja **una sola entrada** en la bitácora, «cambió el logotipo» (LAB-016); no se escriben además un «subir» y un «retirar». | Prueba: una persona con «configurar el laboratorio» y sin «retirar archivos de otros» cambia el logotipo que subió otra; el anterior ya no se entrega; la bitácora tiene una sola entrada. | LAB-015, LAB-016; corrige WL R12 (los logotipos viejos siguen públicos) |

### 3.8 Enlaces sin sesión (propuesta)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ARC-070 | **Propuesta (D-ARC-04, opción a):** en la ola 1a **ningún archivo se entrega sin sesión**; ninguna SPEC aprobada lo dice así. Si un módulo necesita después un enlace sin sesión (la exportación de un laboratorio, LAB-041), ese enlace cumple GEN-105 y GEN-106: se puede revocar, deja rastro de cada uso, deja de servir al cerrar sesión en todos lados o cambiar la contraseña, y vence a las 24 horas. Si David elige la opción (b) de D-ARC-04, este requisito se reescribe junto con ARC-030. | Si se aprueba: en la ola 1a no existe ninguna ruta que entregue un archivo sin sesión. | GEN-105 (por validar), GEN-106, LAB-041; corrige WL R5 (15 días, sin revocación, con un enlace directo por cada archivo) |

### 3.9 Bitácora del módulo (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-080 | **Subir, retirar y restaurar** un archivo de una orden quedan en la bitácora del laboratorio, **en la misma operación**: si la bitácora no se puede escribir, el cambio no ocurre. La entrada lleva el identificador del archivo, su tipo y su tamaño; **no** lleva el nombre original ni la descripción. | Prueba: con la bitácora fallando, la subida y el retiro no ocurren; ninguna entrada contiene el nombre del archivo. | AUD-005, AUD-011; WL MIN-ARC-025 (ya lo hace así) |
| ARC-081 | Los tipos de acción de ARC (subir, retirar, restaurar, cambiar logotipo y, si se aprueba D-ARC-08, descargar) se agregan a la lista cerrada de la bitácora en el PR que los construye. | Revisión: cada tipo tiene su prueba. | AUD-023 |

### 3.10 Laboratorio en solo lectura (pendiente)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ARC-090 | Qué puede hacer con sus archivos un laboratorio que no esté en estado normal: **pendiente** de los estados del laboratorio (GEN-005, LAB-030). | — | GEN-005. Material: en WL, en solo lectura se lista y se descarga, pero no se sube, no se borra ni se cambia el logotipo (MIN-ARC-037) |

## 4. Datos
- **Archivo** (con `laboratorio_id`; seguridad por filas activada y forzada, con políticas de lectura y de escritura,
  `AGENTS.md` §4): identificador; registro dueño, con una referencia propia por tipo de dueño y llave compuesta con
  el laboratorio (ARC-002); tipo detectado; tamaño en bytes (entero); lugar
  de guardado (lo pone el servidor, ARC-003); huella (ARC-022, si se aprueba); nombre original y descripción; quién lo
  subió (la relación persona–laboratorio, no la cuenta global) y cuándo; clase de visibilidad (ARC-040, si se
  aprueba); y los datos del retiro (quién y cuándo).
- **Miniatura:** cuelga de su archivo con llave compuesta y lleva el mismo laboratorio.
- **Uso de almacenamiento por laboratorio** (ARC-015): un total que se puede recalcular desde los archivos.
- **Datos personales y sensibles:** el **contenido** de los archivos de una orden (GEN-131), el nombre original y la
  descripción (ARC-021). No van en registros técnicos, direcciones, mensajes de error ni en la bitácora (GEN-130).
- **Dinero:** ninguno.
- **Para la migración** (SPEC de MIG): las tablas y campos de WL están en la sección 4 del informe de minado. Cada
  archivo de WL necesita que se le calcule su laboratorio desde su orden, hay que mover el contenido (originales,
  miniaturas y logotipos) y los retirados también ocupan espacio.

## 5. Casos de error
Forma de toda respuesta de error: `{ error: { codigo, mensaje } }` (`docs/reglas/estilo.md`, regla 11). Los códigos
exactos los fija la implementación y se anotan aquí en su PR.

| Caso | Respuesta |
|---|---|
| Sin sesión | 401 «Inicia sesión» |
| Sin el permiso de la acción (subir, retirar lo de otro, cambiar el logotipo) | 403, sin decir si el archivo existe (GEN-016) |
| Archivo o registro dueño de otro laboratorio, de otra orden, retirado o inexistente | 404, igual en todos los casos |
| Tipo que no está en la lista, imagen dañada o animada, dirección en lugar de archivo, nombre inválido | 422 con el motivo |
| Archivo o petición más grande que el máximo | 413 |
| Máximo de archivos de la orden alcanzado | 409 con su código propio (lectura por confirmar: WL responde 400) |
| Tope de subidas por persona | 429 |
| El almacén no responde | 503 sin detalles; no queda nada a la vista (ARC-020) |
| La bitácora no se puede escribir | 500 sin detalles; el cambio no ocurre (ARC-080) |

## 6. Fuera de alcance
- Quién tiene acceso a una orden, en qué estados se le pueden subir o retirar archivos y qué pasa con ellos al
  eliminarla: SPEC de ORD.
- Adjuntos en los mensajes de la orden: SPEC de MEN.
- La exportación de un laboratorio y su enlace: SPEC de LAB (LAB-040 a LAB-045), ola 1b.
- La purga de un laboratorio: SPEC de LAB (LAB-050 a LAB-052).
- El visor de modelos 3D y la galería: pantallas de ORD y POR.
- La integración con Exocad: EXO, ola 2.
- Cómo se implementa (qué servicio de almacenamiento, si la entrega usa secuencias o enlaces internos): ADR propio.
  **Esta SPEC no elige proveedor** (D-ARC-06).

## 7. Pendientes y decisiones para David
Ninguna lleva fila en `docs/PREGUNTAS-CLIENTE.md`: son decisiones del dueño del producto (SPEC general §7). **Ninguna
está decidida.** La columna «Recomendación» es del agente.

| ID | Decisión | Opciones | Riesgo | Recomendación del agente | Afecta |
|---|---|---|---|---|---|
| D-ARC-01 | **Tipos de archivo** que acepta una orden | (a) los de WL: PNG, JPEG, WebP, PDF, STL y PLY; (b) los de WL más otros (por ejemplo DICOM, que LID acepta); (c) otra lista | Cada tipo nuevo es una puerta más que hay que comprobar bien. Quitar uno que los clientes de WL usan rompe su forma de trabajar al migrar | **(a)**: es lo que ya usan los laboratorios de WL; otro tipo se agrega cuando alguien lo pida | ARC-010 |
| D-ARC-02 | **Tamaños máximos** | (a) fijos, los de WL: 10 MiB imágenes y PDF, 30 MiB modelos 3D, 2 MiB logotipo, 32 MiB la petición completa; imágenes de orden de hasta 12 000 píxeles por lado y 40 millones de píxeles en total; logotipo de hasta 4096 píxeles por lado y 16 millones en total; (b) un tope técnico fijo y, debajo, un límite que cada laboratorio configura, sin valor de fábrica (como LID); (c) otros valores fijos | (a) y (c): un escaneo más grande no entra. Sin un máximo de píxeles, una imagen de pocos MiB pero enorme al abrirse agota la memoria del servidor y deja sin servicio a todos los laboratorios. (b): más configuración, y un laboratorio que no la llene no puede subir nada (necesita fila en la lista de arranque) | **(a)**: nadie en WL trabaja hoy con más, y evita un paso de arranque | ARC-012, ARC-013, ARC-060 |
| D-ARC-03 | **Máximo de archivos por orden** y **cuota por laboratorio** | Máximo: (a) 20 como WL; (b) otro número. Cuota: (a) sin cuota, como WL; (b) cuota según el plan, definida en la SPEC de SUS (ola 1b) | Sin cuota, un laboratorio (o una cuenta robada) puede llenar el almacén y subir el costo; con cuota, un laboratorio grande puede toparse con ella | **20**, y la cuota **(b)**, decidida en SUS; mientras, ARC solo lleva la cuenta (ARC-015) | ARC-014, ARC-015 |
| D-ARC-04 | **Cómo se entrega una descarga** | (a) siempre a través de la aplicación, que comprueba el acceso cada vez; (b) con un enlace directo al almacén de vida corta, como WL (15 minutos), que sirve sin sesión | (a): los archivos de 30 MiB pasan por el servidor (más carga y más costo de tráfico). (b): el enlace sirve a cualquiera que lo tenga mientras viva, aun después de la baja o del retiro, no deja rastro por descarga, y choca con GEN-105 (que pide revocar y registrar todo enlace sin sesión) y con LAB-012 (logotipo solo con sesión) | **(a)**: es la única que cumple GEN-105 y LAB-012 sin excepción. Si en staging resulta lenta, se trae el dato y se replantea | ARC-030, ARC-034, ARC-062, ARC-070 |
| D-ARC-05 | **Permisos del personal** para archivos de órdenes, y qué roles de partida los traen | (a) ninguno propio, como WL: quien ve la orden sube y borra; (b) dos permisos: «subir archivos a órdenes» y «retirar archivos de otros» | (a): cualquiera con la orden a la vista borra el escaneo del dentista (WL R3). (b): dos permisos más que administrar; además, en los laboratorios que ya existan al agregarlos, todos los roles salvo Administrador (Gerente, Producción, Recepción y Recepción y aprobación) **no podrán subir archivos** hasta que un titular acepte la sugerencia (ACC-044), y el mecanismo de sugerencias hay que construirlo antes. Afecta a los laboratorios creados antes de que ARC llegue (hoy, solo los de prueba en staging); los que se creen o migren después nacen con la plantilla ya completa | **(b)**. Roles (propuesta del agente, a partir de la tabla de perfiles de WL): «subir» en Administrador, Gerente, Producción, Recepción y Recepción y aprobación; «retirar de otros» en Administrador y Gerente | ARC-R01 a ARC-R03, ARC-041, ARC-051 |
| D-ARC-06 | **Proveedor del almacenamiento** (servicio pagado; esta SPEC no lo elige) y **cifrado en reposo** | Proveedor: (a) el almacenamiento de objetos de Google Cloud, la misma nube de la base (ADR-0001); (b) otro servicio de objetos compatible; (c) el que usa hoy WL. Cifrado en reposo: (a) sí, obligatorio; (b) no exigirlo | Lo que el elegido debe cumplir: privado, en la región que pida David, sin sobrescritura, con respaldo según D-ARC-12, y con una cuenta de servicio de la aplicación que no pueda borrar (ARC-053). Sin cifrado en reposo, quien alcance el almacén o uno de sus discos lee los escaneos de los pacientes | Cifrado en reposo: **(a)**. Proveedor: sin recomendación de producto; se propone decidirlo en un ADR propio, con su auditoría, antes de construir ARC. En local, un almacén falso, como el correo (D7 del plan) | ARC-004 a ARC-006 |
| D-ARC-07 | **Archivos internos**: ¿un archivo puede ser solo para el personal del laboratorio? | (a) no, como WL: el cliente ve todos los archivos de su orden; (b) sí: compartido o interno; (c) sí, y además una clase «comercial» para quien ve importes (como LID) | (a): el laboratorio no puede guardar en la orden una foto interna (por ejemplo, de un defecto) sin que la vea el dentista. (b) y (c): un archivo mal clasificado se muestra a quien no debía, o se le esconde al dentista | **(b)**, con lo de ARC-041: sin clase, no sale al portal. La clase comercial puede esperar a COB | ARC-040, ARC-041 |
| D-ARC-08 | **Registrar cada descarga** de un archivo de una orden en la bitácora | (a) no, como WL; (b) sí, cada descarga (no las listas ni las miniaturas); (c) solo las del operador en acompañamiento (eso ya lo pide GEN-110) | (a): si se filtra un escaneo, no hay forma de saber quién lo bajó. (b): la bitácora crece más | **(b)**: son datos sensibles de salud (GEN-131) | ARC-034, ARC-081 |
| D-ARC-09 | **Retiro y conservación**: retirar no borra el contenido (ARC-050), ¿y cuándo se borra de verdad? | (a) borrar a los 30 días del retiro, como el diseño de WL; (b) no borrar nada hasta decidir las obligaciones de GEN-131; (c) otro plazo; (d) sin retiro: «retirar» borra el contenido en el momento | (a) y (c): se fija un plazo sin saber qué exige la ley. (d): un retiro por error o malintencionado no tiene vuelta, y la aplicación necesitaría permiso para borrar del almacén. (b): lo retirado sigue ocupando espacio y sigue existiendo aunque el usuario crea que lo borró | **(b)** por ahora: en la ola 1a no hay clientes reales; decidirlo antes de migrar, junto con GEN-131 y GEN-160 | ARC-020, ARC-050, ARC-053 a ARC-056 |
| D-ARC-10 | **Restaurar** un archivo retirado | (a) no existe, como WL; (b) sí, con «retirar archivos de otros», mientras el contenido siga guardado | (a): un retiro por error del escaneo del dentista no tiene vuelta atrás desde la pantalla | **(b)** | ARC-052 |
| D-ARC-11 | **Archivos disfrazados y antivirus.** Dos preguntas: (1) ¿se comprueba la estructura completa de PDF, STL y PLY?; (2) ¿hay antivirus? | (1): (a) sí, desde la ola 1a; (b) no, como WL, y se acepta el hueco. (2): (a) no en la ola 1a (sin clientes reales) y decidirlo antes de migrar; (b) desde la ola 1a; (c) no tenerlo | Sin (1), un programa o un comprimido que empiece como un PDF o un modelo se guarda y otro usuario lo descarga creyendo que es un escaneo (WL R7). Sin (2), un PDF bien formado pero dañino pasa igual. El antivirus es otro servicio, quizá pagado, y los archivos pasan por él | (1) **(a)**: no cuesta un servicio y cierra el caso más simple. (2) **(a)**; el servicio concreto lo decide David aparte | ARC-011, ARC-018 |
| D-ARC-12 | **Respaldo de los archivos** | (a) los archivos entran en los mismos objetivos que la base (GEN-170 a GEN-173) y en la restauración de un solo laboratorio (GEN-171); (b) objetivos propios, más laxos; (c) sin respaldo, solo la durabilidad del proveedor | (c): un borrado por error o por una cuenta comprometida no tiene vuelta. (a): más costo de almacenamiento | **(a)**, y anotarlo en la SPEC general | ARC-006 |
| D-ARC-13 | **Huella** de cada archivo, comprobada al entregar | (a) sí; (b) no | (b): un archivo dañado o cambiado en el almacén se entrega sin que nadie lo note | **(a)** | ARC-022 |
| D-ARC-14 | **Tope de subidas por persona** y **reintentos** | Tope: (a) 10 por minuto, como WL; (b) otro valor. Reintento: (a) una subida repetida por un corte de red no duplica; (b) duplica, como WL | Tope muy bajo estorba a quien sube muchas fotos; muy alto deja llenar el almacén. Sin la regla de reintento, un corte deja archivos repetidos que cuentan para el máximo de la orden | **(a)** en las dos | ARC-024, ARC-025 |
| D-ARC-15 | **Qué hace el dentista** con los archivos de sus órdenes | (a) como WL: ve, descarga, sube y retira solo lo que él subió; (b) ve, descarga y sube, pero no retira; (c) solo ve y descarga | (a): el dentista puede retirar un escaneo que el laboratorio ya está usando (ORD puede limitarlo por estado). (b) y (c): cambian la forma de trabajar de los dentistas de WL al migrar | **(a)**, y que ORD fije en qué estados | ARC-R04, ARC-051 |
| D-ARC-16 | **Tratamiento de las imágenes de una orden** (el logotipo siempre se recodifica, ARC-060) | (a) como WL: se vuelven a codificar, sin metadatos, se rechazan las animadas, y se genera miniatura; (b) se guardan tal cual | (b): las fotos conservan ubicación y datos del teléfono, y una imagen armada para atacar al navegador llega intacta. (a): la imagen guardada no es idéntica a la original (puede importar si alguien necesita el archivo exacto) | **(a)** | ARC-012, ARC-023 |

**Lecturas del agente por confirmar** (no son decisiones): el tipo se decide solo por el contenido y no se exige que
la extensión coincida (ARC-011); un contenido sin registro queda huérfano y no se borra (ARC-020); largo máximo del
nombre original, 200 caracteres (ARC-021); extender GEN-022 de las notas internas a los archivos internos (ARC-040); responder 409 al pasar
el máximo de archivos (sección 5).

## 8. Lo que este borrador pide a otros documentos (no los edita)
Va también en el cuerpo del PR, en «Para la sesión principal». Son propuestas.
- **SPEC general §5:** fila de ARC: «Depende de» LAB, ACC y AUD; estado «borrador (carril C)».
- **SPEC general:** decir si GEN-170 a GEN-173 cubren los archivos (D-ARC-12); agregar el ADR del almacenamiento a
  la lista de la sección 4.9 (D-ARC-06).
- **SPEC de ACC y plan de los cimientos:** si se aprueba D-ARC-05 (b), ARC puede ser el primer módulo que agrega
  permisos: hace falta el mecanismo de sugerencias de ACC-044 (hoy sin construir) y decir quién lo construye.
- **SPEC de LAB:** LAB-012 deja a ARC «tipos y tamaño máximo» del logotipo: quedan en ARC-010, ARC-013 y ARC-060.
- **SPEC de ORD (carril B):** fija quién accede a los archivos de una orden, en qué estados se sube y se retira, y
  qué pasa con los archivos al eliminar una orden (ARC-051, ARC-055).
- **SPEC de MIG:** usa la sección 4 del informe de minado.

## 9. Registro de cambios
- 0.1 (2026-12-13): borrador inicial del carril C, a partir del minado del 2026-12-13.
- 0.2 (2026-12-13): correcciones de la ronda 1 de `revisor-spec`: llave compuesta hacia el dueño (ARC-002); una
  subida fallida deja un huérfano en vez de borrar (ARC-020); el hueco de los archivos disfrazados queda declarado
  (ARC-011, D-ARC-11); el cifrado en reposo pasa a propuesta (ARC-006); la visibilidad, si se aprueba, nace en la ola
  1a; el logotipo no pide «retirar archivos de otros» (ARC-063); y pasan a propuesta, con su decisión, lo del dentista
  (D-ARC-15), el tratamiento de imágenes (D-ARC-16), el retiro lógico, los reintentos y «nada sin sesión». Se anota
  el efecto de ACC-044 al agregar permisos (D-ARC-05).
- 0.3 (2026-12-13): ronda 2 de `revisor-spec`: el máximo de píxeles de WL sí estaba minado y entra en D-ARC-02; el
  cifrado en reposo tiene sus opciones en D-ARC-06; el logotipo siempre se recodifica; D-ARC-09 admite la opción de
  no tener retiro lógico; los huérfanos quedan fuera de la cuenta de uso.
