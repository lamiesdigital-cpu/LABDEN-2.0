# SPEC — Módulo Archivos (prefijo ARC)

- **Versión:** 1.4 (**la 1.0 la aprobó David el 2026-12-14**; de la 1.1 a la 1.4 aplican sus decisiones del 2026-12-14 y del 2026-12-15; escrita por el carril C) · **Fecha:** 2026-12-15 · **Depende de:** LAB (el
  laboratorio y su logotipo), ACC (permisos) y AUD (bitácora). ORD depende de este módulo.
- **Fuentes:**
  - SPEC general (GEN-002 a GEN-004, GEN-012, GEN-015 a GEN-017, GEN-022, GEN-100, GEN-101, GEN-104 a GEN-106, GEN-110,
    GEN-130, GEN-131, GEN-133, GEN-150, GEN-160, GEN-170 a GEN-173); SPEC de LAB (LAB-012, LAB-016, LAB-041, sección 8c
    punto 4); SPEC de AUD (AUD-005, AUD-011, AUD-023, AUD-034); ADR-0007 (protecciones del navegador).
  - **Minado del 2026-12-13** (`docs/specs/minado/archivos-2026-12-13.md`): Web-LABDEN (WL) leído en `origin/main`
    `4c0a32d`, y LID leído en `dev` `b6836c7c`. Los códigos `MIN-ARC-nnn`, `MIN-ARC-Lnn` y `R n` remiten a ese informe.
    De LID solo se toman mecanismos genéricos.
- **Convenciones:** las de la SPEC general, más cuatro marcas propias:
  - **«Decidido (D-ARC-n)»**: lo decidió David el 2026-12-14 (paquete D-ARC, sección 7.1). Lo que hace WL es
    evidencia, no decisión.
  - **«Propuesta (D-ARC-n)»**: ninguna decisión lo dice todavía; se propone y **David lo decide** (sección 7.2).
  - **«Lectura por confirmar»**: interpretación del agente sobre una regla ya escrita; no es decisión de David.
  - **«Pendiente»**: no se construye hasta que se decida.

**Estado de los requisitos:** David aprobó esta SPEC el 2026-12-14, con las decisiones de la sección 7.1. Las reglas
de otras SPEC que se citan con su ID **conservan el estado que tienen en su documento** (decidido, por validar o
pendiente): citarlas aquí no las vuelve decididas. Lo que sigue abierto va marcado como propuesta, lectura por
confirmar o pendiente (sección 7.2) y no se construye hasta resolverse.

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
- la visibilidad de un archivo (ARC-040, ARC-041): nace con ARC, porque ORD y POR, que la usan, también son de la
  ola 1a;
- detectar el contenido guardado sin registro (ARC-056);
- el logotipo (ARC-060 a ARC-063) y la bitácora del módulo (ARC-080, ARC-081).

**Qué no entra en la ola 1a** (se escribe para no perderlo):
- el borrado físico, los plazos de conservación (ARC-053 a ARC-055) y la limpieza del contenido sin registro (la
  parte pendiente de ARC-056): se deciden antes de migrar;
- los enlaces sin sesión, si llegan con la exportación de un laboratorio en la ola 1b (ARC-070);
- el antivirus: fuera de la ola 1a, con decisión antes de migrar (ARC-018);
- la cuota de almacenamiento por laboratorio: la define la SPEC de SUS, ola 1b (ARC-015);
- **pendiente que condiciona la ola 1a:** cómo se sube un modelo 3D de hasta 80 MiB lo decide el ADR del
  almacenamiento (ARC-013);
- adjuntos en mensajes (en WL la columna existe pero no se usa; lo decide la SPEC de MEN) y la integración con
  Exocad (EXO, ola 2).

## 2. Usuarios y permisos
| ID | Rol | Puede | No puede |
|---|---|---|---|
| ARC-R01 | Personal con acceso a la orden (lo fija ORD) y el permiso **«subir archivos a órdenes»** (decidido, D-ARC-05) | Subir archivos a esa orden. Retirar los que él mismo subió. | Retirar archivos que subió otra persona. |
| ARC-R02 | Personal con acceso a la orden y el permiso **«retirar archivos de otros»** (decidido, D-ARC-05) | Retirar cualquier archivo de esa orden, también el que subió el dentista. Restaurarlo (ARC-052). | Borrarlo físicamente: nadie lo hace desde la aplicación (ARC-053). |
| ARC-R03 | Personal con acceso a la orden, sin esos permisos | Ver y descargar sus archivos, según la visibilidad (ARC-040). | Subir ni retirar. |
| ARC-R04 | Dentista independiente (portal) | **Decidido (D-ARC-15)**, como en WL: en **sus** órdenes, ver, descargar y subir archivos, y retirar **solo los que él subió** (WL MIN-ARC-013, MIN-ARC-015). | Ver archivos internos del laboratorio (ARC-040). Nada de órdenes ajenas (GEN-004, GEN-024). |
| ARC-R05 | Personal con **«configurar el laboratorio»** (LAB-R03) | Subir, cambiar y quitar el logotipo (ARC-060). | — |
| ARC-R06 | Todo el personal y los usuarios del portal de ese laboratorio | Ver el logotipo de su laboratorio (LAB-R04, LAB-R05). | Ver el de otro laboratorio. |
| ARC-R07 | Operador de la plataforma | En modo acompañamiento, solo ver y descargar, y cada consulta queda en la bitácora (GEN-110). **Pendiente** de cómo lee el operador un módulo (SPEC general §7). | Subir, retirar o restaurar. Ver archivos fuera del modo acompañamiento (GEN-011). |

- En WL el personal **no necesita ningún permiso** para subir ni para borrar archivos: quien ve la orden puede borrar
  el escaneo que mandó el dentista (R3). GEN-012 y GEN-015 piden un permiso por acción; por eso hay dos (D-ARC-05).
- **Roles de partida (decidido, D-ARC-05):** «subir archivos a órdenes» en Administrador, Gerente, Producción,
  Recepción y Recepción y aprobación; «retirar archivos de otros» en Administrador y Gerente.
- **Efecto de agregar permisos (ACC-044):** un permiso nuevo entra en la plantilla de los laboratorios nuevos; en un
  laboratorio que ya existe solo lo recibe solo el rol Administrador (si no fue editado), y a los demás roles les llega
  como **sugerencia** que un titular acepta. Ese mecanismo de sugerencias todavía no está construido.
  **Decidido (David, 2026-12-14):** en la ola 1a basta con sumar los permisos nuevos a la plantilla de roles; el
  mecanismo para los laboratorios que ya existen se construye antes de que haya laboratorios reales (sección 8).

## 3. Requisitos

### 3.1 Pertenencia, guardado y aislamiento (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-001 | Cada archivo, y cada miniatura, pertenece a **un solo laboratorio** y guarda su propio `laboratorio_id`. No depende de cruzarse con la orden para saber de quién es. La base impide leerlo o cambiarlo desde otro laboratorio. | Prueba de aislamiento contra base real (plantilla de `pruebas/plantillas/`): desde A, cero archivos de B; insertar un archivo con el laboratorio de B se rechaza. | GEN-002, GEN-100, GEN-101; corrige WL MIN-ARC-031 y R13 |
| ARC-002 | Cada archivo cuelga de **un solo registro dueño** (hoy: un laboratorio, por su logotipo, o una orden). **La base impone que el dueño sea del mismo laboratorio** que el archivo (llave compuesta con el laboratorio, ADR-0002); por eso cada tipo de dueño tiene su propia referencia, no una referencia genérica. Lo mismo vale para la miniatura respecto de su archivo y para quien lo subió. Toda operación sobre un archivo comprueba primero el acceso de la sesión a ese registro, con la regla del módulo dueño. Un archivo ajeno, de otra orden o inexistente responde **«no encontrado»**, igual en los tres casos. | Prueba en SQL contra base real: insertar un archivo con el laboratorio A que cuelga de una orden de B se rechaza; igual una miniatura o un «quién lo subió» de otro laboratorio. Prueba de API por operación (listar, subir, descargar, retirar): con un identificador de archivo de otro laboratorio, de otra orden del mismo laboratorio y uno inexistente, las tres respuestas son idénticas (404). | GEN-004, GEN-100, GEN-101, GEN-104; ADR-0002 («Reglas para cada migración»: las tablas hijas llevan llave compuesta); WL MIN-ARC-031 (tabla de rutas: WL ya responde 404); LID MIN-ARC-L08 |
| ARC-003 | El lugar donde se guarda el contenido lo pone **el servidor**: lleva el laboratorio y un identificador aleatorio. **Nunca** lleva el nombre que dio el usuario ni datos personales. La base comprueba que ese lugar empieza por el laboratorio de la fila, y no se puede cambiar después. | Prueba: subir un archivo con un nombre con datos personales; el lugar guardado no lo contiene. Prueba en SQL: una fila cuyo lugar no empieza por su laboratorio se rechaza; cambiar el lugar se rechaza. | GEN-130; LAB sección 8c punto 4; WL MIN-ARC-022 (ya lo cumple); LID MIN-ARC-L13 |
| ARC-004 | Todo el contenido se guarda en un almacén **privado**: ningún archivo, tampoco el logotipo, tiene una dirección pública. Solo el servidor habla con el almacén. | Prueba: pedir el contenido sin sesión responde 401; no existe ninguna dirección que entregue un archivo sin pasar por las reglas de la sección 3.4. Revisión de la configuración del almacén en el plan de despliegue. | LAB-012 (logotipo solo con sesión, decidido D-LAB-10); corrige WL MIN-ARC-033 y R12 |
| ARC-005 | El almacén al que se escribe sale **solo de la configuración del servidor**. Fuera del desarrollo local no hay valor por omisión: si falta, el sistema no arranca. Un archivo no se sobrescribe nunca: cada subida crea uno nuevo. | Prueba: arrancar sin el destino configurado falla con error de configuración; subir dos veces el mismo archivo crea dos. | GEN-150; LID MIN-ARC-L13, MIN-ARC-L14; WL MIN-ARC-020 (sin sobrescritura) |
| ARC-006 | El contenido **viaja cifrado** entre las partes del sistema (GEN-132). **Decidido (D-ARC-06):** además se guarda **cifrado en el almacén**; GEN-132 solo habla de las conexiones. **Decidido (D-ARC-12):** los archivos entran en los mismos objetivos de respaldo que la base (GEN-170 a GEN-173) y en la restauración de un solo laboratorio (GEN-171); la SPEC general todavía no lo dice (sección 8). | Revisión en el plan de despliegue: la conexión con el almacén verifica el certificado y no tiene opción de desactivarlo; el almacén tiene el cifrado en reposo activado. Cómo se comprueba el respaldo de los archivos lo fija el plan de despliegue. | GEN-132 (por validar); cifrado en reposo: LID MIN-ARC-L13; GEN-170 a GEN-173 no dicen si cubren archivos; D-ARC-06, D-ARC-12 |

### 3.2 Qué se acepta y cómo se comprueba (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-010 | Hay una **lista cerrada de tipos** por uso. Lo que no está en la lista se rechaza. **Decidido (D-ARC-01)** para archivos de orden: imágenes PNG, JPEG y WebP; PDF; y modelos 3D STL y PLY, como WL. Para el logotipo: PNG, JPEG y WebP, **nunca SVG**. HTML, SVG, comprimidos y programas no están en ninguna lista. | Prueba por tipo: cada tipo de la lista se acepta; SVG, HTML, ZIP y un ejecutable se rechazan (422). El caso de un archivo disfrazado con el inicio de un tipo permitido está en ARC-011. | WL MIN-ARC-001, MIN-ARC-032; LAB sección 8c punto 4 (sin SVG) |
| ARC-011 | El tipo de un archivo se decide por **su contenido**, no por su nombre ni por el tipo que declara el navegador. Si el contenido no es de un tipo de la lista, se rechaza. **Hueco conocido de WL (R7), que no se hereda en silencio:** WL reconoce un PDF o un modelo PLY solo por su inicio, así que un programa o un comprimido que empiece con ese inicio se guarda tal cual. **Decidido (D-ARC-11):** para PDF, STL y PLY se comprueba la **estructura del archivo completo**, **sin cargarlo entero en memoria** y con el tope de tiempo de ARC-016, para que un archivo grande o disfrazado no deje el servicio sin responder. | Prueba: un programa renombrado a `.png` se rechaza; una imagen PNG con nombre `.pdf` se guarda como PNG. Un comprimido y un programa precedidos del inicio de un PDF y de un PLY se rechazan. Un modelo 3D del tamaño máximo se comprueba sin que la memoria del proceso crezca en proporción al archivo (límite fijado en la prueba). | WL MIN-ARC-007, MIN-ARC-008; WL R7. Lectura confirmada por David (2026-12-14): no se exige que la extensión coincida, como en WL (LID sí lo exige, MIN-ARC-L01) |
| ARC-012 | **Decidido (D-ARC-16)**, como WL: las **imágenes se vuelven a codificar** antes de guardarlas: se guarda la versión nueva, enderezada y **sin metadatos** (por ejemplo, sin ubicación ni datos de la cámara). Se rechazan las animadas, las dañadas y las que pasen el máximo de píxeles (decidido, D-ARC-02: 12 000 por lado y 40 millones en total, como WL). **Condición de David (2026-12-14):** la recodificación **no altera el color**, porque los dentistas mandan fotos para la toma de color: al recodificar, el color **se convierte siempre a sRGB** y no se conserva ningún otro perfil (decidido por David, 2026-12-14); nunca se descarta un perfil sin convertir antes. Se usa calidad alta; el valor lo fija el plan con su prueba. | Prueba: una imagen que pasa el máximo de píxeles se rechaza sin agotar la memoria; una foto con metadatos de ubicación se guarda sin ellos; una imagen animada y una dañada se rechazan; una foto con un perfil de color distinto de sRGB se guarda en sRGB, sin el perfil original y con una diferencia de color dentro de la tolerancia que fije la prueba. | WL MIN-ARC-009; LID MIN-ARC-L06. Perfil de color en WL (`apps/api/src/modules/orders/files.service.ts:47-57`, leído el 2026-12-14 en `4c0a32d`): no pide conservarlo y usa calidad 90 en JPEG y WebP; que su biblioteca convierta el color al espacio habitual antes de quitar el perfil es lo que dice su documentación, no se comprobó |
| ARC-013 | Cada tipo tiene un **tamaño máximo**. **Decidido (D-ARC-02):** 10 MiB para imágenes, 10 MiB para PDF y 2 MiB para el logotipo, como WL, y **80 MiB para modelos 3D (STL y PLY)**; WL admite 30 MiB. Los límites se imponen en el servidor; el navegador solo avisa antes. Lo que pasa el máximo se rechaza **antes de leerlo completo**. **Pendiente (dueño: el ADR del almacenamiento, con el dato que traiga el carril D):** cómo se sube un modelo de hasta 80 MiB, que no cabe en una petición de 32 MiB: por trozos a través de la aplicación, con HTTP/2 o con subida directa al almacén y verificación posterior. Sea cual sea la forma, se cumplen ARC-011, ARC-016 y ARC-017, y el contenido no queda a la vista hasta estar comprobado. Si el ADR elige la subida directa, cambian ARC-004 («solo el servidor habla con el almacén») y ARC-030 («no se reparten direcciones del almacén»), y eso necesita el OK de David. El mismo ADR dice dónde espera el contenido mientras se comprueba y qué pasa con el que se rechaza, para que no se acumule sin registro (ARC-020). La subida de modelos 3D no se construye hasta que ese ADR esté aceptado. Las peticiones de imagen, PDF y logotipo tienen un máximo absoluto de 32 MiB por petición, como WL (lectura confirmada por David, 2026-12-14, igual que la unidad: David dictó «80 MB» y confirmó 80 MiB). | Prueba por tipo: un archivo justo en el límite se acepta y uno que lo pasa se rechaza (413), también llamando al servicio sin el navegador. | WL MIN-ARC-002, MIN-ARC-003, MIN-ARC-006, MIN-ARC-009, MIN-ARC-032; LID MIN-ARC-L02 |
| ARC-014 | Una orden tiene un **máximo de archivos sin retirar**. El conteo se hace en la misma operación que guarda el archivo, para que varias subidas a la vez no lo pasen. **Decidido (D-ARC-03)**: 20, como WL, comprobado de forma que las subidas simultáneas no lo salten (condición de David, 2026-12-14). El máximo se comprueba además **antes de guardar el contenido**, para que un rechazo no deje contenido sin registro. **Decidido (D-ARC-17):** una orden tiene también un **tope de tamaño total** de sus archivos, con **500 MiB como valor de partida**; cuenta **solo los archivos activos** (sin retirar) y se comprueba igual que el máximo de archivos: antes de guardar y en la misma operación que guarda. Lo retirado que siga guardado no cuenta para este tope: cuenta para el consumo total del laboratorio (ARC-015) (precisión de David, 2026-12-14). | Prueba contra base real: con la orden en el máximo menos uno, dos subidas a la vez: una entra y la otra se rechaza. Lo mismo con la orden a un archivo de pasar el tope de tamaño total; y un archivo retirado deja de contar para ese tope y sigue contando en el total del laboratorio. | WL MIN-ARC-004; corrige R8 (caso 2) |
| ARC-015 | **Cuota de almacenamiento por laboratorio (decidido, D-ARC-03):** habrá cuota según el plan; la define la SPEC de SUS (ola 1b). WL no tiene. Desde la ola 1a el sistema **lleva la cuenta** de cuánto ocupa cada laboratorio, contando también lo retirado que siga guardado, para poder decidir después. **Decidido (David, 2026-12-15):** como el tope por orden cuenta solo los archivos activos (ARC-014), ese tope no acota lo retirado, y subir y retirar en bucle lo hace crecer sin límite; por eso **la cuota por laboratorio o el plazo de borrado (ARC-053) es requisito antes de recibir datos reales**. Mientras no exista ninguno de los dos, el sistema no recibe datos reales. El contenido huérfano (ARC-020) **queda fuera** de esa cuenta, porque no tiene registro: lo mide la revisión de ARC-056. | Prueba: tras subir y retirar, el total del laboratorio refleja lo que sigue guardado. | WL MIN-ARC-005; R8 (caso 1) |
| ARC-016 | Comprobar un archivo **nunca puede dejar el servicio sin responder**: toda comprobación de contenido tiene un costo acotado y proporcional al tamaño del archivo, un **tope de tiempo**, y no carga el archivo entero en memoria (condición de David, 2026-12-14, con D-ARC-02). | Prueba: el archivo más grande permitido de cada tipo, armado para el peor caso de la comprobación, se acepta o se rechaza dentro de un tiempo máximo fijado en la prueba, y otras peticiones se atienden mientras tanto. | Corrige WL R1 (un solo archivo puede dejar sin servicio a todos los laboratorios; deducido del código, no reproducido) |
| ARC-017 | El servidor comprueba la **sesión, el permiso y el acceso al registro dueño antes de leer el contenido** y antes de comprobarlo. | Prueba: una subida sin permiso, o a una orden ajena, se rechaza sin que el servidor procese el archivo (la respuesta llega aunque el archivo sea inválido). | LID MIN-ARC-L03; corrige el orden de WL (R1: valida el contenido antes de comprobar la orden) |
| ARC-018 | **Antivirus o análisis del contenido (decidido, D-ARC-11):** queda fuera de la ola 1a y se decide **antes de migrar**; hasta entonces, **pendiente**. WL no tiene (R7). Es probable que sea un servicio pagado: lo decide David. No sustituye la comprobación de estructura de ARC-011. | — | WL R7; LID tampoco lo tiene en lo leído |
| ARC-019 | Los PDF y los modelos 3D se guardan **tal cual** llegaron (no se pueden limpiar como las imágenes). Por eso **nunca se muestran dentro de la página**: siempre se entregan como descarga (ARC-031). | Prueba: la respuesta de un PDF trae la indicación de descarga, no de vista en línea. | WL MIN-ARC-010, MIN-ARC-019 |

### 3.3 Subida (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-020 | Una subida termina **completa o no deja nada a la vista**: si el contenido se guardó pero el registro no, ese contenido queda **sin registro** (huérfano, ARC-056): no aparece en ninguna lista, no se puede descargar por ninguna ruta y no cuenta para el máximo de la orden. La aplicación **no lo borra** (ARC-053). **Condición de David (2026-12-14):** ese contenido no puede quedar invisible para siempre: tiene que ser detectable (ARC-056), y su limpieza se decide junto con D-ARC-09. Si la orden dejó de existir o de ser accesible mientras tanto, responde «no encontrado». | Prueba: con el guardado del registro (o de la bitácora, ARC-080) fallando, no queda registro, la lista no cambia y ninguna ruta entrega ese contenido. | WL MIN-ARC-024 (WL sí borra el contenido; aquí no, por ARC-053). Lectura del agente, confirmada por David el 2026-12-14 con esa condición |
| ARC-021 | El **nombre original** y la **descripción** que escribe el usuario son datos del laboratorio y pueden traer el nombre de un paciente: se tratan como **datos personales**. El nombre se guarda saneado y con un largo máximo; nunca aparece en el lugar de guardado (ARC-003), en una dirección web, en registros técnicos ni en la bitácora. | Prueba: subir un archivo con nombre de 300 caracteres, barras y saltos de línea; se guarda saneado y recortado. Revisión de las respuestas y registros: el nombre solo aparece en el cuerpo de la respuesta a quien puede ver el archivo. | GEN-130; WL MIN-ARC-023; LID MIN-ARC-L04; corrige WL R6. El largo máximo es 200, como LID (lectura confirmada por David, 2026-12-14) |
| ARC-022 | **Decidido (D-ARC-13):** de cada archivo se guarda su **huella** (SHA-256) al subirlo y se comprueba al entregarlo; si no coincide, no se entrega y queda un aviso para operación. Sirve también para comprobar la migración. | Prueba: alterar el contenido guardado hace que la descarga falle sin entregar nada. | LID MIN-ARC-L12; WL no lo tiene |
| ARC-023 | **Decidido (D-ARC-16)**, como WL: de cada **imagen** se genera una **miniatura**. Si falla, la subida sigue y la lista muestra el archivo sin miniatura. La miniatura sigue las mismas reglas de pertenencia, guardado, entrega y retiro que su archivo. | Prueba: con la miniatura fallando, el archivo queda subido; la miniatura de un archivo ajeno responde 404. | WL MIN-ARC-011, MIN-ARC-012 |
| ARC-024 | Hay un **tope de subidas por persona** en un periodo corto. **Decidido (D-ARC-14)**: 10 por minuto, como WL. El tope se comprueba antes de leer el contenido. | Prueba: la subida que pasa el tope responde 429 y no guarda nada. | WL MIN-ARC-036 |
| ARC-025 | **Decidido (D-ARC-14):** repetir una subida por un reintento de la red **no crea un duplicado**. Cómo se logra lo fija el plan. | La misma subida enviada dos veces con la misma marca deja un solo archivo. | LID MIN-ARC-L05; WL no lo tiene |

### 3.4 Entrega (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-030 | Ver o descargar un archivo exige **sesión**, y el acceso se comprueba **en cada entrega**: quien pierde el acceso (baja, suspensión, cambio de permisos, cierre de sesión) deja de poder descargar desde su siguiente petición, y un archivo retirado deja de entregarse al instante. **Decidido (D-ARC-04):** la entrega pasa por la aplicación; no se reparten direcciones del almacén. | Prueba: con una dirección de descarga obtenida antes, tras cerrar sesión, tras la baja y tras retirar el archivo, la descarga falla. | GEN-014; LAB-012; LID MIN-ARC-L09; corrige WL R9 (el enlace sirve 15 minutos sin sesión, también tras la baja o el retiro) |
| ARC-031 | La respuesta de una entrega lleva las protecciones del navegador: el tipo sale de la lista cerrada (nunca del archivo); se indica **no adivinar el tipo**; **solo se muestra en pantalla lo que el servidor ya recodificó**: las miniaturas, las imágenes de una orden a tamaño completo y el logotipo; los PDF, los modelos 3D y cualquier contenido sin recodificar **nunca se abren dentro de la aplicación** y salen siempre como archivo adjunto (condición de David del 2026-12-14 con D-ARC-11, corregida por él ese mismo día); lleva una política de contenido que no deja ejecutar nada; y **no se guarda en caché** compartida. | Prueba: cabeceras de la respuesta para un PDF y un modelo 3D: llevan la indicación de archivo adjunto y la de no adivinar el tipo. Las de una imagen de orden recodificada, una miniatura y el logotipo llevan la de no adivinar el tipo y un tipo de imagen de la lista cerrada, y se pueden mostrar en pantalla. | GEN-133; ADR-0007; LAB sección 8c punto 4; LID MIN-ARC-L10; WL MIN-ARC-019 |
| ARC-032 | El nombre con el que se descarga un archivo viaja en la respuesta, **nunca en la dirección**. Ese nombre lleva la extensión del tipo detectado (ARC-011), no la que puso el usuario (propuesta de la revisión de seguridad; lectura confirmada por David, 2026-12-14). | Prueba: ninguna dirección de descarga contiene el nombre original; un PDF subido con nombre terminado en `.html` se descarga con extensión `.pdf`. | GEN-130; corrige WL R6 |
| ARC-033 | La **lista de archivos** de un registro devuelve, de cada uno: identificador, nombre original, tipo, tamaño, quién lo subió (su nombre en el laboratorio, ACC-003) y cuándo. **No devuelve** el lugar de guardado. | Prueba: la respuesta no trae el lugar de guardado ni correos. | GEN-130; informe de minado, sección 3, viñeta posterior a MIN-ARC-021 (WL sí devuelve la ruta interna de guardado; no se hereda) |
| ARC-034 | **Decidido (D-ARC-08):** cada **descarga** de un archivo de una orden queda en la bitácora del laboratorio (quién, qué archivo, cuándo). Ver la lista y las miniaturas no. **Decidido (David, 2026-12-14):** **ver una imagen a tamaño completo** en pantalla (ARC-031) sí queda en la bitácora, con **una sola entrada por persona, archivo y día**; que no haya dos la asegura la base, no una comprobación aparte. «Día» es el **día calendario en la zona horaria del laboratorio** (LAB-014; decidido por David, 2026-12-15, en sustitución de «el día de México», que había fijado ese mismo día). El día lo calcula el servidor, nunca el navegador, con la zona vigente al escribir, y se guarda en la entrada; el cambio de zona ya queda en la bitácora (LAB-016) (lectura del agente, por confirmar). **Si la entrada no se puede escribir, el archivo no se entrega**: ni la descarga ni la vista a tamaño completo (decidido por David, 2026-12-15; son datos de salud, GEN-131). | Prueba: descargar deja una entrada; listar no; ver la misma imagen a tamaño completo tres veces el mismo día deja una sola entrada, y verla otra persona o al día siguiente deja otra; el cambio de día se cuenta con la zona horaria del laboratorio (LAB-014), probado con un laboratorio cuya zona no es la de México; cambiar la zona entre dos vistas del mismo día no suprime la entrada de un día real distinto; con la bitácora fallando, la descarga y la vista a tamaño completo responden error y no entregan nada. | GEN-131 (datos sensibles de salud); LID MIN-ARC-L11. WL no registra (MIN-ARC-021). GEN-120 no pide registrar lecturas, y AUD-034 decidió no registrar las consultas de la bitácora |
| ARC-035 | En **modo acompañamiento** el operador solo ve y descarga, y cada consulta queda en la bitácora (GEN-110). Subir y retirar se rechazan. **Pendiente** de cómo lee el operador un módulo (SPEC general §7). | Cuando se resuelva el pendiente: prueba de que subir y retirar se rechazan y de que cada descarga deja su entrada. | GEN-110, GEN-011; WL MIN-ARC-013 (el modo fantasma ve y no escribe); corrige WL R10 |

### 3.5 Visibilidad de un archivo (ola 1a)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ARC-040 | **Decidido (D-ARC-07):** cada archivo de una orden tiene una **clase de visibilidad**: *compartido* (lo ven el laboratorio y el cliente) o *interno* (solo el personal del laboratorio). Lo que sube un usuario del portal es siempre compartido; el personal elige la clase al subir. La clase **nace con ARC en la ola 1a**, para que ORD y POR (también de la ola 1a) no se construyan sin ella. En WL no existe: el dentista ve todo lo que sube el laboratorio (MIN-ARC-014). | Un archivo interno no aparece en la lista del portal y su descarga desde el portal responde 404; un archivo subido desde el portal queda compartido. | GEN-022 (el portal nunca ve las notas internas; extenderlo a los archivos internos: lectura confirmada por David, 2026-12-14); LID MIN-ARC-L07, MIN-ROL-017 |
| ARC-041 | La clase es **obligatoria** al guardar (no hay archivos sin clase); si por un error existiera uno, se niega al portal. Cambiar la clase exige «retirar archivos de otros» (decidido, D-ARC-05) y queda en la bitácora. | Prueba: guardar un archivo de orden sin clase se rechaza en la base; un archivo interno no se entrega al portal. | LID MIN-ROL-017 («sin clasificación verificada se niega») |

### 3.6 Retirar, restaurar y conservar
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-050 | **Decidido (D-ARC-09):** **retirar** un archivo lo quita de las listas y de las descargas **al instante**, pero no borra su contenido. Queda quién lo retiró y cuándo. Dos retiros a la vez dejan un solo registro. *(Ola 1a.)* | Prueba: tras retirarlo, no aparece ni se descarga (404); la bitácora tiene una sola entrada aunque se pida dos veces. | WL MIN-ARC-026; LID MIN-ARC-L15 |
| ARC-051 | **Quién retira un archivo de una orden (decidido, D-ARC-05 y D-ARC-15):** cada quien, lo que él mismo subió; lo que subió otra persona, solo el personal con «retirar archivos de otros». Un usuario del portal nunca retira lo que no subió. Quien **no puede ver** un archivo (por ejemplo, el portal ante uno interno, ARC-040) recibe «no encontrado», no «prohibido», para no revelar que existe. En qué estados de la orden se puede subir y retirar lo fija la SPEC de ORD. Esta regla **no aplica al logotipo** (ARC-063). *(Ola 1a.)* | Prueba de API: un dentista que retira un archivo compartido del laboratorio recibe 403 y, si el archivo es interno, 404; personal sin el permiso que retira el archivo de otro recibe 403; con el permiso, se retira. | WL MIN-ARC-015; corrige WL R3; WL MIN-ARC-016 (en WL no depende del estado de la orden) |
| ARC-052 | **Decidido (D-ARC-10):** un archivo retirado se puede **restaurar** mientras su contenido siga guardado, con el permiso «retirar archivos de otros». Si la orden ya está en su máximo de archivos, o al restaurarlo pasaría su tope de tamaño total (ARC-014), la restauración se rechaza: un archivo restaurado vuelve a ser activo. La comprobación va en la misma operación que restaura, como en ARC-014 (confirmado por David, 2026-12-15). Queda en la bitácora. WL no tiene restauración (R3). | Restaurar lo devuelve a la lista; sin el permiso, 403; con la orden en su máximo, o si pasaría el tope de tamaño total, se rechaza (409). | Regla nueva (D-ARC-10); WL R3 («no se encontró ruta para restaurarlo») |
| ARC-053 | **Borrado físico y plazo de conservación (decidido, D-ARC-09): no se borra nada hasta fijar el plazo, y el plazo se decide antes de migrar; hasta entonces, pendiente.** Depende de las obligaciones sobre datos de pacientes (GEN-131) y de la purga (GEN-160). **Mientras no se decida, no se borra físicamente ningún contenido**, y nadie puede borrarlo desde la aplicación. | Prueba en la ola 1a: no existe operación que borre contenido; la cuenta de la aplicación no puede borrar del almacén. | GEN-131, GEN-160; AUD-060 (mismo criterio en la bitácora). Material: WL borra a los 30 días del retiro, pero con la limpieza apagada (MIN-ARC-027, R2) |
| ARC-054 | Cuando exista la limpieza: trabaja **por lotes, avanza siempre** aunque haya muchos pendientes, y **avisa si falla**; un fallo suyo no tumba otras tareas. | Prueba (cuando se construya): con más pendientes que un lote, cada corrida borra un lote. | Corrige WL R2 (con más de 100 pendientes no borra ninguno, todos los días) |
| ARC-055 | Qué pasa con los archivos al **eliminar una orden** lo fija la SPEC de ORD; al **purgar un laboratorio**, la de LAB (LAB-051). ARC da la operación: primero se marca en la base y después se borra el contenido, con reintentos, para que nunca queden registros que apunten a contenido borrado. **Pendiente** con ARC-053. | — | Corrige WL R11; material: WL MIN-ARC-028 (al eliminar una orden borra sus archivos aunque la orden se conserve por tener pagos) y MIN-ARC-029 |
| ARC-056 | Contenido **huérfano** (guardado sin registro, ARC-020): **tiene que ser detectable** (condición de David, 2026-12-14). Desde la ola 1a (lectura confirmada por David, 2026-12-14) existe una revisión que compara el almacén con los registros y lista el contenido sin registro, por laboratorio y sin borrar nada. **Pendiente:** cada cuánto corre, quién recibe el informe y la limpieza, que se decide junto con D-ARC-09 (ARC-053). | Prueba: tras una subida con el guardado del registro fallando (ARC-020), la revisión lista ese contenido con su laboratorio y no lo borra. | WL MIN-ARC-030 (programa manual); condición de David del 2026-12-14 |

### 3.7 Logotipo del laboratorio (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-060 | El logotipo es una imagen PNG, JPEG o WebP (ARC-010), **siempre** se vuelve a codificar, igual que las imágenes de una orden (D-ARC-16) y sin excepción (LAB sección 8c punto 4 pide que el logotipo no pueda traer contenido activo) y tiene su tamaño máximo (ARC-013). Subirlo, cambiarlo o quitarlo exige «configurar el laboratorio» (LAB-015). | Prueba de API: subir, cambiar y quitar; sin el permiso, 403; se rechazan un SVG, un logotipo animado y uno que pasa el máximo de píxeles de D-ARC-02 (MIN-ARC-032). | LAB-012, LAB-015; WL MIN-ARC-032, MIN-ARC-035 |
| ARC-061 | El logotipo **solo puede ser un archivo subido** al sistema. **Nunca se acepta una dirección** (ni externa ni interna) como logotipo. | Prueba: mandar una dirección en lugar de un archivo se rechaza (422) y no cambia nada. | Corrige WL MIN-ARC-034 y R4 (un laboratorio puede provocar que se borre el logotipo de otro, y cargar direcciones externas en la pantalla de los demás) |
| ARC-062 | El logotipo se entrega **solo con sesión de ese laboratorio** (personal y portal), con las reglas de la sección 3.4; se muestra como imagen (ARC-031). No hay ruta pública. | Prueba: sin sesión, 401; con sesión de otro laboratorio, 404. | LAB-012, LAB-R04, LAB-R05 (decidido, D-LAB-10); corrige WL MIN-ARC-033 |
| ARC-063 | Al cambiar o quitar el logotipo, **el anterior se retira** en la misma operación y deja de entregarse. Basta «configurar el laboratorio», lo haya subido quien lo haya subido: no se pide «retirar archivos de otros». El cambio deja **una sola entrada** en la bitácora, «cambió el logotipo» (LAB-016); no se escriben además un «subir» y un «retirar». | Prueba: una persona con «configurar el laboratorio» y sin «retirar archivos de otros» cambia el logotipo que subió otra; el anterior ya no se entrega; la bitácora tiene una sola entrada. | LAB-015, LAB-016; corrige WL R12 (los logotipos viejos siguen públicos) |

### 3.8 Enlaces sin sesión
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ARC-070 | **Decidido (D-ARC-04, opción a):** en la ola 1a **ningún archivo se entrega sin sesión**. Si un módulo necesita después un enlace sin sesión (la exportación de un laboratorio, LAB-041), ese enlace cumple GEN-105 y GEN-106: se puede revocar, deja rastro de cada uso, deja de servir al cerrar sesión en todos lados o cambiar la contraseña, y vence a las 24 horas. | En la ola 1a no existe ninguna ruta que entregue un archivo sin sesión. | GEN-105 (por validar), GEN-106, LAB-041; corrige WL R5 (15 días, sin revocación, con un enlace directo por cada archivo) |

### 3.9 Bitácora del módulo (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| ARC-080 | **Subir, retirar y restaurar** un archivo de una orden quedan en la bitácora del laboratorio, **en la misma operación**: si la bitácora no se puede escribir, el cambio no ocurre. La entrada lleva el identificador del archivo, su tipo y su tamaño; **no** lleva el nombre original ni la descripción. | Prueba: con la bitácora fallando, la subida y el retiro no ocurren; ninguna entrada contiene el nombre del archivo. | AUD-005, AUD-011; WL MIN-ARC-025 (ya lo hace así) |
| ARC-081 | Los tipos de acción de ARC (subir, retirar, restaurar, cambiar logotipo, descargar y ver una imagen a tamaño completo; D-ARC-08, ARC-034) se agregan a la lista cerrada de la bitácora en el PR que los construye. | Revisión: cada tipo tiene su prueba. | AUD-023 |

### 3.10 Laboratorio en solo lectura (pendiente)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| ARC-090 | Qué puede hacer con sus archivos un laboratorio que no esté en estado normal: **pendiente** de los estados del laboratorio (GEN-005, LAB-030). | — | GEN-005. Material: en WL, en solo lectura se lista y se descarga, pero no se sube, no se borra ni se cambia el logotipo (MIN-ARC-037) |

## 4. Datos
- **Archivo** (con `laboratorio_id`; seguridad por filas activada y forzada, con políticas de lectura y de escritura,
  `AGENTS.md` §4): identificador; registro dueño, con una referencia propia por tipo de dueño y llave compuesta con
  el laboratorio (ARC-002); tipo detectado; tamaño en bytes (entero); lugar
  de guardado (lo pone el servidor, ARC-003); huella (ARC-022); nombre original y descripción; quién lo
  subió (la relación persona–laboratorio, no la cuenta global) y cuándo;
  clase de visibilidad (ARC-040); y los datos del retiro (quién y cuándo).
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
| Máximo de archivos de la orden alcanzado | 409 con su código propio (lectura confirmada por David, 2026-12-14; WL responde 400) |
| Tope de tamaño total de la orden alcanzado (ARC-014) | 409 con su código propio (confirmado por David, 2026-12-14) |
| Tope de subidas por persona | 429 |
| El almacén no responde | 503 sin detalles; no queda nada a la vista (ARC-020) |
| La bitácora no se puede escribir | 500 sin detalles; el cambio no ocurre (ARC-080) y, en una descarga o una vista a tamaño completo, el archivo no se entrega (ARC-034) |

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

## 7. Decisiones de David y lo que sigue abierto

### 7.1 Paquete D-ARC: decidido por David el 2026-12-14
Son decisiones del dueño del producto (SPEC general §7); ninguna lleva fila en `docs/PREGUNTAS-CLIENTE.md`. Las
opciones, los riesgos y la recomendación del agente que David tuvo a la vista están en la versión 0.3 de este
documento (PR #48, commit `43f9e5d`).

| ID | Tema | Decisión de David (2026-12-14) | Afecta |
|---|---|---|---|
| D-ARC-01 | Tipos de archivo de una orden | Los de WL: PNG, JPEG, WebP, PDF, STL y PLY | ARC-010 |
| D-ARC-02 | Tamaños máximos | Valores propios: modelos 3D (STL y PLY) hasta **80 MiB**; imágenes 10 MiB, PDF 10 MiB y logotipo 2 MiB, como WL, igual que los límites de píxeles (imágenes: 12 000 por lado y 40 millones en total; logotipo: 4096 por lado y 16 millones en total). Consecuencias que David pidió dejar escritas: la forma de subir 80 MiB queda pendiente del ADR del almacenamiento, con el dato del carril D; y la comprobación del archivo completo no lo carga entero en memoria y tiene tope de tiempo | ARC-011 a ARC-013, ARC-016, ARC-060 |
| D-ARC-03 | Máximo por orden y cuota | Máximo 20, comprobado de forma que las subidas simultáneas no lo salten. Cuota por laboratorio según el plan, definida en la SPEC de SUS; mientras tanto solo se lleva la cuenta | ARC-014, ARC-015 |
| D-ARC-04 | Cómo se entrega una descarga | Siempre a través de la aplicación, que comprueba el acceso cada vez | ARC-030, ARC-034, ARC-062, ARC-070 |
| D-ARC-05 | Permisos del personal | Dos permisos: «subir archivos a órdenes» (Administrador, Gerente, Producción, Recepción y Recepción y aprobación) y «retirar archivos de otros» (Administrador y Gerente). Sobre ACC-044: en la ola 1a basta con sumarlos a la plantilla de roles; el mecanismo para los laboratorios que ya existen se construye antes de que haya laboratorios reales | ARC-R01 a ARC-R03, ARC-041, ARC-051 |
| D-ARC-06 | Proveedor y cifrado en reposo | Cifrado en reposo obligatorio. El proveedor se decide en un ADR propio antes de construir ARC; esta SPEC no lo elige | ARC-004 a ARC-006 |
| D-ARC-07 | Archivos internos | Sí: compartido o interno. Sin clase, no sale al portal | ARC-040, ARC-041 |
| D-ARC-08 | Registrar descargas | Sí, cada descarga de un archivo de una orden; no las listas ni las miniaturas. Ver una imagen a tamaño completo también queda, con una sola entrada por persona, archivo y día (precisión de David del mismo día). El 2026-12-15 fijó que, si la entrada no se puede escribir, el archivo no se entrega, y que «día» es el de la zona horaria del laboratorio (LAB-014; primero dijo «el de México» y lo cambió ese mismo día) | ARC-034, ARC-081 |
| D-ARC-09 | Retiro y conservación | Retirar no borra el contenido, y no se borra nada hasta fijar el plazo; el plazo se decide antes de migrar. La limpieza del contenido sin registro se decide junto con esto | ARC-020, ARC-050, ARC-053 a ARC-056 |
| D-ARC-10 | Restaurar | Sí, con «retirar archivos de otros», mientras el contenido siga guardado | ARC-052 |
| D-ARC-11 | Archivos disfrazados y antivirus | Se comprueba el archivo completo de PDF, STL y PLY. Antivirus: fuera de la ola 1a, con decisión antes de migrar. Condición: toda descarga sale como archivo adjunto y con la cabecera que impide adivinar el tipo; nada se abre dentro de la aplicación, salvo las miniaturas ya recodificadas **(condición corregida por David ese mismo día: ver «Precisiones», abajo)** | ARC-011, ARC-018, ARC-031 |
| D-ARC-12 | Respaldo de los archivos | Los mismos objetivos que la base (GEN-170 a GEN-173) y la restauración de un solo laboratorio (GEN-171) | ARC-006 |
| D-ARC-13 | Huella | Sí, guardada al subir y comprobada al entregar | ARC-022 |
| D-ARC-14 | Tope de subidas y reintentos | 10 por minuto por persona; una subida repetida por un corte de red no duplica | ARC-024, ARC-025 |
| D-ARC-15 | Qué hace el dentista | Como WL: ve, descarga, sube y retira solo lo que él subió; la SPEC de ORD fija en qué estados | ARC-R04, ARC-051 |
| D-ARC-16 | Tratamiento de imágenes de una orden | Se vuelven a codificar, sin metadatos, sin animadas, con miniatura. Condición: la recodificación no altera el color; se conserva o se convierte el perfil de color y se usa calidad alta **(precisada por David ese mismo día: siempre a sRGB; ver «Precisiones», abajo)** | ARC-012, ARC-023 |
| D-ARC-17 | Tope de tamaño total por orden | Sí, con 500 MiB como valor de partida; cuenta solo los archivos activos, y lo retirado cuenta para el consumo total del laboratorio (precisión de David del mismo día); al pasarlo se responde 409. El 2026-12-15 confirmó que restaurar también se rechaza si pasaría el tope, y que la cuota por laboratorio o el plazo de borrado es requisito antes de recibir datos reales | ARC-014, ARC-015, ARC-052 |

**Precisiones de David del mismo día, después de aprobar la 1.0:** corrigió su condición de D-ARC-11: lo que el
servidor ya recodificó (miniaturas, imágenes de una orden a tamaño completo y logotipo) se puede ver en pantalla; los
PDF, los modelos 3D y todo contenido sin recodificar siempre se descargan como adjunto (ARC-031). Y fijó el perfil de
color de D-ARC-16: se convierte siempre a sRGB (ARC-012).

**Lecturas del agente que David confirmó (2026-12-14):** el tipo se decide solo por el contenido y no se exige que
la extensión coincida (ARC-011); largo máximo del nombre original, 200 caracteres (ARC-021); GEN-022 se extiende a los
archivos internos (ARC-040); se responde 409 al pasar el máximo de archivos (sección 5). La lectura de la subida
fallida (ARC-020) quedó confirmada **con condición**: el contenido sin registro tiene que ser detectable (ARC-056).
Después confirmó otras cinco: «80 MB» es 80 MiB y las peticiones de imagen, PDF y logotipo conservan 32 MiB por
petición (ARC-013); el logotipo se muestra como imagen (ARC-031, ARC-062); el nombre de la descarga lleva la extensión
del tipo detectado (ARC-032); y la revisión del contenido sin registro existe desde la ola 1a (ARC-056).

### 7.2 Lo que sigue abierto
Nada de esto está decidido.

| Tema | Qué falta | Quién y cuándo | Afecta |
|---|---|---|---|
| Forma de subir un modelo de hasta 80 MiB | Elegir entre trozos a través de la aplicación, HTTP/2 o subida directa al almacén con verificación posterior | ADR del almacenamiento, con el dato que traiga el carril D; antes de construir la subida de modelos | ARC-013; si es subida directa, también ARC-004 y ARC-030 |
| Proveedor del almacenamiento | Elegirlo (servicio pagado) | ADR propio, con su auditoría y el OK de David; antes de construir ARC | ARC-004 a ARC-006 |
| Plazo de conservación, borrado físico y limpieza del contenido sin registro | Fijar plazo y forma, según las obligaciones sobre datos de pacientes (GEN-131) y la purga (GEN-160) | David; antes de migrar | ARC-053 a ARC-056 |
| Antivirus | Decidir si lo hay y con qué servicio | David; antes de migrar | ARC-018 |
| Cada cuánto corre la revisión de contenido sin registro y quién recibe su informe | Fijarlo | Plan de ARC, con el OK de David | ARC-056 |
| Bitácora caída cuando la persona ya tiene su entrada del día | Decir si se entrega la segunda vista del mismo día, que no escribe una entrada nueva (ARC-034) | David; plan de ARC | ARC-034 |
| Alerta de crecimiento de lo retirado | **Propuesta** de la revisión de seguridad (2026-12-14), sin decidir: avisar a operación si lo retirado de un laboratorio crece de forma anómala, mientras no exista la cuota (ARC-015) | David; plan de ARC | ARC-015 |
| Ver una imagen a tamaño completo en modo acompañamiento | Decir si al operador le aplica «una entrada por persona, archivo y día» (ARC-034) o «cada consulta» (GEN-110) | Con el pendiente del operador (SPEC general §7) | ARC-034, ARC-035 |
| Operador en modo acompañamiento | Cómo lee el operador un módulo | SPEC general §7 | ARC-R07, ARC-035 |
| Laboratorio que no está en estado normal | Qué puede hacer con sus archivos | Estados del laboratorio (GEN-005, LAB-030) | ARC-090 |

## 8. Lo que este documento pide a otros documentos (no los edita)
Va también en el cuerpo del PR, en «Para la sesión principal». Son propuestas, salvo donde se cita una decisión de
David.
- **SPEC general §5:** fila de ARC: «Depende de» LAB, ACC y AUD; estado «aprobada (David, 2026-12-14)».
- **SPEC general:** escribir que GEN-170 a GEN-173 cubren los archivos, también en la restauración de un solo
  laboratorio (D-ARC-12, decidido); y agregar el ADR del almacenamiento a la lista de la sección 4.9. Ese ADR decide
  el proveedor (D-ARC-06) y la forma de subir los modelos de hasta 80 MiB (D-ARC-02).
- **SPEC de ACC y plan de los cimientos (decidido por David, 2026-12-14):** en la ola 1a basta con sumar los
  permisos nuevos a la plantilla de roles; el mecanismo de sugerencias de ACC-044 para los laboratorios que ya
  existen se construye antes de que haya laboratorios reales. Los dos permisos de ARC y sus roles de partida están en
  D-ARC-05.
- **Pendientes que se deciden antes de migrar** (para `docs/AVANCE.md` o donde la sesión principal los lleve): el
  plazo de conservación y el borrado físico (D-ARC-09), la limpieza del contenido sin registro y el antivirus
  (D-ARC-11). **Requisito antes de recibir datos reales** (decidido por David, 2026-12-15): que exista la cuota por
  laboratorio (SPEC de SUS) o el plazo de borrado (D-ARC-09) (ARC-015).
- **Carril D (plan de despliegue):** traer el dato que necesita el ADR del almacenamiento para decidir la forma de
  subir archivos de 80 MiB.
- **SPEC de SUS (ola 1b):** define la cuota de almacenamiento por laboratorio (D-ARC-03); ARC ya lleva la cuenta.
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
- 1.0 (2026-12-14): David decide el paquete D-ARC (sección 7.1) y aprueba la SPEC. Cambia el máximo de los modelos 3D
  a 80 MB, con la forma de subirlos pendiente del ADR del almacenamiento; la comprobación completa no carga el archivo
  en memoria y tiene tope de tiempo; la recodificación no altera el color; toda descarga sale como adjunto salvo las
  miniaturas; el contenido sin registro tiene que ser detectable; y en la ola 1a los permisos nuevos solo se suman a
  la plantilla de roles. Queda una propuesta nueva sin decidir: tope de tamaño total por orden (D-ARC-17).
- 1.1 (2026-12-14): decisiones de David sobre lo que quedó abierto en la 1.0: se puede ver en pantalla lo que el
  servidor ya recodificó, también las imágenes de una orden a tamaño completo, y lo demás siempre se descarga
  (ARC-031); tope de tamaño total por orden, 500 MiB de partida (D-ARC-17, ARC-014); el color se convierte siempre a
  sRGB (ARC-012); y cinco lecturas confirmadas (ARC-013, ARC-031, ARC-032, ARC-056, ARC-062).
- 1.2 (2026-12-14): dos decisiones más de David: ver una imagen a tamaño completo queda en la bitácora, con una sola
  entrada por persona, archivo y día (ARC-034, ARC-081); y el tope de 500 MiB por orden cuenta solo los archivos
  activos, lo retirado cuenta para el consumo total del laboratorio y al pasarlo se responde 409 (ARC-014, ARC-052,
  sección 5).
- 1.3 (2026-12-15): decisiones de David sobre lo que quedó abierto en la 1.2: la cuota por laboratorio o el plazo de
  borrado es requisito antes de recibir datos reales (ARC-015); si la bitácora no se puede escribir, no se entrega el
  archivo, y «día» es el de México (ARC-034); y confirma que restaurar se rechaza si pasaría el tope (ARC-052).
- 1.4 (2026-12-15): decisión de David: «día» en la bitácora es el día de la zona horaria del laboratorio (LAB-014),
  no el de México (ARC-034, D-ARC-08). Reconfirma, sin cambios en el texto, las otras tres decisiones de la 1.3.
