# SPEC general — LABDEN 2.0

<!-- La SPEC es la autoridad funcional (AGENTS.md §3). Cada requisito lleva un ID único con el formato PREFIJO-NNN
     (por ejemplo GEN-001). Una prueba de aceptación cita ese ID en su nombre para que el manifiesto
     (scripts/kit/manifiesto-aceptacion.mjs) lo cuente como cubierto. Si las fuentes callan, se escribe «pendiente» y se
     abre una fila en docs/PREGUNTAS-CLIENTE.md: nunca se inventa la regla. -->

- **Versión:** 0.1 (borrador) · **Fecha:** 2026-12-10
- **Fuentes:**
  - **WL** = Web-LABDEN, el sistema que se reemplaza, leído en `origin/main` `b55dc6e`. Informes:
    `docs/specs/minado/capacidades-web-labden-2026-12-10.md` y `docs/specs/minado/transversal-web-labden-2026-12-10.md`.
  - **LID** = LABDEN instalación dedicada, leído en `dev` `b6836c7c`. Solo se toman capacidades genéricas de un laboratorio dental;
    lo propio de ese laboratorio no entra como regla. Informes: `docs/specs/minado/capacidades-lid-2026-12-10.md` y
    `docs/specs/minado/transversal-lid-2026-12-10.md`.
  - **David 2026-12-10** = dirección dada por David en la sesión de la SPEC general (modelo multi-cliente, seguridad
    robustecida, qué se toma de cada fuente).
  - **Propuesta nueva** = no existe en ninguna fuente; se propone para cerrar un hueco de seguridad que señaló el minado.
  - Los códigos `MIN-…` y `R…` remiten a los requisitos y riesgos de esos informes.

**Estado de los requisitos:** todo lo de este borrador está **por validar** hasta que David lo apruebe. Lo que dice
«pendiente» no se construye: espera respuesta (sección 7).

**Qué va aquí y qué no:** la SPEC dice **qué** debe pasar, visto desde fuera. **Cómo** se implementa (mecanismo de la
base de datos, proveedor de identidad, algoritmos) va a un ADR en `docs/adr/` (sección 4.9).

**Numeración:** sección 3 = GEN-001 a GEN-099; sección 4 = GEN-100 a GEN-199; sección 6 = GEN-200 en adelante. Los huecos en la numeración son a
propósito, para insertar requisitos sin renumerar.

## 1. Qué es y para quién

**Qué es.** LABDEN 2.0 es el sistema de gestión (ERP) para laboratorios dentales que **sustituye a Web-LABDEN**. Es
un solo sistema en línea que da servicio a muchos laboratorios a la vez, y cada laboratorio solo ve lo suyo (GEN-001).

**Qué problema resuelve.**
- Da a los laboratorios lo que hoy les da Web-LABDEN: órdenes de trabajo, archivos, mensajes con los dentistas,
  producción, catálogo y precios, cobranza, reportes, la administración de la plataforma y el cobro de la suscripción
  con Stripe (olas 1a y 1b, sección 5). Los clientes de WL se migran al cerrar la ola 1b.
- **Funciones de WL que llegan después de la migración:** la integración con Exocad (EXO) y el asistente de soporte
  (SOP), en la ola 2. **Ningún cliente actual las usa**, así que ninguno pierde una función que hoy usa. El registro
  abierto de laboratorios no se hereda (GEN-008). La comunicación de la migración dice qué llega después.
- Corrige los huecos de seguridad que el minado encontró en Web-LABDEN, sobre todo la separación entre laboratorios
  dentro de la base de datos (sección 4).
- Suma, en una ola posterior, la operación interna de un laboratorio en versión genérica: calidad, inventarios y
  compras, cuentas por pagar, destajo y nómina, logística y equipos. Se toma de LID sin las reglas propias de
  ese laboratorio.

**Para quién** (GEN-010).
- **Laboratorios dentales:** su personal usa el sistema con los permisos que el laboratorio le da.
- **Clientes de cada laboratorio:** dentistas independientes y, en una ola posterior, clínicas con su personal. Usan
  el portal para pedir trabajos y darles seguimiento.
- **El operador de la plataforma** (el equipo de LABDEN): da de alta laboratorios y da soporte, con acceso limitado y
  auditado (GEN-011, GEN-110).

**Qué queda fuera** (por ahora).
- Facturación electrónica fiscal (CFDI): pendiente, decide David (sección 5).
- Registro abierto de laboratorios en la web: los laboratorios nacen por invitación (GEN-008).
- Toda regla propia de un laboratorio concreto: si sirve, entra como configuración sin valor de fábrica.
- Expediente clínico del paciente: el sistema solo guarda los datos del paciente que viajan con una orden (GEN-131).
  Lo que vaya más allá no está en ninguna fuente ni decisión, así que queda fuera hasta que David lo decida.

## 2. Glosario
| Término | Significado |
|---|---|
| Laboratorio | El cliente de LABDEN 2.0 (tenant). Todos sus datos le pertenecen solo a él. |
| Operador de la plataforma | La persona del equipo de LABDEN que administra el sistema completo (en WL, «superadmin»). No pertenece a ningún laboratorio. |
| Personal del laboratorio | Las personas que trabajan en un laboratorio y usan el sistema con los permisos que este les da. |
| Doctor / dentista | El dentista que manda trabajos al laboratorio. Es usuario externo, con una sola cuenta aunque trabaje con varios laboratorios (GEN-006). |
| Cliente del laboratorio | Quien le encarga trabajos al laboratorio: un dentista independiente o una clínica. |
| Dentista independiente | Dentista que es cliente del laboratorio por su cuenta, sin clínica. |
| Clínica | Cliente del laboratorio con su propio personal: administrador de clínica, dentistas de clínica y personal de clínica (asistentes). |
| Portal | La parte del sistema que usan los clientes del laboratorio. |
| Permiso | Una acción concreta que alguien puede hacer (por ejemplo, «ver importes»). |
| Rol | Un grupo de permisos con nombre, que el laboratorio asigna a su personal. |
| Modo acompañamiento | La forma controlada en que el operador de la plataforma entra a ver los datos de un laboratorio (en WL, «modo fantasma»). |
| Bitácora | Registro de quién hizo qué, cuándo y en qué laboratorio. |
| Cuatro ojos | Regla que obliga a que una acción la apruebe una persona distinta de quien la inició. |
| Permiso protegido | El permiso de administrar los accesos del laboratorio. Se da persona por persona, nunca por rol (GEN-020). |
| Orden de trabajo | El encargo de un cliente al laboratorio para fabricar un trabajo dental, con sus datos, archivos, estado y costo. |
| Odontograma | El esquema de los dientes donde se marca en qué piezas va el trabajo. |
| Prueba (try-in) | Una entrega intermedia del trabajo para probarlo en el paciente antes de terminarlo. |
| Estación | Cada etapa del proceso de producción del laboratorio por la que pasa un trabajo. |
| Segundo factor | Una comprobación adicional a la contraseña (por ejemplo, un código de una aplicación) para confirmar la identidad. |
| Reconfirmación | Volver a pedir la contraseña o el segundo factor antes de una acción crítica, aunque la sesión esté abierta (GEN-039). |
| Invitación | Enlace personal de un solo uso, que vence, con el que una persona activa su cuenta (GEN-031). |
| Migración | El paso de los laboratorios, usuarios y datos de Web-LABDEN a LABDEN 2.0 (sección 6). |
| Staging | El ambiente de prueba, igual a producción pero sin clientes reales, donde se prueba cada ola antes de publicarla. |
| Ola | Un grupo de módulos que se construye y publica junto (sección 5). |

## 3. Clientes, roles y permisos

### 3.1 Modelo de clientes

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-001 | LABDEN 2.0 es **un solo sistema para muchos laboratorios** (multi-cliente). Cada laboratorio es un cliente. No hay instalaciones dedicadas por laboratorio ni modo híbrido. | David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-002 | Todo dato de negocio pertenece a **exactamente un laboratorio**. | WL MIN-TEN-010; LID MIN-TEN-006 | Por validar |
| GEN-003 | El laboratorio de cada petición lo fija el servidor a partir de la sesión de quien la hace. **Nunca** sale de lo que manda el navegador (cuerpo, dirección ni cabeceras). | WL MIN-TEN-001; LID MIN-TEN-003; AGENTS.md §4 | Por validar |
| GEN-004 | Un recurso de otro laboratorio responde **igual que uno que no existe** («no encontrado»), en todas las pantallas y operaciones. WL responde «prohibido» en usuarios: esto lo corrige. Lo mismo vale dentro del laboratorio para los clientes: una orden de otra clínica o de otro dentista responde «no encontrado». | AGENTS.md §4; LID MIN-ROL-015; corrige WL MIN-TEN-006; David 2026-12-10 | Por validar |
| GEN-005 | El laboratorio tiene un **estado** que decide si su gente puede entrar y si puede escribir o solo leer. Qué estados hay, qué los cambia y qué mensaje ve cada usuario: **pendiente, lo define la SPEC de LAB** (y la de SUS en lo que le toque). | WL MIN-TEN-012, MIN-TEN-015 | Pendiente (SPEC de LAB) |
| GEN-006 | Un dentista (independiente o de clínica) tiene **una sola cuenta** y puede trabajar con **varios laboratorios**. La cuenta de la persona está separada de su **relación con cada laboratorio**: cada relación es un dato de ese laboratorio. Al elegir con qué laboratorio trabaja, el servidor le abre **una sesión nueva para ese laboratorio** (GEN-102); la sesión no cambia sola. **Un laboratorio no se entera** de que el dentista trabaja con otro: por ejemplo, al invitar a un dentista, la respuesta es **la misma exista o no ya su cuenta** en el sistema. La pantalla para cambiar de laboratorio va en una ola posterior; el modelo nace así desde la primera. | David 2026-12-10 (P-SPEC-01); WL D3; LID R3 | Decidido por David; por validar en el borrador |
| GEN-007 | Un laboratorio tiene **dos tipos de cliente**: el **dentista independiente** y la **clínica**, que tiene su propio personal (GEN-024 a GEN-029). Se construye en una **ola posterior** (módulo CLN). Si un laboratorio permite que sus dentistas independientes usen el portal es **configuración del laboratorio sin valor de fábrica**. Lo propio de LID (clínicas concretas, descuentos) no entra. | David 2026-12-10 (P-SPEC-02); LID MIN-ROL-014 a MIN-ROL-019 (versión genérica) | Decidido por David; por validar en el borrador |
| GEN-008 | Un laboratorio nuevo nace **por invitación del operador de la plataforma**: el operador crea el laboratorio y le manda a su dueño una invitación de un solo uso (GEN-031) para que termine el alta. **No hay registro abierto en la web**; si David lo decide, llega en la etapa «después» (sección 5), no junto con SUS. Los laboratorios que vienen de WL **no** nacen así sino por la migración (sección 6), y sus dueños reciben una invitación para activar su cuenta en 2.0. | David 2026-12-10 (P-SPEC-03); WL MIN-AUT-008 (registro abierto: no se hereda) | Decidido por David; por validar en el borrador |

### 3.2 Tipos de usuario y permisos

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-010 | Tipos de usuario: **operador de la plataforma**, **personal del laboratorio** y **usuarios de los clientes del laboratorio**. Estos últimos son el dentista independiente y, dentro de una clínica, el administrador de clínica, el dentista de clínica y el personal de clínica (GEN-007). | WL MIN-ROL-001; LID MIN-ROL-014; David 2026-12-10 | Por validar |
| GEN-011 | El operador de la plataforma **no pertenece a ningún laboratorio**. Solo ve datos de un laboratorio en modo acompañamiento (GEN-110). Fuera de ese modo ve **únicamente**: los datos de cuenta de cada laboratorio (nombre, estado, plan y contacto del dueño), **cifras agregadas** sin datos de pacientes ni de los clientes del laboratorio, y la bitácora técnica. **Excepción:** durante un rescate (GEN-051) ve además quiénes son los titulares del permiso protegido y los contactos registrados del laboratorio, solo lo necesario para avisarles. | David 2026-12-10; corrige WL MIN-TEN-003 y R12 | Decidido por David; por validar en el borrador |
| GEN-012 | Lo que puede hacer el personal del laboratorio se define con **permisos finos**, uno por acción. Los **roles** son grupos de permisos que cada laboratorio **crea y edita**. | LID MIN-ROL-001; WL MIN-ROL-002, MIN-ROL-003 | Por validar |
| GEN-013 | Cada laboratorio nuevo arranca con **7 roles de partida editables**, tomados de los perfiles de WL: Administrador, Gerente, Producción, Ver finanzas, Recepción, Recepción y aprobación, y Contabilidad. Lo que trae cada uno parte de la tabla de WL (informe transversal de WL, §7.2.1), con dos ajustes: (a) **Administrador** trae todo **menos** el permiso protegido de GEN-020; (b) lo que en WL era «gestionar el equipo» se parte en dos: lo que es administrar accesos (GEN-020) sale de los roles, y lo demás se queda (GEN-009). Los roles de los módulos que no están en WL (calidad, almacén, logística, nómina…) los propone **la SPEC de cada módulo**. | David 2026-12-10 (P-SPEC-04); WL MIN-ROL-002 a MIN-ROL-004; LID MIN-ROL-011 (mecanismo de roles editables) | Decidido por David; por validar en el borrador |
| GEN-014 | Los permisos se consultan en el servidor **en cada petición**. Un cambio de permisos vale desde la siguiente petición. Quitar acceso, cambiar el estado de una persona o cambiar su contraseña **cierra sus sesiones abiertas**. | WL MIN-ROL-005, MIN-ROL-012, MIN-AUT-020; LID MIN-ROL-002, MIN-ROL-008 | Por validar |
| GEN-015 | Toda operación declara qué permiso exige o si es pública. La que no lo declare se **niega** («prohibido por omisión»). | LID MIN-ROL-003 | Por validar |
| GEN-016 | Orden de las respuestas: sin sesión, «inicia sesión»; sin permiso, «prohibido», sin revelar si el recurso existe; recurso ajeno o inexistente, «no encontrado». | LID MIN-ROL-004 | Por validar |
| GEN-017 | **El dinero es un permiso aparte.** Ver importes, ver saldos, registrar o borrar pagos y ver costos o nómina son permisos distintos. Quien no los tiene no ve las cifras. | LID MIN-ROL-012; WL MIN-ROL-014, MIN-ROL-015 | Por validar |
| GEN-018 | **Nadie otorga lo que no tiene:** nadie puede dar a otro un permiso que él mismo no tenga. **Excepciones:** el rescate del permiso protegido por el operador de la plataforma (GEN-051); y, para los permisos que agrega un módulo después, la alta automática en el rol Administrador (ACC-044; David, 2026-12-11, D-ACC-23) y la aceptación de su sugerencia por un titular del permiso protegido que no lo tenga (David, 2026-12-12, D-ACC-27), que vale solo si nadie con relación activa en el laboratorio ya tiene ese permiso (David, 2026-12-12, D-ACC-29). No se construye hasta que un módulo agregue el primer permiso. | WL MIN-ROL-008 (LID no lo tiene, su duda 6) | Por validar |
| GEN-019 | Nadie puede cambiar **sus propios** roles, permisos ni estado. **Excepción:** el **único** titular del permiso protegido puede aceptar la sugerencia de un permiso nuevo para un rol del que es miembro (ACC-044; David, 2026-12-12, D-ACC-27, punto 3). Que valga solo para el único titular es lectura del agente, confirmada por David el 2026-12-12. D-ACC-27 (5) pide anotar la excepción en GEN-018; anotarla también aquí es nota del agente, para que la regla no se lea sin su excepción. No vale si el laboratorio tuvo más de un titular en los últimos 90 días, contando también a los suspendidos, y se avisa a cualquier titular suspendido o retirado (David, 2026-12-12, D-ACC-28; los 90 días se cuentan hacia atrás desde el momento de aceptar, y el aviso sale cuando la ventana rechaza un intento: es mínimo, sin detalles del laboratorio, y el rechazo queda en la bitácora; lecturas del agente confirmadas por David el 2026-12-12, en esa fila de SPEC-ACCESO). No se construye hasta que un módulo agregue el primer permiso. | LID MIN-ROL-007 | Por validar |
| GEN-020 | Administrar los accesos del laboratorio es un **permiso protegido**: se da persona por persona, nunca a través de un rol. Un laboratorio no puede quedarse sin nadie que lo tenga. Lo que incluye está en GEN-052. **Quién lo da y quién lo quita:** (a) el dueño lo recibe al activar su invitación, tanto en un laboratorio nuevo (GEN-008) como en uno migrado (GEN-201); (b) después, solo alguien que ya lo tenga se lo da a otra persona, con reconfirmación (GEN-039); (c) lo quita otro titular, nunca uno mismo (GEN-019), y nunca se le puede quitar al último; (d) **rescate**, cuando el dueño perdió el acceso: ver GEN-051. | LID MIN-ROL-006, duda 5; separación sacada de WL MIN-ROL-007 a MIN-ROL-009 y MIN-ROL-012; David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-051 | **Rescate del permiso protegido.** Es la única intervención del operador de la plataforma sobre ese permiso. Solo puede restituirlo después de **verificar la identidad del dueño por un medio distinto de la cuenta perdida**. El cambio **no surte efecto de inmediato**: queda en espera **72 horas**, en las que se avisa a los demás titulares del laboratorio, y cualquiera de ellos puede **frenarlo**. Si el laboratorio **no tiene otros titulares**, el aviso va al **correo y al teléfono de contacto registrados del laboratorio**, que deben ser distintos de la cuenta perdida, y cualquiera de esos contactos puede frenarlo. Todo queda en la bitácora y el laboratorio se entera (como en GEN-111). | David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-052 | **Qué incluye el permiso protegido.** Es una propuesta del borrador, no una decisión: invitar personal interno y elegir sus roles; dar o quitar roles y permisos; crear, editar o borrar roles; suspender, reactivar o dar de baja a una persona del laboratorio; mandar a otra persona el enlace de recuperación de su contraseña o reiniciar su segundo factor (GEN-040, GEN-038); cerrar las sesiones de una persona en su laboratorio (ACC-057, decidido por David el 2026-12-11); y cambiar los contactos de rescate o el límite de sesión del laboratorio (con GEN-039). Cada acción sobre otra persona pide la confirmación de GEN-039. | Propuesta nueva, sacada de WL MIN-ROL-007 a MIN-ROL-009 y MIN-ROL-012 (David pidió separar lo que es administrar accesos); SPEC de LAB, D-LAB-3 (David, 2026-12-10) | Por validar |
| GEN-009 | **Lo que queda de «gestionar el equipo» de WL fuera del permiso protegido.** Es una propuesta del borrador, no una decisión: ver la lista del equipo y editar sus datos de trabajo que no dan acceso (nombre, contacto, asignaciones). Lo traen los roles Administrador y Gerente. | Propuesta nueva, sacada de WL MIN-ROL-007 y MIN-ROL-012 | Por validar |
| GEN-021 | **Cuatro ojos:** el sistema permite exigir que ciertas acciones las apruebe una persona distinta de quien las inició. Desactivar esa regla exige un permiso propio y queda en la bitácora. Qué acciones la llevan y si viene activa: lo dice la SPEC de cada módulo, como **configuración sin valor de fábrica**. | LID MIN-ROL-013 (solo el mecanismo) | Por validar |
| GEN-022 | Los usuarios de los clientes del laboratorio solo ven las órdenes y los pagos que les tocan según GEN-024 a GEN-028, **nunca** las notas internas del laboratorio. | WL MIN-TEN-007, MIN-ROL-014; LID MIN-ROL-015, MIN-ROL-016; David 2026-12-10 | Por validar |
| GEN-023 | Las cuentas de los procesos automáticos del sistema **nunca pueden iniciar sesión** ni tener permisos de persona. | LID MIN-AUT-016 | Por validar |
| GEN-024 | El **dentista independiente** ve sus propias órdenes y sus importes. | David 2026-12-10; LID MIN-ROL-015, MIN-ROL-016 | Por validar |
| GEN-025 | El **administrador de clínica** ve todas las órdenes de su clínica y sus importes. *(Ola posterior, módulo CLN.)* | David 2026-12-10; LID MIN-ROL-015, MIN-ROL-016 | Por validar |
| GEN-026 | El **dentista de clínica** ve solo las órdenes que él pidió. *(Ola posterior, módulo CLN.)* | David 2026-12-10; LID MIN-ROL-015 | Por validar |
| GEN-027 | El **personal de clínica** (asistentes) ve las órdenes de su clínica que correspondan a los dentistas o sucursales que tenga asignados. *(Ola posterior, módulo CLN.)* | David 2026-12-10; LID MIN-ROL-015 | Por validar |
| GEN-028 | Cada clínica decide con una casilla si sus dentistas y su personal **ven los precios**. Es configuración **sin valor de fábrica**. *(Ola posterior, módulo CLN.)* | David 2026-12-10; LID MIN-ROL-016 | Por validar |
| GEN-050 | **Gestionar clientes del portal** es un permiso aparte, **no protegido**, que puede venir en el rol Recepción. Sirve para invitar dentistas y aprobar las solicitudes de alta de usuarios de clínica (GEN-029). Cada invitación y cada aprobación quedan en la bitácora. | David 2026-12-10 (P-SPEC-10); WL MIN-ROL-007 (en WL lo hace también Recepción) | Decidido por David; por validar en el borrador |
| GEN-029 | El administrador de clínica solo puede **solicitar** el alta de un usuario de su clínica, y **la aprueba el laboratorio**. Los usuarios del portal **nunca** reciben permisos internos del laboratorio. *(Ola posterior, módulo CLN.)* | David 2026-12-10; LID MIN-ROL-019 | Por validar |

### 3.3 Inicio de sesión y sesiones

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-030 | Cada persona entra con **su propia cuenta**, nunca compartida. Si las cuentas son propias del sistema o de un proveedor externo de identidad es decisión técnica: va al ADR-T2. | WL MIN-AUT-001; LID MIN-AUT-001 | Por validar |
| GEN-031 | Entran por una **invitación de un solo uso que vence**: el personal del laboratorio, los dentistas, los usuarios de clínica (después de que el laboratorio apruebe la solicitud, GEN-029), el dueño de un laboratorio nuevo (GEN-008) y los dueños de los laboratorios migrados de WL, que la usan para activar su cuenta (sección 6). La invitación vence a las **72 horas**. LID usa el mismo plazo, pero aquí no se hereda de él: lo decidió David. | LID MIN-AUT-014, MIN-AUT-015; David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-032 | Un intento fallido de inicio de sesión **no revela si la cuenta existe**. Recuperar la contraseña responde siempre el mismo mensaje. | WL MIN-AUT-003, MIN-AUT-013; corrige WL R10 | Por validar |
| GEN-033 | El sistema **frena los intentos repetidos** de forma que un tercero **no pueda dejar fuera** al dueño de la cuenta. **(a) Por cuenta:** después de **5 intentos fallidos seguidos** sobre un mismo identificador, cada nuevo intento que se evalúa espera más que el anterior, hasta un **máximo de 15 minutos**, **sin bloqueo total**. Durante la espera **no se evalúa ningún intento**, ni siquiera con la contraseña correcta. La espera se reinicia al entrar bien o al recuperar la cuenta por enlace (GEN-036), que siempre está disponible; los intentos que llegan durante la espera **no la alargan**. **(b) Por origen:** como máximo **60 intentos fallidos cada 15 minutos** desde un mismo origen. El **origen** es la dirección real de quien se conecta, según la infraestructura de confianza; **nunca** un dato que manda el navegador. Al superar el tope, ese origen **solo baja el ritmo** de intentos: una contraseña correcta **sí entra**, salvo que la cuenta esté en su propia espera (a). El mismo tope por origen se aplica, **con contadores separados por acción**, a pedir enlaces de recuperación (GEN-036) y a usar invitaciones (GEN-031); en la recuperación limita **cuántos correos se envían**, no el uso de un enlace ya recibido. Además, **por cuenta** se envía como máximo **1 enlace de recuperación cada 5 minutos**, con la misma respuesta exista o no la cuenta. **(c) Sin revelar cuentas (GEN-032):** el freno se aplica igual exista o no la cuenta, y la respuesta durante la espera o al superar el tope es **idéntica** en los dos casos (mismo código, mismo contenido y tiempo parecido). Cómo se implementa (qué intermediario es de confianza, contadores, direcciones IPv6): ADR-T2. | David 2026-12-10; corrige WL R4 | Decidido por David; por validar en el borrador |
| GEN-034 | Hay una **sola regla de contraseña** para todos y para el alta, el cambio y la recuperación: **mínimo 15 caracteres**; se aceptan frases y largos de **al menos 64 caracteres**; **no** se exigen mayúsculas, números ni símbolos; se **rechazan** las contraseñas comunes, las que ya aparecen en filtraciones conocidas y las que contienen palabras del contexto (la lista completa está en ADR-0008 sección 8: «labden», «laboratorio» y «dental», el correo de la persona o su parte antes de la arroba, y el nombre del laboratorio en el que se registra; decidido por David el 2026-12-11, D-0008-4); **no** se obliga a cambiarla cada cierto tiempo. Sigue NIST SP 800-63B rev. 4, que exige mínimo 15 caracteres cuando la contraseña es el único factor (8 solo si va con segundo factor); aquí se usa 15 para todos. WL acepta desde 6 caracteres. | David 2026-12-10 (P-SPEC-05); NIST SP 800-63B rev. 4; corrige WL R5 | Decidido por David; por validar en el borrador |
| GEN-035 | Las contraseñas se guardan solo con un método fuerte y nunca se pueden leer. Desde la migración, **ninguna contraseña de WL queda guardada solo con el método débil** (SHA-256), y no se le pide nada al usuario para lograrlo. Cómo se logra lo fija el ADR-T4, que parte de lo que decidió David (envolverlas con el método fuerte). | David 2026-12-10 (P-SPEC-06); corrige WL R3 | Decidido por David; por validar en el borrador |
| GEN-036 | Recuperar la contraseña usa un **enlace de un solo uso que vence pronto** y solo funciona para cuentas activas. Vence a los **15 minutos** (WL usa 10). | WL MIN-AUT-013, MIN-AUT-014; corrige WL D11; David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-037 | **Ninguna sesión es eterna.** La plataforma fija un tope: la sesión se cierra tras **30 minutos sin uso** y dura **12 horas como máximo**. Cada laboratorio puede hacerlo **más estricto, nunca más laxo**. La sesión sin caducidad de LID es una decisión de ese laboratorio y no se hereda. | David 2026-12-10 (P-SPEC-07a); corrige LID R1 | Decidido por David; por validar en el borrador |
| GEN-038 | **Segundo factor obligatorio** para: el operador de la plataforma; quien tenga el permiso protegido (GEN-020); y quien tenga algún permiso que **mueva dinero o muestre datos sensibles de dinero**: registrar o borrar pagos, ver saldos de clientes, ver costos o ver nómina. **Ver el precio de una orden no lo activa.** Para los usuarios del portal es **opcional**. Cómo se implementa: ADR-T3, que evita los códigos por SMS. **Si una persona pierde su segundo factor y sus códigos de respaldo,** y lo pide desde su sesión con contraseña, lo reinicia un titular del permiso protegido del laboratorio donde lo pidió, con la confirmación de GEN-039, queda en la bitácora y se le avisa; después, la persona solo da de alta su nuevo factor tras abrir un enlace de un solo uso enviado a su correo. Si la persona es **titular del permiso protegido**, lo recupera solo por el rescate de GEN-051 (SPEC de ACC, ACC-032 a ACC-036). | David 2026-12-10 (P-SPEC-07b; ADR-0004; D9 del plan de los cimientos); corrige WL R2 e LID MIN-AUT-007 | Decidido por David; por validar en el borrador |
| GEN-039 | Las **acciones críticas** piden volver a confirmar la identidad (contraseña o segundo factor) aunque haya sesión abierta. Lista de partida, por validar: entrar en modo acompañamiento; mandar a otra persona el enlace de recuperación de su contraseña o reiniciar su segundo factor; dar o quitar el permiso protegido; crear un laboratorio; cambiar sus contactos de rescate o su límite de sesión; dar de baja, borrar o purgar un laboratorio; cambiar su estado. Además, **toda acción del permiso protegido sobre otra persona** (GEN-052) pide esta confirmación. | WL MIN-AUT-017 (existe en WL pero nada lo exige); corrige WL R2; D9 y condición A12 del plan de los cimientos; SPEC de LAB, D-LAB-1 y D-LAB-3 (David, 2026-12-10) | Por validar |
| GEN-040 | Cambiar la propia contraseña exige la actual. **Nadie fija, cambia ni conoce la contraseña de otra persona**, ni el operador de la plataforma: un titular del permiso protegido solo puede mandarle el enlace de recuperación (GEN-036) a su correo, con la confirmación de GEN-039. Motivo: una cuenta trabaja con varios laboratorios (GEN-006), y quien fijara la contraseña de otra persona podría entrar como ella en otro laboratorio. | WL MIN-ROL-011; corrige WL MIN-ROL-009 y MIN-ROL-010; D9 del plan de los cimientos (David, 2026-12-10) | Decidido por David; por validar en el borrador |
| GEN-041 | La persona puede cerrar sesión en este dispositivo o **en todos**. | WL MIN-AUT-012; LID MIN-AUT-010, MIN-AUT-011 | Por validar |
| GEN-042 | Si el sistema detecta que se reutilizó una credencial de sesión ya usada (señal de robo), **cierra todas las sesiones** de esa persona. | Propuesta nueva (lo recomendaba el modelo de amenazas de WL, MIN-SEG-008); corrige WL R6 | Por validar |
| GEN-043 | Toda operación que cambia datos desde el navegador comprueba que viene de la propia aplicación (origen y protección antifalsificación). | LID MIN-AUT-009; corrige WL R11 | Por validar |
| GEN-044 | Después de iniciar sesión, el sistema solo regresa a direcciones de la propia aplicación. | LID MIN-AUT-013 | Por validar |
| GEN-045 | Si el servicio que valida las sesiones falla, el sistema **niega el acceso** (falla cerrada), nunca lo deja pasar. | WL MIN-AUT-016, MIN-AUT-021 | Por validar |

## 4. Reglas que no se negocian

### 4.1 Separación entre laboratorios

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-100 | **La base de datos misma** impide leer o modificar datos de otro laboratorio, aunque el código olvide el filtro. El filtro en el código no basta. Cómo se logra: ADR-T1. | David 2026-12-10; LID MIN-TEN-006; corrige WL R1 | Por validar |
| GEN-101 | Cada dato guarda **su propio laboratorio**, también los que cuelgan de otro (pagos, mensajes, archivos y eventos de una orden). Ninguno depende de cruzarse con la orden para saber de quién es. | David 2026-12-10; corrige WL R8 | Por validar |
| GEN-102 | Una sesión **no puede cambiar por sí misma** el laboratorio con el que trabaja. | David 2026-12-10; corrige LID R2 | Por validar |
| GEN-103 | Ni la aplicación ni nadie que logre ejecutar algo a través de ella puede **saltarse la separación** entre laboratorios ni cambiar la estructura de la base. Cómo se logra (cuentas de base, privilegios): ADR-T1. | LID MIN-TEN-007, MIN-TEN-009; AGENTS.md §4 | Por validar |
| GEN-104 | Cada operación nueva con datos de un laboratorio tiene una **prueba que demuestra que otro laboratorio recibe «no encontrado»**. | AGENTS.md §4 | Por validar |
| GEN-105 | Un enlace que da acceso **sin sesión** (por ejemplo, la descarga de la exportación de un laboratorio) se puede revocar, deja rastro de cada uso y deja de servir al cerrar sesión en todos lados o cambiar la contraseña. | Propuesta nueva; corrige WL R13 | Por validar |
| GEN-106 | Ese enlace vence a las **24 horas**. | David 2026-12-10 | Decidido por David; por validar en el borrador |

### 4.2 Operador de la plataforma

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-110 | **Modo acompañamiento:** el operador solo entra a ver datos de un laboratorio en este modo, que es de **solo lectura**, dura un **tiempo limitado**, exige la confirmación de GEN-039 y deja en la bitácora el inicio, el fin y **cada consulta**. Dura **15 minutos** y se puede **renovar**; cada renovación exige otra vez la confirmación de GEN-039, queda en la bitácora y vuelve a avisar al laboratorio (GEN-111); si el aviso a quien administra los accesos no se puede entregar, la renovación **sigue**, porque la bitácora ya la registró. No hay tope fijo de renovaciones, pero el modo **nunca dura más que la sesión** del operador (GEN-037, 12 horas como máximo). El vencimiento se comprueba **en cada consulta**. El modo vale para **un solo laboratorio**. Si la bitácora no puede guardar el inicio, una consulta o una renovación, **se niega** esa entrada, consulta o renovación. La única escritura del operador sobre un laboratorio es el rescate de GEN-051, que no pasa por este modo. | WL MIN-TEN-014; David 2026-12-10; corrige WL R7 y R12 | Decidido por David; por validar en el borrador |
| GEN-111 | El laboratorio **siempre se entera** de que el operador entró en modo acompañamiento, también **en cada renovación** (GEN-110): queda un aviso en **su bitácora** y le llega a quien administra sus accesos (GEN-020). | David 2026-12-10 (P-SPEC-08); WL tabla de discrepancias, fila 7 | Decidido por David; por validar en el borrador |

### 4.3 Bitácora

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-120 | Toda acción de **seguridad** (entradas, cambios de permisos, de estado o de contraseña) y de **dinero** queda en la bitácora: quién, qué, cuándo y en qué laboratorio. | WL MIN-TEN-014 (bitácora de auditoría); LID MIN-ROL-008, MIN-AUT-015 | Por validar |
| GEN-121 | La bitácora **no se puede editar ni borrar** desde la aplicación. | Propuesta nueva | Por validar |
| GEN-122 | En las acciones críticas (GEN-039 y movimientos de dinero), si la bitácora no se puede guardar, la acción **no se hace**. WL hoy sigue adelante aunque falle. | Propuesta nueva; corrige WL R7 | Por validar |

### 4.4 Datos personales y de salud

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-130 | No hay datos personales (nombres, correos, direcciones IP junto a una persona, datos de pacientes) en registros técnicos, direcciones web, mensajes de error ni analítica. | AGENTS.md §4; corrige WL R9 e LID R5 | Por validar |
| GEN-131 | Los datos de pacientes que viajan con una orden (identificación, odontograma, archivos clínicos) se tratan como **datos sensibles de salud**. Las obligaciones legales concretas (aviso de privacidad, plazos de conservación, derechos del paciente): **pendiente**, hasta que David decida consultarlas con un asesor legal; no las fija esta SPEC. | Propuesta nueva | Por validar / obligaciones pendientes |
| GEN-132 | Toda conexión entre partes del sistema va **cifrada y verificada**. No existe opción para desactivarlo fuera del desarrollo local. | AGENTS.md §4; corrige LID R4 | Por validar |
| GEN-133 | Las respuestas del sistema llevan las protecciones estándar del navegador: no guardar en caché datos privados, no incrustarse en otros sitios y una política de contenido. Qué permite esa política: **pendiente**, la fija el ADR-T6. | LID MIN-AUT-019 | Por validar / política pendiente (ADR) |

### 4.5 Dinero

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-140 | Los importes **nunca** se guardan ni se calculan con números de coma flotante. Los importes los decide el servidor, nunca el navegador. | AGENTS.md §4; estilo.md regla 6 | Por validar |
| GEN-141 | Ver o mover dinero exige permiso propio (GEN-017). | LID MIN-ROL-012 | Por validar |

### 4.6 Secretos

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-150 | Los secretos (claves, contraseñas de servicios) nunca se guardan en el repositorio ni en el código. Entran por la configuración del servidor, y el sistema **no arranca** si falta uno o es débil. | AGENTS.md §4; WL MIN-AUT-007, MIN-SEG-009 | Por validar |

### 4.7 Borrado

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-160 | Borrar o purgar los datos de un laboratorio exige la confirmación de GEN-039 y queda en la bitácora. Plazos de gracia y de conservación: **pendiente, los define la SPEC de LAB**. | WL MIN-TEN-016 (ciclo de prueba y purga); propuesta nueva | Por validar / plazos pendientes (SPEC de LAB) |

### 4.8 Respaldo y recuperación

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-170 | Si hay que restaurar, se pierden como máximo **15 minutos** de datos, y el sistema completo vuelve a funcionar en **4 horas** como máximo. | David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-171 | Se puede **restaurar un solo laboratorio sin afectar a los demás**. | David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-172 | Los respaldos van **cifrados** y se guardan **aparte del sistema principal**. | David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-173 | **Cada día** se revisa de forma automática que cada respaldo se hizo bien, y **se avisa si falla**. Además, **una vez al mes** se hace una **prueba real de restauración** en un ambiente aislado, alternando entre restaurar todo y restaurar un solo laboratorio. Cada prueba queda registrada con su resultado y su duración. Los archivos (SPEC de ARC) entran en GEN-170 a GEN-173, también en la restauración de un solo laboratorio de GEN-171 (D-ARC-12, David 2026-12-14). | David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-175 | **Antes de migrar a los clientes de WL** se hace una prueba completa de respaldo y restauración, y su resultado se registra. | David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-174 | Si el proveedor que se elija (ADR-T5) no puede cumplir GEN-170 a GEN-173 o GEN-175, **se detiene y se le consulta a David**. No se rebaja el requisito en silencio. | David 2026-12-10 | Decidido por David; por validar en el borrador |

### 4.9 Decisiones técnicas que van a ADR (no se deciden aquí)

Estos ADR **todavía no existen**. Se proponen en su propio PR, con su auditoría. La SPEC solo fija el resultado que
deben lograr.

| ADR | Decide | Cumple | Ideas de las fuentes (no son decisión) |
|---|---|---|---|
| ADR-T1 | Cómo separa la base a los laboratorios | GEN-100 a GEN-103 | Seguridad por filas forzada también para el dueño de las tablas; dueño de las tablas distinto de la cuenta de la aplicación; laboratorio fijado por conexión y no modificable desde la sesión (LID MIN-TEN-004 a MIN-TEN-008, R2) |
| ADR-T2 | Cuentas propias o proveedor externo de identidad; además, cómo se implementa el freno de GEN-033 (intermediario de confianza, contadores, IPv6, cuánto baja el ritmo al superar el tope por origen, si los intentos rechazados por la espera de la cuenta cuentan para el tope por origen, y que pedir enlaces repetidos no reinicie la ventana de 5 minutos) | GEN-030 a GEN-045 | WL: cuentas propias. LID: proveedor externo con protecciones modernas (MIN-AUT-001 a MIN-AUT-003) |
| ADR-T3 | Cómo se implementa el segundo factor y la reconfirmación | GEN-038, GEN-039 | Ninguna fuente lo tiene funcionando. Condición de David (2026-12-10): **evitar los códigos por SMS** |
| ADR-T4 | Cómo se guardan contraseñas y sesiones | GEN-035, GEN-037, GEN-042, GEN-203 | WL MIN-AUT-005, MIN-AUT-015; LID MIN-AUT-005. Decisión de David (2026-12-10): las contraseñas débiles de WL se **envuelven con el método fuerte** desde la migración |
| ADR-T5 | Proveedor de base de datos y de respaldo | GEN-170 a GEN-175 | Si el proveedor no puede cumplir esos requisitos, se le consulta a David (GEN-174) |
| ADR-T6 | Aplicación web: política de contenido y protecciones del navegador | GEN-133 | LID MIN-AUT-019 |
| ADR del almacenamiento | Proveedor del almacén de archivos y forma de subir modelos de hasta 80 MiB (D-ARC-02, D-ARC-06) | ARC-004 a ARC-006, ARC-013 (y ARC-030 si la subida es directa) | Se escribe antes de construir ARC, con el dato del carril D (SPEC de ARC, PR #48) |

## 5. Módulos
Olas decididas por David el 2026-12-10. El estado de cada SPEC está en la tabla.

- **Ola 1a, núcleo.** Se prueba en staging con un laboratorio de prueba, **sin clientes reales**.
- **Ola 1b, para migrar.** Al cerrarla se migran los clientes de WL.
- **Ola 2.** Clínicas, los módulos genéricos tomados de LID, la integración con Exocad y el asistente de soporte.
- **Después.** Sin fecha.

| Módulo | Prefijo de ID | SPEC | Depende de | Ola | Estado |
|---|---|---|---|---|---|
| General (reglas comunes) | GEN | este archivo | — | — | borrador |
| Acceso: inicio de sesión, usuarios, roles y permisos | ACC | `SPEC-ACCESO.md` | LAB | 1a (rescate en 1b) | aprobada (David, 2026-12-10) |
| Laboratorio: configuración, alta, baja y exportación | LAB | `SPEC-LABORATORIO.md` | — | 1a (baja, exportación y estados en 1b) | aprobada (David, 2026-12-10) |
| Auditoría y bitácora | AUD | `SPEC-AUDITORIA.md` | ACC, LAB | 1a (consulta del operador en 1b) | aprobada (David, 2026-12-10) |
| Notificaciones | NOT | `SPEC-NOTIFICACIONES.md` | ACC, LAB, AUD | 1a | aprobada (David, 2026-12-14) |
| Archivos | ARC | `SPEC-ARCHIVOS.md` | LAB, ACC, AUD | 1a | aprobada (David, 2026-12-14) |
| Clientes del laboratorio (dentistas, crédito, condiciones) | CLI | `SPEC-CLIENTES.md` | LAB, ACC | 1a (plazo de pago: ola 1b; importación: no por ahora) | aprobada (David, 2026-12-14) |
| Catálogo y precios | CAT | `SPEC-CATALOGO.md` | LAB, CLI | 1a | aprobada (David, 2026-12-15) |
| Órdenes de trabajo | ORD | `SPEC-ORDENES.md` | CLI, CAT, ARC | 1a | aprobada la 1.0 (David, 2026-12-15); la 1.1 deja una lectura por confirmar |
| Mensajes de la orden | MEN | `SPEC-MENSAJES.md` | ORD, NOT | 1a | por escribir |
| Portal de los clientes (dentista independiente) | POR | `SPEC-PORTAL.md` | ACC, ORD | 1a | por escribir |
| Producción por estaciones | PRO | `SPEC-PRODUCCION.md` | ORD | 1b | por escribir |
| Cuentas por cobrar y caja | COB | `SPEC-COBRANZA.md` | ORD, CLI | 1b | por escribir |
| Reportes e indicadores | REP | `SPEC-REPORTES.md` | ORD, PRO, COB | 1b | por escribir |
| Administración de la plataforma | ADM | `SPEC-ADMINISTRACION.md` | ACC, LAB, AUD | 1b | por escribir |
| Suscripción y cobro del servicio (Stripe) | SUS | `SPEC-SUSCRIPCION.md` | LAB | 1b (los clientes de WL pagan con Stripe; David, P-SPEC-11) | por escribir |
| Migración de clientes de Web-LABDEN | MIG | `SPEC-MIGRACION.md` | todos los de 1a y 1b | 1b | por escribir |
| Clínicas y su personal | CLN | `SPEC-CLINICAS.md` | CLI, POR, ACC | 2 | por escribir |
| Calidad y cuarentena | CAL | `SPEC-CALIDAD.md` | PRO, INV | 2 | por escribir |
| Inventarios y compras | INV | `SPEC-INVENTARIOS.md` | CAT, PAG | 2 | por escribir |
| Cuentas por pagar | PAG | `SPEC-PAGOS.md` | LAB | 2 | por escribir |
| Destajo y nómina | DES | `SPEC-DESTAJO.md` | PRO, ACC | 2 | por escribir |
| Logística y entregas | LOG | `SPEC-LOGISTICA.md` | ORD, COB | 2 | por escribir |
| Equipos y mantenimiento | EQU | `SPEC-EQUIPOS.md` | PRO | 2 | por escribir |
| Asistente de soporte | SOP | `SPEC-SOPORTE.md` | ACC | 2 (ningún cliente actual lo usa; David, P-SPEC-13) | por escribir |
| Integración Exocad | EXO | `SPEC-EXOCAD.md` | ORD, ARC | 2 (ningún cliente actual la usa; David, P-SPEC-12) | por escribir |
| Registro abierto de laboratorios | (en LAB y SUS) | — | LAB, SUS | después (GEN-008) | — |
| Facturación electrónica (CFDI) | FAC | `SPEC-FACTURACION.md` | COB, CLI | **pendiente: decide David** | por escribir |

## 6. Migración desde otros sistemas

El detalle irá en `SPEC-MIGRACION.md` (prefijo MIG). Por ahora quedan anotadas las decisiones que ya tomó David; lo
demás (qué datos se migran, qué se transforma, qué se descarta y cómo se comprueba que nada se perdió) está pendiente.

| ID | Requisito | Fuente | Estado |
|---|---|---|---|
| GEN-200 | Los laboratorios de WL nacen en 2.0 **por la migración**, no por invitación (GEN-008). | David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-201 | El dueño de cada laboratorio migrado recibe una **invitación para activar su cuenta** en 2.0 (GEN-031). Al activarla le aplican el **segundo factor** (GEN-038) y la **regla de contraseña nueva** (GEN-034). | David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-202 | Quien hoy tiene el permiso `lab_admin` en WL recibe en 2.0 el rol Administrador **y además, de forma individual, el permiso protegido de administrar accesos** (GEN-020), para que no pierda nada de lo que hoy puede hacer. | David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-203 | Al terminar la migración, ninguna contraseña de WL queda guardada solo con el método débil, y ningún usuario tuvo que cambiarla para eso (GEN-035). Salvedad: las cuentas que no entren en 90 días (GEN-205). | David 2026-12-10 | Decidido por David; por validar en el borrador |
| GEN-204 | Quien hoy tiene `manage_team` (Gerente) en WL recibe el rol Gerente **sin** el permiso protegido: **pierde la facultad de dar permisos**. El Administrador se lo puede dar a mano después. Esto **se avisa en la comunicación de la migración**. | David 2026-12-10 (P-SPEC-09) | Decidido por David; por validar en el borrador |
| GEN-205 | **Plazo para la contraseña heredada de WL:** durante **90 días desde la migración de su laboratorio**, una cuenta de WL entra con su contraseña de siempre; al entrar bien, se guarda con el método nuevo (GEN-035, ADR-0005). Pasado el plazo, la contraseña heredada deja de servir y la cuenta que no haya entrado debe **restablecerla** con el enlace de GEN-036. Para esas cuentas es una excepción a «ningún usuario tuvo que cambiarla» de GEN-203. Condiciones técnicas (`revisor-seguridad`, 2026-12-12): la fecha de migración es un dato del laboratorio y el servidor impone el plazo; al vencer, la credencial heredada se **borra**, no solo se ignora; la cuenta vencida responde igual que una contraseña equivocada (GEN-032); y mientras dure el plazo, entrar con una cuenta heredada tarda lo mismo que con una nueva o inexistente. Si el plazo cubre también las contraseñas de WL envueltas desde SHA-256, lo fija la SPEC de MIG. | David 2026-12-12 (ADR-0008, OK a `bcryptjs`) | Decidido por David |

## 7. Pendientes

Preguntas para David abiertas en la sesión del 2026-12-10. David es el dueño del producto LABDEN 2.0: las preguntas
P-SPEC-NN y los puntos «Decide David» los contesta él y **no** llevan fila en `docs/PREGUNTAS-CLIENTE.md`. Solo se abre
una fila ahí cuando David dice que una pregunta va al cliente.

| ID | Tema | Requisitos que bloquea |
|---|---|---|
| ADR-T6 | Qué permite la política de contenido del navegador | GEN-133 |
| Decide David | Si se consulta a un asesor legal sobre los datos de pacientes | GEN-131 |
| Decide David | Facturación electrónica (CFDI) | Sección 5 (FAC) |
| SPEC de LAB | Estados del laboratorio; plazos de gracia, purga y conservación | GEN-005, GEN-160 |
| SPEC de MIG | Qué datos se migran, qué se transforma, qué se descarta y cómo se comprueba | Sección 6 |
| Hueco de SPEC (David, 2026-12-12) | Cómo lee el operador un módulo en modo acompañamiento: con qué permiso o por qué vía. Hoy `tiene_permiso` exige modo normal, así que toda ruta con permiso responde «prohibido» en acompañamiento (plan de P4, prueba 5, provisional). La bitácora ya está resuelta (D-P3-3) | GEN-110, GEN-011 |

Resueltas el 2026-12-10: P-SPEC-01 (GEN-006), P-SPEC-02 (GEN-007 y GEN-024 a GEN-029), P-SPEC-03 (GEN-008),
P-SPEC-04 (GEN-013), P-SPEC-05 (GEN-034), P-SPEC-06 (GEN-035), P-SPEC-07 (GEN-037, GEN-038), P-SPEC-08 (GEN-111),
P-SPEC-09 (GEN-204), P-SPEC-10 (GEN-050), P-SPEC-11 (SUS en 1b), P-SPEC-12 (EXO en la ola 2), P-SPEC-13 (SOP en la
ola 2), la frecuencia de las pruebas de respaldo (GEN-173, GEN-175), el freno de intentos (GEN-033: tope por origen, qué
cuenta como origen, espera máxima, contadores por acción y límite de enlaces de recuperación) y el modo acompañamiento (GEN-110, GEN-111: duración y renovaciones). También: plazos
(GEN-031, GEN-036, GEN-105), qué ve el operador
(GEN-011), el permiso protegido (GEN-020, GEN-051), el respaldo (GEN-170 a GEN-174) y las olas (sección 5).

Fuera de esta SPEC: `AGENTS.md` §0 («Clientes y aislamiento») ya dice el modelo multi-cliente (GEN-001), desde el
2026-12-10. El nombre de la columna que separa a los clientes lo decide el ADR-T1.
