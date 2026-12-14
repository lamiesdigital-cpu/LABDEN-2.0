# Guion 6 — Bitácora

- **Estado:** borrador. Lleva aplicadas las respuestas de David del 2026-12-14 al paquete P-PAN (tabla del `README.md`).
  Los textos exactos de los mensajes (`M-…`) **no están aprobados**: David los ve en el prototipo.
- **Fecha:** 2026-12-13; respuestas aplicadas el 2026-12-14 · **Convenciones:** `README.md` de esta carpeta.
- **Para qué sirve:** ver **quién hizo qué, cuándo y sobre qué** en el laboratorio, y que cada persona vea los
  movimientos de **su propia cuenta** para notar un uso que no reconoce.
- **SPEC que cubre:** GEN-004, GEN-006, GEN-017, GEN-111, GEN-120, GEN-121, GEN-130; AUD-001 a AUD-006, AUD-030 a
  AUD-036, AUD-040, AUD-041, AUD-R01 a AUD-R05; ACC-080, ACC-081; LAB-016.

Son **dos pantallas distintas**, con datos que no se mezclan:

| Pantalla | Qué muestra | Quién la ve |
|---|---|---|
| 6.1 Bitácora del laboratorio | Lo que pasó **dentro del laboratorio** | Quien tiene «consultar la bitácora» |
| 6.2 Registro de mi cuenta | Lo que pasó con **mi cuenta**, sin laboratorio (entrar, fallar, cambiar contraseña…) | Cada persona, solo la suya |

---

## 6.1 Bitácora del laboratorio

### Quién la ve

- Quien tiene **«consultar la bitácora»**: de partida, el rol Administrador (AUD-R01, D-AUD-1).
- **Siempre**, cada persona que administra los accesos, aunque no tenga ese rol (D-AUD-1). Si entra **solo por esa
  vía** (no tiene el permiso por un rol), se le pide además el **segundo factor pasado en esa sesión** (D-P3-5). Quien
  tiene el permiso por su rol consulta como siempre.
- El resto del personal y los usuarios del portal: nada, ni el menú (AUD-R02, AUD-R04).
- El operador de la plataforma: no, fuera del modo acompañamiento, que llega en la ola 1b (AUD-R05).

### Reglas

- Solo entradas del **propio laboratorio** (AUD-004, AUD-030).
- De la **más reciente a la más vieja**, **por páginas** (AUD-030). Las páginas avanzan con «Ver más antiguas»: no hay
  números de página ni «ir a la última» (condición 4 de la sección 7c de la SPEC de AUD: paginación por cursor).
- Filtros: **fechas**, **persona** (quien lo hizo o sobre quien se hizo) y **tipo de acción** (AUD-031).
- **Nadie puede cambiar ni borrar una entrada**: no hay botones de editar ni de borrar (AUD-003, GEN-121).
- **Consultar la bitácora no deja entrada** (AUD-034).
- No hay exportación: está pendiente (AUD-061).

### Qué muestra cada entrada

| Dato | Cómo se muestra | Regla |
|---|---|---|
| Cuándo | Fecha y hora, **en la zona horaria del laboratorio**, y la pantalla dice qué zona es (decidido por David, 2026-12-14, P-PAN-28; LAB-014) | AUD-001 (la hora la pone la base) |
| Quién | El **nombre de la persona en este laboratorio**. Nunca su correo. Si ya fue dada de baja, su nombre sigue apareciendo | AUD-033, AUD-006 |
| Quién, si fue el operador | El texto fijo **«Operador de la plataforma»**, sin su nombre | AUD-033, D-AUD-7 |
| Quién, si fue automático | El texto fijo **«Sistema»** (no se usa en los cimientos: llega cuando un módulo agregue un permiso) | AUD-001, D-ACC-27 |
| Qué | El nombre de la acción, en lenguaje llano (tabla de abajo) | AUD-001 (lista cerrada) |
| Sobre quién o sobre qué | La persona afectada (por su nombre en el laboratorio) o la cosa afectada. **Una invitación se muestra como «una invitación»: nunca con el correo ni con la cuenta.** La persona aparece, con su nombre en el laboratorio, solo desde que acepta | AUD-021 |
| Modo | Una marca «Acompañamiento» cuando la entrada es de un acceso del operador | AUD-001, AUD-022 |
| Detalle | Solo lo que no es dato personal. Un cambio de contactos de rescate dice «cambió», sin el valor anterior ni el nuevo. Un cambio de nombre, zona horaria o límite de sesión sí muestra los dos valores | AUD-005, LAB-016 |

**Nunca aparece:** contraseñas, enlaces, códigos, correos ni direcciones de internet (AUD-005). Los importes de dinero
solo los ve quien tiene permiso de ver importes (AUD-035); en los cimientos todavía no hay acciones de dinero.

### Accesos del operador (GEN-111)

Las entradas del modo acompañamiento **siempre aparecen** para quien consulta la bitácora: ningún filtro ni permiso las
oculta (AUD-036). Es la forma en que el laboratorio se entera de que el operador entró. En la ola 1a el operador
todavía no tiene pantalla para entrar así (llega con ADM, ola 1b), pero la bitácora ya las muestra si existen.

**Decidido por David (2026-12-14, P-PAN-29):** con filtros puestos se muestran en un bloque fijo arriba,
«Accesos del operador de la plataforma», con el inicio, cada renovación (con su hora de vencimiento) y el fin
(AUD-012).

### Nombres de las acciones (decidido por David, 2026-12-14, P-PAN-31: vale esta tabla)

Hoy la base tiene estas acciones. P7 y P8 agregarán las suyas (cambios de roles, de estado, de configuración…), cada
una con su nombre en su PR (AUD-023).

| Acción en la base | Nombre en pantalla (propuesto) |
|---|---|
| `laboratorio_creado` | Se creó el laboratorio |
| `invitacion_creada` | Se mandó una invitación |
| `invitacion_aceptada` | Alguien aceptó una invitación |
| `sesion_laboratorio_elegida` | Entró al laboratorio |
| `reinicio_factor_solicitado` | Pidió el reinicio de su segundo factor |
| `reinicio_factor_cancelado` | Canceló su solicitud de reinicio |
| `acompanamiento_inicio` | El operador de la plataforma empezó a ver el laboratorio |
| `acompanamiento_renovacion` | El operador de la plataforma renovó su acceso |
| `acompanamiento_fin` | El operador de la plataforma terminó su acceso |

### Filtros

| Filtro | Cómo se elige | Validación | Regla |
|---|---|---|---|
| Desde / Hasta | Dos fechas | «Hasta» no puede ser anterior a «Desde» | AUD-031, AUD §5 |
| Persona | Una lista con la gente del laboratorio, por nombre. Busca tanto a quien lo hizo como a quien le pasó | — | AUD-031; se usa el identificador de la persona en este laboratorio, nunca el de su cuenta (SPEC de AUD, 7c.2) |
| Tipo de acción | Una lista con los nombres de arriba | — | AUD-031 |

Botones «Aplicar» y «Quitar filtros».

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| — | Cargando | Filas de espera |
| M-6.01 | Vacío sin filtros | «Todavía no hay movimientos en la bitácora.» |
| M-6.02 | Vacío con filtros | «Ningún movimiento coincide con estos filtros.» (es el mismo texto si la persona filtrada no existe o no es del laboratorio: AUD-032) |
| M-6.03 | Fechas al revés | «La fecha "hasta" no puede ser anterior a la fecha "desde".» |
| M-6.04 | No hay más páginas | «Ya no hay movimientos más antiguos.» |
| M-6.05 | Pie fijo | «La bitácora no se puede cambiar ni borrar.» |
| M-6.06 | Administra los accesos, no tiene el permiso por un rol y no ha pasado su segundo factor en esta sesión | «Para ver la bitácora necesitas tu segundo factor.» con el botón que corresponda (mensaje común M-0.07) |
| M-0.03 | Sin el permiso | (mensaje común) |
| M-0.04 | Abrió una entrada de otro laboratorio o que no existe | (mensaje común; AUD-032) |

No hay acciones que cambien nada, así que **no hay reconfirmación** ni mensajes de éxito.

---

## 6.2 Registro de mi cuenta

### Quién la ve

**Cada persona, solo el suyo**, desde «Mi cuenta»: personal, usuarios del portal y operador (AUD-R03, AUD-040). Ningún
laboratorio lo ve. No se puede pedir el de otra persona: la pantalla no tiene campo para elegir de quién (AUD-040: la
persona sale de la sesión).

### Qué muestra (AUD-040)

| Movimiento | Nota |
|---|---|
| Entradas y salidas | — |
| Intentos fallidos sobre su cuenta | Uno por intento evaluado; los que llegan durante una espera no se anotan uno por uno (D-AUD-12) |
| Cambios de contraseña | — |
| Cambios de segundo factor | Alta, cambio, baja |
| Enlaces de recuperación pedidos | — |
| Cierre de todas sus sesiones por uso repetido de una credencial | GEN-042 |

Por fila: **cuándo** y **qué**. Nada más.

**No muestra ni guarda:** el dispositivo, el lugar aproximado ni la dirección de internet (AUD-041, D-AUD-9); tampoco
contraseñas ni enlaces (AUD-005).

**Decidido por David (2026-12-14, P-PAN-30):** va **por páginas** («Ver más antiguos») y **sin filtros**.

Los nombres en pantalla de cada movimiento se fijan cuando P5 y P6 agreguen sus eventos a la base; hasta entonces el
prototipo usa los de la columna «Movimiento» de arriba.

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| — | Cargando | Filas de espera |
| M-6.10 | Encabezado fijo | «Estos son los movimientos de tu cuenta. Si ves algo que no hiciste tú, cambia tu contraseña y cierra todas tus sesiones.» con los enlaces a «Cambiar mi contraseña» y «Mis sesiones» |
| M-6.11 | Vacío | «Todavía no hay movimientos en tu cuenta.» |
| M-6.12 | No hay más páginas | «Ya no hay movimientos más antiguos.» |

## Acciones que piden reconfirmación en este guion

Ninguna: las dos pantallas son de solo lectura.

## Preguntas de este guion

Contestadas por David el 2026-12-14: P-PAN-28, P-PAN-29, P-PAN-30 y P-PAN-31 (tabla del `README.md`). No queda ninguna
abierta en este guion. **Falta en la SPEC de AUD:** el cambio del interruptor del portal (guion 5.4) tiene que quedar
en la bitácora y esa acción no está en la lista de AUD ni en la tabla de nombres de arriba; va en «Para la sesión
principal».

---

## Texto para Claude Design

> Copia desde aquí hasta el final y pégalo en Claude Design.

Diseña el prototipo de dos pantallas de **solo lectura** de LABDEN, un sistema web en español para laboratorios
dentales: la **bitácora del laboratorio** y el **registro de mi cuenta**. Usa el sistema de diseño del proyecto si está
cargado; si no, un estilo sobrio y claro, pensado para computadora y que no se rompa en teléfono. Todo en español de
México, en lenguaje llano. Usa solo estos datos de ejemplo, que son inventados.

**Datos de ejemplo.** Laboratorio «Laboratorio Dental Aurora», zona horaria «América/Ciudad de México». Personas: Ana
Ejemplo, Bruno Muestra, Carla Demo, Dora Prueba.

**Pantalla 1: «Bitácora».**

- Arriba, filtros: «Desde», «Hasta», «Persona» (lista con los cuatro nombres) y «Tipo de acción» (lista). Botones
  «Aplicar» y «Quitar filtros». Una nota pequeña: «Horas en la zona horaria del laboratorio: América/Ciudad de México.»
- Un bloque fijo, siempre visible aunque haya filtros, titulado **«Accesos del operador de la plataforma»**, con tres
  filas de ejemplo: «El operador de la plataforma empezó a ver el laboratorio (vence 10:15)», «El operador de la
  plataforma renovó su acceso (vence 10:30)», «El operador de la plataforma terminó su acceso». Cada una con la marca
  «Acompañamiento». En «quién» dice «Operador de la plataforma», sin nombre.
- La lista, de la más reciente a la más vieja, con columnas: cuándo, quién, qué, sobre quién o sobre qué, y detalle.
  Filas de ejemplo:
  - Ana Ejemplo · Se mandó una invitación · una invitación
  - Dora Prueba · Alguien aceptó una invitación · Dora Prueba
  - Bruno Muestra · Entró al laboratorio
  - Dora Prueba · Pidió el reinicio de su segundo factor
  - Operador de la plataforma · Se creó el laboratorio
  - Ana Ejemplo · Cambió la zona horaria del laboratorio · detalle «de América/Monterrey a América/Ciudad de México»
  - Ana Ejemplo · Cambió los contactos de rescate · detalle «cambió» (sin mostrar valores)
- Al final, el botón «Ver más antiguas». Sin números de página.
- Pie fijo: «La bitácora no se puede cambiar ni borrar.»
- Estados: cargando (filas de espera); vacío sin filtros «Todavía no hay movimientos en la bitácora.»; vacío con
  filtros «Ningún movimiento coincide con estos filtros.»; error de fechas «La fecha "hasta" no puede ser anterior a
  la fecha "desde".»; final de la lista «Ya no hay movimientos más antiguos.»
- Variante de página completa: «Para ver la bitácora necesitas tu segundo factor.» con el botón «Pasar mi segundo
  factor».
- Variante de página completa: «No tienes permiso para hacer esto.»

**Pantalla 2: «Registro de mi cuenta»** (dentro de «Mi cuenta», vista por Ana).

- Encabezado: «Estos son los movimientos de tu cuenta. Si ves algo que no hiciste tú, cambia tu contraseña y cierra
  todas tus sesiones.» con los enlaces «Cambiar mi contraseña» y «Mis sesiones».
- Lista con dos columnas, cuándo y qué. Filas de ejemplo: «Entraste», «Saliste», «Intento fallido de entrar»,
  «Cambiaste tu contraseña», «Configuraste tu segundo factor», «Pediste un enlace para recuperar tu contraseña»,
  «Cerramos todas tus sesiones por seguridad».
- Botón «Ver más antiguos». Vacío: «Todavía no hay movimientos en tu cuenta.» Final: «Ya no hay movimientos más
  antiguos.»

**No dibujes:** botones para editar, borrar o exportar; correos, direcciones de internet, dispositivos ni lugares;
ningún campo para ver el registro de otra persona.
