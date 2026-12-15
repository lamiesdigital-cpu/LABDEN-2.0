# Guion 7 — Correos de los cimientos

- **Estado:** borrador para aprobación de David. Lo pidió David el 2026-12-14 (respuesta a P-PAN-02): los correos de
  los cimientos con el mismo formato de los guiones (regla, redacción propuesta y pregunta). David contestó P-PAN-37 a
  P-PAN-41 ese mismo día y sus respuestas ya están aplicadas. Los textos (`M-7.…`) **no están aprobados**: son
  propuesta del agente.
- **Fecha:** 2026-12-14 · **Convenciones:** `README.md` de esta carpeta.
- **Para qué sirve:** fijar qué correos manda el sistema en los cimientos, a quién, cuándo y qué dicen. El paso P5b
  (enlaces, correo e invitaciones) los necesita.
- **SPEC que cubre:** GEN-006, GEN-031, GEN-032, GEN-033, GEN-036, GEN-130; ACC-032, ACC-033, ACC-036, ACC-041,
  ACC-050, ACC-052, ACC-057, ACC-070; LAB-004, LAB-006, LAB-016; ADR-0008 §4 (enlaces) y D-0008-13; plan de cimientos
  D7 y A11; plan de P5 (T15 y T16).
- **Lo que no es:** no es la SPEC de notificaciones (NOT), que no existe todavía. Cuando exista, manda ella.

## Los correos

| # | Correo | Quién lo recibe | Cuándo sale | Vigencia del enlace | Regla |
|---|---|---|---|---|---|
| 7.1 | Invitación | La persona invitada: personal, dentista del portal o dueño de un laboratorio nuevo | Al invitar o reenviar | 72 horas, un solo uso | GEN-031, ACC-050, ACC-052, ACC-070, LAB-004, LAB-006 |
| 7.2 | Activación del primer operador | El primer operador de la plataforma | Al correr la instalación | 15 minutos, un solo uso | Plan de cimientos A11 y D8; ADR-0008 §9 (6.3.2) |
| 7.3 | Recuperación de contraseña | La persona dueña de la cuenta | Cuando ella lo pide (guion 3.1) o cuando se lo manda quien administra los accesos (guion 4.5) | 15 minutos, un solo uso | GEN-036, ACC-012, ACC-041 |
| 7.4 a | Aviso: se pidió el reinicio de tu segundo factor | La persona dueña de la cuenta | En cuanto se crea la solicitud | Sin enlace | ACC-032, D-0008-13 |
| 7.4 b | Enlace para configurar tu segundo factor | La persona dueña de la cuenta | Al empezar la primera alta, o cuando otra persona le reinició el factor (ese correo es también el aviso de que la solicitud se atendió) | 15 minutos, un solo uso | ACC-032, ACC-033, ACC-036, D-ACC-18 |
| 7.4 c | Aviso: cerraron tus sesiones en un laboratorio | La persona afectada | Cuando quien administra los accesos cierra sus sesiones | Sin enlace | ACC-057 |
| 7.4 d | Aviso: cambiaron los contactos de rescate | Quienes administran los accesos y los contactos anteriores | Al cambiar los contactos | Sin enlace | LAB-016 |
| 7.5 a | Aviso: tu contraseña cambió | La persona dueña de la cuenta | Cuando la contraseña ya cambió | Sin enlace | Decidido por David (2026-12-14, P-PAN-38); la SPEC todavía no lo pide |
| 7.5 b | Aviso: se dio de alta un segundo factor | La persona dueña de la cuenta | Al quedar dado de alta | Sin enlace | Igual |
| 7.5 c | Aviso: se quitó un segundo factor | La persona dueña de la cuenta | Al quitarlo | Sin enlace | Igual |

Los correos 7.1 a 7.3 y 7.4 b son de P5b. Los avisos 7.4 a, c y d y los de 7.5 salen con el paso que construye su
acción.

## Reglas comunes a todos los correos

| Tema | Regla | De dónde sale |
|---|---|---|
| El enlace | Tiene la forma `https://…/auth/enlace#<token>`: el token va después de `#`, así no queda en los registros del servidor | ADR-0008 §4; plan de P5, T15 y T16 |
| La página del enlace | No hace nada sola: muestra un botón y solo al pulsarlo se usa el enlace | ADR-0008 §4 |
| Un enlace nuevo | Deja sin efecto los anteriores del mismo tipo | ADR-0008 §4, ACC-041, ACC-052 |
| No revela si una cuenta existe | El correo de recuperación **solo sale** si la cuenta existe y está activa; si no, no sale ninguno y la pantalla responde igual. La invitación dice lo mismo tenga o no cuenta ese correo | GEN-032, GEN-036, GEN-006 |
| Nada de otros laboratorios | Ningún correo dice con qué otros laboratorios trabaja la persona | GEN-006, ACC-057 |
| Freno | Recuperación, enlace del segundo factor y avisos: como máximo 1 cada 5 minutos por cuenta. Pedir de más no manda otro | GEN-033, ACC-033, D-ACC-22, D-ACC-24 |
| Nunca van en un correo | Contraseñas, códigos del segundo factor, códigos de respaldo | GEN-040, ACC-040 |
| Idioma | Español | `AGENTS.md` §8 |

**Propuestas del agente** (no son regla de la SPEC):

- **Sin datos personales de más:** el saludo no lleva el nombre de la persona («Hola:»); el correo no dice sus roles,
  su puesto ni quién más está en el laboratorio; los avisos no traen el dispositivo, la dirección de internet ni el
  lugar.
- **El asunto no lleva el nombre del laboratorio ni el de ninguna persona:** el asunto se ve en notificaciones y
  pantallas bloqueadas.
- Cada correo con enlace dice **cuánto dura** y que **sirve una sola vez**.
- Cada correo dice **qué hacer si la persona no lo pidió**.
- Solo texto y un botón: sin imágenes de rastreo ni enlaces a otros sitios.

Todos terminan con el mismo pie (M-7.00): «Este correo lo manda LABDEN de forma automática. No respondas a este
mensaje.»

**Remitente (decidido por David, 2026-12-14, P-PAN-37):** los correos salen con el nombre **«LABDEN»** y desde una
**dirección de «no responder» del dominio**. Cuál es esa dirección depende del dominio, que sigue sin decidir (P-STG-1
del plan de staging); la forma exacta (por ejemplo `no-responder@…`) es propuesta del agente.

**A quién acudir (decidido por David, 2026-12-14, P-PAN-41):** los avisos dicen «cambia tu contraseña» y, si aplica,
«habla con tu laboratorio». No llevan correo ni teléfono de ayuda.

---

## 7.1 Invitación

**Regla:** la invitación es personal, de un solo uso y vence a las 72 horas (GEN-031). El mismo correo sirve tenga o no
cuenta la persona invitada (GEN-006): por eso el texto ofrece los dos caminos, igual que la pantalla (guion 2.2;
decidido por David, 2026-12-14, P-PAN-10). Reenviar manda una nueva y la anterior deja de servir (ACC-052, LAB-006).

Tres variantes, que solo cambian una frase:

| Clave | Variante | Asunto | Texto (redacción propuesta) |
|---|---|---|---|
| M-7.10 | Personal del laboratorio (ACC-050) | «Te invitaron a LABDEN» | «Hola: **{laboratorio}** te invitó a formar parte de su equipo en LABDEN. Para aceptar, abre este enlace: [Aceptar la invitación]. El enlace vence en 72 horas y sirve una sola vez. Si ya tienes cuenta en LABDEN, entra con ella; si no, vas a crear una. Si no esperabas esta invitación, no hagas nada: sin el enlace nadie puede aceptarla.» |
| M-7.11 | Dentista del portal (ACC-070) | «Te invitaron a LABDEN» | Igual que M-7.10, con la primera frase: «**{laboratorio}** te invitó a su portal para dentistas en LABDEN.» |
| M-7.12 | Dueño de un laboratorio nuevo (LAB-004) | «Tu laboratorio en LABDEN está listo» | Igual que M-7.10, con la primera frase: «Tu laboratorio **{laboratorio}** ya está dado de alta en LABDEN. Acepta esta invitación para empezar a administrarlo.» |

El correo **no** dice qué roles tendrá la persona. **Tampoco nombra a quien la invitó: solo al laboratorio** (decidido
por David, 2026-12-14, P-PAN-40).

## 7.2 Activación del primer operador

**Regla:** el primer operador de la plataforma nace sin contraseña y la fija con un enlace de un solo uso, que vence a
los 15 minutos. El enlace sale por correo y **nunca** aparece en la salida del script de instalación (plan de
cimientos A11; plan de P5, prueba 35). Si vence, hay que volver a emitirlo, y eso invalida el anterior.

| Clave | Asunto | Texto (redacción propuesta) |
|---|---|---|
| M-7.20 | «Activa tu cuenta de LABDEN» | «Hola: se creó tu cuenta de operador de LABDEN. Para activarla, abre este enlace y elige tu contraseña: [Activar mi cuenta]. El enlace vence en 15 minutos y sirve una sola vez. Si vence, pide que vuelvan a correr la instalación. Después de entrar, configura tu segundo factor: lo necesitas para trabajar. Si no esperabas este correo, no abras el enlace y avisa a quien administra LABDEN.» |

El enlace lleva a la pantalla 3.2 del guion 3 («Elige una contraseña nueva»).

**Por decidir, no aquí:** cómo se crea el primer operador en staging y en producción, donde hoy ese paso no corre
(decisión D-STG-11 y pregunta P-STG-5 de `docs/planes/despliegue-staging.md`).

## 7.3 Recuperación de contraseña

**Regla:** el enlace es de un solo uso y vence a los 15 minutos. Solo sale para cuentas que existen y están activas; la
pantalla responde lo mismo en todos los casos (GEN-032, GEN-036). Como máximo 1 cada 5 minutos por cuenta, y un enlace
nuevo invalida los anteriores. Cuando lo manda quien administra los accesos de un laboratorio (ACC-041), sale el mismo
enlace, con un tope de 20 al día por laboratorio.

| Clave | Asunto | Texto (redacción propuesta) |
|---|---|---|
| M-7.30 | «Elige una contraseña nueva para LABDEN» | «Hola: alguien pidió cambiar la contraseña de tu cuenta de LABDEN. Para elegir una nueva, abre este enlace: [Elegir mi contraseña]. El enlace vence en 15 minutos y sirve una sola vez. Al cambiarla se cierran todas tus sesiones. Si no fuiste tú, no hagas nada: tu contraseña sigue siendo la misma.» |

| M-7.31 | «Elige una contraseña nueva para LABDEN» | «Hola: **{laboratorio}** pidió que elijas una contraseña nueva para tu cuenta de LABDEN. Para elegirla, abre este enlace: [Elegir mi contraseña]. El enlace vence en 15 minutos y sirve una sola vez. Al cambiarla se cierran todas tus sesiones. Si no esperabas este correo, no hagas nada: tu contraseña sigue siendo la misma; si quieres saber por qué llegó, habla con tu laboratorio.» |

- **M-7.30** es el que sale cuando lo pide la propia persona (guion 3.1). Dice «alguien pidió» porque el sistema no
  sabe si fue ella.
- **M-7.31** es el que sale cuando lo manda quien administra los accesos (guion 4.5). **Decidido por David
  (2026-12-14, P-PAN-39): el correo dice que lo pidió su laboratorio, con el nombre del laboratorio.** Nombra solo a
  ese laboratorio, nunca a los demás con los que trabaje la persona (GEN-006), y no nombra a quien lo mandó (propuesta
  del agente, por coherencia con P-PAN-40). El asunto es el mismo y no lleva el nombre del laboratorio (propuesta).
- Cuando la contraseña ya cambió sale además el aviso 7.5 a (P-PAN-38).

## 7.4 Avisos de seguridad

### a) Se pidió el reinicio de tu segundo factor

**Regla:** se le avisa a la persona por correo **en cuanto se crea** la solicitud, para que sepa si la pidió otra
persona con su contraseña (ACC-032, D-0008-13). Como máximo un aviso cada 5 minutos (D-ACC-24). La solicitud vence a
las 72 horas.

| Clave | Asunto | Texto (redacción propuesta) |
|---|---|---|
| M-7.40 | «Se pidió reiniciar tu segundo factor» | «Hola: desde tu cuenta de LABDEN se pidió reiniciar tu segundo factor. La solicitud vence en 72 horas si nadie la atiende. Si fuiste tú, no tienes que hacer nada más. **Si no fuiste tú, alguien conoce tu contraseña:** entra a LABDEN, cancela la solicitud y cambia tu contraseña.» |

El correo **no** dice en qué laboratorio se pidió (propuesta del agente: lo ve la persona al entrar; así el correo no
cuenta con qué laboratorios trabaja).

### b) Enlace para configurar tu segundo factor

**Regla:** la primera alta de un segundo factor, y el alta después de que otra persona lo reinició, exigen abrir antes
un enlace de un solo uso que llega al correo y vence a los 15 minutos (ACC-033, ACC-036). El enlace que **la persona
pide desde su sesión** (M-7.41) solo sirve en el navegador y en la sesión donde se pidió (ADR-0008 §4). Pedir otro:
como máximo 1 cada 5 minutos (D-ACC-22).

| Clave | Caso | Asunto | Texto (redacción propuesta) |
|---|---|---|---|
| M-7.41 | La persona empezó el alta | «Tu enlace para configurar el segundo factor» | «Hola: para configurar tu segundo factor en LABDEN, abre este enlace **en el mismo navegador donde lo pediste**: [Continuar]. Vence en 15 minutos y sirve una sola vez. Si no lo pediste tú, no lo abras y cambia tu contraseña.» |
| M-7.42 | Otra persona le reinició el factor | «Reiniciaron tu segundo factor» | «Hola: tu segundo factor de LABDEN se reinició porque lo pediste. Para configurar uno nuevo, entra a LABDEN y abre este enlace **en ese mismo navegador**: [Continuar]. Vence en 15 minutos y sirve una sola vez; si vence, pide otro desde "Mi segundo factor". Si no pediste este reinicio, cambia tu contraseña y habla con tu laboratorio.» |

**El enlace que sale al reiniciar (M-7.42) es distinto de los demás** (ADR-0008 §4): como lo dispara quien administra
los accesos, no nace atado a una sesión. Lo puede usar **una sesión de esa cuenta abierta después del reinicio** y que
todavía no tenga factor; al usarlo queda atado a esa sesión. Por eso el texto pide entrar primero. M-7.42 es además el
aviso que ACC-032 pide mandar a la persona cuando su solicitud se atiende.

### c) Cerraron tus sesiones en un laboratorio

**Regla:** cuando quien administra los accesos cierra las sesiones de otra persona en su laboratorio, se le avisa a esa
persona, **sin decir nada de sus otros laboratorios** (ACC-057). Como máximo un aviso cada 5 minutos (D-ACC-24).

| Clave | Asunto | Texto (redacción propuesta) |
|---|---|---|
| M-7.43 | «Se cerraron tus sesiones en un laboratorio» | «Hola: quien administra los accesos de **{laboratorio}** cerró tus sesiones abiertas en ese laboratorio. Puedes volver a entrar con tu correo y tu contraseña. Si no sabes por qué pasó, habla con tu laboratorio.» |

### d) Cambiaron los contactos de rescate

**Regla:** cambiar los contactos de rescate avisa a quienes administran los accesos del laboratorio **y a los contactos
anteriores** (LAB-016). En la bitácora el cambio se anota como «cambió», sin el valor anterior ni el nuevo.

| Clave | Asunto | Texto (redacción propuesta) |
|---|---|---|
| M-7.44 | «Cambiaron los contactos de rescate de un laboratorio» | «Hola: los contactos de rescate de **{laboratorio}** en LABDEN se cambiaron el {fecha}. Estos contactos reciben el aviso cuando alguien pide recuperar el acceso al laboratorio. Si administras los accesos y no reconoces este cambio, entra a LABDEN y revísalos en "Configuración". Si recibes esto porque eras el contacto anterior, ya no recibirás esos avisos.» |

El correo **no** trae el correo ni el teléfono anteriores ni los nuevos (propuesta del agente, coherente con LAB-016).
El aviso al **teléfono** de rescate lo resuelve la SPEC de NOT (pendiente en la SPEC de LAB).

## 7.5 Avisos de cambios en tu cuenta

**Decidido por David (2026-12-14, P-PAN-38):** se avisa por correo a la persona cuando **cambia su contraseña** y
cuando **se da de alta o se quita un segundo factor**. **La SPEC todavía no lo pide** (ni la de ACC ni ADR-0008): hace
falta escribir el requisito antes de construirlo; va en «Para la sesión principal» del PR. Los movimientos siguen
quedando además en el registro de la cuenta (ACC-081; guion 6).

Lo que sigue es **propuesta del agente** para poder dibujarlos; David decidió que el aviso existe, no estos detalles:
- No llevan enlace ni botón: dicen qué hacer entrando a LABDEN.
- No dicen el dispositivo, la dirección de internet ni el lugar, ni qué tipo de factor fue.
- No nombran ningún laboratorio: la cuenta es una sola para todos.
- El aviso sale **después** de que el cambio ocurrió, sea quien sea quien lo hizo.
- Si se les aplica el mismo freno que a los demás avisos (1 cada 5 minutos, D-ACC-24) lo dice la SPEC al escribir el
  requisito.

| Clave | Caso | Asunto | Texto (redacción propuesta) |
|---|---|---|---|
| M-7.50 | La contraseña cambió | «Tu contraseña de LABDEN cambió» | «Hola: la contraseña de tu cuenta de LABDEN se cambió hace un momento y se cerraron todas tus sesiones. Si fuiste tú, no tienes que hacer nada más. Si no fuiste tú, alguien entró a tu correo o a tu cuenta: pide una contraseña nueva desde la pantalla de entrada de LABDEN y habla con tu laboratorio.» |
| M-7.51 | Se dio de alta un segundo factor | «Se agregó un segundo factor a tu cuenta» | «Hola: se agregó un segundo factor a tu cuenta de LABDEN. Si fuiste tú, no tienes que hacer nada más. Si no fuiste tú, cambia tu contraseña, entra a "Mi segundo factor" y quita el que no reconozcas; si no puedes entrar, habla con tu laboratorio.» |
| M-7.52 | Se quitó un segundo factor | «Se quitó un segundo factor de tu cuenta» | «Hola: se quitó un segundo factor de tu cuenta de LABDEN. Si fuiste tú, no tienes que hacer nada más. Si no fuiste tú, cambia tu contraseña y revisa "Mi segundo factor"; si no puedes entrar, habla con tu laboratorio.» |

**Lecturas del agente, por confirmar:** el reinicio que hace otra persona ya tiene su propio correo (M-7.42), así que
no manda además M-7.52; y el alta que sigue a ese reinicio sí manda M-7.51.

**Lo que queda por definir al escribir el requisito** (lo señaló `revisor-spec`; no está decidido):
- Si elegir la **primera** contraseña al aceptar una invitación manda M-7.50. Propuesta del agente: no, porque la
  cuenta es nueva y no hay sesiones que cerrar.
- Qué dicen estos avisos al **operador de la plataforma**, que no tiene laboratorio: «habla con tu laboratorio» no le
  aplica (David aceptó esa frase «si aplica», P-PAN-41). Propuesta: para esa cuenta la frase se omite.
- En M-7.31 y en estos avisos, «tu laboratorio» es ambiguo para quien trabaja con varios. En M-7.31 se puede leer como
  el que el correo nombra; en los de 7.5 no se nombra ninguno. Se ve en el prototipo.

## Lo que no se manda en los cimientos

- Aviso de entrada desde un dispositivo nuevo: la SPEC no lo pide y David no lo pidió.
- Aviso a quien administra los accesos de que alguien pidió un reinicio: lo ve en la lista de la pantalla del equipo
  (guion 4.5; decidido por David, 2026-12-14, P-PAN-20).
- Ningún correo a un correo que no tiene cuenta, salvo la invitación.
- Los avisos del rescate (GEN-051) y los de los módulos de trabajo: ola 1b y SPEC de NOT.

## Preguntas de este guion

P-PAN-37 a P-PAN-41, **contestadas por David el 2026-12-14** (tabla del `README.md`). La última columna de aquí es lo
que el guion hacía antes de la respuesta:

| ID | Pregunta | Mientras tanto (antes de la respuesta) |
|---|---|---|
| P-PAN-37 | ¿Con qué nombre y desde qué dirección salen los correos? Depende del dominio (P-STG-1 del plan de staging) | «LABDEN» como nombre; la dirección queda en blanco |
| P-PAN-38 | ¿Se avisa por correo cuando cambia la contraseña, o cuando se da de alta o se quita un segundo factor? | No se mandan |
| P-PAN-39 | El enlace de contraseña que manda quien administra los accesos: ¿dice que lo pidió su laboratorio? | Idéntico al que pide la propia persona |
| P-PAN-40 | ¿El correo de invitación nombra a la persona que invita? | Solo el laboratorio |
| P-PAN-41 | En los avisos, ¿a quién acude la persona si no reconoce el movimiento? No hay canal de ayuda definido | «Cambia tu contraseña» y «habla con tu laboratorio»; sin correo ni teléfono de ayuda |

**Respuestas de David:** P-PAN-37, opción (a): «LABDEN» y dirección de no responder del dominio. P-PAN-38, opción (c):
aviso al cambiar la contraseña y al dar de alta o quitar un segundo factor (sección 7.5). P-PAN-39, opción (b): el
correo dice que lo pidió su laboratorio, con su nombre (M-7.31). P-PAN-40 y P-PAN-41, opción (a): se acepta el
«mientras tanto».

---

## Texto para Claude Design

> Copia desde aquí hasta el final y pégalo en Claude Design.

Diseña el prototipo de los **correos** que manda LABDEN, un sistema web en español para laboratorios dentales. Son
correos sobrios, de solo texto con un botón: sin fotos, sin imágenes de adorno y sin enlaces a otros sitios. Tienen
que leerse bien en el teléfono. Todo en español de México, en lenguaje llano. Usa solo estos datos de ejemplo, que son
inventados.

**Datos de ejemplo:** laboratorio «Laboratorio Dental Aurora»; remitente «LABDEN», desde una dirección de «no
responder» (deja la dirección como «no-responder@ejemplo.test»).

**Cada correo lleva:** el asunto, el saludo «Hola:» (sin nombre), el texto, un solo botón cuando hay enlace, y al final
el pie «Este correo lo manda LABDEN de forma automática. No respondas a este mensaje.»

1. **Invitación.** Asunto: «Te invitaron a LABDEN». Texto: «**Laboratorio Dental Aurora** te invitó a formar parte de
   su equipo en LABDEN. Para aceptar, abre este enlace:» Botón «Aceptar la invitación». Después: «El enlace vence en 72
   horas y sirve una sola vez. Si ya tienes cuenta en LABDEN, entra con ella; si no, vas a crear una. Si no esperabas
   esta invitación, no hagas nada: sin el enlace nadie puede aceptarla.»
   - Variante para un dentista: «**Laboratorio Dental Aurora** te invitó a su portal para dentistas en LABDEN.»
   - Variante para el dueño de un laboratorio nuevo, con el asunto «Tu laboratorio en LABDEN está listo»: «Tu
     laboratorio **Laboratorio Dental Aurora** ya está dado de alta en LABDEN. Acepta esta invitación para empezar a
     administrarlo.»
2. **Activación del primer operador.** Asunto: «Activa tu cuenta de LABDEN». Texto: «Se creó tu cuenta de operador de
   LABDEN. Para activarla, abre este enlace y elige tu contraseña:» Botón «Activar mi cuenta». Después: «El enlace
   vence en 15 minutos y sirve una sola vez. Si vence, pide que vuelvan a correr la instalación. Después de entrar,
   configura tu segundo factor: lo necesitas para trabajar. Si no esperabas este correo, no abras el enlace y avisa a
   quien administra LABDEN.»
3. **Recuperación de contraseña.** Asunto: «Elige una contraseña nueva para LABDEN». Texto: «Alguien pidió cambiar la
   contraseña de tu cuenta de LABDEN. Para elegir una nueva, abre este enlace:» Botón «Elegir mi contraseña». Después:
   «El enlace vence en 15 minutos y sirve una sola vez. Al cambiarla se cierran todas tus sesiones. Si no fuiste tú, no
   hagas nada: tu contraseña sigue siendo la misma.»
   - Variante cuando lo manda el laboratorio, con el mismo asunto y el mismo botón: «**Laboratorio Dental Aurora**
     pidió que elijas una contraseña nueva para tu cuenta de LABDEN. Para elegirla, abre este enlace:» Después: «El
     enlace vence en 15 minutos y sirve una sola vez. Al cambiarla se cierran todas tus sesiones. Si no esperabas este
     correo, no hagas nada: tu contraseña sigue siendo la misma; si quieres saber por qué llegó, habla con tu
     laboratorio.»
4. **Aviso: se pidió reiniciar tu segundo factor** (sin botón). Asunto: «Se pidió reiniciar tu segundo factor». Texto:
   «Desde tu cuenta de LABDEN se pidió reiniciar tu segundo factor. La solicitud vence en 72 horas si nadie la atiende.
   Si fuiste tú, no tienes que hacer nada más. **Si no fuiste tú, alguien conoce tu contraseña:** entra a LABDEN,
   cancela la solicitud y cambia tu contraseña.»
5. **Enlace para configurar el segundo factor.** Asunto: «Tu enlace para configurar el segundo factor». Texto: «Para
   configurar tu segundo factor en LABDEN, abre este enlace **en el mismo navegador donde lo pediste**:» Botón
   «Continuar». Después: «Vence en 15 minutos y sirve una sola vez. Si no lo pediste tú, no lo abras y cambia tu
   contraseña.»
6. **Aviso: cerraron tus sesiones** (sin botón). Asunto: «Se cerraron tus sesiones en un laboratorio». Texto: «Quien
   administra los accesos de **Laboratorio Dental Aurora** cerró tus sesiones abiertas en ese laboratorio. Puedes
   volver a entrar con tu correo y tu contraseña. Si no sabes por qué pasó, habla con tu laboratorio.»
7. **Aviso: cambiaron los contactos de rescate** (sin botón). Asunto: «Cambiaron los contactos de rescate de un
   laboratorio». Texto: «Los contactos de rescate de **Laboratorio Dental Aurora** en LABDEN se cambiaron el 14 de
   diciembre de 2026. Estos contactos reciben el aviso cuando alguien pide recuperar el acceso al laboratorio. Si
   administras los accesos y no reconoces este cambio, entra a LABDEN y revísalos en "Configuración". Si recibes esto
   porque eras el contacto anterior, ya no recibirás esos avisos.»
8. **Aviso: tu contraseña cambió** (sin botón). Asunto: «Tu contraseña de LABDEN cambió». Texto: «La contraseña de tu
   cuenta de LABDEN se cambió hace un momento y se cerraron todas tus sesiones. Si fuiste tú, no tienes que hacer nada
   más. Si no fuiste tú, alguien entró a tu correo o a tu cuenta: pide una contraseña nueva desde la pantalla de
   entrada de LABDEN y habla con tu laboratorio.»
9. **Aviso: se agregó un segundo factor** (sin botón). Asunto: «Se agregó un segundo factor a tu cuenta». Texto: «Se
   agregó un segundo factor a tu cuenta de LABDEN. Si fuiste tú, no tienes que hacer nada más. Si no fuiste tú, cambia
   tu contraseña, entra a "Mi segundo factor" y quita el que no reconozcas; si no puedes entrar, habla con tu
   laboratorio.»
10. **Aviso: se quitó un segundo factor** (sin botón). Asunto: «Se quitó un segundo factor de tu cuenta». Texto: «Se
    quitó un segundo factor de tu cuenta de LABDEN. Si fuiste tú, no tienes que hacer nada más. Si no fuiste tú, cambia
    tu contraseña y revisa "Mi segundo factor"; si no puedes entrar, habla con tu laboratorio.»

**No dibujes:** el nombre de la persona en el saludo, sus roles, direcciones de internet, dispositivos ni ubicaciones,
contraseñas ni códigos, más de un botón por correo, ni enlaces de «ver en el navegador» o de redes sociales.
