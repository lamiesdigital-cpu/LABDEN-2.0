# Guion 1 — Entrar, segundo factor y elegir laboratorio

- **Estado:** borrador. Lleva aplicadas las respuestas de David del 2026-12-14 al paquete P-PAN (tabla del `README.md`).
  Los textos exactos de los mensajes (`M-…`) **no están aprobados**: David los ve en el prototipo.
- **Fecha:** 2026-12-13; respuestas aplicadas el 2026-12-14 · **Convenciones:** `README.md` de esta carpeta.
- **Para qué sirve:** es la puerta del sistema. La persona demuestra quién es (contraseña y, si lo tiene, segundo
  factor), elige con qué laboratorio trabaja y, cuando termina, sale.
- **SPEC que cubre:** GEN-006, GEN-016, GEN-023, GEN-030, GEN-032, GEN-033, GEN-037, GEN-038, GEN-041, GEN-042,
  GEN-044, GEN-045, GEN-102; ACC-004, ACC-005, ACC-007, ACC-030 a ACC-036, ACC-072; ADR-0004; ADR-0008 (secciones 2, 3,
  4 y 9, y decisiones D-0008-1, D-0008-2, D-0008-8 y D-0008-12).

## Mapa del recorrido

```
Entrar ──► (¿tiene segundo factor?) ── no ──► Elegir laboratorio ──► su laboratorio
                    │ sí                            ▲
                    ▼                               │
          Pasar el segundo factor ──────────────────┘
                    │ «lo perdí»
                    ▼
          Pedir el reinicio del segundo factor (espera a que alguien lo atienda)
```

Con sesión abierta, desde «Mi cuenta»: **mi segundo factor** (1.5) y **mis sesiones** (1.6). Lo primero que se ve al
entrar al laboratorio es la **página de inicio mínima** (1.7).

---

## 1.1 Entrar

**Quién la ve:** cualquiera, sin sesión. Es pública (GEN-015).

### Campos

| Campo | Obligatorio | Validación en pantalla | Regla |
|---|---|---|---|
| Correo | Sí | Que tenga forma de correo | ACC-001 (la cuenta se identifica por su correo) |
| Contraseña | Sí | Que no esté vacía. **No** se revisa aquí el largo ni la regla de contraseña: eso solo aplica al crearla o cambiarla | GEN-034 |

- Botón «Entrar». Enlace «¿Olvidaste tu contraseña?» (guion 3).
- **No hay** «Crear cuenta»: nadie se registra solo (GEN-008). **No hay** «Recordarme» (GEN-037).

### Reglas que la pantalla respeta

- **No revela si la cuenta existe.** Contraseña equivocada, cuenta que no existe, cuenta de un proceso automático y
  cuenta en espera por demasiados intentos responden **lo mismo**: mismo texto y tiempo parecido (GEN-032, GEN-033 c,
  ACC-007, ACC §5). Por eso la pantalla **no** puede decir «esa cuenta no existe», ni «te quedan 2 intentos», ni
  «espera 4 minutos».
- Después de 5 intentos fallidos seguidos, cada intento nuevo espera más, hasta 15 minutos; nunca hay bloqueo total
  (GEN-033 a). La pantalla no lo anuncia: usa el mismo mensaje.
- Al entrar bien solo se regresa a una dirección de la propia aplicación (GEN-044).
- **Demasiadas sesiones a medias** (decidido por David, 2026-12-14, P-PAN-35; plan de P5, T6 y condición F9): una
  persona con segundo factor que ya tiene 5 sesiones a medias es rechazada aunque su contraseña sea correcta. La
  pantalla muestra **el mismo mensaje que un intento frenado** (hoy, M-1.03), nunca uno propio, para no confirmar que
  la contraseña era buena. El tope de 10 por hora de ADR-0008 2.4 queda para P6 (plan de P5, F9).

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| — | Vacío (primera vez) | El formulario limpio, con el cursor en «Correo» |
| — | Cargando | Botón apagado con «Entrando…» |
| M-1.01 | Falta un campo | «Escribe tu correo.» / «Escribe tu contraseña.» |
| M-1.02 | El correo no tiene forma de correo | «Revisa el correo: parece incompleto.» |
| M-1.03 | No entró (cualquier causa de arriba) | «No pudimos iniciar tu sesión. Revisa tu correo y tu contraseña. Si ya lo intentaste varias veces, espera unos minutos antes de volver a intentar.» |
| M-0.06 | Servicio ocupado | (mensaje común) |
| — | Éxito | No hay aviso: pasa a 1.2 o a 1.4 |

---

## 1.2 Pasar el segundo factor

**Quién la ve:** quien **tiene** un segundo factor dado de alta, justo después de la contraseña. Lo pasa **siempre** al
entrar, tenga o no permisos que lo exijan, también en el portal (ACC-036, D-ACC-11).

### Reglas

- Mientras no lo pase, la persona **no ve ningún dato de ningún laboratorio** (ADR-0008 2.1). Solo puede: pasar el
  factor, pedir el reinicio (1.3), cancelar esa solicitud, o salir (ADR-0008 2.3).
- Métodos: **llave de acceso** (el preferido), **código de 6 dígitos** de una aplicación, o un **código de respaldo**
  de un solo uso. Nunca SMS ni correo (ACC-031, ADR-0004).
- Este paso vence a los 10 minutos y admite hasta 10 intentos; después hay que volver a escribir la contraseña.
  Tras 5 fallos seguidos, cada intento espera más, hasta 15 minutos (ADR-0008 2.4 y §3; los números 10 y 10 son
  propuestas técnicas de ese ADR, por confirmar al construir).
- Una contraseña correcta no da intentos nuevos del código (ADR-0008 §3).

### Campos

| Elemento | Detalle |
|---|---|
| Botón «Usar mi llave de acceso» | Solo si la persona tiene una. Abre la ventana del navegador o del teléfono |
| Campo «Código de 6 dígitos» | Solo números, 6 dígitos. Solo si la persona tiene la aplicación configurada |
| Enlace «Usar un código de respaldo» | Cambia el campo por «Código de respaldo» |
| Enlace «Perdí mi segundo factor y mis códigos» | Lleva a 1.3 |
| Botón «Salir» | Cierra esta sesión a medias |

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| — | Cargando | «Comprobando…» |
| M-1.10 | Código equivocado, ya usado, o en espera | «Ese código no sirvió. Revisa que sea el más reciente; si ya lo intentaste varias veces, espera unos minutos.» |
| M-1.11 | La llave de acceso no se pudo usar o se canceló | «No pudimos usar tu llave de acceso. Intenta de nuevo o usa otro método.» |
| M-1.12 | El paso venció o se acabaron los intentos | Regresa a «Entrar» con «Hay que empezar de nuevo: escribe otra vez tu correo y tu contraseña.» (la respuesta del servidor es la misma en los dos casos, ADR-0008 2.3) |
| M-1.13 | Usó un código de respaldo | Al entrar: «Usaste un código de respaldo. Ese código ya no sirve.» |

**Decidido por David (2026-12-14, P-PAN-04):** un solo mensaje, **sin decir cuánto falta** de espera.

---

## 1.3 Pedir el reinicio del segundo factor

**Quién la ve:** quien perdió su segundo factor **y** sus códigos de respaldo, desde la pantalla 1.2 (su sesión solo
con contraseña). Sirve para pedirle a alguien que administra los accesos de uno de sus laboratorios que se lo reinicie
(ACC-032).

### Reglas

- La persona **elige en cuál de sus laboratorios** lo pide. La lista trae solo el nombre de los laboratorios donde
  tiene una relación activa (ADR-0008 2.3).
- **Sin solicitud no hay reinicio**: nadie se lo puede reiniciar por su cuenta (D-ACC-13 b).
- La solicitud **vence a las 72 horas**. Termina antes si la atienden, si la persona la cancela, o si la persona logra
  pasar su factor o un código de respaldo (D-ACC-19).
- **Se le avisa por correo en cuanto se crea**, para que sepa si la pidió otra persona con su contraseña (D-0008-13).
  Como máximo un aviso cada 5 minutos (D-ACC-24).
- Como máximo una solicitud abierta por persona y laboratorio. Pedir otra vez con una abierta responde igual y no crea
  otra (ADR-0008 2.3). Pedir y cancelar en bucle tiene tope (ACC-032).
- Queda en la bitácora de ese laboratorio (ACC-080).
- **Mientras tanto la persona no trabaja en ningún laboratorio** (ACC-036).
- Después del reinicio, la persona entra con su contraseña y, para dar de alta el factor nuevo, primero abre un enlace
  que le llega al correo (ACC-033; pantalla 1.5).
- **Quien administra los accesos no recupera ese permiso por esta vía.** ACC-032 dice que el reinicio «no sirve para
  quien es titular del permiso protegido», y ACC-034, que lo recupera «solo por el rescate» (ola 1b), «nunca con otro
  titular».
- Como un laboratorio no puede saber si la persona administra los accesos de **otro** (GEN-006), el reinicio pedido
  en el laboratorio A se hace igual y responde lo mismo; el factor nuevo no le devuelve el permiso en B: ahí queda
  **suspendido**, hasta que otra persona que administre los accesos de B levante la marca o, si no hay, hasta el
  rescate de B (ACC-034).
- **Sin decidir (P-PAN-33):** qué pasa cuando la persona administra los accesos del **mismo** laboratorio donde lo
  pide. ACC-032 y ACC-034 dicen que el reinicio no le sirve; ADR-0008 2.8 (punto 4) sí lo aplica y deja el permiso
  suspendido. David la pasó el 2026-12-14 a la sesión principal, para resolverla en el plan de P6. Mientras tanto ese
  caso **no se dibuja** y la pantalla no promete nada sobre él.

### Campos

| Elemento | Detalle |
|---|---|
| Lista «¿En cuál laboratorio lo pides?» | Uno a elegir. Obligatorio |
| Botón «Pedir el reinicio» | — |
| Si ya hay una solicitud abierta | Se muestra «Solicitud enviada el {fecha}. Vence el {fecha}.» y el botón «Cancelar solicitud» |

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| M-1.20 | Explicación fija arriba | «Si perdiste tu segundo factor y tus códigos de respaldo, pide que te lo reinicien. Lo atiende una persona que administra los accesos del laboratorio que elijas. Mientras tanto no podrás trabajar en ningún laboratorio.» |
| M-1.21 | Aviso fijo, **a todos por igual** (decidido por David, 2026-12-14, P-PAN-06) | «Si administras los accesos de algún laboratorio, este reinicio no te devuelve ese permiso.» |
| M-1.22 | Vacío: sin laboratorios activos | «No tienes ningún laboratorio activo donde pedirlo.» |
| M-1.23 | Éxito (se creó, o ya había una) | «Solicitud enviada. Si nadie la atiende, vence a las 72 horas de haberla pedido.» |
| M-1.24 | Canceló | «Solicitud cancelada.» |
| M-1.25 | Demasiadas veces | «Ya pediste esto varias veces. Espera unos minutos antes de volver a intentar.» |
| M-0.04 | Eligió un laboratorio que no es suyo | (mensaje común; ADR-0008 2.3: «no encontrado») |

**Decidido por David (2026-12-14, P-PAN-07):** a quien no tiene laboratorios, como el operador, **no se le muestra** la
opción de pedir el reinicio, y no hay mensaje especial. Sigue sin camino para el operador que pierde su factor
(ACC-035, pendiente): hay que decidirlo antes de staging. El mensaje M-1.22 queda para quien llegue aquí sin
laboratorios activos por otra razón.

---

## 1.4 Elegir laboratorio

**Quién la ve:** quien ya pasó la contraseña (y el factor, si lo tiene) y trabaja con **más de un** laboratorio.

### Reglas

- Con **un solo** laboratorio, entra directo; esta pantalla no aparece (ACC-004).
- La lista trae **solo sus laboratorios** activos. Elegir uno ajeno es imposible: la base lo rechaza (ACC-004).
- Cada elección abre **una sesión nueva** para ese laboratorio; una sesión nunca cambia de laboratorio (GEN-102).
- Para trabajar en otro laboratorio hay que salir y volver a entrar: cambiar sin volver a entrar es de una ola posterior
  (ACC-004).
- Elegir laboratorio queda en la bitácora de ese laboratorio (ACC-080).
- **Sin ningún laboratorio activo** (y sin ser operador), la persona entra solo para ver que no tiene ninguno; no ve
  datos de nadie (ACC-005).
- Si el laboratorio elegido tiene un límite de sesión más estricto, aplica desde que entra (LAB-020).

### Campos

| Elemento | Detalle |
|---|---|
| Lista de laboratorios | El nombre de cada uno, como botón. **Solo el nombre, sin logotipo** (decidido por David, 2026-12-14, P-PAN-05) |
| Botón «Salir» | — |

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| M-1.30 | Título | «¿Con qué laboratorio vas a trabajar?» |
| M-1.31 | Pie | «Para cambiar de laboratorio después, sal y vuelve a entrar.» |
| M-1.32 | Vacío: ningún laboratorio activo | «Tu cuenta no tiene ningún laboratorio activo. Si crees que es un error, habla con tu laboratorio.» y el botón «Salir». No dice por qué (suspensión, baja o nunca tuvo) |
| — | Cargando | «Abriendo {laboratorio}…» |
| M-0.04 | El laboratorio ya no está disponible para esa persona | (mensaje común) y la lista se vuelve a cargar |

---

## 1.5 Mi segundo factor (dar de alta, cambiar y quitar)

**Quién la ve:** cualquier persona con sesión, desde «Mi cuenta». Es **obligatorio** para quien administra los accesos,
para el operador y para quien tenga un permiso de dinero sensible; **opcional** para los demás y para el portal
(GEN-038, ACC-072).

### Reglas

- **Primera alta** (la persona nunca tuvo factor, o quitó el último): **siempre** exige abrir antes un **enlace de un
  solo uso que llega a su correo** y vence a los 15 minutos. El sistema lo manda cuando la persona empieza el alta
  (ACC-036, D-ACC-18, D-ACC-21, D-0008-12).
- **Alta después de que otra persona se lo reinició:** igual, con el enlace que el sistema mandó al reiniciar; si
  venció, la persona pide otro (ACC-033).
- El enlace **solo sirve en el navegador y en la sesión donde se pidió** (ADR-0008 §4). Pedir otro: como máximo 1 cada
  5 minutos, con la misma respuesta siempre (D-ACC-22).
- Abrir el enlace permite **una sola alta** durante 15 minutos (ADR-0008 §4).
- Al dar de alta el primer factor **se cierran las demás sesiones** de la persona (D-0008-8).
- **Cambiar, agregar o quitar** un factor, o **generar códigos nuevos**, exige haber pasado en esta sesión un factor o
  un código de respaldo (ACC-036). Al cambiar un factor se **ofrece** cerrar las demás sesiones (D-0008-2).
- **Quitar el último factor** borra los códigos de respaldo y cierra las demás sesiones (ADR-0008 2.5). Quien tenga un
  permiso que exige segundo factor deja de poder usarlo hasta dar de alta otro (ACC-030).
- **Códigos de respaldo:** 10, de un solo uso, **se muestran una sola vez**. Generar nuevos anula los anteriores
  (ADR-0008 §1).
- **Aplicación de códigos:** el alta no cuenta hasta que la persona escribe un código correcto (ADR-0008 §1).

### Pasos del alta

1. **Empezar.** Botón «Configurar mi segundo factor». El sistema manda el enlace al correo.
2. **Abrir el enlace** en este mismo navegador. La página muestra un botón «Continuar» (regla común de enlaces).
3. **Elegir método:** «Llave de acceso (recomendado)» o «Aplicación de códigos».
4. **Llave de acceso:** el navegador guía. **Aplicación:** se muestra un código QR y la clave para escribirla a mano;
   la persona escribe el código de 6 dígitos para confirmar.
5. **Códigos de respaldo:** se muestran los 10, con «Copiar» y «Descargar», y una casilla «Ya los guardé» antes de
   poder cerrar.

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| M-1.40 | Vacío: sin factor | «Todavía no tienes segundo factor. Es una comprobación extra, además de tu contraseña.» |
| M-1.41 | Sin factor y con un permiso que lo exige | «Tu trabajo en este laboratorio necesita un segundo factor. Hasta que lo configures no podrás usar algunas funciones.» |
| M-1.42 | Enlace enviado (misma respuesta siempre) | «Te mandamos un enlace a tu correo. Ábrelo **en este mismo navegador**. Vence en 15 minutos.» con «Mandar otro enlace» |
| M-1.43 | Pidió otro antes de 5 minutos | El mismo texto de M-1.42 (no revela que no salió otro correo) |
| M-1.44 | El enlace no sirve (vencido, usado, otro navegador u otra sesión) | «Este enlace ya no sirve. Puede que haya vencido, que ya se haya usado o que lo abrieras en otro navegador. Pide uno nuevo desde "Mi segundo factor".» |
| M-1.45 | El código de confirmación no coincide | «Ese código no coincide. Escribe el que muestra tu aplicación ahora.» |
| M-1.46 | Alta lista | «Listo: tu segundo factor quedó configurado. Cerramos tus otras sesiones abiertas.» |
| M-1.47 | Encabezado de los códigos | «Guarda estos códigos en un lugar seguro. Cada uno sirve una sola vez y **no los volveremos a mostrar**.» |
| M-1.48 | Intenta cambiar o quitar sin haber pasado el factor en esta sesión | (mensaje común M-0.07) |
| M-1.49 | Antes de quitar el último | «Vas a quitar tu único segundo factor. Se borrarán tus códigos de respaldo y se cerrarán tus otras sesiones.» y, si tiene un permiso que lo exige: «Además, no podrás usar las funciones que lo necesitan hasta configurar otro.» |
| M-1.50 | Tras cambiar un factor | «¿Quieres cerrar tus otras sesiones abiertas?» con «Sí, cerrarlas» y «No» |
| M-1.51 | Generó códigos nuevos | «Tus códigos anteriores ya no sirven.» y la lista nueva (M-1.47) |
| M-1.52 | Aviso al entrar, a quien le falta el factor y tiene un permiso que lo exige (1.7). Se puede cerrar | «Tu trabajo en este laboratorio necesita un segundo factor. Configúralo para usar todas tus funciones.» con «Configurar ahora» y «Cerrar» |

**Decidido por David (2026-12-14, P-PAN-08): las dos cosas.** A quien tiene un permiso que exige segundo factor y no lo
ha dado de alta se le **avisa al entrar**, con un aviso que **se puede cerrar** (M-1.52, en la página de inicio 1.7), y
además se le **bloquea** cuando intenta usar ese permiso (M-0.07; ACC-030). Cerrar el aviso no quita el bloqueo.

---

## 1.6 Salir y mis sesiones

**Quién la ve:** cualquier persona con sesión.

### Reglas

- Se puede cerrar la sesión de **este dispositivo** o **todas** (GEN-041).
- La persona ve la **lista de sus sesiones abiertas** (dispositivo aproximado y hora; sin ubicación) y puede cerrar
  una o todas **después de reconfirmar** (D-0008-1). No hay máximo de sesiones.
- Si el sistema detecta que alguien reutilizó una credencial de sesión ya usada, cierra **todas** las sesiones de la
  persona (GEN-042). Para ella, se ve como una sesión que se cerró.

### Campos

| Elemento | Detalle |
|---|---|
| Botón «Salir» (en toda pantalla) | Cierra esta sesión. Sin reconfirmar |
| Lista «Mis sesiones» | Por fila: dispositivo aproximado, cuándo entró, laboratorio y la marca «Esta sesión» (decidido por David, 2026-12-14, P-PAN-09) |
| Botón «Cerrar» por fila | Pide reconfirmar |
| Botón «Cerrar todas las sesiones» | Pide reconfirmar |

**Reconfirmación:** cerrar otra sesión o todas (D-0008-1). Salir de la sesión actual, no. Quien no tiene segundo
factor (por ejemplo, un dentista del portal) confirma con **su contraseña** (ADR-0004; ventana común del `README.md`).

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| M-1.60 | Al salir | Regresa a «Entrar» con «Cerraste tu sesión.» |
| M-1.61 | Vacío (solo la actual) | «Solo tienes abierta esta sesión.» |
| M-1.62 | Cerró una | «Sesión cerrada.» |
| M-1.63 | Cerró todas | Regresa a «Entrar» con «Cerraste todas tus sesiones.» |
| M-0.02 | La sesión se cerró sola (tiempo, o GEN-042) | (mensaje común) |

---

## 1.7 Página de inicio mínima

**Decidido por David (2026-12-14, P-PAN-01):** justo después de entrar a su laboratorio, la persona ve una página
mínima con el **nombre del laboratorio** y el **menú de lo que su permiso le deja ver**. Los módulos de trabajo
(órdenes, clientes) llegan después de los cimientos.

**Quién la ve:** cualquier persona con sesión en un laboratorio. El operador de la plataforma no entra a un
laboratorio: su pantalla es la del guion 5.5.

| Elemento | Detalle | Regla |
|---|---|---|
| Nombre del laboratorio | Arriba, a la vista | LAB-R04 |
| Menú | Solo lo que el permiso de la persona le deja ver; lo demás no aparece | `AGENTS.md` §6 (3) |
| «Mi cuenta» | Mi segundo factor (1.5), mis sesiones (1.6), mi contraseña (guion 3.3), mis permisos (guion 4.8) y el registro de mi cuenta (guion 6) | — (propuesta: agrupa lo que ya existe) |
| Botón «Salir» | A la vista | ADR-0008 §9 |
| Aviso de segundo factor | M-1.52, solo para quien le falta y lo necesita; se puede cerrar | P-PAN-08 |

Entradas del menú en los cimientos (propuesta de nombres): «Equipo y accesos» (guion 4), «Dentistas del portal» (guion
4.7), «Configuración» (guion 5) y «Bitácora» (guion 6), cada una solo para quien tiene su permiso.

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-1.70 | Bienvenida | «{laboratorio}» como título y «Hola, {nombre en el laboratorio}.» |
| M-1.71 | Sin ningún permiso todavía | «Todavía no tienes funciones asignadas en este laboratorio. Habla con quien administra los accesos.» |

---

## Acciones que piden reconfirmación en este guion

| Acción | ¿Reconfirma? | Regla |
|---|---|---|
| Entrar, pasar el factor, elegir laboratorio, salir | No | — |
| Pedir o cancelar el reinicio del propio factor | No (la sesión solo tiene la contraseña) | ACC-032 |
| Cambiar, agregar o quitar un factor; generar códigos | No pide reconfirmar: exige **haber pasado el factor en esta sesión** | ACC-036; ADR-0008 §9 (7.5.1, desviación aceptada) |
| Cerrar otra sesión o todas | **Sí** | D-0008-1 |

## Preguntas de este guion

Contestadas por David el 2026-12-14: P-PAN-01, P-PAN-03 a P-PAN-09 y P-PAN-35 (tabla del `README.md`). **Sigue
abierta** la P-PAN-33, que pasa a la sesión principal.

---

## Texto para Claude Design

> Copia desde aquí hasta el final y pégalo en Claude Design.

Diseña el prototipo de las pantallas de **entrada** de LABDEN, un sistema web en español para laboratorios dentales.
Usa el sistema de diseño del proyecto si está cargado; si no, un estilo sobrio y claro, con buen contraste, que
funcione en computadora y en teléfono. Todo el texto va en español de México, en lenguaje llano. Usa solo los datos de
ejemplo que doy aquí: son inventados.

**Datos de ejemplo:** persona «Ana Ejemplo», correo `ana@ejemplo.test`; laboratorios «Laboratorio Dental Aurora» y
«Prótesis Dentales Prisma».

**Pantallas que necesito (cada una con sus estados: normal, cargando, error y éxito):**

1. **Entrar.** Campos «Correo» y «Contraseña» (con botón para ver lo escrito; se puede pegar). Botón «Entrar». Enlace
   «¿Olvidaste tu contraseña?». Sin «Crear cuenta» y sin «Recordarme».
   - Error de campo: «Escribe tu correo.», «Escribe tu contraseña.», «Revisa el correo: parece incompleto.»
   - Error único cuando no entra, sea cual sea la causa: «No pudimos iniciar tu sesión. Revisa tu correo y tu
     contraseña. Si ya lo intentaste varias veces, espera unos minutos antes de volver a intentar.» No muestres
     contadores de intentos ni tiempos de espera.
   - Servicio ocupado: «Hay mucha gente entrando en este momento. Intenta de nuevo en unos segundos.»
   - Cargando: botón apagado con «Entrando…».
2. **Pasar el segundo factor.** Título «Confirma con tu segundo factor». Botón principal «Usar mi llave de acceso».
   Alternativa: campo «Código de 6 dígitos». Enlace «Usar un código de respaldo» (cambia el campo). Enlace «Perdí mi
   segundo factor y mis códigos». Botón «Salir».
   - Error: «Ese código no sirvió. Revisa que sea el más reciente; si ya lo intentaste varias veces, espera unos
     minutos.»
   - Error de la llave: «No pudimos usar tu llave de acceso. Intenta de nuevo o usa otro método.»
   - Si el paso venció, vuelve a «Entrar» con: «Hay que empezar de nuevo: escribe otra vez tu correo y tu contraseña.»
3. **Pedir el reinicio del segundo factor.** Texto fijo: «Si perdiste tu segundo factor y tus códigos de respaldo, pide
   que te lo reinicien. Lo atiende una persona que administra los accesos del laboratorio que elijas. Mientras tanto no
   podrás trabajar en ningún laboratorio.» Aviso: «Si administras los accesos de algún laboratorio, este reinicio no te devuelve ese permiso.» Lista para
   elegir uno de los dos laboratorios de ejemplo. Botón «Pedir el reinicio».
   - Éxito: «Solicitud enviada. Si nadie la atiende, vence a las 72 horas de haberla pedido.» y aparece «Cancelar
     solicitud».
   - Vacío: «No tienes ningún laboratorio activo donde pedirlo.»
   - Demasiadas veces: «Ya pediste esto varias veces. Espera unos minutos antes de volver a intentar.»
4. **Elegir laboratorio.** Título «¿Con qué laboratorio vas a trabajar?». Los dos laboratorios de ejemplo como botones
   grandes, solo con su nombre. Pie: «Para cambiar de laboratorio después, sal y vuelve a entrar.» Botón «Salir».
   - Vacío: «Tu cuenta no tiene ningún laboratorio activo. Si crees que es un error, habla con tu laboratorio.»
   - Cargando: «Abriendo Laboratorio Dental Aurora…».
5. **Mi segundo factor** (dentro de «Mi cuenta», con sesión abierta). Dibuja el recorrido completo:
   - Sin factor: «Todavía no tienes segundo factor. Es una comprobación extra, además de tu contraseña.» y el botón
     «Configurar mi segundo factor». Variante con aviso: «Tu trabajo en este laboratorio necesita un segundo factor.
     Hasta que lo configures no podrás usar algunas funciones.»
   - Enlace enviado: «Te mandamos un enlace a tu correo. Ábrelo **en este mismo navegador**. Vence en 15 minutos.» y
     «Mandar otro enlace».
   - Página del enlace: un solo botón «Continuar». Variante de error: «Este enlace ya no sirve. Puede que haya vencido,
     que ya se haya usado o que lo abrieras en otro navegador. Pide uno nuevo desde "Mi segundo factor".»
   - Elegir método: «Llave de acceso (recomendado)» o «Aplicación de códigos».
   - Aplicación de códigos: un código QR de adorno, la clave para escribirla a mano y el campo «Código de 6 dígitos».
     Error: «Ese código no coincide. Escribe el que muestra tu aplicación ahora.»
   - Códigos de respaldo: 10 códigos inventados, botones «Copiar» y «Descargar», el texto «Guarda estos códigos en un
     lugar seguro. Cada uno sirve una sola vez y **no los volveremos a mostrar**.» y la casilla «Ya los guardé».
   - Éxito: «Listo: tu segundo factor quedó configurado. Cerramos tus otras sesiones abiertas.»
   - Con factor: la lista de sus métodos (una llave de acceso y una aplicación), con «Agregar otro», «Quitar» y
     «Generar códigos nuevos». Al quitar el último: «Vas a quitar tu único segundo factor. Se borrarán tus códigos de
     respaldo y se cerrarán tus otras sesiones.»
6. **Mis sesiones** (dentro de «Mi cuenta»). Lista con tres sesiones de ejemplo: dispositivo aproximado («Chrome en
   Windows», «Safari en iPhone»), cuándo entró y laboratorio; una marcada «Esta sesión». Botón «Cerrar» en las otras y
   «Cerrar todas las sesiones». Vacío: «Solo tienes abierta esta sesión.»
7. **Ventana «Confirma que eres tú»** (aparece al cerrar otra sesión), en dos variantes. Las dos llevan el resumen de
   la acción, los botones «Confirmar» y «Cancelar» y el pie «Esta confirmación vale solo para esta acción.» Error en las
   dos: «No pudimos confirmar que eres tú. Intenta de nuevo.»
   - Para quien tiene segundo factor: botón «Usar mi llave de acceso» y campo «Código de 6 dígitos».
   - Para quien no lo tiene: un solo campo, «Tu contraseña».
   - En ninguna de las dos se ofrece «usar un código de respaldo».
8. **Página de inicio mínima** (lo primero que se ve al entrar al laboratorio). Título «Laboratorio Dental Aurora» y
   «Hola, Ana Ejemplo.» Menú con cuatro entradas: «Equipo y accesos», «Dentistas del portal», «Configuración» y
   «Bitácora». Una entrada «Mi cuenta» y el botón «Salir».
   - Variante con un aviso arriba, que se puede cerrar: «Tu trabajo en este laboratorio necesita un segundo factor.
     Configúralo para usar todas tus funciones.» con los botones «Configurar ahora» y «Cerrar».
   - Variante de una persona sin permisos: sin entradas de menú y el texto «Todavía no tienes funciones asignadas en
     este laboratorio. Habla con quien administra los accesos.»

**En todas las pantallas con sesión:** un botón «Salir» siempre a la vista.

**No dibujes:** registro de cuentas nuevas, «recordarme», entrar con Google u otras redes, códigos por SMS, ni un
selector para cambiar de laboratorio dentro de la sesión.
