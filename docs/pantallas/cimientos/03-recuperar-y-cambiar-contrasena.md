# Guion 3 — Recuperar y cambiar la contraseña

- **Estado:** borrador. Lleva aplicadas las respuestas de David del 2026-12-14 al paquete P-PAN (tabla del `README.md`).
  Los textos exactos de los mensajes (`M-…`) **no están aprobados**: David los ve en el prototipo.
- **Fecha:** 2026-12-13; respuestas aplicadas el 2026-12-14 · **Convenciones:** `README.md` de esta carpeta.
- **Para qué sirve:** que cada persona pueda volver a entrar si olvidó su contraseña, y cambiarla cuando quiera. Nadie
  más puede fijarla, cambiarla ni conocerla (GEN-040).
- **SPEC que cubre:** GEN-014, GEN-032, GEN-033, GEN-034, GEN-036, GEN-040; ACC-011, ACC-012, ACC-040, ACC-081;
  ADR-0005; ADR-0008 §4, §8 y §9 (6.4.3).

## Dos recorridos

| Recorrido | Quién | Pantallas |
|---|---|---|
| **Recuperar** (olvidé mi contraseña) | Cualquiera, sin sesión | 3.1 pedir el enlace → correo → 3.2 elegir contraseña nueva |
| **Cambiar** (sé mi contraseña) | Cualquier persona con sesión, desde «Mi cuenta» | 3.3 |

El caso en que **quien administra los accesos le manda el enlace a otra persona** (ACC-041) está en el guion 4: quien
lo recibe usa la pantalla 3.2 de aquí.

La regla de la contraseña es **una sola** para el alta, el cambio y la recuperación (GEN-034): está escrita completa
en el guion 2. **Ya decidido (D-P5-11, David, 2026-12-13; lo recordó el 2026-12-14 en P-PAN-34):** la parte de «el
nombre del laboratorio en el que se registra» (ADR-0008 §8) queda fuera por ahora, también al recuperar o cambiar la
contraseña. Los mensajes de este guion **no nombran al laboratorio**.

---

## 3.1 Pedir el enlace

**Quién la ve:** cualquiera, sin sesión. Se llega desde «¿Olvidaste tu contraseña?» en «Entrar».

### Reglas

- La respuesta es **siempre la misma**, exista o no la cuenta, esté activa o no, y se haya mandado o no el correo
  (GEN-032, GEN-036, ACC-012).
- Por cuenta sale como máximo **1 enlace cada 5 minutos**; pedir de más responde igual y no manda otro. Hay además un
  tope por origen que limita cuántos correos salen (GEN-033 b). La pantalla **no** dice «ya te mandamos uno» ni
  «espera 5 minutos».
- El enlace es de **un solo uso** y vence a los **15 minutos**. Solo funciona para cuentas activas (GEN-036).
- Un enlace nuevo deja sin efecto los anteriores (ADR-0008 §4).

### Campos

| Campo | Obligatorio | Validación |
|---|---|---|
| Correo | Sí | Que tenga forma de correo |

Botón «Mandarme el enlace». Enlace «Volver a entrar».

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| M-3.01 | Falta el correo o está incompleto | «Escribe tu correo.» / «Revisa el correo: parece incompleto.» |
| — | Cargando | «Enviando…» |
| M-3.02 | Respuesta única | «Si ese correo tiene una cuenta activa, le llegará un enlace para elegir una contraseña nueva, que vence en 15 minutos. Si pediste uno hace unos minutos, usa ese. Si no llega, revisa tu correo no deseado.» |
| M-0.06 | Servicio ocupado | (mensaje común) |

No hay estado de error que distinga casos: todo lo demás cae en M-3.02 o en los mensajes comunes.

---

## 3.2 Elegir una contraseña nueva

**Quién la ve:** quien abre el enlace del correo. No pide sesión: el enlace es la llave.

### Reglas

- La página no hace nada sola: muestra un botón y el enlace se usa al enviar el formulario (regla común, ADR-0008 §4).
- La contraseña nueva cumple GEN-034.
- Al terminar **se cierran todas las sesiones** de la persona, en todos sus laboratorios, y se reinicia la espera por
  intentos fallidos (ACC-012).
- **No quita el segundo factor:** si la persona lo tiene, lo pasa al volver a entrar (ADR-0008 §9, 6.4.3).
- Queda anotado en el registro de su cuenta (ACC-081).

### Campos

| Campo | Obligatorio | Validación |
|---|---|---|
| Contraseña nueva | Sí | GEN-034. **Un solo campo**, con botón para ver lo escrito; se puede pegar (decidido por David, 2026-12-14, P-PAN-13) |

Texto de ayuda fijo: «Usa al menos 15 caracteres. Puede ser una frase fácil de recordar para ti. No hace falta mezclar
símbolos.» Botón «Guardar mi contraseña nueva».

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| M-3.10 | El enlace no sirve (vencido, ya usado, o hay uno más nuevo) | «Este enlace ya no sirve. Los enlaces vencen a los 15 minutos y se usan una sola vez.» con el botón «Pedir otro enlace» |
| M-2.11 a M-2.13 | Contraseña corta, larga, común o filtrada | (los del guion 2) |
| M-3.11 | Contiene palabras del contexto | «No uses tu correo ni las palabras "labden", "laboratorio" o "dental".» (el mismo texto de M-2.14) |
| — | Cargando | «Guardando…» |
| M-3.12 | Éxito | Va a «Entrar» con «Tu contraseña cambió. Cerramos todas tus sesiones: entra con la nueva.» |

**Decidido por David (2026-12-14, P-PAN-14):** tras guardar, la persona **vuelve a «Entrar»**; no queda dentro.

---

## 3.3 Cambiar mi contraseña

**Quién la ve:** cualquier persona con sesión, desde «Mi cuenta».

### Reglas

- Exige la **contraseña actual** (GEN-040).
- La nueva cumple GEN-034.
- Al cambiarla **se cierran todas las demás sesiones** de la persona, en todos sus laboratorios; **esta sigue**
  (ACC-011, D-ACC-2).
- Queda anotado en el registro de su cuenta (ACC-081).

### Campos

| Campo | Obligatorio | Validación |
|---|---|---|
| Contraseña actual | Sí | Que no esté vacía |
| Contraseña nueva | Sí | GEN-034. Un solo campo, con botón para ver lo escrito (P-PAN-13) |

Botón «Cambiar mi contraseña». Enlace «¿No recuerdas la actual?», que lleva a 3.1.

### Estados y mensajes (redacción propuesta)

| Clave | Estado | Texto |
|---|---|---|
| M-3.20 | La actual no es correcta | «La contraseña actual no es correcta.» |
| M-3.21 | La nueva es igual a la actual | «La contraseña nueva tiene que ser distinta de la actual.» (**se rechaza**: decidido por David, 2026-12-14, P-PAN-32; la SPEC no lo traía) |
| M-2.11 a M-2.13, M-3.11 | La nueva no cumple la regla | (los de arriba) |
| — | Cargando | «Cambiando…» |
| M-3.22 | Éxito | «Tu contraseña cambió. Cerramos tus otras sesiones; esta sigue abierta.» |

## Acciones que piden reconfirmación en este guion

Ninguna con la ventana de reconfirmar. Cambiar la propia contraseña ya exige la actual (GEN-040), y recuperar usa el
enlace del correo.

## Preguntas de este guion

Contestadas por David el 2026-12-14: P-PAN-02 (los correos van en el guion 7), P-PAN-13, P-PAN-14, P-PAN-32 y P-PAN-34
(tabla del `README.md`). No queda ninguna abierta en este guion.

---

## Texto para Claude Design

> Copia desde aquí hasta el final y pégalo en Claude Design.

Diseña el prototipo de **recuperar y cambiar la contraseña** en LABDEN, un sistema web en español para laboratorios
dentales. Usa el sistema de diseño del proyecto si está cargado; si no, un estilo sobrio y claro, que funcione en
computadora y en teléfono. Todo en español de México, en lenguaje llano. Usa solo estos datos de ejemplo, que son
inventados.

**Datos de ejemplo:** persona «Bruno Muestra», correo `bruno@ejemplo.test`.

**Pantallas (cada una con sus estados: normal, cargando, error y éxito):**

1. **«¿Olvidaste tu contraseña?»** Campo «Correo» y botón «Mandarme el enlace». Enlace «Volver a entrar».
   - Errores de campo: «Escribe tu correo.» · «Revisa el correo: parece incompleto.»
   - Cargando: «Enviando…».
   - Después de enviar, **siempre** el mismo aviso, sin decir si la cuenta existe: «Si ese correo tiene una cuenta
     activa, le llegará un enlace para elegir una contraseña nueva, que vence en 15 minutos. Si pediste uno hace unos minutos, usa ese. Si no llega, revisa tu correo no deseado.»
2. **«Elige una contraseña nueva»** (se abre desde el enlace del correo). Campo «Contraseña nueva» con botón para ver
   lo escrito. Ayuda fija: «Usa al menos 15 caracteres. Puede ser una frase fácil de recordar para ti. No hace falta
   mezclar símbolos.» Contador discreto de caracteres. Botón «Guardar mi contraseña nueva».
   - Errores junto al campo: «Tu contraseña necesita al menos 15 caracteres. Te faltan 4.» · «Tu contraseña es
     demasiado larga. El máximo es 256 caracteres.» · «Esa contraseña es muy común o apareció en una filtración
     conocida. Elige otra.» · «No uses tu correo ni las palabras "labden", "laboratorio" o "dental".»
   - Variante de página completa cuando el enlace no sirve: «Este enlace ya no sirve. Los enlaces vencen a los 15
     minutos y se usan una sola vez.» con el botón «Pedir otro enlace».
   - Éxito: lleva a la pantalla de entrar con el aviso «Tu contraseña cambió. Cerramos todas tus sesiones: entra con
     la nueva.»
3. **«Cambiar mi contraseña»** (dentro de «Mi cuenta», con sesión abierta y el botón «Salir» a la vista). Campos
   «Contraseña actual» y «Contraseña nueva», los dos con botón para ver lo escrito. La misma ayuda fija. Botón «Cambiar
   mi contraseña». Enlace «¿No recuerdas la actual?».
   - Errores: «La contraseña actual no es correcta.» · «La contraseña nueva tiene que ser distinta de la actual.» y los
     mismos de la contraseña nueva de arriba.
   - Éxito: «Tu contraseña cambió. Cerramos tus otras sesiones; esta sigue abierta.»

**No dibujes:** preguntas secretas, pistas de contraseña, códigos por SMS, una barra de «fuerza» que pida mayúsculas o
símbolos, ni un aviso que diga si el correo existe o no.
