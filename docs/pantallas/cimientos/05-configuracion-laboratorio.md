# Guion 5 — Configuración del laboratorio

- **Estado:** borrador. Lleva aplicadas las respuestas de David del 2026-12-14 al paquete P-PAN (tabla del `README.md`).
  Los textos exactos de los mensajes (`M-…`) **no están aprobados**: David los ve en el prototipo.
- **Fecha:** 2026-12-13; respuestas aplicadas el 2026-12-14 · **Convenciones:** `README.md` de esta carpeta.
- **Para qué sirve:** que el laboratorio vea y cambie sus propios datos (nombre, logotipo, zona horaria), sus contactos
  de rescate, cuánto duran las sesiones de su gente y si sus dentistas independientes usan el portal. Además, la
  pantalla mínima con la que el operador de la plataforma crea laboratorios.
- **SPEC que cubre:** GEN-003, GEN-004, GEN-037, GEN-039, GEN-051, GEN-052, GEN-120; LAB-010 a LAB-016, LAB-020 a
  LAB-023, LAB-R02 a LAB-R05; GEN-007 y ACC-070 (interruptor del portal, 5.4: **la SPEC de LAB todavía no tiene ese
  requisito**); LAB-001 a LAB-007 (pantalla del operador, 5.5).

## Quién ve qué

| Quién | Ve | Cambia | Regla |
|---|---|---|---|
| Quien tiene «configurar el laboratorio» (Administrador y Gerente de partida) | Nombre, logotipo, zona horaria y el interruptor del portal (5.4) | Esos cuatro | LAB-R03, LAB-015; interruptor: decidido por David, 2026-12-14, P-PAN-23 |
| Quien administra los accesos (permiso protegido) | Además: contactos de rescate y límite de sesión | Contactos de rescate y límite de sesión, **con reconfirmación**. Nombre, logotipo y zona horaria solo si además tiene «configurar el laboratorio» | LAB-R02, LAB-015, LAB-023 |
| El resto del personal | Nombre, logotipo y zona horaria, sin poder cambiarlos | Nada | LAB-R04, D-LAB-10 |
| Usuarios del portal | Nombre y logotipo | Nada | LAB-R05 |
| Operador de la plataforma | Nada de esto: no cambia la configuración de un laboratorio. Su pantalla es la 5.5 | Nada | LAB-R01 |

La pantalla es **una sola**, con cuatro bloques (5.1 a 5.4). Cada bloque solo aparece para quien lo puede ver. La dirección no lleva
ningún identificador: el laboratorio sale de la sesión (LAB-010).

**Todo cambio queda en la bitácora** (LAB-016). Los contactos de rescate se registran como «cambió», sin el valor
anterior ni el nuevo; el nombre, la zona horaria y el límite de sesión, con los dos valores.

---

## 5.1 Datos del laboratorio

| Campo | Obligatorio | Validación | Regla |
|---|---|---|---|
| Nombre | Sí | Que no esté vacío. **Puede repetirse** con el de otro laboratorio: el sistema nunca dice «ese nombre ya existe» | LAB-011 |
| Logotipo | No | Tipos de archivo y tamaño máximo: los fija la SPEC de ARC, que no existe. **Se dibuja el lugar y subirlo queda «en espera»** hasta que exista ARC (decidido por David, 2026-12-14, P-PAN-24) | LAB-012 |
| Zona horaria | Sí | Una zona válida de la lista estándar | LAB-014 |

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| — | Cargando | Campos en espera |
| M-5.01 | Falta el nombre | «Escribe el nombre del laboratorio.» |
| M-5.02 | Zona horaria inválida | «Elige una zona horaria de la lista.» |
| M-5.03 | Ayuda bajo la zona horaria | «Se usa para las fechas del laboratorio: vencimientos y reportes por día.» |
| M-5.04 | Logotipo en espera (mientras no exista ARC) | «Pronto podrás subir tu logotipo.» |
| M-5.05 | Éxito | «Datos guardados.» |
| M-5.06 | Solo lectura (sin el permiso) | Los campos se ven sin poder editarse y sin botón «Guardar». Sin mensaje |
| M-0.03 | Intentó guardar sin permiso | (mensaje común) |

No pide reconfirmación (LAB-015 solo la pide para los contactos).

## 5.2 Contactos de rescate

**Quién lo ve:** solo quien administra los accesos. Para los demás el bloque **no existe** (LAB-R04; la base lo impone).

**Para qué sirven:** si la persona que administra los accesos pierde su cuenta y no hay otra, el aviso del rescate llega
a estos contactos, y cualquiera de ellos puede frenarlo (GEN-051).

| Campo | Obligatorio | Validación | Regla |
|---|---|---|---|
| Correo de rescate | Sí | Forma de correo. **No puede ser el correo de la cuenta de ninguna persona que administre los accesos** de este laboratorio. Tampoco un alias con `+` de uno de ellos (`ana+rescate@…` cuenta como `ana@…`) | LAB-013, D-LAB-5, D-LAB-13 |
| Teléfono de rescate | Sí | Solo dígitos, espacios y el signo «+» (decidido por David, 2026-12-14, P-PAN-25) | LAB-013 |

### Reglas

- Cambiarlos **pide reconfirmar** (LAB-015, GEN-039).
- Al cambiarlos **se avisa a quienes administran los accesos y a los contactos anteriores** (LAB-016).
- La pantalla **avisa** que otros proveedores de correo tienen alias que el sistema no puede reconocer (LAB-013).

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-5.10 | Explicación fija | «Si quien administra los accesos pierde su cuenta y no hay otra persona que los administre, avisamos a estos contactos antes de devolverle el acceso. Deben ser de alguien distinto, o de un buzón y un teléfono del laboratorio.» |
| M-5.11 | Aviso fijo (lo pide LAB-013) | «No uses un alias del correo de quien administra los accesos. Algunos proveedores de correo tienen alias que el sistema no puede reconocer: revísalo tú.» |
| M-5.12 | El correo coincide con el de alguien que administra los accesos | «Ese correo es el de una persona que administra los accesos. Usa uno distinto.» (junto al campo; 422) |
| M-5.13 | Falta un campo | «Escribe el correo de rescate.» / «Escribe el teléfono de rescate.» |
| M-5.15 | El teléfono trae otros caracteres | «Usa solo números, espacios y el signo +.» |
| M-5.14 | Éxito | «Contactos de rescate guardados. Avisamos a quienes administran los accesos y a los contactos anteriores.» |
| M-0.11 | Sin reconfirmar | (ventana de reconfirmar) |

## 5.3 Límite de sesión

**Quién lo ve:** solo quien administra los accesos (LAB-R04: los demás no lo ven; lo impone la API).

| Campo | Rango permitido | Regla |
|---|---|---|
| Cerrar la sesión tras este tiempo sin uso | De **10 a 30 minutos** | LAB-020, LAB-022, GEN-037 |
| Duración máxima de una sesión | De **1 a 12 horas** | LAB-020, LAB-022, GEN-037 |

### Reglas

- Solo se puede hacer **más estricto** que el de la plataforma (30 minutos sin uso, 12 horas), nunca más laxo, y nunca
  por debajo del mínimo (10 minutos, 1 hora) (LAB-020, LAB-022).
- Sin configurarlo, vale el de la plataforma (LAB-020).
- El cambio vale para **todas** las sesiones del laboratorio, también las que ya están abiertas, desde su siguiente
  clic (LAB-021).
- **Pide reconfirmar** y queda en la bitácora (LAB-023).
- **Decidido por David (2026-12-14, P-PAN-26):** el tiempo sin uso se elige en **minutos enteros** y hay un botón **«Usar el de la
  plataforma»**, que quita el límite propio. Lectura del agente, **confirmada por David el 2026-12-15**: la duración máxima se
  elige en horas enteras, como está en la tabla de arriba.

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-5.20 | Explicación fija | «Tu laboratorio puede cerrar las sesiones antes que el resto de LABDEN, nunca después.» |
| M-5.21 | Sin configurar | «Ahora usas el límite general: 30 minutos sin uso y 12 horas como máximo.» |
| M-5.22 | Valor fuera de rango | «Elige entre 10 y 30 minutos.» / «Elige entre 1 y 12 horas.» |
| M-5.23 | Aviso antes de confirmar | «El cambio vale de inmediato para todas las personas de tu laboratorio, también para quienes ya entraron. Si lo acortas, algunas sesiones pueden cerrarse ahora.» |
| M-5.24 | Éxito | «Límite de sesión guardado.» |

## 5.4 Portal para dentistas independientes

**Decidido por David (2026-12-14, P-PAN-23):** el interruptor que dice si los dentistas independientes del laboratorio
usan el portal (GEN-007; fila 1 de `docs/LISTA-ARRANQUE.md`) **vive en esta pantalla**. Lo cambia **quien puede cambiar
los datos del laboratorio** y el cambio **queda en la bitácora**. **No tiene valor de fábrica:** nace apagado y,
mientras esté apagado, **invitar al portal se rechaza** (ACC-070; guion 4.7).

**Falta en la SPEC:** la SPEC de LAB no tiene este requisito y la lista de acciones de la bitácora (AUD) no tiene esta
acción. Las dos cosas van en «Para la sesión principal»; hasta que la SPEC lo recoja, esto no se construye.

**Quién lo ve:** quien tiene «configurar el laboratorio» (lectura del agente de «quien puede cambiar los datos del
laboratorio»: es el permiso de LAB-015). Para los demás el bloque no aparece (propuesta).

| Elemento | Detalle |
|---|---|
| Interruptor «Nuestros dentistas independientes usan el portal» | Apagado al nacer el laboratorio. Encendido: se puede invitar al portal |
| Botón «Guardar» | — |

No pide reconfirmación: no está en la lista de GEN-052 (lectura del agente, **confirmada por David el 2026-12-14**).

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-5.40 | Explicación fija | «Decide si los dentistas que trabajan por su cuenta pueden entrar al portal de tu laboratorio. Mientras esté apagado no se les puede invitar.» |
| M-5.41 | Aviso antes de apagarlo, si ya hay dentistas en el portal | «Ya no se podrá invitar a más dentistas.» (qué pasa con los que ya entran no está en la SPEC: es parte del requisito que falta) |
| M-5.42 | Éxito | «Guardado.» |

## 5.5 Laboratorios (pantalla mínima del operador)

**Decidido por David (2026-12-14, P-PAN-27):** esta pantalla **sí entra en los cimientos**, en versión mínima. Al
entrar, el operador de la plataforma ve **solo «Laboratorios»** (la lista y «Crear laboratorio», con reconfirmación) y
**«Salir»**. Todo lo demás de la administración de la plataforma (ADM) sigue en la ola 1b. Cambia la lista de pantallas
de P10 del plan de cimientos: va en «Para la sesión principal».

**Quién la ve:** solo el operador de la plataforma, con su segundo factor pasado en esa sesión (LAB-001, LAB-002).

**Lectura del agente, confirmada por David el 2026-12-14:** el operador recién activado todavía no tiene segundo
factor (plan de P5, prueba 35) y lo necesita para usar esta pantalla. Llega a «Mi segundo factor» (guion 1.5) aunque
su menú solo traiga «Laboratorios» y «Salir»: el guion lo dibuja como el aviso M-0.07 con el botón «Configurar mi
segundo factor».

### La lista

| Columna (propuesta: la SPEC no fija columnas) | Detalle |
|---|---|
| Nombre | Puede repetirse (LAB-011) |
| Creado | Fecha |
| Dueño | «Invitación pendiente» o «Activado»: hace falta para saber si todavía se puede reenviar o corregir (LAB-006) |
| Acciones | Mientras el dueño no acepte: «Mandar la invitación otra vez» y «Corregir el correo del dueño» |

La lista no muestra datos de dentro de ningún laboratorio, ni deja entrar a uno: el modo acompañamiento es de la ola
1b.

### Crear laboratorio

| Campo | Obligatorio | Validación | Regla |
|---|---|---|---|
| Nombre del laboratorio | Sí | Puede repetirse | LAB-001, LAB-011 |
| Zona horaria | Sí | Válida | LAB-014 |
| Correo de rescate | Sí | Distinto del correo del dueño (también con alias `+`) | LAB-013 a |
| Teléfono de rescate | Sí | Solo dígitos, espacios y «+» (P-PAN-25) | LAB-013 |
| Correo del dueño | Sí | Forma de correo | LAB-001 |

- Crear **pide reconfirmar** (LAB-002, D-LAB-1). Si la bitácora falla, no se crea nada (LAB-007).
- El laboratorio nace con sus 7 roles (LAB-003) y el sistema manda la invitación al dueño, que vence a las 72 horas
  (LAB-004; su correo está en el guion 7).
- **La respuesta es la misma** exista o no una cuenta con el correo del dueño (LAB-004).
- Mientras el dueño no acepte, el operador puede **mandar la invitación otra vez** (al mismo correo; la anterior deja
  de servir) o **corregir el correo** si estaba mal, las dos **con reconfirmación** y solo mientras el laboratorio no
  tenga a nadie que administre sus accesos (LAB-006).

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-5.34 | Vacío | «Todavía no hay laboratorios. Crea el primero.» |
| M-5.30 | Éxito | «Laboratorio creado. Si se puede invitar a ese correo, al dueño le llegará un enlace que vence en 72 horas.» |
| M-5.31 | Correo de rescate igual al del dueño | «El correo de rescate tiene que ser distinto del correo del dueño.» |
| M-5.32 | Reenvío con el laboratorio ya activado | «Este laboratorio ya tiene quien administre sus accesos. Ya no se puede mandar otra invitación al dueño.» |
| M-5.33 | Reenvió | «Mandamos una invitación nueva. La anterior ya no sirve.» |
| M-5.35 | Corrigió el correo | «Correo corregido. Si se puede invitar a ese correo, le llegará un enlace que vence en 72 horas.» |
| M-0.07 | El operador no ha pasado o no tiene su segundo factor | (mensaje común) |

## Acciones que piden reconfirmación en este guion

| Acción | ¿Reconfirma? | Regla |
|---|---|---|
| Cambiar nombre, logotipo o zona horaria | No | LAB-015 |
| Cambiar los contactos de rescate | **Sí** | LAB-015, GEN-039, GEN-052 |
| Cambiar el límite de sesión | **Sí** | LAB-023, GEN-039, GEN-052 |
| Cambiar el interruptor del portal (5.4) | No (lectura confirmada por David, 2026-12-14) | P-PAN-23; no está en GEN-052 |
| Crear un laboratorio; mandar otra vez la invitación del dueño; corregir su correo (5.5) | **Sí** | LAB-002, LAB-006 |

## Lo que no está en esta pantalla

- **Qué acciones exigen cuatro ojos** (GEN-021; fila 3 de la lista de arranque): lo fija la SPEC de cada módulo.
- **Estado del laboratorio, exportar sus datos, darlo de baja:** ola 1b (LAB-030 a LAB-052).
- **Plan y cobro:** SPEC de SUS, ola 1b.
- **El resto de la administración de la plataforma** (ADM), el modo acompañamiento y el rescate: ola 1b.

## Preguntas de este guion

Contestadas por David el 2026-12-14: P-PAN-23 a P-PAN-27 (tabla del `README.md`). David confirmó el 2026-12-14 las dos
lecturas del agente que quedaban: el interruptor del portal no pide reconfirmación (5.4), y el operador recién
activado llega a configurar su segundo factor por el aviso con su botón (5.5). El 2026-12-15 confirmó también la de las
horas enteras del límite de sesión (5.3). No queda ninguna por confirmar en este guion.

---

## Texto para Claude Design

> Copia desde aquí hasta el final y pégalo en Claude Design.

Diseña el prototipo de la pantalla **«Configuración del laboratorio»** de LABDEN, un sistema web en español para
laboratorios dentales. Usa el sistema de diseño del proyecto si está cargado; si no, un estilo sobrio y claro, pensado
para computadora y que no se rompa en teléfono. Todo en español de México, en lenguaje llano. Usa solo estos datos de
ejemplo, que son inventados.

**Datos de ejemplo.** Laboratorio «Laboratorio Dental Aurora», zona horaria «América/Ciudad de México», correo de
rescate `rescate@ejemplo.test`, teléfono de rescate `55 0000 0001`. Quien mira: Ana Ejemplo, que administra los accesos
y tiene el permiso «Configurar el laboratorio».

**Una sola pantalla con cuatro bloques. Dibuja cada bloque con sus estados: normal, cargando, error de campo y éxito.**

1. **Datos del laboratorio.** Campo «Nombre». Zona para el logotipo, apagada, con el texto «Pronto podrás subir tu
   logotipo.» Lista «Zona horaria» con la ayuda «Se usa para las fechas del
   laboratorio: vencimientos y reportes por día.» Botón «Guardar».
   - Errores: «Escribe el nombre del laboratorio.» · «Elige una zona horaria de la lista.»
   - Éxito: «Datos guardados.»
2. **Contactos de rescate.** Texto fijo: «Si quien administra los accesos pierde su cuenta y no hay otra persona que los administre, avisamos a estos contactos antes de devolverle el acceso. Deben ser de alguien distinto, o de un buzón y un teléfono del laboratorio.» Campos
   «Correo de rescate» y «Teléfono de rescate». Aviso fijo: «No uses un alias del correo de quien administra los
   accesos. Algunos proveedores de correo tienen alias que el sistema no puede reconocer: revísalo tú.» Botón
   «Guardar contactos».
   - Errores: «Escribe el correo de rescate.» · «Escribe el teléfono de rescate.» · «Usa solo números, espacios y el
     signo +.» · «Ese correo es el de una persona que administra los accesos. Usa uno distinto.»
   - Éxito: «Contactos de rescate guardados. Avisamos a quienes administran los accesos y a los contactos anteriores.»
3. **Límite de sesión.** Texto fijo: «Tu laboratorio puede cerrar las sesiones antes que el resto de LABDEN, nunca
   después.» Dos controles: «Cerrar la sesión tras este tiempo sin uso» (de 10 a 30 minutos) y «Duración máxima de una
   sesión» (de 1 a 12 horas), los dos en números enteros. Estado sin configurar: «Ahora usas el límite general: 30 minutos sin uso y 12 horas como
   máximo.» Botones «Guardar límite» y «Usar el de la plataforma».
   - Errores: «Elige entre 10 y 30 minutos.» · «Elige entre 1 y 12 horas.»
   - Aviso antes de confirmar: «El cambio vale de inmediato para todas las personas de tu laboratorio, también para
     quienes ya entraron. Si lo acortas, algunas sesiones pueden cerrarse ahora.»
   - Éxito: «Límite de sesión guardado.»
4. **Portal para dentistas independientes.** Texto fijo: «Decide si los dentistas que trabajan por su cuenta pueden
   entrar al portal de tu laboratorio. Mientras esté apagado no se les puede invitar.» Un interruptor «Nuestros
   dentistas independientes usan el portal», apagado de inicio. Botón «Guardar». Éxito: «Guardado.» No pide confirmar
   quién eres.
5. **Ventana «Confirma que eres tú»**, que aparece al guardar los contactos de rescate o el límite de sesión: una frase
   con la acción («Vas a cambiar los contactos de rescate de **Laboratorio Dental Aurora**.»), botón «Usar mi llave de
   acceso», campo «Código de 6 dígitos», botones «Confirmar» y «Cancelar», pie «Esta confirmación vale solo para esta
   acción.» Error: «No pudimos confirmar que eres tú. Intenta de nuevo.»

**Dos variantes más de la misma pantalla:**

- Vista por **Bruno Muestra** (Gerente: tiene «Configurar el laboratorio» pero no administra los accesos): los bloques
  1 y 4, editables. Los bloques 2 y 3 no aparecen.
- Vista por **Dora Prueba** (Producción, sin esos permisos): solo el bloque 1, **sin poder editar** y sin botón
  «Guardar».

**Aparte, la pantalla del operador de la plataforma** (otra persona, otro menú). Quien mira: Omar Ensayo, operador. Su
menú tiene **solo dos cosas**: «Laboratorios» y «Salir».

6. **Laboratorios.** Tabla: nombre, creado y dueño («Invitación pendiente» o «Activado»). Dos filas de ejemplo:
   «Laboratorio Dental Aurora» (Activado) y «Prótesis Dentales Prisma» (Invitación pendiente, con las acciones «Mandar
   la invitación otra vez» y «Corregir el correo del dueño»). Botón «Crear laboratorio». Vacío: «Todavía no hay
   laboratorios. Crea el primero.»
7. **Crear laboratorio.** Campos «Nombre del laboratorio», «Zona horaria», «Correo de rescate», «Teléfono de rescate» y
   «Correo del dueño». Botón «Crear laboratorio», que abre la ventana «Confirma que eres tú» («Vas a crear el
   laboratorio **Prótesis Dentales Prisma**.»).
   - Error: «El correo de rescate tiene que ser distinto del correo del dueño.»
   - Éxito, siempre el mismo, sin decir si ese correo ya tiene cuenta: «Laboratorio creado. Si se puede invitar a ese
     correo, al dueño le llegará un enlace que vence en 72 horas.»
   - Otros avisos: «Mandamos una invitación nueva. La anterior ya no sirve.» · «Este laboratorio ya tiene quien
     administre sus accesos. Ya no se puede mandar otra invitación al dueño.»
   - Variante del operador que aún no tiene segundo factor: «Para esto necesitas tu segundo factor.» con el botón
     «Configurar mi segundo factor».

**No dibujes:** estado del laboratorio, plan o cobro, exportar o borrar el laboratorio, ni ajustes de producción o de
catálogo. No muestres ningún aviso del tipo «ese nombre ya existe». En la pantalla del operador no dibujes nada más
que «Laboratorios» y «Salir»: ni entrar a un laboratorio, ni ver sus datos, ni su personal.
