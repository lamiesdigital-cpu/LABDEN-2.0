# Guion 2 — Aceptar una invitación y activar la cuenta

- **Estado:** borrador para aprobación de David · **Fecha:** 2026-12-13 · **Convenciones:** `README.md` de esta carpeta.
- **Para qué sirve:** es la única forma de entrar por primera vez. Nadie se registra solo: el personal, los dentistas
  del portal y el dueño de un laboratorio nuevo llegan con un enlace personal que les manda el sistema (GEN-008,
  GEN-031).
- **SPEC que cubre:** GEN-006, GEN-008, GEN-031, GEN-033, GEN-034, GEN-038; ACC-001, ACC-003, ACC-006, ACC-050,
  ACC-051, ACC-052, ACC-070 a ACC-072; LAB-004, LAB-005; ADR-0008 §4 (enlaces) y §8 (palabras que no se aceptan en la
  contraseña).

## Quién la ve

Quien recibió una invitación por correo. No pide permiso: el enlace es la llave. Hay tres casos, y los tres usan estas
mismas pantallas:

| Invitado | Quién lo invitó | Qué recibe al aceptar |
|---|---|---|
| Personal del laboratorio | Quien administra los accesos (ACC-050) | Los roles que eligió quien lo invitó |
| Dentista del portal | Quien tiene «gestionar clientes del portal» (ACC-070) | Acceso al portal; nunca roles internos (ACC-071) |
| Dueño de un laboratorio nuevo | El operador de la plataforma (LAB-004) | El permiso de administrar los accesos y el rol Administrador (LAB-005) |

## Reglas

- La invitación es **personal** (solo la acepta la cuenta con ese correo), **de un solo uso** y **vence a las 72 horas**
  (GEN-031, ACC-050).
- **Si la cuenta ya existe**, la persona entra con ella y **no cambia** su contraseña ni su segundo factor (ACC-051,
  LAB-005). **Si es nueva**, fija su contraseña con la regla de siempre (GEN-034).
- Al aceptar, el **nombre con el que el laboratorio la conoce** se copia del nombre de su cuenta (ACC-003).
- Una invitación **usada, vencida, revocada, reenviada (la anterior), o abierta con otra cuenta** se rechaza con
  **el mismo mensaje** en todos los casos (ACC §5). También si quien invitó ya no puede invitar (D-ACC-14) o si la
  cuenta es de un operador (ACC-006).
- Usar invitaciones tiene tope por origen (GEN-033 b).
- El enlace no hace nada solo: la página muestra un botón (regla común de enlaces, ADR-0008 §4).

### Regla de la contraseña (GEN-034 y ADR-0008 §8)

- Mínimo **15 caracteres**. Puede ser una frase. Máximo 256 (propuesta técnica de ADR-0008).
- **No** se piden mayúsculas, números ni símbolos.
- Se rechaza si es **muy común**, si **aparece en filtraciones conocidas**, o si contiene **«labden», «laboratorio» o
  «dental»**, **el correo de la persona** (o lo que va antes de la arroba) o **el nombre del laboratorio** que invita.
- No se obliga a cambiarla cada cierto tiempo.

---

## 2.1 Abrir la invitación

Es la página a la que lleva el enlace del correo.

| Elemento | Detalle |
|---|---|
| Título | «Te invitaron a LABDEN» |
| Texto | «Te invitaron a trabajar con **{laboratorio}**.» (**P-PAN-11:** ¿se muestra el nombre del laboratorio antes de aceptar?) |
| Botón | «Continuar» |

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| — | Cargando (tras pulsar) | «Abriendo tu invitación…» |
| M-2.01 | La invitación no sirve (cualquier causa) | «Esta invitación ya no sirve. Pide a quien te invitó que te mande una nueva.» |
| M-2.02 | Demasiados intentos desde el mismo lugar | «Hay demasiados intentos. Espera unos minutos y vuelve a abrir el enlace.» |

**Pregunta P-PAN-10:** después de «Continuar», ¿la pantalla puede decirle a quien trae el enlace si ese correo ya tiene
cuenta? De eso depende cuál de las dos pantallas siguientes aparece. La SPEC no lo dice: solo exige que **quien
invita** no se entere (GEN-006). Mientras David no conteste, el prototipo dibuja las dos y la bifurcación queda marcada
como pendiente.

## 2.2 Camino A — Cuenta nueva: crear la cuenta

| Campo | Obligatorio | Validación | Regla |
|---|---|---|---|
| Correo | — | Se muestra, **no se puede cambiar** (es el de la invitación) | ACC-050 (personal) |
| Tu nombre | Sí | Que no esté vacío (**P-PAN-12:** límites y si va en uno o dos campos) | ACC-003, ACC §4 |
| Contraseña | Sí | La regla de arriba. Botón para ver lo escrito; se puede pegar (**P-PAN-13:** ¿un campo o dos?) | GEN-034 |

Debajo del campo de contraseña, siempre visible: «Usa al menos 15 caracteres. Puede ser una frase fácil de recordar
para ti. No hace falta mezclar símbolos.»

Botón «Crear mi cuenta y aceptar».

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-2.10 | Falta el nombre | «Escribe tu nombre.» |
| M-2.11 | Contraseña corta | «Tu contraseña necesita al menos 15 caracteres. Te faltan {n}.» |
| M-2.12 | Contraseña demasiado larga | «Tu contraseña es demasiado larga. El máximo es 256 caracteres.» |
| M-2.13 | Muy común o filtrada | «Esa contraseña es muy común o apareció en una filtración conocida. Elige otra.» |
| M-2.14 | Contiene palabras del contexto | «No uses tu correo, el nombre del laboratorio ni las palabras "labden", "laboratorio" o "dental".» |
| — | Cargando | «Creando tu cuenta…» |
| M-2.01 | La invitación dejó de servir mientras llenaba el formulario | (el de arriba) |

## 2.3 Camino B — Cuenta que ya existe: entrar y aceptar

La persona entra con su cuenta de siempre (pantallas 1.1 y 1.2 del guion 1) y después confirma.

| Elemento | Detalle |
|---|---|
| Texto | «Entra con tu cuenta para aceptar la invitación de **{laboratorio}**. Tu contraseña no cambia.» |
| Formulario | El de «Entrar» (guion 1.1), con sus mismos mensajes; después, el segundo factor si lo tiene |
| Confirmación | «Vas a unirte a **{laboratorio}**.» con el botón «Aceptar invitación» |

| Clave | Estado | Texto (redacción propuesta) |
|---|---|---|
| M-2.01 | Entró con una cuenta que no es la invitada, o la invitación ya no sirve | (el de arriba: el mismo en todos los casos, ACC §5) |
| M-1.03 | No pudo entrar | (el de «Entrar») |

## 2.4 Después de aceptar

| Clave | Caso | Qué pasa (redacción propuesta) | Regla |
|---|---|---|---|
| M-2.20 | Personal, sin permisos que exijan segundo factor | «Listo. Ya eres parte de **{laboratorio}**.» y entra al laboratorio | ACC-050 |
| M-2.21 | Dueño de un laboratorio nuevo, o personal con un permiso que exige segundo factor | «Listo. Ya eres parte de **{laboratorio}**. Antes de empezar, configura tu segundo factor: tu trabajo lo necesita.» con el botón «Configurar mi segundo factor» (guion 1.5). Hasta hacerlo no puede usar esos permisos | LAB-005, GEN-038, ACC-030 |
| M-2.22 | Dentista del portal | «Listo. Ya puedes trabajar con **{laboratorio}**.» El segundo factor es opcional | ACC-072 |

A dónde llega cada quien después: **P-PAN-01** (no hay pantalla de inicio definida; el portal es de la SPEC de POR,
que no existe todavía).

## Activar la cuenta sin invitación

Dos casos aparte:

- El **primer operador** de la plataforma nace sin contraseña y la fija con un enlace de un solo uso (plan de
  cimientos D8 y A11; ADR-0008 §9, 6.3.2). Usa la pantalla 3.2 del guion 3, **no** las de este guion.
- Más adelante, los **dueños de los laboratorios migrados** de Web-LABDEN reciben una **invitación** para activar su
  cuenta (GEN-201). Si usan estas mismas pantallas o unas propias lo dirá la SPEC de MIG (ola 1b); aquí no se dibuja.

## Acciones que piden reconfirmación en este guion

Ninguna. Quien acepta todavía no tiene sesión o acaba de entrar; la SPEC no lo pone en la lista de GEN-039.

## Preguntas de este guion

P-PAN-01, P-PAN-02, P-PAN-10, P-PAN-11, P-PAN-12 y P-PAN-13 (tabla del `README.md`).

---

## Texto para Claude Design

> Copia desde aquí hasta el final y pégalo en Claude Design.

Diseña el prototipo del recorrido para **aceptar una invitación** en LABDEN, un sistema web en español para
laboratorios dentales. Usa el sistema de diseño del proyecto si está cargado; si no, un estilo sobrio y claro, que
funcione en computadora y en teléfono. Todo en español de México, en lenguaje llano. Usa solo estos datos de ejemplo,
que son inventados.

**Datos de ejemplo:** invitada «Carla Demo», correo `carla@ejemplo.test`; laboratorio «Laboratorio Dental Aurora».

**Pantallas (cada una con sus estados: normal, cargando, error y éxito):**

1. **Abrir la invitación.** Título «Te invitaron a LABDEN». Texto «Te invitaron a trabajar con **Laboratorio Dental
   Aurora**.» Un solo botón «Continuar». Cargando: «Abriendo tu invitación…».
   - Variante de error (página completa): «Esta invitación ya no sirve. Pide a quien te invitó que te mande una nueva.»
   - Variante: «Hay demasiados intentos. Espera unos minutos y vuelve a abrir el enlace.»
2. **Camino A, cuenta nueva: «Crea tu cuenta».** Correo `carla@ejemplo.test` a la vista y sin poder editarse. Campo
   «Tu nombre». Campo «Contraseña» con botón para ver lo escrito. Texto de ayuda fijo: «Usa al menos 15 caracteres.
   Puede ser una frase fácil de recordar para ti. No hace falta mezclar símbolos.» Un contador discreto de caracteres.
   Botón «Crear mi cuenta y aceptar».
   - Errores junto al campo: «Escribe tu nombre.» · «Tu contraseña necesita al menos 15 caracteres. Te faltan 6.» ·
     «Tu contraseña es demasiado larga. El máximo es 256 caracteres.» · «Esa contraseña es muy común o apareció en una
     filtración conocida. Elige otra.» · «No uses tu correo, el nombre del laboratorio ni las palabras "labden",
     "laboratorio" o "dental".»
   - Cargando: «Creando tu cuenta…».
3. **Camino B, cuenta que ya existe: «Entra para aceptar».** Texto «Entra con tu cuenta para aceptar la invitación de
   **Laboratorio Dental Aurora**. Tu contraseña no cambia.» Campos «Correo» y «Contraseña», botón «Entrar». Después,
   una tarjeta: «Vas a unirte a **Laboratorio Dental Aurora**.» con el botón «Aceptar invitación».
   - Error al entrar: «No pudimos iniciar tu sesión. Revisa tu correo y tu contraseña. Si ya lo intentaste varias
     veces, espera unos minutos antes de volver a intentar.»
4. **Después de aceptar**, tres variantes:
   - «Listo. Ya eres parte de **Laboratorio Dental Aurora**.» con el botón «Entrar al laboratorio».
   - «Listo. Ya eres parte de **Laboratorio Dental Aurora**. Antes de empezar, configura tu segundo factor: tu trabajo
     lo necesita.» con el botón «Configurar mi segundo factor».
   - Para un dentista: «Listo. Ya puedes trabajar con **Laboratorio Dental Aurora**.»

**No dibujes:** un formulario de registro abierto, campos para elegir rol o laboratorio (los fija quien invita), ni
un campo para cambiar el correo. No pidas mayúsculas, números ni símbolos en la contraseña, y no pongas una barra de
«fuerza» que dependa de ellos.
