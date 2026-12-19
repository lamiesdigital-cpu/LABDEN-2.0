# Plan de despliegue de staging

- **Estado:** borrador para decisión de David. **Nada de este plan está ejecutado.** Lo decidido por David está en la sección 3.1.
- **Decisiones y preguntas de las series D-STG y P-STG: David las contestó el 2026-12-15** (sección 3.1). El 2026-12-15
  resolvió también el choque entre D-STG-15 y P-STG-11 y confirmó las lecturas de D-STG-3 y P-STG-14: **no queda
  ninguna abierta**. La nota del 2026-12-14 («siguen
  sin decidir hasta que P6 esté cerca») queda sustituida por esas respuestas. Lo que el plan llama «lo ya decidido» son
  decisiones anteriores de David, con su fuente. Donde una respuesta de 3.1 difiere de la recomendación que el resto
  del plan da por hecha, **manda la respuesta de David tal como la dio** (D-STG-3: balanceador regional en lugar del global; D-STG-5: Resend en lugar de SES). En
  D-STG-3, David confirmó el balanceador regional en México, con las verificaciones previas de 3.1. Las demás secciones se ajustan al ejecutar el
  paso que las usa. Nada está ejecutado.
- **Fecha:** 2026-12-13; ampliado el 2026-12-14 con las secciones 4.12 y 4.13 · **Autor:** carril D (documentos), por
  encargo de David (2026-12-13 y 2026-12-14).
- **Qué es:** solo investigación y documento. No se ejecutó `gcloud`, no se creó ninguna cuenta ni recurso y no se
  contrató nada. Tampoco se tocó código.
- **Riesgo del plan:** alto (`AGENTS.md` §1: despliegue, infraestructura y autenticación). Lleva las dos auditorías
  de `AGENTS.md` §2 (sección 12). La ampliación del 2026-12-14 tiene sus propias auditorías, en la misma sección.
- **Cumple o prepara:** GEN-132 (conexión cifrada y verificada), GEN-150 (secretos), GEN-170 y GEN-172 a GEN-175 (respaldos; GEN-171, restaurar un solo laboratorio, sigue pendiente en ADR-0006 y
  este plan no lo prueba),
  GEN-033 (freno de intentos); ADR-0001, ADR-0002, ADR-0006, ADR-0007 y ADR-0008; filas 4, 5 y 6 de
  `docs/LISTA-ARRANQUE.md`; defensa 3 de `docs/AMENAZAS.md`; decisiones D4, D7 y D8 del plan de cimientos. Desde el
  2026-12-14 trae además el dato para el ADR del almacenamiento (SPEC de ARC: ARC-003 a ARC-006, ARC-013, ARC-053,
  ARC-056, D-ARC-04, D-ARC-06 y D-ARC-12) y lo que el plan de P5 dejó para el despliegue (secciones 6, 12 y 14 de ese plan).

## Cómo leer este documento

Cada dato de un proveedor lleva una marca y un número de fuente entre corchetes (lista en la sección 13):

| Marca | Significa |
|---|---|
| **✔** | Leído en la página oficial y **verificado el 2026-12-13** (en las secciones 4.12 y 4.13, **el 2026-12-14**) |
| **(buscador)** | Solo se vio el resumen del buscador; la página oficial no cargó. **No verificado** |
| **(lectura)** | Conclusión del agente a partir de datos verificados. No lo dice la documentación tal cual |
| **NV** | **No verificado**: la documentación no lo dice o no se pudo leer. Hay que medirlo o confirmarlo |

**Sobre los precios:** son en USD, sin impuestos, con el mes de 730 horas. Las páginas de precios de Google no
dejaron leer la tarifa específica de Querétaro (`northamerica-south1`) para Cloud SQL, Cloud Storage ni la bóveda de
respaldos: esas cifras son de la tabla visible, **cuya región no se pudo identificar** (ADR-0001 partió de las de Phoenix,
`us-west8`), y **México suele costar algo más**.
Antes de crear cualquier recurso se confirman con la calculadora oficial (ADR-0001, pendiente).

Todo lo que este plan llama «recomendación» es **propuesta del agente**. Decide David.

---

## 1. Objetivo

Tener un ambiente de **staging** en Google Cloud, región México, donde corran los tres servicios de LABDEN 2.0
(API, inicio de sesión y pantallas) contra una base Cloud SQL, con las mismas defensas que tendrá producción, para:

1. probar cada cambio antes de producción (`AGENTS.md` §0: staging es obligatorio);
2. **medir** lo que hoy son suposiciones (saltos de confianza, registros de auditoría, respaldos);
3. cerrar las filas 4, 5 y 6 de la lista de arranque.

Staging **nunca** lleva datos reales de laboratorios ni de pacientes (`AGENTS.md` §4).

## 2. Resumen para David

**Lo que recomiendo, en una tabla** (el detalle y las opciones, en las secciones 4.1 a 4.11):

| # | Tema | Recomendación | Costo al mes (staging) |
|---|---|---|---|
| 1 | Dónde corre cada servicio | Tres servicios de Cloud Run en Querétaro, cada uno con su cuenta de servicio; se apagan sin uso | 0 a 30 |
| 2 | Conexión a la base | IP privada, con el **conector oficial de Cloud SQL para Node** y **cuentas por IAM** (sin contraseñas) para la API y el inicio de sesión. La cuenta dueña sigue con contraseña | ~27 (la base) + ~7 (red privada, sin verificar) |
| 3 | pgaudit y registros | La lista de ajustes de la sección 4.3, comprobada al crear la instancia; registros copiados a otro proyecto | 0 (dentro de lo gratuito, por confirmar) |
| 4 | Secretos | Secret Manager, como variables y con versión fija; un secreto por permiso | menos de 1 |
| 5 | Un solo origen | Balanceador de aplicaciones externo **global** de Google, con rutas por camino. **David eligió el regional en México** (3.1, D-STG-3): costo y disponibilidad por confirmar | ~18 (global) |
| 6 | Límite de peticiones en el borde | Cloud Armor sobre ese balanceador, por dirección real del cliente | ~9 |
| 7 | Identidad entre servicios | Token de identidad de Google, verificado por el propio servicio, con lista cerrada de cuentas | 0 |
| 8 | Correo | Amazon SES; en staging se queda en su modo de pruebas (solo manda a direcciones verificadas) | ~0 |
| 9 | Respaldos | Los de ADR-0006, y en staging se hace **el simulacro** que ese ADR dejó pendiente | menos de 2 |
| 10 | Staging y producción | Un proyecto de Google por ambiente, más uno aparte para respaldos y registros | 0 |
| 11 | GitHub y CI | Pasar a Pro **al crear staging**; CI completo sobre el commit que se despliega | ~4 (NV) |
| 12 | Almacén de archivos de órdenes (dato para su ADR, que es el que elige proveedor) | **Si el ADR elige Google:** Cloud Storage en Querétaro, privado, con una cuenta que no puede borrar ni sobrescribir, versiones y borrado suave. Modelos de 80 MiB: **por trozos a través de la aplicación** | menos de 1 |
| 13 | Lo que pide el plan de P5 | Trabajo de fondo con Cloud Scheduler en staging (y CPU siempre asignada en producción); inicio de sesión con 2 GiB y cola de 35 hasta medir; API con cobro por instancia sin instancia mínima; token de identidad pedido al servidor de metadatos | ~0 en el inicio de sesión y pocos USD en la API (NV) en staging; unos 58 más si se enciende la CPU siempre asignada con 2 GiB |

**Costo total estimado de staging: de 40 a 65 USD al mes** (unos 65 con lo que recomiendo), y hasta unos 95 si se deja una instancia siempre
encendida de cada servicio. Es más que los 30 a 40 que estimó ADR-0001, porque ese cálculo no contaba el balanceador,
Cloud Armor ni la red privada. Desglose en la sección 5.

**Cuatro hallazgos que cambian lo que se daba por hecho** (son lecturas del agente; los tres primeros salen de documentación verificada y el cuarto solo de un resumen del
buscador; todos se confirman en staging):

1. **Entrar por IAM cambia el nombre de la cuenta de base.** Con IAM, la API entra como
   `nombre-de-la-cuenta@proyecto.iam` ✔ [B2], no como `labden_app`. Hoy la API **se niega a arrancar** si la cuenta no
   es `labden_app` (`apps/api/src/datos/grupo.ts`), y los tiempos máximos están puestos en esa cuenta
   (`db/roles.ts`). No es un cambio de configuración: es un cambio de diseño de las cuentas de ADR-0002, con su ADR,
   sus auditorías y sus pruebas (paso S1).
2. **La verificación de la conexión que exige hoy la API no funciona tal cual en Cloud SQL.** Con el certificado por
   defecto, el nombre del servidor solo viene en el certificado si la conexión es por Private Service Connect ✔ [A7].
   Con el conector oficial ese problema desaparece, porque verifica él.
3. **La excepción de pgaudit es más angosta de lo que se pensaba, pero sigue abierta.** pgaudit sí tapa la contraseña
   cuando el `ALTER ROLE` va directo; no la tapa dentro de un bloque `DO`, que es justo lo que hace `db/roles.ts`
   (lectura) [C3]: se leyó en el código original de pgaudit, no en la versión que usa Cloud SQL. **No cuenta como
   verificado** hasta probarlo en staging (medición 4).
4. **Una cuenta de base creada desde la consola de Google nace con permisos de más** (`cloudsqlsuperuser`)
   (buscador) [B9]. Las cuentas de LABDEN se crean por SQL con `db/roles.ts`, nunca desde la consola.

**Lo que necesito de ti** está en la sección 6, y las decisiones, en la sección 3.

---

## 3. Decisiones que necesita David

**Estado:** David las contestó todas el 2026-12-15 (sección 3.1). La columna «Recomendación del agente» se
deja como estaba, para ver qué se recomendó.

| # | Decisión | Opciones | Recomendación del agente |
|---|---|---|---|
| D-STG-1 | **Vía de conexión y cuentas por IAM** (fila 6 de la lista de arranque) | (a) conector oficial + IAM; (b) TLS directo con contraseñas; (c) Auth Proxy como contenedor acompañante; (d) conexión integrada de Cloud Run | **(a)**. Pide una dependencia nueva (`AGENTS.md` §2.3) y un ADR nuevo |
| D-STG-2 | **Cómo se fija la contraseña de la cuenta dueña** sin que quede en los registros | (a) huella SCRAM calculada fuera de la base y `ALTER ROLE` directo; (b) por la API de Cloud SQL; (c) también por IAM | **(a)** |
| D-STG-3 | **Balanceador** | (a) global; (b) regional | **(a)** |
| D-STG-4 | **Límite en el borde** | (a) Cloud Armor; (b) solo en la aplicación | **(a)**: (b) contradice tu decisión del 2026-12-12 (dos capas) |
| D-STG-5 | **Proveedor de correo** (D7) | SES, Postmark, Resend, SendGrid, Mailgun | **SES** |
| D-STG-6 | **Cifrado de la copia lógica diaria** (ADR-0006) | (a) el del almacén de Google, en otro proyecto; (b) con llave propia en Google; (c) cifrar el archivo antes de subirlo | **(a)** en staging; para producción, decidir con el asesor |
| D-STG-7 | **Organización de Google Cloud** | (a) crearla ahora (pide un dominio verificado); (b) proyectos sueltos y migrar después | **(a)** si ya tienes el dominio |
| D-STG-8 | **Cuándo pasar GitHub a Pro** | (a) al crear staging; (b) antes del primer pase real a `main` (lo decidido el 2026-12-10) | **(a)** |
| D-STG-9 | **Tamaño de la base de staging** | (a) `db-f1-micro`; (b) `db-g1-small`; (c) 1 vCPU dedicada | **(b)** |
| D-STG-10 | **Cómo se crea la infraestructura** | (a) guía de comandos que se corre paso a paso con tu OK; (b) Terraform | **(a)** para staging; (b) pide una herramienta nueva |
| D-STG-11 | **El primer operador en staging.** Hoy el paso que lo crea solo corre en local (`db/instalar.ts`, paso 3) | Sin opciones todavía: falta diseñarlo | **Pregunta abierta** (sección 11) |
| D-STG-12 | **Cómo se sube un modelo 3D de hasta 80 MiB** (sección 4.12). La decisión formal es del ADR del almacenamiento | (a) por trozos a través de la aplicación; (b) HTTP/2 de punta a punta; (c) subida directa al almacén con verificación posterior | **(a)**; (c) cambia ARC-004 y ARC-030 |
| D-STG-13 | **Cómo se protege y se copia el almacén de archivos** (sección 4.12) | (a) versiones y borrado suave; (b) además, réplica en el proyecto de respaldos; (c) además, retención bloqueada; (d) copia fuera de México | **(a)** en staging, **(b)** en producción, **condicionada a P-STG-13** (no cumple tal cual D-ARC-12) |
| D-STG-14 | **Cifrado en reposo del almacén de archivos** (sección 4.12) | (a) el de Google, que viene siempre; (b) llave propia en Google | **(a)** en staging; para producción, junto con D-STG-6 |
| D-STG-15 | **Trabajo después de responder**, en el inicio de sesión y en la API (sección 4.13) | (A) CPU siempre asignada con una instancia mínima; (B) solo instancia mínima; (C) Cloud Scheduler cada minuto (pide nota tuya en ADR-0008); (E) CPU asignada sin instancia mínima más Cloud Scheduler; (D) hacerlo antes de responder | **(C)** en staging, **(A)** en producción; y en los dos, cobro por instancia con mínimo 0 en la API |
| D-STG-16 | **Tamaño del servicio de inicio de sesión y de su cola de contraseñas** (sección 4.13) | (a) 1 GiB y cola de 17; (b) 2 GiB y cola de 35; (c) 3 GiB y cola de 50; (d) 2 vCPU, 4 GiB y cola de 50 | **(b)** en staging, y medir antes de fijar producción |

### 3.1 Respuestas de David (2026-12-15)

Las dio en la página de decisiones del carril D, con dos opciones y un campo libre por punto. Entre comillas, lo que
David escribió con sus palabras. «Lectura del agente» marca cómo se traduce una respuesta libre a las opciones del
plan: no es decisión de David hasta que él la confirme. «Arrastre de la recomendación» marca lo que viene de la
recomendación del agente y no de la respuesta de David. Esta tabla se anota por encargo expreso de David del
2026-12-15. Los datos personales (como la dirección de correo de las
alertas) no se anotan aquí.

| # | Respuesta de David | Lo que cambia o falta |
|---|---|---|
| D-STG-1 | (a) conector oficial con cuentas por IAM | Faltan el ADR, revisado por alguien que conozca Cloud SQL, y el OK de David a la dependencia nueva (`AGENTS.md` §2.3) |
| D-STG-2 | (a) calcular la huella fuera de la base y fijarla directo | — |
| D-STG-3 | Otra: «Debo ser lo más cercano. México» | **Lectura del agente, confirmada por David el 2026-12-15 («Ok»):** (b) balanceador **regional**, en la región de México. Distinta de la recomendación. Antes de crearlo (en S5) se comprueba por la documentación vigente, y después se mide en S7 repitiendo las mediciones 1 y 2 de la sección 8 sobre el regional: que exista en Querétaro y acepte la entrada «interno y balanceador» (4.5, hoy NV); que Cloud Armor pueda rechazar `/interno/*` con 404 y la regla del camino en bruto (4.5, ADR-0008 §5); que dé el límite por dirección real (4.6, GEN-033); el recuento de saltos de `X-Forwarded-For` (`LABDEN_SALTOS_CONFIABLES`, 4.5 y 4.13), que se midió para el global; y su costo. Si la documentación no lo confirma, se le consulta a David antes de crearlo; si una medición de S7 falla, no se sigue: se vuelve al global (opción a) o se consulta a David |
| D-STG-4 | (a) Cloud Armor | Ver D-STG-3 |
| D-STG-5 | Otra: «Resend» | Distinta de la recomendación (SES). Por verificar en la documentación vigente de Resend: dónde procesa y guarda los correos, si reescribe enlaces y cómo se prueba sin mandar a direcciones reales. Los correos llevan los enlaces de invitación y recuperación con su token: una reescritura o un seguimiento de clics los pasaría por Resend, así que van apagados. La llave de su API va a Secret Manager y la crea David. Opera fuera de México: entra en P-STG-7 |
| D-STG-6 | (a) cifrado de Google, en otro proyecto, en staging | Producción, con el asesor (arrastre de la recomendación) |
| D-STG-7 | (a) crear la organización ya | Con el dominio de P-STG-1, que hay que verificar |
| D-STG-8 | (a) GitHub Pro al crear staging | Cambia lo decidido el 2026-12-10 (antes del primer pase real a `main`) |
| D-STG-9 | (b) `db-g1-small` | — |
| D-STG-10 | (a) guía de comandos paso a paso, con el OK de David | — |
| D-STG-11 | Que el agente proponga un diseño y se lo traiga | Va con P-STG-5 |
| D-STG-12 | (a) por trozos, a través de la aplicación | La decisión formal sigue siendo del ADR del almacenamiento |
| D-STG-13 | (a) en staging y (b) en producción | Condicionada a P-STG-13, ya contestada |
| D-STG-14 | (a) cifrado de Google | En staging. Producción, junto con D-STG-6 (arrastre de la recomendación) |
| D-STG-15 | (C) en staging y (A) en producción. Después dijo «Quiero la opción C» y pidió que se le explicara qué implica que la llamada salga de México | **Producción, (A):** sin choque conocido (CPU siempre asignada; cabe en México). **Staging, (C): decidida** el 2026-12-15, al aceptar David el despertador en Estados Unidos (P-STG-11). Antes chocaba con su primera respuesta a P-STG-11 («todo en México»); con (C) cabe en el tope de P-STG-8. Lo que David decidió es dónde vive la tarea. **Siguen por confirmar con David**, porque su respuesta no los menciona: aceptar con (C) las pérdidas posibles de 4.13 (algún correo de recuperación y eventos T12 o T8) y la ventana de hasta un minuto en el vaciado de la bandeja, y que la identidad del llamante sea la única autorización de esa ruta. Eso amplía lo aceptado en `docs/AMENAZAS.md` (2026-12-12 y 2026-12-13) y lleva su fila allí (sesión principal). Vale solo para staging, sin datos reales; producción sigue en (A). La ruta interna que dispara Cloud Scheduler y la nota en ADR-0008 siguen pendientes (sección 4.13). Si la medición 17 muestra que la tarea de otra región no cuenta como tráfico interno, **no se abre la entrada de `labden-auth`**: se vuelve a (A) o (E), o se consulta a David |
| D-STG-16 | (b) 2 GiB y cola de 35 | Medir antes de fijar producción |
| P-STG-1 | Otra: «labden.mx» | Falta decir cuál será el nombre de staging dentro de ese dominio |
| P-STG-2 | Otra: abrir una cuenta de facturación nueva, con ayuda del agente | El agente no crea cuentas ni recursos: prepara una guía y David la abre |
| Cuenta dueña | Hay que crearla | La crea David. Con segundo factor, como pide la sección 4.10 (arrastre del plan) |
| Cuenta de correo | Hay que crearla, al elegir proveedor | En Resend (D-STG-5); la crea David |
| P-STG-3 | Que el agente proponga plazos y quién lee los registros, y David los aprueba | Pendiente de la propuesta |
| P-STG-4 | Solo David, por correo | La dirección no va en el repositorio |
| P-STG-5 | Por correo, con un paso que David corre junto con el agente | Va con D-STG-11 |
| P-STG-6 | Staging se crea después de P6 | Como propone la sección 6 |
| P-STG-7 | Staging avanza sin datos reales; producción espera al asesor legal | Cubre el balanceador y el correo fuera de México en staging |
| P-STG-8 | Tope de 65 USD al mes | Ver D-STG-15 |
| P-STG-9 | Sí: se amplía el registro de auditoría, al menos para la cuenta dueña | Sin sumar las clases `misc` ni `function` y con `pgaudit.log_parameter` apagado (`docs/AMENAZAS.md`, hallazgo del 2026-12-11, defensa 3); se comprueba con `SHOW` y `pg_db_role_setting` |
| P-STG-10 | 30 días de borrado suave | Ver P-STG-12 |
| P-STG-11 | Primero contestó «no, todo en México». Después de que se le explicara qué viaja, cambió: «despertador en E.U.» | Cloud Scheduler en una región de Estados Unidos, para la opción (C) de D-STG-15, que es de staging. Solo dispara una llamada, sin datos de laboratorios ni de pacientes; en Estados Unidos quedan la configuración de la tarea y el registro de cada llamada |
| P-STG-12 | Otra: «Que lo borre pasando 2 semanas» | El almacén borra solo, a los 14 días, lo rechazado después de guardarse completo. El mecanismo (reglas de borrado por antigüedad) es **NV** (4.12, punto 2): la regla no puede ser solo por antigüedad, porque borraría también lo aceptado; tiene que distinguir lo rechazado (por ejemplo, por su lugar en el almacén), y la cuenta de la aplicación no puede borrar (ARC-053). Con el borrado suave de 30 días (P-STG-10), lo borrado sigue recuperable unos 44 días en total. Se prueba en staging con un archivo aceptado y uno rechazado. Lo recoge el ADR del almacenamiento |
| P-STG-13 | Se acepta el límite para los archivos | Que D-ARC-12 no se cumple tal cual para un archivo recién subido ni si cae la región: ajustarlo en la SPEC de ARC y anotarlo en la tabla de hallazgos aceptados de `docs/AMENAZAS.md`, con su fecha y la respuesta de David, lo hace la sesión principal |
| P-STG-14 | Otra: «escoge la más segura!!!» | David delegó la elección. **Lectura del agente, confirmada:** la más segura es que las pantallas llamen a la API **solo desde el navegador**, para que haya un solo camino y el freno por dirección funcione. **Confirmada por David el 2026-12-15 («Ok»).** Para que se cumpla, la sesión principal la anota en la SPEC de las pantallas o en `docs/AMENAZAS.md`, con una prueba o una regla que lo compruebe |

---

## 4. Los once puntos

### 4.1 Dónde corre cada servicio

**Lo ya decidido** (ADR-0001): Cloud Run en `northamerica-south1`, tres servicios: API, inicio de sesión y pantallas.

**Datos:**
- Cloud Run existe en Querétaro, con precio de nivel 1 ✔ [R1][R2].
- Cobro por petición: 0.000024 USD por vCPU-segundo activo, 0.0000025 por GiB-segundo y 0.40 por millón de
  peticiones. Gratis cada mes, por cuenta de facturación: 180,000 vCPU-segundos, 360,000 GiB-segundos y 2 millones de
  peticiones ✔ [R2].
- Una instancia mínima siempre lista, sin uso, cuesta unos 9.86 USD al mes con 1 vCPU y 512 MiB (cálculo del agente
  con las tarifas de [R2]).
- Por defecto: 1 vCPU, 512 MiB, hasta 80 peticiones a la vez por instancia, mínimo 0 instancias y máximo 100. El
  máximo «puede superarse por un periodo breve» ✔ [R3].
- Google recomienda una cuenta de servicio propia por servicio, no la que viene por defecto ✔ [R7].
- Hay imágenes oficiales de Node 24 ✔ [R9].

| Opción | Costo al mes | Riesgo |
|---|---|---|
| **A. Tres servicios, mínimo 0 instancias** (se apagan sin uso) | ~0 (dentro de lo gratuito con el uso de staging) | La primera petición tras un rato tarda más (arranque en frío; Google no publica cifras ✔ [R3]). Con salida por la red privada, conectar puede tardar «un minuto o más» al arrancar ✔ [R5] |
| B. Tres servicios, mínimo 1 instancia cada uno | ~30 | Ninguno técnico; cuesta más |
| C. Mínimo 1 solo en el inicio de sesión | ~10 | Intermedio |

**Recomendación: A en staging**, con máximo de 3 instancias por servicio (freno de gasto, no de abuso) y una
comprobación de arranque que espere a que la red privada y la base respondan. Cada servicio con su cuenta de servicio:
`labden-api`, `labden-auth` y `labden-web` (nombres propuestos). Las migraciones corren aparte, como **tarea de Cloud
Run** con su propia cuenta de servicio, y solo con el OK de David por corrida (`AGENTS.md` §4).

**Cuidar al dimensionar:** instancias máximas × tamaño del grupo de conexiones de cada servicio tiene que caber en
las conexiones de la base (50 en `db-g1-small` ✔ [D4]). Se fija en el paso S5.

### 4.2 Vía de conexión a Cloud SQL y cuentas por IAM (fila 6)

**Lo que exige hoy el código:** fuera de local, la API solo arranca con TLS verificado contra la CA del servidor
(`LABDEN_BD_CA`), comprueba que el nombre del servidor coincide y que la cuenta es `labden_app`
(`apps/api/src/datos/grupo.ts`).

**Datos:**
- **Conexión integrada de Cloud Run (socket):** pide IP pública y no admite la entrada automática por IAM ✔ [A1].
- **Auth Proxy** (contenedor acompañante): TLS 1.3, verifica al servidor y al cliente; el tramo entre la aplicación y
  el proxy va sin cifrar dentro de la misma instancia; admite IAM automático ✔ [A2].
- **Conector para Node** (`@google-cloud/cloud-sql-connector`): de Google, licencia Apache-2.0, pide Node 22 o
  posterior, funciona con `pg`, admite IAM y la IP privada, usa TLS 1.3 ✔ [A3].
- **IP privada con TLS directo:** sin proxy; el TLS lo configura uno ✔ [A4]. Con la CA por defecto (una por
  instancia, vale 10 años) el nombre del servidor solo viene en el certificado con Private Service Connect. Con la CA
  compartida viene siempre, pero **de la CA compartida no se puede volver** a la de por instancia ✔ [A6][A7].
- La instancia puede crearse **sin IP pública** ✔ [A9].
- **IAM en la base:** se enciende con un ajuste de la instancia; el usuario se da de alta por `gcloud`, la API o la
  consola (no por SQL); nace sin permisos; el nombre de una cuenta de servicio queda como `cuenta@proyecto.iam`
  ✔ [B1][B2][B4]. El conector o el proxy cambian el token solos; a mano, el token vale 1 hora ✔ [B6].
- Nadie puede ser superusuario en Cloud SQL ✔ [B5]. Si un usuario IAM puede recibir `BYPASSRLS`: **NV**.
- Crear usuarios y cambiar contraseñas por la API lo pueden hacer los roles `cloudsql.admin`, Editor y Owner; **no**
  `cloudsql.editor` ✔ [B11]. Esas acciones solo quedan registradas si se encienden los registros de «acceso a datos»,
  que vienen apagados ✔ [B12].

| Opción | Qué implica | Costo | Riesgo |
|---|---|---|---|
| **(a) Conector oficial + IAM, por IP privada** | La API y el inicio de sesión ya no tienen contraseña de base. Dependencia nueva. Cambia `grupo.ts` (la verificación la hace el conector) y el diseño de cuentas | 0 extra | Dos caminos de conexión (local con contraseña, nube con conector): el de la nube solo se prueba en staging. El conector necesita la API de administración de Cloud SQL para renovar sus certificados |
| (b) TLS directo con contraseñas, por IP privada | Lo que el código hace hoy. Pide Private Service Connect o la CA compartida para que el nombre coincida | 0 extra | Siguen las contraseñas de `labden_app` y `labden_auth`: hay que guardarlas, rotarlas y sacarlas de los registros. La CA compartida no tiene vuelta atrás |
| (c) Auth Proxy acompañante + IAM | Sin dependencia en el código, pero la aplicación se conecta a `127.0.0.1` **sin TLS** | 0 extra | Choca con la regla de la API (fuera de local, conexión cifrada) y con la nota de `docs/AMENAZAS.md` sobre túneles a `127.0.0.1` |
| (d) Conexión integrada (socket) | La más simple | 0 extra | IP pública y sin IAM automático. **Se descarta** |

**Recomendación: (a).** La «dirección probable» que diste el 2026-12-13 es **IAM**; no dijiste por cuál vía. IAM
cabe en (a) y en (c). Recomiendo (a) porque quita las contraseñas, conserva la verificación del servidor sin atarse a
un tipo de CA y no deja un tramo sin cifrar. Elegir el conector es propuesta del agente.

**Sospecha que el ADR de S1 tiene que despejar primero** (`auditor-de-plan`; **no verificada**): con el conector o
con el Auth Proxy, el TLS podría terminar en un proxy del lado del servidor, y entonces PostgreSQL vería la conexión
como «sin cifrar» (`pg_stat_ssl`). La API comprueba justo eso al arrancar (`grupo.ts`) y **no arrancaría**. Esa
comprobación no se quita en silencio (GEN-132): o se confirma que con el conector sigue dando «cifrada», o el ADR dice
con qué se sustituye. **Si no tiene salida, la recomendación de D-STG-1 cambia a (b)**, TLS directo por Private
Service Connect.

**Lo que (a) obliga a resolver antes de crear staging** (paso S1, con ADR y dos auditorías):

1. **El nombre de la cuenta.** La API entraría como `labden-api@proyecto.iam`. Hay que decidir cómo esa cuenta
   obtiene lo de `labden_app` (por ejemplo, siendo miembro de `labden_app`, que dejaría de entrar por sí misma) y
   adaptar tres cosas que hoy dependen del nombre: la comprobación de arranque de `grupo.ts`, los tiempos máximos
   de `db/roles.ts` (un ajuste puesto en `labden_app` no lo hereda un miembro) y la regla de `db/roles.ts` que
   prohíbe cualquier pertenencia entre cuentas. **Es la parte delicada: toca el aislamiento de ADR-0002.**
2. **Que la cuenta IAM no tenga privilegios de más:** comprobar en staging `rolsuper`, `rolbypassrls` y
   `rolcreaterole` de cada cuenta, también de `postgres` y `cloudsqlsuperuser` (NV [B9]).
3. **Quién puede crear usuarios IAM en la base:** solo quien tenga `cloudsql.admin` u Owner. Nadie con Editor en el
   proyecto (sección 4.10). Encender los registros de «acceso a datos» de Cloud SQL para que cada alta quede anotada.
4. **Lo que hoy exige contraseña:** `grupo.ts` pide usuario `labden_app` y contraseña en la URL, y `db/entorno.ts`
   pide las claves de `labden_app` y `labden_auth` para instalar. Con IAM, fuera de local dejan de existir.
5. **Una segunda corrida de la instalación:** `db/roles.ts` hace `ALTER ROLE … NOSUPERUSER NOBYPASSRLS` en cada
   corrida; con un administrador que no es superusuario (el `postgres` de Cloud SQL) puede fallar. Se prueba primero en local, en S2 (condición 4 de `auditor-fable`), y
   después en staging.
6. **Local no cambia:** Postgres local no tiene IAM; sigue con contraseñas (lo señaló `revisor-seguridad`).

**La cuenta dueña (`labden_dueno`) y las migraciones siguen con contraseña.** Para D-STG-2:

| Opción | Cómo | Riesgo |
|---|---|---|
| **(a) Huella SCRAM calculada fuera + `ALTER ROLE` directo** | `db/roles.ts` deja de usar el bloque `DO`; manda la huella, no la contraseña | Aunque un registro la guardara, es una huella, no la clave. pgaudit además la tapa en un `ALTER ROLE` directo ✔ [C3] (falta probarlo en Cloud SQL) |
| (b) Por la API de Cloud SQL | La contraseña no pasa por SQL | Si la API la deja en su registro: **NV** [B12]. La cuenta creada así nace con `cloudsqlsuperuser` (buscador) [B9] |
| (c) Dueña también por IAM | Sin contraseña | Que un usuario IAM sea dueño de las tablas y aplique migraciones: **NV** [B10] |

**Recomendación: (a).** Y la cuenta `postgres` de Google (la que crea las demás) se usa solo en la instalación
inicial; su contraseña vive en Secret Manager con acceso solo de David.

**Cómo se conectan la instalación, las migraciones y el respaldo** (lo señaló `auditor-de-plan`). `db/instalar.ts` y
`db/migrar.ts` no usan `grupo.ts`: se conectan directo y, fuera de local, exigen `sslmode=verify-full` en la URL
(`db/entorno.ts`, `packages/config/src/base-de-datos.ts`). Con IP privada no se pueden correr desde la máquina de
David: corren **dentro de la red**, como tareas de Cloud Run. Y para que `verify-full` funcione, el nombre del
servidor tiene que venir en el certificado:

| Opción | Qué implica | Riesgo |
|---|---|---|
| **(1) Private Service Connect + CA por instancia** | El certificado trae el nombre DNS ✔ [A7]. `instalar`, `migrar` y el respaldo se conectan como hoy, con la CA de la instancia. Sin cambio de diseño en `db/` | Cómo se le pasa la CA a esas herramientas hay que verlo en el código (S1). Pasos de Cloud Run con PSC: NV [A5] |
| (2) CA compartida | El nombre viene siempre ✔ [A7] | No tiene vuelta atrás ✔ [A6] |
| (3) El conector también en `db/` (con contraseña) | Un solo camino de conexión para todo | Más código que cambiar en S3; la regla de `verify-full` de `db/entorno.ts` se sustituye por la del conector |

**Recomendación: (1).** Por eso la red privada se hace con **Private Service Connect** (la que Google propone por
defecto en proyectos nuevos ✔ [A5]), no con acceso privado a servicios ✔ [A9]. Costo: unos 7.30 USD al mes (buscador)
[A9]. Lo cierra el ADR del paso S1; si (1) no funcionara con Cloud Run, se pasa a (3).

**Orden de la instalación en staging** (paso S6): crear la instancia con sus ajustes → dar de alta los usuarios IAM
de `labden-api` y `labden-auth` (por `gcloud`) → correr la tarea de **instalación** (`db/instalar.ts`: cuentas,
esquema, migraciones y lo que S2 agregue para que los usuarios IAM reciban lo de `labden_app` y `labden_auth`) →
comprobar las cuentas (sección 8, fila 6) → publicar los servicios. La **excepción de pgaudit sigue vigente**: esa
tarea no corre contra la instancia hasta que S2 esté fusionado.

### 4.3 pgaudit y parámetros de registro (fila 4)

**Lo ya decidido** (David, 2026-12-12, `docs/AMENAZAS.md` defensa 3): pgaudit encendido al crear la instancia con las
clases de DDL, de roles y de escritura, y sin registrar valores de parámetros. «Sin eso la instancia no se da por creada» es lectura del agente de «requisito
duro», y así lo anota `AMENAZAS.md`.

**Datos:**
- Se enciende con `cloudsql.enable_pgaudit` (reinicia la instancia), luego `CREATE EXTENSION pgaudit` y el ajuste
  `pgaudit.log`. PostgreSQL 18 usa pgAudit 18.0 ✔ [C1].
- Existe además `cloudsql.pgaudit_mask_literals`, que cambia los valores escritos en la consulta por `$1`, `$2`
  ✔ [C1].
- Los registros de pgaudit van a Cloud Logging, al registro de «acceso a datos», que **hay que encender**; si el
  disco se llena pueden perderse entradas ✔ [C4].
- Un usuario de la base no puede tocar esos registros (lectura). Pero los roles `logging.admin` y Editor del proyecto
  **sí pueden borrar registros** ✔ [C5].
- Retención por defecto: 30 días, configurable de 1 a 3650. Se pueden copiar a otro proyecto. Un almacén de registros
  se puede bloquear, y **el bloqueo no se deshace** ✔ [C6].
- Los ajustes de registro de PostgreSQL de la tabla de abajo están soportados en Cloud SQL ✔ [C7].
  `auto_explain.log_parameter_max_length` **no** está soportado, y su valor por defecto registra los parámetros
  completos ✔ [C7].
- `log_parameter_max_length_on_error` lo puede cambiar **cualquier cuenta en su propia sesión** ✔ [C7].
- Ninguno de esos ajustes está reservado a superusuarios: cualquier cuenta puede leerlos (lectura) [C8].
- Las alertas basadas en registros avisan cuando aparece un mensaje que cumple un filtro ✔ [C11].

| Opción | Costo | Riesgo |
|---|---|---|
| **(a) Las tres clases que fijó David, más todas las clases solo para `labden_dueno`** (P-STG-9) | 0 dentro de lo gratuito (por confirmar) | Hay que probar que el registro ampliado de esa cuenta no guarda ningún secreto |
| (b) Solo las tres clases, tal cual | 0 | Un `SET ROLE` de la cuenta dueña y lo que lea después no quedarían registrados (por verificar) |
| (c) Todas las clases para toda la instancia | Más volumen de registros (costo sin estimar) | Se registran las lecturas de la aplicación: más datos personales en los registros y más riesgo de fuga |

**Recomendación: (a)**, si David acepta ampliar lo que fijó.

**Ajustes propuestos para la instancia** (afinan la propuesta de `docs/AMENAZAS.md` con lo verificado):

| Ajuste | Valor | Por qué |
|---|---|---|
| `cloudsql.enable_pgaudit` | `on` | Requisito de David |
| `pgaudit.log` | `ddl, role, write` | Requisito de David. No se suman `misc` ni `function` sin revisarlo. **Ver el aviso de abajo sobre `SET ROLE`** |
| `pgaudit.log_parameter` | `off` | Fila 4: si no, la API no arranca |
| `pgaudit.log_rows` | `off` | Propuesta de `AMENAZAS.md` |
| `cloudsql.pgaudit_mask_literals` | `on` (propuesta nueva) | Segunda red: tapa valores escritos en el texto. Probar qué hace con el DDL |
| `log_parameter_max_length` | `0` | Fila 4 |
| `log_parameter_max_length_on_error` | `0` | Fila 4 |
| `log_statement` | `none` | Con otro valor puede registrar contraseñas ✔ [C7] |
| `log_min_duration_statement` | `-1` | No registrar consultas lentas con su texto |
| `log_error_verbosity` | `terse` | Quita el `DETAIL`, que puede llevar datos personales (`AMENAZAS.md`) |
| `cloudsql.enable_auto_explain` | `off` | **Cambia la propuesta de `AMENAZAS.md`:** no hay forma de ponerle `log_parameter_max_length = 0`, así que se queda apagado |
| `cloudsql.iam_authentication` | `on` | Sección 4.2 |
| Query Insights | apagado al crear | Guarda consultas sin valores ✔ [C9]; se enciende después, con su revisión |

**Respuesta a lo que la fila 4 dejó pendiente:** `labden_app` (o la cuenta IAM que la sustituya) **sí debería poder
leer** esos ajustes en Cloud SQL (lectura [C8]). Se confirma al arrancar la API en staging; si no pudiera, la API no
arranca, que es el lado seguro.

**Aviso: con esas tres clases, `SET ROLE` no quedaría registrado** (lo señaló `auditor-de-plan`). En pgaudit, `SET
ROLE` pertenece a la clase `misc_set`, no a `role` (que cubre `GRANT`, `REVOKE` y crear, cambiar o borrar cuentas).
Esto sale de la documentación de pgaudit tal como la recuerdan el auditor y el agente; **hoy no se leyó la página: NV**.
Si es así, quien tenga la clave de `labden_dueno` puede hacer `SET ROLE labden_funciones` y leer todos los
laboratorios (`AMENAZAS.md`, efecto c) sin que la alerta suene; y sin la clase `read`, la lectura tampoco queda.
Ampliar las clases va más allá de lo que fijaste: es la **pregunta P-STG-9**. Propuesta del agente: dejar la instancia
como dijiste y poner **solo a la cuenta `labden_dueno`** todas las clases (`ALTER ROLE labden_dueno SET pgaudit.log`),
que es poco volumen porque esa cuenta solo corre migraciones. Hay que probar antes que eso no registre ningún secreto, y que el administrador de Cloud SQL puede poner ese ajuste a
una cuenta (es un ajuste reservado: NV).

**Tres cosas que este plan agrega:**

1. **`log_parameter_max_length_on_error` se puede cambiar por sesión.** La API lo comprueba al arrancar, en su propia
   conexión. El lint ya prohíbe fijar ajustes fuera del envoltorio. Queda como riesgo anotado: no hay forma de
   impedirlo en la base. Propuesta para la sesión principal: una fila en `docs/AMENAZAS.md`.
2. **Los registros se copian a otro proyecto** (el de respaldos y registros, sección 4.10), para que alguien con
   permisos en el proyecto de la aplicación no pueda borrarlos. **Cuánto tiempo se guardan** no lo dice ninguna
   fuente: es pregunta para David (sección 11). En staging el almacén **no se bloquea**.
3. **Alerta** cuando `labden_dueno` haga `ALTER`, `DISABLE TRIGGER` o `SET ROLE`. `AMENAZAS.md` pide «alguien que la
   atienda»: quién la recibe es pregunta para David.

**Cómo se ejecuta SQL suelto contra una instancia sin IP pública.** `CREATE EXTENSION pgaudit`, las comprobaciones con
`SHOW` y las pruebas de la alerta no las hace `db/instalar.ts`, y desde la máquina de David no se llega. La guía de S5
tiene que fijar la vía antes de crear nada: una tarea dentro de la red que corra un archivo de comprobación versionado
(propuesta del agente), o la consola de Cloud SQL si sirve con IP privada (NV). **Nunca** abriendo una IP pública para
la ocasión.

**Comprobaciones al crear la instancia** (paso S6; sin ellas no se da por creada):
- cada ajuste de la tabla, leído con `SHOW`, y que no haya un `ALTER ROLE … SET` o `ALTER DATABASE … SET` que lo anule (`pg_db_role_setting`), salvo el de
  `labden_dueno` si David acepta P-STG-9;
- una corrida de la instalación y un inicio de sesión de prueba, y después **buscar en los registros** un token, una
  contraseña y un correo de ejemplo conocidos: no debe aparecer ninguno;
- que una escritura hecha directo por `labden_dueno` sí aparece, que un `SET ROLE labden_funciones` suyo **también**
  aparece (si no, la alerta no sirve: P-STG-9), y que la alerta llega.

### 4.4 Secret Manager (D8, GEN-150)

**Lo ya decidido** (David, 2026-12-10, D8): las **contraseñas de las cuentas de base** salen de Secret Manager,
entregadas como variables de entorno, nunca en archivos. Aplicar lo mismo a los demás secretos es propuesta del
agente, en línea con GEN-150.

**Datos:**
- 0.06 USD al mes por versión activa y 0.03 por cada 10,000 lecturas. Gratis cada mes: 6 versiones y 10,000 lecturas
  ✔ [S1].
- Como **variable de entorno**, el secreto se lee al arrancar la instancia (si falla, no arranca) y Google recomienda
  fijar la versión, no usar «la última» ✔ [S3].
- **Cloud Run no admite secretos regionales** ✔ [S3]. Para que el secreto se guarde solo en México habría que usar un
  secreto global con réplica elegida en `northamerica-south1` ✔ [S2] (que eso baste: lectura del agente).
- El permiso de leer (`secretAccessor`) se puede dar **secreto por secreto** ✔ [S4].
- El rol Owner del proyecto puede leer todos los secretos; Editor y Viewer, no ✔ [S5].
- Quién leyó un secreto solo queda registrado si se encienden los registros de «acceso a datos» ✔ [S4].

| Opción | Riesgo |
|---|---|
| **(a) Variable de entorno con versión fija** | Rotar exige publicar una revisión nueva. Variable y no archivo es lo que decidió David (D8); fijar la versión es propuesta del agente, y es lo que recomienda Google ✔ [S3] |
| (b) Variable de entorno con «la última versión» | Un cambio del secreto entra sin revisión; dos instancias pueden tener valores distintos |
| (c) Archivo montado | Lee siempre la última versión, pero **contradice D8** («nunca escritas en archivos») |

Mismo costo en las tres. **Recomendación: (a).**

**Secretos de staging (con la opción (a) de 4.2):**

| Secreto | Quién lo lee |
|---|---|
| Contraseña de `labden_dueno` | La tarea de migraciones y la tarea de instalación |
| Contraseña de `postgres` (instalación inicial) | La tarea de instalación, **solo mientras corre**; fuera de eso, nadie más que David |
| Secreto antifalsificación (`LABDEN_SECRETO_ANTIFALSIFICACION`) | Los servicios que lo usan hoy en el código |
| Los secretos que defina P5 para el inicio de sesión, entre ellos el llavero que cifra los secretos de TOTP (ADR-0008 §1) | Solo `labden-auth` |
| Llave del proveedor de correo | Solo `labden-auth` (y quien mande correos según la SPEC de NOT) |
| Credencial de `labden_respaldo` | **Solo la tarea de respaldo** (ADR-0002: «credenciales solo en la tarea de respaldo»; ADR-0006). La tarea de instalación recibe solo su huella SCRAM, no la clave; si S1 no lo logra, el ADR declara la excepción a ADR-0002 |

Con IAM **desaparecen** los secretos de `labden_app` y `labden_auth`.

**La tarea de instalación tiene su propia cuenta de servicio** (propuesta: `labden-instalar`), distinta de la de
migraciones, porque necesita la contraseña de `postgres`. Su permiso sobre ese secreto **se da antes de cada corrida y
se retira al terminar**, con el OK de David; así ninguna cuenta guarda acceso permanente a la contraseña que puede
crear y cambiar todas las demás. La guía de S5 lo escribe como dos pasos con su comprobación.

**Recomendación:** variables de entorno con **versión fija**; rotar es crear una versión nueva y publicar una
revisión nueva del servicio. Permiso por secreto, nunca por proyecto. Registros de «acceso a datos» de Secret Manager
encendidos. **Costo: menos de 1 USD al mes.**

**Cómo entran los secretos** (lo señaló `revisor-seguridad`; la guía de S5 lo exige):
- Contraseñas **generadas al azar**, de al menos 32 bytes, nunca elegidas: la huella SCRAM se puede atacar sin
  conexión y solo vale lo que valga la contraseña.
- Entran por la entrada estándar o por una variable, **nunca como argumento de un comando ni desde un archivo**
  (quedarían en el historial, en la lista de procesos o en disco; D8).
- Al rotar, la versión anterior se **desactiva o destruye**: una versión vieja sigue legible mientras exista.

**Riesgo:** una variable de entorno la puede ver quien pueda ver la configuración o entrar al contenedor; por eso
nadie más que David tiene Owner y nadie tiene Editor (sección 4.10). Quien pueda desplegar código en un servicio
puede leer sus secretos por ese camino (lectura [S5]): el despliegue es parte de lo que se cuida.

### 4.5 Un solo origen: balanceador y rutas (D4, ADR-0007, ADR-0008)

> Ver la sección 3.1: para D-STG-3 David eligió el balanceador regional en México (2026-12-15). Esta sección recomienda el global; manda 3.1.

**Lo ya decidido:** el navegador ve un solo dominio. `/auth/*` va directo al inicio de sesión, `/api/*` a la API, lo
demás a las pantallas. `/interno/*` nunca se enruta (ADR-0008 §5).

**Datos:**
- El balanceador de aplicaciones externo, global o regional, reparte hacia Cloud Run ✔ [L1].
- El **regional** pide una subred especial, no admite los certificados administrados clásicos y tiene tope de 5,000
  peticiones por segundo por proyecto ✔ [L1]. Que esté disponible en Querétaro: **NV**.
- Reglas por camino: exacto o con `/*` al final. `/video/*` **no** incluye `/video` ✔ [L2].
- El balanceador **no normaliza** caracteres codificados (`%2F` se queda así) ✔ [L2].
- Cabecera que pone: `X-Forwarded-For: [lo que mandó el cliente,] dirección del cliente, dirección del balanceador`.
  Agrega dos direcciones y **no verifica** lo que venga antes ✔ [L3].
- El certificado administrado por Google pide un **dominio propio** apuntando a la dirección del balanceador ✔ [L4].
  Sin dominio solo se puede usar un certificado autofirmado, que no sirve para probar de verdad ✔ [L6].
- Precio: 0.025 USD por hora las primeras 5 reglas de reenvío (unos 18.25 al mes), más 0.008 por GiB ✔ [L5] (el dato
  por GiB específico de México: NV).
- El mapeo de dominios propio de Cloud Run **no está** en Querétaro ✔ [L6].
- Cloud Run puede limitar su entrada a «interno y balanceador»; así su dirección `*.run.app` no responde desde
  internet ✔ [R4].

| Opción | Costo al mes | Riesgo |
|---|---|---|
| **A. Balanceador global** | ~18 + centavos de tráfico | El TLS termina en la red mundial de Google: el tráfico **en tránsito** puede tocar un punto fuera de México. Los datos guardados siguen en Querétaro. Se le menciona al asesor legal (GEN-131) |
| B. Balanceador regional | Parecido (NV) | Disponibilidad en Querétaro sin confirmar; Cloud Armor regional trae menos funciones; más piezas |
| C. Sin balanceador: Next.js reenvía | 0 | **Contradice ADR-0008** (el inicio de sesión no pasa por Next.js). Se descarta |

**Recomendación: A.**

**Adaptación de ADR-0008 §5** (lo señalaron los dos revisores): el ADR dice que el balanceador «nunca enruta
`/interno/*`». Con este mapa, `/interno` caería en «todo lo demás» y quien lo corta es Cloud Armor (sección 4.6). La
guía de S5 agrega, si el balanceador lo permite, una regla propia que no lo mande a ningún servicio; si no, el ADR de
S1 lo anota como adaptación. Como el balanceador no normaliza los caminos, la regla de rechazo se escribe sobre el
camino en bruto y la medición 2 prueba variantes (`/auth/./interno`, `/auth//interno`, `/auth/%69nterno`).

**Registros de peticiones** (lo señaló `revisor-seguridad`): el balanceador, Cloud Armor y Cloud Run guardan la
dirección del cliente y el camino completo de cada petición. La guía de S5 dice qué se registra, cuánto se guarda y
quién lo lee (pregunta P-STG-3), y ninguna ruta lleva correos ni datos personales en la URL (`AGENTS.md` §4).

**Reglas del mapa de rutas (propuesta):**

| Camino | Destino |
|---|---|
| `/auth` y `/auth/*` | `labden-auth` |
| `/api` y `/api/*` | `labden-api` |
| `/interno` y `/interno/*` | **Rechazo** (regla de Cloud Armor que responde 404, sección 4.6) |
| Todo lo demás | `labden-web` |

- Los tres servicios, con entrada «interno y balanceador».
- Redirección de HTTP a HTTPS en el balanceador.
- **Prefijos:** hoy las rutas de los servicios no llevan `/api` ni `/auth` delante (por ejemplo, `/salud`). La guía
  de S5 tiene que decir si el balanceador quita el prefijo o si cada servicio lo lleva; no puede quedar a medias.
- **Defensa repetida:** como el balanceador no normaliza los caminos, un camino disfrazado podría no caer en la regla
  de rechazo. Por eso `/interno/*` no depende del balanceador: el servicio verifica la identidad de quien llama
  (sección 4.7) y las pantallas y la API no tienen rutas `/interno`.
- **Dominio de staging:** un subdominio del dominio que elijas. Las llaves de acceso (passkeys) quedan atadas a ese
  dominio (ADR-0008): las de staging no sirven en producción, y eso es lo que se quiere.

**Lo que se mide en staging** (pendiente de ADR-0008 §5): cuántas direcciones agrega la cadena hasta el contenedor.
La documentación de Cloud Run **no dice** si agrega alguna más (NV [R8]). Se mide con un servicio de eco mandando una
cabecera falsa, y con ese número se fija `LABDEN_SALTOS_CONFIABLES`. Hasta medirlo, el «2» sigue siendo suposición.

### 4.6 Límite de peticiones en el borde (fila 5)

**Lo ya decidido** (David, 2026-12-12 y 2026-12-13): límite por dirección, antes de tomar una conexión de la base, en
dos capas (la API y el borde), y la dirección sale solo de la cabecera que fija el proxy de confianza.

**Datos:**
- Cloud Armor protege servicios de Cloud Run cuando el tráfico pasa por el balanceador ✔ [C-A1].
- Tiene dos acciones: frenar, y vetar por un tiempo a quien pase el límite. Se puede aplicar solo a ciertos caminos
  ✔ [C-A2].
- Claves posibles: la dirección del cliente (`IP`) o la primera de `X-Forwarded-For` (`XFF-IP`), entre otras. **La
  segunda la puede falsificar el cliente** ✔ [C-A2].
- Los límites son aproximados; Google los describe como protección contra abuso, no como contador exacto ✔ [C-A2].
- Precio: 5 USD al mes por política, 1 por regla y 0.75 por millón de peticiones ✔ [C-A3].

| Opción | Costo al mes | Riesgo |
|---|---|---|
| **A. Cloud Armor en el balanceador** | ~9 (una política y unas 4 reglas) | Límite aproximado. Si alguien llegara a `*.run.app` se lo saltaría: por eso la entrada «interno y balanceador» |
| B. Solo en la aplicación | 0 | Una sola capa: contradice la decisión del 2026-12-12 |
| C. Otro proveedor delante (por ejemplo Cloudflare) | **No evaluado** | Otro proveedor que ve todo el tráfico; cambia el cálculo de saltos de confianza |

**Recomendación: A**, con la clave `IP` (nunca `XFF-IP`).

**Reglas propuestas** (los números son punto de partida para calibrar en staging, **no** reglas de negocio):

| Regla | Qué hace |
|---|---|
| 1 | Rechaza con 404 `/interno` y `/interno/*`, y también `/auth/interno*` y `/api/interno*` (condición 1 de `auditor-fable`: si el balanceador quita el prefijo, esas rutas llegarían al servicio como `/interno/*`) |
| 2 | Límite por dirección en `/auth/*`, más estricto |
| 3 | Límite por dirección en `/api/*` |
| 4 | Regla por defecto: deja pasar |

Esta capa es gruesa. El freno fino de GEN-033 (5 intentos, 60 por origen cada 15 minutos) lo sigue haciendo el
servicio de inicio de sesión, y el límite de la API lo construye la sesión principal antes de P7 (fila 5). El borde
solo quita la ráfaga antes de que llegue.

### 4.7 Identidad entre servicios para `/interno/*`

**Lo ya decidido** (ADR-0008 §5 y §6): las llamadas de la API al inicio de sesión llegan por la red interna, con un
token de identidad de Google; el servicio verifica él mismo firma, emisor, vencimiento, audiencia y que la cuenta
esté en una lista cerrada.

**Datos:**
- El servicio pide su token al servidor de metadatos, con la audiencia que elija; vale cerca de 1 hora ✔ [R6].
- El token trae emisor, audiencia, correo de la cuenta de servicio y si ese correo está verificado; las llaves para
  comprobar la firma son públicas ✔ [R6].
- **Cualquier cuenta de servicio de Google puede pedir un token con cualquier audiencia** ✔ [R6]. Confirma lo que
  dice ADR-0008: la audiencia sola no basta.
- Que el correo venga en el token con el formato por defecto en Cloud Run: **NV** [R6]. Se prueba; si no viene, se
  pide el formato completo.
- Para que una llamada de otro servicio cuente como «interna», tiene que salir por la red privada ✔ [R6].
- La salida directa a la red privada («Direct VPC egress») no cobra cómputo, solo tráfico; pide una subred propia
  ✔ [R5]. Que esté disponible en Querétaro: **NV**. La alternativa (conector) cobra máquinas siempre encendidas
  ✔ [R5].
- El permiso de entrada de Cloud Run es por servicio, no por camino ✔ [R6]. Detrás del balanceador los tres servicios
  tienen que aceptar llamadas sin identidad de Google, porque el balanceador no manda token (lectura).

**Diseño propuesto (uno solo; sin alternativas razonables dentro de ADR-0008):**

1. `labden-api` sale por la red privada y llama a `labden-auth` en su dirección `*.run.app`. **Esa dirección no se
   desactiva**: la entrada «interno y balanceador» ya la cierra a internet.
2. `labden-api` pide un token con la audiencia de `labden-auth`.
3. `labden-auth` verifica firma, emisor, vencimiento, audiencia, **correo en la lista cerrada** (solo `labden-api`) y
   correo verificado. Desde el 2026-12-14 la lista se propone **por ruta** (sección 4.13). La lista vive en la configuración, no en el código.
4. Con qué biblioteca se verifica el token es decisión de P5 (dependencias, D1).

**Lo que falta para que esa llamada funcione** (`auditor-de-plan`): salir por la red privada no basta. Para que
`*.run.app` se alcance por dentro hace falta, además, acceso privado a las API de Google o un DNS privado para esa
dirección ✔ [R6]. Hay dos formas:

| Opción | Costo | Riesgo |
|---|---|---|
| **(1) Solo el tráfico privado sale por la red privada**, con DNS privado para `*.run.app` | 0 (por confirmar) | Más configuración de DNS. Las direcciones de acceso privado a las API de Google no son rangos privados clásicos: podría hacer falta un punto de Private Service Connect, con costo (NV). Lo que va a internet (la consulta de contraseñas filtradas, el proveedor de correo) sigue saliendo directo |
| (2) Todo el tráfico sale por la red privada | Cloud NAT, **precio no investigado** | Sin NAT, la consulta de contraseñas filtradas y el correo dejan de funcionar |

**Recomendación: (1)**, por confirmar en S5. Si no se resuelve, las llamadas a `/interno/*` fallan y staging no sirve.

**Costo: 0 con (1).** **Riesgo:** si la salida directa no existe en Querétaro, toca el conector (precio NV) o
replantear el punto; se confirma antes de crear nada.

**Se mide en staging** (pendiente de ADR-0008 §5): que `/interno/*` no responde por el balanceador, ni por
`*.run.app` desde internet, ni desde dentro con el token de **otra** cuenta de servicio con la audiencia correcta.

### 4.8 Proveedor de correo (D7)

> Ver la sección 3.1: David eligió Resend (D-STG-5), no la recomendación de esta sección.

**Qué necesita LABDEN:** mandar invitaciones (72 horas), enlaces de recuperación y de alta de segundo factor (15
minutos) y avisos de seguridad. Dos condiciones salen de la SPEC y de ADR-0008:

- **el proveedor no puede reescribir los enlaces** (seguimiento de clics): el enlace lleva un token de un solo uso;
- cuanto menos tiempo guarde el contenido del correo, mejor: lleva el correo de la persona y el enlace.

**Datos** (precios de la página oficial de cada uno):

| Proveedor | Precio | Guarda el contenido | Reescribe enlaces | Modo de pruebas | Dónde guarda |
|---|---|---|---|---|---|
| **Amazon SES** | 0.10 USD por 1,000 ✔ [E1] | No lo dice la página de protección de datos (**NV**) | Solo si se configura ✔ [E1] | Por defecto: solo a direcciones verificadas, 200 al día ✔ [E1] | Región a elegir; México **NV** |
| Postmark | 15 USD al mes por 10,000 ✔ [E2] | 45 días; acortarlo cuesta aparte ✔ [E2] | No, por defecto ✔ [E2] | Servidor de pruebas que no entrega ✔ [E2] | EE. UU. ✔ [E2] |
| Resend | Gratis hasta 3,000 al mes; 20 USD por 50,000 ✔ [E3] | 30 días, sin poder acortarlo ✔ [E3] | No, por defecto ✔ [E3] | Sin modo de pruebas ✔ [E3] | EE. UU. ✔ [E3] |
| SendGrid | Desde 19.95 USD al mes ✔ [E4] | Dice que no ✔ [E4] | Valor por defecto **NV** | Sí ✔ [E4] | Opción de UE ✔ [E4] |
| Mailgun | Gratis hasta 3,000 al mes; 15 USD por 10,000 ✔ [E5] | Configurable hasta 0 días (buscador) [E5] | Valor por defecto **NV** | Sí, pero cobra ✔ [E5] | EE. UU. o UE ✔ [E5] |
| Brevo | **NV** | **NV** | Según su foro, no se puede apagar salvo en el plan más alto [E6] | Sí ✔ [E6] | **NV** |

- Google Cloud no tiene servicio propio de correo transaccional (no se halló) y recomienda usar un tercero ✔ [E7].
- Gmail y Yahoo exigen SPF o DKIM a todos los remitentes ✔ [E7]: hace falta el dominio.
- Ninguno de los revisados guarda datos en México (no se buscó como requisito).

**Recomendación: Amazon SES.** El más barato, no reescribe enlaces si no se le pide, y su modo de pruebas es justo lo
que staging necesita: **solo manda a direcciones verificadas**, así que staging no puede escribirle por error a una
persona real. Producción pide a Amazon salir de ese modo.

**Riesgos de SES:** abre una cuenta en otro proveedor (Amazon), con su propia facturación y sus propias llaves; si
guarda el contenido está sin verificar; la salida del modo de pruebas la aprueba Amazon. **Brevo se descarta** por
los enlaces. Como todo proveedor de correo recibe datos personales fuera de México, entra en lo que revisa el asesor
legal (GEN-131).

**Costo en staging: ~0.** Integrarlo pide o una dependencia nueva (el SDK oficial, Apache-2.0) o llamar a su API
directo: se decide en el paso S9, con `buscar-antes-de-construir`.

### 4.9 Respaldos (ADR-0006)

**Lo ya decidido** (David, 2026-12-10): respaldos mejorados de Cloud SQL con bóveda en **otro proyecto**, misma
región; copia lógica diaria cifrada con una cuenta exclusiva; revisión diaria y prueba real mensual. **Quedó
pendiente probar** que el registro continuo de cambios también llega a la bóveda.

**Datos:**
- La bóveda existe en Querétaro; Google recomienda ponerla en otro proyecto ✔ [K1].
- Recuperar a un punto en el tiempo, también después de borrar la instancia, figura como soportado ✔ [K1].
- **Dónde quedan los registros de cambios con los respaldos mejorados, y cuánto duran: NV** [K1]. Sigue siendo la
  duda de ADR-0006.
- La retención forzada de la bóveda va de 0 días a 99 años; desde el 2026-11-01, un proyecto con respaldos bajo
  retención forzada no se puede borrar ✔ [K1].
- En Enterprise, la recuperación a un punto en el tiempo cubre de 1 a 7 días ✔ [D7].
- `pg_dump` falla si la cuenta no puede saltarse la seguridad por filas, salvo que se use la opción que vuelca solo lo
  que la cuenta ve ✔ [K2].
- La exportación propia de Cloud SQL usa una cuenta que crea Google; cómo se comporta con la seguridad por filas:
  **NV** [K2]. No se usa.
- La protección contra borrado de la instancia viene apagada salvo por consola; no protege si se borra el proyecto
  ✔ [K4].
- Al borrar una instancia queda un respaldo final 30 días por defecto ✔ [K3].

| Opción para staging | Costo al mes | Riesgo |
|---|---|---|
| **(a) Todo armado con lo mínimo, y un simulacro** | menos de 2 | Ninguno relevante |
| (b) Igual que producción (retención larga, bóveda con retención forzada) | Algo más (NV) | La retención forzada impide borrar el proyecto de staging ✔ [K1] |
| (c) Sin respaldos en staging | 0 | ADR-0006 llegaría a producción sin haberse probado nunca: lo que GEN-175 quiere evitar |

**Recomendación: (a).** Lo de producción ya lo decidió David en ADR-0006; aquí solo se elige cuánto se arma en staging.

**En staging no hace falta todo ADR-0006 todo el tiempo, pero sí probarlo.** Propuesta:

| Pieza | En staging |
|---|---|
| Respaldos automáticos y recuperación a un punto en el tiempo | Encendidos, con la retención mínima |
| Bóveda en el proyecto de respaldos | Creada, con retención forzada de **0 días** (para poder borrarla) |
| **Simulacro** (lo pendiente de ADR-0006) | Una vez: crear una instancia de prueba, escribir datos de ejemplo, **borrarla** y recuperarla desde el otro proyecto a un minuto elegido. Anotar cuánto se perdió y cuánto tardó (GEN-170: 15 minutos y 4 horas) |
| Copia lógica diaria | Tarea de Cloud Run con `labden_respaldo`, hacia un almacén del proyecto de respaldos. Se prueba restaurándola |
| Revisión diaria y prueba mensual (GEN-173) | Se arma en staging; se exige en producción |
| Protección contra borrado | Encendida |

**Si el simulacro falla** (el registro de cambios no llega a la bóveda), aplica GEN-174: se detiene y se consulta a
David, como ya dice ADR-0006.

**Costo en staging: menos de 2 USD al mes** (pocos GiB; precio por GiB de Querétaro NV).

**D-STG-6, cifrado de la copia lógica:** ADR-0006 dice «cifrada». Google cifra todo lo que guarda; si eso basta o hace
falta una llave propia o cifrar el archivo antes de subirlo no lo dice ninguna fuente del proyecto. Es decisión de
David, con el asesor para producción.

### 4.10 Staging y producción separados, y qué necesita de David

**Datos:**
- La guía de seguridad de Google separa los ambientes en proyectos distintos ✔ [P1].
- Una **organización** pide Cloud Identity (hay versión gratuita) y un **dominio verificado**. Sin organización se
  pueden crear proyectos sueltos y moverlos después ✔ [P1][P3].
- Una cuenta de facturación paga varios proyectos ✔ [P2].
- Las alertas de presupuesto **avisan pero no cortan el gasto** ✔ [P2].
- Cuenta nueva: 300 USD de crédito por 90 días, con límites ✔ [P2].
- Existen políticas para restringir en qué regiones se crean recursos y para prohibir llaves de cuentas de servicio
  ✔ [P5]. Si se pueden usar sin organización: **NV**.
- GitHub Actions puede desplegar en Google **sin llaves guardadas**, con una condición que limite a este repositorio
  ✔ [P6].
- Precios de DNS, de vigilancia y de registro de dominios: **NV** (las páginas no cargaron).

| Opción | Riesgo |
|---|---|
| **A. Un proyecto por ambiente** (`labden-staging`, `labden-prod`) **y uno aparte para respaldos y registros** | Más proyectos que cuidar. Es lo que pide ADR-0006 para los respaldos |
| B. Un solo proyecto con nombres distintos | Un permiso mal dado en staging alcanza producción. **Se descarta** |

**Recomendación: A.** Los nombres de proyecto son propuesta. Producción **no se crea** con este plan.

**El proyecto de respaldos y registros, uno por ambiente** (condición 8 de `auditor-fable`; propuesta): si staging y
producción lo compartieran, un permiso mal dado en staging alcanzaría los respaldos de producción, y staging ya no se
podría deshacer borrando sus proyectos cuando la bóveda de producción tenga retención forzada. La guía de S5 lo crea
separado o dice por qué no.

**Por comprobar si se crea la organización (D-STG-7):** una organización nueva puede traer políticas que impidan dar
acceso público a un servicio, y los tres servicios lo necesitan detrás del balanceador (sección 4.7). NV.

**Permisos (propuesta):**
- David es el único Owner. **Nadie tiene Editor** en ningún proyecto: Editor puede borrar registros ✔ [C5] y cambiar
  contraseñas de la base ✔ [B11].
- **«Nadie tiene Editor» no se cumple sola** (condición 2 de `auditor-fable`): en un proyecto sin organización,
  activar Compute Engine puede crear una cuenta de servicio por defecto con rol Editor (NV: lo dijo el auditor de
  memoria). La guía de S5 quita ese rol o desactiva las cuentas por defecto, y comprueba con el listado de IAM de cada
  proyecto que nadie tiene Editor ni Owner salvo David.
- Cada cuenta de servicio, solo con lo suyo: conectar a la base, leer su secreto, y nada más.
- **Qué puede hacer la identidad de despliegue** (condición 3 de `auditor-fable`): solo actuar como `labden-api`,
  `labden-auth` y `labden-web`. No lee secretos ni puede cambiar o ejecutar las tareas de base (migrar, instalar,
  respaldar). S8 lo prueba con un intento que debe fallar.
- **Imágenes de las tareas de base** (lo señaló `revisor-seguridad`): si la identidad de despliegue puede subir
  imágenes y las tareas las referencian por etiqueta, podría cambiar el código que corre con la clave de
  `labden_dueno`. Las tareas de base referencian su imagen por huella (digest), que David aprueba en cada corrida, o
  usan un registro aparte donde esa identidad no escribe. S8 lo prueba.
- El despliegue desde GitHub, sin llaves guardadas. **Limitarlo al repositorio no basta** (lo señaló
  `auditor-de-plan`): un agente puede subir una rama propia con un flujo que pida esa identidad, y con ella publicar
  código y leer secretos sin el OK de David. La identidad de despliegue se limita además a **la rama `dev`** (la que
  la plantilla `my-deploy` marca para el ambiente de prueba) y **al archivo del flujo de despliegue**, con las
  condiciones de la identidad federada ✔ [P6] (los nombres exactos de los campos se confirman en S5). El flujo solo se
  lanza a mano.
- Eso deja un hueco mientras el repositorio esté en Free: nada impide técnicamente un push directo a `dev` (sección
  4.11). Es la razón de fondo para recomendar Pro **antes** de crear staging.
- Los ambientes de GitHub con aprobación obligatoria **no existen** para repositorios privados fuera del plan
  Enterprise ✔ [G1]: el OK de David (`AGENTS.md` §1) es de proceso, no lo impone GitHub.

**Lo que este plan necesita de David:**

| # | Qué | Para qué | Cuándo |
|---|---|---|---|
| 1 | **Cuenta de facturación** de Google Cloud (tarjeta) y el OK a cada recurso pagado | `AGENTS.md` §7 | Antes del paso S6 |
| 2 | **Dominio**: cuál es (o comprarlo) y quién maneja su DNS | Certificado, cookies, llaves de acceso, correo, y la organización | Antes del paso S6 |
| 3 | **La cuenta de Google** que será dueña (con segundo factor) | Único Owner | Antes del paso S6 |
| 4 | Decisiones D-STG-1 a D-STG-16 | Sección 3 | Antes del paso S1 (D-STG-12 a D-STG-14, antes del ADR del almacenamiento) |
| 5 | Cuenta en el proveedor de correo elegido | D7 | Antes del paso S9 |
| 6 | Montos de las alertas de presupuesto y **quién recibe las alertas** | Secciones 4.3 y 5 | Antes del paso S6 |
| 7 | OK para la dependencia nueva del conector (y la del correo, si aplica) | `AGENTS.md` §2.3 | Paso S1 |
| 8 | Las respuestas de la sección 11 | — | Antes del paso S1 |

### 4.11 GitHub Pro y el CI completo

**Lo decidido el 2026-12-10** (`docs/CONTINUIDAD-IA.md`): seguir en Free y pasar a Pro antes del primer pase de código real a `main` o antes de migrar
clientes. El CI completo se corre a mano antes de cada PR de `dev` a `main` (`AGENTS.md` §7).

**Datos:**
- En repositorios **privados**, la protección de ramas y las reglas existen en Pro, Team y Enterprise; **no en Free**
  ✔ [G1].
- Minutos incluidos al mes: 2,000 en Free y cerca de 3,000 en Pro ✔ [G2].
- **Precio de Pro: NV.** La página oficial de precios no lo muestra; la cifra de 4 USD al mes que se suele citar no
  se pudo confirmar [G1].
- El autor de un PR no puede aprobar su propio PR ✔ [G3]. Con un solo colaborador, exigir una aprobación dejaría los
  PR sin poder fusionarse (lectura).
- El escaneo de secretos de GitHub para repositorios privados es de organizaciones, con costo aparte ✔ [G1]. El
  proyecto ya usa gitleaks.

| Opción | Costo | Riesgo |
|---|---|---|
| **A. Pro al crear staging** | ~4 USD al mes (NV) | Ninguno técnico |
| B. Pro antes del primer pase real a `main` (lo decidido) | 0 por ahora | Desde que exista staging, una rama del repositorio termina en un ambiente con secretos, y «nunca push directo» depende solo de que el agente cumpla (`AGENTS.md` §1 lo reconoce) |

**Recomendación: A.** No contradice lo decidido, lo adelanta; decide David. Reglas propuestas para `main` y `dev`:
exigir PR (con 0 aprobaciones, por haber un solo colaborador), exigir el CI en verde, prohibir forzar y prohibir
borrar, **también para administradores y sin lista de excepciones** (si no, un push con la cuenta dueña del
repositorio las salta; lo señaló `revisor-seguridad`). Los ajustes del repositorio los hace David (`AGENTS.md` §1).

**Cuándo corre el CI completo** (propuesta; cambiar `AGENTS.md` §7 es de la sesión principal, con el OK de David):
- como hoy, antes de cada PR de `dev` a `main`;
- **además, sobre el commit que se va a desplegar en staging**, con la misma regla de reutilización de §7 (si el
  contenido es el mismo que el de una corrida ya hecha, vale esa);
- nunca en automático ni dos a la vez (§7).

Cuántos minutos gasta cada corrida completa no se midió aquí: lo sabe la sesión principal.

### 4.12 Almacén de los archivos de órdenes (SPEC de ARC; dato para el ADR del almacenamiento)

**Agregado el 2026-12-14, por encargo de David. Fuentes consultadas ese día** (sección 13, grupo «Almacén»).

**Qué es esta sección y qué no.** La SPEC de ARC (aprobada el 2026-12-14) no elige proveedor: lo decide el **ADR del
almacenamiento**, con su auditoría y el OK de David (D-ARC-06). Aquí va el dato que ese ADR necesita y la
recomendación del agente. Como ADR-0001 ya puso todo en Google Cloud, región México, lo que se investigó es **Cloud
Storage en Querétaro**. No se investigó otro proveedor.

**Lo que pide la SPEC** (sin cambiar nada de ella):

| Pide | De dónde sale |
|---|---|
| Almacén privado; solo el servidor habla con él | ARC-004 |
| El destino sale de la configuración; un archivo nunca se sobrescribe | ARC-005 |
| Cifrado en tránsito y **en reposo** | ARC-006, D-ARC-06 |
| La cuenta de la aplicación **no puede borrar** | ARC-053 |
| Mismos objetivos de respaldo que la base y restaurar **un solo laboratorio** | D-ARC-12, GEN-170 a GEN-173 |
| El lugar de cada archivo empieza por su laboratorio | ARC-003 |
| Poder listar lo guardado sin registro | ARC-056 |
| Modelos 3D de hasta 80 MiB (David confirmó el 2026-12-14 que «80 MB» es 80 MiB; SPEC de ARC 1.1); la descarga pasa siempre por la aplicación | ARC-013, D-ARC-04 |

**Datos:**
- Cloud Storage existe en Querétaro (`NORTHAMERICA-SOUTH1`) ✔ [ST1]. La misma tabla advierte, para esa región, que
  ante un desastre los datos guardados ahí «pueden perderse» ✔ [ST1]: una sola región no protege de la pérdida de la
  región. México tiene una sola región de Google; si existe una pareja de regiones que incluya Querétaro: **NV**.
- **Cifrado en reposo:** Cloud Storage cifra siempre lo que guarda, con AES-256, sin costo y sin configurar nada
  ✔ [ST2]. Que no se pueda apagar: la página no lo dice con esas palabras (**NV**). Llave propia: Cloud KMS existe en
  `northamerica-south1` ✔ [ST2]; su precio: **NV** (la página no cargó).
- **Privado:** la «prevención de acceso público» impide exponer el almacén o sus objetos, y el «acceso uniforme»
  apaga los permisos objeto por objeto y deja solo los de IAM ✔ [ST7].
- **Sin sobrescritura y sin borrado, por permisos:** el rol «creador de objetos» permite crear y **no** permite ver,
  borrar ni sobrescribir ✔ [ST5]. Sobrescribir un objeto exige el permiso de borrar ✔ [ST5]. El rol «lector de
  objetos» da leer y listar ✔ [ST5].
- **Sin sobrescritura, segunda capa:** una subida puede llevar la condición «solo si no existe un objeto con ese
  nombre»; si existe, falla con 412 ✔ [ST5].
- **Versiones:** con las versiones encendidas, cada reemplazo o borrado conserva la versión anterior, que se cobra
  igual que la vigente; se restaura copiándola ✔ [ST3].
- **Borrado suave:** lo borrado se puede recuperar durante 7 días por defecto, ajustable de 3 a 90; en ese plazo se
  sigue cobrando ✔ [ST3]. Hay **restauración en bloque** con un patrón de nombres y un rango de fechas ✔ [ST3]. Si
  quien tiene permiso de borrar puede saltarse ese plazo: **NV**.
- **Retención bloqueada:** impide borrar o reemplazar antes de una fecha; bloquearla **no tiene vuelta atrás**
  ✔ [ST4].
- **Réplica a otro almacén:** copia lo nuevo y lo cambiado, sin plazo garantizado; **no** copia los borrados ni las
  versiones anteriores ✔ [ST8]. Que funcione entre proyectos, y su precio: **NV**.
- **Huella:** Cloud Storage guarda CRC32C y MD5 ✔ [ST8]. No se encontró SHA-256 propio (**NV**): la huella de ARC-022
  la calcula y la guarda la aplicación.
- Tamaño máximo de un objeto: 5 TiB ✔ [ST9].
- **Precio de guardar:** desde unos 0.02 USD por GiB al mes (buscador) [ST10]; la página oficial no cargó y el precio
  de Querétaro es **NV**. Operaciones: fracciones de centavo por cada mil (buscador) [ST10].
- **Precio del tráfico:** subir datos no se cobra ✔ [N1]. Leer dentro de la misma región no se cobra ✔ [ST1]. Salida
  a internet desde Norteamérica: 0.12 USD por GiB hasta 1 TiB al mes, con el primer GiB gratis ✔ [N1]. El balanceador
  cobra además 0.008 USD por GiB que pasa, de entrada y de salida ✔ [N1]. Que Cloud Run pague exactamente esas
  tarifas es (lectura).

#### Configuración propuesta del almacén

| Tema | Propuesta | Cumple |
|---|---|---|
| Dónde | Un almacén por ambiente, en Querétaro, en el proyecto del ambiente | ARC-004, ARC-005 |
| Privado | Prevención de acceso público **forzada** y acceso uniforme | ARC-004 |
| Cuenta de la API | Solo «creador de objetos» y «lector de objetos» **sobre ese almacén**. Sin permiso de borrar: tampoco puede sobrescribir. Por evaluar en S5: roles a la medida, más estrechos (la API no necesita listar; la tarea de revisión solo necesita listar, no leer contenido) | ARC-005, ARC-053 |
| Segunda capa | Cada subida lleva la condición «solo si no existe» | ARC-005 |
| Nombres | Los pone el servidor: laboratorio, una barra y un identificador aleatorio | ARC-003 |
| Revisión de lo guardado sin registro | Una tarea aparte, con su propia cuenta de solo lectura | ARC-056 |
| Quién puede borrar | Nadie de la aplicación. Solo David, como dueño del proyecto, hasta que se decida el plazo de conservación | ARC-053 |
| Conexión | HTTPS con certificado verificado, sin opción de apagarlo | ARC-006 |

**Lo que el almacén no separa** (lo señaló `auditor-de-plan`): la cuenta de la API puede leer **todo** el almacén.
Entre laboratorios solo separan el nombre del objeto y el código; aquí no hay seguridad por filas. Por eso cada
lectura toma el lugar de guardado **de una fila de la base ya protegida por laboratorio**, nunca de lo que mande el
navegador, y comprueba que ese lugar empieza por el laboratorio de la sesión (ARC-003). Un almacén por laboratorio
daría separación por permisos, pero no se evaluó (número de almacenes, cuentas y costo): queda para el ADR.

**Registros de acceso del almacén:** para ver lecturas o borrados hechos por fuera de la aplicación hacen falta los
registros de acceso a datos de Cloud Storage. Si vienen apagados y cuánto cuestan: **NV**. La guía de S5 lo resuelve.

**Una propiedad que ayuda a restaurar** (lectura): como la aplicación nunca borra ni sobrescribe contenido, la base
restaurada a cualquier momento apunta a objetos que siguen existiendo. Restaurar un laboratorio es restaurar sus
filas (GEN-171, pendiente en ADR-0006) y, solo si alguien borró objetos por fuera de la aplicación, recuperar los de
su carpeta. Esto deja de valer el día que exista el borrado físico (ARC-053, pendiente).

#### D-STG-13: cómo se protege y se copia el almacén

| Opción | Costo al mes (staging) | Riesgo |
|---|---|---|
| **(a) Versiones y borrado suave** en el mismo almacén | menos de 1 | Protege de un borrado o reemplazo por error, y permite restaurar la carpeta de un laboratorio. **No** protege si se pierde la región ni si se borra el proyecto |
| (b) Lo de (a) **más una réplica** en el proyecto de respaldos | menos de 2 (NV) | La réplica no tiene plazo garantizado, así que no se puede prometer «pérdida máxima de 15 minutos» (GEN-170) para un archivo recién subido. Sigue en la misma región |
| (c) Lo de (b) con **retención bloqueada** | igual | No tiene vuelta atrás y choca con la purga de un laboratorio (LAB-051) y con el plazo de conservación, que sigue pendiente (ARC-053) |
| (d) Copia fuera de México | NV | Datos de pacientes fuera del país: no se decide sin el asesor legal (GEN-131) |

**Choque con la purga de un laboratorio** (lo señaló `revisor-seguridad`; GEN-160, LAB-051, ARC-055): las versiones
y el borrado suave de (a) conservan un tiempo lo que se borre, y la réplica de (b), como no copia los borrados,
**conserva para siempre** lo que se purgó en el almacén principal. El día que exista la purga, los archivos de
pacientes de un laboratorio dado de baja seguirían en el proyecto de respaldos. Cómo y cuándo se borra de la réplica
y de las versiones se decide **junto con el plazo de conservación** (ARC-053, D-ARC-09), con el asesor (GEN-131); el
plazo del borrado suave (P-STG-10) cuenta para ese cálculo. Hasta entonces nada se purga, así que el choque todavía no
ocurre.

**Recomendación: (a) en staging y (b) en producción**, igual que la base (ADR-0006: copia en otro proyecto, misma
región). (c) no, mientras el plazo de conservación esté sin decidir. El plazo del borrado suave es pregunta
(P-STG-10). **Lo que ninguna opción dentro de México resuelve:** la pérdida de la región entera; es el mismo límite
que ya tiene la base y se le lleva al asesor junto con D-STG-6.

**Esto no cumple tal cual lo que David decidió en D-ARC-12, y se le pregunta (P-STG-13).** D-ARC-12 da a los
archivos los mismos objetivos que la base (GEN-170: perder como mucho 15 minutos y volver en 4 horas). Con lo
investigado: (1) un archivo recién subido no tiene copia garantizada en 15 minutos, porque la réplica no promete
plazo; (2) la pérdida de la región o del proyecto no queda cubierta con (a), y con (b) solo la del proyecto; (3) que
la réplica funcione entre proyectos es NV. **La recomendación de (b) queda condicionada a su respuesta.**

**Cómo se comprueba el respaldo de los archivos** (ARC-006 lo deja a este plan; propuesta, la fija el ADR):
- **GEN-172 («cifrado y aparte del sistema principal»):** solo (b) lo cumple; con (a) la copia vive en el mismo
  almacén. En staging se acepta (a) porque no hay datos reales.
- **GEN-173, revisión diaria:** una tarea de solo lectura compara lo que dice la base con lo que hay en el almacén y
  en la réplica (número de objetos y tamaño por laboratorio) y avisa si no cuadra o si no corrió. Es la misma tarea
  que lista el contenido sin registro (ARC-056).
- **GEN-173, prueba mensual:** alternando, un mes una muestra de todos los laboratorios y otro la carpeta de uno
  solo: se leen los archivos desde la copia y se compara su huella con la guardada en la base (ARC-022).
- En staging se arma y se corre una vez; se exige en producción, igual que con la base (sección 4.9).

**Costo en producción, para dar idea** (buscador; precio de Querétaro NV): por cada 100 GiB guardados, unos 2 USD al
mes, y unos 4 con la réplica. Las versiones casi no suman, porque la aplicación nunca sobrescribe.

**En staging se prueba** (mediciones 15 y 16): que la cuenta de la API no puede borrar ni sobrescribir, y un
simulacro de borrar por fuera la carpeta de un laboratorio de ejemplo y restaurarla en bloque sin tocar la de otro.

#### D-STG-14: cifrado en reposo del almacén

| Opción | Costo al mes | Riesgo |
|---|---|---|
| **(a) El cifrado de Google, que viene siempre** | 0 | Las llaves las maneja Google |
| (b) Llave propia en Cloud KMS, en Querétaro | NV (centavos por llave, según se recuerda; sin verificar) | Si la llave se desactiva o se pierde, **ningún archivo se puede leer**. Más piezas que cuidar |

**Recomendación: (a) en staging.** Para producción es la misma decisión que D-STG-6 (cifrado de la copia de la
base): se decide una sola vez, con el asesor. Las dos opciones cumplen D-ARC-06.

#### D-STG-12: cómo se sube un modelo 3D de hasta 80 MiB

**Datos de Cloud Run y del balanceador:**
- Una petición HTTP/1 a Cloud Run admite **32 MiB como máximo, por petición**; con un servidor HTTP/2 no hay límite
  ✔ [R10].
- Para HTTP/2 de punta a punta el contenedor tiene que atender HTTP/2 sin cifrar (h2c) y el servicio lo declara; si
  no, Cloud Run baja la petición a HTTP/1 ✔ [R11]. Que entonces aplique el límite de 32 MiB es (lectura).
- Si el balanceador (global o regional) habla HTTP/2 con un servicio de Cloud Run: **NV**. Si el balanceador limita el tamaño del
  cuerpo: **NV** (no aparece en su página de límites).
- Una **respuesta** HTTP/1 también tiene el máximo de 32 MiB, salvo que se mande por partes («chunked») ✔ [R10].
  **Afecta a las descargas:** un modelo de 80 MiB tiene que salir de la API por partes, nunca armado entero.
- Tiempo máximo de una petición: 5 minutos por defecto, ampliable hasta 60 ✔ [R13]. El balanceador, delante de
  Cloud Run, espera 60 minutos y eso no se configura ✔ [L1]. Se comprueba con una conexión lenta (mediciones 13 y 14).
- Lo que un contenedor escribe a disco **cuenta como memoria** de la instancia ✔ [R10]: un archivo de 80 MiB no se
  puede guardar «en disco» mientras se comprueba. Coincide con ARC-011 y ARC-016.
- Cloud Armor revisa como mucho los primeros 64 kB del cuerpo y no limita su tamaño ✔ [C-A1].
- Subida reanudable de Cloud Storage: trozos en múltiplos de 256 KiB; la sesión dura hasta una semana; **la dirección
  de la sesión vale como credencial**: quien la tenga sube sin identificarse ✔ [ST6].
- Dirección firmada: vale como máximo 7 días y solo sirve por una de las dos interfaces del almacén ✔ [ST6]. Que se
  le pueda exigir un tamaño máximo o un tipo de contenido: **NV** (no se encontró en las páginas leídas).

| | (a) Por trozos a través de la aplicación | (b) HTTP/2 de punta a punta | (c) Subida directa al almacén y verificación posterior |
|---|---|---|---|
| Cómo es | El navegador parte el archivo en trozos menores de 32 MiB. Cada trozo es una petición normal a la API, que lo pasa al almacén | Una sola petición de 80 MiB a la API, que la va pasando al almacén | La API autoriza y entrega una dirección del almacén; el navegador sube directo; después la API comprueba el contenido |
| Qué cambia de la SPEC | Nada | Nada | **ARC-004 y ARC-030** (lo dice ARC-013): necesita el OK de David |
| Un solo origen (ADR-0007) | Se conserva | Se conserva | El navegador habla con un segundo dominio: cambia la política de contenido |
| Sesión, permiso y antifalsificación | En **cada** trozo | Una vez, al empezar | Una vez, antes de subir. Después, quien tenga la dirección sube sin sesión, hasta que venza |
| Si se corta la red | Sigue desde el último trozo | Empieza de cero | Sigue, si se usa la subida reanudable |
| De qué depende que funcione | De nada sin verificar: usa HTTP/1 | De **dos datos sin verificar**: HTTP/2 entre el balanceador y Cloud Run, y que el servidor de la API atienda h2c | De que el tamaño máximo se pueda imponer en la dirección (**NV**). Si no, alguien con la dirección podría subir hasta 5 TiB |
| Trabajo de construcción | El mayor: lleva en la base la cuenta de cada subida a medias **y la dirección de su sesión, que es una credencial** y hay que guardarla protegida | El menor en la aplicación; cambia el protocolo de todo el servicio | Intermedio; suma permisos de origen cruzado y reglas para lo rechazado |
| Tiempo máximo | Cada trozo, dentro de los 5 minutos | 80 MiB en 5 minutos pide unos 2.2 Mbps de subida sostenidos; habría que ampliarlo | No aplica a la API |
| Costo por subida de 80 MiB | ~0.0006 USD (paso por el balanceador) | ~0.0006 USD | 0 por el balanceador |
| Contenido rechazado | La API deja de pasar trozos. Una subida reanudable sin terminar no llega a ser un objeto y su sesión vence sola en una semana (lectura de [ST6]) | Igual | El archivo completo queda en el almacén, y la aplicación no puede borrarlo |

**El costo no decide:** las tres cuestan centavos. Subir no paga salida de datos. **La descarga es igual en las
tres**, porque siempre pasa por la aplicación (D-ARC-04): unos 0.128 USD por GiB (salida a internet más paso por el
balanceador), es decir, **cerca de 1 centavo por cada descarga de 80 MiB**. Ejemplo: mil descargas de 80 MiB en un
mes son unos 78 GiB, cerca de 10 USD. En staging es prácticamente 0.

**Recomendación del agente para el ADR: (a), por trozos a través de la aplicación.** No cambia la SPEC ni el origen
único, comprueba la sesión en cada trozo, aguanta cortes de red y no depende de nada sin verificar. **(b) queda como
alternativa** si la medición 13 muestra que HTTP/2 llega de punta a punta: es menos código, pero reinicia la subida
entera ante un corte. **(c) no la recomiendo:** cambia dos reglas recién aprobadas y reparte una credencial al
navegador, a cambio de ahorrar fracciones de centavo.

**Lo que el ADR tiene que resolver, sea cual sea la forma** (ARC-013 ya lo pide; aquí van los datos):

1. **Dónde espera el contenido mientras se comprueba.** No puede ser el disco del contenedor (es memoria).
   Dos caminos: (i) guardarlo ya en su lugar definitivo y **no crear el registro** hasta comprobarlo: sin registro
   ninguna ruta lo entrega (ARC-020); o (ii) una carpeta «de entrada» aparte, que duplica cada archivo aceptado,
   porque la cuenta no puede borrar el original. Parece mejor (i); lo decide el ADR.
2. **Qué pasa con lo rechazado.** Lo que se rechaza después de haberse guardado completo queda como contenido sin
   registro, y la cuenta de la aplicación no puede borrarlo (ARC-053). Las subidas sin terminar vencen solas.
   Cloud Storage tiene reglas que borran solas por antigüedad (**NV**: no se leyó esa página hoy). Usarlas sería un
   borrado físico, aunque no lo haga la aplicación: es pregunta para David (P-STG-12).
3. **La huella al entregar (ARC-022) frente a la descarga por partes.** La huella de un archivo de 80 MiB solo se
   conoce al terminar de leerlo, y para entonces ya se habría mandado. O se lee dos veces (primero se comprueba,
   después se manda; leer dentro de la región no se cobra), o se cambia cómo se comprueba. Lo decide el ADR.
4. **La dirección de la sesión de subida es una credencial** [ST6]: no sale del servidor ni llega a los registros.
5. **El tope de 10 subidas por minuto (ARC-024)** contaría archivos, no trozos (lectura del agente sobre D-ARC-14):
   el ADR lo deja escrito.
6. **El registro de las subidas a medias es dato de un laboratorio** (condición 6 de `auditor-fable`): lleva
   `laboratorio_id`, seguridad por filas y una prueba de que un trozo enviado con el identificador de subida de otro
   laboratorio o de otra persona responde 404 (`AGENTS.md` §4, ARC-002). Si no, sería un camino para escribir en la
   carpeta de otro laboratorio.
7. **Dónde vive la dirección de la sesión de subida**, que vale una semana como credencial: si se guarda en la base,
   la leen la cuenta de respaldo y los respaldos. El ADR lo dice.
8. **El límite del borde y los trozos:** una clínica detrás de una sola dirección que sube modelos por trozos
   multiplica las peticiones a `/api/*`; la regla 3 de Cloud Armor (sección 4.6) se calibra con ese caso.
9. Una biblioteca para la subida por trozos sería una dependencia nueva: `buscar-antes-de-construir` y OK de David
   (`AGENTS.md` §2.3).

**Costo del almacén en staging: menos de 1 USD al mes** (pocos GiB de archivos de ejemplo).

### 4.13 Lo que el plan de P5 dejó para este plan

**Agregado el 2026-12-14, por encargo de David.** El plan de P5 (`docs/planes/cimientos-p5-inicio-sesion.md`,
secciones 6, 12 y 14) deja tres cosas al plan de despliegue. Nada de esto cambia lo que P5 decidió; los números de P5
que se citan son los suyos.

#### D-STG-15: el trabajo que ocurre después de responder

**Qué trabajo es.** En `labden-auth`: mandar el correo de recuperación, vaciar la bandeja de avisos cada 5 segundos
(propuesta de P5) y purgar lo vencido. En `labden-api`: escribir el aviso en la bandeja justo después de responder
(P5, sección 6: va «fuera de línea» para que la respuesta no delate la detección).

**Datos:**
- Con el cobro por petición (el que viene por defecto), **la CPU solo se asigna mientras se atiende una petición**
  ✔ [R12]. El trabajo que queda para después de responder no tiene CPU garantizada, y una instancia sin peticiones
  se puede apagar en cualquier momento ✔ [R12].
- Con el **cobro por instancia** la CPU está asignada toda la vida de la instancia, haya o no peticiones ✔ [R12].
- Una **instancia mínima** con cobro por petición cobra una tarifa reducida mientras espera ✔ [R12]; que tenga CPU
  para trabajar entre peticiones no lo dice, y por lo anterior se entiende que no (lectura).
- Precio del cobro por instancia: 0.000018 USD por vCPU-segundo y 0.000002 por GiB-segundo (buscador) [R14]. Una
  instancia de 1 vCPU y 1 GiB encendida todo el mes: **unos 53 USD** (cálculo del agente). La página oficial no cargó
  hoy: **NV**.
- **Cloud Scheduler no está en Querétaro** ✔ [SC1], y Cloud Tasks tampoco ✔ [SC4]. Las tareas programadas de Cloud
  Run usan Cloud Scheduler ✔ [SC2]. El trabajo programado se crea en otra región (por ejemplo, una de Estados
  Unidos) y llama al servicio de Querétaro (lectura).
- Cloud Scheduler cuenta como tráfico **interno** para Cloud Run si está en el mismo proyecto y llama a la dirección
  `*.run.app` ✔ [R4]. Manda un token de identidad de Google con la cuenta de servicio que se le indique ✔ [SC2].
- Frecuencia: el ejemplo más corto de la documentación es una vez por minuto ✔ [SC1]. Espera hasta 30 minutos por
  la respuesta ✔ [SC1].
- Precio: 0.10 USD por trabajo al mes, con 3 gratis por cuenta de facturación (buscador) [SC3].

| Opción | Costo al mes | Riesgo |
|---|---|---|
| **A. Cobro por instancia, con 1 instancia mínima** en `labden-auth` | ~53 (1 vCPU, 1 GiB; buscador); ~58 con 2 GiB | Ninguno técnico: todo corre como lo escribió P5, cada 5 segundos. Es lo más caro. **Cubre solo `labden-auth`**; la API va aparte (abajo) |
| B. Solo instancia mínima, con cobro por petición | ~10 con 512 MiB; ~13 con 1 GiB | **No resuelve**: sin peticiones no hay CPU. Solo quita el arranque en frío |
| **C. Cloud Scheduler cada minuto**, con cobro por petición | ~0 | **Solo cubre lo que ya está guardado en la base: la bandeja y la purga.** La bandeja se vacía cada minuto y no cada 5 segundos: una sesión robada puede seguir viva hasta un minuto más. El correo de recuperación y su evento se preparan en memoria después de responder (P5, T12b), sin cola en la base, igual que el evento de entrada fallida (T12) y el cierre por reutilización en las rutas con cookie (T8): si la instancia se apaga antes, **se pierden y la tarea programada no los recupera**. El trabajo vive en una región de Estados Unidos (solo dispara una llamada, sin datos). Una ruta interna nueva que hay que proteger |
| E. Cobro por instancia con mínimo 0, más Cloud Scheduler cada minuto, en `labden-auth` | Cerca de A (lectura): la llamada de cada minuto mantiene viva la instancia, así que acaba encendida casi todo el mes | Lo de C sobre la región del trabajo y la ruta nueva; a cambio, el correo y los eventos en memoria sí tienen CPU. No ahorra frente a A |
| D. Hacer el trabajo antes de responder | 0 | Cambia el diseño de P5 (el tiempo de respuesta delataría si una cuenta existe). No es de este plan. **No evaluado** |

**Recomendación para `labden-auth`: C en staging y A en producción**, y antes de producción una semana de staging con
A para medirla (unos 12 USD). Para `labden-api`, el párrafo de abajo.
**Con C, en staging, se propone aceptar** que alguna vez se pierdan un correo de recuperación (la persona lo vuelve a
pedir), un evento de entrada fallida (T12) o un cierre por reutilización de las rutas con cookie (T8): **lo decide
David** al elegir la opción. En producción no se propone, y por eso A. Una cola de correo en la base lo resolvería también con C, pero eso es diseño de P5, no
de este plan. Con C, la ruta que llama Cloud Scheduler vive en `/interno/*` y se verifica **igual que las demás**:
firma, emisor, vencimiento, audiencia y correo de la cuenta en la lista cerrada (ADR-0008 §6). **La lista cerrada es
por ruta, no una sola para todo `/interno/*`:** la cuenta de Cloud Scheduler solo puede llamar a la ruta de vaciar y
purgar, y `labden-api` solo a las suyas (la sección 4.7 hablaba de una lista con una sola cuenta). La cuenta de Cloud
Scheduler es una cuenta propia, distinta de `labden-api`, con su propia audiencia, y esa ruta solo vacía y purga: no
recibe ni devuelve datos. **La opción C es una adaptación de ADR-0008 §6 y necesita nota fechada de David** (condición 3 de `auditor-fable`):
ese ADR dice que la identidad del servicio es «una defensa adicional, nunca la autorización», y que toda llamada
interna se autoriza con el token de sesión o con un comprobante. En esta ruta la identidad sería **la única**
autorización. Además, ni ADR-0008 §6 ni el plan de P5 contemplan la ruta (P5, T9, pone la purga dentro del servicio)
ni esa cuenta. **Quién la construye:** la sesión principal, como paso propio con plan auditado o dentro de P5c, con
una prueba por ruta: el token de la cuenta de Cloud Scheduler da 401 en `/interno/reutilizacion` y en las rutas
internas que vengan, y el de `labden-api` da 401 en la ruta de tareas. Sin la nota de David y ese paso, C no se
construye y en staging queda A o E.

**`labden-api` es parte de la misma decisión** (lo señaló `revisor-seguridad`). Un trabajo programado no puede
terminar lo que quedó pendiente en la memoria de una instancia. Con cobro por petición, la escritura «fuera de línea»
de la bandeja no tiene CPU después de responder: el aviso de una sesión robada podría esperar a la siguiente petición
que llegue a esa instancia, o perderse si la instancia se apaga, y las demás sesiones de la persona seguirían
abiertas. **Eso es más que la «ventana corta» que David aceptó** (`docs/AMENAZAS.md`, filas del 2026-12-12 y del
2026-12-13: el proceso muere entre responder y escribir). Por eso la recomendación incluye, **en staging y en
producción, cobro por instancia con mínimo 0 en `labden-api`**: la CPU sigue asignada mientras la instancia vive (lectura
de [R12]) y no se paga nada cuando no hay instancias. Cuánto vive una instancia sin peticiones antes de apagarse:
**NV**. Costo en staging: pocos USD al mes (NV; depende del uso). Si David prefiere dejar la API en cobro por
petición, el riesgo aceptado ya no es el que aceptó y hay que volver a presentárselo. La medición 18 lo prueba.

#### D-STG-16: memoria y tamaño de `labden-auth`

**El dato de P5** (sección 14): cada cálculo de contraseña usa 46 MiB; la cola de 50 a la vez pide 2,300 MiB, más lo
que use el proceso (100 a 200 MiB, sin medir). El servicio no arranca si la cola pasa del 80 % de su memoria.

**Datos:** una instancia admite hasta 32 GiB; con 1 vCPU, hasta 4 GiB; con 2 vCPU, hasta 8 GiB ✔ [R3]. Por defecto
atiende 80 peticiones a la vez y admite hasta 1,000 ✔ [R10][R13].

| Opción | Cola que cabe (regla del 80 % de P5) | Si estuviera encendida todo el mes (opción A de arriba; buscador) | Riesgo |
|---|---|---|---|
| (a) 1 vCPU, 1 GiB | 17 | ~53 | Con una ráfaga, más personas esperan y reciben «intenta más tarde» |
| **(b) 1 vCPU, 2 GiB** | 35 | ~58 | Intermedio |
| (c) 1 vCPU, 3 GiB | 50 (caben 53) | ~63 | Cumple el 50 en memoria, pero una sola CPU no alcanza a hacer 50 cálculos a la vez (abajo) |
| (d) 2 vCPU, 4 GiB | 50 (caben 71) | ~116 | La más cara |

Con cobro por petición (opción C de arriba) la memoria solo se paga mientras hay peticiones: en staging la diferencia
entre (a) y (d) es de centavos.

**La memoria no es el único límite** (lectura): los 50 cálculos se reparten la CPU. Con 1 vCPU, cincuenta a la vez
tardan unas cincuenta veces más que uno solo, y la espera de 2 segundos de la cola (P5) se vencería antes. Cuánto
tarda un cálculo en Cloud Run **no se ha medido** (ADR-0005 dice «se mide»). Subir la memoria sin subir la CPU puede
no servir de nada.

**Recomendación: (b) en staging, con la cola en 35**, y medir ahí cuánto tarda un cálculo (medición 17). Con ese
número se fija la cola y el tamaño de producción. **No recomiendo fijar 50 antes de medir.**

**Lo demás que P5 pide de este servicio** (propuestas para la guía de S5):
- **Peticiones a la vez por instancia: 250**, por encima del tope de 200 en espera de P5 (T6b), con la intención de
  que ese tope actúe antes de que Cloud Run abra otra instancia. Que lo logre es **NV**: Cloud Run puede abrir
  instancias antes de llegar a ese número. Por eso se fija además el **máximo de instancias** (3, sección 4.1). El 200 de T6b es propuesta de P5 todavía
  sin el OK de David (P5, sección 14). Cada instancia nueva suma su propia cola y sus conexiones a la
  base (sección 4.1).
- `UV_THREADPOOL_SIZE` igual a la cola más 4 (P5, T4), como variable del servicio, junto al tamaño de la cola.
- **Node 24.7 o mayor en la imagen**, fijada por huella; S4 lo comprueba, porque `engines` no lo hace fuera de `npm`.
- **Rotar `LABDEN_SECRETO_FRENO`:** como cualquier secreto de la sección 4.4 (versión nueva, revisión nueva, versión
  fija). Qué pasa con los contadores del freno al rotarlo lo dice P5 (T6), no este plan.

#### Cómo obtiene la API su token de identidad

Completa la sección 4.7. **Datos:**
- Un servicio de Cloud Run pide su token al servidor de metadatos, que solo existe dentro de Google:
  `http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=…`, con la
  cabecera `Metadata-Flavor: Google` ✔ [ID1]. No hace falta ninguna llave guardada.
- El token vence en cerca de una hora, y el servidor de metadatos siempre entrega uno vigente ✔ [ID1].
- La audiencia es la dirección `*.run.app` del servicio que recibe, o una audiencia propia configurada; **un dominio
  propio no sirve** como audiencia ✔ [ID1].
- El ejemplo oficial de un token de cuenta de servicio trae audiencia, correo, «correo verificado» y vencimiento, y
  lo firma Google con sus llaves públicas ✔ [ID1]. El emisor exacto y que el correo venga siempre: **NV**; lo cierra
  la medición 3.
- Hay biblioteca oficial para Node (`google-auth-library`) ✔ [ID1]; sería una dependencia nueva.

**Propuesta:** la API pide el token con una llamada directa al servidor de metadatos, **sin dependencia nueva**; lo
guarda en memoria y lo renueva antes de que venza; la llamada tiene un tiempo máximo corto, dentro de los 5 segundos
por aviso de P5. Si el servidor de metadatos no responde, el aviso se queda en la bandeja (P5, opción A). El token no
se escribe en ningún registro. En local no hay servidor de metadatos: vale la clave compartida de P5, solo con
`LABDEN_ENTORNO=local`. La audiencia y la lista de cuentas permitidas son configuración (filas nuevas de la lista de
arranque que P5 ya pide).

**Para que la llamada llegue por dentro** hay dos formas documentadas ✔ [R6]: mandar todo el tráfico del servicio por
la red privada, con acceso privado a Google en la subred; o solo acceso privado a Google más un DNS que resuelva
`*.run.app` hacia las direcciones privadas de Google. Son las opciones (2) y (1) de la sección 4.7; la recomendación
sigue siendo la (1).

#### Cuántos saltos de confianza hay delante de cada servicio

«Saltos» son las direcciones que la cadena agrega a la cabecera `X-Forwarded-For` y en las que se puede confiar. El
balanceador agrega dos (la del cliente y la suya) y no verifica lo que venga antes ✔ [L3]. Si Cloud Run agrega otra:
**NV** (no aparece en su contrato del contenedor [R11]); se mide (medición 1).

| Quién recibe | Por dónde llega | Saltos | Estado |
|---|---|---|---|
| `labden-auth`, rutas `/auth/*` | Navegador, balanceador, Cloud Run | 2 | Suposición hasta la medición 1 |
| `labden-api`, rutas `/api/*` | Navegador, balanceador, Cloud Run | 2 | Igual |
| `labden-web` | Navegador, balanceador, Cloud Run | 2 | Igual. Las pantallas no frenan por dirección |
| `labden-auth`, rutas `/interno/*` | `labden-api` o Cloud Scheduler, por dentro | 0 | No pasan por el balanceador ni por el freno por origen (ADR-0008 §6) |

**Dos cuidados** (lectura):
1. **Un servicio tiene un solo número de saltos, pero dos caminos de entrada.** Quien llame por dentro a una ruta
   pública de `labden-auth` (por `*.run.app`, sin balanceador) puede inventar las dos direcciones que el servicio
   espera y hacerse pasar por cualquier origen ante el freno. Desde internet no se puede (entrada «interno y
   balanceador»). Por dentro puede quien salga por la red privada, y por eso **solo `labden-api` y las tareas de base
   salen por la red privada; `labden-web` no** (no la necesita). También pueden los servicios de Google que Cloud Run
   trata como internos sin pasar por la red privada ✔ [R4]: un trabajo de Cloud Scheduler del mismo proyecto puede
   llevar cabeceras propias, así que quien pueda crear o editar trabajos ahí (hoy, solo el dueño del proyecto) podría
   apuntar uno a una ruta pública con direcciones inventadas, **sin haber tomado la API**. Lo mismo vale para
   cualquier recurso de la red privada, incluidas las tareas de base. La lista exacta de servicios que cuentan como
   internos se confirma en [R4] al escribir S5. Una defensa por evaluar (lectura de `auditor-fable`, **NV**): que las
   rutas públicas rechacen las peticiones cuyo nombre de servidor sea `*.run.app`, y que `/interno/*` solo las acepte
   con ese nombre. La guía de S5 lo propone así, limita quién crea trabajos programados, y la medición 2 lo prueba. **Se propondrá** a David
   como riesgo a aceptar en `docs/AMENAZAS.md` (exige haber tomado antes un recurso de la red privada o tener permisos de
   administración del proyecto); aceptarlo es decisión suya.
2. **Si las pantallas llamaran a la API desde el servidor** y no desde el navegador, esa llamada no trae la
   dirección de la persona y el freno por dirección no sirve en ese camino. David lo decidió el 2026-12-15 (P-STG-14,
   sección 3.1): solo desde el navegador.

---

## 5. Costo mensual estimado de staging

USD, sin impuestos. **Estimación**: los precios de Querétaro están sin confirmar.

| Concepto | Mínimo | Recomendado | Fuente |
|---|---|---|---|
| Base: `db-f1-micro` (7.67) o `db-g1-small` (25.55), más 10 GiB de disco (1.70) | 9 | 27 | [D6] (región sin rotular) |
| Red privada hacia la base | 0 a 7 | 7 | [A9] (buscador) |
| Cloud Run, tres servicios | 0 | 0 | [R2] |
| Balanceador | 18 | 18 | [L5] |
| Cloud Armor | 9 | 9 | [C-A3] |
| Secret Manager, registro de imágenes, DNS, tareas programadas | 1 | 2 | [S1][R9][P4] |
| Almacén de archivos de órdenes (sección 4.12) | 0 | 1 | [ST10] (buscador) |
| Trabajo de fondo con Cloud Scheduler (sección 4.13, opción C) | 0 | 0 | [SC3] (buscador) |
| Cobro por instancia con mínimo 0 en `labden-api` (sección 4.13) | 0 | pocos USD, **NV** (depende del uso; no está sumado) | [R14] (buscador) |
| Registros (dentro de los 50 GiB gratuitos) | 0 | 0 | [C10] (buscador) |
| Respaldos y bóveda | 1 | 2 | [K1] NV |
| Correo | 0 | 0 | [E1] |
| Salida a internet desde la red privada (Cloud NAT), **solo si hiciera falta** (sección 4.7) | 0 | NV | no investigado |
| **Total Google Cloud** | **~40** | **~65** | |
| GitHub Pro | — | ~4 (NV) | [G1] |
| Dominio | NV (pago anual) | NV | [P4] |

- Con una instancia siempre encendida por servicio: unos 30 USD más.
- De los tres renglones del 2026-12-14, el almacén y Cloud Scheduler no mueven el total: caben en el redondeo. **El
  tercero, el cobro por instancia de `labden-api`, no está en el total** (pocos USD al mes, sin verificar). Con **CPU siempre asignada** en el inicio
  de sesión (sección 4.13, opción A): unos 53 a 63 USD más al mes, según la memoria (buscador).
- Las tareas programadas no existen en Querétaro (sección 4.13): se crean en otra región.
- **Para gastar menos:** la base se puede detener cuando no se use; detenida solo cobra disco y dirección ✔ [D8].
- `db-f1-micro` y `db-g1-small` no tienen compromiso de disponibilidad y Google dice no usarlas en producción
  ✔ [D3]: sirven para staging, no para producción. Recomiendo `db-g1-small` por sus 50 conexiones (25 en la micro
  ✔ [D4]).
- El crédito de 300 USD de una cuenta nueva cubriría los primeros meses ✔ [P2].

---

## 6. Diagrama de dependencias

```
S0 Decisiones de David ──► S1 ADR de conexión y cuentas ──► S2 db/roles.ts ───────┐   (S5 también pide S1)
                                      └──────────► S3 Conexión por conector ──────┤
S4 Contenedores ──────────────────────────────┬───────────────────────────────────┤
S5 Guía de alta (comandos y comprobaciones) ──┴─► S8 Despliegue (skill my-deploy) ─┤
S11 Primer operador en un ambiente real (pide S0 y S1) ───────────────────────────┴─► S6 Crear staging (OK por acción)
                                                                                          │
                                      S7 Mediciones ◄─────────────────────────────────────┤
                                      S9 Correo (pide además P5) ◄────────────────────────┤
                                      S10 Respaldos y simulacro ◄─────────────────────────┘
```

Todos los pasos son de **la sesión principal, en secuencia** (`AGENTS.md` §1: cimientos en una sola sesión). Este plan
no reparte carriles ni tiene paso de contratos: no es una ola de módulos.

**Relación con los cimientos:** S1, S2, S4 y S5 no dependen de P5 y pueden intercalarse. De S3, la parte de la API
tampoco; la del inicio de sesión **sí depende de P5**, porque `apps/auth` todavía no tiene capa de datos. S6 tiene sentido cuando existan los
tres servicios con algo que probar (después de P5 y P6). La fila 6 exige que S2 y S3 estén fusionados y probados
**antes** de S6.

## 7. Pasos

Modelo sugerido según `AGENTS.md` §2.10. «Plan auditado» quiere decir `auditor-de-plan` y `auditor-fable`.

| Paso | Qué cambia | Depende de | Archivos | Riesgo |
|---|---|---|---|---|
| S0 | David decide D-STG-1 a D-STG-16 y entrega lo de la sección 4.10 | — | Las decisiones las anota la sesión principal | — |
| S1 | ADR nuevo: vía de conexión, cuentas por IAM y contraseña de la dueña | S0 | `docs/adr/0009-…md`; filas 4 y 6 de `docs/LISTA-ARRANQUE.md`; `docs/AMENAZAS.md` | Alto, plan auditado |
| S2 | `db/roles.ts`: la contraseña en claro nunca llega al servidor; cuentas para IAM | S1 | `db/roles.ts`, `db/instalar.ts`, `db/entorno.ts` (hoy exige las claves de `labden_app` y `labden_auth`), sus pruebas | Alto, plan auditado |
| S3 | La API (y el inicio de sesión) se conectan por el conector fuera de local | S1 (y P5 para la parte de `apps/auth`) | `apps/api/src/datos/grupo.ts` (hoy exige contraseña y usuario `labden_app` en la URL), `apps/api/src/aplicacion.ts`, `apps/api/src/arranque.ts` (hoy pasa la CA al grupo), lo equivalente en `apps/auth` (`arranque.ts`), `package.json`, `package-lock.json` | Alto, plan auditado |
| S4 | Un contenedor por servicio y uno para las tareas de base (**instalación**, migraciones y respaldo) | — | Archivos de contenedor nuevos en `apps/*` y `db/` | Alto (despliegue) |
| S5 | Guía de alta de staging: cada comando, en orden, con su comprobación | S0, S1 | `docs/operacion/staging-alta.md` (nuevo) | Alto (infraestructura) |
| S6 | **Crear staging** siguiendo la guía y publicar los servicios con la skill de S8 | S2, S3, S4, S5, **S8**, **S11** | Ninguno del repositorio; evidencia en el PR de S7 | Alto: OK de David **por acción** |
| S7 | Mediciones y cierre de pendientes | S6 | `docs/operacion/staging-mediciones.md` (nuevo); ADR-0008 (nota posterior); lista de arranque; `AMENAZAS.md` | Alto |
| S8 | Skill `my-deploy` llena y flujo de despliegue sin llaves. **Va antes de S6**: mientras la skill esté vacía, el agente no despliega (lo dice la propia plantilla) | S4, S5 | `.claude/skills/my-deploy/`, `.github/workflows/` | Alto |
| S9 | Adaptador del proveedor de correo. Si S11 lo necesita, el adaptador se adelanta antes de S6 y aquí queda la comprobación de entrega | P5, S6 | El puerto de correo de `apps/auth` | Alto (datos personales) |
| S10 | Respaldos, copia lógica y simulacro de ADR-0006 | S6 | Tarea de respaldo; `docs/adr/0006` (nota posterior) | Alto |
| S11 | **Primer operador en un ambiente real. Va antes de S6.** Hoy `db/entorno.ts` lo rechaza fuera de local | S0 (respuesta a P-STG-5), S1 | `db/instalar.ts`, `db/entorno.ts`, sus pruebas; `docs/AMENAZAS.md` | Alto, plan auditado |

**Dónde entran las secciones 4.12 y 4.13** (2026-12-14; no agregan pasos a este plan, salvo la ruta de tareas de la
opción C de D-STG-15, que sería un paso nuevo de la sesión principal; David la eligió para staging el 2026-12-15): el almacén de archivos se crea en S6 con
la guía de S5, **solo después** de que el ADR del almacenamiento esté aceptado (lo escribe la sesión principal; no es
un paso de este plan). El tamaño de `labden-auth`, sus peticiones a la vez y el trabajo de fondo van en la guía de
S5. El token de identidad de la API es código de P5c. Las mediciones 13 a 18 son de S7.

### Criterios de aceptación y prueba que falla primero

| Paso | Criterio de aceptación verificable | Prueba que falla primero |
|---|---|---|
| S1 | ADR aceptado por David, con las dos auditorías citadas | No aplica (documento) |
| S2 | La contraseña en claro **no llega al servidor**: ni en el texto de una sentencia, ni en una sentencia anidada (`DO`, `EXECUTE`), ni como parámetro. La instalación desde cero pasa por los dos caminos (`AGENTS.md` §4) | Una prueba con base que mira **lo que el servidor ejecuta, incluidas las sentencias anidadas** (por ejemplo, un Postgres de prueba que registra las sentencias anidadas y cuyo registro se lee), y falla si aparece la contraseña de ejemplo. **Ojo:** capturar solo el texto que manda el cliente no sirve: hoy ya sale limpio, porque `db/roles.ts` pasa la contraseña por `set_config` y el `DO` solo lleva `current_setting(…)`; la fuga está en la sentencia anidada ya expandida. Además, una comprobación de que el archivo no arma ningún `ALTER ROLE … PASSWORD` con la contraseña |
| S3 | Fuera de local la API no arranca sin el conector; en local todo sigue igual; las comprobaciones de arranque (cuenta, sin `BYPASSRLS`, ajustes de registro, conexión cifrada) siguen vigentes con la cuenta nueva | Pruebas de `opcionesDelGrupo` para el ambiente no local, que hoy esperan `LABDEN_BD_CA` |
| S4 | Cada imagen construye y arranca en local; ninguna lleva secretos ni archivos `.env`; corre con un usuario sin privilegios | Una prueba sin base que revisa los archivos de contenedor |
| S5 | La guía tiene, por cada recurso, el comando, el costo, cómo se comprueba y cómo se deshace; la revisó `revisor-seguridad` | No aplica (documento) |
| S6 | Las comprobaciones de la sección 4.3 pasan; los tres servicios responden por el dominio; nada responde por `*.run.app` desde internet | Las de la guía |
| S7 | Tabla de mediciones completa (sección 8), con fecha y evidencia | No aplica |
| S8 | La skill dice destino, orden y validación; el flujo solo corre desde `dev`, lanzado a mano, y **una rama distinta no obtiene la identidad de despliegue**; las migraciones no corren solas (`AGENTS.md` §4). El despliegue de punta a punta se comprueba en S6 | Intento de pedir la identidad desde otra rama (se prueba en S6, al existir el proyecto) |
| S9 | Un correo de invitación llega a una dirección verificada, con el enlace **sin reescribir** | Prueba del adaptador contra el modo de pruebas |
| S10 | El simulacro recupera la instancia borrada; se anotan pérdida y duración | No aplica |
| S11 | El primer operador de un ambiente real recibe su enlace por el camino que decida David, sin que el enlace quede en un archivo ni en un registro; en local todo sigue igual | La que fije su plan, según la respuesta a P-STG-5 |

### Obligatorio antes de abrir staging (David, 2026-12-18)

Ninguna de estas filas se da por cumplida con decirla: cada una se comprueba en S6 y su evidencia va en el PR de S7.

| # | Qué | Cuándo | Por qué |
|---|---|---|---|
| O1 | `pgaudit` encendido con la clase de escritura (`pgaudit.log` con `write`, además de `ddl` y `role`; sección 4.3), comprobado con `SHOW` y `pg_db_role_setting` | Al crear la instancia, antes de abrir staging | Desde la migración 0016 los enlaces vencidos se borran a las 24 h: un enlace insertado a mano por `labden_dueno` solo se detecta en esos registros (`docs/AMENAZAS.md`, filas del 2026-12-11 y del 2026-12-16) |
| O2 | El token de identidad de Google de `/interno/*` se verifica contra Google (firma con sus llaves públicas, emisor, audiencia y vencimiento), no solo contra las llaves de prueba; y la lista cerrada lleva el correo de la cuenta de servicio de la API (sección 4.7) | **Antes de recibir tráfico** | En P5c las pruebas firman con llaves propias: la verificación contra Google no se ha probado. Sin el correo correcto, todo aviso de reutilización (GEN-042) se rechaza |

### Resumen de contexto por paso (para una sesión nueva)

**S1 — ADR de conexión y cuentas.** La fila 6 de `docs/LISTA-ARRANQUE.md` dejó juntas dos decisiones: cómo se conecta
la API a Cloud SQL y cómo sacar las contraseñas de los registros de pgaudit. Este plan recomienda el conector oficial
con IAM (sección 4.2). El problema central: con IAM la cuenta de base se llama `cuenta@proyecto.iam`, y hoy
`grupo.ts` exige `labden_app`, `db/roles.ts` pone los tiempos máximos en `labden_app` y prohíbe pertenencias entre
cuentas. El ADR decide cómo se hereda lo de `labden_app` sin debilitar ADR-0002, qué pasa con `labden_auth` y
`labden_respaldo`, y cómo se fija la contraseña de `labden_dueno` (huella SCRAM). Lleva `auditor-de-plan` y
`auditor-fable`. Modelo: el más fuerte.

**S2 — `db/roles.ts`.** Hoy pasa las contraseñas como parámetros de `set_config` y un `DO` ejecuta `ALTER ROLE …
PASSWORD` armado con `format('%L', current_setting(…))`. El texto que manda el cliente va limpio, pero pgaudit
registra la sentencia anidada ya expandida, con la contraseña (`docs/AMENAZAS.md`, defensa 3). pgaudit
sí tapa un `ALTER ROLE` directo, y una huella SCRAM calculada en Node no es la contraseña. El paso cambia eso según
el ADR de S1 y agrega lo que IAM necesite. Prueba primero, contra Postgres real. Local sigue con contraseñas. Las
migraciones ya fusionadas no se tocan. Modelo: intermedio, con revisión del fuerte.

**S3 — Conexión por el conector.** `apps/api/src/datos/grupo.ts` arma el grupo de conexiones y se niega a arrancar si
la conexión no es segura. Fuera de local pasará a usar `@google-cloud/cloud-sql-connector` (dependencia nueva: OK de
David, versión fija). Las comprobaciones de arranque se conservan, adaptadas al nombre de cuenta que fije S1. En local
nada cambia. El camino de la nube no se puede probar en local: su prueba real es S6. Leer la documentación de la
versión instalada antes de usarla (`AGENTS.md` §2.11). Modelo: intermedio.

**S4 — Contenedores.** Tres servicios (API con Hono, inicio de sesión con Hono, pantallas con Next.js) y las tareas de
base: `db/instalar.ts` (crea cuentas y esquema; `db/migrar.ts` no crea cuentas), `db/migrar.ts` y el respaldo. Node 24, imagen oficial. Sin secretos dentro, usuario sin privilegios, y el puerto por la
variable que da Cloud Run. La tarea de migraciones usa la contraseña de `labden_dueno` solo como variable. No se
publica ninguna imagen en este paso. Modelo: intermedio.

**S5 — Guía de alta.** Documento con cada comando de creación en orden: proyectos, APIs, red privada, instancia de
Cloud SQL con los ajustes de la sección 4.3, cuentas de servicio y permisos, secretos, servicios de Cloud Run,
balanceador, Cloud Armor, DNS, registros copiados al otro proyecto, alertas y presupuesto. Cada uno con costo,
comprobación y cómo se deshace. Antes de escribirla se confirman los precios de Querétaro con la calculadora y los
puntos NV de la sección 10. No se ejecuta nada. Modelo: el más fuerte.

**S6 — Crear staging.** Se sigue la guía de S5 comando por comando, cada uno con el OK de David. Ningún dato real.
La instancia no se da por creada si falla una comprobación de la sección 4.3. Se guarda la evidencia (salidas, sin
secretos) para el PR de S7.

**S7 — Mediciones.** Con staging arriba se mide lo de la sección 8 y se actualizan los documentos que hoy dicen
«suposición» o «pendiente»: ADR-0008 §5 (saltos de confianza, `/interno`), filas 4, 5 y 6 de la lista de arranque y
la defensa 3 de `AMENAZAS.md`. Lo que no cumpla se le reporta a David. Modelo: intermedio.

**S8 — Despliegue.** La skill `my-deploy` es una plantilla vacía: aquí se llena con el destino real. El flujo
construye las imágenes, las sube y publica una revisión, con identidad federada desde GitHub (sin llaves), limitada a este repositorio, **a la rama `dev` y al archivo del
flujo de despliegue** (sección 4.10), y lanzado a mano. Las migraciones son un paso aparte con su OK. Orden obligatorio de `AGENTS.md` §4:
primero la aplicación compatible, después la migración. Modelo: el más fuerte.

**S9 — Correo.** P5 deja un puerto de envío con una implementación local falsa (D7). Aquí se escribe la real para el
proveedor que elija David. Sin seguimiento de clics ni de aperturas. La llave sale de Secret Manager. En staging solo
se manda a direcciones verificadas. Se configura SPF, DKIM y DMARC en el dominio. Modelo: intermedio.

**S11 — Primer operador.** El paso 3 de `db/instalar.ts` crea el primer operador y deja su enlace en un archivo local;
`db/entorno.ts` lo rechaza fuera de local, y `docs/AMENAZAS.md` anota que la guarda no distingue un túnel. En staging
hace falta otro camino. **Ojo con el orden:** si David elige mandarlo por correo, S11 necesitaría el adaptador de
correo (S9), que depende de S6, que depende de S11: no habría orden válido. En ese caso la parte de S9 que no
necesita staging (el adaptador y su prueba contra el modo de pruebas del proveedor) se adelanta antes de S6, y en S9
queda solo la comprobación de entrega real. No está
diseñado: depende de la respuesta de David a P-STG-5 y lleva su propio plan auditado. Sin él, staging existe pero
nadie puede entrar. Modelo: el más fuerte.

**S10 — Respaldos.** Se arma lo de ADR-0006 en staging y se hace el simulacro que quedó pendiente: borrar una
instancia de prueba y recuperarla desde el proyecto de respaldos a un minuto elegido. Se prueba también restaurar la
copia lógica hecha con `labden_respaldo`. Si el registro de cambios no llegó a la bóveda, GEN-174: se detiene y decide
David. Modelo: intermedio.

### Condiciones de `auditor-fable` por paso

Se cumplen al implementar (`AGENTS.md` §2). Lo que el auditor dijo de memoria va marcado **NV**: se confirma con
documentación oficial en el paso que lo usa.

| # | Paso | Condición |
|---|---|---|
| 1 | S5 y S7 | Sea cual sea la decisión de prefijos, el borde rechaza también `/auth/interno*` y `/api/interno*`, y la medición 2 de la sección 8 las prueba |
| 2 | S5 | Quitar el rol Editor de las cuentas de servicio por defecto (NV) y comprobar el listado de IAM de cada proyecto |
| 3 | S5 y S8 | La identidad de despliegue solo actúa como los tres servicios; sin secretos ni tareas de base; S8 lo prueba con un intento que falla |
| 4 | S2 | Prueba con base que corre `instalar` dos veces con un administrador `CREATEROLE CREATEDB` sin superusuario, vista fallar primero. El auditor espera fallos en `ALTER ROLE … NOSUPERUSER`, `CREATE SCHEMA … AUTHORIZATION` y `ALTER DEFAULT PRIVILEGES FOR ROLE` (NV) |
| 5 | S2 | El plan de S2 nombra con qué se observa la sentencia anidada en local (candidato NV: `pg_stat_statements` con `track = all`) y demuestra que la prueba falla con el código de hoy; si no se logra en local, se declara pendiente y se cubre en S6 |
| 6 | S2 y S7 | Sus PR llevan la evidencia de `docs/plantillas/EVIDENCIA-BD.sql`, con atributos de cada cuenta y pertenencias, incluidos los usuarios IAM |
| 7 | S1 | El ADR cubre el rol común que Cloud SQL da a los usuarios IAM de cuentas de servicio (`cloudsqliamserviceaccount`, NV): ese rol y `PUBLIC` no tienen ningún permiso, y la medición 6 de la sección 8 lo comprueba. El ADR dice además que ajusta la línea de GEN-132 de ADR-0006 («`verify-full`, con el certificado del proveedor»), no solo ADR-0002 |
| 8 | S5 | Proyecto de respaldos y registros separado por ambiente, o la guía dice por qué no (sección 4.10) |

Recomendaciones del mismo dictamen, que no bloquean:

- Revisar `log_min_error_statement` junto a los ajustes de la sección 4.3 (NV).
- Que la tarea de instalación reciba solo las huellas SCRAM y no las claves, para que la de `labden_respaldo` viva
  solo en la tarea de respaldo.
- Fijar en S5 el tope de conexiones del grupo de `apps/auth`: 3 instancias por 10 conexiones en dos servicios son 60,
  más que las 50 de `db-g1-small`.
- Restringir staging por lista de direcciones en Cloud Armor, salvo durante las mediciones.
- Que S1 despeje la sospecha sobre `pg_stat_ssl` con una prueba mínima antes de escribir el resto del ADR.
- Que una persona que conozca Cloud SQL revise el ADR de S1 y los permisos de la identidad de despliegue.

## 8. Lo que se mide en staging

| # | Qué | Cómo | Qué cierra |
|---|---|---|---|
| 1 | Cuántas direcciones agrega la cadena hasta el contenedor | Servicio de eco; se manda un `X-Forwarded-For` falso por el balanceador | `LABDEN_SALTOS_CONFIABLES` (ADR-0008 §5); fila 5 |
| 2 | `/interno/*` no responde | Por el dominio (también como `/auth/interno/*` y `/api/interno/*`, y con variantes disfrazadas del camino), por `*.run.app` desde internet, y desde dentro con el token de otra cuenta. **Además:** una llamada por dentro a una ruta pública de `labden-auth` con direcciones inventadas (desde la red privada y desde un trabajo programado), para saber qué ve el freno por origen, y si quien llama por dentro puede fijar el nombre de servidor (`Host`) y las cabeceras de reenvío | ADR-0008 §5; sección 4.13 |
| 3 | El token de identidad trae el correo de la cuenta, y **su firma llega intacta** al contenedor, desde `labden-api` y desde Cloud Scheduler | Leer un token real y verificar su firma dentro de `labden-auth` | Secciones 4.7 y 4.13 |
| 4 | Los registros no guardan tokens, contraseñas ni correos | Instalar, entrar, y buscar valores de ejemplo conocidos en los registros | Defensa 3 de `AMENAZAS.md`; fila 6 |
| 5 | La cuenta de la API lee los ajustes de registro | La API arranca | Fila 4 |
| 6 | Ninguna cuenta de LABDEN tiene `BYPASSRLS`, superusuario ni `CREATEROLE` de más | Consulta a `pg_roles` | ADR-0002; pendiente de ADR-0006 |
| 7 | Una conexión sin verificar es rechazada | Intento sin TLS desde dentro de la red | GEN-132 |
| 8 | El límite del borde frena una ráfaga | Ráfaga desde una dirección; otra dirección sigue entrando | Fila 5 |
| 9 | La alerta de `labden_dueno` llega | Un `ALTER`, un `DISABLE TRIGGER` y un `SET ROLE labden_funciones` de prueba fuera de una migración: los tres deben aparecer y avisar | Defensa 3; P-STG-9 |
| 10 | Tiempo de arranque en frío de cada servicio | Medir la primera petición | Sección 4.1 |
| 11 | Simulacro de respaldo | Paso S10 | ADR-0006, GEN-170 |
| 12 | Qué pasa con una conexión abierta al quitarle el permiso IAM | Quitar el permiso con una conexión abierta | NV [B8] |
| 13 | Subir un archivo de 80 MiB | Por trozos y, aparte, en una sola petición con HTTP/2; por el dominio, también con una conexión lenta, y mirando la memoria de la instancia con varias subidas a la vez. La parte de HTTP/2 se puede medir con un servicio de eco, antes del ADR | D-STG-12; ADR del almacenamiento |
| 14 | Descargar un archivo de 80 MiB por partes | Mirar la memoria de la instancia durante la descarga y varias a la vez; con una conexión de menos de 2 Mbps, comprobar que no se corta a los 5 minutos (la guía de S5 fija el tiempo máximo de la ruta de descarga) | ARC-016; sección 4.12 |
| 15 | La cuenta de la API no puede borrar ni sobrescribir en el almacén, y nadie más tiene acceso | Dos intentos que deben fallar; y se pega la política de permisos efectiva del almacén, con lo heredado del proyecto: ni `labden-auth`, ni `labden-web`, ni la identidad de despliegue, ni las cuentas por defecto | ARC-005, ARC-053 |
| 16 | Restaurar la carpeta de un solo laboratorio | Borrar por fuera la carpeta de un laboratorio de ejemplo y restaurarla en bloque; la de otro no cambia | D-ARC-12, GEN-171 |
| 17 | Cuánto tarda un cálculo de contraseña, solo y con la cola llena; y que el servicio lee bien su límite de memoria al arrancar (`process.constrainedMemory()`, del que depende la regla del 80 % de P5) | Ráfaga contra `labden-auth` con cuentas de ejemplo, anotando desde qué tamaño de cola se vence la espera de 2 segundos (para fijarla por CPU y no solo por memoria); arrancar con una cola demasiado grande y ver que se niega | D-STG-16; ADR-0005 |
| 18 | El trabajo de fondo corre | Con la opción elegida en D-STG-15: un aviso en la bandeja se procesa sin que llegue otra petición de un usuario. Con A, además, un correo de recuperación sale sin otra petición; con C se anota cuántos se pierden al dejar ociosa la instancia. **Y en la API:** tras responder 401 a un identificador retirado de ejemplo, sin mandar ninguna otra petición, la bandeja queda escrita | D-STG-15; P5, sección 6; `docs/AMENAZAS.md` (aviso de reutilización) |

## 9. Riesgos y cómo se deshace

| Riesgo | Qué se hace |
|---|---|
| IAM obliga a cambiar el diseño de cuentas y debilita el aislamiento | S1 con dos auditorías. Si no hay forma segura, se vuelve a la opción (b) de 4.2 (contraseñas con TLS directo), que solo necesita S2 |
| Algo «NV» resulta falso (salida directa a la red privada en Querétaro, CA, precios) | Se confirma en S5, antes de crear nada. La alternativa de cada uno está en su sección |
| Gasto mayor al esperado | Alertas de presupuesto (no cortan), máximo de instancias, base detenida cuando no se use |
| El camino de conexión de la nube falla y local no lo detecta | Es de esperar la primera vez: por eso S6 va antes de producción |
| Staging queda expuesto a internet con el inicio de sesión | Es público por diseño. Sin datos reales, con Cloud Armor, y cuentas solo de prueba |
| El primer operador no tiene camino en un ambiente real | Pregunta P-STG-5 y paso S11, que va antes de S6 |

**Cómo se deshace:** este documento, con `git revert`. Staging entero, borrando sus proyectos (la retención forzada
de la bóveda en 0 días lo permite); producción no existe. Un identificador de proyecto borrado no se vuelve a usar. S2 y S3 son código con su propio PR y su propia reversión.
Una instancia borrada deja un respaldo final 30 días ✔ [K3].

## 10. Lo que quedó sin verificar

Se confirma en S5 (con la calculadora o la documentación abierta en un navegador) o en S7 (midiendo):

1. Precios de Querétaro: Cloud SQL, almacenamiento, bóveda, tareas de Cloud Run, red privada, tráfico del balanceador.
2. Que la salida directa a la red privada y el balanceador regional existan en Querétaro.
3. Qué `X-Forwarded-For` recibe un contenedor de Cloud Run.
4. Si el token de identidad trae el correo con el formato por defecto.
5. Si la API de Cloud SQL deja la contraseña en su registro al crear o cambiar un usuario.
6. Si el pgaudit de Cloud SQL tapa contraseñas igual que el original, y qué hace `cloudsql.pgaudit_mask_literals`.
7. Atributos de `postgres` y `cloudsqlsuperuser` (`BYPASSRLS`); si un usuario IAM puede ser dueño de tablas.
8. Dónde quedan y cuánto duran los registros de cambios con los respaldos mejorados.
9. Precio oficial de GitHub Pro.
10. Precios de DNS, vigilancia y dominios; si las políticas de organización funcionan sin organización.
11. Amazon SES: si guarda el contenido y si opera en México. SendGrid y Mailgun: seguimiento de clics por defecto.
12. Precios del 2026-12-14 que solo se vieron en el buscador: Cloud Storage, cobro por instancia de Cloud Run, Cloud
    Scheduler y Cloud KMS.
13. Si el balanceador habla HTTP/2 con Cloud Run y si limita el tamaño del cuerpo de una petición.
14. Si una dirección firmada o una sesión de subida del almacén puede imponer un tamaño máximo; las reglas que
    borran por antigüedad; si la réplica funciona entre proyectos; si el borrado suave se puede saltar.
15. Cuánto vive una instancia de Cloud Run sin peticiones; si una instancia mínima tiene CPU entre peticiones.
16. El emisor exacto del token de identidad y si el correo viene siempre; si Cloud Run entrega el token al contenedor
    con la firma intacta (`auditor-fable` recuerda casos en que no; si pasara, la verificación propia fallaría siempre).
17. Si un trabajo de Cloud Scheduler de otra región cuenta como interno para un servicio de Querétaro, y qué cabeceras
    deja fijar; si la réplica entre almacenes de verdad no copia los borrados.

## 11. Preguntas para David (un solo paquete)

**Estado:** David las contestó todas el 2026-12-15 (sección 3.1). Además de las decisiones D-STG-1 a D-STG-16 de la sección 3:

| # | Pregunta |
|---|---|
| P-STG-1 | ¿Ya tienes **dominio** para LABDEN 2.0? ¿Cuál será el de staging? |
| P-STG-2 | ¿Ya tienes **cuenta de facturación** de Google Cloud, o se abre una nueva (con su crédito de 300 USD)? |
| P-STG-3 | **¿Cuánto tiempo se guardan los registros de auditoría** de la base, y los de peticiones del balanceador, Cloud Armor y Cloud Run? ¿Quién puede leerlos? La SPEC y `AMENAZAS.md` no lo dicen |
| P-STG-4 | **¿Quién recibe las alertas** (uso de la cuenta dueña, presupuesto, respaldo fallido) y por dónde? |
| P-STG-5 | **¿Cómo se crea el primer operador en staging?** Hoy ese paso solo corre en local y deja el enlace en un archivo local (D-STG-11) |
| P-STG-6 | ¿Staging se crea **después de P6**, como propone la sección 6, o antes? |
| P-STG-7 | ¿El tránsito del tráfico por la red mundial de Google (balanceador global; David eligió después el regional, D-STG-3) y un proveedor de correo fuera de México **esperan al asesor legal** (GEN-131), o staging puede avanzar sin datos reales? |
| P-STG-8 | ¿Tope de gasto mensual que consideras aceptable para staging? |
| P-STG-9 | Fijaste pgaudit con las clases de DDL, de roles y de escritura. Con ellas, un `SET ROLE` de la cuenta dueña (y lo que lea después) no quedaría registrado (sección 4.3; por verificar). **¿Se amplía el registro**, al menos para la cuenta `labden_dueno`? |
| P-STG-10 | **¿Cuántos días se puede recuperar un archivo borrado por fuera de la aplicación** (borrado suave del almacén)? Va de 3 a 90; por defecto, 7 (sección 4.12) |
| P-STG-11 | Cloud Scheduler no existe en México. **¿Aceptas que el trabajo programado viva en una región de Estados Unidos**, si solo dispara una llamada y no lleva datos? Si no, queda la opción A de D-STG-15 |
| P-STG-12 | **Lo que se rechaza después de guardarse completo** queda en el almacén y la aplicación no puede borrarlo. ¿Se permite que el almacén lo borre solo, pasados unos días, o tampoco se borran hasta decidir el plazo de conservación (ARC-053)? Lo recoge el ADR del almacenamiento |
| P-STG-13 | **D-ARC-12 pide para los archivos lo mismo que para la base** (perder como mucho 15 minutos). Con lo investigado no se puede prometer para un archivo recién subido, y perder la región entera no queda cubierto (sección 4.12). GEN-174 pide detenerse y consultarte, no rebajarlo en silencio. ¿Se acepta ese límite, se cambia D-ARC-12 para los archivos, o se busca otra forma (con el asesor, si implica copia fuera de México)? |
| P-STG-14 | **¿Las pantallas van a llamar a la API desde el servidor**, o solo desde el navegador? Si es desde el servidor, el freno por dirección no sirve en ese camino (sección 4.13). Hoy ningún documento lo dice |

## 12. Auditorías

| Auditoría | Ronda | Dictamen | Qué se hizo |
|---|---|---|---|
| `auditor-de-plan` | 1 (2026-12-13) | **RECHAZADO**, con 4 bloqueantes que se corrigen en el documento y 8 condiciones | Todo incorporado (sección 14). Lo que no se pudo resolver aquí quedó nombrado: la sospecha sobre `pg_stat_ssl` (4.2), la clase de `SET ROLE` (4.3, P-STG-9) y el primer operador (S11) |
| `auditor-de-plan` | 2 (2026-12-13) | **APROBADO CON CONDICIONES**: nada bloqueante; 5 condiciones y 5 recomendaciones | Incorporadas: cuenta propia para la instalación y sus secretos (4.4); resumen de S8; cómo se rompe el ciclo S11 → S9 → S6; cómo se ejecuta SQL suelto (4.3); atribución de D8 corregida. Las condiciones se cumplen al implementar (`AGENTS.md` §2) |
| `auditor-fable` | intentos 1 y 2 (2026-12-13) | **NO EJECUTADO** | Lanzado como compañero de equipo, respondió dos veces que no podía confirmar que corría en Fable y no auditó. Por `AGENTS.md` §2 no se sustituyó por otro modelo: se detuvo y se le avisó a David |
| `auditor-fable` | 1 (2026-12-13) | **APROBADO CON CONDICIONES**: nada bloqueante; 8 condiciones y 6 recomendaciones | Lanzado como subagente normal por indicación de David, sin decirle su modelo; lo reportó por sí mismo. Auditó el commit `93d704b`. Condiciones y recomendaciones incorporadas (sección 7, «Condiciones de `auditor-fable` por paso», y secciones 4.2, 4.5–4.6, 4.10, 4.11, 8 y 9) |
| `revisor-spec` | 1 (2026-12-13) | Sin hallazgos importantes; 4 menores | Corregidos: GEN-171, región de los precios, marca de [C3] y la adaptación de `/interno` |
| `revisor-seguridad` | 1 (2026-12-13) | Sin hallazgos importantes; 5 menores | Corregidos: clave de `labden_respaldo`, reglas para administradores e imágenes por huella, cómo entran los secretos, variantes de `/interno`, registros de peticiones |

**Ampliación del 2026-12-14 (secciones 4.12 y 4.13).** La ronda 1 de los tres primeros vio el commit `34e201f`; la
ronda 2 de `revisor-seguridad` y `revisor-spec` vieron `7d9f71b`, ya con las condiciones incorporadas:

| Auditoría | Ronda | Dictamen | Qué se hizo |
|---|---|---|---|
| `auditor-de-plan` | 1 (2026-12-14) | **APROBADO CON CONDICIONES**: nada bloqueante; 7 condiciones y 11 recomendaciones | Incorporadas: cómo se comprueba el respaldo de los archivos; P-STG-13 (D-ARC-12 frente a GEN-170) y P-STG-14; lo que la opción C no cubre; lista cerrada por ruta; nada dicho como aceptado; el resumen no elige proveedor; tiempo de espera del balanceador; subidas a medias; aislamiento en el almacén; costo por 100 GiB |
| `auditor-fable` | 1 (2026-12-14) | **APROBADO CON CONDICIONES**: nada bloqueante; 7 condiciones y 6 recomendaciones | Lanzado como subagente normal, sin decirle su modelo; lo reportó por sí mismo. Incorporadas: la API dentro de D-STG-15 y en el costo; opción E y medición 18; la ruta de Cloud Scheduler como adaptación de ADR-0008 §6 que pide nota de David, con su dueño y sus pruebas por ruta; el camino interno con direcciones inventadas; GEN-174; dos puntos más para el ADR; mediciones 3, 13 a 15 y 17 |
| `revisor-seguridad` | 1 (2026-12-14) | Sin hallazgos importantes; 4 menores | Corregidos: la API en D-STG-15; la ruta de Cloud Scheduler frente a ADR-0008; el choque de la réplica con la purga; esta tabla |
| `revisor-seguridad` | 2 (2026-12-14) | Sin hallazgos importantes; los 4 menores, corregidos; 3 menores nuevos | Corregidos: «se propone aceptar» en la opción C; el total dice que no incluye la API; la medición 2 prueba el nombre de servidor y las cabeceras de reenvío |
| `revisor-spec` | 1 (2026-12-14) | Sin hallazgos importantes; 3 menores | Corregidos: D-STG-13 condicionada a P-STG-13 en la tabla de decisiones; la sección 4.7 remite a la 4.13; el conteo de renglones de costo |

Los dos auditores no pudieron comprobar ningún dato de proveedor (no tienen red): las marcas ✔ del 2026-12-14 son del
autor. `auditor-fable` sugiere que alguien con experiencia en permisos y redes de Google Cloud revise la ruta de Cloud
Scheduler, el camino interno y el ADR del almacenamiento antes de aceptarlos.

Línea de modelo del dictamen de `auditor-fable`, copiada tal cual (es la misma en el dictamen del 2026-12-13 y en el
del 2026-12-14):

> Modelo: Fable 5.2 (claude-fable-5-2)

Los dos auditores recomendaron además que una persona que conozca Cloud SQL revise la conexión (sección 4.2) y el ADR
de S1.

## 13. Fuentes (todas consultadas el 2026-12-13)

**Cloud Run**
- [R1] https://docs.cloud.google.com/run/docs/locations
- [R2] https://cloud.google.com/run/pricing
- [R3] https://docs.cloud.google.com/run/docs/configuring/services/cpu · …/services/memory-limits ·
  …/run/docs/about-concurrency · …/configuring/min-instances · …/configuring/max-instances · …/run/docs/tips/general
- [R4] https://docs.cloud.google.com/run/docs/securing/ingress
- [R5] https://docs.cloud.google.com/run/docs/configuring/connecting-vpc · …/configuring/vpc-direct-vpc ·
  https://cloud.google.com/vpc/pricing · https://docs.cloud.google.com/vpc/docs/serverless-vpc-access
- [R6] https://docs.cloud.google.com/run/docs/authenticating/service-to-service ·
  https://developers.google.com/identity/openid-connect/openid-connect ·
  https://docs.cloud.google.com/docs/authentication/token-types ·
  https://docs.cloud.google.com/run/docs/securing/private-networking ·
  https://docs.cloud.google.com/run/docs/authenticating/public
- [R7] https://docs.cloud.google.com/run/docs/securing/service-identity
- [R8] https://docs.cloud.google.com/functions/docs/reference/headers (solo habla de Cloud Run functions)
- [R9] https://hub.docker.com/_/node · https://docs.cloud.google.com/run/docs/runtimes/nodejs ·
  https://cloud.google.com/artifact-registry/pricing ·
  https://docs.cloud.google.com/artifact-registry/docs/repositories/repo-locations

**Balanceador y Cloud Armor**
- [L1] https://docs.cloud.google.com/load-balancing/docs/negs/serverless-neg-concepts ·
  …/load-balancing/docs/https/setting-up-reg-ext-https-serverless
- [L2] https://docs.cloud.google.com/load-balancing/docs/url-map-concepts ·
  …/load-balancing/docs/https/traffic-management-global · https://docs.cloud.google.com/compute/docs/reference/rest/v1/urlMaps
- [L3] https://docs.cloud.google.com/load-balancing/docs/https
- [L4] https://docs.cloud.google.com/load-balancing/docs/https/setup-global-ext-https-serverless ·
  …/load-balancing/docs/ssl-certificates/google-managed-certs · https://cloud.google.com/certificate-manager/pricing
- [L5] https://cloud.google.com/load-balancing/pricing · https://cloud.google.com/vpc/pricing
- [L6] https://docs.cloud.google.com/run/docs/mapping-custom-domains
- [C-A1] https://docs.cloud.google.com/armor/docs/security-policy-overview
- [C-A2] https://docs.cloud.google.com/armor/docs/rate-limiting-overview · …/armor/docs/configure-rate-limiting ·
  …/armor/docs/rules-language-reference
- [C-A3] https://cloud.google.com/armor/pricing

**Cloud SQL** (base: https://docs.cloud.google.com/sql/docs/postgres/)
- [A1] …/connect-run · …/quotas
- [A2] …/sql-proxy · …/iam-logins
- [A3] https://github.com/GoogleCloudPlatform/cloud-sql-nodejs-connector
- [A4] …/connect-run · …/connect-overview
- [A5] …/about-private-service-connect · …/configure-private-service-connect
- [A6][A7] …/authorize-ssl · …/configure-ssl-instance · …/edit-instance
- [A9] …/configure-private-ip · …/private-ip · https://cloud.google.com/vpc/pricing
- [B1] …/iam-authentication · [B2] …/add-manage-iam-users · [B4][B5] …/iam-logins · …/users ·
  https://www.postgresql.org/docs/18/sql-createrole.html · [B6] …/iam-authentication
- [B8] no documentado · [B9] …/users · …/create-manage-users · [B10] no documentado
- [B11] …/iam-roles · …/iam-permissions · [B12] …/audit-logging ·
  https://docs.cloud.google.com/logging/docs/audit/configure-data-access
- [C1] …/pg-audit · …/extensions
- [C3] https://raw.githubusercontent.com/pgaudit/pgaudit/main/pgaudit.c ·
  https://www.postgresql.org/docs/18/sql-alterrole.html
- [C4] …/pg-audit
- [C5] https://docs.cloud.google.com/logging/docs/access-control · https://docs.cloud.google.com/logging/docs/audit
- [C6] https://docs.cloud.google.com/logging/quotas · https://docs.cloud.google.com/logging/docs/buckets
- [C7] …/flags · https://raw.githubusercontent.com/postgres/postgres/REL_18_STABLE/src/backend/utils/misc/guc_tables.c ·
  https://www.postgresql.org/docs/18/auto-explain.html
- [C8] el mismo archivo de PostgreSQL · https://www.postgresql.org/docs/18/predefined-roles.html
- [C9] …/using-query-insights
- [C10] https://cloud.google.com/products/observability/pricing
- [C11] https://docs.cloud.google.com/logging/docs/alerting/log-based-alerts
- [D3] …/instance-settings · https://cloud.google.com/sql/sla · …/editions-intro
- [D4] …/flags · [D6] https://cloud.google.com/sql/pricing · [D7] …/backup-recovery/backup-options ·
  [D8] …/start-stop-restart-instance
- [K1] …/backup-recovery/backup-options ·
  https://docs.cloud.google.com/backup-disaster-recovery/docs/concepts/backup-vault
- [K2] …/import-export/import-export-sql · https://www.postgresql.org/docs/18/app-pgdump.html ·
  https://www.postgresql.org/docs/18/ddl-rowsecurity.html · https://cloud.google.com/storage/pricing ·
  https://cloud.google.com/scheduler/pricing
- [K3] …/backup-recovery/backups · [K4] …/deletion-protection

**Secret Manager**
- [S1] https://cloud.google.com/secret-manager/pricing
- [S2] https://docs.cloud.google.com/secret-manager/docs/locations · …/secret-manager/docs/choosing-replication ·
  …/secret-manager/regional-secrets/data-residency
- [S3] https://docs.cloud.google.com/run/docs/configuring/services/secrets
- [S4][S5] https://docs.cloud.google.com/secret-manager/docs/access-control ·
  …/secret-manager/docs/audit-logging · https://docs.cloud.google.com/logging/docs/audit/configure-data-access

**Correo**
- [E1] https://aws.amazon.com/ses/pricing/ · https://docs.aws.amazon.com/ses/latest/dg/data-protection.html ·
  …/ses/latest/dg/faqs-metrics.html · …/ses/latest/dg/request-production-access.html ·
  https://docs.aws.amazon.com/general/latest/gr/ses.html
- [E2] https://postmarkapp.com/pricing · https://postmarkapp.com/eu-privacy ·
  https://postmarkapp.com/developer/user-guide/tracking-links ·
  https://postmarkapp.com/developer/user-guide/sandbox-mode/server-sandbox-mode
- [E3] https://resend.com/pricing · https://resend.com/security/gdpr · https://resend.com/docs/dashboard/domains/tracking ·
  https://resend.com/docs/dashboard/emails/send-test-emails
- [E4] https://www.twilio.com/en-us/products/email-api/pricing · https://www.twilio.com/docs/sendgrid/data-residency ·
  https://support.sendgrid.com/hc/en-us/articles/18961023703963-How-to-Find-the-Body-or-Contents-of-Emails ·
  https://www.twilio.com/docs/sendgrid/for-developers/sending-email/sandbox-mode
- [E5] https://www.mailgun.com/pricing/ ·
  https://help.mailgun.com/hc/en-us/articles/8841411163035-Adjusting-a-domain-s-message-retention-settings ·
  https://documentation.mailgun.com/docs/mailgun/user-manual/sending-messages/
- [E6] https://developers.brevo.com/docs/using-sandbox-mode.md ·
  https://community.brevo.com/t/no-way-to-disable-by-option-tracking-in-transactional-e-mail/201 (foro, no documentación)
- [E7] https://docs.cloud.google.com/compute/docs/tutorials/sending-mail · https://support.google.com/a/answer/81126 ·
  https://senders.yahooinc.com/best-practices/

**GitHub**
- [G1] https://github.com/pricing · https://docs.github.com/en/get-started/learning-about-github/githubs-plans ·
  https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments ·
  https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning
- [G2] https://docs.github.com/en/billing/concepts/product-billing/github-actions ·
  https://docs.github.com/en/billing/reference/actions-runner-pricing
- [G3] https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews ·
  https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches

**Proyectos, facturación y despliegue**
- [P1] https://docs.cloud.google.com/architecture/blueprints/security-foundations/organization-structure ·
  https://docs.cloud.google.com/resource-manager/docs/cloud-platform-resource-hierarchy
- [P2] https://docs.cloud.google.com/billing/docs/concepts · https://docs.cloud.google.com/billing/docs/how-to/budgets ·
  https://docs.cloud.google.com/free/docs/free-cloud-features
- [P3] https://docs.cloud.google.com/identity/docs/editions ·
  https://docs.cloud.google.com/identity/docs/set-up-cloud-identity-admin
- [P4] https://cloud.google.com/dns/pricing · https://docs.cloud.google.com/domains/docs/faq
- [P5] https://docs.cloud.google.com/resource-manager/docs/organization-policy/defining-locations ·
  …/organization-policy/restricting-service-accounts · …/organization-policy/overview
- [P6] https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines ·
  https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-google-cloud-platform

**Agregadas el 2026-12-14 (secciones 4.12 y 4.13). Consultadas ese día**

Almacén:
- [ST1] https://docs.cloud.google.com/storage/docs/locations
- [ST2] https://docs.cloud.google.com/storage/docs/encryption/default-keys · …/storage/docs/encryption/customer-managed-keys ·
  https://docs.cloud.google.com/kms/docs/locations · https://cloud.google.com/kms/pricing (no cargó)
- [ST3] https://docs.cloud.google.com/storage/docs/object-versioning · …/storage/docs/soft-delete ·
  …/storage/docs/use-soft-deleted-objects
- [ST4] https://docs.cloud.google.com/storage/docs/bucket-lock · …/storage/docs/object-lock
- [ST5] https://docs.cloud.google.com/storage/docs/access-control/iam-roles · …/storage/docs/performing-resumable-uploads ·
  …/storage/docs/request-preconditions
- [ST6] https://docs.cloud.google.com/storage/docs/resumable-uploads · …/storage/docs/access-control/signed-urls ·
  …/storage/docs/access-control/signing-urls-manually
- [ST7] https://docs.cloud.google.com/storage/docs/public-access-prevention · …/storage/docs/uniform-bucket-level-access
- [ST8] https://docs.cloud.google.com/storage/docs/using-cross-bucket-replication · …/storage/docs/availability-durability
- [ST9] https://docs.cloud.google.com/storage/quotas
- [ST10] https://cloud.google.com/storage/pricing (no cargó; cifras del resumen del buscador) ·
  https://cloud.google.com/storage/pricing-examples
- [N1] https://cloud.google.com/vpc/network-pricing

Cloud Run, tareas programadas e identidad:
- [R10] https://docs.cloud.google.com/run/quotas
- [R11] https://docs.cloud.google.com/run/docs/configuring/http2 · …/run/docs/reference/container-contract
- [R12] https://docs.cloud.google.com/run/docs/configuring/billing-settings · …/run/docs/configuring/min-instances
- [R13] https://docs.cloud.google.com/run/docs/configuring/request-timeout · …/run/docs/configuring/concurrency
- [R14] https://cloud.google.com/run/pricing (no cargó el 2026-12-14; cifras del resumen del buscador)
- [SC1] https://docs.cloud.google.com/scheduler/docs/locations · …/scheduler/quotas ·
  …/scheduler/docs/configuring/cron-job-schedules
- [SC2] https://docs.cloud.google.com/scheduler/docs/http-target-auth · https://docs.cloud.google.com/run/docs/triggering/using-scheduler ·
  https://docs.cloud.google.com/run/docs/execute/jobs-on-schedule
- [SC3] https://cloud.google.com/scheduler/pricing (no cargó; cifras del resumen del buscador)
- [SC4] https://docs.cloud.google.com/tasks/docs/locations
- [ID1] https://docs.cloud.google.com/run/docs/authenticating/service-to-service ·
  https://docs.cloud.google.com/docs/authentication/get-id-token · https://docs.cloud.google.com/docs/authentication/token-types ·
  https://docs.cloud.google.com/compute/docs/instances/verifying-instance-identity
- También se releyeron el 2026-12-14: [R3], [R4], [R6], [L3] y [C-A1].

## 14. Registro de cambios de este plan

| Fecha | Qué cambió | Por qué |
|---|---|---|
| 2026-12-18 | Tabla «Obligatorio antes de abrir staging» en la sección 7: `pgaudit` con la clase de escritura (O1) y el token de Google verificado contra Google con el correo de la cuenta de servicio (O2) | Decisiones de David del 2026-12-18 al cerrar P5c |
| 2026-12-15 | D-STG-15 (staging) y P-STG-11 decididas: despertador en Estados Unidos. D-STG-3 (regional) y P-STG-14 (solo desde el navegador) confirmadas | Respuestas de David del 2026-12-15 |
| 2026-12-15 | Sección 3.1: respuestas de David a las D-STG y P-STG; la parte de staging de D-STG-15 y P-STG-11 siguen abiertas por chocar entre sí. Correcciones de `revisor-spec` y `revisor-seguridad`, ronda 1 | Respuestas de David del 2026-12-15 |
| 2026-12-14 | Secciones 4.12 (almacén de archivos de órdenes y formas de subir 80 MiB) y 4.13 (trabajo después de responder, memoria del inicio de sesión, token de identidad de la API y saltos de confianza); decisiones D-STG-12 a D-STG-16; preguntas P-STG-10 a P-STG-14; mediciones 13 a 18 | Encargo de David del 2026-12-14; SPEC de ARC aprobada y plan de P5 |
| 2026-12-14 | Condiciones y menores de las tres revisiones de la ampliación (lista en la sección 12) | `auditor-de-plan`, `auditor-fable` y `revisor-seguridad`, ronda 1 |
| 2026-12-14 | Nota de estado: D-STG-1 a D-STG-16 y P-STG-1 a P-STG-12 (y también P-STG-13 y P-STG-14) siguen sin decidir hasta que P6 esté cerca | Instrucción de David del 2026-12-14 |
| 2026-12-13 | Primera versión | Encargo de David al carril D |
| 2026-12-13 | Nueve detalles menores de los revisores (lista en la sección 12) | `revisor-spec` y `revisor-seguridad`, ronda 1 |
| 2026-12-13 | Ocho condiciones y seis recomendaciones: `/auth/interno*` y `/api/interno*` en el borde; Editor de las cuentas por defecto; permisos de la identidad de despliegue; prueba local de la instalación sin superusuario; mecanismo de la prueba de S2; evidencia de base en S2 y S7; rol común de IAM y GEN-132 en el ADR de S1; proyecto de respaldos por ambiente; fecha de la decisión de GitHub Pro | `auditor-fable`: APROBADO CON CONDICIONES |
| 2026-12-13 | Cuenta de servicio propia para la instalación; ciclo S11–S9–S6; SQL suelto en una instancia privada; atribución de D8; resumen de S8 | `auditor-de-plan`, ronda 2: APROBADO CON CONDICIONES |
| 2026-12-13 | Condiciones 2 a 8 y recomendaciones de la misma ronda: cifras de costo cuadradas; S3 depende de P5 para `apps/auth` y S5 de S1; paso S11 (primer operador); archivos que faltaban en S2 y S3; red de `/interno` y Cloud NAT; opciones en los puntos 3, 4 y 9; sospecha sobre `pg_stat_ssl`; prefijos de ruta; llavero TOTP; políticas de organización | `auditor-de-plan`, ronda 1 |
| 2026-12-13 | Se agrega cómo conectan la instalación, las migraciones y el respaldo; S8 pasa antes de S6; la prueba de S2 mira lo que ejecuta el servidor; aviso de `SET ROLE` y pregunta P-STG-9; la identidad de despliegue se limita a la rama y al flujo; dos lecturas del agente dejan de leerse como decisión de David | `auditor-de-plan`, ronda 1: RECHAZADO con 4 bloqueantes |
