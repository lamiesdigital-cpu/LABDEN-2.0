# Plan: P6, segundo factor, reconfirmación y operaciones con comprobante

- **Estado:** ronda 1 de `auditor-de-plan` y `auditor-fable` (2026-12-18): **APROBADO CON CONDICIONES** los dos,
  incorporadas en la sección 18. **David contestó D-P6-1 a D-P6-15 el 2026-12-18** (sección 13) y tomó cuatro
  decisiones nuevas que tocan P6 (sección 19). Lo que sigue marcado «propuesta» no está aceptado.
- **Fecha:** 2026-12-18. **Hecho con:** skill `plan-por-pasos`.
- **Base:** `origin/dev` en `d8cd5da`, con P5 terminado (#75, #76) y las migraciones 0001 a 0016 fusionadas (comprobado el 2026-12-18). La siguiente
  libre es la **0017**.
- **Nivel de riesgo:** alto. Toca autenticación, segundo factor, sesiones, permisos, aislamiento, migraciones,
  `package.json` y `package-lock.json` (dos bibliotecas con OK de David) y rutas internas.
- **Detalla:** el paso P6 de `docs/planes/cimientos-ola-1a-2026-12-10.md` con su nota del 2026-12-11 (manda sobre el
  texto del paso) y sus condiciones A3 a A6 y A8; ADR-0004 completo; ADR-0008, secciones 1 (TOTP, llaves, códigos,
  secreto cifrado), 2.1 a 2.8, 3 (freno del factor), 4 (enlaces de alta), 7, 9 y 10; y lo que el plan de P5 dejó para
  P6 (sección 3). Si este plan y el general chocan en P6, manda este y el cambio se anota en el general en el PR que
  corresponda.
- **Insumo:** inventario de lo que ya existe, hecho por un explorador en contexto limpio el 2026-12-18 (resumen en la
  sección 4).

## 1. Objetivo y alcance

Que una persona con factor **pase de la sesión `pendiente` a `pasado`**, que pueda dar de alta, cambiar y quitar sus
factores, y que toda **acción crítica** quede impuesta por la base: un sello de reconfirmación de una sola acción y, si
la acción recae sobre otra persona, un **comprobante de un solo uso** que emite la base y consume el servicio de inicio
de sesión.

**Entra en P6:**
- **Segundo factor** (ADR-0004, ACC-030, ACC-031, ACC-036): TOTP con `otpauth` 9.6.0 y llaves de acceso con
  `@simplewebauthn/server` 14.2.0 (OK de David, D-0008-7, 2026-12-11), códigos de respaldo propios; pasar el factor;
  primera alta con enlace al correo; cambiar y quitar factores; generar códigos nuevos; el freno propio del factor.
- **Reconfirmación** (GEN-039, ADR-0008 §7): el sello lo escribe solo `labden_auth` tras verificar a la persona, atado
  a la sesión, la operación y el destino que vio; vale una sola acción y vence pronto.
- **Comprobante** (plan general, P6; A4, A5): lo emite una función de `labden_funciones` con la sesión de quien actúa,
  solo en modo normal, con sello vigente que consume, permiso en su laboratorio y relación activa del destino.
- **La función de obligación** de GEN-038: `labden_auth` pregunta si una persona está obligada a tener factor sin ver
  sus permisos (ADR-0002, ronda 3).
- **Operaciones sobre otra persona con comprobante:**
  - reiniciar el segundo factor a solicitud de la persona (ADR-0008 §2.8; ACC-032, ACC-033, ACC-034), con la solicitud
    y su cancelación desde la sesión `pendiente` (§2.3) y el freno de pedir y cancelar en bucle (requisito de David del
    2026-12-12);
  - cerrar las sesiones de una persona **solo en ese laboratorio** (ACC-057; GEN-014), que P8 usará en la baja (A6);
  - mandar a otra persona el enlace de recuperación (ACC-041, GEN-040, D9 opción 1).
- **Lista de las propias sesiones** y cierre de una o de todas tras reconfirmar (GEN-041; D-0008-1); la oferta de
  cerrar las demás al cambiar un factor (D-0008-2, primera parte; ASVS 7.4.3).
- **Avisos por correo de la cuenta** que ya decidió David:
  - al crear una solicitud de reinicio (D-0008-13);
  - al cambiar la contraseña y al dar de alta o quitar un factor (P-PAN-38, 2026-12-14). **Depende de que exista el
    requisito en la SPEC** (sección 13, D-P6-9).
- **Lo que P5c dejó para P6** (David, 2026-12-18; `docs/AMENAZAS.md`, filas «pendiente, P6»): el tope de avisos de
  reutilización en vuelo antes de la bandeja, el registro de la identidad rechazada en `/interno/*` y el tope de avisos
  por persona. Van en **P6-0**, con prueba primero.
- **Cierres de huecos de P5:** prueba 13 («el operador sin factor no usa nada de GEN-038»), el tope de 10 filas
  `pendiente` por hora (ADR-0008 §2.4; plan de P5, T6) y la medición del tope de 16 KiB del cuerpo con los mensajes de
  las llaves de acceso.

**No entra en P6:**
- las rutas de ACC de personal, roles, invitaciones, suspensión y baja (P8). P6 deja las funciones y el comprobante que
  esas rutas usarán; la baja en sí, con su orden de A6, la construye P8.
- la bitácora de **cada consulta** del modo acompañamiento: P6d la mide primero (D-P6-8); el modo no se usa con
  laboratorios reales hasta tenerla (fila de `docs/LISTA-ARRANQUE.md`, David, 2026-12-18).
- el borrado de los datos de un paciente (GEN-131, regla provisional de David del 2026-12-18): necesita órdenes y
  archivos clínicos, que no existen en los cimientos. Propuesta de fase en la sección 19.
- el rescate del permiso protegido (GEN-051, ola 1b) y el camino del operador que pierde su factor (ACC-035,
  pendiente de David).
- pantallas: P6 entrega los puntos de entrada JSON; las pantallas son de P10 («primero el diseño»).
- usar una llave de acceso para entrar sin contraseña (ADR-0004: queda fuera).

## 2. Reglas que gobiernan este plan

- ADR-0008 manda sobre el plan general en P6; ADR-0002, ADR-0004 y ADR-0005 siguen.
- `AGENTS.md` §4: la persona, el laboratorio, la operación y el destino salen de la sesión o del comprobante, nunca del
  cuerpo, la URL ni el navegador. `labden_auth` sigue sin ver datos de laboratorio, salvo las funciones de lista
  cerrada que ADR-0008 §2.3 y §12 declaran.
- **Prueba primero, sin excepción** (David, 2026-12-18: «En P6 no hay excepción: prueba primero»). Cada tarea dice qué
  rojo se espera y dónde queda (`test-results/rojos/p6-*.txt`). Las mutaciones son respaldo, no reemplazo.
- **P6-0 suma dos pruebas** (David, 2026-12-18): la del último intento del correo de recuperación comprueba además el
  evento `contrasena_recuperada` en el registro de la cuenta (`pruebas/con-base/auth/bandeja-de-correos.prueba.ts`,
  el `it.each` del canje), y la de una llamada interna a una ruta pública que podría inventar el origen ante el freno
  (fila «abierta» que entra en `docs/AMENAZAS.md` con el PR de pendientes de los carriles). Ver T0.4 y T0.5.
- Estilo (`docs/reglas/estilo.md`): módulos por dominio con un archivo por papel; un módulo propio envuelve cada
  biblioteca (`totp.logica.ts`, `llaves.logica.ts`), para poder cambiarla sin tocar el resto (ADR-0008 §10).
- `AGENTS.md` §3: lo que las fuentes callan no se inventa. Los números sin fuente son **propuesta** (sección 12) y los
  huecos, decisión abierta (sección 13).
- **Mediciones de tiempos** (David, 2026-12-18): donde P6 mida antes y después, se comparan el p50 y la mediana de al
  menos 5 pares alternos (viejo, nuevo, viejo, nuevo…), no el p95 de una sola corrida.
- Orden único de candados B1 (P5b): **cuenta → fila de la bandeja → enlaces**. Las tablas nuevas de P6 se colocan en ese
  orden: después de la cuenta (sección 10).

## 3. Lo que P5 dejó para P6 (con su fuente)

| Qué | Fuente | Dónde entra |
|---|---|---|
| Pasar el factor desde la `pendiente` (hoy `entrar` responde `siguiente: 'factor'` y ahí se queda) | Plan de P5 §1; `apps/auth/src/sesion/sesion.servicio.ts:149-157` | P6a |
| Tope de 10 filas `pendiente` por hora | Plan de P5, T6 (propuesta); ADR-0008 §2.4 | P6a |
| Medir de nuevo el tope de 16 KiB del cuerpo con los mensajes de WebAuthn | Plan de P5, sección 15b (aceptado por David) | P6a |
| Prueba 13: el operador sin factor no usa nada de GEN-038 | Plan de P5, huecos de P5a (David, 2026-12-14) | P6b |
| Prueba 60, caso «en acompañamiento» | Plan de P5, huecos de P5a | P6d (D-P6-8) |
| Interbloqueo de la purga, caso (a), con acompañamientos reales | Plan de P5, 24.3 | P6d |
| ASVS 7.4.3, 7.4.5, 7.5.1 y 7.5.2 | Plan de P5, tabla de ASVS | P6a, P6b, P6c |
| Lista de sesiones y cierre de una tras reconfirmar | D-0008-1 (David, 2026-12-11) | P6b |
| Aviso «tu contraseña cambió» y avisos del factor | P-PAN-38 (David, 2026-12-14 y 2026-12-15) | P6b, si existe el requisito (D-P6-9) |
| Tope de avisos en vuelo antes de la bandeja; registro de la identidad rechazada; tope de avisos por persona | David, 2026-12-18; `docs/AMENAZAS.md`, filas del 2026-12-18 | P6-0 |
| GRANT de `retos_webauthn`, `codigos_respaldo` y `concesiones_alta` (hoy cerradas a todos menos `labden_respaldo`) | `db/migraciones/0002_factores_y_enlaces.sql:2-5` | P6a |
| Función que aplica el reinicio (T9 del plan de P3) | `docs/planes/cimientos-p3-base.md:69` | P6c |
| Repetir con la función real la prueba que hoy simula el administrador del arnés | `docs/planes/cimientos-p3-base.md:601` | P6c |

## 4. Estado de partida (inventario del 2026-12-18)

**Ya existe en la base** (P3b):
- columnas de cuenta `factor_reiniciado_en`, `protegido_suspendido_en` y `ultimo_factor_pasado_en` (`0001:20-22`);
- `factores_totp` y `llaves_acceso` con permisos acotados para `labden_auth` (`0002:149-161`) y `tiene_factor()`
  (`0002:100`);
- `retos_webauthn`, `codigos_respaldo` y `concesiones_alta`, **sin ningún permiso** para `labden_auth` todavía;
- `sesiones` con `estado_factor`, `factor_pasado_en` e `intentos_factor`, y el disparador de ADR-0008 §2.1: la
  pendiente exige tener factor, como máximo 5 vivas y vence a los 10 minutos; el paso de pendiente a pasado y la
  excepción del alta con un factor confirmado en la misma transacción (`0003:482-518`);
- `sesion_vigente()`, `sesion_pendiente()` y `sesion_vigente_para_alta()` (`0003:240-300`);
- `solicitudes_reinicio_factor` y `levantamientos_suspension` (`0004`); `protegido_vigente()` lee la marca de ACC-034 y
  los levantamientos (`0005:137-141`), y `mis_permisos()` ya exige `pasado` efectivo para todo permiso con
  `exige_segundo_factor`, el protegido y lo que llega por ser titular (`0005:178`);
- `operaciones_criticas` (solo `crear_laboratorio`) y `sellos_reconfirmacion`, con `consumir_sello()`, que exige modo
  normal y estado efectivo `pasado` (`0007:85`);
- `solicitar_reinicio_factor()`, `cancelar_solicitud_reinicio()` y `laboratorios_de_sesion_pendiente()` (`0008`);
- `enlaces.tipo` ya admite `acc033_primero`, `acc033` y `primera_alta` (`0002:34`), y `correos_de_cuenta.tipo` solo
  `recuperacion` (`0015:21`).

**Falta:** la función que confirma un alta y consume la concesión; la que aplica el reinicio; la que levanta la
suspensión; la que cierra sesiones ajenas en un laboratorio; el comprobante; la función de obligación; las operaciones
críticas de P6; los tipos de correo nuevos; las acciones del freno para el factor y el reinicio. **En el código no hay
nada de factor, reconfirmación ni comprobante.**

## 5. Partir P6 en cinco PR (aceptado por David el 2026-12-18: D-P6-1)

Como P5, un solo PR mezclaría dos bibliotecas nuevas, criptografía, cuatro migraciones y operaciones sobre otra
persona. Cada parte con su rama, su PR, sus revisores, su prueba de punta a punta, y reversible sola.

| Parte | Entra | Migración | Prueba de punta a punta que la cierra |
|---|---|---|---|
| **P6-0: pendientes de P5c** | Tope de avisos en vuelo **después** de anotar en la bandeja; registro sin datos de la identidad rechazada en `/interno/*`; tope de avisos por persona | ninguna (o 0017 si el tope por persona vive en la base, ver T0.3) | Una ráfaga de avisos de una persona no tapa el de otra y ninguno se pierde por el tope en vuelo |
| **P6a: el propio factor** | `otpauth` y `@simplewebauthn/server`; secreto TOTP cifrado; pasar el factor (TOTP, llave, código); primera alta con enlace; cambiar y quitar; códigos de respaldo; freno del factor; tope por hora de pendientes | 0017 (o 0018) | Entrar con contraseña → `pendiente` → pasar TOTP → `pasado` con otro token; la `pendiente` ya no sirve; un código de respaldo sirve una vez |
| **P6b: reconfirmación, comprobante y obligación** | Sello escrito por `labden_auth` tras verificar; comprobante emitido por la base; función de obligación de GEN-038; lista de sesiones y cierre tras reconfirmar; avisos de cuenta (si D-P6-9) | siguiente libre | Una operación crítica de prueba: sin sello se rechaza; con sello, el comprobante se emite una vez; el segundo uso se rechaza |
| **P6c: operaciones sobre otra persona** | Solicitud y cancelación del reinicio desde la `pendiente`, con aviso al crearla; aplicar el reinicio con comprobante (§2.8, ACC-034 incluido); primer enlace de ACC-033; cerrar sesiones de una persona en un laboratorio; mandar el enlace de recuperación de otra persona; freno de pedir y cancelar | siguiente libre | Pedir reinicio en A → titular de A lo aplica con comprobante → la persona entra `sin_factor`, abre el enlace, da de alta otro factor; sus sesiones de B siguen y quedan degradadas |
| **P6d: acompañamiento** (D-P6-8; sección 9b) | Entrar, renovar y salir del modo con reconfirmación; bitácora de inicio, fin y renovación; aviso al laboratorio; medición de la bitácora de cada consulta | siguiente libre | El operador con factor entra en modo, lee lo que lee un administrador de ese laboratorio y no cambia nada; vence a los 15 minutos; sin factor no entra |

Orden (David, 2026-12-18): **P6-0 → P6a → P6b → P6c**, y **P6d al final**; P6d no detiene el arranque de P7 a P9.
P6c además espera los dictámenes de la enmienda de ACC-033 y ADR-0008 (sección 19, punto 1). Cada migración toma el
siguiente número libre **al crearla** (`AGENTS.md` §4).

## 6. P6-0: pendientes de P5c (prueba primero)

- **T0.1. Tope de avisos en vuelo después de anotar.** Hoy `apps/api/src/sesion/aviso-de-reutilizacion.ts:123` mira el
  tope **antes** de entregar, y con el tope lleno registra el aviso como perdido. Con la bandeja de P5c, el aviso ya
  queda anotado en la base por la función de la API (si la anotación ocurre antes del tope, nada se pierde: el vaciado
  de `apps/auth` lo recoge). Cambio: anotar siempre y aplicar el tope solo a la **entrega inmediata** (el camino
  rápido), **conservando el descarte por huella** (un mismo token no abre dos anotaciones a la vez) y **acotando las
  anotaciones simultáneas** para no agotar el grupo de conexiones de `labden_app` (C-9). **Rojo esperado:** con el
  tope lleno, el aviso número 101 no aparece en la bandeja; una ráfaga del mismo token no abre más de una anotación.
- **T0.2. Registro de la identidad rechazada.** Un rechazo de identidad en `/interno/*` (token ausente, firma, emisor,
  audiencia, vencimiento o cuenta fuera de la lista) deja una línea de registro técnico **sin el token, sin el correo
  de la cuenta de servicio y sin cabeceras**: solo la ruta, el motivo de una lista cerrada y la hora. **Rojo esperado:**
  la prueba de `packages/servidor/src/rutas-internas.prueba.ts` no encuentra la línea (el rechazo vive en
  `packages/servidor/src/aplicacion.ts`). Comprueba además que la línea no lleva el token.
- **T0.3. Tope de avisos por persona.** Una ráfaga de la misma persona no puede ocupar la bandeja ni el despachador.
  Una reutilización **cierra todo lo de la persona** (`apps/auth/src/interno/reutilizacion.servicio.ts:3-4`), así que
  un segundo aviso pendiente de la misma persona no agrega nada. Propuesta: **como máximo un aviso pendiente por
  persona**. La bandeja de 0014 solo guarda `token_hash` y las fechas: hace falta una columna de persona, un índice
  único parcial sobre las pendientes y **reemplazar `anotar_reutilizacion()`** en una migración nueva (que lea la
  persona de `sesiones` por el hash, con `search_path` fijo y los mismos EXECUTE), con `ON CONFLICT DO NOTHING`
  (C-10, F-4). **David, 2026-12-18 (D-P6-10): uno pendiente por persona, en la base.** **Rojo esperado:** 50 tokens retirados de **cadenas distintas de la misma
  persona** dejan 50 filas.

- **T0.4. Evento del último intento.** La prueba del canje tras cada intento de la bandeja (`it.each`) comprueba hoy
  el 200; se le suma que el canje deja `contrasena_recuperada` en el registro de la cuenta. **Rojo esperado:** con una
  mutación que no escribe el evento en ese camino, la prueba nueva falla (hoy solo lo detecta
  `recuperacion.prueba.ts:260`). No cambia código de producción: no hay código que escribir después de la prueba, así
  que el rojo se demuestra con la mutación. **Se le dice a David** por si lo considera un desvío de «prueba primero».
- **T0.5. Llamada interna que inventa el origen ante el freno.** Una llamada del servidor a una ruta pública (de la API
  a `apps/auth`, por ejemplo) no puede traer un origen elegido por quien llama para escapar del freno por origen. La
  prueba fija qué origen cuenta en ese caso. **Rojo esperado:** se escribe al empezar P6-0, después de leer cómo sale
  hoy el origen del freno. Si el hueco existe, la prueba se ve en rojo antes de tocar código. Si pasa en verde de
  entrada (el hueco no existe), no se escribe código, se demuestra con una mutación que la prueba lo detectaría, y la
  fila de `docs/AMENAZAS.md` se cierra con esa evidencia y con el OK de David.

## 7. P6a: el propio factor

- **T1. Bibliotecas.** `otpauth` 9.6.0 y `@simplewebauthn/server` 14.2.0, **versión exacta**, instaladas con
  `npm ci --ignore-scripts` (ADR-0008 §10). Antes de usarlas se lee la documentación de la versión instalada (en
  `node_modules`), como pide `AGENTS.md` §2.11. Cada una vive envuelta en un solo módulo de `apps/auth`; una regla de
  lint (`no-restricted-imports`) o una prueba falla si otro archivo las importa. Vectores del RFC 6238 para TOTP y las
  respuestas de ejemplo de la biblioteca para WebAuthn.
- **T2. Secreto TOTP cifrado** (ADR-0008 §1; D-0008-9). `aes-256-gcm` con nonce de 12 bytes, dato asociado (versión de
  la llave, `totp`, id de la cuenta). Llavero por versiones en una variable nueva (`LABDEN_LLAVES_TOTP`, propuesta de
  nombre y formato en D-P6-5), validada al arrancar; fila nueva en `docs/LISTA-ARRANQUE.md` («rechaza»: `apps/auth` no
  arranca sin ella fuera de local). **Pruebas:** un secreto copiado a otra cuenta no descifra; una versión retirada no
  descifra; el arranque falla con una llave corta.
- **T3. Pasar el factor desde la `pendiente`.** Rutas `POST /auth/factor/totp`, `POST /auth/factor/llave/reto` y
  `POST /auth/factor/llave`, `POST /auth/factor/codigo`. Cada una:
  - saca a la persona de `sesion_pendiente()`, nunca del cuerpo;
  - lleva el contador de la fila (`intentos_factor`, tope propuesto de 10) y el freno por cuenta del factor (sección 3
    de ADR-0008; acción `segundo_factor` en `labden.intentos`, el nombre del ADR);
  - TOTP: acepta solo un paso mayor que `ultimo_paso`, con un `UPDATE … WHERE (ultimo_paso IS NULL OR ultimo_paso <
    $nuevo)` que toca una fila (dos peticiones con el mismo código no pasan las dos; el alta fija `ultimo_paso` con el
    código que la confirma);
  - llave: el reto es de un solo uso, atado a la sesión y al propósito, vence a los 5 minutos y se consume antes de
    verificar; contador según ADR-0008 §1;
  - código de respaldo: se consume en una sola sentencia atómica (ACC-031);
  - al pasar: **crea una fila nueva `pasado` con otro token y borra la `pendiente`** (ADR-0008 §2.4; ASVS 7.2.4), y
    escribe `ultimo_factor_pasado_en` en la misma sentencia que registra el paso (eso cierra las solicitudes de
    reinicio abiertas, §2.3);
  - bloquea la cuenta antes de escribir (B1; carrera con el reinicio de ADR-0008 §2.1, con su prueba de dos
    transacciones).
- **T4. Primera alta y alta tras reinicio** (ACC-036, ACC-033, D-0008-8, D-0008-12). Desde una sesión `sin_factor`:
  pedir el enlace al correo (freno de GEN-033: uno cada 5 minutos), canjearlo (crea la concesión de alta atada a la
  cadena de la sesión), dar de alta TOTP o llave y confirmarla. La confirmación la hace una **función nueva de
  `labden_funciones`** que consume la concesión, pone `confirmado_en`, crea la fila `pasado` y **cierra las demás
  sesiones** de la persona, todo en una transacción (ADR-0008 §2.1 y §2.5). El correo del enlace va por la bandeja de
  P5c («guardar primero»), con un tipo nuevo (sección 10).
- **T5. Cambiar y quitar factores; códigos nuevos** (ACC-036; ADR-0008 §2.5). Agregar un factor desde una sesión
  `pasado` usa la **misma función de confirmar, en su segundo modo** (sin concesión, desde `pasado` efectiva; F-3):
  `labden_auth` nunca recibe `UPDATE (confirmado_en)`. Exige una sesión `pasado` **en esa
  sesión** (no una reconfirmación aparte: desviación 7.5.1 aceptada, D-0008-10). Quitar el último factor borra los
  códigos, renueva la sesión como `sin_factor` y cierra las demás. Al cambiar un factor se **ofrece** cerrar las demás
  (D-0008-2). Generar códigos nuevos borra los anteriores y los muestra una sola vez (10 de 120 bits, `sha256`).
  **D-P6-3 (David, 2026-12-18):** quien entró con un código de respaldo tiene una sesión `pasado` y **puede dar de
  alta un factor nuevo** (prueba P6-23); el código de respaldo no sirve para reconfirmar.
- **T6. Tope de filas `pendiente` por hora** (propuesta: 10 por cuenta y hora; ADR-0008 §2.4), con el mismo `429` y el
  mismo cuerpo que un frenado (como la prueba 56 de P5).
- **T7. Medir el cuerpo.** Medir el tamaño real de los mensajes de registro y verificación de una llave con las
  respuestas de ejemplo de la biblioteca; si alguno pasa de 16 KiB, se le lleva la cifra a David antes de subir el
  tope.

## 8. P6b: reconfirmación, comprobante y obligación

- **T8. Sello de reconfirmación** (GEN-039; ADR-0008 §7). Ruta `POST /auth/reconfirmar` con la operación y, si la
  operación lo pide, el destino que la persona vio. `labden_auth` verifica a la persona con su factor si lo
  tiene (TOTP o llave; ADR-0008 §7; ver D-P6-3) y, **solo si no tiene factor**, con la contraseña dentro de la cola de
  cálculo y escribe el sello
  con el hash del destino y vencimiento corto (**D-P6-2**). No renueva el identificador (desviación 7.2.4 aceptada).
  Freno **solo por sesión**, no por cuenta (ADR-0008 §3; C-2, F-2): un tercero con la contraseña no puede frenar las
  reconfirmaciones del dueño desde su propia sesión.
  - **Con qué se reconfirma** (David, 2026-12-18): TOTP o llave; un código de respaldo no sirve (D-P6-3). Un TOTP del
    mismo paso de 30 s ya usado se rechaza y **no cuenta en el freno solo si el código es exactamente el de ese paso**;
    cualquier otro código cuenta (D-P6-14; prueba P6-25).
  - **Sin factor (D-P6-4, David, 2026-12-18):** un **sello aparte**, con la contraseña, en la sesión `sin_factor`,
    solo para una **lista cerrada de operaciones de la propia cuenta** (en la base, como `operaciones_criticas`, con
    una columna que la marca; la lista inicial: `cerrar_mis_sesiones`). Ese sello **nunca** abre una acción sobre otra
    persona **ni emite un comprobante**: la emisión exige el sello de `consumir_sello()` y estado efectivo `pasado`.
    **La base lo impone** (revisor-seguridad, ronda 1): el sello guarda con qué se reconfirmó; el disparador de
    `INSERT` acepta un sello de contraseña solo si la operación está en la lista cerrada **y** la persona no tiene
    factor (`tiene_factor()`); una función aparte lo consume en la sesión `sin_factor`, y `consumir_sello()` no lo
    acepta. Prueba P6-24.
- **T9. Comprobante** (A4, A5; plan general P6). Tabla nueva con la operación, la persona que actúa, la persona destino,
  el laboratorio, el hash del token de la sesión que lo pidió, vencimiento corto y `usado_en`. Lo emite una función de
  `labden_funciones` que llama la API con la sesión de quien actúa: exige modo normal, **consume** un sello vigente de
  esa sesión para esa operación y ese destino, el permiso de la operación en el laboratorio de la sesión y relación
  activa del destino en ese laboratorio y, **para `reiniciar_factor`, una solicitud abierta** del destino en ese
  laboratorio con la definición de D-ACC-19 (C-7, F-1). Respuestas separadas (F-5): sin el permiso, 403; destino
  ajeno, suspendido, dado de baja o inexistente, 404; sin sello, el rechazo de reconfirmación; el sello **no se
  consume** si falla el permiso o el destino. El permiso de las tres operaciones es el **permiso protegido**
  (ACC-032, ACC-041, ACC-057). La tabla nace con `ENABLE` y `FORCE ROW LEVEL SECURITY` y políticas por rol, como el
  sello (A3; C-6); su id es aleatorio, no `uuidv7`. `labden_auth` lo consume en la base por una función de
  `labden_funciones` que **revalida** con la cuenta del destino bloqueada (relación activa, permiso de quien actúa,
  solicitud abierta) y hace la acción y la bitácora **en la misma transacción** (A5; C-5). **Operación y destino salen del
  comprobante, nunca de la petición** (GEN-122).
- **T10. Función de obligación de GEN-038.** Función de lista cerrada de `labden_funciones`, ejecutable por
  `labden_auth`: recibe la cuenta y responde solo «obligada» o «no obligada» (operador, titular del permiso protegido o
  algún permiso de dinero de GEN-038 en algún laboratorio activo). No devuelve qué permiso ni en qué laboratorio. La usa
  la entrada para decirle a una persona obligada sin factor que debe darlo de alta (ACC-030).
- **T11. Lista de las propias sesiones** (GEN-041; D-0008-1; ASVS 7.5.2). Ruta que lista las sesiones de la persona:
  agente de usuario resumido y hora, sin dirección ni lugar (D-AUD-9). Cerrar una o todas exige reconfirmar. La lista
  nunca muestra el token ni su hash; el identificador de cada fila es su **`cadena_id`** (C-11, F-6). Cerrar la propia
  sesión va por una función de `labden_funciones` que toma a la persona de `app.sesion`, lleva `persona_id` en el
  `WHERE` y consume el sello de `cerrar_mis_sesiones`; con el identificador de otra persona responde 404 y no cierra
  nada.
  **D-P6-13 (David, 2026-12-18):** la lista muestra el navegador y el sistema **resumidos**, solo a la propia persona.
  Se guarda la **etiqueta resumida** (por ejemplo, «Firefox en Windows»), calculada al crear la sesión; **nunca el
  agente de usuario completo**, y la etiqueta no va a ninguna bitácora (D-AUD-9 sigue para el registro de la cuenta).
  La etiqueta sale de una **tabla cerrada** (familia de navegador por sistema, más «Otro») y la base la valida con un
  `CHECK` sobre `sesiones.agente_usuario` (hoy `text` libre, `0003:87`; la renovación la copia). La lista ayuda a
  reconocer una sesión, no la autentica: quien tiene la contraseña puede imitar la etiqueta (nota para P10).
  Prueba P6-26.
- **T12. Avisos de la cuenta por correo** (P-PAN-38; D-0008-13). Por la bandeja de P5c, sin enlace y sin datos de
  dispositivo (propuesta del guion 7). **D-P6-9 (David, 2026-12-18):** el requisito se escribe primero en el PR de
  pendientes de los carriles, con estas respuestas:
  - la primera contraseña (al aceptar la invitación) **no avisa**;
  - el operador recibe los mismos avisos, **solo por su propia cuenta**;
  - **freno:** un aviso cada 5 minutos por cuenta y tipo;
  - el reinicio hecho por otra persona **sí avisa**.
  Si el requisito no está fusionado al empezar P6b, T12 pasa a P6c.

## 9. P6c: operaciones sobre otra persona

**Antes de P6c** (David, 2026-12-18): la enmienda fechada de ACC-033 y de ADR-0008 sobre la sesión tras un reinicio
(sección 19, punto 1) pasa por `auditor-de-plan` y `auditor-fable`, solo en ese punto, y David ve los dictámenes. Lo
que decidan esas auditorías se agrega aquí antes de escribir las pruebas de P6c.

- **T13. Solicitud de reinicio y su cancelación** desde la `pendiente` (ADR-0008 §2.3; ACC-032). Las funciones de base ya
  existen (`0008`); P6c pone las rutas, el freno de pedir y cancelar (**cancelar cuenta en el mismo freno que pedir**,
  por cuenta y por origen, en la base: propuesta del plan general, P6) y el aviso al crearla (D-0008-13). **Prueba del
  bucle** (requisito de David del 2026-12-12): muchas vueltas de pedir y cancelar (misma cuenta, también entre sus
  laboratorios; mismo origen con cuentas distintas) llegan al tope y desde ahí no crecen las solicitudes ni la
  bitácora ni salen avisos, también llamando al servicio directo.
- **T14. Aplicar el reinicio** (ADR-0008 §2.8). La API pide el comprobante (operación `reiniciar_factor`) y lo manda a
  una ruta interna nueva de `apps/auth` (`/interno/reiniciar-factor`). Una función de `labden_funciones` que consume el
  comprobante, en una transacción: bloquea la cuenta, borra TOTP, llaves y códigos, pone `factor_reiniciado_en` con
  `clock_timestamp()` después del bloqueo, marca la solicitud atendida, pone `protegido_suspendido_en` si la persona es
  titular en cualquier laboratorio (ACC-034), y escribe la bitácora del laboratorio que reinicia y, en cada laboratorio
  donde es titular, la suspensión sin decir dónde se pidió. Después: aviso a la persona y **primer enlace de ACC-033**
  por la bandeja. La prueba de P3 que simula el reinicio con el administrador del arnés se repite con la función real.
  - **Después del reinicio** (David, 2026-12-18; sección 19, punto 1): hasta dar de alta un factor nuevo con el enlace
    de ACC-033, la sesión de esa cuenta **solo sirve para pedir el enlace y dar de alta el factor**: ningún permiso,
    en ningún laboratorio. Quien nunca tuvo factor no cambia. Lectura del agente, la fija la enmienda auditada: la
    marca la pone solo el reinicio de T14 y se levanta con el alta; quitar uno mismo su último factor (T5) no la pone.
    La base la impone (reemplazo de `sesion_vigente()`, `mis_permisos()` y `tiene_permiso()`, listados en la sección
    10). **Choque a resolver en la enmienda:** D-P6-4 deja a una sesión `sin_factor` cerrar sus sesiones con
    contraseña; 19.1 dice «solo sirve para pedir el enlace y dar de alta el factor». Prueba P6-27.
  - **P-PAN-33** (David, 2026-12-18): un titular que pide el reinicio en su propio laboratorio, donde hay otro titular,
    se reinicia y su permiso protegido queda suspendido hasta que el otro titular lo levante (ADR-0008 §2.8). Entra en
    P6-17.
- **T15. Cerrar las sesiones de una persona en un laboratorio** (ACC-057; GEN-014; A1). Comprobante
  `cerrar_sesiones`; **una sola función de `labden_funciones`** consume el comprobante, borra las sesiones de esa persona
  con `laboratorio_id` de ese laboratorio (no las de otros) y escribe la bitácora, en la misma transacción (A5; C-5);
  aviso a la persona sin nombrar sus otros laboratorios, con el freno de D-ACC-24 (un aviso cada 5 minutos). **Prueba:** la sesión en
  B sigue y el token viejo de A no parece una reutilización (no cierra B).
- **T16. Mandar el enlace de recuperación de otra persona** (ACC-041; GEN-040). Comprobante `mandar_recuperacion`; el
  enlace va al correo de la persona por la bandeja; freno de GEN-033 (uno cada 5 minutos por cuenta) y el tope diario
  por laboratorio de D-ACC-20; un enlace nuevo invalida los anteriores. Ninguna ruta recibe la contraseña de otro
  (ACC-040).
- **Defensas nuevas en `docs/AMENAZAS.md`:** cada parte (P6-0 a P6d) agrega en su PR las filas de las fronteras que
  cambia (rutas internas con efecto destructivo, sello, comprobante, acompañamiento).
- **T17. Levantamiento de la suspensión de ACC-034** (D-P6-7, David, 2026-12-18: **función y ruta en P6c**): la
  función de base que lo inserta y su ruta, con reconfirmación y comprobante de otro titular de ese laboratorio.

## 9b. P6d: acompañamiento (al final; no detiene P7 a P9)

- **T18. Entrar, renovar y salir del modo** (GEN-110, GEN-111; D-P6-8): con reconfirmación del operador, que debe
  tener factor; vence a los 15 minutos; bitácora de inicio, renovación y fin; aviso de GEN-111 al laboratorio.
- **T19. Qué lee el operador** (David, 2026-12-18; cierra el hueco provisional de P4): **todo lo que lee un
  administrador de ese laboratorio, por las mismas rutas de lectura, sin poder cambiar nada**, con cada consulta en la
  bitácora (cuando T20 la confirme) y el aviso de GEN-111. **Pregunta a David antes de las auditorías de P6d**
  (revisor-seguridad, ronda 1): los roles los edita cada laboratorio (GEN-012), así que «lo que lee un administrador»
  se fija como una **lista cerrada de permisos de lectura del catálogo**, y David ve si incluye dinero (GEN-038) y
  datos de pacientes y de personal. El texto se escribe en la SPEC general (PR de pendientes de los carriles) y esta
  sección pasa por `auditor-de-plan` y `auditor-fable` **antes de construir P6d**.
- **T20. Bitácora de cada consulta:** se mide su costo con el criterio de la sección 2 antes de prometerla; el modo no
  se usa con laboratorios reales hasta tenerla (fila de `docs/LISTA-ARRANQUE.md`).
- P5 dejó aquí la prueba 60 («en acompañamiento») y el caso (a) del interbloqueo de la purga.
- **Pruebas de P6d** (se numeran al empezar P6d, P6-29 en adelante): cada escritura intentada por cada ruta y función
  se rechaza en la base (políticas con `modo = 'normal'`); sin sello ni comprobante; sin cambio de laboratorio; el
  vencimiento de 15 minutos se comprueba en cada consulta; la consulta se niega si la bitácora no la guarda (GEN-110);
  ninguna lectura tiene efectos secundarios.

## 10. Migraciones (números al crearlas; cada una aditiva y sola en su tema)

| Parte | Qué agrega | Notas de seguridad de BD |
|---|---|---|
| P6-0 (si D-P6-10 elige la base) | Columna de persona en la bandeja de avisos, índice único parcial y reemplazo de `anotar_reutilizacion()` | `search_path` fijo y los mismos EXECUTE (C-10) |
| P6a | GRANT mínimos de `retos_webauthn`, `codigos_respaldo` y `concesiones_alta` a `labden_auth`, **y los de `labden_funciones`** (INSERT y DELETE en `sesiones` para crear la `pasado` y cerrar las demás, consumir concesiones, borrar códigos; C-4); función de confirmar con dos modos (F-3); tipo de correo `alta_factor` en `correos_de_cuenta` **con columna `cadena_id`**, su permiso y un `CHECK` por tipo, porque `enlaces` exige la cadena en `primera_alta` y `acc033` (`0002:41`; C-3) | `SECURITY DEFINER` con `search_path` fijo y `REVOKE EXECUTE … FROM PUBLIC`; evidencia por los dos caminos |
| P6b | Tabla de comprobantes con RLS y FORCE y políticas por rol (A3; C-6), funciones de emitir y consumir, función de obligación, operaciones críticas nuevas (`reiniciar_factor`, `cerrar_sesiones`, `mandar_recuperacion`, `cerrar_mis_sesiones`, `levantar_suspension`), tipos de correo de avisos (reemplazo del `CHECK` de `0015:21`) y sus `tipos_accion` de bitácora | Cada GRANT, política y tipo reservado, listado con su justificación (C-4) |
| P6c | Funciones de aplicar el reinicio, cerrar sesiones en un laboratorio, mandar recuperación y levantar la suspensión (con política de INSERT en `levantamientos_suspension`, que tiene FORCE; C-4); freno de pedir y cancelar; dónde se cuenta el tope diario de ACC-041 por laboratorio (C-8) | Bloqueo `FOR UPDATE` literal de la cuenta primero (T14 del plan de P3; B1) |
| P6d | Lo que pida el acompañamiento | — |

**Para todas las filas** (`AGENTS.md` §4; revisor-seguridad, ronda 1): toda función nueva fija su `search_path`; si
es `SECURITY DEFINER`, además `REVOKE EXECUTE … FROM PUBLIC`; toda tabla nueva, `REVOKE ALL … FROM PUBLIC` y `GRANT`
mínimo; las tablas con laboratorio, `ENABLE` y `FORCE ROW LEVEL SECURITY` con políticas `USING` y `WITH CHECK`, y
`UPDATE` y `DELETE` con el predicado del laboratorio en el `WHERE`; se revisan los default privileges. Las tablas
nuevas de vida corta (retos, concesiones, comprobantes, sellos) entran en la purga por lotes con `SKIP LOCKED` y llevan
índice de vencimiento e índices de sus llaves foráneas, con `EXPLAIN ANALYZE` en el PR. Un solo reto de llave vivo
por sesión, y pedirlo cuenta en el freno. P6c lista además el reemplazo de `sesion_vigente()`, `mis_permisos()` y
`tiene_permiso()` que pida la enmienda de la sección 19.

**Orden de candados (C-12):** cuenta → fila de la bandeja → enlaces, como en P5. Consumir un comprobante: leerlo sin
bloquear → bloquear la cuenta del destino → bloquear el comprobante con `FOR UPDATE` y revalidar. Las tablas nuevas
(comprobantes, retos, concesiones, códigos) van después de la cuenta y entran en `TOCA_A_LA_PERSONA` de
`pruebas/con-base/auth/candados.prueba.ts`, con pruebas de dos conexiones. La revisión experta
(`docs/planes/revision-experta-postgres.md` §12) suma P6b y P6c.

## 11. Pruebas (prueba primero; `sb` sin base, `cb` con base)

| # | Garantiza | Fuente | Tipo |
|---|---|---|---|
| P6-1 | TOTP con los vectores del RFC 6238; el mismo código no pasa dos veces, tampoco en paralelo | ADR-0008 §1; ACC-031 | sb, cb |
| P6-2 | Un secreto copiado a otra cuenta o con una versión retirada no descifra; el arranque falla sin llavero | ADR-0008 §1; D-0008-9 | sb |
| P6-3 | Pasar el factor crea otra fila `pasado` con otro token y la `pendiente` deja de servir | ADR-0008 §2.4; ASVS 7.2.4 | cb |
| P6-4 | Cada código de respaldo sirve una sola vez, también en paralelo; generar nuevos invalida los anteriores | ACC-031, ACC-036 | cb |
| P6-5 | Un reto de llave sirve una vez, vence a los 5 minutos y no sirve para otra sesión ni otro propósito; un contador que baja se rechaza y queda en la bitácora de la cuenta | ADR-0008 §1 | cb |
| P6-6 | El contador de la fila y el freno del factor cortan a los 10 intentos sin revelar nada; el tope de 10 filas `pendiente` por hora responde igual que un frenado | ADR-0008 §2.4 y §3 | cb |
| P6-7 | **Carrera:** pasar el factor y un reinicio a la vez no dejan una sesión `pasado` posterior al reinicio | ADR-0008 §2.1 | cb, dos transacciones |
| P6-8 | Primera alta: sin enlace no hay alta; con enlace, la confirmación cierra las demás sesiones de la persona (también la de un tercero que solo tenía la contraseña) | ACC-036; D-0008-8 | cb |
| P6-9 | Quitar el último factor borra los códigos, renueva como `sin_factor` y cierra las demás; dar otro de alta exige el enlace | ADR-0008 §2.5; D-0008-12 | cb |
| P6-10 | **ACC-030 por la ruta real:** dar un permiso de dinero a alguien con sesión abierta sin factor; la acción se rechaza hasta que lo pasa | ACC-030; A8 | cb |
| P6-11 | El operador sin factor no usa nada de GEN-038 (prueba 13 de P5) | GEN-038 | cb |
| P6-12 | `labden_app` no puede escribir un sello; una acción crítica sin sello se rechaza; un sello usado no sirve para otra acción; dos acciones en paralelo no comparten un sello | GEN-039; ADR-0008 §7 | cb |
| P6-13 | Un comprobante vencido, usado, de otra persona, de otra operación, de otro laboratorio o pedido desde acompañamiento se rechaza; operación y destino salen del comprobante aunque el cuerpo diga otra cosa | A4, A5; GEN-122 | cb |
| P6-14 | La función de obligación responde solo «obligada» o «no», sin decir qué permiso ni dónde | GEN-038; ADR-0002 ronda 3 | cb |
| P6-15 | La lista de sesiones no muestra tokens ni direcciones; cerrar una exige reconfirmar y no cierra otras | GEN-041; D-0008-1 | cb |
| P6-16 | Bucle de pedir y cancelar el reinicio: al llegar al tope no crecen solicitudes, bitácora ni avisos, también llamando al servicio directo | Requisito de David, 2026-12-12 | cb |
| P6-17 | **Reinicio de punta a punta:** en A, con comprobante; borra factores; la persona entra `sin_factor`; sus sesiones de B quedan degradadas; ACC-034 suspende el protegido en todos sus laboratorios y un levantamiento viejo no vale para un reinicio nuevo; **P-PAN-33:** un titular que pide el reinicio en su laboratorio, donde hay otro titular, queda reiniciado y con el protegido suspendido hasta que el otro lo levante | ADR-0008 §2.8; ACC-032 a ACC-034 | cb |
| P6-18 | `cerrar_sesiones` en A cierra las sesiones en A y no en B; el token viejo de A no cierra B como reutilización (la baja es de P8) | GEN-014; A1; ACC-057 | cb |
| P6-19 | Mandar el enlace de recuperación de otro: freno de 5 minutos, tope diario por laboratorio y un enlace nuevo invalida los anteriores; ninguna ruta recibe la contraseña de otro | ACC-040, ACC-041 | cb |
| P6-20 | Una ruta interna nueva sin identidad, o pedida por el reenvío del navegador, se rechaza; el rechazo deja su línea sin datos | Plan general P6; T0.2 | sb, cb |
| P6-21 | Cada tabla y función nueva entra en la matriz de permisos y en la evidencia de BD; las migraciones aplican desde cero por los dos caminos | `AGENTS.md` §4 | cb |
| P6-22 | Ningún registro técnico lleva secretos TOTP, códigos, retos, tokens ni correos | `AGENTS.md` §4 | cb |
| P6-23 | Quien entró con un código de respaldo puede dar de alta un factor nuevo; el código no sirve para reconfirmar | D-P6-3 (David, 2026-12-18) | cb |
| P6-24 | El sello sin factor solo vale para la lista cerrada de operaciones de la propia cuenta; nunca abre una acción sobre otra persona ni emite un comprobante; un `INSERT` directo de `labden_auth` de ese sello para una persona con factor se rechaza; `consumir_sello()` no lo acepta en una sesión `pasado`; no sirve para una operación fuera de la lista | D-P6-4 (David, 2026-12-18) | cb |
| P6-25 | Reconfirmar con el código exacto del paso ya usado se rechaza sin contar en el freno; cualquier otro código fallido cuenta, también los de los pasos vecinos; los intentos que no cuentan siguen contando en el tope por origen y en la cola | D-P6-14 (David, 2026-12-18) | cb |
| P6-26 | La lista guarda y muestra solo la etiqueta resumida, a la propia persona; el agente de usuario completo no se guarda y la etiqueta no está en ninguna bitácora; un agente hostil (largo, con HTML o caracteres de control) termina en «Otro» | D-P6-13 (David, 2026-12-18); D-AUD-9 | cb |
| P6-27 | Tras un reinicio hecho por otra persona, la sesión de esa cuenta solo pide el enlace y da de alta el factor: ningún permiso en ningún laboratorio hasta el alta, comprobado sobre **todas las rutas registradas** (denegar por defecto, también elegir laboratorio, leer datos propios y cambiar la contraseña, según fije la enmienda); quien nunca tuvo factor no cambia | Enmienda de ACC-033 y ADR-0008 (David, 2026-12-18; sección 19) | cb |
| P6-28 | Los avisos de la cuenta: la primera contraseña no avisa; el operador solo por su cuenta; uno cada 5 minutos por cuenta y tipo; el reinicio hecho por otra persona avisa | D-P6-9, P-PAN-38 (David, 2026-12-18) | cb |

Cada fila de ASVS que la tabla de ADR-0008 §9 asigna a P6 cita su ID en su prueba.

## 12. Números (todos propuesta del agente salvo que se diga)

| Número | Valor propuesto | Fuente |
|---|---|---|
| Intentos de factor por fila `pendiente` | 10 | ADR-0008 §2.4 (propuesta) |
| Filas `pendiente` nuevas por cuenta y hora | 10 | ADR-0008 §2.4 (propuesta) |
| Vencimiento de la `pendiente` | 10 minutos | Ya en la base (`0003:518`) |
| Reto de llave | 5 minutos | ADR-0008 §1 (propuesta) |
| Alta sin confirmar | 10 minutos | ADR-0008 §1 (propuesta) |
| Ventana de TOTP | ±1 paso de 30 s | ADR-0008 §1 |
| Códigos de respaldo | 10 de 120 bits | ADR-0008 §1 |
| Vencimiento del sello | **5 minutos, una sola acción** | D-P6-2 (David, 2026-12-18) |
| Freno de los avisos de la cuenta | uno cada 5 minutos por cuenta y tipo | D-P6-9 (David, 2026-12-18) |
| Intentos de los correos de la cuenta con enlace | 3 intentos (2 reintentos) dentro de la vigencia | D-P6-11 (David, 2026-12-18) |
| Vencimiento del comprobante | 2 minutos | Propuesta |
| Enlace de alta (ACC-033, ACC-036) | 15 minutos; uno cada 5 minutos | GEN-036; ACC-033 (SPEC) |

## 13. Decisiones para David

| ID | Pregunta | Propuesta | David, 2026-12-18 |
|---|---|---|---|
| D-P6-1 | ¿Se parte P6 en P6-0, P6a, P6b, P6c y P6d (sección 5)? | Sí | Sí, cinco PR. P6d va al final y no detiene el arranque de P7 a P9. |
| D-P6-2 | ¿Cuánto vale un sello de reconfirmación? ADR-0004 dice «una sola acción» y que la ventana exacta la confirma David | 5 minutos y una sola acción | Sí, 5 minutos y una sola acción. |
| D-P6-3 | ¿Un código de respaldo sirve para reconfirmar? Sirve para pasar el factor (ACC-031), pero reconfirmar con él lo gasta | No: reconfirma con TOTP, llave o, sin factor, la contraseña. Quien solo tiene códigos primero pasa uno al entrar | No sirve para reconfirmar. Prueba: quien entró con un código de respaldo puede dar de alta un factor nuevo (P6-23). |
| D-P6-4 | Las acciones de la propia cuenta de quien **no** tiene factor (cerrar una de sus sesiones, GEN-041) no pueden usar `consumir_sello()`, que exige `pasado` | Un sello aparte, solo para operaciones de la propia cuenta, con la contraseña y en la sesión `sin_factor`; nunca para acciones sobre otra persona | Sí, sello aparte con contraseña. Condición: lista cerrada de operaciones de la propia cuenta y una prueba de que nunca abre una acción sobre otra persona ni emite un comprobante (P6-24). |
| D-P6-5 | Nombre y formato del llavero del secreto TOTP | `LABDEN_LLAVES_TOTP`: lista de `versión:llave en base64` de 32 bytes, la última es la vigente; fila en `docs/LISTA-ARRANQUE.md` | Sí. |
| D-P6-6 | `rpID` y orígenes de WebAuthn: ¿de una variable nueva o del origen único ya configurado? | Del origen único del servidor (`LABDEN_ORIGEN`), nunca de cabeceras; en local, `localhost` | Sí. Fila en `docs/LISTA-ARRANQUE.md`: el dominio definitivo se decide antes de que haya usuarios reales, porque cambiarlo deja sin servir todas las llaves de acceso. |
| D-P6-7 | El levantamiento de ACC-034 (la sección 1 lo saca de P6 «como ruta de ACC» hasta que se decida): ¿la función en P6c y la ruta en P8, o todo en P6c? (el plan general dice «P6 o P8, lo fija el plan») | Función y ruta en P6c, junto al reinicio que pone la marca: así nunca hay una marca sin forma de levantarla | Función y ruta en P6c. |
| D-P6-8 | El modo acompañamiento (GEN-110, GEN-111): ¿en P6d o en un paso propio después de P8? P5 dejó para él la prueba 60 y el caso (a) del interbloqueo | P6d, solo entrar, renovar y salir con reconfirmación, bitácora y aviso; la bitácora de **cada consulta** se mide antes de prometerla | P6d como se propone. Fila en `docs/LISTA-ARRANQUE.md`: el modo no se usa con laboratorios reales hasta tener la bitácora de cada consulta (GEN-110), con la medición. Qué lee el operador: sección 9b, T19. |
| D-P6-9 | El aviso «tu contraseña cambió» y los del factor (P-PAN-38) **no tienen requisito en la SPEC** y tienen cuatro preguntas abiertas en los pendientes de los carriles (¿la primera contraseña?, ¿al operador?, ¿freno?, ¿el reinicio hecho por otro?). ¿Se construyen en P6b una vez escrito el requisito, o se apartan? | Se escriben primero en el PR de pendientes de los carriles; P6b los construye si llegan a tiempo, si no, P6c | El requisito se escribe primero en el PR de pendientes, con las respuestas de P-PAN-38 de T12. |
| D-P6-10 | Tope de avisos de reutilización por persona (T0.3; `docs/AMENAZAS.md`, fila del 2026-12-18). Por cadena no basta: una persona con muchas cadenas sigue llenando la bandeja. Por persona exige columna nueva y reemplazar `anotar_reutilizacion()` en una migración | Uno pendiente por **persona**, en la base, porque la reutilización ya cierra todo lo de la persona | Uno pendiente por persona, en la base. |
| D-P6-11 | Los correos de alta de factor (ACC-033, ACC-036): ¿con los mismos 3 intentos (2 reintentos) que el de recuperación? Choca con D-NOT-11 («no se reintenta solo»), igual que el de recuperación (hallazgo del 2026-12-18) | Sí, iguales que el de recuperación, con la SPEC de NOT enmendada en el PR de pendientes | Sí, 3 intentos (2 reintentos), y se enmienda D-NOT-11. |
| D-P6-12 | ACC-035: el operador que pierde su factor no tiene camino. ¿Sigue así en la ola 1a? | Sigue pendiente; antes de staging hace falta una respuesta (pendiente de los carriles, parte B 6) | Sigue pendiente; David lo contesta antes de staging. |
| D-P6-13 | ¿La lista de las propias sesiones muestra el agente de usuario resumido (ADR-0008 §9, 7.5.2), o D-AUD-9 («no guardar ni mostrar el dispositivo», AUD-041) también la alcanza? | Mostrar solo el tipo de navegador y de sistema, resumidos, porque la persona necesita reconocer su sesión para cerrarla; si D-AUD-9 la alcanza, solo las horas | Sí, navegador y sistema resumidos, solo para la propia persona. Se guarda la etiqueta resumida, nunca el agente de usuario completo, y no va a ninguna bitácora. |
| D-P6-14 | Reconfirmar con TOTP en el mismo paso de 30 s en que se entró se rechaza como reutilización. ¿Cuenta en el freno? (`auditor-fable`) | No cuenta; la respuesta pide esperar al siguiente código | No cuenta en el freno solo si el código es exactamente el del paso ya usado; cualquier otro cuenta. |
| D-P6-15 | A6 pide comprobante, borrado de sesiones y baja en la misma transacción, y no es posible: son dos conexiones (`auditor-fable`). ¿Se acepta para P8 el orden emitir y confirmar → llamada interna → marcar la baja? | Sí; una sesión abierta en esa ventana queda como fila muerta sin daño (`0003:256-258`) | Se acepta ese orden como base del plan de P8, con una prueba de que un fallo a la mitad se puede repetir sin daño. Se confirma en las auditorías de P8. |

## 14. Riesgos y cómo se deshace

- **Dos bibliotecas de un solo mantenedor** (ADR-0008 §10): versión fija, lockfile, `--ignore-scripts`, un módulo que
  las envuelve, vectores de prueba y `revisor-seguridad` en cada subida de versión. Si una cae, se cambia el módulo
  envoltorio.
- **Una persona se queda fuera** si el alta o el reinicio fallan a la mitad: todo va en una transacción; la salida de la
  persona es recuperar la contraseña, que no quita el factor (ASVS 6.4.3), o el reinicio por un titular.
- **Llavero TOTP perdido:** los secretos no descifran y nadie pasa el TOTP; quedan las llaves y los códigos. El llavero
  vive en Secret Manager (D8) con sus versiones; rotarlo es parte de la guía de staging.
- **Sello o comprobante mal atados:** la prueba P6-13 recorre cada eje (persona, operación, laboratorio, sesión, modo,
  vencimiento, uso).
- **Cómo se deshace:** cada parte se revierte con un PR; las migraciones son aditivas y se corrigen con una nueva. Una
  vez dados de alta factores reales, revertir P6a deja filas de `factores_totp` sin uso: inocuo, porque nadie puede
  pasar de `pendiente` sin el código; las personas con factor quedarían en `pendiente` sin salida, así que **no se
  revierte P6a con usuarios reales sin el OK de David**.

## 15. Lo que no se pudo verificar al escribir el plan

- La documentación de `otpauth` 9.6.0 y `@simplewebauthn/server` 14.2.0: se lee al instalarlas (T1), no se leyó hoy.
- El tamaño de los mensajes de WebAuthn frente al tope de 16 KiB (T7).
- Si la bitácora de «cada consulta» del acompañamiento cabe sin costo (D-P6-8).
- ~~Si `tiene_permiso()` ya rechaza los permisos de GEN-038 sin factor~~: resuelto por las auditorías, `mis_permisos()`
  ya lo exige (`0005:178`); P6-10 lo comprueba por la ruta.

## 16. Nivel de riesgo y revisión

Alto en todas las partes. Cada PR pasa por `revisor-spec`, `revisor-seguridad` (con SQL e índices) y `verificador`, y el
código por `auditor-fable` como en P5. Tope de 3 rondas. OK de David por acción (push, PR y fusión).

## 17. Registro de cambios de este plan

- 2026-12-18: versión inicial, para `auditor-de-plan` y `auditor-fable`.
- 2026-12-18: ronda 1 de `auditor-de-plan` (12 condiciones) y `auditor-fable` (8 condiciones; «Modelo: Fable 5.2
  (claude-fable-5-2)»): **APROBADO CON CONDICIONES** los dos. Correcciones en T0.1, T0.2, T0.3, T3, T5, T8, T9, T11,
  T15, las secciones 10 y 11 y D-P6-7 y D-P6-10; el resto, en la sección 18.
- 2026-12-18: respuestas de David a D-P6-1 a D-P6-15 (sección 13) y sus decisiones nuevas (sección 19). Cambian el
  estado, el alcance, la sección 5 (orden), T0.3, T5, T8, T11, T12, P6c (enmienda previa, T14 y T17), la sección 9b
  nueva (P6d), la sección 12 y las pruebas P6-23 a P6-28. P6-0 suma T0.4 y T0.5. La sección 9b pasa por las
  auditorías antes de construir P6d.
- 2026-12-18: ronda 1 de `revisor-spec` (5 🟡) y `revisor-seguridad` (5 🟡), sin importantes. Corregidos: base
  `d8cd5da`, la viñeta vieja de ACC-034 en «No entra», el título de la sección 5, T0.4 y T0.5 (cómo se ve su rojo),
  T8 (contraseña solo sin factor), el sello sin factor impuesto en la base, la etiqueta de tabla cerrada, el criterio y
  el choque de la sesión tras un reinicio, la lista cerrada de lectura del operador (pregunta a David), las pruebas de
  P6d, los criterios de `AGENTS.md` §4 y la purga en la sección 10, la tarea de AMENAZAS, P-PAN-33 en P6-17 y la
  referencia al §12 de la revisión experta.

## 18. Condiciones de las auditorías (ronda 1, 2026-12-18)

`C-n` son de `auditor-de-plan`; `F-n`, de `auditor-fable`. Ninguna pide rediseñar. Las que coinciden se juntan.

| Condición | Qué pide | Dónde queda | Cuándo |
|---|---|---|---|
| C-1, F-8 | Cada tarea con su prueba, su rojo esperado y su archivo en `test-results/rojos/`; pruebas de T12 y T17 | Tabla tarea → prueba → rojo esperado → archivo, que se escribe **antes de empezar cada parte** y entra en su PR | Antes de cada parte |
| C-2, F-2 | Freno de la reconfirmación solo por sesión (ADR-0008 §3) | T8 (corregido) | P6b |
| C-3 | La bandeja de correos lleva la cadena para los enlaces de alta | Sección 10, P6a (corregido); P6-8 prueba que el enlace pedido por el dueño no sirve en la sesión de un tercero | P6a |
| F-3 | Confirmar un factor agregado desde `pasado` sin dar `UPDATE (confirmado_en)` a `labden_auth`: una función con dos modos, `confirmado_en = transaction_timestamp()`, prueba en la matriz y prueba de carrera de dos confirmaciones con la misma concesión | T5 y sección 10 (corregidos) | P6a |
| C-4 | Listar cada GRANT, política y `tipos_accion` de `labden_funciones` | Sección 10 (corregida); el detalle por objeto va en cada PR con la evidencia de BD | Cada parte |
| C-5 | Acción y bitácora en una sola función y transacción (A5) | T9 y T15 (corregidos); T16 igual | P6c |
| C-6 | Comprobante con RLS y FORCE (A3) | T9 y sección 10 (corregidos) | P6b |
| C-7, F-1 | El reinicio exige solicitud abierta al emitir y al consumir (ACC-032, D-ACC-19) | T9 (corregido). **Pruebas nuevas:** sin solicitud, vencida, cancelada, atendida, superada (la persona pasó su factor) y de otro laboratorio responden 404; cancelada o superada entre emitir y consumir no se aplica | P6b y P6c |
| C-8, F-5, F-7 | Pruebas de la SPEC que faltan: 403 sin permiso y 404 desde otro laboratorio por cada operación; D-ACC-24 (un aviso cada 5 minutos, también crear, cancelar y volver a crear); ACC-034 responde igual sea o no titular en B y la bitácora de B no nombra a A; ACC-041 responde igual se mande o no el correo; ACC-036 rechaza alta y códigos nuevos desde una sesión que solo pasó la contraseña; dónde se cuenta el tope diario de ACC-041 | Se agregan a la tabla de la sección 11 al empezar P6b y P6c | P6b y P6c |
| C-9 | T0.1 conserva el descarte por huella y acota las anotaciones simultáneas | T0.1 (corregido) | P6-0 |
| C-10, F-4 | T0.3 por persona, con la migración real | T0.3, sección 10 y D-P6-10 (corregidos) | Antes de que David decida D-P6-10 |
| C-11, F-6 | El identificador de la lista de sesiones y la prueba de otra persona | T11 (corregido) | P6b |
| C-12 | Orden de candados con las tablas nuevas | Sección 10 (corregida) | Cada parte |

**Recomendaciones que se adoptan** (no bloquean):
- la acción del freno se llama `segundo_factor` (T3);
- el primer código tras el alta (`ultimo_paso` nulo) tiene su prueba (T3);
- la autoría de la entrada de ACC-034 en la bitácora de B es la propia persona, nunca el titular de A (GEN-006);
- la función de obligación (T10) toma a la persona de la sesión, sin argumento, y lee `permisos.exige_segundo_factor` y
  el permiso protegido, no una lista fija;
- el reinicio borra las filas `pendiente` vivas de la persona y la emisión exige que la persona tenga factor;
- al atender un reinicio, `apps/auth` vuelve a cero el contador `segundo_factor` de la cuenta (ADR-0008 §3);
- la codificación del destino del sello se fija por operación en un solo lugar;
- P6-10 da el permiso con el arnés, porque en P6 no hay ruta que dé permisos, y lo dice;
- cada parte lista sus archivos en su PR.

**Lo que se llevó a David aparte** (contestado el 2026-12-18):
- **A6 al pie de la letra no es posible** (D-P6-15): el comprobante que emite la API no lo ve `labden_auth`
  hasta que se confirma, y son dos conexiones. David acepta como base del plan de P8 el orden emitir y confirmar →
  llamada interna → marcar la baja, con una prueba de que un fallo a la mitad se puede repetir sin daño; se confirma en
  las auditorías de P8.
- **TOTP al reconfirmar en el mismo paso de 30 s** (D-P6-14): ver T8.

**Riesgos del diseño ya aceptado que P6 vuelve reales** (`auditor-fable`; no son defectos del plan):
- un titular de A que además tenga la contraseña de X puede crear la solicitud y atenderla, y con la contraseña sola
  llegar a lo que X ve en B sin permisos de GEN-038; el control es el aviso al crear la solicitud (D-0008-13);
- un único titular que pide su reinicio deja a su laboratorio sin permiso protegido utilizable hasta el rescate de la
  ola 1b (ACC-034).

**Segunda revisión recomendada por las dos auditorías:** una persona con experiencia en Postgres y en autenticación web
revisa el SQL de P6b y P6c (orden de candados, permisos de `labden_funciones`) antes de staging, además de la revisión
experta de D-0008-11. **David la aceptó el 2026-12-18** y va en el paquete de `docs/planes/revision-experta-postgres.md`.

## 19. Decisiones nuevas de David que tocan P6 (2026-12-18)

1. **La sesión después de un reinicio hecho por otra persona.** Hasta que la persona dé de alta un factor nuevo con
   el enlace de ACC-033, la sesión de esa cuenta solo sirve para pedir el enlace y dar de alta el factor: ningún
   permiso, en ningún laboratorio. Quien nunca tuvo factor no cambia. Va como **enmienda fechada de ACC-033 y de
   ADR-0008**, en su propio PR, que pasa por `auditor-de-plan` y `auditor-fable` solo en ese punto; David ve los
   dictámenes **antes de P6c**. No detiene P6-0 ni P6a. En P6c: T14 y P6-27.
2. **P-PAN-33.** Un titular que pide el reinicio en su propio laboratorio, donde hay otro titular, se reinicia y su
   permiso protegido queda suspendido hasta que el otro titular lo levante (como ADR-0008 §2.8). El texto de ACC-032 y
   ACC-034 se alinea en el PR de pendientes de los carriles, y el guion de pantallas recibe el aviso de que ese caso ya
   se puede dibujar. En P6c: T14 y P6-17.
3. **Rescate.** Fila obligatoria en `docs/LISTA-ARRANQUE.md`: antes de migrar laboratorios reales existe el rescate de
   GEN-051 o un procedimiento manual documentado y probado, por los laboratorios con un solo titular. Va en el PR de
   pendientes de los carriles.
4. **GEN-131, regla provisional** hasta el asesor legal: un titular del laboratorio pide quitar los datos de un
   paciente, con reconfirmación; se borran su nombre y sus archivos clínicos, y la orden queda con sus trabajos e
   importes, sin identificarlo. Es irreversible y queda en la bitácora sin el nombre. Lo que no alcanza (texto libre de
   mensajes y notas; respaldos) va como pregunta para el asesor. Se construye antes de recibir datos reales. El texto
   va a la SPEC general en el PR de pendientes. **Propuesta de fase (del agente, decide David):** no cabe en P6 porque
   necesita órdenes y archivos clínicos; se propone como paso propio al cerrar el módulo de archivos de la ola de
   órdenes, antes de la primera migración de datos reales, con la operación crítica `quitar_datos_paciente` y el sello
   de P6b.
