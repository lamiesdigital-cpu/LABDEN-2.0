# Guion 4 — Personal, invitaciones y roles

- **Estado:** borrador. Lleva aplicadas las respuestas de David del 2026-12-14 al paquete P-PAN (tabla del `README.md`).
  Los textos exactos de los mensajes (`M-…`) **no están aprobados**: David los ve en el prototipo.
- **Fecha:** 2026-12-13; respuestas aplicadas el 2026-12-14 · **Convenciones:** `README.md` de esta carpeta.
- **Para qué sirve:** que el laboratorio vea a su gente, la invite, decida qué puede hacer cada quien y le corte el
  acceso cuando haga falta.
- **SPEC que cubre:** GEN-006, GEN-009, GEN-012 a GEN-020, GEN-031, GEN-038 a GEN-040, GEN-050, GEN-052, GEN-120,
  GEN-122; ACC-002, ACC-003, ACC-032 a ACC-034, ACC-040 a ACC-061, ACC-070 a ACC-073, ACC-080; AUD-021; ADR-0008 2.8.

## Quién ve qué

En este guion, **«quien administra los accesos»** es la persona que tiene el **permiso protegido** (GEN-020). Ese
permiso se da persona por persona, nunca por un rol, y exige segundo factor (GEN-038).

| Quién | Qué ve y hace | Regla |
|---|---|---|
| Quien administra los accesos | Todo lo de las secciones 4.1 a 4.6. **Cada acción suya pide reconfirmar** | ACC-R02, GEN-052, ACC-048 |
| Quien tiene «gestionar el equipo» (roles Administrador y Gerente de partida) | La lista del equipo **sin correos** y editar los datos de trabajo (4.1 y 4.2) | ACC-R03, ACC-060, ACC-061, ACC-044 |
| Quien tiene «gestionar clientes del portal» (Administrador, Gerente, Recepción y Recepción y aprobación de partida) | Solo los usuarios del portal y sus invitaciones (4.7). Del personal no ve nada: para él no existe | ACC-R04, ACC-070 a ACC-073 |
| Cualquier persona | Sus propios permisos (4.8) | ACC-R05 |
| El resto | Nada de este guion: ni el menú | `AGENTS.md` §6 (3) |

**Lo que nunca se muestra de otra persona:** su contraseña (nadie la conoce, ACC-040), si tiene segundo factor, su
puesto (D-ACC-9), ni con qué otros laboratorios trabaja (ACC-002).

## Reglas que cruzan todo el guion

| Regla | Qué significa en pantalla | ID |
|---|---|---|
| Nadie da lo que no tiene | Al elegir roles o permisos solo se ofrecen los que la persona misma tiene; si lo intenta por otro lado, se rechaza | GEN-018, ACC-045 |
| Nadie cambia lo suyo | En la propia fila no hay botones de roles, permiso ni estado; tampoco se puede editar un rol del que uno es miembro | GEN-019, ACC-046 |
| Siempre queda alguien que administre los accesos | No se puede quitar el permiso, suspender ni dar de baja a la última persona que lo tiene | GEN-020, ACC-047 |
| Ningún permiso se queda sin nadie | No se puede quitar un permiso a la última persona activa que lo tiene, ni quitándole el rol, ni borrando el rol, ni suspendiéndola o dándola de baja. **Excepción:** quitar a propósito un permiso de la definición de un rol sí se puede | ACC-049 |
| Si la bitácora no se puede escribir, no se hace | Se ve como el error general M-0.05 | GEN-122, ACC-048 |
| Los cambios valen de inmediato | Un cambio de permisos vale desde el siguiente clic de la persona afectada | GEN-014, ACC-042 |

---

## 4.1 El equipo (lista)

**Quién la ve:** «gestionar el equipo» o quien administra los accesos. Quien administra los accesos **la ve aunque no
tenga «gestionar el equipo»** (decidido por David, 2026-12-14, P-PAN-15). ACC-060 todavía pide ese permiso para la
lista: va en «Para la sesión principal».

| Columna | Quién la ve | Regla |
|---|---|---|
| Nombre en el laboratorio | Todos los que ven la lista | ACC-003, ACC-060 |
| Roles | Todos | ACC-060 |
| Estado: Activa, Suspendida o Dada de baja | Todos | ACC-053, ACC-060 |
| Administra los accesos (marca) | Solo quien administra los accesos | GEN-020 (lectura del agente: hace falta para aplicar ACC-047) |
| «En pausa» junto a esa marca, cuando el permiso quedó suspendido por un reinicio del segundo factor | Solo quien administra los accesos | ACC-034 (3) (lectura del agente: hace falta para saber a quién reactivar) |
| Correo de la invitación | Solo quien administra los accesos. Es el correo al que se mandó la invitación, no «el correo de la cuenta» | ACC-061 |

Arriba, para quien administra los accesos: botones «Invitar a alguien» (4.3), «Invitaciones» (4.4) y «Roles» (4.6), y
el bloque «Solicitudes de reinicio de segundo factor» si hay alguna (4.5; decidido por David, 2026-12-14, P-PAN-20).

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| — | Cargando | Filas de espera |
| M-4.01 | Vacío (no puede pasar con el dueño dentro; se dibuja por si el filtro no trae nada) | «Nadie coincide con este filtro.» |
| M-0.03 | Sin permiso | (mensaje común) |

**Decidido por David (2026-12-14, P-PAN-16):** se ven las personas **activas y suspendidas**; las **dadas de baja**
aparecen solo con un filtro; el orden es **por nombre**; **no hay buscador**. De páginas no se decidió nada: el
prototipo no las dibuja.

## 4.2 Datos de trabajo de una persona

**Quién la ve:** «gestionar el equipo».

| Campo | Obligatorio | Validación | Regla |
|---|---|---|---|
| Nombre en el laboratorio | Sí | Que no esté vacío | ACC-003: es el nombre con el que **este** laboratorio la conoce; cambiarlo aquí no cambia nada en otro laboratorio ni en su cuenta |
| Contacto de trabajo | No | Texto libre, **como máximo 120 caracteres** (decidido por David, 2026-12-14, P-PAN-17) | ACC-060 |

No hay más campos (D-ACC-9). Las asignaciones a estaciones las definen otros módulos (ACC-060).

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-4.10 | Ayuda bajo el nombre | «Es el nombre con el que tu laboratorio conoce a esta persona. No cambia su cuenta.» |
| M-4.11 | Falta el nombre | «Escribe el nombre.» |
| M-4.12 | Éxito | «Datos guardados.» |
| M-4.13 | El contacto pasa de 120 caracteres | «El contacto puede tener hasta 120 caracteres.» |

No pide reconfirmación: no da acceso (GEN-009).

## 4.3 Invitar a alguien del personal

**Quién la ve:** quien administra los accesos. **Pide reconfirmar.**

| Campo | Obligatorio | Validación | Regla |
|---|---|---|---|
| Correo | Sí | Que tenga forma de correo | ACC-050 |
| Roles | Sí, **al menos uno** (decidido por David, 2026-12-14, P-PAN-18) | Solo se ofrecen los roles cuyos permisos tiene quien invita | ACC-045 |

### Reglas

- La invitación es personal, de un solo uso y vence a las **72 horas** (GEN-031).
- **La respuesta es la misma** exista o no una cuenta con ese correo, y también si esa persona ya tiene una relación
  con el laboratorio en cualquier estado (en ese caso no se crea otra) (GEN-006, ACC-050, D-ACC-16). La pantalla no
  puede decir «ese correo ya tiene cuenta».
- La invitación de personal no puede llevar el tipo «portal», y el tipo no cambia nunca (ACC-050).
- La invitación **nunca trae el permiso de administrar los accesos**: ese se da después, en la ficha de la persona
  (4.5) (decidido por David, 2026-12-14, P-PAN-18).
- Si quien invitó pierde después el permiso, la invitación deja de poder aceptarse (D-ACC-14).

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-4.20 | Falta el correo o está incompleto | «Escribe el correo.» / «Revisa el correo: parece incompleto.» |
| M-4.21 | No eligió rol | «Elige al menos un rol.» |
| M-4.22 | Respuesta única | «Listo. Si se puede invitar a ese correo, le llegará un enlace que vence en 72 horas. Las invitaciones enviadas aparecen en "Invitaciones".» |
| M-4.23 | Intentó dar un rol con un permiso que no tiene | «No puedes dar un permiso que tú no tienes.» |

## 4.4 Invitaciones pendientes

**Quién la ve:** quien administra los accesos ve las invitaciones **de personal**. Las **del portal** las ve y las
maneja quien tiene «gestionar clientes del portal», en 4.7.

| Columna | Detalle |
|---|---|
| Correo | Al que se mandó |
| Roles | Los propuestos |
| Quién invitó | Nombre en el laboratorio |
| Vence | Fecha y hora |
| Acciones | «Reenviar» y «Revocar» |

- **Revocar** la deja sin efecto. **Reenviar** manda una nueva e invalida la anterior (ACC-052).
- **Decidido por David (2026-12-14, P-PAN-19):** revocar o reenviar una invitación **de personal pide reconfirmación**.
  Las **del portal** las revoca o reenvía quien tenga «gestionar clientes del portal», **sin reconfirmación** y con una
  pregunta de «¿seguro?» (David lo da por decidido ese día en D-CLI-18; esa decisión todavía no está en `dev`).
  **Falta en la SPEC:** ACC-052 dice que revoca un titular, y ACC-R04 da a «gestionar clientes del portal» solo
  invitar, suspender y reactivar. Va en «Para la sesión principal».

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-4.30 | Vacío | «No hay invitaciones pendientes.» |
| M-4.31 | Antes de revocar | «¿Revocar la invitación a {correo}? El enlace dejará de servir.» |
| M-4.32 | Revocó | «Invitación revocada.» |
| M-4.33 | Reenvió | «Mandamos una invitación nueva. La anterior ya no sirve.» |
| M-4.34 | Antes de reenviar | «¿Mandar una invitación nueva a {correo}? La anterior dejará de servir.» |

## 4.5 Acciones de quien administra los accesos sobre una persona

**Quién las ve:** quien administra los accesos, en la ficha de **otra** persona del personal con relación en su
laboratorio. **Todas piden reconfirmar** (GEN-039, GEN-052, ACC-048). La ventana de reconfirmar dice la acción y el
nombre de la persona.

| Acción | Qué hace | Regla | Mensaje de éxito (propuesto) |
|---|---|---|---|
| **Cambiar sus roles** | Dar o quitar roles | ACC-042, ACC-045, ACC-049 | M-4.40 «Roles actualizados. Valen desde su siguiente clic.» |
| **Dar el permiso de administrar los accesos** | Solo a personal interno. Se rechaza si el correo de su cuenta es el correo de rescate del laboratorio | ACC-047, LAB-013 b | M-4.41 «{Nombre} ya puede administrar los accesos. Necesitará su segundo factor para usarlo.» |
| **Quitar ese permiso** | Nunca a uno mismo ni a la última persona que lo tiene | ACC-047 | M-4.42 «{Nombre} ya no administra los accesos.» |
| **Suspender** | No entra a este laboratorio; se puede reactivar. Cierra sus sesiones **en este laboratorio**, no en otros | ACC-053, ACC-054 | M-4.43 «{Nombre} quedó en suspensión. Ya no puede entrar a este laboratorio.» |
| **Reactivar** | Vuelve a entrar | ACC-053 | M-4.44 «{Nombre} puede entrar de nuevo.» |
| **Dar de baja** | No entra y **no se reactiva**. Lo que hizo se queda en el laboratorio con su nombre | ACC-053 a ACC-055 | M-4.45 «Diste de baja a {Nombre} en este laboratorio.» |
| **Mandarle el enlace para cambiar su contraseña** | Solo manda el correo; no cierra sus sesiones. La respuesta es idéntica se mande o no | ACC-041 | M-4.46 «Listo. Si se pudo mandar, le llegará un enlace que vence en 15 minutos.» |
| **Reiniciar su segundo factor** | **Solo si la persona lo pidió antes** en este laboratorio (guion 1.3) y la solicitud sigue abierta | ACC-032 a ACC-034 | M-4.47 «Segundo factor reiniciado. Para configurar uno nuevo tendrá que abrir un enlace que le llega a su correo.» |
| **Cerrar sus sesiones** | Solo las de este laboratorio. Se le avisa por correo | ACC-057 | M-4.48 «Cerramos las sesiones de {Nombre} en este laboratorio.» |
| **Reactivar su permiso de administrar los accesos** | Cuando quedó en pausa por un reinicio de su segundo factor. No da ni quita el permiso: solo deja que lo use otra vez | ACC-034 (3) | M-4.49 «{Nombre} puede volver a administrar los accesos.» |

### Avisos antes de confirmar (redacción propuesta)

| Clave | Acción | Texto |
|---|---|---|
| M-4.50 | Suspender | «{Nombre} no podrá entrar a este laboratorio hasta que reactives su acceso. Sus sesiones aquí se cierran ahora.» |
| M-4.51 | Dar de baja | «{Nombre} no podrá entrar a este laboratorio y **la baja no se puede deshacer desde aquí**. Lo que hizo se conserva con su nombre.» |
| M-4.52 | Dar el permiso de administrar los accesos | «{Nombre} podrá invitar, dar y quitar permisos, y suspender personas. Dáselo solo a alguien de toda tu confianza.» |
| M-4.53 | Reiniciar el segundo factor | «{Nombre} pidió este reinicio el {fecha}. Confirma por otro medio que de verdad fue esa persona antes de seguir.» (el consejo de confirmar por otro medio es propuesta del agente, no regla de la SPEC) |

### Rechazos (redacción propuesta)

| Clave | Caso | Texto | Regla |
|---|---|---|---|
| M-4.60 | Dar lo que no tiene | «No puedes dar un permiso que tú no tienes.» | ACC-045 |
| M-4.61 | Cambiar lo suyo | «No puedes cambiar tus propios accesos. Pídeselo a otra persona que administre los accesos.» | ACC-046 |
| M-4.62 | Sería la última persona que administra los accesos | «No se puede: el laboratorio se quedaría sin nadie que administre sus accesos.» | ACC-047 |
| M-4.63 | Sería la última persona con un permiso | «No se puede: {Nombre} es la última persona con el permiso "{permiso}". Dáselo antes a alguien más.» | ACC-049 |
| M-4.64 | El correo de su cuenta es el de rescate | «No se puede dar este permiso a esta persona: su correo es el correo de rescate del laboratorio. Cambia antes el correo de rescate.» | ACC-047, LAB-013 b |
| M-4.65 | Tope diario de enlaces del laboratorio (20 al día) | «Tu laboratorio ya mandó hoy todos los enlaces de contraseña que puede. Intenta mañana.» | ACC-041, D-ACC-17, D-ACC-20 |
| M-4.66 | Reinicio del segundo factor de alguien que administra los accesos de este laboratorio (**P-PAN-33**, sin decidir) | No se dibuja: David la pasó el 2026-12-14 a la sesión principal, para el plan de P6 | ACC-032 («no sirve para quien es titular del permiso protegido»), ACC-034; ADR-0008 2.8 lo trata distinto |
| M-0.04 | Reinicio sin solicitud abierta; persona suspendida, dada de baja o de otro laboratorio | (mensaje común: se ve igual que algo que no existe) | ACC-032, D-ACC-19 |
| M-0.11 | Sin reconfirmar | (ventana de reconfirmar) | GEN-039 |

**Volver después de una baja** (ACC-053): **no se dibuja** (decidido por David, 2026-12-14, P-PAN-22). El cómo lo fija P8.

### Solicitudes de reinicio de segundo factor

**Decidido por David (2026-12-14, P-PAN-20):** una lista en la pantalla del equipo, para que quien administra los
accesos sepa que hay algo que atender. Columnas (propuesta): nombre, cuándo la pidió, cuándo
vence, y el botón «Reiniciar su segundo factor». Vacío: no se muestra el bloque.

## 4.6 Roles

**Quién la ve:** quien administra los accesos. Crear, editar y borrar **piden reconfirmar** (ACC-R02, GEN-052).

### Reglas

- Cada laboratorio nace con **7 roles de partida, que se pueden editar**: Administrador, Gerente, Producción, Ver
  finanzas, Recepción, Recepción y aprobación, y Contabilidad (GEN-013, LAB-003).
- **Ningún rol puede llevar el permiso de administrar los accesos**: no aparece en la lista de permisos (ACC-043).
- **Borrar un rol que alguien tiene** le quita esos permisos desde su siguiente clic. Si eso dejaría un permiso sin
  nadie, el borrado **se rechaza completo** (ACC-043, ACC-049).
- No se puede editar un rol del que uno es miembro (ACC-046), ni agregarle a un rol un permiso que uno no tiene
  (ACC-045).

### Permisos que existen en los cimientos

| Permiso (nombre en pantalla, propuesto) | Qué deja hacer | Roles de partida que lo traen | Regla |
|---|---|---|---|
| Configurar el laboratorio | Cambiar nombre, logotipo y zona horaria | Administrador, Gerente | ACC-044, LAB-015 |
| Gestionar el equipo | Ver la lista del equipo y editar sus datos de trabajo | Administrador, Gerente | ACC-044, GEN-009 |
| Gestionar clientes del portal | Invitar dentistas al portal; suspenderlos, reactivarlos y darlos de baja | Administrador, Gerente, Recepción, Recepción y aprobación | ACC-044, GEN-050 |
| Consultar la bitácora | Ver la bitácora del laboratorio | Administrador | AUD-R01, D-AUD-1 |

Producción, Ver finanzas y Contabilidad nacen sin permisos: los traerán los módulos que los definen (LAB-003).

### Campos (crear o editar un rol)

| Campo | Obligatorio | Validación |
|---|---|---|
| Nombre del rol | Sí | Que no esté vacío, que **no se repita dentro del laboratorio** y que tenga **como máximo 120 caracteres** (decidido por David, 2026-12-14, P-PAN-21) |
| Permisos | No | Casillas; las de permisos que quien edita no tiene salen apagadas con la nota «No lo tienes: no puedes darlo» |

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| M-4.70 | Antes de borrar un rol en uso | «{n} personas tienen este rol y perderán sus permisos: {lista de nombres}. ¿Borrarlo?» |
| M-4.71 | Borrado rechazado | «No se puede borrar: nadie se quedaría con el permiso "{permiso}". Dáselo antes a alguien más.» |
| M-4.72 | Editar un rol propio | «No puedes cambiar un rol que tú tienes. Pídeselo a otra persona que administre los accesos.» |
| M-4.73 | Éxito | «Rol guardado.» / «Rol borrado.» |
| M-4.74 | Falta el nombre | «Escribe el nombre del rol.» |
| M-4.75 | Vacío (borraron todos) | «No hay roles. Crea el primero.» |
| M-4.76 | Ya hay un rol con ese nombre en el laboratorio | «Ya hay un rol con ese nombre. Usa otro.» |
| M-4.77 | El nombre pasa de 120 caracteres | «El nombre puede tener hasta 120 caracteres.» |

## 4.7 Usuarios del portal (dentistas)

**Quién la ve:** «gestionar clientes del portal». **No** hace falta administrar los accesos (GEN-050).

### Reglas

- Se invita por correo, **sin roles**: un usuario del portal nunca recibe permisos internos (ACC-070, ACC-071).
- Mientras el laboratorio **no haya decidido** si sus dentistas independientes usan el portal, la invitación **se
  rechaza** (ACC-070; fila 1 de `docs/LISTA-ARRANQUE.md`). Se decide con el interruptor del guion 5.4 (decidido por
  David, 2026-12-14, P-PAN-23): mientras esté apagado, invitar al portal se rechaza.
- Misma respuesta única que en 4.3. Invitar al portal a quien ya tiene **cualquier** relación con el laboratorio
  (también de personal) se rechaza con esa misma respuesta (ACC-070).
- Suspender, reactivar y dar de baja a un usuario del portal cierra sus sesiones en este laboratorio (ACC-073).
- **Decidido por David (2026-12-14, P-PAN-36): suspender, reactivar y dar de baja** a un usuario del portal **sí piden
  reconfirmación**, porque el plan de cimientos (P6 y condición A12) exige un comprobante con sello para toda acción
  sobre otra persona. **Invitar no** la pide. Quien no tiene segundo factor confirma con su contraseña (ventana común
  del `README.md`). Falta poner de acuerdo con esto el texto de GEN-039, que hoy limita la reconfirmación a las
  acciones del permiso protegido: va en «Para la sesión principal».
- **Invitaciones al portal pendientes** (decidido por David, 2026-12-14, P-PAN-19): quien tiene «gestionar clientes
  del portal» las ve aquí, con «Reenviar» y «Revocar», **sin reconfirmación** y con una pregunta de «¿seguro?»
  (M-4.31 y M-4.34).
- Cada invitación queda en la bitácora (GEN-050).

| Columna de la lista | Detalle |
|---|---|
| Nombre en el laboratorio | ACC-003 |
| Estado | Activa, Suspendida, Dada de baja |
| Acciones | «Suspender», «Reactivar», «Dar de baja», las tres con reconfirmación |

| Columna de «Invitaciones al portal» | Detalle |
|---|---|
| Correo | Al que se mandó |
| Quién invitó | Nombre en el laboratorio |
| Vence | Fecha y hora |
| Acciones | «Reenviar» y «Revocar», con «¿seguro?» |

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-4.80 | Vacío | «Todavía no hay dentistas en el portal.» |
| M-4.81 | El laboratorio no ha decidido si usa el portal | «Tu laboratorio todavía no decide si sus dentistas usan el portal. Hasta entonces no se puede invitar.» (el código de este error lo fija la SPEC de POR) |
| M-4.22 | Respuesta única al invitar | (la de 4.3) |
| M-4.43 a M-4.45 | Suspendió, reactivó, dio de baja | (los de 4.5) |

## 4.8 Mis permisos

**Quién la ve:** cualquier persona con sesión, desde «Mi cuenta» (ACC-R05).

Muestra sus roles en este laboratorio, la lista de permisos que le dan y, si aplica, «Administras los accesos de este
laboratorio». No muestra nada de otros laboratorios (ACC-002). Solo lectura.

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-4.90 | Vacío | «Todavía no tienes roles en este laboratorio.» |
| M-4.91 | Pie | «Tus permisos los cambia quien administra los accesos de tu laboratorio.» |

---

## Acciones que piden reconfirmación en este guion

| Acción | ¿Reconfirma? | Regla |
|---|---|---|
| Editar datos de trabajo (4.2) | No | GEN-009 |
| Invitar personal y elegir sus roles (4.3) | **Sí** | GEN-052, ACC-R02 |
| Revocar o reenviar una invitación de personal (4.4) | **Sí** | Decidido por David, 2026-12-14, P-PAN-19 |
| Revocar o reenviar una invitación al portal (4.7) | No: solo «¿seguro?» | Decidido por David, 2026-12-14, P-PAN-19 (D-CLI-18) |
| Dar o quitar roles; dar o quitar el permiso de administrar los accesos | **Sí** | GEN-039, GEN-052 |
| Suspender, reactivar, dar de baja al personal | **Sí** | GEN-052 |
| Mandar a otra persona el enlace de su contraseña | **Sí** | GEN-039, ACC-041 |
| Reiniciar el segundo factor de otra persona | **Sí** | GEN-039, ACC-032 |
| Cerrar las sesiones de otra persona | **Sí** | ACC-057 |
| Reactivar el permiso en pausa de otra persona | **Sí** | ACC-034 (3) |
| Crear, editar o borrar un rol | **Sí** | GEN-052, ACC-R02 |
| Invitar a un usuario del portal (4.7) | No | Decidido por David, 2026-12-14, P-PAN-36; GEN-050 |
| Suspender, reactivar o dar de baja a un usuario del portal (4.7) | **Sí** | Decidido por David, 2026-12-14, P-PAN-36; plan de cimientos P6 y A12; ACC-073. El texto de GEN-039 aún no lo dice |

## Preguntas de este guion

Contestadas por David el 2026-12-14: P-PAN-15 a P-PAN-23 y P-PAN-36 (tabla del `README.md`). **Sigue abierta** la
P-PAN-33, que pasa a la sesión principal.

---

## Texto para Claude Design

> Copia desde aquí hasta el final y pégalo en Claude Design.

Diseña el prototipo de la sección **«Equipo y accesos»** de LABDEN, un sistema web en español para laboratorios
dentales. Usa el sistema de diseño del proyecto si está cargado; si no, un estilo sobrio y claro, pensado para
computadora y que no se rompa en teléfono. Todo en español de México, en lenguaje llano. Usa solo estos datos de
ejemplo, que son inventados.

**Datos de ejemplo.** Laboratorio «Laboratorio Dental Aurora». Personas: Ana Ejemplo (Administrador; administra los
accesos; `ana@ejemplo.test`), Bruno Muestra (Gerente; `bruno@ejemplo.test`), Carla Demo (Recepción;
`carla@ejemplo.test`; suspendida), Dora Prueba (Producción; `dora@ejemplo.test`), Fabián Modelo (Gerente; también administra
los accesos, pero con ese permiso en pausa; `fabian@ejemplo.test`). Dentista del portal: Elías Ficticio.
Roles: Administrador, Gerente, Producción, Ver finanzas, Recepción, Recepción y aprobación, Contabilidad. Permisos:
«Configurar el laboratorio», «Gestionar el equipo», «Gestionar clientes del portal», «Consultar la bitácora».

**Dibuja la sección vista por Ana (administra los accesos). Además, una variante de la lista vista por Bruno, que solo
tiene «Gestionar el equipo»: sin la columna de correo, sin la marca de quién administra los accesos y sin los botones
de invitar, invitaciones y roles.**

**Pantallas (cada una con sus estados: normal, cargando, vacío, error y éxito):**

1. **El equipo.** Tabla ordenada por nombre con: nombre, roles, estado (Activa, Suspendida), marca «Administra los
   accesos» y correo de la invitación. Un filtro «Ver también las bajas» que agrega las personas dadas de baja. Sin
   buscador. Botones arriba: «Invitar a alguien», «Invitaciones», «Roles». Un bloque «Solicitudes de
   reinicio de segundo factor» con una fila de ejemplo (Dora Prueba, pedida hoy, vence en 72 horas, botón «Reiniciar
   su segundo factor»). En la fila de Ana (ella misma) no hay acciones sobre sus accesos.
2. **Ficha de una persona** (Bruno). Datos de trabajo editables: «Nombre en el laboratorio» (ayuda: «Es el nombre con
   el que tu laboratorio conoce a esta persona. No cambia su cuenta.») y «Contacto de trabajo» (opcional, hasta 120
   caracteres; error: «El contacto puede tener hasta 120 caracteres.»). Sus roles como
   casillas. Menú de acciones: «Dar el permiso de administrar los accesos», «Suspender», «Dar de baja», «Mandarle el
   enlace para cambiar su contraseña», «Cerrar sus sesiones». En la ficha de Carla (suspendida): «Reactivar». En la
   ficha de Fabián: la etiqueta «Permiso de administrar los accesos en pausa» y la acción «Reactivar su permiso de
   administrar los accesos» (éxito: «Fabián Modelo puede volver a administrar los accesos.»).
3. **Ventana «Confirma que eres tú»**, que aparece antes de cada acción de Ana sobre otra persona: una frase con la
   acción y el nombre («Vas a suspender a **Bruno Muestra** en **Laboratorio Dental Aurora**.»), botón «Usar mi llave
   de acceso», campo «Código de 6 dígitos», botones «Confirmar» y «Cancelar», pie «Esta confirmación vale solo para
   esta acción.» Error: «No pudimos confirmar que eres tú. Intenta de nuevo.»
4. **Avisos antes de confirmar:**
   - Suspender: «Bruno Muestra no podrá entrar a este laboratorio hasta que reactives su acceso. Sus sesiones aquí se cierran
     ahora.»
   - Dar de baja: «Bruno Muestra no podrá entrar a este laboratorio y **la baja no se puede deshacer desde aquí**. Lo
     que hizo se conserva con su nombre.»
   - Dar el permiso de administrar los accesos: «Bruno Muestra podrá invitar, dar y quitar permisos, y suspender
     personas. Dáselo solo a alguien de toda tu confianza.»
5. **Mensajes de éxito** (aviso corto): «Roles actualizados. Valen desde su siguiente clic.» · «Bruno Muestra quedó en
   suspensión. Ya no puede entrar a este laboratorio.» · «Listo. Si se pudo mandar, le llegará un enlace que vence en
   15 minutos.» · «Cerramos las sesiones de Bruno Muestra en este laboratorio.»
6. **Mensajes de rechazo** (aviso de error): «No puedes dar un permiso que tú no tienes.» · «No puedes cambiar tus
   propios accesos. Pídeselo a otra persona que administre los accesos.» · «No se puede: el laboratorio se quedaría
   sin nadie que administre sus accesos.» · «No se puede: Bruno Muestra es la última persona con el permiso "Gestionar
   el equipo". Dáselo antes a alguien más.» · «Tu laboratorio ya mandó hoy todos los enlaces de contraseña que puede.
   Intenta mañana.»
7. **Invitar a alguien.** Campo «Correo» y casillas de roles. Botón «Mandar invitación». Errores: «Escribe el correo.»
   · «Revisa el correo: parece incompleto.» · «Elige al menos un rol.» Después de enviar, siempre el mismo aviso, sin
   decir si ese correo ya tiene cuenta: «Listo. Si se puede invitar a ese correo, le llegará un enlace que vence en 72
   horas. Las invitaciones enviadas aparecen en "Invitaciones".»
8. **Invitaciones** (de personal). Tabla: correo, roles, quién invitó, vence, y botones «Reenviar» y «Revocar». Vacío:
   «No hay invitaciones pendientes.» Avisos: «¿Revocar la invitación a dora@ejemplo.test? El enlace dejará de servir.»
   · «¿Mandar una invitación nueva a dora@ejemplo.test? La anterior dejará de servir.» Después del aviso aparece la
   ventana «Confirma que eres tú». Éxitos: «Invitación revocada.» · «Mandamos una invitación nueva. La anterior ya no
   sirve.»
9. **Roles.** Lista de los 7 roles con cuántas personas tiene cada uno. Editar un rol: campo «Nombre del rol» y
   casillas de los cuatro permisos de ejemplo; una casilla apagada con la nota «No lo tienes: no puedes darlo». Errores
   del nombre: «Escribe el nombre del rol.» · «Ya hay un rol con ese nombre. Usa otro.» · «El nombre puede tener hasta
   120 caracteres.» Botones
   «Guardar» y «Borrar rol». Aviso al borrar: «2 personas tienen este rol y perderán sus permisos: Bruno Muestra, Dora
   Prueba. ¿Borrarlo?» Rechazos: «No se puede borrar: nadie se quedaría con el permiso "Gestionar el equipo". Dáselo
   antes a alguien más.» · «No puedes cambiar un rol que tú tienes. Pídeselo a otra persona que administre los
   accesos.»
10. **Dentistas del portal** (pestaña aparte). Tabla: nombre, estado, y «Suspender», «Reactivar», «Dar de baja». Botón
    «Invitar a un dentista» (solo pide correo, sin roles; no pide confirmar quién eres). Vacío: «Todavía no hay
    dentistas en el portal.» Variante de aviso: «Tu laboratorio todavía no decide si sus dentistas usan el portal.
    Hasta entonces no se puede invitar.»
    - Suspender, reactivar y dar de baja abren la ventana «Confirma que eres tú». Dibuja la variante de quien no tiene
      segundo factor: un solo campo «Tu contraseña».
    - Debajo, la lista «Invitaciones al portal»: correo, quién invitó, vence, y «Reenviar» y «Revocar». Estas dos
      solo preguntan «¿seguro?» con los mismos textos del punto 8, sin la ventana de confirmar.
11. **Mis permisos** (dentro de «Mi cuenta»): mis roles, la lista de mis permisos y, para Ana, «Administras los accesos
    de este laboratorio». Pie: «Tus permisos los cambia quien administra los accesos de tu laboratorio.»

**No dibujes:** un campo para escribir o ver la contraseña de otra persona, si otra persona tiene segundo factor, su
puesto, ni nada sobre otros laboratorios. El permiso de administrar los accesos **nunca** aparece como casilla dentro
de un rol.
