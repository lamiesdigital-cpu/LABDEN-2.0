# Guion 5 — Configuración del laboratorio

- **Estado:** borrador para aprobación de David · **Fecha:** 2026-12-13 · **Convenciones:** `README.md` de esta carpeta.
- **Para qué sirve:** que el laboratorio vea y cambie sus propios datos (nombre, logotipo, zona horaria), sus contactos
  de rescate y cuánto duran las sesiones de su gente.
- **SPEC que cubre:** GEN-003, GEN-004, GEN-037, GEN-039, GEN-051, GEN-052, GEN-120; LAB-010 a LAB-016, LAB-020 a
  LAB-023, LAB-R02 a LAB-R05. El anexo (alta de un laboratorio) cubre LAB-001 a LAB-007 y está **por confirmar**.

## Quién ve qué

| Quién | Ve | Cambia | Regla |
|---|---|---|---|
| Quien tiene «configurar el laboratorio» (Administrador y Gerente de partida) | Nombre, logotipo y zona horaria | Esos tres | LAB-R03, LAB-015 |
| Quien administra los accesos (permiso protegido) | Además: contactos de rescate y límite de sesión | Contactos de rescate y límite de sesión, **con reconfirmación**. Nombre, logotipo y zona horaria solo si además tiene «configurar el laboratorio» | LAB-R02, LAB-015, LAB-023 |
| El resto del personal | Nombre, logotipo y zona horaria, sin poder cambiarlos | Nada | LAB-R04, D-LAB-10 |
| Usuarios del portal | Nombre y logotipo | Nada | LAB-R05 |
| Operador de la plataforma | Nada de esto: no cambia la configuración de un laboratorio | Nada | LAB-R01 |

La pantalla es **una sola**, con tres bloques. Cada bloque solo aparece para quien lo puede ver. La dirección no lleva
ningún identificador: el laboratorio sale de la sesión (LAB-010).

**Todo cambio queda en la bitácora** (LAB-016). Los contactos de rescate se registran como «cambió», sin el valor
anterior ni el nuevo; el nombre, la zona horaria y el límite de sesión, con los dos valores.

---

## 5.1 Datos del laboratorio

| Campo | Obligatorio | Validación | Regla |
|---|---|---|---|
| Nombre | Sí | Que no esté vacío. **Puede repetirse** con el de otro laboratorio: el sistema nunca dice «ese nombre ya existe» | LAB-011 |
| Logotipo | No | Tipos de archivo y tamaño máximo: los fija la SPEC de ARC, que no existe (**P-PAN-24**). Se puede subir, cambiar y quitar | LAB-012 |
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
| Teléfono de rescate | Sí | (**P-PAN-25:** formato) | LAB-013 |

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
- Pasos del selector y si se puede volver a «el de la plataforma»: **P-PAN-26**.

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-5.20 | Explicación fija | «Tu laboratorio puede cerrar las sesiones antes que el resto de LABDEN, nunca después.» |
| M-5.21 | Sin configurar | «Ahora usas el límite general: 30 minutos sin uso y 12 horas como máximo.» |
| M-5.22 | Valor fuera de rango | «Elige entre 10 y 30 minutos.» / «Elige entre 1 y 12 horas.» |
| M-5.23 | Aviso antes de confirmar | «El cambio vale de inmediato para todas las personas de tu laboratorio, también para quienes ya entraron. Si lo acortas, algunas sesiones pueden cerrarse ahora.» |
| M-5.24 | Éxito | «Límite de sesión guardado.» |

## Acciones que piden reconfirmación en este guion

| Acción | ¿Reconfirma? | Regla |
|---|---|---|
| Cambiar nombre, logotipo o zona horaria | No | LAB-015 |
| Cambiar los contactos de rescate | **Sí** | LAB-015, GEN-039, GEN-052 |
| Cambiar el límite de sesión | **Sí** | LAB-023, GEN-039, GEN-052 |

## Lo que no está en esta pantalla

- **Si los dentistas independientes usan el portal** (GEN-007; fila 1 de `docs/LISTA-ARRANQUE.md`): la SPEC de LAB no
  tiene ese requisito. **P-PAN-23.**
- **Qué acciones exigen cuatro ojos** (GEN-021; fila 3 de la lista de arranque): lo fija la SPEC de cada módulo.
- **Estado del laboratorio, exportar sus datos, darlo de baja:** ola 1b (LAB-030 a LAB-052).
- **Plan y cobro:** SPEC de SUS, ola 1b.

---

## Anexo (por confirmar, P-PAN-27) — Alta de un laboratorio por el operador

**Por qué está aquí:** no figura en la lista de P10 ni en los seis grupos que pidió David, pero LAB-001 a LAB-007
entran en la ola 1a y la definición de terminado pide ejercitar cada función desde una pantalla (`AGENTS.md` §6). Sin
esta pantalla, un laboratorio solo se podría crear por la API. **No se dibuja hasta que David diga si entra.**

**Quién la vería:** solo el operador de la plataforma, con su segundo factor pasado en esa sesión (LAB-001, LAB-002).

| Campo | Obligatorio | Validación | Regla |
|---|---|---|---|
| Nombre del laboratorio | Sí | Puede repetirse | LAB-001, LAB-011 |
| Zona horaria | Sí | Válida | LAB-014 |
| Correo de rescate | Sí | Distinto del correo del dueño (también con alias `+`) | LAB-013 a |
| Teléfono de rescate | Sí | (**P-PAN-25**) | LAB-013 |
| Correo del dueño | Sí | Forma de correo | LAB-001 |

- Crear **pide reconfirmar** (LAB-002, D-LAB-1). Si la bitácora falla, no se crea nada (LAB-007).
- El laboratorio nace con sus 7 roles (LAB-003) y el sistema manda la invitación al dueño, que vence a las 72 horas
  (LAB-004).
- **La respuesta es la misma** exista o no una cuenta con el correo del dueño (LAB-004).
- Mientras el dueño no acepte, el operador puede **mandar la invitación otra vez** (al mismo correo; la anterior deja
  de servir) o **corregir el correo** si estaba mal, las dos **con reconfirmación** y solo mientras el laboratorio no
  tenga a nadie que administre sus accesos (LAB-006).

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-5.30 | Éxito | «Laboratorio creado. Si se puede invitar a ese correo, al dueño le llegará un enlace que vence en 72 horas.» |
| M-5.31 | Correo de rescate igual al del dueño | «El correo de rescate tiene que ser distinto del correo del dueño.» |
| M-5.32 | Reenvío con el laboratorio ya activado | «Este laboratorio ya tiene quien administre sus accesos. Ya no se puede mandar otra invitación al dueño.» |
| M-5.33 | Reenvió | «Mandamos una invitación nueva. La anterior ya no sirve.» |

## Preguntas de este guion

P-PAN-23, P-PAN-24, P-PAN-25, P-PAN-26 y P-PAN-27 (tabla del `README.md`).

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

**Una sola pantalla con tres bloques. Dibuja cada bloque con sus estados: normal, cargando, error de campo y éxito.**

1. **Datos del laboratorio.** Campo «Nombre». Zona para el logotipo, con «Subir», «Cambiar» y «Quitar» (y una variante
   apagada con «Pronto podrás subir tu logotipo.»). Lista «Zona horaria» con la ayuda «Se usa para las fechas del
   laboratorio: vencimientos y reportes por día.» Botón «Guardar».
   - Errores: «Escribe el nombre del laboratorio.» · «Elige una zona horaria de la lista.»
   - Éxito: «Datos guardados.»
2. **Contactos de rescate.** Texto fijo: «Si quien administra los accesos pierde su cuenta y no hay otra persona que los administre, avisamos a estos contactos antes de devolverle el acceso. Deben ser de alguien distinto, o de un buzón y un teléfono del laboratorio.» Campos
   «Correo de rescate» y «Teléfono de rescate». Aviso fijo: «No uses un alias del correo de quien administra los
   accesos. Algunos proveedores de correo tienen alias que el sistema no puede reconocer: revísalo tú.» Botón
   «Guardar contactos».
   - Errores: «Escribe el correo de rescate.» · «Escribe el teléfono de rescate.» · «Ese correo es el de una persona
     que administra los accesos. Usa uno distinto.»
   - Éxito: «Contactos de rescate guardados. Avisamos a quienes administran los accesos y a los contactos anteriores.»
3. **Límite de sesión.** Texto fijo: «Tu laboratorio puede cerrar las sesiones antes que el resto de LABDEN, nunca
   después.» Dos controles: «Cerrar la sesión tras este tiempo sin uso» (de 10 a 30 minutos) y «Duración máxima de una
   sesión» (de 1 a 12 horas). Estado sin configurar: «Ahora usas el límite general: 30 minutos sin uso y 12 horas como
   máximo.» Botones «Guardar límite» y «Usar el de la plataforma».
   - Errores: «Elige entre 10 y 30 minutos.» · «Elige entre 1 y 12 horas.»
   - Aviso antes de confirmar: «El cambio vale de inmediato para todas las personas de tu laboratorio, también para
     quienes ya entraron. Si lo acortas, algunas sesiones pueden cerrarse ahora.»
   - Éxito: «Límite de sesión guardado.»
4. **Ventana «Confirma que eres tú»**, que aparece al guardar los contactos de rescate o el límite de sesión: una frase
   con la acción («Vas a cambiar los contactos de rescate de **Laboratorio Dental Aurora**.»), botón «Usar mi llave de
   acceso», campo «Código de 6 dígitos», botones «Confirmar» y «Cancelar», pie «Esta confirmación vale solo para esta
   acción.» Error: «No pudimos confirmar que eres tú. Intenta de nuevo.»

**Dos variantes más de la misma pantalla:**

- Vista por **Bruno Muestra** (Gerente: tiene «Configurar el laboratorio» pero no administra los accesos): solo el
  bloque 1, editable. Los bloques 2 y 3 no aparecen.
- Vista por **Dora Prueba** (Producción, sin esos permisos): solo el bloque 1, **sin poder editar** y sin botón
  «Guardar».

**No dibujes:** estado del laboratorio, plan o cobro, exportar o borrar el laboratorio, ni ajustes de producción o de
catálogo. No muestres ningún aviso del tipo «ese nombre ya existe».
