# Plan: P5, servicio de inicio de sesión

- **Estado:** **aprobado por David el 2026-12-13**, con las decisiones D-P5-1 a D-P5-13 y sus condiciones (sección
  15b). Antes, ronda 1 de auditorías (`auditor-de-plan` y `auditor-fable`: APROBADO CON CONDICIONES, incorporadas en la
  sección 22). Lo que sigue marcado «propuesta del agente» y no aparece en la sección 15b sigue siendo propuesta.
- **Fecha:** 2026-12-13. **Hecho con:** skill `plan-por-pasos`.
- **Base:** `origin/dev` en `dda2fe6`, con P4 terminado (#38) y las migraciones 0001 a 0011 fusionadas.
- **Nivel de riesgo:** alto. Toca autenticación, sesiones, permisos, aislamiento, una migración, `package.json`, la
  configuración de lint y `packages/servidor`. Pasa por las dos auditorías (`AGENTS.md` §2).
- **Detalla:** el paso P5 de `docs/planes/cimientos-ola-1a-2026-12-10.md` con su nota del 2026-12-11 (que manda sobre
  el texto del paso), las condiciones A1, A2, A7 y A11 de su sección 5b, y ADR-0008 (secciones 1, 2.1 a 2.7, 3, 3.1, 4,
  5, 6, 9, 10, 11 y 13, y las notas del 2026-12-11 y del 2026-12-12). Si este plan y el general chocan en P5, manda este y
  el cambio se anota en el general en el PR que corresponda (sección 13).

## 1. Objetivo y alcance

Que exista el servicio de inicio de sesión (`apps/auth`), el **único** que abre, renueva y cierra sesiones, conectado
solo como `labden_auth`: contraseñas con Argon2id, freno de intentos sin revelar cuentas, sesiones por laboratorio,
enlaces de un solo uso, invitaciones y la detección de un identificador reutilizado (GEN-042), con la API mirándolo
solo por la cookie y por una ruta interna.

**Entra en P5:**
- contraseñas: Argon2id con `crypto.argon2`, regla GEN-034 con la lista de palabras del contexto (ADR-0008 §8), cola de
  cálculo y hash de relleno (GEN-032, GEN-034);
- freno de intentos por cuenta, por origen y por acción (GEN-033), y la dirección de origen de ADR-0008 §3.1;
- entrar, salir, salir de todos lados, elegir laboratorio y renovar el identificador (GEN-006, GEN-041, GEN-102,
  ADR-0005), con la cookie `__Host-labden-sesion`;
- recuperar la contraseña, cambiar la propia, canjear enlaces (incluido el del primer operador, A11) y aceptar
  invitaciones (GEN-031, GEN-036, GEN-040);
- la ruta interna de GEN-042, la identidad entre servicios y la **cola de reintentos** del aviso (D-P4-2), con su
  prueba de punta a punta (A2);
- el registro de la cuenta de lo que pasa antes de elegir laboratorio (ACC-081, GEN-120), el puerto de correo con su
  implementación local (D7) y el reenvío local de `/auth/*` desde Next.js (ADR-0008 §5);
- los ajustes de `packages/servidor` que P1 dejó para P5: el token antifalsificación atado a la sesión y con
  vencimiento (`docs/tareas/CIMIENTOS-ACTIVA.md`, corte de P1, ronda 1).

**No entra en P5:**
- segundo factor, llaves de acceso, códigos de respaldo, reconfirmación y sellos, y todo lo «sobre otra persona»
  (reinicio del factor, enlace de recuperación mandado por un titular, cierre de sesiones ajenas): son de P6 y P8.
  **El cambio de contraseña ajena no se construye** (GEN-040, ACC-040, D9). Una persona con factor entra en P5 hasta una
  sesión `pendiente` y ahí se queda; pasar el factor es de P6.
- la lista de sesiones de la persona y el cierre de una sola tras reconfirmar (D-0008-1): necesitan reconfirmación (P6).
  P5 solo guarda el agente de usuario resumido que ya tiene la columna.
- el modo acompañamiento y toda función del operador (exigen `pasado`, P6).
- la renovación por cambio de permisos (ACC-013) y su llamada desde la API: es de P8, que es quien detecta el cambio.
- el verificador de contraseñas heredadas de WL (`bcryptjs`, ola 1b): P5 solo deja la costura (una credencial con
  `origen = 'wl_envuelta'` se trata como inválida hasta que llegue MIG).
- pantallas diseñadas: ver decisión D-P5-6. P5 entrega los puntos de entrada JSON y, como máximo, el cascarón técnico
  de `/auth/enlace`.
- la vía de conexión a Cloud SQL, las contraseñas de `db/roles.ts` frente a `pgaudit`, el balanceador y la identidad
  real de Cloud Run: pasan al plan de despliegue del carril D (David, 2026-12-13). P5 **depende** de ellas, no las decide
  (sección 12).
- el límite de peticiones por dirección delante de las rutas con permiso (fila 5 de `docs/LISTA-ARRANQUE.md`): es
  condición de entrada de P7 (David, 2026-12-13). Ver T7 para cómo encaja con el freno de P5 sin duplicarlo.

## 2. Reglas que gobiernan este plan

- ADR-0008 manda sobre el plan general en P5; ADR-0002, ADR-0003 (lo que no sustituye ADR-0008) y ADR-0005 siguen.
- `AGENTS.md` §4: el laboratorio y la persona salen de la sesión o del comprobante, nunca del cuerpo, la URL ni el
  navegador. `labden_auth` es la cuenta más sensible: su clave nunca está en la API ni en tareas programadas.
- Estilo (`docs/reglas/estilo.md`): módulos por dominio con un archivo por papel (rutas delgadas, servicio, repositorio,
  lógica pura, validadores), nombres en español, errores de negocio por el manejador central, mensajes como constantes
  junto a su regla. Ninguna ruta consulta la base directo.
- **Prueba primero, sin desvíos** (David, 2026-12-12; `docs/CONTINUIDAD-IA.md`): la sección 8 dice qué rojo se espera
  ver y dónde queda registrado. Las mutaciones son respaldo, no reemplazo.
- `AGENTS.md` §3: lo que las fuentes callan no se inventa. Los números sin fuente van como **propuesta** (sección 14) y
  los huecos como decisión abierta (sección 15).
- Ninguna dependencia nueva sin OK de David (sección 16).

## 3. Propuesta de partir P5 en tres PR (propuesta del agente, decide David: D-P5-7)

Un solo PR de P5 mezclaría criptografía, una migración, un servicio nuevo, enlaces, correo, una ruta interna con
identidad y una cola. No cabe en una revisión que alguien pueda leer completa. Se parte como P3a/P3b/P3c, cada parte
con su rama, su PR, sus revisores y su prueba de punta a punta. Cada parte se puede revertir sola.

| Parte | Entra | Migración | Prueba de punta a punta que la cierra |
|---|---|---|---|
| **P5-0** (previa, no es código de P5) | `engines` a `>=24.7 <25` (ADR-0008 §1 y §12 piden un PR aparte de riesgo alto). La comprobación de `crypto.argon2` al arrancar va en P5a (prueba 7), porque `apps/auth` todavía no existe | ninguna | `npm ci` con Node 24.7 o mayor |
| **P5a: contraseñas, freno y sesión** | configuración y conexión de `labden_auth`; Argon2id y regla GEN-034; cola de cálculo; origen §3.1; freno; entrar, salir, salir de todos lados, elegir laboratorio y renovar; antifalsificación atada a la sesión; registro de la cuenta; purga | **0012** | Una cuenta creada en la base entra por `POST /auth/entrar`, recibe la cookie, la **API real** la reconoce (`GET` de una ruta de prueba con permiso responde 200 y con otra cookie, 401), elige laboratorio y la API ve ese laboratorio; salir borra la cadena y la API responde 401 |
| **P5b: enlaces, correo e invitaciones** | puerto de correo y su implementación local; recuperar la contraseña; canjear enlaces (A11); cambiar la propia contraseña; aceptar invitaciones; cascarón técnico de `/auth/enlace`; ver la invitación antes de aceptar (D-P5-14, sección 23) | **0013**: `ver_invitacion` (D-P5-14; enmienda del 2026-12-15) | Corre el script real del primer operador, el enlace sale del correo local, se canjea, se fija la contraseña, se entra y la API lo reconoce; el mismo enlace no sirve dos veces ni vencido |
| **P5c: GEN-042 y topología** | ruta interna, identidad entre servicios, cliente HTTP real del puerto de aviso, cola de reintentos con tiempo máximo, reenvío local de Next.js; correo con «guardar primero», purga de enlaces, prueba del interbloqueo y cola de cambiar (sección 24) | **0014** (opción A de D-P5-1, elegida por David el 2026-12-13; era 0013 hasta la enmienda del 2026-12-15); bandeja de correos y purga de enlaces con los siguientes libres (sección 24) | Un token retirado fuera de la gracia, usado contra la **API real**, cierra todas las sesiones de esa persona por la ruta interna; con el servicio de inicio de sesión caído y vuelto a levantar, el aviso llega igual; la ruta interna responde 404 por el reenvío del navegador |

Orden: P5-0, P5a, P5b, P5c. P5c puede ir antes que P5b si David prefiere cerrar GEN-042 primero: no dependen entre
sí. P5b necesita P5a (sesión y freno). Cada parte repite la evidencia de BD de la sección 9 si toca SQL.

## 4. Decisiones técnicas de este plan (propuestas del agente)

Ninguna es decisión de David. Las que él debe ver van en la sección 15.

- **T1. Estructura de `apps/auth/src/`** (estilo, regla 3):
  `datos/` (grupo de `labden_auth` y envoltorio de transacción; **único lugar que importa `pg`**), `contrasenas/`
  (`contrasenas.logica.ts` envuelve `crypto.argon2`; `regla-contrasena.logica.ts`; `cola-de-calculo.ts`),
  `origen/origen.logica.ts`, `freno/` (`freno.logica.ts`, `freno.repositorio.ts`), `sesion/` (rutas, servicio,
  repositorio, cookie), `enlaces/`, `invitaciones/`, `correo/` (usa `@labden/correo`), `interno/` (identidad y ruta de
  reutilización), `tareas/` (purga y vaciado de la bandeja). La lógica pura no toca la base y se prueba sin base.
- **T2. Conexión de `labden_auth`.** Variable `LABDEN_BD_AUTH_URL`, validada al arrancar (GEN-150) con las mismas
  guardas de `packages/config/src/base-de-datos.ts` y de `apps/api/src/datos/grupo.ts` (P4, T8): cuenta `labden_auth`
  en la URL y en `current_user`, sin `rolsuper` ni `rolbypassrls`, TLS verificado fuera de local (y `pg_stat_ssl`), sin
  `host`, `hostaddr`, `sslmode` repetido ni `options` en la URL, los tiempos máximos de la cuenta presentes
  (`db/roles.ts`: 30 s, 10 s y `lock_timeout` 5 s), `log_parameter_max_length` y su variante `_on_error` en 0 (el
  servicio manda hashes de contraseñas y tokens como parámetros) y `pgaudit.log_parameter` apagado, como hace
  `apps/api/src/datos/grupo.ts` (auditor-de-plan, P6; prueba 7). **`pg` en `apps/auth`:** `apps/auth/package.json` no lo
  declara; el OK de David de D-P4-3 fue para la API. Se pide un OK nuevo (D-P5-12) para declarar la **misma** versión
  8.23.1, sin paquete nuevo en el lock (P5). Lo compartido (validar la URL, criterio de local) se
  reutiliza; si hay que mover algo a `packages/config`, va sin importar `pg`. La excepción de lint para `pg` se amplía a
  `apps/auth/src/datos/**`, **la regla de `set_config` y `app.sesion` (`eslint.config.js`) se amplía también a
  `apps/auth/src/datos/**`** (P5) y se añade la regla simétrica: `apps/api/**` no puede mencionar `LABDEN_BD_AUTH_URL` ni la
  clave de `labden_auth`, y `apps/auth/**` no menciona `LABDEN_BD_APP_URL`.
- **T3. Argon2id.** `crypto.argon2('argon2id', …)` asíncrono, con `memory = 47104` (KiB, 46 MiB), `passes = 1`,
  `parallelism = 1`, sal de 16 bytes y etiqueta de 32. Verificado en esta sesión que, en Node 24.21.0, esa llamada
  devuelve 32 bytes. Formato PHC escrito y leído por una sola función con una expresión estricta; un hash con otros
  parámetros fuera de un rango fijo se rechaza (un hash guardado no puede pedir memoria sin límite). Si los parámetros
  guardados son menores que los vigentes, al entrar bien se rehace el hash (ADR-0005). Los parámetros se miden en el
  servidor real antes de fijarlos (ADR-0008 §1): hasta entonces son propuesta.
- **T4. Cola de cálculo.** Semáforo de N cálculos simultáneos (propuesta: 50, ADR-0008 §1), con `UV_THREADPOOL_SIZE`
  igual a N + 4 (propuesta del agente, `revisor-seguridad`: con N justo, ningún hilo queda libre para DNS, archivos y la
  demás criptografía mientras corren los cálculos): el servicio comprueba al arrancar que la variable ya vale N + 4,
  porque libuv la lee una sola vez y no se puede fijar desde dentro, y que N cabe en la memoria (sección 14). Para una
  dirección pasada del tope, el orden cambia según T6b (sección 15b): con su lugar en la cola hace la reserva, que le
  da el turno; antes de confirmarla revisa los topes de espera en memoria; si debe esperar, confirma, **suelta el lugar
  de la cola** y duerme, y al despertar vuelve a pedir lugar. Orden: (1) lugar en la cola; (2) reserva del intento (T6); (3) cálculo. Sin lugar en el tiempo
  límite (propuesta: 2 s) responde 503 con `Retry-After` **sin haber tocado ningún contador**. Cupo por origen:
  propuesta de 5 lugares a la vez. **Ni Argon2id, ni la cola, ni la consulta de filtradas corren dentro de una
  transacción con bloqueos** (`aceptar_invitacion` toma `FOR UPDATE` y la cuenta corta a los 10 s de inactividad en
  transacción): se calcula y se consulta antes de abrirla (propuesta del agente, recomendación de `auditor-fable`).
  Al subir los parámetros de Argon2id, el hash de relleno se recalcula con los mismos (sección 20).
  `UV_THREADPOOL_SIZE` también va en el script `dev` de `apps/auth` (`node --watch`).
- **T5. Contraseña de relleno y respuestas uniformes** (GEN-032, ASVS 6.3.1). Cuenta inexistente, inactiva, sin
  credencial o con `origen = 'wl_envuelta'` hacen **el mismo trabajo**: un Argon2id contra un hash fijo, las mismas
  reservas de contador y la misma respuesta (`401 CREDENCIALES_INVALIDAS`, mensaje constante). La prueba compara
  operaciones (cuántos Argon2id, cuántas sentencias) de forma determinista y los tiempos con tolerancia amplia; no se
  usa un tiempo exacto como criterio, porque sería intermitente. El mensaje de un intento frenado también es
  constante y **el mismo exista o no la cuenta**: `429 DEMASIADOS_INTENTOS` con `Retry-After` calculado del mismo
  contador (propuesta del agente: GEN-033 (c) exige que sean idénticos entre cuenta existente e inexistente, no que
  se parezcan a una contraseña equivocada).
- **T6. Freno (ADR-0008 §3).** Tabla `intentos` (acción, tipo de clave, `clave_hash`, `fallos`, `espera_hasta`, `vence`).
  La clave se guarda como HMAC-SHA256 del identificador normalizado o del origen con un secreto del servicio
  (`LABDEN_SECRETO_FRENO`, validado al arrancar), para no dejar correos ni direcciones legibles en una tabla que lee
  `labden_respaldo`. **Rotar ese secreto reinicia los contadores** (David, 2026-12-13, D-P5-8): con la clave nueva
  ninguna fila vieja coincide, así que cuentas y direcciones empiezan de cero, y las filas viejas se van con la purga al
  vencer; se rota fuera de un ataque en curso. Propuesta del agente (`revisor-seguridad`): el secreto tiene al menos 32 bytes
  aleatorios o el servicio no arranca (uno corto deja invertir el HMAC de correos adivinables por diccionario); su
  versión se fija por revisión del servicio y no se inyecta como «la última», y mientras convivan instancias con el
  secreto viejo y el nuevo los contadores quedan partidos en dos, así que un atacante repartido entre ambas duplica sus
  intentos: se rota con una sola revisión viva o se acepta esa ventana. Reserva atómica en **una transacción**, siempre en el orden origen, cuenta, sesión, con
  `INSERT … ON CONFLICT DO UPDATE … WHERE espera_hasta IS NULL OR espera_hasta <= clock_timestamp() RETURNING` (la
  columna real es `espera_hasta` y es **anulable**, `0002:53`: la sentencia cubre el nulo o siempre se inserta un
  valor, para que el segundo intento tras un solo fallo no se frene por error; `auditor-fable`, F8; ADR-0008 §3 la
  llama `proximo_permitido`). Un acierto reinicia el contador de cuenta y devuelve el
  intento al de origen. Los intentos durante la espera no la alargan y no se evalúan. Acciones separadas: `entrar`,
  `pedir_enlace`, `canjear_enlace`, `invitacion`, `cambiar_contrasena`. **Pedir un enlace** usa el mismo mecanismo con
  espera fija de 5 minutos por cuenta (GEN-033 (b): 1 cada 5 minutos, misma respuesta exista o no la cuenta). La
  progresión de la espera después del quinto fallo la fija la SPEC solo como «cada vez más, hasta 15 minutos»:
  propuesta del agente `min(15 min, 15 s × 2^(fallos − 5))`. **La interacción del tope por origen con una contraseña
  correcta contradice el texto de ADR-0008 §3 y queda como D-P5-2** (decidida por David el 2026-12-13: manda la SPEC;
  mecanismo en T6b, sección 15b, que sustituye al de la sección 15).
  **Filas `pendiente` (F9):** la sexta fila viva por cuenta la rechaza la base (`23514`, `0003:478-481`); el servicio la
  traduce a `429 DEMASIADOS_INTENTOS` con el mismo cuerpo que un intento frenado (no distingue cuenta existente de
  inexistente: la fila solo se crea tras la contraseña correcta) y la prueba 56 lo comprueba. El tope de 10 filas por
  hora de ADR-0008 §2.4 **queda para P6** (propuesta del agente): en P5 solo se crean filas `pendiente` tras una
  contraseña correcta y ya frenada por el contador de la cuenta; lo que P6 no pueda cubrir se vuelve a ver allí.
- **T7. Origen y límite por dirección.** La dirección sale de `LABDEN_SALTOS_CONFIABLES` contados desde la derecha de
  `X-Forwarded-For`, como dice ADR-0008 §3.1 (menos entradas o entrada inválida: 400; `::ffff:a.b.c.d` como IPv4; IPv6 por
  /64; 0 saltos solo con `LABDEN_ENTORNO=local`; el servicio no arranca si `local` convive con `NODE_ENV=production`, con
  una base que no es local o con variables de plataforma). **Una sola función**, `origen.logica.ts`, que P7 reutiliza para
  el límite por dirección de la fila 5: ese límite es una capa más (rechaza basura **antes** de tomar una conexión; el
  borde y la API) y **no sustituye ni duplica** el freno de P5, que cuenta intentos fallidos por cuenta y por acción
  dentro de la base. P5 no construye el límite de la fila 5. Sí deja dicho que quien lo construya debe llamar a esa
  misma función para que la dirección nunca salga de una cabecera cualquiera.
- **T8. Sesión.** Token de `randomBytes(32)` en base64url (43 caracteres); se guarda `sha256` de la cadena, igual que
  `sesion_actual()`. Cookie `__Host-labden-sesion` con `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, sin `Domain` y sin
  `Max-Age`. Los vencimientos los impone la base (`validar_sesion`, `sesion_resolver`). Entrar:
  - persona **con** factor: fila `pendiente` (sin laboratorio; vence a los 10 minutos); respuesta `siguiente: "factor"`.
    No da ningún dato. Pasar el factor es de P6;
  - persona **sin** factor: fila `sin_factor`. Si `mis_laboratorios()` (con ese token, en la misma transacción) devuelve
    **uno**, se inserta la fila con ese laboratorio como renovación de la primera y se **borra la primera**, que nunca
    salió del servidor; si devuelve varios, la respuesta trae la lista (id y nombre) y la persona elige; si ninguno,
    queda sin laboratorio.
  - **Elegir laboratorio** y **renovar** insertan una fila nueva con `renovada_de`, misma persona, `autenticada_en` y
    `cadena_id` (A7), y marcan `retirada_en` en la anterior (gracia de 30 s). El servicio aplica antes las mismas reglas
    que la base: una sesión vencida, inactiva, retirada fuera de la gracia o borrada no renueva ni elige (la base lo
    rechaza igual, y la prueba de A7 pasa por la ruta real).
  - **Renovar y elegir laboratorio no aceptan una fila ya retirada, ni dentro de la gracia** (`auditor-fable`, F4): el
    disparador lo permite dentro de 30 s (`0003:463-465`) y un tercero con la cookie T, mientras la víctima cambia su
    contraseña (GEN-014), obtendría T'' que sobrevive sin disparar GEN-042. El servicio toma `FOR UPDATE` de la fila
    presentada y exige `retirada_en IS NULL`; la gracia queda solo para las peticiones en vuelo de la API (propuesta del
    agente; prueba 54). Si David prefiere no hacerlo, es riesgo aceptado por escrito (D-P5-13).
  - **Reutilización detectada en las rutas con cookie** (F5): salir, elegir laboratorio, renovar, cambiar contraseña y
    aceptar invitación, al recibir un identificador retirado **fuera** de la gracia, aplican el mismo procedimiento que
    la ruta interna (cierre de todo y evento), responden `401` igual que sin sesión y lo hacen **fuera del camino de la
    respuesta** (D-P4-1). Salir con un token retirado fuera de la gracia no borra la cadena en silencio (prueba 55).
  - **Salir** borra **toda la cadena** (`cadena_id`), no solo la fila actual, para que un identificador retirado de esa
    cadena no pueda disparar GEN-042 después (A1). **Salir de todos lados** borra todas las filas de la persona.
  - **Elegir laboratorio por ruta pública** (`POST /auth/sesion/laboratorio`, cookie incluida), no por `/interno/*`:
    ver D-P5-3, porque choca con la tabla de ADR-0008 §6.
- **T9. Purga.** Los identificadores retirados se conservan «hasta que vencería su sesión» (ADR-0005; el plan de P4
  dejó esta duración a P5). Propuesta: una tarea borra las filas con `vence` anterior a hace 24 horas, las filas
  `pendiente` vencidas y las filas de `intentos` vencidas. Corre dentro del servicio, con candado consultivo para que
  dos instancias no la repitan, y por lotes. **Depende de que el servicio esté vivo**: con escala a cero en Cloud Run no
  corre; eso es del plan de despliegue (sección 12).
- **T10. Antifalsificación atada a la sesión** (pendiente de P1). `GET /auth/antifalsificacion` emite el token (cookie
  `__Host-labden-af`, legible por la página, y el mismo valor en el cuerpo). El token lleva un vencimiento y, tras entrar,
  se vuelve a emitir atado al hash del token de sesión (la firma lo incluye), de modo que un token emitido antes de entrar o
  para otra sesión no sirve. Cambia `packages/servidor/src/antifalsificacion.ts` (núcleo; también protege la API). Se
  vuelve a emitir en cada renovación del identificador.
- **T11. Errores y registro.** Todo error pasa por el manejador central de `packages/servidor` (estilo, reglas 10 a 13);
  los códigos de P5 (`CREDENCIALES_INVALIDAS`, `DEMASIADOS_INTENTOS`, `ENLACE_INVALIDO`, `INVITACION_INVALIDA`,
  `CONTRASENA_RECHAZADA`, `SERVICIO_SATURADO`) son errores de negocio con mensaje constante. Nunca se registra el
  token, la contraseña, el correo ni el contenido de un correo (estilo, regla 9; D7).
- **T12. Registro de la cuenta (ACC-081, GEN-120).** La migración 0012 agrega a `eventos_cuenta` los eventos de P5
  (`entrada`, `entrada_fallida`, `salida`, `salida_de_todos`, `contrasena_cambiada`, `contrasena_recuperada`,
  `enlace_usado`, `cierre_por_reutilizacion`, `contrasena_sin_revision_de_filtradas`); `registrar_evento_cuenta`
  ya existe y solo acepta la lista cerrada. **El fallo de entrada se escribe después de responder** (propuesta): un
  intento a una cuenta que existe escribiría una fila y uno a una que no existe, no, y esa diferencia asomaría por el
  tiempo (GEN-032). Si esa escritura falla se registra el error sin datos personales; no es una acción crítica de
  GEN-122. Las entradas y salidas que sí van en la bitácora de un laboratorio (`sesion_laboratorio_elegida`) ya las
  escribe el disparador de la base.
- **T12b. Pedir recuperación no espera al correo ni a la escritura** (F3 y P4). La respuesta sale con el mismo trabajo
  exista o no la cuenta: reserva del freno (igual en los dos casos), emisión del enlace, envío del correo y evento
  `recuperacion_pedida` van **después de responder**, en una ruta de trabajo que corre solo si la cuenta existe y está
  activa (propuesta del agente). La prueba 31 usa un puerto de correo falso lento y compara lo comparable: respuesta,
  cabeceras y número de sentencias **antes** de responder; el tiempo no depende de que la cuenta exista.
- **T12c. Canjear y fijar contraseña es una sola operación** (F7). Primero se valida la regla GEN-034 y las filtradas y
  se calcula Argon2id **fuera** de la transacción; después, en **una** transacción: consumir el enlace (sentencia
  atómica de §4), escribir la credencial, cerrar las sesiones y reiniciar el freno. Una contraseña rechazada **no consume**
  el enlace (prueba 57).
- **T13. Revisión de contraseñas filtradas** (ASVS 6.2.12, desviación aceptada): consulta por rango a Have I Been
  Pwned con `fetch` (sin dependencia), con un tiempo máximo, detrás de un puerto con implementación falsa para las
  pruebas. Si no responde, se acepta con la lista local y se anota el evento `contrasena_sin_revision_de_filtradas`. El
  plan general dice que se vuelve a revisar «en el siguiente inicio de sesión»; ADR-0008 §12 lo corrige a «en el
  siguiente cambio» y manda: no hay nada que revisar al entrar (contradicción anotada en la sección 13).
- **T14. Invitaciones.** Persona nueva: una transacción crea la cuenta (correo normalizado y nombre), la credencial
  (regla GEN-034 con el nombre del laboratorio fuera de alcance, porque `labden_auth` no lee `laboratorios`: ver
  riesgos) y llama a `aceptar_invitacion(hash, persona)`; si la función rechaza, **se deshace todo**, incluida la cuenta,
  y la respuesta es la misma para toda invitación que no sirve (la función ya responde un solo error). Cuenta existente:
  exige una sesión vigente y no `pendiente`, y **no toca** su contraseña ni su factor (ACC-051). El correo que escribe
  la persona nunca se confía: la función compara con el de la invitación. **No revela si un correo tiene cuenta** (F2):
  `aceptar_invitacion(hash, persona)` exige persona existente y `labden_auth` no lee `invitaciones`, así que un token
  inventado con el correo de una víctima iría por la rama «exige sesión» o chocaría con `cuentas_correo_unico` sin
  Argon2, frente a Argon2, crear y deshacer con un correo nuevo. El servicio hace **el mismo trabajo en los dos casos**
  (calcula el Argon2id, abre la transacción, intenta crear o buscar y termina en el mismo error) y la respuesta es la
  misma; la prueba 37 lo compara con operaciones, no solo con tiempos (propuesta del agente).
- **T15. Correo.** `@labden/correo` ya trae el puerto y el correo local; P5b lo cablea y cambia el guardado en memoria
  por la base de pruebas si D7 lo sigue pidiendo (anotado en `docs/tareas/CIMIENTOS-ACTIVA.md`, corte de P1). El texto de
  los correos usa la forma `https://…/auth/enlace#<token>` de ADR-0008 §4 y la función de `db/primer-operador.ts`
  (`RUTA_ENLACE`).
- **T16. Página del enlace.** El token viaja en el fragmento y la página lo quita con `history.replaceState` y solo
  hace POST al pulsar el botón (ADR-0008 §4). Esa página es una pantalla, y `AGENTS.md` §2.12 pide diseño aprobado
  antes. Ver D-P5-6. Lo que se prueba en P5 es lo que el servidor puede ver: GET no consume, POST consume una vez,
  `Referrer-Policy: no-referrer` y `Cache-Control: no-store`, y que el token nunca llega en la URL. **El comportamiento
  del navegador (fragmento, `replaceState`, escáner que ejecuta JavaScript) no se puede probar sin Playwright (P10) y
  queda declarado como pendiente, no como hecho.**
- **T17. Ruta interna y bandeja de avisos.** Sección 6.
- **T18. Registro de las rutas de `apps/auth` y antifalsificación de `/interno/*`** (auditor-de-plan, P3).
  `packages/servidor/src/aplicacion.ts:39` aplica la antifalsificación común a todo POST y `permisos.ts:15` solo conoce
  `PUBLICA`. Propuesta del agente: el registro de rutas suma tres clases, `PUBLICA` (con antifalsificación), `CON_SESION`
  (cookie de sesión, sin permiso, para las rutas de P5 que la reciben) e `INTERNA` (exenta de la antifalsificación **solo
  después** de verificar la identidad del servicio que llama; sin identidad, 401 antes de cualquier otra cosa). Las rutas
  públicas y con sesión de `/auth/*` siguen exigiendo `Origin` y el token (prueba 58). Sin esto, el POST de la API al
  servicio daría 403 siempre.

## 5. Migraciones

**0012: permisos de P5 y eventos de la cuenta** (P5a). Aditiva. Una por tema (`AGENTS.md` §4).
- `ALTER TABLE labden.intentos ADD COLUMN turno_hasta timestamptz` (anulable; el turno de T6b, propuesta del agente):
  columna propia, porque reutilizar `espera_hasta` chocaría con la condición de T6 (`espera_hasta <= ahora`), que
  rechazaría justo al turno que debe esperar.
- `GRANT SELECT, INSERT, UPDATE (fallos, espera_hasta, turno_hasta, vence), DELETE ON labden.intentos TO labden_auth` y
  nada más; la prueba 28 lo comprueba por columna.
  Hoy `labden_auth` no tiene ningún privilegio sobre `intentos`, `retos_webauthn`, `codigos_respaldo` ni
  `concesiones_alta`, y una prueba de P3 lo exige
  (`pruebas/con-base/factores-y-enlaces.prueba.ts`, líneas 299 a 318). Esa prueba se **edita a propósito**: `intentos`
  sale de su lista para `labden_auth`; las otras tres siguen cerradas hasta P6.
- `GRANT EXECUTE ON FUNCTION labden.mis_laboratorios() TO labden_auth` (D-P5-3): devuelve solo id y nombre de los
  laboratorios con relación activa de la persona de esa sesión, lo mismo que ya da `laboratorios_de_sesion_pendiente()`.
  Amplía la lista cerrada de ADR-0008 §12 y va declarada ahí con una nota fechada.
- Los eventos de la cuenta de T12.
- Sin tablas nuevas (solo la columna `turno_hasta` de `intentos`). `labden_app` no gana nada. `sesion_vigente()` y `sesion_actual()` siguen sin ejecutarse por ella.
- **Si falta algo al construir** (por ejemplo, una función para contar enlaces por cuenta sin leer su contenido), se
  agrega en 0012 antes de fusionarla; una vez fusionada no se edita (`AGENTS.md` §4).

**0013: ver la invitación antes de aceptar** (P5b; D-P5-14, elegida por David el 2026-12-15). Detalle en la sección 23.

**0014: bandeja de avisos de reutilización** (P5c; opción A de D-P5-1, elegida por David el 2026-12-13; era 0013 hasta
la enmienda del 2026-12-15).
- Tabla `labden.avisos_reutilizacion (token_hash bytea PK, recibido_en, procesado_en)`: solo el `sha256`, nunca el token.
  Tabla global; nace con `ENABLE` y `FORCE ROW LEVEL SECURITY` y política solo para `labden_auth` y `labden_funciones`,
  o entra en la lista cerrada de tablas globales de la cobertura de RLS (`pruebas/con-base/apoyo/matriz-esperada.json`):
  se decide al escribir, con la prueba de cobertura en la mano.
- `labden.anotar_reutilizacion()`: `VOLATILE`, `SECURITY DEFINER`, dueña `labden_funciones`, `SET search_path =
  pg_catalog, pg_temp`, sin argumentos (lee `app.sesion`, como `sesion_retirada()`); inserta el hash **solo si**
  `labden.sesion_retirada()` es verdadera y con `ON CONFLICT DO NOTHING`; no devuelve nada. `REVOKE … FROM PUBLIC`,
  `GRANT EXECUTE` solo a `labden_app`.
- `labden_auth`: `SELECT`, `UPDATE (procesado_en)` y `DELETE` sobre la bandeja.
- Tope de filas sin procesar y su purga: sección 6. **El tope de 10.000 lo impone la propia función** (`anotar_reutilizacion()`
  no inserta si hay más sin procesar, y registra el descarte), y **purga** `apps/auth`: borra las procesadas con más de
  7 días (propuesta del agente).

## 6. GEN-042: ruta interna, identidad y cola de reintentos

**Ruta.** `POST /interno/reutilizacion` en `apps/auth`. Recibe el token tal cual lo reenvía la API (ADR-0008 §6, tipo
«sobre la propia sesión», enmienda D-P4-4 (b)): acepta un token **retirado** solo para detectar y avisar y no da acceso
ni dato alguno; la respuesta es siempre `204`, haya o no algo que cerrar (no revela nada al que llama). El servicio
calcula el hash y comprueba por su cuenta, en **una sola transacción**: existe una fila con ese hash, con `retirada_en`
**fuera** de la gracia de 30 s; si sí, toma la persona de esa fila, **borra todas sus sesiones** y escribe
`cierre_por_reutilizacion` en el registro de la cuenta. Un token inventado, vigente, dentro de la gracia, vencido sin
retirar o borrado (cerrar sesión, A1) no cierra nada. Es idempotente. No pasa por el freno por origen (ADR-0008 §6).
Los bloqueos esperan como máximo el `lock_timeout` de 5 s de la cuenta y se reintenta.

**Identidad (A2, ADR-0008 §5 y §6).** `/interno/*` nunca va por el balanceador. En producción `apps/auth` verifica por
sí mismo el token de identidad de Google: firma contra las llaves públicas de Google, emisor, vencimiento, audiencia y
que el correo de la cuenta de servicio esté en una lista cerrada de la configuración; la audiencia sola no basta. En
local acepta una clave compartida **solo** con `LABDEN_ENTORNO=local` (misma guarda de §3.1). El servicio se niega a
arrancar si trae la clave compartida fuera de local. **Dependencia**: cómo se verifica el JWT (D-P5-4) y la identidad
real de la API en Cloud Run (carril D). **La antifalsificación no aplica a `/interno/*`** (T18). **Cómo obtiene la API su token de Google** en producción (el
cliente vive en la API) queda como **no verificado**, dependiente del carril D. Hasta que el despliegue exista, la verificación de producción se prueba con
llaves y tokens generados en la prueba (que cubren firma, emisor, vencimiento, audiencia y lista cerrada) y se declara
**no verificada contra Google**.

**Cliente real del puerto de aviso** (`apps/api/src/sesion/aviso-de-reutilizacion.ts`): `fetch` con tiempo máximo por
aviso (propuesta: 5 s, con `AbortSignal`; recomendación 3 de `auditor-fable` en la revisión del código de P4,
`docs/tareas/CIMIENTOS-ACTIVA.md`). Hoy el despachador libera el lugar solo cuando la promesa termina: un servicio
colgado ocuparía un lugar para siempre y, con 100 colgados, todos los avisos nuevos se perderían. Con el tiempo máximo
el lugar se libera y el aviso pasa a la cola.

**Cola de reintentos (D-P4-2, David, 2026-12-12).** La decisión dice «el servicio guarda el aviso pendiente y lo
reintenta» sin decir **de qué lado** (plan de P4, T9 y sección 13; `docs/AMENAZAS.md`, fila del 2026-12-12). Lo que sigue
es propuesta del agente y va como D-P5-1:
- **Opción A (la que recomiendo).** **La bandeja se escribe primero** (`auditor-fable` F6 y `auditor-de-plan` P2): en
  cuanto se detecta, **fuera de línea** y antes de cualquier intento HTTP, el despachador la escribe con
  `anotar_reutilizacion()` en una transacción propia de `labden_app` (nunca dentro de la petición que responde 401: una
  escritura ahí haría tardar distinto la respuesta al token retirado y delataría la detección, contra D-P4-1). La
  llamada HTTP a la ruta es el camino rápido; si falla o vence su tiempo se reintenta con espera creciente (propuesta: 3
  intentos en memoria) y, si el proceso muere, la bandeja ya lo tiene. **Ventana residual que se declara:** el proceso
  puede morir entre la respuesta 401 y la escritura de la bandeja (el aviso va fuera de línea por D-P4-1); la prueba 46
  garantiza lo que sí se puede: mata la API **después** de la escritura y **antes** del primer reintento, y el aviso
  llega. Un trabajo de `apps/auth` vacía la bandeja cada pocos segundos (propuesta: 5 s) con el mismo
  procedimiento de la ruta, desde el hash, y marca `procesado_en`. **Cloud Run asigna CPU solo durante peticiones**
  (por omisión): ni el despachador de la API ni el vaciado de la bandeja corren entre peticiones; es del plan de
  despliegue (sección 12) y hasta entonces no se afirma que la cola sea inmediata. Si la API se reinicia, la bandeja sobrevive; si
  `apps/auth` se cae, la bandeja espera. Se guarda solo el hash, nunca el token. Topes: filas sin procesar acotadas
  (propuesta: 10.000) y una fila por hash.
- **Opción B.** Solo la bandeja, sin ruta ni identidad entre servicios en P5. Es lo más simple y lo más seguro, pero
  contradice ADR-0008 §6 y A2 (que piden la ruta con identidad) y necesitaría otra enmienda; además P6 y P8 necesitan
  esa identidad de todos modos.
- **Opción C.** Reintentos solo en memoria con espera creciente. No cumple lo que David decidió: se pierden con un
  reinicio.

## 7. Topología y local

- **Producción** (ADR-0008 §5): el balanceador reparte `/auth/*` al servicio de inicio de sesión, `/api/*` a la API y lo
  demás a Next.js; **nunca enruta `/interno/*`**; las cabeceras de seguridad y la antifalsificación de ADR-0007 se aplican
  también en `/auth/*`. Todo eso es despliegue (carril D). P5 deja las rutas y las cabeceras listas y sin depender de
  Next.js: el servicio de inicio de sesión sirve él mismo lo que cuelga de `/auth/*`.
- **Local:** `apps/web/next.config.ts` (hoy sin `rewrites`) reenvía `/auth/:path*` y `/api/:path*` a `127.0.0.1:4100` y
  `127.0.0.1:4000`, **conservando el prefijo**; no reenvía `/interno/*`. Como el reenvío de Next.js 16.5 no conserva la IP
  real (P2), en local el origen siempre es `127.0.0.1` con 0 saltos: sirve para ver pantallas, no para probar el freno por
  origen, que se prueba directo contra `apps/auth` (ADR-0008 §5, «Local»).
- La ruta interna vive en `/interno/…` **fuera** de `/auth/`, así que el reenvío (`/auth/interno/…` llegaría a una ruta
  que no existe en el servicio) no la alcanza.
- Cookie `__Host-` en `http://localhost`: Chrome y Firefox aceptan `Secure` ahí; Safari no (ver sección 19).

## 8. Pruebas (prueba primero, skill `tdd`)

**Cómo se hace verificable.** Para cada grupo de la tabla: (1) se escribe la prueba; (2) se corre y se ve fallar **por la
razón correcta** (la aserción o el módulo que aún no existe, no un error de sintaxis); (3) el PR trae una sección «Rojos
vistos» con el comando, el nombre de cada prueba y la primera línea del fallo; (4) en la rama, el commit `prueba(…)` va
antes del commit `agrega(…)`/`corrige(…)` que la pone en verde; (5) después se escribe el código. Una prueba que nace en
verde se anota como tal, con la razón. Las mutaciones (lista al final) se corren contra el código terminado y su
resultado va en el PR; no sustituyen el rojo inicial.

`sb` = sin base (corre en `npm run pruebas`); `cb` = con base (`pruebas:base`, Postgres real y las cuentas reales).
Las pruebas con base van en `pruebas/con-base/auth/`; las sin base, en `pruebas/sin-base/auth/`. Cada una lleva en el
nombre su ID (GEN, ACC o ASVS), como pide ACC-010.

### P5a

| # | Qué garantiza | Requisito | Dónde |
|---|---|---|---|
| 1 | Los vectores de Argon2id de RFC 9106 pasan por el envoltorio propio; el PHC se escribe y se lee solo en un lugar | ADR-0008 §1; ASVS 6.2.x | sb |
| 2 | El PHC estricto rechaza formato ajeno, parámetros fuera de rango y bases64 con relleno; un hash con parámetros menores se rehace al entrar bien | ADR-0005 | sb |
| 3 | Regla GEN-034: menos de 15 puntos de código, más de 256, comunes, palabras del contexto (labden, laboratorio, dental, correo, parte local), NFC; 64 o más se aceptan; sin reglas de composición | GEN-034; ASVS 6.2.1 a 6.2.7, 6.2.9 a 6.2.11 | sb |
| 4 | Contraseña filtrada: se rechaza; el servicio de filtradas caído la acepta con la lista local y anota el evento | ASVS 6.2.12 (desviación aceptada) | sb con puerto falso, y cb para el evento |
| 5 | Cola de cálculo: orden lugar, reserva, cálculo; sin lugar responde 503 con `Retry-After` y **ningún contador sube**; el cupo por origen impide llenarla; `UV_THREADPOOL_SIZE` distinto de N + 4 impide arrancar; N × 46 MiB por encima del 80 % de `process.constrainedMemory()` impide arrancar | ADR-0008 §1; sección 14 | sb |
| 6 | Origen: 0 saltos usa el socket; N saltos usa la entrada N desde la derecha; menos entradas o entrada inválida, 400; `::ffff:` como IPv4; IPv6 por /64; un `X-Forwarded-For` inventado a la izquierda no cambia el contador | GEN-033; ADR-0008 §3.1 | sb y cb |
| 7 | Arranque: no arranca sin `LABDEN_BD_AUTH_URL`, con otra cuenta, con `rolsuper` o `rolbypassrls`, sin TLS fuera de local, sin los tiempos de la cuenta, con `log_parameter_max_length` distinto de 0, con `pgaudit.log_parameter` en `on` (P6), sin `LABDEN_SECRETO_FRENO` o con uno de menos de 32 bytes, con el intervalo o el retraso máximo del turno cambiados fuera de `local`, con `local` y `NODE_ENV=production`, con base no local, con variables de plataforma, sin `crypto.argon2` (la prueba quita la función para simularlo y ve que el arranque falla de verdad; `engines` solo frena a `npm`, no a un `node` directo ni a una imagen con otro Node: `revisor-seguridad`, revisión de P5-0) | GEN-150, GEN-132; ADR-0008 §1 y §3.1 | sb y cb |
| 8 | **La API no tiene la clave de `labden_auth`:** su esquema de configuración no acepta ninguna variable de esa cuenta; la regla de lint rechaza nombrarla en `apps/api/**`; con la API levantada solo con la URL de `labden_app`, conectarse como `labden_auth` con esa clave falla por autenticación; **una variable desconocida de `labden_auth` puesta en el entorno de la API no llega a ningún objeto de configuración** (`z.object` descarta en silencio, así que se comprueba el objeto resultante, no solo el esquema; `auditor-fable`) | ADR-0002 condición 2; plan general P5 | sb y cb |
| 9 | Freno: N peticiones simultáneas con contraseña mala no pasan del tope, por cuenta y por origen, con y sin fila previa en `intentos`, mezclando aciertos y fallos; **el segundo intento tras un solo fallo no se frena** (`espera_hasta` nula, F8). D-P5-2 ya está decidida (T6b) | GEN-033; ADR-0008 §3 y Consecuencias | cb |
| 10 | (según D-P5-2, decidida: el tope por origen retrasa y evalúa, T6b; esta prueba es de la cuenta) Durante la espera de la cuenta ningún intento se evalúa (ni con la contraseña correcta) y los intentos no la alargan; un acierto reinicia la cuenta; un intento frenado por origen no sube la cuenta; con la cola llena, el 503 no sube nada | GEN-033; ASVS 6.1.1, 6.3.1 | cb |
| 11 | Cuenta existente, inexistente, inactiva, sin credencial y `wl_envuelta`: mismo código, mismo cuerpo, mismas cabeceras, el mismo número de Argon2id y de sentencias; los tiempos de los cinco casos quedan dentro de una tolerancia amplia; frenado idéntico exista o no | GEN-032, GEN-033 (c); ASVS 6.3.1 | cb |
| 12 | Entrar sin factor: fila `sin_factor`, cookie con todos sus atributos, token de 43 caracteres, **ninguna columna de ninguna tabla contiene el token** (se busca en un volcado) | ADR-0008 §1; ASVS 7.2.1 a 7.2.3 | cb |
| 13 | Entrar con factor: fila `pendiente` sin laboratorio, que la API trata como sin sesión y que no lee ningún dato; el operador sin factor no usa nada de GEN-038 | ADR-0008 §2.1, §2.3 | cb |
| 14 | Un laboratorio: abre directo y la fila intermedia desaparece; varios: lista de id y nombre; ninguno: sin laboratorio | A recomendación del plan general; GEN-006 | cb |
| 15 | Elegir laboratorio abre fila nueva, conserva `autenticada_en` y `cadena_id`, retira la anterior; un laboratorio sin relación responde igual que uno inexistente; la sesión no cambia de laboratorio por ninguna otra vía | GEN-006, GEN-102; ASVS 7.2.4 | cb |
| 16 | Una sesión vencida, inactiva, retirada fuera de la gracia o borrada no renueva ni elige laboratorio, por la ruta real | A7 | cb |
| 17 | Renovar conserva `autenticada_en`; el reloj de 12 horas no se reinicia; el identificador viejo sirve dentro de los 30 s y deja de servir fuera | ADR-0005; A7 | cb |
| 18 | Inactividad (30 minutos) y vencimiento absoluto (12 horas) llegan a la respuesta de la API por una ruta real; el límite más estricto de un laboratorio vale | GEN-037; ASVS 7.1.1, 7.3.1, 7.3.2 | cb |
| 19 | Salir borra la **cadena** entera; tras salir, un identificador retirado de esa cadena no cierra la sesión de la misma persona en otro navegador (A1); salir de todos lados borra las de la persona y no las de otra | GEN-041; A1; ASVS 7.4.1 | cb |
| 20 | La única cookie de sesión es el token opaco; ninguna respuesta pone una cookie que codifique datos de sesión (la «caché de sesión en cookie» de A7 no existe) | A7; ADR-0003 | cb |
| 21 | Una cuenta inactiva no entra y responde como credencial inválida; las cuentas de procesos automáticos son roles, no filas de `cuentas`, y entrar con sus nombres responde como cuenta inexistente | GEN-023, GEN-036 | cb |
| 22 | El correo en mayúsculas es la misma cuenta; `normalizarCorreo` es la única función que lo normaliza | ADR-0008 §1 | sb y cb |
| 23 | Antifalsificación: un POST sin `Origin` válido o sin el token es 403; un token emitido antes de entrar, vencido, o atado a otra sesión no sirve; se reemite al renovar | GEN-043; ADR-0007; cierre de P1 | sb y cb |
| 24 | Redirección tras entrar: solo rutas propias (rechaza `//host`, `\\host`, esquemas y rutas con salto); lo no válido cae a una ruta fija | GEN-044 | sb |
| 25 | Registro de la cuenta: entrar, fallar, salir y salir de todos lados dejan su evento; **un fallo no aparece en la bitácora de ningún laboratorio**; entrar con laboratorio deja `sesion_laboratorio_elegida` en el suyo; el fallo se escribe después de responder | GEN-120; ACC-081 | cb |
| 26 | La purga borra las retiradas pasado su plazo, las `pendiente` vencidas y los `intentos` vencidos, y no toca lo vigente; dos instancias no la repiten | ADR-0005; plan de P4 §16 | cb |
| 27 | Ningún secreto en registros ni errores: contraseña, token, hash, correo y cadena de conexión no aparecen en ninguna de las salidas de las pruebas 9 a 26 | estilo regla 9; `AGENTS.md` §4 | cb |
| 28 | La matriz de permisos y la evidencia de BD cambian **solo** en `intentos` (para `labden_auth`) y en `mis_laboratorios()` (ejecutable por `labden_auth`); `labden_app` no gana nada | Q10; A9 y A10 | cb |
| 29 | 0012 aplica desde cero por los dos caminos (con semillas y de instalación) | `AGENTS.md` §4 | cb |
| 30 | **Cierre de P5a, de punta a punta** (sección 3) | A7 | cb, con la API real |

### P5b

| # | Qué garantiza | Requisito | Dónde |
|---|---|---|---|
| 31 | Pedir recuperación: misma respuesta, mismo cuerpo, mismas cabeceras y mismo número de sentencias **antes de responder**, exista o no la cuenta, **con un puerto de correo falso lento** (la respuesta no espera al correo, F3 y P4); como máximo 1 cada 5 minutos por cuenta (el segundo no envía y responde igual); el tope por origen es aparte y separado por acción; una cuenta inactiva no recibe | GEN-032, GEN-033 (b), GEN-036; ASVS 6.6.2 | cb |
| 32 | Un enlace nuevo invalida los anteriores del mismo tipo; vence a los 15 minutos; guarda solo `sha256`; el correo trae `…/auth/enlace#<token>` y el token no está en ninguna URL, registro ni respuesta | ADR-0008 §4; ACC-041; ASVS 6.4.1 | cb |
| 33 | Canje: un GET no consume; un POST consume una vez; dos POST simultáneos, uno gana; vencido, inventado, usado y de otro tipo responden lo mismo; el tipo sale de la ruta y la cuenta, de la base | ADR-0008 §4; ASVS 6.5.1, 6.6.2 | cb |
| 34 | Fijar la contraseña por recuperación cumple GEN-034, **cierra todas las sesiones** de la persona, reinicia la espera del freno y **no crea sesión** (hay que entrar); no quita el segundo factor | GEN-036; ACC-012; ASVS 6.4.3, 7.6.2 | cb |
| 35 | **A11:** el script real del primer operador emite el enlace, que sale por el correo local y **no aparece en su salida ni en su error**; se canjea una vez; vencido o ya usado no sirve; reemitir invalida el anterior; el operador entra después sin factor y sin permisos de operador | A11; GEN-011 | cb |
| 36 | Cambiar la propia contraseña: exige la actual (sus fallos van a un contador **por sesión**, no al de la cuenta), cumple GEN-034, cierra las demás sesiones y deja la actual con identificador renovado | GEN-040; ACC-011; GEN-014 | cb |
| 37 | **Token inválido con el correo de una cuenta existente, sin sesión, frente a uno con un correo inexistente: mismo código, mismo cuerpo, mismo número de Argon2id y de sentencias (F2).** Aceptar una invitación con persona nueva: cuenta, credencial, relación y sesión en una transacción; si la función rechaza, no queda cuenta; toda invitación que no sirve responde lo mismo (inexistente, usada, vencida, revocada, de otro correo, para el operador, con relación previa) | GEN-031; ACC-051; GEN-006 | cb |
| 38 | Aceptar con una cuenta que ya existe no cambia su contraseña ni su factor y exige sesión; el tope por origen de `invitacion` está separado de los demás | ACC-051; GEN-033 | cb |
| 39 | La página del enlace sirve `Referrer-Policy: no-referrer` y `Cache-Control: no-store`; ningún GET gasta nada | ADR-0008 §4 | cb |
| 40 | El correo nunca registra su contenido ni su destinatario, ni en la implementación local ni en un fallo de envío | D7 | sb |
| 41 | **Cierre de P5b, de punta a punta** (sección 3) | A11 | cb |
| 62 a 65 | Ver la invitación antes de aceptar (D-P5-14): sección 23.3 | P-PAN-11; GEN-031; GEN-033 | cb |

Pendiente declarado de P5b (no se afirma como hecho): fragmento sin viaje al servidor, `replaceState` y escáner de
correo con JavaScript (necesitan navegador, P10). La prueba «al invitar, la respuesta es la misma exista o no la cuenta»
de ADR-0003 **no cabe en P5**: invitar es de P8 (ACC-050); se anota como deuda de P8.

### P5c

| # | Qué garantiza | Requisito | Dónde |
|---|---|---|---|
| 42 | La ruta interna sin identidad, con firma mala, emisor distinto, vencida, con audiencia errónea o con un token de Google de **otra cuenta de servicio con la audiencia correcta**, responde 401; con la identidad correcta, 204 | A2; ADR-0008 §5 y §6 | sb (llaves y tokens generados) |
| 43 | La clave compartida solo se acepta con `LABDEN_ENTORNO=local`; el servicio no arranca con ella fuera de local | ADR-0008 §3.1 | sb y cb |
| 44 | La ruta cierra todas las sesiones de la persona solo si el token está retirado **fuera** de la gracia; inventado, vigente, dentro de la gracia, vencido sin retirar, borrado por cerrar sesión (A1) y de otra persona no cierran nada; la respuesta es la misma en todos los casos; es idempotente | GEN-042; D-P4-4 (b); A1 | cb |
| 45 | **GEN-042 de punta a punta (A2):** sesión de Ana renovada, el identificador viejo usado contra la **API real** fuera de la gracia responde 401 como cualquier otro, la API avisa a `apps/auth` por HTTP con identidad, todas las sesiones de Ana (incluidas las de otros laboratorios) dejan de servir, las de otra persona siguen, queda `cierre_por_reutilizacion` en el registro de su cuenta y en ninguna bitácora de laboratorio | GEN-042; A2 | cb, API y auth en el mismo proceso por HTTP |
| 46 | Cola: con `apps/auth` caído, el aviso no se pierde: tras levantarlo, las sesiones se cierran; **se mata la API después de escribir la bandeja y antes del primer reintento y el aviso llega** (F6, P2; la ventana anterior a la escritura está declarada en §6); una ráfaga del mismo token deja una sola fila; otro token no queda tapado; pasado el tope de filas sin procesar se registra como perdido | D-P4-2 | cb |
| 47 | Tiempo máximo por aviso: un servicio que no responde libera el lugar del despachador al vencer el tiempo, el aviso pasa a la cola y se registra sin el token; la respuesta 401 no cambia de tiempo (D-P4-1) | `auditor-fable`, recomendación 3 | cb |
| 48 | La respuesta al token retirado tarda lo mismo con la bandeja llena o vacía y con `apps/auth` arriba o caído: la escritura de la bandeja nunca ocurre dentro de la petición | D-P4-1 | cb |
| 49 | `anotar_reutilizacion()`: escribe solo si `sesion_retirada()` es verdadera; solo `labden_app` la ejecuta; no recibe argumentos ni devuelve datos; PUBLIC y `labden_auth` no la ejecutan; la bandeja guarda hashes, no tokens | A2; D-P4-4 (a) | cb |
| 50 | **La ruta interna no se alcanza por el reenvío del navegador:** la configuración de reenvío de Next.js no tiene ningún origen que cubra `/interno`; con `apps/auth` levantado, `/auth/interno/reutilizacion` responde 404 y `/interno/…` solo responde por la red interna con identidad | plan general P5; ADR-0008 §5 | sb (configuración) y cb |
| 51 | El servicio de inicio de sesión no está detrás de Next.js: `apps/auth` responde `/auth/*` por sí mismo y no importa nada de `apps/web` | ADR-0008 §5 | sb |
| 52 | La bandeja y su función entran en la matriz y en la evidencia de BD; 0014 aplica desde cero por los dos caminos | A9, A10 | cb |
| 53 | **Cierre de P5c, de punta a punta** (sección 3) | A2 | cb |
| 54 | **Renovar y elegir laboratorio rechazan una fila retirada, también dentro de la gracia** (la víctima cambia su contraseña y el tercero con la cookie vieja no obtiene un identificador nuevo); dos renovaciones simultáneas con el mismo identificador: una gana | F4; GEN-014, GEN-042 | cb (P5a) |
| 55 | Salir, elegir laboratorio, renovar, cambiar contraseña y aceptar invitación con un identificador retirado **fuera** de la gracia responden 401 igual que sin sesión, cierran todo por el mismo procedimiento y no tardan distinto; salir no borra la cadena en silencio | F5; GEN-042 | cb (P5a y P5b) |
| 56 | La sexta fila `pendiente` viva responde `429 DEMASIADOS_INTENTOS` con el mismo cuerpo que un frenado; la del dueño sigue; el tope por hora queda anotado para P6 | F9; ADR-0008 §2.4 | cb (P5a) |
| 57 | Fijar la contraseña por enlace es atómico: una contraseña rechazada (regla o filtrada) **no consume el enlace**; Argon2id corre fuera de la transacción; consumir, credencial, cierre de sesiones y freno van juntos o ninguno | F7 | cb (P5b) |
| 58 | `/interno/*` sin identidad responde 401 (no 403 de antifalsificación); con identidad, el POST de la API pasa sin `Origin` ni token; las rutas públicas y con sesión de `/auth/*` siguen exigiendo antifalsificación; el registro de rutas conoce `PUBLICA`, `CON_SESION` e `INTERNA` | P3; GEN-043 | sb y cb (P5c) |
| 59 | **Ráfaga en paralelo desde una dirección pasada del tope** (condición de David en D-P5-2). El turno vive en la base con `clock_timestamp()`, así que la prueba corre con esperas reales e intervalo y retraso máximo reducidos por configuración solo de prueba (por ejemplo 200 ms y 1 s; el servicio la acepta solo con `LABDEN_ENTORNO=local` y no arranca con ella en otro entorno, prueba 7), no con un reloj falso de la aplicación. Con la dirección pasada del tope: 40 peticiones simultáneas repartidas en dos instancias contra la misma base (el turno es global) se evalúan una por intervalo como mucho, con no más de 5 turnos pendientes; las que no caben reciben `429` con `Retry-After` sin subir contadores **ni avanzar el turno** (tras 1.000 rechazadas, el turno guardado nunca pasa de ahora + retraso máximo, y al pasar ese retraso una petición nueva obtiene turno); la sexta en espera de una dirección en una instancia recibe `429`; con el tope global de espera lleno, la siguiente que necesitaría esperar recibe `503`; **con 10 direcciones pasadas del tope y 5 en espera cada una, una petición de una dirección limpia entra sin `503`** (la espera no ocupa la cola de cálculo); las que esperan no tienen conexión de la base tomada (se cuentan las conexiones del pool); una contraseña correcta con turno entra; una cuenta en espera no se evalúa **y no gasta el turno**; una petición cancelada mientras espera suelta su cupo; dos direcciones no comparten turno; sin lugar en la cola al despertar, `503` y el intento se devuelve (con la cuenta en 3 fallos, queda en 3); con un tope de espera lleno, ni el turno ni `fallos` cambian; en un minuto se evalúan como máximo 60 s / intervalo | GEN-033 (b); D-P5-2; T6b | cb (P5a) |
| 60 | **`mis_laboratorios()` para `labden_auth`** (condición de David en D-P5-3): con la cookie de Ana, devuelve solo los laboratorios donde Ana tiene relación `activa`; ninguno donde esté `suspendida` o `baja`, ninguno de Beto (otra persona con laboratorios propios), nada con una fila `pendiente`, en acompañamiento, sin sesión, con la sesión vencida, inactiva o de una cuenta desactivada; **con una fila retirada dentro de la gracia la ruta no devuelve lista y responde como sin sesión** (como renovar y elegir, D-P5-13; la función por sí sola sí la ve, porque `sesion_vigente()` acepta la gracia, y la prueba lo deja fijado); elegir un laboratorio donde Ana está suspendida o dada de baja responde igual que uno inexistente; `labden_auth` no puede llamarla para otra persona (no recibe argumentos) | GEN-006, GEN-102; D-P5-3 | cb (P5a) |
| 61 | **Verificación del token de Google con `jose`** (condición de David en D-P5-4), con llaves y tokens generados en la prueba. Lista cerrada de algoritmos (solo `RS256`): rechaza `alg: none`, `HS256` firmado con la llave pública como secreto y cualquier otro algoritmo. Rechaza la firma alterada, el emisor distinto, la audiencia errónea (también como arreglo con otra audiencia), el token vencido, **el token sin `exp`** (se exige con `requiredClaims`) y el que trae `iat` o `nbf` en el futuro, con la tolerancia de reloj fija; rechaza `email_verified` ausente o falso y un correo que no coincide **exacto** con la lista cerrada (mayúsculas, prefijo o sufijo de más); rechaza las cabeceras `jwk`, `jku`, `x5u` y `crit`, y el `kid` ausente o desconocido. **Rotación de llaves:** un token firmado con la llave nueva se acepta tras refrescar el juego de llaves; uno firmado con una llave retirada se rechaza una vez vencida la caché, cuya antigüedad máxima queda fija; un `kid` desconocido no provoca más de un refresco por intervalo. **Servidor de llaves caído, vacío o malformado: 401** (falla cerrado). La dirección del servidor de llaves es fija en el código, con HTTPS, y no se configura por entorno. Ningún archivo fuera del módulo envoltorio importa `jose` (regla de lint o prueba de importaciones) | A2; ADR-0008 §5, §6 y §10; D-P5-4 | sb (P5c) |

### Tabla ASVS (la lista de pruebas de ADR-0008 §9 para P5)

| ASVS | Prueba | Parte |
|---|---|---|
| 6.1.1, 6.3.1 | 9, 10, 11 | P5a |
| 6.1.2, 6.2.11 | 3 | P5a |
| 6.1.3, 6.3.4 | 12 a 14 (solo las vías de P5: contraseña, recuperación, invitación) y 31, 37 | P5a, P5b |
| 6.2.1 a 6.2.7, 6.2.9, 6.2.10 | 3, 36 | P5a, P5b |
| 6.2.8 | 3 y 22 (NFC: las nuevas se normalizan, y la desviación queda escrita en la prueba) | P5a |
| 6.2.12 | 4 | P5a |
| 6.3.2 | 35 (no hay cuentas por defecto; el operador fija su contraseña por enlace) | P5b |
| 6.3.3 | desviación aceptada; se documenta en la prueba 13 | P5a |
| 6.4.1 | 32, 35 | P5b |
| 6.4.3 | 34 | P5b |
| 6.5.1 | 33 (enlaces de un solo uso, también en paralelo); TOTP, respaldo y retos son de P6 | P5b |
| 6.5.2 a 6.5.4 | todo secreto con `randomBytes`: prueba de forma en 12 y 32 | P5a, P5b |
| 6.5.5 | desviación aceptada; 32 comprueba los 15 minutos | P5b |
| 6.6.2, 6.6.3 | 31, 33 (los enlaces atados a la sesión de alta son de P6) | P5b |
| 7.1.1, 7.3.1, 7.3.2 | 18 | P5a |
| 7.1.2 | sin máximo de sesiones (D-0008-1): 19 comprueba que varias sesiones de una persona conviven | P5a |
| 7.2.1 a 7.2.3 | 12, 20 | P5a |
| 7.2.4 | 14, 15, 17 (desviación parcial: no se renueva al reconfirmar, de P6) | P5a |
| 7.4.1, 7.4.2 | 19, 34, 36, 44 | P5a a P5c |
| 7.4.3 | la oferta de cerrar las demás al cambiar un factor es de P6 | P6 |
| 7.4.4 | botón de salir: P10 | P10 |
| 7.4.5 | cierre por un titular: P6 y P8 | P6 |
| 7.5.1, 7.5.2 | P6 | P6 |
| 7.6.2 | 34 (recuperar no crea sesión); toda sesión nace de una acción de la persona | P5b |
| 6.1.x no aplicables (6.6.1 SMS, 6.8.x, 7.1.3, 7.6.1) | sin prueba, con su razón ya en ADR-0008 §9 | — |

### Mutaciones (respaldo; cada una debe hacer fallar al menos una prueba)

Escribir el token en claro en una tabla; comparar el hash con `===` en lugar de `timingSafeEqual`; no calcular el Argon2id
de relleno; contar el intento después de verificar; reservar los contadores en otro orden; no deshacer la reserva cuando
un contador frena; reiniciar el contador de la cuenta con una contraseña buena del factor; sacar el origen del primer
`X-Forwarded-For`; no tratar `::ffff:` como IPv4; dejar `Max-Age` o `Domain` en la cookie; no borrar la fila
intermedia al abrir con un solo laboratorio; elegir laboratorio sin conservar `autenticada_en`; salir borrando solo la
fila actual; no cerrar todas al recuperar o al cambiar la contraseña; crear sesión al recuperar; canjear un enlace con
GET; no marcar el enlace usado dentro de la misma sentencia; aceptar un enlace de otro tipo; aceptar la invitación sin
deshacer la cuenta nueva; aceptar la clave compartida fuera de local; aceptar un token de Google de otra cuenta de
servicio; cerrar sesiones por un token dentro de la gracia; responder distinto cuando no hay nada que cerrar; escribir
la bandeja dentro de la petición; no liberar el lugar del despachador al vencer el tiempo; importar `pg` fuera de
`datos/`; que la API lea la clave de `labden_auth`; renovar aceptando una fila retirada dentro de la gracia; no tomar `FOR UPDATE` al renovar; no detectar la reutilización en las rutas con cookie; escribir la bandeja solo después del primer reintento; consumir el enlace antes de validar la contraseña; calcular Argon2id dentro de la transacción de invitación; esperar al correo antes de responder la recuperación; tratar `espera_hasta` nula como frenado; eximir de antifalsificación toda ruta POST y no solo `/interno/*`.

## 9. Evidencia de BD

Es cambio grande (`GRANT` nuevo en 0012, función nueva en 0013 y tabla y función en 0014). Cada PR con migración pega la salida de
`docs/plantillas/EVIDENCIA-BD.sql` por los dos caminos desde cero, atendiendo a: privilegios por columna de
`labden_auth` sobre `intentos` (y que `retos_webauthn`, `codigos_respaldo` y `concesiones_alta` siguen cerradas),
`mis_laboratorios()` con `labden_auth` en `ejecutan` y nadie más nuevo, y, en 0013 y 0014, `SECURITY DEFINER` con
`search_path` fijo, nada para PUBLIC y la bandeja con RLS o en la lista de globales. Se actualiza
`pruebas/con-base/apoyo/matriz-esperada.json`. No se desactiva RLS ni se borra ninguna política.

## 10. Orden de trabajo

1. **P5-0:** subir `engines` (solo `package.json` y su lock, alto, con OK de David); la comprobación de `crypto.argon2`
   al arrancar va en P5a (prueba 7).
   **Puertas** (propuesta del agente, `auditor-fable` F1 y `auditor-de-plan` P1): D-P5-2 y D-P5-3 contradicen un ADR
   aceptado (ADR-0008 §3 y §6), así que `AGENTS.md` §3 manda detener esa parte hasta una nota fechada de David. D-P5-2
   se cierra antes del paso 2.3 (pruebas 9 a 11 y el freno); D-P5-3 y D-P5-12, antes de 0012 y de la prueba 15; D-P5-1 y
   D-P5-4, antes de P5c. **Las pruebas de P5b y P5c que dependen de D-P5-1 o de D-P5-4 no se escriben antes de esas
   decisiones.** Estado al 2026-12-13: **las cuatro puertas ya se pueden pasar**, porque David decidió D-P5-1 a D-P5-4 y
   ADR-0008 lleva su nota fechada (sección 15b).
2. **P5a**
   1. Pruebas 1 a 8 y 22 a 24 (sin base y arranque) → verlas fallar → configuración, conexión, contraseñas, cola, origen
      y antifalsificación atada.
   2. Pruebas 28 y 29 y las de permisos → verlas fallar → 0012 → matriz y evidencia.
   3. Pruebas 9 a 21, 25 a 27, 54, 56, 59 y 60 → verlas fallar → freno, sesión, registro de la cuenta y purga.
   4. Prueba 30 de punta a punta. Mutaciones, `verificar`, `pruebas:base` dos veces, revisores.
3. **P5b:** pruebas 31 a 41, 55, 57 y 62 a 65 (D-P5-14, sección 23) en el mismo orden → correo, enlaces, cambio de contraseña, invitaciones, cascarón de la
   página → mutaciones y revisores.
4. **P5c:** pruebas 42 a 53, 58, 61 y 66 a 75 (sección 24) → identidad, ruta, cliente real, bandeja (0014), tiempo
   máximo, reenvío local, correo con «guardar primero», purga de enlaces, interbloqueo y cola de cambiar (la medición
   de 24.4 va antes de tocar `cambiar`) → mutaciones y revisores.
5. Tras cada PR: ajustes al plan general y a ADR-0008 como notas fechadas (sección 13) y corte de
   `docs/tareas/CIMIENTOS-ACTIVA.md`.

## 11. Criterios de aceptación

- Las pruebas de la parte, en verde; `pruebas:base` **dos veces seguidas** sin omitidas; `verificar` en verde.
- «Rojos vistos» pegado en cada PR; cada mutación de la sección 8 hace fallar al menos una prueba.
- Cada fila de la tabla ASVS que toca la parte tiene una prueba que cita su ID, o dice por qué no aplica.
- Un recurso o una persona ajena responde igual que uno inexistente en todo lo nuevo; ninguna ruta toma persona ni
  laboratorio del cuerpo.
- Con P5a: el login real funciona contra la API real. Con P5c: GEN-042 de punta a punta y la ruta interna sin alcance
  desde el navegador.
- 0012, 0013 y 0014 aplican desde cero por los dos caminos; la evidencia de BD está en el PR.
- Con P5b: ver la invitación responde igual para toda causa que no sirve y coincide con aceptar (pruebas 62 a 65).
- El nivel de riesgo de cada PR sale de `git diff --name-only --no-renames origin/dev...HEAD`, pegado en el PR.
- Lo que no se pudo verificar (sección 19) se reporta como pendiente, no como hecho.

## 12. Dependencias de otros trabajos (se anotan, no se deciden aquí)

- **Plan de despliegue del carril D:** la vía de conexión a Cloud SQL (fila 6 de `docs/LISTA-ARRANQUE.md`), las
  contraseñas de `db/roles.ts` frente a `pgaudit`, el balanceador, la identidad de Cloud Run entre servicios, el número
  real de saltos de confianza (se mide en staging), y si `apps/auth` corre con instancia mínima para que la purga y el
  vaciado de la bandeja vivan. `labden_auth` conecta igual que la API; lo que se decida allí vale para las dos.
  También: el tamaño de la instancia de `apps/auth` (fija N, sección 14), su concurrencia (el tope de peticiones en
  espera de T6b va por debajo, con margen), la versión de Node de la imagen (24.7 o
  mayor; `engines` no la comprueba fuera de `npm`) y cómo se rota `LABDEN_SECRETO_FRENO` (T6).
- **P7 (límite por dirección, fila 5):** el tope por /64 de T6b no frena a quien tiene un bloque IPv6 mayor (un /48);
  el límite de P7 debería sumar un nivel por bloque mayor y anotarlo en `docs/AMENAZAS.md` (⚪ de `revisor-seguridad`,
  ronda 1 del PR del plan).
- **CPU de Cloud Run solo durante peticiones** (recomendación de `auditor-fable`): el despachador de la API, el vaciado de
  la bandeja y la purga no corren entre peticiones con la configuración por omisión; el carril D decide CPU siempre
  asignada, instancia mínima o Cloud Scheduler (con OK). También: cómo obtiene la API su token de identidad.
- **Límite de peticiones por dirección** (fila 5): condición de entrada de P7. P5 deja `origen.logica.ts` como la única
  fuente de la dirección.
- **P6:** pasar el factor, TOTP, llaves, códigos de respaldo, reconfirmación, sellos, la lista de sesiones, el cierre por
  un titular y la identidad que P5c construye (la reutiliza).
- **P8:** la renovación por cambio de permisos (ACC-013) usará la operación de renovar de P5a; la prueba de ADR-0003 «al
  invitar, la misma respuesta exista o no la cuenta» vive en P8.
- **P10 y `AGENTS.md` §2.12:** pantallas de entrada, recuperación y enlace.
- **Ola 1b (MIG):** `bcryptjs` y las credenciales `wl_envuelta`.

## 13. Ajustes al plan general, a ADR-0008 y deudas anotadas

Se anotan con nota fechada, sin reescribir lo decidido. **Las de ADR-0008 y ADR-0005 ya entran en el PR de este plan**
(notas del 2026-12-13, sección 15b); las demás, en el PR de la parte que las construye:
- ADR-0008 §6, tabla: GEN-102 sale de las rutas internas (D-P5-3); el aviso de GEN-042 usa la bandeja (opción A de
  D-P5-1); `mis_laboratorios()` se suma a la lista cerrada de funciones de §12.
- ADR-0008 §3: la columna se llama `espera_hasta` y no `proximo_permitido`; el tope por origen según D-P5-2 (T6b).
- ADR-0008 §2 (gracia), §8 (palabras), §10 (`jose`) y el secreto del freno: D-P5-13, D-P5-11, D-P5-4 y D-P5-8.
- ADR-0005: retención de 24 horas después de `vence` (D-P5-9).
- Plan general, P5: «la revisión de contraseñas filtradas en el siguiente inicio de sesión» queda como «en el siguiente
  cambio» (ADR-0008 §12 y §9, 6.2.12, mandan); «la única ruta» ya está corregida por ADR-0008 §6; «hash envuelto de WL listo
  para la migración futura» queda como la costura de T3 (la biblioteca es de la ola 1b); `better-auth` sale de las
  dependencias (ya corregido por la nota del 2026-12-11).
- `docs/AMENAZAS.md`: la fila del aviso de reutilización (2026-12-12) se actualiza con la ruta, la identidad y la cola.
- `docs/LISTA-ARRANQUE.md`: filas nuevas para `LABDEN_BD_AUTH_URL`, `LABDEN_SECRETO_FRENO`, `LABDEN_SALTOS_CONFIABLES` (si
  falta, **rechaza**: no arranca), la lista de cuentas de servicio permitidas y la audiencia de `/interno/*`.
- Deuda de P4 que P5 cierra: el puerto de aviso real y la cola (D-P4-2); el tiempo máximo por aviso; la duración de
  una sesión retirada (T9).
- Deuda hacia P8: la prueba de ADR-0003 de invitar; hacia P6: la lista de sesiones.
- **Deuda de NOT en P5b (David, 2026-12-15: prevalece el plan).** NOT-011 pide un estado de cada envío (pendiente,
  entregado o fallido) sin contenido, y NOT-013 que se anote en la misma operación que lo origina. P5b no guarda ese
  estado: la recuperación manda el correo después de responder (T12b) y un fallo deja solo un registro técnico sin
  datos (prueba 40). El estado llega con el módulo NOT. **Choque anotado:** NOT-013 («en la misma operación») choca con
  la regla de no escribir antes de responder en la recuperación de contraseña (T12b, P4 de la sección 22), que existe
  para que el tiempo no diga si la cuenta existe; hace falta una excepción en NOT-013 para los correos de la cuenta. Va
  en la lista de pendientes de los carriles (PR de riesgo alto antes de P5c).
- **Aviso «tu contraseña cambió» (P-PAN-38, decisión de David del 2026-12-14).** No se construye en P5b (David,
  2026-12-15): entra como requisito en el PR de pendientes de los carriles y se construye en **P6**, junto con los
  avisos del segundo factor.
- **Deuda de la ronda 1 de revisión de P5b (2026-12-15), propuesta del agente, sin decidir por David:**
  - el correo de recuperación se manda dentro de la transacción, con tope de 8 s (revisor-seguridad M3; auditor-fable,
    recomendación 1; revisor-spec 🟡5). Con el puerto local o sin proveedor responde al instante; antes de cablear un
    proveedor real (D7, NOT-012) hay que confirmar el enlace primero y mandar después, o pasar a una bandeja de salida,
    y limitar los envíos en vuelo. Es **requisito previo a cablear el proveedor** (auditor-fable, ronda 2): mientras
    sale el correo, recuperar retiene el candado de la cuenta, y con el orden único de candados todas las rutas con
    cookie de esa persona lo esperan; `labden_auth` tiene `lock_timeout` de 5 s, así que un proveedor que tarde más
    haría responder 500 a entrar, renovar, salir o cambiar de esa persona (**pasa a P5c, sección 24**; David, 2026-12-15);
  - la purga no bloquea la cuenta (revisor-seguridad y auditor-fable, ronda 2): borrar una sesión de acompañamiento
    no retirada escribe bitácora, cuya llave foránea toma `cuentas` después de la fila de sesión, el orden inverso.
    Hoy `apps/auth` no crea acompañamientos; la fase que los abra (P6) hace que la purga tome la cuenta primero o
    salte filas bloqueadas (`SKIP LOCKED`), y traduce un interbloqueo (`40P01`) o un `lock_timeout` (`55P03`), que hoy
    responden 500 (**pasa a P5c, sección 24**; David, 2026-12-15);
  - `cambiar` toma su lugar en la cola antes de comprobar la sesión (revisor-spec y revisor-seguridad, ronda 2, menor):
    una cookie falsa ocupa un lugar de su dirección unos milisegundos; queda así por la recomendación 4 de Fable (**pasa a P5c, sección 24**; David, 2026-12-15);
  - los enlaces vencidos o usados no se purgan (revisor-seguridad M4): `labden_auth` no tiene `DELETE` sobre
    `labden.enlaces`, así que hace falta una migración con el permiso; se propone en P5c o P6 (**pasa a P5c, sección 24**; David, 2026-12-15);
  - las acciones del freno se llaman `recuperar` y `canjear` en el código; T6 las nombra `pedir_enlace` y
    `canjear_enlace` (auditor-fable). Mismo papel, otro nombre;
  - la prueba 35 llama a la función del primer operador, no al guion, y no comprueba su salida (auditor-fable,
    recomendación 2).

## 14. Números que son propuesta

Argon2id `m = 46 MiB, t = 1, p = 1` (ADR-0005, se mide); cola de 50 cálculos, espera de 2 s y cupo de 5 por origen;
progresión de la espera del freno `min(15 min, 15 s × 2^(fallos − 5))`; tope de 10 filas `pendiente` por hora y 5 vivas
(vienen de ADR-0008, propuestas allí); tiempo máximo de 5 s por aviso, 3 reintentos en memoria, vaciado de la bandeja cada
5 s y tope de 10.000 filas sin procesar; retención de una sesión retirada de 24 horas después de su `vence`; largo
máximo de 256 caracteres. David los aceptó como punto de partida el 2026-12-13 (D-P5-9), y el retraso máximo de 10 s
por dirección (D-P5-2). **Números nuevos de T6b y de esta sección, propuesta del agente sin el OK de David:** turno de
2 s por dirección pasado el tope, cupo de espera de 5 por dirección y tope de 200 peticiones en espera por instancia, `UV_THREADPOOL_SIZE` de
N + 4, largo mínimo de 32 bytes del secreto del freno y el 80 % de la memoria de la instancia como techo de la cola.

**Nota (David, 2026-12-14).** David acepta esos seis números como **punto de partida para medir**, no como valores
finales: turno de 2 s por dirección (30 intentos evaluados por minuto), cupo de espera de 5 por dirección, tope de 200
peticiones en espera por instancia, `UV_THREADPOOL_SIZE` = N + 4, secreto del freno de al menos 32 bytes y techo del 80 %
de la memoria para la cola. Quedan anotados como «propuesta del agente aceptada para medir». Los valores finales salen
de la medición en staging y se le vuelven a presentar.

**Memoria de la cola en el peor caso** (David, 2026-12-13): 50 cálculos simultáneos × 46 MiB = **2.300 MiB (unos
2,25 GiB)** solo para Argon2id, más lo que usa el proceso de Node (sin medir; del orden de 100 a 200 MiB). Con menos
memoria, el servidor se cae por falta de memoria justo cuando más se le pide. **El 50 se ajusta al tamaño del
servidor**: N = (memoria de la instancia − memoria base del proceso, medida) ÷ 46 MiB, redondeado hacia abajo y con un
margen; con el techo del 80 % de abajo, con 1 GiB por instancia N queda en 17 y con 2 GiB en 35. `UV_THREADPOOL_SIZE` va igual a
N + 4 (T4). **El servicio lo comprueba al arrancar** (propuesta del agente, `revisor-seguridad`): si N × 46 MiB pasa del
80 % de la memoria que da `process.constrainedMemory()` (el límite del contenedor), no arranca; así un N de 50 en una
instancia de 512 MiB no se cae a la primera ráfaga. El tamaño de la instancia es del plan de despliegue (carril D);
hasta entonces, 50 es el número de local.

Los plazos de la SPEC (15 minutos, 72 horas, 30 minutos, 12 horas, 5 intentos, 60 por origen en
15 minutos, 1 enlace cada 5 minutos) **no son propuesta**.

**Nota posterior (2026-12-14, ronda 3 de P5a; David).** Aceptados como punto de partida para medir: la vigencia de
24 h de la fila de cuenta del freno, el `Retry-After` de 600 s tras la sexta sesión pendiente, la purga cada 15 minutos
en lotes de 500, los largos máximos del cuerpo (correo 320, contraseña 1.024, destino 2.048) y el rango de parámetros de
Argon2id. Aceptado el tope de 16 KiB del cuerpo de `apps/auth`, **que se vuelve a medir en P6** por el tamaño de los
mensajes de las llaves de acceso. Aceptado el umbral de 4 caracteres de las palabras del contexto (enmienda de D-0008-4).

**Huecos de pruebas de P5a frente a la sección 8 (ronda 1 de `auditor-fable`)**, cada uno con el paso que lo cierra (confirmados por David el 2026-12-14):
- **Prueba 4:** falta la parte con base del evento `contrasena_sin_revision_de_filtradas`; no hay flujo que fije
  contraseñas hasta **P5b** (recuperar, cambiar la propia y aceptar invitación).
- **Prueba 13:** cubre al operador con factor; «el operador sin factor no usa nada de GEN-038» se cierra en **P6**, donde
  existen las funciones del operador que exigen `pasado`.
- **Prueba 60:** falta el caso «en acompañamiento»; el modo acompañamiento llega en **P6**.

**Para P5b (revisor-seguridad, ronda 3 de P5a; propuesta del agente):** entrar bloquea `credenciales` y después `cuentas`
(`credencialSigue` y `validar_sesion`). Todo cambio de contraseña o desactivación de P5b y P6 toma los bloqueos en ese
mismo orden, para no formar un ciclo.

**Decisiones de David (2026-12-14), para P5b:**
- «Entrar» sin ningún laboratorio: se queda como está (sesión sin laboratorio, sin datos; `siguiente: "sin_laboratorio"`).
- Lista de contraseñas comunes: SecLists filtrada a 15 caracteres o más, más las variantes en español, construida en
  P5b. Versión fija de la fuente con su huella; licencia y fuente en el encabezado; la genera un guion del repositorio;
  nada se descarga en tiempo de ejecución. La licencia y el tamaño se confirman al descargar y se le presentan antes de
  agregarla.
- El 401 de una contraseña que cambió mientras se calculaba deja el evento `entrada_fallida` en el registro de la
  cuenta. Se hace en P5b.

## 15. Decisiones abiertas para David

**Así llegaron a David, como propuesta del agente. Ya están resueltas: manda la sección 15b.** En particular, el
mecanismo de D-P5-2 de aquí (`min(10 s, 1 s × (fallos − 60))` antes de calcular) **queda sustituido por T6b**: con un
retraso así, muchas peticiones en paralelo dormirían a la vez y lo esquivarían.

- **D-P5-1. Cola de reintentos de GEN-042 (D-P4-2).** ¿De qué lado se guarda el aviso? Opciones A, B y C de la sección 6.
  Recomendación: **A** con la bandeja escrita primero (fuera de línea) y la ruta como camino rápido. Antes de P5c.
- **D-P5-2. Tope por origen y contraseña correcta.** GEN-033 (b) dice que al superar el tope el origen solo baja el ritmo
  y una contraseña correcta entra; ADR-0008 §3 (paso 2) rechaza sin verificar si cualquier contador frena. Recomendación:
  que el tope por origen **retrase y limite la concurrencia pero evalúe** (manda la SPEC, y protege a quien está detrás
  de una misma dirección compartida), y que el rechazo sin verificar valga solo para la espera de la cuenta; ADR-0008 §3
  lleva una nota fechada. **Mecanismo propuesto (propuesta del agente):** se cuentan los fallos del origen en la misma
  fila de `intentos` (ventana de 15 minutos con `vence`); pasados 60, el origen no se rechaza: cada intento suyo se
  evalúa con un retraso de `min(10 s, 1 s × (fallos − 60))` antes de calcular, sigue sujeto al cupo de 5 lugares en la
  cola, y una contraseña correcta entra. Caso que evita: 60 fallos desde una IP o un /64 compartido y el dentista con su
  contraseña correcta recibiendo 429. **Se cierra antes de las pruebas 9 a 11; si David no decide, prevalece la SPEC
  (GEN-033 (b))** (`auditor-de-plan`, P1). Contradice un ADR aceptado: se detiene esa parte hasta su nota fechada.
- **D-P5-3. Elegir laboratorio.** ADR-0008 §6 lo lista entre las rutas internas que llama la API; la cookie ya es del
  mismo origen y el navegador puede llamar a `/auth/sesion/laboratorio`. Recomendación: **ruta pública de `apps/auth`**, y
  `GRANT EXECUTE ON mis_laboratorios() TO labden_auth` en 0012 (suma una función a la lista cerrada de §12). Contradice
  ADR-0008 §6 (aceptado): se cierra antes de 0012 y de la prueba 15, con nota fechada.
- **D-P5-4. Verificar el token de identidad de Google.** Sin dependencia, con `node:crypto` y las llaves públicas
  (unas 80 líneas de JWT escritas a mano), o con `jose` (ver sección 16). Recomendación: `jose`, para no escribir una
  verificación de JWT a mano en la parte más sensible, si David da el OK; si no, `node:crypto` con la lista de pruebas
  de la 42.
- **D-P5-5. Pasos previos.** ¿`engines >=24.7 <25` va en un PR aparte (P5-0) como pide ADR-0008, o dentro de P5a?
  Recomendación: aparte, es de riesgo alto y es una línea.
- **D-P5-6. Pantallas.** `AGENTS.md` §2.12 pide diseño aprobado antes de construir una pantalla. Recomendación: P5 entrega
  JSON y solo el cascarón técnico de `/auth/enlace` (sin estilos, porque el comportamiento del fragmento es de seguridad),
  y las pantallas de entrada, recuperación y enlace se diseñan en Claude Design para P10.
- **D-P5-7. Partir P5** en P5a, P5b y P5c (sección 3), con P5-0 delante. Recomendación: sí.
- **D-P5-8. Secreto del freno.** `LABDEN_SECRETO_FRENO` nuevo (HMAC de las claves de `intentos`) y su fila en la lista de
  arranque. Recomendación: sí; la alternativa es `sha256` simple, legible por quien lea la tabla (`labden_respaldo`).
- **D-P5-9. Número de la espera** del freno y los demás de la sección 14: ¿se aceptan como punto de partida para medir?
- **D-P5-10. Escribir el fallo de entrada después de responder** (T12), aceptando que una caída justo después puede
  perder esa fila. Recomendación: sí.
- **D-P5-11. Nombre del laboratorio en la lista de palabras de GEN-034** (D-0008-4): P5 no puede aplicarla porque
  `labden_auth` no lo lee. Con el grant de D-P5-3, la fuente podría existir (`mis_laboratorios()` da id y nombre).
  Recomendación: dejarlo fuera en P5 y pedir un cambio aparte si David lo quiere; hoy es un hueco declarado.
- **D-P5-12. OK a declarar `pg` 8.23.1 en `apps/auth`** (la misma versión de la API, sin paquete nuevo en el lock; el OK
  de D-P4-3 fue solo para la API). Recomendación: sí. Antes de 0012.
- **D-P5-13. Renovar y elegir laboratorio no aceptan una fila retirada, ni en la gracia** (F4). Recomendación: sí (la
  gracia solo para peticiones en vuelo de la API). Si David prefiere no hacerlo, se acepta el riesgo por escrito: un
  tercero con la cookie puede renovar durante 30 s después de que la víctima cambie su contraseña.
- Aclaración a D-P5-9: la retención de 24 horas después de `vence` frente a ADR-0005 («hasta que vencería su sesión»)
  también se confirma ahí.

## 15b. Decisiones de David (2026-12-13)

David aprobó el plan el 2026-12-13 con estas decisiones. Lo que va como «lectura del agente» o «propuesta del agente»
es cómo se cumple una condición suya, no parte de su decisión. En ADR-0008 y ADR-0005 entran como enmienda fechada, sin
reescribir el texto original (nota del 2026-12-13 en cada uno).

| # | Decisión de David | Condiciones de David | Dónde queda |
|---|---|---|---|
| D-P5-1 | Opción A: la bandeja se escribe primero y la llamada directa es la vía rápida | Acepta la ventana corta entre responder 401 y guardar el aviso; va a `docs/AMENAZAS.md` | Sección 6; la bandeja entra en P5c (0014 desde D-P5-14); `docs/AMENAZAS.md` |
| D-P5-2 | Manda la SPEC (GEN-033 b): pasado el tope, la dirección se retrasa y se evalúa; el rechazo sin verificar vale solo para la espera de la cuenta. Hasta 10 s como punto de partida | El retraso ocupa el cupo de esa dirección, para que muchas peticiones en paralelo no lo esquiven; prueba con una ráfaga en paralelo; el plan escribe el máximo de intentos evaluados por minuto por dirección; `docs/AMENAZAS.md` declara que, durante un ataque desde la misma dirección, una persona legítima puede recibir un «reintenta» temporal | T6b, prueba 59, sección 14, `docs/AMENAZAS.md` |
| D-P5-3 | Sí: ruta pública `POST /auth/sesion/laboratorio` y `mis_laboratorios()` para `labden_auth` | Prueba de que solo devuelve laboratorios de la persona de la sesión y ninguno donde esté suspendida o dada de baja | T8, 0012, prueba 60 |
| D-P5-4 | OK a `jose` 6.3.1 | Versión fija, envuelta en un solo módulo; lista cerrada de algoritmos; pruebas de algoritmo cambiado, firma, emisor, audiencia, vencimiento y rotación de llaves | Sección 16, prueba 61 |
| D-P5-5 | Sí: `engines` en un PR aparte (P5-0) | — | Secciones 3 y 10 |
| D-P5-6 | Sí: JSON y el cascarón técnico de `/auth/enlace`; el diseño va a P10 | — | T15, sección 12 |
| D-P5-7 | Sí, en el orden P5-0, P5a, P5b, P5c | — | Sección 3 |
| D-P5-8 | Sí: `LABDEN_SECRETO_FRENO` | Se anota que rotar ese secreto reinicia los contadores | T6 |
| D-P5-9 | Acepta los números de la sección 14 como punto de partida, incluida la retención de 24 h | El plan escribe cuánta memoria pide la cola en el peor caso (50 cálculos de 46 MiB) y que el 50 se ajusta al tamaño del servidor | Sección 14; ADR-0005, nota del 2026-12-13 |
| D-P5-10 | Sí: el fallo de entrada se escribe después de responder | — | T12 |
| D-P5-11 | El nombre del laboratorio queda fuera de P5 | Se anota en `docs/DECISIONES-DISCREPANCIAS-SPEC.md` con el paso en que se retoma | `docs/DECISIONES-DISCREPANCIAS-SPEC.md` (P8, propuesta del agente) |
| D-P5-12 | Sí: `pg` 8.23.1 en `apps/auth` | — | T2, sección 16 |
| D-P5-13 | Sí, sin excepción dentro de la gracia | — | T8, prueba 54 |

Además (David, 2026-12-13): D-P5-2, D-P5-3, D-P5-4 y D-P5-13 entran al paquete de la revisión experta
(`docs/planes/revision-experta-postgres.md`, sección 11), y ahí queda dicho que quien revise debe saber de
autenticación web además de PostgreSQL.

**Puertas de la sección 10:** con estas decisiones y las notas fechadas de ADR-0008, las puertas de F1 y P1 quedan
abiertas. Sigue valiendo que cada prueba se escribe y se ve fallar antes de su código.

### T6b. Retraso por dirección que ocupa el cupo (D-P5-2; mecanismo: propuesta del agente)

Lo que pide David: pasado el tope de 60 fallos en 15 minutos (GEN-033 b), la dirección no se rechaza, se retrasa y se
evalúa, y el retraso **ocupa el cupo de esa dirección**, para que muchas peticiones en paralelo no lo esquiven. Si el
retraso fuera solo un `sleep` antes de calcular, cien peticiones en paralelo dormirían a la vez y se evaluarían todas a
los 10 s: el retraso no frenaría nada. Lo que sigue es **propuesta del agente** para cumplirlo; sus números (turno de
2 s, 30 por minuto, tope de 200 en espera) son punto de partida para medir y **no los ha visto David**: necesitan su OK
como los de la sección 14. Solo cambia el camino de una dirección **pasada del tope**; por debajo del tope el orden de
T4 queda igual.

**Nota (David, 2026-12-14).** Los números de T6b (turno de 2 s, 30 evaluados por minuto, cupo de 5 y tope de 200 en
espera) ya tienen su OK como punto de partida para medir (sección 14); los finales salen de staging y vuelven a David.

1. **Turno en la base (global, entre instancias).** La fila de origen de `intentos` (acción `entrar`) guarda, pasado
   el tope, el siguiente turno libre. La petición lo toma en la **misma transacción de reserva** de T6 (orden origen,
   cuenta, sesión), con una sentencia que **solo avanza el turno si el turno nuevo cabe en el retraso máximo**:
   `turno = greatest(clock_timestamp(), turno_anterior) + intervalo … WHERE greatest(clock_timestamp(), turno_anterior)
   + intervalo <= clock_timestamp() + retraso_maximo`, con intervalo de **2 s** y retraso máximo de **10 s** (el número de
   David). Si la sentencia no devuelve fila, o si la cuenta está en su espera (GEN-033 a), **la transacción se deshace
   entera**: el turno no avanza, ningún contador sube, no se evalúa y responde `429 DEMASIADOS_INTENTOS` con
   `Retry-After`. Es el «reintenta». Así una ráfaga rechazada no empuja el turno hacia adelante (el turno guardado nunca
   pasa de ahora + 10 s) y golpear una cuenta en espera no gasta los turnos de la dirección. Todas las instancias
   juntas evalúan como máximo **un intento cada 2 s por dirección**, con no más de 5 turnos pendientes (10 s / 2 s). El
   turno va en una columna propia, `turno_hasta` (sección 5).
2. **La espera no ocupa la cola de cálculo** (corrige el hallazgo 1 de `revisor-seguridad`, ronda 1 del PR del plan).
   Quien obtiene un turno que obliga a esperar revisa los dos topes de abajo **antes de confirmar**: si alguno está
   lleno, deshace la transacción (ni el turno ni los contadores cambian) y responde; si no, confirma, suelta su lugar de
   la cola y la conexión, y duerme **sin** lugar en la cola de 50 de T4 y sin conexión de la base. La espera cuenta contra dos topes en memoria, aparte de la cola: el **cupo de 5 por dirección**
   (la sexta petición en espera de la misma dirección en esa instancia recibe `429` sin tocar nada) y un **tope global
   de 200 peticiones en espera por instancia** (al llenarse, la siguiente que necesitaría esperar recibe `503` con
   `Retry-After`, también sin tocar nada). Cada petición dormida ocupa una de las peticiones simultáneas de la
   instancia, así que el tope de espera tiene que quedar por debajo de la concurrencia de la instancia, con margen (con
   la de Cloud Run por omisión, 80, el 200 no protege): el número final sale del plan de despliegue (sección 12). Las
   direcciones por debajo del tope nunca esperan, así que esos topes no les
   afectan: llenar la espera con muchas direcciones no deja sin servicio a las demás. Al despertar, toma lugar en la
   cola de cálculo con el mismo tiempo límite de T4; si no lo obtiene, responde `503` y **devuelve el intento**: deshace solo
   su propia reserva, restando 1 a `fallos` en origen y en cuenta sin tocar `espera_hasta` (no es la operación del
   acierto, que reinicia la cuenta y dejaría a un atacante borrar los fallos de la víctima). El turno ya usado se pierde. Una petición
   cancelada mientras espera suelta su cupo.

**Máximo de intentos evaluados por dirección** (lo pide David; con los números de partida, se mide):

| Tramo | Máximo evaluado |
|---|---|
| Antes del tope (fallos 1 a 60 en la ventana de 15 minutos) | sin retraso: lo que dejan el cupo de 5, la cola y el costo del cálculo; nunca más de 60 fallos sin turno por ventana |
| Pasado el tope | **30 intentos evaluados por minuto por dirección** (60 s / 2 s), sumando todas las instancias |
| Peor caso en una ventana de 15 minutos | 60 + 30 × 15 = **510** evaluados por dirección |

Una dirección IPv6 cuenta por su /64 (T7): quien tenga un bloque mayor (un /48, típico de un servidor rentado) tiene
miles de direcciones y el tope por dirección no lo frena; ahí quedan el freno por cuenta y el límite de la fila 5, que
construye P7 (sección 12). **Lo que se acepta** (David, 2026-12-13; en `docs/AMENAZAS.md`): durante un ataque desde la
misma dirección, una persona legítima con su contraseña correcta puede recibir un «reintenta» temporal, porque
comparte los turnos. Le pasa a quien comparte la dirección con el atacante: una oficina o una clínica detrás de una
sola IP, o miles de teléfonos detrás del NAT compartido de una red móvil.

## 16. Dependencias nuevas

**Ninguna nueva en P5a ni en P5b**, pero **`pg` 8.23.1 pasa a declararse en `apps/auth`** (D-P5-12): misma versión que la
API, sin paquete nuevo en el lock, y pide OK porque D-P4-3 fue solo para la API. `crypto.argon2` y el resto son de Node; `fetch` sirve para Have I Been Pwned y para el
cliente de aviso; `otpauth` y `@simplewebauthn/server` (con OK desde el 2026-12-11) son de P6 y **no** se instalan aquí;
`bcryptjs` es de la ola 1b.

**`jose` 6.3.1 en P5c (OK de David, 2026-12-13, D-P5-4):** licencia MIT, **1 mantenedor** en npm (panva), según
`npm view` del 2026-12-13; sin auditar más. Condiciones de David: **versión fija** (`"jose": "6.3.1"`, sin `^` ni `~`),
**envuelta en un solo módulo** propio (`apps/auth/src/interno/identidad.ts`; nadie más la importa), **lista cerrada de
algoritmos** y la prueba 61. Además (propuesta del agente, como en ADR-0008 §10): `npm ci --ignore-scripts` y revisión de
`revisor-seguridad` al instalarla. El OK cubre esta versión; otra versión vuelve a pedirlo.

## 17. Nivel de riesgo y revisión

| PR | Nivel | Por qué | Revisores | Auditorías |
|---|---|---|---|---|
| Este plan | alto | plan que toca autenticación, permisos y aislamiento; con las enmiendas de ADR-0008 y ADR-0005 y las filas de `docs/AMENAZAS.md` y `docs/DECISIONES-DISCREPANCIAS-SPEC.md` | `revisor-spec`, `revisor-seguridad` | `auditor-de-plan` y `auditor-fable` |
| P5-0 | alto | `package.json` | `revisor-spec`, `revisor-seguridad` | la de este plan |
| P5a | alto | autenticación, migración 0012, lint, `packages/servidor`, `package.json` | `revisor-spec`, `revisor-seguridad`, `verificador` (toca la API de un módulo) | la de este plan; `auditor-fable` sobre el código (como en P3 y P4) |
| P5b | alto | autenticación, correo, invitaciones, migración 0013 | los mismos | la enmienda de la sección 23 (`auditor-de-plan` y `auditor-fable`); `auditor-fable` sobre el código |
| P5c | alto | identidad entre servicios, migraciones 0014 a 0016, ruta interna, correo y purga | los mismos | la enmienda de la sección 24 (`auditor-de-plan` y `auditor-fable`); `auditor-fable` sobre el código |

`revisor-seguridad` es obligatorio (riesgo alto). Los niveles se recalculan con la lista de archivos antes de fusionar
(`AGENTS.md` §1). Las pruebas de la API, con el módulo tocado, las corre el `verificador` en aislamiento. Antes de
abrir la ola 1a a usuarios corre la revisión experta de ADR-0002 con P5 y P6 incluidos (D-0008-11); **debe ver
D-P5-2, D-P5-3, D-P5-4 y D-P5-13 (F4)**: David los agregó al paquete el 2026-12-13
(`docs/planes/revision-experta-postgres.md`, sección 11), con la condición de que quien revise sepa de autenticación web
además de PostgreSQL. P5-0 pasa también por `revisor-seguridad` (riesgo alto, `AGENTS.md` §5).

## 18. Archivos

- `apps/auth/src/**` (módulos de T1), `apps/auth/package.json` (`pg` 8.23.1, `UV_THREADPOOL_SIZE` en `dev`) y `apps/auth/tsconfig*.json` si hace falta
- `apps/api/src/sesion/aviso-de-reutilizacion.ts` (cliente real, tiempo máximo y escritura de la bandeja) y
  `apps/api/src/aplicacion.ts` (la URL interna), sin tocar la clave de `labden_auth`
- `apps/web/next.config.ts` (reenvío local de `/auth/*` y `/api/*`)
- `packages/servidor/src/antifalsificacion.ts` y su prueba (T10), `aplicacion.ts` y `permisos.ts` (T18: clases de ruta y exención de `/interno/*`), y `errores.ts` (códigos de P5)
- `packages/config/src/base-de-datos.ts` (solo si se mueve algo compartido), `packages/correo/**` (cableado)
- `db/migraciones/0012_*.sql`, `db/migraciones/0013_*.sql` (P5b, D-P5-14), `db/migraciones/0014_*.sql` a `0016_*.sql` (P5c, sección 24), `db/roles.ts` (solo si hace falta algún tiempo)
- `eslint.config.js` (excepción de `pg` y regla de `set_config` y `app.sesion` para `apps/auth/src/datos/**`, y las reglas simétricas)
- `package.json` y `package-lock.json` (`engines`; `jose` solo si David)
- `pruebas/con-base/auth/`, `pruebas/sin-base/auth/`, `pruebas/con-base/apoyo/` (levantar `apps/auth`),
  `pruebas/con-base/apoyo/matriz-esperada.json`, `pruebas/con-base/factores-y-enlaces.prueba.ts` (se edita a propósito)
- `docs/adr/0008-autenticacion-propia.md` (notas fechadas), `docs/planes/cimientos-ola-1a-2026-12-10.md` (ajuste de P5),
  `docs/AMENAZAS.md`, `docs/LISTA-ARRANQUE.md`, `docs/tareas/CIMIENTOS-ACTIVA.md`

## 19. Lo que no se pudo verificar al escribir el plan y contradicciones de las fuentes

**No verificado** (se reporta como pendiente, no como hecho):
- No se corrió ninguna prueba, ni Docker, ni nada contra una base: el plan se escribió leyendo código y documentos.
- `crypto.argon2` con `memory = 47104`, `passes = 1`, `parallelism = 1` devuelve 32 bytes en Node 24.21.0 (comprobado
  aquí); falta medir tiempo y memoria en el servidor real y con 50 simultáneos.
- Cookie `__Host-` con `Secure` en `http://localhost`: Chrome y Firefox la aceptan por regla de localhost; **Safari no**,
  y no se probó. Si David usa Safari para «primero en local», habrá que ajustar el modo local.
- El reenvío de Next.js 16.5 y su efecto sobre la IP vienen de P2 (`docs/planes/cimientos-investigacion-better-auth.md`);
  no se volvió a probar.
- Verificación de tokens de Google, servidor de metadatos y número de saltos de confianza: solo en staging.
- Have I Been Pwned real: solo con puerto falso en las pruebas.
- Si la prueba de cobertura de RLS acepta una tabla global nueva sin listarla: no se leyó a fondo; se decide con ella en
  la mano al escribir 0014.
- Los datos de `jose` salen de `npm view` del 2026-12-13, sin auditoría.

**Contradicciones o huecos entre fuentes**
1. **Tope por origen** frente a «una contraseña correcta sí entra»: `docs/specs/SPEC-GENERAL.md:140` (GEN-033 (b)) y
   `docs/adr/0003-identidad.md:60` contra `docs/adr/0008-autenticacion-propia.md:258-267` (la reserva antes de verificar
   frena si cualquier contador no devuelve fila). D-P5-2.
2. **Elegir laboratorio por `/interno`**: `docs/adr/0008-autenticacion-propia.md:424` frente a la cookie compartida del
   mismo origen (`:62`, `:387`). D-P5-3.
3. **De qué lado vive la cola de reintentos**: `docs/planes/cimientos-p4-datos-api.md:103` y `:265` y
   `docs/AMENAZAS.md:26` no lo dicen. D-P5-1.
4. **Nombre de la columna del freno**: `docs/adr/0008-autenticacion-propia.md:259` (`proximo_permitido`) frente a
   `db/migraciones/0002_factores_y_enlaces.sql:53` (`espera_hasta`).
5. **Contraseña filtrada**: `docs/planes/cimientos-ola-1a-2026-12-10.md:278` y `docs/adr/0005-contrasenas-y-sesiones.md:52`
   dicen «en el siguiente inicio de sesión»; `docs/adr/0008-autenticacion-propia.md` (§12, ADR-0005) y su fila 6.2.12 dicen
   «en el siguiente cambio». Manda ADR-0008.
6. **«La única ruta»**: `docs/planes/cimientos-ola-1a-2026-12-10.md:301` frente a ADR-0008 §6 (siete). Manda ADR-0008.
7. **`labden_auth` sin privilegios sobre `intentos`**: la prueba de P3
   (`pruebas/con-base/factores-y-enlaces.prueba.ts:299-318`) lo exige; P5 la edita a propósito con 0012.
8. **Pantallas**: ADR-0008 §4 describe la página del enlace y `AGENTS.md` §2.12 pide diseño aprobado antes. D-P5-6.
9. **Nombre del laboratorio en la lista de palabras del contexto** (ADR-0008 §8): `labden_auth` no lee `laboratorios`; en la
   recuperación y el cambio de contraseña no hay un laboratorio al que referirse, y en la invitación sí, pero la función
   `aceptar_invitacion` no devuelve el nombre. Hueco: P5 aplica el resto de la lista y deja el nombre del laboratorio
   para cuando exista la fuente (decisión de David si quiere otra cosa; se anota aquí para que lo vea).

## 20. Riesgos y cómo se deshace

- **Es la parte más sensible del sistema** y la escribimos nosotros (ADR-0008, opción 1): la mitigación es la tabla ASVS
  como lista de pruebas, el rojo visto antes de cada código, los revisores y `auditor-fable` sobre el código.
- **Contraseñas: carga.** Un atacante sin cuenta puede llenar la cola de cálculo. La cola, su cupo por origen y el 503 sin
  tocar contadores lo acotan; el límite por dirección de la fila 5 es otra capa y llega con P7.
- **Enumeración por tiempo o por escritura:** la mitigación de T5 y T12 comprueba operaciones, no solo tiempos; aun así un
  canal lateral fino puede quedar. Se mide en la prueba 11 con tolerancia y se revisa en `revisor-seguridad`.
- **La bandeja guarda hashes de identificadores retirados:** `labden_respaldo` los lee. Un hash retirado no sirve para
  entrar; sí permitiría a quien lo tenga reproducirlo como aviso contra otra persona solo si tiene el token, no el hash.
- **El servicio con la purga detenido** deja crecer `sesiones` e `intentos`; el plan de despliegue fija la instancia mínima.
- **Una ráfaga de avisos legítimos** (muchos tokens retirados de una persona) cierra todo una vez y el resto no hace nada:
  idempotente.
- **Bandeja llenada a propósito:** quien tenga una cuenta propia puede generar tokens retirados y, si `apps/auth` está
  caído, llenar el tope de 10.000 y tapar un aviso real. Se mitiga con una fila por hash, el descarte registrado y la
  purga; no se elimina (`auditor-de-plan`).
- **Hash de relleno desfasado:** si se suben los parámetros de Argon2id y el relleno no, el tiempo delata cuentas
  inexistentes; la prueba 11 compara contra los parámetros vigentes (`auditor-fable`).
- **Sin CPU entre peticiones** (sección 12): la cola de GEN-042 puede quedar sin vaciar hasta la siguiente petición.
- **Deshacer:** cada parte es un PR revertible. Las migraciones fusionadas no se editan: se corrigen con una nueva. Mientras
  no haya datos reales, recrear la base desde cero es aceptable.
- **Costo:** ningún servicio pagado en este plan. Have I Been Pwned es gratuito; el balanceador es del carril D.

## 21. Registro de cambios de este plan

- 2026-12-13: versión inicial, para `auditor-de-plan` y `auditor-fable`.
- 2026-12-13: `auditor-de-plan` y `auditor-fable`, ronda 1: **APROBADO CON CONDICIONES**. Incorporadas en la sección 22
  (F1 a F9 y P1 a P6) y en T2, T4, T6, T8, T12b, T12c, T14, T18, sección 6, pruebas 7 a 10, 31, 37, 46 y 54 a 58, sección
  10 (puertas), 12, 15, 16, 17, 18 y 20.
- 2026-12-13: **aprobado por David** con D-P5-1 a D-P5-13 y sus condiciones: sección 15b (nueva, con T6b), T6 (rotar
  el secreto), sección 14 (memoria de la cola y su ajuste), pruebas 59 a 61 (nuevas), secciones 3, 5, 10, 16 y 17.
  Enmiendas fechadas en ADR-0008 y ADR-0005, dos filas en `docs/AMENAZAS.md`, una en
  `docs/DECISIONES-DISCREPANCIAS-SPEC.md` y la sección 11 del paquete de la revisión experta, en el mismo PR.
- 2026-12-13: ronda 1 de `revisor-spec` y `revisor-seguridad` sobre el PR del plan. Corregido: T6b reescrita (la
  espera ya no ocupa la cola de cálculo; el turno solo avanza si cabe en el retraso máximo y se deshace con la
  cuenta en espera; tope global de espera), números del agente separados de los de David (secciones 14 y 15b, ADR-0008,
  `docs/AMENAZAS.md`), pruebas 5, 7, 9, 10 y 59 a 61, T4 (`UV_THREADPOOL_SIZE` de N + 4 y techo de memoria), T6
  (largo y versión del secreto), secciones 3 (P5-0), 10, 12 y 15, y la fila de `docs/DECISIONES-DISCREPANCIAS-SPEC.md`.
- 2026-12-13: correcciones menores de la ronda 2 (sin ronda nueva): sección 10 (P5-0), sección 14 (cupo de espera),
  T4 y T6b (topes antes de confirmar, soltar el lugar, devolver solo la propia reserva, concurrencia de la instancia),
  sección 5 (`turno_hasta`), secciones 12 y pruebas 7 y 59; una frase de `docs/AMENAZAS.md`.
- 2026-12-15: **enmienda D-P5-14** (sección 23), pedida por David: ver la invitación antes de aceptar, con la migración
  0013 en P5b; la bandeja de P5c pasa a 0014 (secciones 3, 5, 8, 9, 10, 11, 17, 18 y 19). Va a `auditor-de-plan` y
  `auditor-fable` antes de programar esa parte.
- 2026-12-15: `auditor-de-plan` y `auditor-fable` sobre la enmienda: **APROBADO CON CONDICIONES** los dos. David la
  aprueba con esas condiciones y decide a) a d) y el riesgo de la condición 5 (sección 23). Incorporadas en 23.1 a
  23.5 y en las secciones 8, 10, 11 y 15b; filas en `docs/AMENAZAS.md`, nota en ADR-0008 y sección 11 del paquete de
  la revisión experta.
- 2026-12-15: ronda 1 de revisión del código de P5b. `auditor-fable` **RECHAZADO** por B1: una sesión que se renovaba
  a la vez sobrevivía al canje del enlace, al cambio de contraseña y a «salir de todos lados» (READ COMMITTED: el
  `DELETE … WHERE persona_id` no ve la fila que la otra transacción confirma después). Arreglo: **orden único de
  candados**, la fila de la cuenta antes que todo lo demás de la persona (`bloquearCuenta`, `bloquearCuentaDelToken`),
  en el apoyo de las rutas con cookie, el cierre por reutilización, «entrar» y canjear; pruebas B1 con dos conexiones,
  vistas fallar antes del arreglo. También: freno antes de la consulta de filtradas al aceptar (M1); con una invitación
  que no sirve no se intenta crear la cuenta (M2); un 503 de la cola al cambiar no cuenta contra la sesión
  (recomendación 4 de Fable); la prueba 32 compara con la regla de la base y no con 15 exacto.
- 2026-12-15: **enmienda de P5c** (sección 24), pedida por David tras fusionar P5b: correo de recuperación con
  «guardar primero y mandar después» (D-P5-15), purga de enlaces vencidos con su migración, prueba de dos conexiones
  del interbloqueo entre la purga y los borrados de sesiones, cola de `cambiar` después de revisar la sesión con
  medición de tiempos, y el orden único de candados en el paquete de la revisión experta. Secciones 3, 10, 13, 17 y
  18. Va a `auditor-de-plan` y `auditor-fable` antes de construir.
- 2026-12-15: `auditor-de-plan` (9 condiciones) y `auditor-fable` (4) sobre la enmienda: **APROBADO CON
  CONDICIONES** los dos. Incorporadas en 24.1 a 24.4 y 24.8. Falta la decisión de David sobre D-P5-15 y sobre la nota
  de ADR-0008 que pide 24.4.
- 2026-12-16: decisiones de David (sección 24): D-P5-15 opción A; excepción a ADR-0008 §3, punto 4, solo para
  cambiar, con nota fechada en el ADR y la condición de tiempos; retención de 24 h para enlaces; números de 24.1
  aceptados para medir. OK para push, PR y fusión de la enmienda.
- 2026-12-18: decisiones de David sobre el código de P5c: la excepción de 24.4 se queda (nota en 24.4, con el criterio
  de la próxima medición); el último intento sin cierre prevalece sobre 24.1 (nota en 24.5); «3 intentos
  (2 reintentos)» en 24.1; desvío de prueba primero aceptado solo para P5c (pruebas 45 a 48).

## 22. Condiciones de las auditorías (ronda 1)

`auditor-de-plan`: APROBADO CON CONDICIONES. `auditor-fable`: APROBADO CON CONDICIONES, «Modelo: Fable 5.2
(claude-fable-5-2)». Todo número o mecanismo nuevo de abajo es propuesta del agente.

| # | Condición | Quién | Dónde se cumple | Parte |
|---|---|---|---|---|
| F1 | Las decisiones abiertas se cierran antes del primer rojo de la parte que depende de ellas; D-P5-2 y D-P5-3 contradicen un ADR aceptado y detienen esa parte hasta nota fechada | Fable | Sección 10 (puertas), D-P5-2 y D-P5-3 | P5a, P5c |
| F2 | Aceptar una invitación no revela si un correo tiene cuenta (mismo trabajo y misma respuesta) | Fable | T14, prueba 37 | P5b |
| F3 | Pedir recuperación no espera al correo; prueba con puerto lento | Fable | T12b, prueba 31 | P5b |
| F4 | Renovar y elegir laboratorio no aceptan una fila retirada ni en la gracia (`FOR UPDATE`, `retirada_en IS NULL`) | Fable | T8, prueba 54, mutaciones, D-P5-13 | P5a |
| F5 | Las rutas con cookie detectan la reutilización fuera de la gracia, fuera del camino de la respuesta | Fable | T8, prueba 55 | P5a, P5b |
| F6 | La bandeja se escribe primero; la llamada HTTP es el camino rápido; la prueba 46 mata la API antes del primer reintento | Fable (y P2) | Sección 6, prueba 46 | P5c |
| F7 | Canjear y fijar la contraseña es una sola operación atómica; una contraseña rechazada no consume el enlace | Fable | T12c, prueba 57 | P5b |
| F8 | La reserva del freno trata `espera_hasta` nula | Fable | T6, prueba 9 | P5a |
| F9 | El tope de filas `pendiente` tiene respuesta definida; el de 10 por hora queda para P6 | Fable | T6, prueba 56 | P5a (P6) |
| Rec. Fable | CPU de Cloud Run; tope de la bandeja y quién purga; nada pesado dentro de transacciones con bloqueos; prueba 8 sobre el objeto de configuración; token de Google como no verificado; hash de relleno | Fable | Secciones 5, 6, 12 y 20; T4; prueba 8 | P5a, P5c |
| P1 | D-P5-2 se cierra antes de las pruebas 9 a 11; por omisión prevalece la SPEC; mecanismo de «retrasar y evaluar» | auditor-de-plan | Sección 10, D-P5-2, T6 | P5a |
| P2 | La opción A no sostenía la prueba 46: bandeja primero y ventana residual declarada | auditor-de-plan | Sección 6, prueba 46 | P5c |
| P3 | `/interno/*` choca con la antifalsificación común; registro de rutas de `apps/auth` | auditor-de-plan | T18, prueba 58, sección 18 | P5c |
| P4 | Recuperar la contraseña enumera por tiempo: escritura, correo y evento después de responder | auditor-de-plan | T12b, prueba 31 | P5b |
| P5 | `pg` no está en `apps/auth`: OK de David; ampliar la regla de `set_config` | auditor-de-plan | T2, D-P5-12, secciones 16 y 18 | P5a |
| P6 | Falta `pgaudit.log_parameter` en las guardas de arranque | auditor-de-plan | T2, prueba 7 | P5a |
| Rec. P | D-P5-11 (nombre del laboratorio); `UV_THREADPOOL_SIZE` en `dev`; token de Google; retención de 24 h; bandeja llena; puertas de P5b y P5c; revisión experta | auditor-de-plan | T2, T4, secciones 6, 10, 12, 15, 17 y 20 | P5a a P5c |

## 23. Enmienda del 2026-12-15: ver la invitación antes de aceptar (D-P5-14)

**Decisión de David (2026-12-15), literal en lo esencial:** «opción A. Función nueva que, con el hash del token,
devuelve solo el nombre del laboratorio si la invitación sigue sirviendo; misma respuesta y mismo trabajo para
cualquier causa de que no sirva; sin consultar cuentas; con el freno por origen». Pide escribir esta enmienda
(incluido el cambio de numeración), pasarla por `auditor-de-plan` y `auditor-fable` y traerle sus dictámenes antes de
programar esta parte. Lo demás de esta sección es **propuesta del agente**.

**Dictámenes (2026-12-15):** `auditor-de-plan`, **APROBADO CON CONDICIONES** (7); `auditor-fable`, **APROBADO CON
CONDICIONES** (6), «Modelo: Fable 5.2 (claude-fable-5-2)». Sus condiciones quedan en 23.5 y ya están en el texto de
23.1 a 23.4.

**Decisiones de David sobre los dictámenes (2026-12-15), literal en lo esencial:** «aprobada con las condiciones de las
dos auditorías. a) Acepto la diferencia de tiempo dentro de la base; anótala en AMENAZAS. b) Acepto que la función lea
la cuenta de quien invitó; corrige el texto. Agrega la prueba de que la respuesta es idéntica tenga o no cuenta el
correo invitado. c) Freno: sigue la SPEC (GEN-033). Cuenta solo cuando la invitación no sirve y baja el ritmo como en
"entrar"; la página trata un 429 o un error de red como "intenta de nuevo". d) La página consulta sola al abrir:
aceptado, con nota fechada en ADR-0008. La excepción es solo para ver; nada que cambie algo ocurre al cargar. Riesgo
de la condición 5 de Fable: aceptado; anótalo en AMENAZAS. Suma D-P5-14 al paquete de la revisión experta.»

**Por qué.** El guion 2 de pantallas muestra «Te invitaron a trabajar con {laboratorio}» antes de aceptar (P-PAN-11,
aceptada por David el 2026-12-14) y la variante «Esta invitación ya no sirve» al abrir (M-2.01). Hoy `labden_auth`
solo ejecuta `aceptar_invitacion(hash, persona)`, que exige persona y consume la invitación; no lee `invitaciones` ni
`laboratorios` (T14). Sin una fuente, la página no puede mostrar ninguna de las dos cosas.

### 23.1 Migración 0013 (aditiva, una por tema)
- `labden.ver_invitacion(p_token_hash bytea) RETURNS text`: `STABLE`, `SECURITY DEFINER`, dueña `labden_funciones`,
  `SET search_path = pg_catalog, pg_temp`, `LANGUAGE sql` (una sola sentencia), creada con el patrón de 0006
  (`GRANT CREATE` temporal, `SET LOCAL ROLE labden_funciones`, `RESET ROLE`, `REVOKE CREATE`). Lee con
  `clock_timestamp()`, la misma hora que usa `aceptar_invitacion`; no toma `FOR UPDATE` (ver no reserva) y la prueba
  64 comprueba en el catálogo que es `STABLE` y que su cuerpo no bloquea filas. Devuelve el **nombre del laboratorio**
  si la invitación con ese hash sirve, y `NULL` en cualquier otro caso. Nada más: ni correo, ni tipo, ni roles, ni
  quién invitó, ni vencimiento.
- **«Sirve»** = las condiciones de `aceptar_invitacion` (0006) que **no dependen de la persona**: fila con ese hash y
  `estado = 'pendiente'`; `vence > clock_timestamp()`; todos los roles propuestos siguen existiendo en ese
  laboratorio; y, si `origen = 'titular'`, quien invitó conserva el permiso que la daba (`administrar_accesos` para
  personal, `gestionar_clientes_portal` para portal) y todos los permisos de los roles que propuso, con
  `permisos_de_relacion`. Las condiciones que dependen de la persona (cuenta activa, mismo correo, no operador, sin
  relación previa) **no se miran** al ver: no hay persona. Si al aceptar falla una de esas, la respuesta es la de
  siempre (M-2.03, «la misma en todos los casos»).
- **Paridad exacta con `aceptar_invitacion`** (`auditor-de-plan` 2): el invitador se comprueba **llamando a la misma
  `permisos_de_relacion`**, no copiando su lógica; los roles, con el mismo `NOT EXISTS`; la fila, con `EXISTS` y
  `LIMIT 1` en lugar de una subconsulta escalar, porque el índice de `token_hash` no es único entre laboratorios (A9).
  Dos invitaciones pendientes con el mismo hash no ocurren (256 bits del servidor); si ocurrieran, ver toma una, igual
  que el `SELECT … INTO` de aceptar. **Caso anotado:** una invitación del operador con `otorga_protegido` para un
  correo equivalente al de rescate sirve al ver y falla al aceptar con 23514 (el disparador de `permiso_protegido`,
  LAB-013 b); es una condición que depende de la persona y del dato de rescate, no de la invitación, y el servicio
  responde a ese 23514 igual que a cualquier invitación que no sirve.
- **Mismo trabajo en el servicio, no dentro de la sentencia** (`auditor-fable` 1; **aceptado por David el
  2026-12-15**, fila en `docs/AMENAZAS.md`): una sola sentencia con el hash como único dato; no lanza excepción, no
  escribe, no bloquea. Para un token inexistente, usado, vencido, revocado, reemplazado o con el invitador sin permiso,
  el servicio hace lo mismo (una llamada, sin Argon2id) y responde lo mismo; la prueba 65 compara el número de
  sentencias en todas las causas **y** en el caso que sirve. Dentro de la sentencia, un hash sin fila termina antes que
  una invitación que hay que revisar contra los permisos del invitador. Esa diferencia solo la puede medir quien ya
  tiene el token (256 bits) y lo más que revela es la causa por la que su propio enlace no sirve («usada o revocada»
  frente a «quien invitó ya no tiene permiso»).
- **Ninguna cuenta de la persona invitada** (corregido; `auditor-de-plan` 1 y `auditor-fable` 2; **aceptado por David
  el 2026-12-15**): la función nunca lee la cuenta, la credencial ni las relaciones de quien acepta, ni busca el correo
  invitado en `cuentas`. Para el invitador sí lee lo que lee `aceptar_invitacion`: `permisos_de_relacion` consulta su
  relación y sus roles, y `protegido_vigente` hace `JOIN` con **su** cuenta (`protegido_suspendido_en`). Es necesario
  para que ver y aceptar digan lo mismo. Lo comprueban dos pruebas: la 64 lee el cuerpo de la función en el catálogo
  (no nombra `cuentas`, `credenciales` ni `operadores` directamente), y la 62 prueba el comportamiento: **la respuesta
  es idéntica** si el correo invitado no tiene cuenta, la tiene, es de un operador o ya tiene relación con ese
  laboratorio.
- **Permisos:** `REVOKE EXECUTE ... FROM PUBLIC`; `GRANT EXECUTE` **solo** a `labden_auth`. `labden_funciones` ya
  tiene `SELECT` con política sobre `invitaciones`, `laboratorios`, `roles` y lo que usa `permisos_de_relacion`; si
  falta alguno, se agrega en 0013 y se declara en la evidencia de BD. `labden_app` no gana nada. Amplía la lista
  cerrada de funciones de `labden_auth` (ADR-0008 §12): nota fechada en ADR-0008, como D-P5-3. La función entra en
  `pruebas/con-base/apoyo/matriz-esperada.json` (`ejecutan`: solo `labden_auth`) y la evidencia de BD de 0013 va en el
  PR de P5b con el patrón de 0006 (`auditor-de-plan` 3).
- Ningún dato de ejemplo. Aplica desde cero por los dos caminos, como toda migración (la prueba 52 es de la bandeja de
  P5c y no aplica aquí; `auditor-de-plan` 3).

### 23.2 Ruta del servicio
- `POST /auth/invitacion/ver` en `apps/auth`, con `{ token }` en el cuerpo: el token viaja en el **fragmento** del
  enlace (`…/auth/invitacion#<token>`, como los enlaces de T12) y la página lo envía por POST; nunca va en una URL,
  registro ni respuesta. Antifalsificación de las rutas sin sesión (la misma que entrar).
- **Validación** (`auditor-de-plan` 4): el token normal es base64url de 32 bytes, **43 caracteres** (T8). El esquema
  acepta un texto de hasta **256 caracteres**; uno de 0 a 256 con forma inválida **también** se calcula (`sha256`) y
  se consulta, para que la ruta haga lo mismo con cualquier token en ese rango. Fuera de eso (cuerpo sin `token`, que
  no es JSON, `token` que no es texto o de más de 256) responde `400 ENTRADA_INVALIDA` sin consultar; esos casos no
  dependen de ninguna invitación y no revelan nada. El tope de 16 KiB del cuerpo sigue igual (T4).
- **Respuesta:** `200 { laboratorio: <nombre> }` si sirve; si no, el error común
  `{ error: { codigo: 'INVITACION_INVALIDA', mensaje } }` (el mismo código de T11, `auditor-fable`) con un solo status
  (404) para toda causa. El 200 trae **solo** `laboratorio`. `Cache-Control:
  no-store` y `Referrer-Policy: no-referrer` (prueba 39).
- **Freno por origen, como manda la SPEC** (GEN-033 b; **David, 2026-12-15**, `auditor-fable` 3 y `auditor-de-plan`
  5): acción propia `ver_invitacion` en `labden.intentos`, separada de `invitacion` (aceptar), de `entrar` y de las
  demás; `freno.repositorio.ts` deja de fijar la acción en `entrar` y la recibe. Cuenta **solo cuando la invitación no
  sirve**: la petición reserva el intento en la misma transacción de T6 y, si la invitación sirve, lo **devuelve**
  (resta 1, sin reiniciar el contador, para que un token bueno no borre los fallos de la dirección). Con los mismos
  números de partida de T6 y T6b (60 fallos en 15 minutos), pasado el tope **baja el ritmo como en «entrar»**: turno
  de 2 s con retraso máximo de 10 s, cupo de 5 en espera por dirección y tope global de 200 por instancia; sin turno,
  `429 DEMASIADOS_INTENTOS` con `Retry-After`, y con el tope global lleno, `503` con `Retry-After`. Nunca se le cierra
  la puerta a una dirección. **Sin freno por cuenta**: no hay cuenta. Lo que se acepta es lo de T6b: en una oficina
  con una sola dirección, quien ataque desde ahí hace que las demás personas reciban un «intenta de nuevo» temporal.
- **La página consulta sola al abrir** (**David, 2026-12-15**; excepción a ADR-0008 §4 con nota fechada en el ADR;
  `auditor-fable` 4): para mostrar el nombre antes de «Continuar», la página manda este POST al cargar, **sin**
  esperar a que se pulse un botón. La excepción es **solo para ver**: ver no consume, no escribe más que el freno y no
  cambia ninguna invitación, cuenta ni sesión; aceptar, canjear y todo lo demás que cambia algo sigue saliendo solo al
  pulsar el botón. Un escáner de correo que abra la página gasta cupo del freno desde **su** dirección, no desde la de
  la persona.
- **La página distingue «no sirve» de «no se pudo saber»** (`auditor-de-plan` 5): solo el 404 `INVITACION_INVALIDA`
  muestra M-2.01 («Esta invitación ya no sirve»); un 429, un 503, un error de red o cualquier otro status muestran
  «intenta de nuevo» y dejan el enlace intacto. Lo prueba la 65 (la ruta) y la parte de pantalla queda para P10.
- **No consume, no registra en la bitácora ni en los eventos de la cuenta** (no hay persona); el registro técnico
  solo dice la ruta y el status, nunca el token ni el nombre del laboratorio.
- **La sesión no cambia nada:** con o sin cookie, la ruta responde igual y no lee la sesión (prueba 65).
- **D-P5-11 no cambia** (`auditor-de-plan` 7): aceptar (T14) no llama a ver ni usa su resultado, y ver no participa en
  la revisión de las contraseñas filtradas (GEN-034).

### 23.3 Pruebas nuevas (prueba primero)
| # | Qué garantiza | Requisito | Dónde |
|---|---|---|---|
| 62 | `ver_invitacion` devuelve el nombre de una invitación pendiente y vigente, y `NULL` para inexistente, usada, vencida, revocada, reemplazada, con un rol propuesto borrado y con el invitador titular sin el permiso; no cambia la fila (sigue `pendiente`, el mismo `aceptar_invitacion` la acepta después). **Dos laboratorios:** con invitaciones en A y en B, el hash de A nunca devuelve el nombre de B. **Sin cuentas de la persona:** la respuesta es idéntica si el correo invitado no tiene cuenta, la tiene, es de un operador o ya tiene relación con ese laboratorio | P-PAN-11, M-2.01; GEN-031; GEN-002 | cb |
| 63 | **Paridad**, caso por caso: para cada causa que no depende de la persona, `ver_invitacion` da `NULL` si y solo si `aceptar_invitacion` con la persona correcta rechaza. Causas enumeradas: inexistente, usada, vencida, revocada, reemplazada, un rol propuesto borrado, y del invitador titular: relación suspendida, relación dada de baja, protegido suspendido (`protegido_suspendido_en`), personal sin `administrar_accesos`, portal sin `gestionar_clientes_portal`, un rol propuesto que ganó un permiso que el invitador no tiene; y el origen operador (sin invitador, sirve). La prueba cubre las condiciones de hoy; una condición futura la tiene que agregar quien enmiende las funciones (23.4) | D-P5-14 | cb |
| 64 | Permisos y catálogo: solo `labden_auth` la ejecuta (ni `labden_app` ni `PUBLIC`); `SECURITY DEFINER` con `search_path` fijo; `STABLE`; su cuerpo no nombra `cuentas`, `credenciales` ni `operadores` y no lleva `FOR UPDATE`; la fila de la matriz esperada | A9, A10; D-P5-14 | cb |
| 65 | La ruta: misma respuesta (status, cuerpo y cabeceras) y mismo número de sentencias para inexistente, usada, vencida, revocada y token con forma inválida, y el mismo número de sentencias en el caso que sirve; el 200 trae solo `laboratorio`; con y sin cookie, lo mismo; el token no aparece en ningún registro; solo las que no sirven gastan el freno por origen de `ver_invitacion` (no el de `invitacion` ni el de `entrar`), y una que sirve no reinicia los fallos; pasado el tope, el turno baja el ritmo y sin turno responde 429 con `Retry-After`; cuerpo sin token o de más de 256 caracteres, 400 sin consultar | D-P5-14; GEN-033 (b) | cb |

Mutaciones nuevas: quitar la condición de vencimiento; quitar la del invitador; quitar la de los roles; quitar un
permiso de la comparación del invitador; devolver el nombre aunque esté usada; marcarla `VOLATILE` o agregarle
`FOR UPDATE`; dar `EXECUTE` a `labden_app` o a `PUBLIC`; contar en el freno también las que sirven; reiniciar el
contador con una que sirve; salir antes con un token mal formado.

### 23.4 Riesgos y cómo se deshace
- **El nombre del laboratorio lo ve quien tenga el enlace**, también si la persona lo reenvía. Es lo que pide P-PAN-11;
  el nombre ya va en el correo de la invitación (guion 7).
- **Divergencia entre ver y aceptar** si una de las dos funciones cambia: la prueba 63 detecta las condiciones de hoy,
  no las futuras (`auditor-fable`). Regla: una enmienda futura a `aceptar_invitacion` cambia las dos en la misma
  migración y agrega su causa a la 63.
- **Ver y aceptar juntos revelan que el correo ya tiene cuenta** (`auditor-fable` 5; **riesgo aceptado por David el
  2026-12-15**, fila en `docs/AMENAZAS.md`): si ver responde 200 y crear la cuenta con el correo invitado da M-2.03,
  quien tiene el enlace sabe que ese correo ya tiene cuenta; antes quedaba la duda entre eso y una invitación que dejó
  de servir. Toca P-PAN-10 y F2. El daño añadido es pequeño: quien tiene el enlace ya controla esa invitación, y la
  respuesta de aceptar no cambia.
- **Diferencia de tiempo dentro de la base** (aceptada por David, 23.1 y `docs/AMENAZAS.md`).
- **Un escáner de correo gasta cupo** del freno de su propia dirección al abrir la página (23.2).
- **Deshacer:** 0013 no se edita una vez fusionada; se quita con una migración nueva que revoque y borre la función.
  Sin la función, la página vuelve al texto genérico y sabe si sirve solo al aceptar.
- **Revisión experta:** D-P5-14 entra en el paquete de `docs/planes/revision-experta-postgres.md` §11 (David,
  2026-12-15).
- **Numeración:** la bandeja de P5c pasa de 0013 a 0014. Ninguna de las dos está fusionada, así que renumerar está
  permitido (`AGENTS.md` §4). ADR-0008 citaba «migración 0013» para la bandeja: nota fechada en ADR-0008.

### 23.5 Condiciones de las auditorías de D-P5-14 (2026-12-15)

| # | Condición | Quién | Dónde queda |
|---|---|---|---|
| 1 | «Sin cuentas» era inexacto: `protegido_vigente` lee la cuenta del invitador; caso del protegido suspendido | auditor-de-plan 1; auditor-fable 2 | 23.1; pruebas 62 y 63 |
| 2 | Paridad exacta: `permisos_de_relacion`, `NOT EXISTS`, `EXISTS`/`LIMIT 1`; causas enumeradas; caso 23514 | auditor-de-plan 2 | 23.1; prueba 63 |
| 3 | La prueba 52 no aplica; matriz esperada y evidencia de BD de 0013 con el patrón de 0006 | auditor-de-plan 3 | 23.1; sección 9 |
| 4 | Largo máximo del token, por encima del tope y cuerpo sin token | auditor-de-plan 4 | 23.2; prueba 65 |
| 5 | Freno frente a T6 y T6b; la página trata 429, 503 y red como «intenta de nuevo» | auditor-de-plan 5; auditor-fable 3 | 23.2 (David: GEN-033); prueba 65 |
| 6 | Pruebas 62 a 65 en las secciones 8, 10 y 11; mutaciones de roles, permisos, `VOLATILE`/`FOR UPDATE` y `PUBLIC` | auditor-de-plan 6; auditor-fable 6 | 23.3; secciones 8, 10 y 11 |
| 7 | D-P5-11 no cambia | auditor-de-plan 7 | 23.2 |
| 8 | «Mismo trabajo» no es literal dentro de la sentencia; la 65 compara también el caso que sirve | auditor-fable 1 | 23.1 (David lo acepta); `docs/AMENAZAS.md` |
| 9 | El POST al cargar contradice ADR-0008 §4 | auditor-fable 4 | 23.2 (David lo acepta); nota en ADR-0008 |
| 10 | Ver y aceptar revelan que el correo tiene cuenta | auditor-fable 5 | 23.4 (David lo acepta); `docs/AMENAZAS.md` |
| Rec. | Código `INVITACION_INVALIDA`; hora de la base; `LIMIT 1`; la 63 no cubre condiciones futuras; caso 23514; la tabla de 15b; paquete de la revisión experta | auditor-fable | 23.1 a 23.4; sección 15b |

## 24. Enmienda del 2026-12-15: lo que P5c suma tras P5b

**Decisiones de David (2026-12-15), literal en lo esencial.** El número es el de su mensaje; las citas «decisión N
de David» de esta sección lo usan:
- (3) «Correo de recuperación dentro de la transacción: aceptada por ahora. El cambio a "guardar primero y mandar
  después" se hace en P5c, con el mismo mecanismo de la bandeja; no queda para "antes de conectar un proveedor".»
- (3) «Lugar en la cola antes de revisar la sesión al cambiar la contraseña: aceptada por ahora. Corrígelo en P5c si no
  cambia los tiempos de respuesta; si los cambia, dímelo.»
- (5) «Purga de enlaces vencidos: en P5c, con su migración.»
- (6) «La sospecha de interbloqueo entre la purga y los borrados de sesiones no se queda en nota: en P5c compruébala con
  una prueba de dos conexiones y, si existe, corrígela.»
- (4) «Suma el orden de bloqueo al paquete de la revisión experta.»
- (3) «Sin proveedor de correo fuera de local no sale ningún correo: aceptada.»

**Decisiones de David (2026-12-16), sobre los dictámenes de esta enmienda:**
- 24.4: excepción a ADR-0008 §3, punto 4, **solo para cambiar la contraseña**: se revisa la sesión antes de tomar
  lugar en la cola; si la respuesta es 503, se devuelven completos el contador y la espera de la sesión. Nota fechada
  en ADR-0008 (2026-12-16). Se mide antes y después con el criterio de 24.4; si los tiempos cambian, no se aplica y se
  le llevan las cifras.
- D-P5-15: **opción A**. La base guarda solo el pedido y el enlace se crea al mandar.
- 24.2: los enlaces vencidos hace más de 24 h se borran, igual que las sesiones.
- Números de 24.1 (3 intentos (2 reintentos) cada 5 min; redacción corregida por David el 2026-12-18, 5 envíos a la vez, vaciado cada 5 s, tope de 10.000 pedidos, plazo de
  30 s por envío): **propuesta del agente aceptada para medir**, no valores finales.
- OK para push, PR y fusión de esta enmienda, con el CI en verde y leído.

Pide escribir esta enmienda, pasarla por `auditor-de-plan` y `auditor-fable` y traerle los dictámenes antes de
construir. **Todo lo demás de esta sección es propuesta del agente**, incluidos los números (sección 14 aparte). Las
deudas de la sección 13 que esta enmienda cierra quedan marcadas allí con «pasa a P5c, sección 24».

**Qué no cambia.** GEN-042, la ruta interna, la identidad, la bandeja de avisos (0014) y las pruebas 42 a 53, 58 y 61
siguen como están. El orden único de candados de P5b (sección 21, B1) es la regla que todo lo nuevo respeta: **la fila
de la cuenta antes que todo lo demás de la persona**.

### 24.1 Correo de recuperación: guardar primero y mandar después (T12b)

**Hoy (P5b).** Después de responder, una transacción bloquea la cuenta (`tomarCuentaActiva`, `FOR UPDATE`), emite el
enlace, anota `recuperacion_pedida` y **manda el correo dentro de la misma transacción**, con tope de 8 s. Si el correo
no sale, se deshace todo: no queda enlace ni evento (prueba 40). Mientras sale, la cuenta queda bloqueada; con el orden
único de candados, entrar, renovar, salir y cambiar de esa persona lo esperan, y con un proveedor que tarde más que el
`lock_timeout` de 5 s responden 500.

**D-P5-15: opción A (David, 2026-12-16).** «El mismo mecanismo de la bandeja» de D-P5-1: una fila durable que
se escribe primero, un camino rápido que la atiende enseguida y un vaciado periódico que la reintenta.

- **Opción A (elegida por David, 2026-12-16): la bandeja no guarda el token; el enlace se emite al mandar.**
  1. **Pedido** (después de responder, como hoy; T12b no cambia). Una transacción corta: bloquea la cuenta, comprueba
     el tope de un correo cada 5 minutos y escribe una fila en `labden.correos_de_cuenta` (`tipo = 'recuperacion'`,
     `estado = 'pendiente'`). Sin enlace, sin correo y sin evento todavía.
  2. **Envío.** Lo hace el camino rápido (el mismo trabajo `fuera`, justo después de confirmar el pedido) o el vaciado
     periódico. Va en dos transacciones cortas y el correo sale entre las dos, **sin ninguna transacción abierta**:
     - **Tomar.** Bloquea la cuenta con `SKIP LOCKED`: si una petición de la persona la tiene, se salta y se
       reintenta en la siguiente vuelta. Después bloquea la fila de la bandeja; si sigue `pendiente` y le toca, pasa a
       `tomada` con un plazo (`tomada_hasta`). Emite el enlace con `emitirRecuperacion`, que invalida los anteriores
       sin usar, y lee el correo actual de la cuenta. El token queda solo en la memoria del proceso.
     - **Mandar**, con el tope de 8 s de hoy.
     - **Cerrar.** Bloquea la cuenta y luego la fila. Si salió, la marca `enviada` y anota `recuperacion_pedida`. Si
       no salió, marca usado el enlace de ese intento y devuelve la fila a `pendiente` con su próximo intento; en el
       último intento la deja `fallida`. Esto mantiene lo de la prueba 40: **si el correo no sale, no queda enlace que
       sirva ni evento**.
  3. **Muerte del proceso** entre tomar y cerrar: al vencer `tomada_hasta`, otra vuelta la toma. Su `emitirRecuperacion`
     invalida el enlace del intento muerto, que nunca salió del proceso.
  3b. **Plazos y cierre** (auditor-fable 3, auditor-de-plan 7):
     - `tomada_hasta` dura más que el envío más el cierre: 8 s de tope del correo, más 5 s de `lock_timeout`, más un
       margen. Valor de partida: 30 s.
     - «Cerrar» solo actúa sobre su propia toma: `WHERE estado = 'tomada' AND intentos = <el que tomó>`. Un cierre
       tardío no pisa una toma posterior.
     - Si el cierre falla después de un envío exitoso (`55P03` o un corte de la base), se reintenta una vez. Si
       vuelve a fallar, la fila se retoma al vencer el plazo y sale un segundo correo, que deja sin servir el enlace
       del primero (24.6).
     - El vaciado elige sus candidatas **sin bloquear** la fila de la bandeja: la bloquea solo después de la cuenta.
     - Toma solo tantas filas como lugares libres queden de los 5 en vuelo: tomar 50 y mandar 5 emitiría enlaces
       que nadie manda.
     - Con la cuenta inactiva (`AND activa` sin fila, que no es lo mismo que ocupada), la fila termina en `fallida`
       y no se reintenta.
     - El pedido inserta con `ON CONFLICT DO NOTHING` sobre el índice único parcial.
  4. **Un solo envío por intento.** El paso «tomar» es el único que pasa una fila a `tomada`, y lo hace con la fila
     bloqueada. El camino rápido y dos instancias del vaciado no mandan el mismo intento dos veces.
  5. **Un correo cada 5 minutos por cuenta, como hoy.** Un índice único parcial deja **una sola fila viva**
     (`pendiente` o `tomada`) por cuenta y tipo, y el pedido sigue comprobando `recuperacionReciente`. Los reintentos
     van espaciados **5 minutos**, así que caben 3 intentos (2 reintentos) dentro de los 15 minutos de vigencia (números de partida; redacción
     confirmada por David el 2026-12-18).
     Pasados los 15 minutos desde el pedido, la fila queda `fallida` sin intentarlo más: un enlace nuevo ya no sirve
     para ese pedido.
  6. **Envíos en vuelo acotados.** Como máximo 5 a la vez por instancia; el resto espera la siguiente vuelta. El
     vaciado corre cada 5 s, en lotes de 50, con un candado consultivo propio para no repetirse entre instancias.
  7. **Sin proveedor fuera de local** (David, 2026-12-15: no sale ningún correo). El puerto lo declara
     (`disponible: false`; el campo es opcional y vale `true` si falta, para no romper a los demás puertos) y el
     pedido **no escribe fila**: no se emite enlace ni evento y no se ocupa la bandeja.
     Queda un registro técnico sin datos, como hoy.
  8. **Tope de la bandeja:** 10.000 filas vivas, como la de avisos. Pasado el tope, el pedido no escribe la fila y
     registra el descarte sin datos.
  9. **Cloud Run asigna CPU solo durante peticiones** (sección 6). El camino rápido corre en la misma petición
     (después de responder, mientras dure la CPU) y el vaciado depende del plan de despliegue. Aquí no se afirma que
     el reintento sea inmediato en la nube. La ruta para que Cloud Scheduler lo dispare es la fila 34 de la lista de
     pendientes de los carriles: decide David y no entra aquí.
- **Opción B: la bandeja guarda el token cifrado** (con una llave nueva del servicio) y el envío lo descifra. Es más
  simple al reintentar (el mismo enlace), pero guarda en la base un secreto vivo durante 15 minutos y suma una llave y
  su rotación. Descartada (David eligió A, 2026-12-16).

**Lo que cambia para quien usa.** Si un intento venció por tiempo, pero el proveedor sí lo entregó tarde, el
reintento emite un enlace nuevo y el del primer correo deja de servir. La persona usa el más reciente o pide otro.
Se declara en 24.6.

**NOT-011 y NOT-013.** La fila guarda un estado del envío sin contenido (pendiente, tomada, enviada, fallida) y se
escribe en la misma transacción que el pedido. **No se declara cumplido NOT-011**: el estado de cada envío es del
módulo NOT (David, 2026-12-15, sección 13). La tabla es técnica de `apps/auth` y NOT puede reemplazarla. El choque de
NOT-013 sigue en la lista de pendientes de los carriles.

**Migración (siguiente número libre al crearla: 0015 si 0014 es la de avisos).** Va aditiva y sola en su tema.
- Tabla `labden.correos_de_cuenta`:
  - columnas: `id uuid` como llave, `cuenta_id` (referencia a `cuentas`), `tipo` (con `CHECK` de solo
    `'recuperacion'`), `estado` (con `CHECK`), `intentos smallint`, `proximo_en`, `tomada_hasta` y `terminada_en`;
  - `creado_en` con `DEFAULT clock_timestamp()`: lo pone la base y `labden_auth` no lo escribe;
  - el índice único parcial del punto 5;
  - índices parciales para el vaciado y la purga: `(proximo_en) WHERE estado = 'pendiente'`,
    `(tomada_hasta) WHERE estado = 'tomada'` y `(terminada_en) WHERE terminada_en IS NOT NULL` (revisor-seguridad 3);
  - **sin token, sin destinatario y sin texto**.
- Es global, sin `laboratorio_id`. Nace con `ENABLE` y `FORCE ROW LEVEL SECURITY`, con una política
  `FOR ALL TO labden_auth USING (true) WITH CHECK (true)` (cubre también `DELETE`: con `FORCE`, una política que no lo
  cubra haría que la purga borre 0 filas sin error; revisor-seguridad 4) y la de lectura del respaldo (`respaldo_lee`, como en 0003). La decisión queda fijada aquí, no al
  escribirla (auditor-de-plan 8). Lleva su fila en `pruebas/con-base/apoyo/matriz-esperada.json`.
- `REVOKE ALL … FROM PUBLIC`. `labden_auth` recibe:
  - `SELECT`;
  - `INSERT (cuenta_id, tipo)`;
  - `UPDATE (estado, intentos, proximo_en, tomada_hasta, terminada_en)`;
  - `DELETE`, para purgar las terminadas pasadas 24 h.
  `labden_app` no recibe nada. `labden_respaldo` recibe `SELECT`, como el resto de las tablas globales (ADR-0002,
  pieza 7; auditor-fable 4).
- Sin funciones nuevas. Si al escribirla hace falta alguna, va `SECURITY INVOKER` con `search_path` fijo (`AGENTS.md`
  §4).

### 24.2 Purga de enlaces vencidos (revisor-seguridad M4)

**Migración (siguiente número libre al crearla; 0016 en el orden de arriba).** Va aditiva.
- `GRANT DELETE ON labden.enlaces TO labden_auth` y nada más. Hoy `labden_auth` tiene `SELECT`, `INSERT` y `UPDATE`
  por columna (0002).
- Un índice sobre `vence`, en la misma migración: la primera purga carga todo el historial y una medición con
  10.000 filas no lo representa (revisor-seguridad 3). El PR pega el `EXPLAIN ANALYZE` del lote.
- **Ningún otro privilegio.** La prueba de permisos por columna de P3 (`factores-y-enlaces.prueba.ts`) y la fila de
  `enlaces` en `matriz-esperada.json` se editan a propósito para sumar solo ese `DELETE`.

**Qué borra.** Los enlaces de **cualquier tipo** cuyo `vence` pasó hace más de 24 h, usados o no. Es la misma
retención de las sesiones (D-P5-9); David la extendió a los enlaces el 2026-12-16.

Lo vigente y lo vencido hace menos de 24 h no se toca, por dos razones:
- `recuperacionReciente` mira `creado_en` de los últimos 5 minutos;
- `instalar_primer_operador` (0010) marca usados los abiertos.

Ninguna tabla referencia a `enlaces`, así que borrar no arrastra nada. Borrar una fila que referencia a `cuentas` no
bloquea la cuenta. Ningún disparador corre al borrar: el de `enlaces` es `BEFORE UPDATE`.

**Dónde.** En la purga que ya existe (`purgarVencidos`): un tercer lote, con el mismo candado consultivo y el mismo
tamaño de 500. Cada lote es una sentencia aparte, fuera de transacción. También se purgan las filas terminadas de
`correos_de_cuenta` con más de 24 h.

### 24.3 Interbloqueo entre la purga y los borrados de sesiones: prueba primero

**La sospecha** (revisor-seguridad y auditor-fable, ronda 2 de P5b; lectura del agente sobre 0003, por confirmar con
la prueba). La purga borra sesiones sin bloquear antes la cuenta. Hay dos caminos en los que, después de tomar la fila
de la sesión, termina tomando algo de la misma persona en el orden inverso al de todas las demás transacciones
(cuenta → sesiones):
- **(a) Acompañamiento.** Borrar una sesión de acompañamiento no retirada hace que el disparador `registrar_sesion`
  escriba `acompanamiento_fin` en la bitácora. La llave foránea `autor_persona_id → cuentas` toma `FOR KEY SHARE`
  sobre la cuenta, y eso choca con el `FOR UPDATE` de `bloquearCuenta`.
- **(b) Cadena de renovación.** `sesiones.renovada_de` tiene `ON DELETE SET NULL`. Borrar una sesión vieja actualiza
  la que nació de ella, así que la purga bloquea otra fila de la persona. En P5 la hija copia el `vence` de la madre
  (`insertarRenovacion`) y también está vencida; una madre vencida con hija viva no sale de `apps/auth` en P5 (sí en
  P6, de `pendiente` a pasado), y la prueba la arma bajando el `vence` a mano y lo dice.
- **(d) Dos borrados por lote** (auditor-de-plan 3; alcanzable hoy, auditor-fable 2): una persona con dos filas de la
  misma cadena vencidas hace más de 24 h pulsa «salir» con la cookie vieja (`salir` no exige sesión activa); la
  petición toma la cuenta y su fila, la purga toma la otra y espera la presentada, y `borrarCadena` espera a la purga.
  Lo mismo con «salir de todos lados» o canjear (`DELETE … WHERE persona_id`) contra el lote de la purga. Si otra transacción ya
  tiene la cuenta y esa fila, y después intenta borrar la vieja («salir de todos lados» o canjear), cada una espera a
  la otra.

Lo esperado es `40P01` (interbloqueo), o `55P03` por el `lock_timeout` de 5 s. Hoy los dos responden 500.

**Prueba 74 (prueba primero, dos conexiones, contra el código actual).** Se escriben los casos (a), (b) y (d) con pausas
controladas: una conexión toma la cuenta y la sesión viva, la otra corre el lote de la purga, y la primera borra las
sesiones de la persona. Para el caso (a), la fila de acompañamiento se crea con la fixture de base: hoy `apps/auth`
no crea acompañamientos.
- **Si falla** (aparece `40P01` o `55P03`): es el rojo, se guarda en `test-results/rojos/` y se corrige así. La purga
  respeta el orden único de candados: por cada lote, **en una sola sentencia (un CTE) o una transacción corta**, primero
  elige el lote con un `JOIN` a `cuentas … FOR NO KEY UPDATE OF c SKIP LOCKED LIMIT 500`, así que las cuentas
  ocupadas no entran en el lote ni ocupan cupo, y después borra **solo las sesiones de ese lote**, con su predicado de
  vencimiento intacto (nunca `WHERE persona_id`). `FOR NO KEY UPDATE` choca con el `FOR UPDATE` de `bloquearCuenta`,
  pero no con el `FOR KEY SHARE` de las llaves foráneas: no frena las escrituras de bitácora de `labden_app`
  (revisor-seguridad 2). La prueba 74 suma un lote lleno de una sola cuenta ocupada, que debe avanzar. Si el bloqueo y el
  borrado fueran dos sentencias en autocommit, el candado se soltaría entre las dos (auditor-fable 1, auditor-de-plan 1).
  `hastaVaciar` deja de salir con «borradas < lote»: cuenta las filas **seleccionadas**, para que una cuenta saltada no
  corte la vuelta (auditor-de-plan 2). Así nunca espera a una petición: las
  cuentas ocupadas se saltan y se purgan en la vuelta siguiente. La prueba también comprueba que lo saltado se purga
  después y que el lote sigue acotado a 500.
- **Si pasa en verde con el código actual:** la sospecha no se confirma. La prueba se queda como guardia, junto con la
  mutación que quita `SKIP LOCKED` si llegó a ponerse. Se le reporta a David con la explicación de por qué no se dio.
  El caso (a) se repite en P6, cuando `apps/auth` cree acompañamientos de verdad.
- **Caso (c), enlaces:** la purga de enlaces contra recuperar (marca usados los abiertos con la cuenta tomada) y
  contra canjear (cuenta → enlaces). Para que «no se interbloquea» sea cierto por construcción y no solo una lectura,
  el lote de enlaces y el de la bandeja eligen sus filas con `SELECT … FOR UPDATE SKIP LOCKED` en la subconsulta
  (auditor-de-plan 4). La prueba deja fijada la espera, no demuestra la ausencia de ciclo.

### 24.4 Cambiar la contraseña: la cola después de revisar la sesión

**Hoy (P5b, recomendación 4 de Fable).** `cambiar` toma su lugar en la cola **antes** de revisar la sesión, para que
un 503 por falta de lugar no cuente contra el contador de la sesión. Lo malo es que una cookie inventada ocupa unos
milisegundos un lugar de su propia dirección.

**Aceptado por David (2026-12-16): como el despertar de T6b** (no como «entrar», que toma la cola primero; auditor-de-plan 5). Primero la transacción que revisa la sesión y reserva el contador:
- la cookie inventada o sin sesión responde 401 sin tocar la cola;
- la retirada fuera de la gracia cierra todo y responde 401, sin tocar la cola (F5);
- la vigente reserva y confirma.

Después, **sin transacción abierta**, se toma el lugar en la cola. Si no hay lugar, responde 503 y **la reserva de la
sesión se devuelve entera**, de forma relativa y atómica sobre la fila bloqueada: el contador baja en 1 (nunca se
restaura un valor leído antes, que borraría los fallos de una petición paralela; revisor-seguridad 1) y
`espera_hasta` se restituye solo si esa reserva la fijó y nadie la movió desde entonces (con 4 fallos y tope de 5, la
reserva fija una espera; devolver solo el contador, como hace hoy `devolverIntento`, dejaría la sesión frenada sin
haber evaluado nada; auditor-de-plan 6, auditor-fable). Hace falta una función de devolución para
`cambiar_contrasena` y `sesion`, distinta de la de `entrar`.

**Contradice ADR-0008 §3, punto 4** («la reserva ocurre después de tomar lugar en la cola»; auditor-de-plan 5). Por
`AGENTS.md` §3 no se construye sin una nota fechada de David en ADR-0008 que lo exceptúe para `cambiar`, con la
devolución entera como condición. David la dio el 2026-12-16 (nota en ADR-0008). La recomendación 4 de Fable
se sigue cumpliendo: un 503 no cuenta contra la sesión.

Una alternativa que descarto: revisar antes si la cookie existe, sin reservar. Con la cola llena por la propia
dirección, una cookie inventada daría 401 y una retirada que existe daría 503. Eso dice quién tiene una fila, contra
F5 y D-P4-1. La propuesta no lo abre: con la cola llena, las tres cookies que no sirven dan 401, igual que hoy dan
503 las tres, y solo la vigente puede dar 503; que una cookie sirve ya lo dice cualquier ruta con cookie.

**Tiempos de respuesta (condición de David).** Prueba 75, en tres partes (la tercera: reserva A, reserva B,
devolución de A; `fallos` conserva el intento de B; revisor-seguridad 1). También mide p50 y p95 de la cookie retirada
fuera de la gracia frente a la inventada (falla que ya estaba, D-P4-1; revisor-seguridad):
1. **Mismo trabajo.** En el caso normal, el número de sentencias no cambia; la devolución solo ocurre en el 503.
2. **Medición antes y después, en el mismo equipo.** Se mide antes de tocar el código y después. Son 200 cambios
   válidos sin contención y 200 con una cookie inventada, con p50 y p95 de cada uno.

El criterio, propuesto por el agente y aceptado por David el 2026-12-16, es que el p95 del caso válido no suba más de 5 ms ni más del 10 %. Las cifras
van en el PR.

**Si los tiempos cambian, no se corrige: se para y se le dice a David** con las cifras. La cookie inventada sí se
espera que salga más rápida, porque ya no pasa por la cola; eso también se le reporta.

**Nota de David, 2026-12-18 (resultado de la medición de P5c).** La excepción se queda aplicada: David lee las cifras
como «no cambian» (p50 igual, mismo número de sentencias, y los tres pares alternos dan −0,15, −3,23 y +4,86 ms en el
p95). La corrida con p95 de 160 ms es ruido: su p50 no se movió. Todas las cifras van en el PR de P5c. La cookie
inventada no salió más rápida, y la distancia entre la retirada fuera de la gracia y la inventada se achicó con el
cambio (no creció). **Lección para la próxima medición:** con 200 casos, el p95 resultó del tamaño del ruido entre
corridas; se comparan el p50 y la mediana de al menos 5 pares alternos (viejo, nuevo, viejo, nuevo…).

### 24.5 Pruebas nuevas (prueba primero)

**Nota de David, 2026-12-18 (último intento sin cierre).** Prevalece la lectura del agente sobre 24.1 y la prueba 68
queda como está hoy: si el último intento (o el de un pedido de más de 15 minutos) salió y su cierre nunca llegó, la
fila termina `fallida` sin invalidar el enlace entregado, que sigue sirviendo hasta sus 15 minutos, sin el evento
`recuperacion_pedida` (`docs/AMENAZAS.md`, fila del 2026-12-16). **Desvío aceptado solo para P5c:** las pruebas 45 a 48
se escribieron después del código, con cuatro mutaciones en rojo como respaldo. En P6 no hay excepción.

| # | Qué garantiza | Requisito | Dónde |
|---|---|---|---|
| 66 | **Guardar primero:** con un correo que tarda 8 s, ninguna transacción de `labden_auth` sigue abierta mientras el correo está en vuelo (`vigilarTransacciones`), y entrar, renovar, salir y cambiar de esa persona responden sin esperarlo. La respuesta de recuperar no cambia de tiempo ni de forma, exista o no la cuenta (T12b) | T12b; GEN-032, GEN-036; decisión 3 de David | cb |
| 67 | La bandeja no guarda token, destinatario ni texto: las columnas exactas salen del catálogo, y ningún registro técnico lleva el token ni el correo | D7; ADR-0008 §4 | cb |
| 68 | **Entrega y reintentos:** un correo que falla deja el enlace de ese intento inservible y la fila `pendiente` con su próximo intento; el reintento emite un enlace nuevo y el anterior no sirve; tras el último intento, o pasados los 15 minutos, queda `fallida` sin enlace que sirva y sin evento. Si el proceso muere entre tomar y cerrar, otra vuelta lo manda una sola vez. El camino rápido y dos instancias del vaciado no mandan el mismo intento dos veces (se cuentan los envíos del puerto falso). Un intento que sale deja `recuperacion_pedida` | T12b; prueba 40 | cb |
| 69 | Un correo cada 5 minutos por cuenta: dos pedidos seguidos dejan una sola fila viva; los reintentos van espaciados 5 minutos; la cuenta desactivada entre el pedido y el envío no recibe nada | T12b | cb |
| 70 | Sin proveedor fuera de local: el pedido no escribe fila ni enlace ni evento, y queda el registro técnico sin datos. Pasado el tope de 10.000 filas vivas, se descarta y se registra igual | decisión 3 de David; D7 | sb y cb |
| 71 | Permisos de la bandeja: privilegios por columna exactos, nada para `labden_app` ni `PUBLIC`, RLS o fila de la matriz; evidencia de BD; la migración aplica desde cero por los dos caminos | A9, A10; `AGENTS.md` §4 | cb |
| 72 | **Purga de enlaces:** borra solo los vencidos hace más de 24 h, de cualquier tipo, usados o no; no toca los vigentes ni los vencidos hace menos; el tope de 5 minutos y `instalar_primer_operador` siguen funcionando; `labden_auth` gana solo `DELETE` sobre `enlaces`; la migración aplica desde cero por los dos caminos | revisor-seguridad M4; decisión 5 de David | cb |
| 73 | Purga de las filas terminadas de la bandeja con más de 24 h; las vivas no se tocan | 24.1 | cb |
| 74 | **Interbloqueo, dos conexiones** (24.3): los casos (a) a (d), contra el código actual primero; si aparece `40P01` o `55P03`, se corrige y lo saltado se purga en la vuelta siguiente | decisión 6 de David; B1 | cb |
| 75 | **Cola en cambiar** (24.4): con la cola de la dirección llena, una cookie inventada, sin sesión o retirada responde 401, no 503; la retirada cierra todo; la vigente responde 503 y su contador no cambia. El caso normal hace el mismo número de sentencias, y la medición de tiempos va en el PR | decisión 3 de David; recomendación 4 de Fable; F5 | cb |

**Cambia a propósito:** la prueba 40 pasa a probar el nuevo camino (el enlace del intento fallido no sirve y no queda
evento) en vez de «se deshace la transacción». Su garantía para la persona es la misma.

**Mutaciones nuevas:**
- mandar el correo dentro de la transacción;
- guardar el token en la bandeja;
- no invalidar el enlace de un intento fallido;
- quitar `SKIP LOCKED` al tomar;
- tomar la fila sin bloquearla;
- quitar el índice único parcial;
- escribir la fila sin proveedor;
- borrar enlaces vigentes o vencidos hace menos de 24 h;
- dar `DELETE` sobre otra tabla;
- quitar el bloqueo de la cuenta en la purga, si se puso;
- tomar la cola antes de la sesión;
- no devolver la reserva en el 503.

### 24.6 Riesgos y cómo se deshace

- **Enlace muerto en un correo que sí llegó** (24.1): solo con un proveedor que entrega después de vencer el tope de
  8 s. La persona pide otro; el tope de 5 minutos lo espacia.
- **La CPU de Cloud Run** (24.1, punto 9): sin la ruta que dispare el vaciado, un reintento puede esperar a la
  siguiente petición. Es del plan de despliegue y de la fila 34 de los pendientes de los carriles.
- **La purga deja pasar cuentas ocupadas** (24.3): una cuenta con mucho tráfico puede tardar varias vueltas en
  purgarse. Acotado: cada fila salta solo mientras una petición tiene la cuenta.
- **Cola en cambiar:** si la medición muestra un cambio de tiempos, no se construye y decide David.
- **Deshacer:** las migraciones no se editan una vez fusionadas. La de la bandeja se quita con otra que revoque y
  borre la tabla, y el código vuelve al envío dentro de la transacción (la versión de P5b). La de la purga de enlaces
  se quita revocando el `DELETE`. El orden de la cola se revierte en el código.
- **Revisión experta:** el orden único de candados entra en el paquete (`docs/planes/revision-experta-postgres.md`
  §11; decisión 4 de David del 2026-12-15), con la purga y estos casos.

### 24.7 Dónde queda en el resto del plan

- **Sección 3, fila de P5c:** más el correo con «guardar primero», la purga de enlaces, la prueba del interbloqueo y
  la cola de cambiar; migraciones 0014 a 0016 (números al crearlas).
- **Sección 10, paso 4:** pruebas 42 a 53, 58, 61 y 66 a 75. La medición de 24.4 va **antes** de tocar `cambiar`.
- **Sección 13:** las cuatro deudas marcadas «pasa a P5c, sección 24».
- **Sección 17:** P5c pasa por esta enmienda (`auditor-de-plan` y `auditor-fable`) y por `auditor-fable` sobre el
  código.
- **Sección 18:** `apps/auth/src/correo/**` (bandeja y vaciado), `apps/auth/src/purga/**`,
  `apps/auth/src/cuenta/cuenta.servicio.ts`, `packages/correo/src/index.ts` (`disponible`) y las dos migraciones.
- **Sección 18, además:** `docs/planes/revision-experta-postgres.md`, `pruebas/con-base/apoyo/matriz-esperada.json`,
  `pruebas/con-base/auth/candados.prueba.ts` (`TOCA_A_LA_PERSONA` incluye `correos_de_cuenta`) y la nota de ADR-0008
  de 24.4 (dada el 2026-12-16).
- **`docs/AMENAZAS.md`** (en el PR de código de P5c): la fila de la bandeja de correo y del enlace muerto, y el orden
  único de candados con la purga.
- **`docs/LISTA-ARRANQUE.md`:** la fila del correo sin proveedor ya está en la lista de pendientes de los carriles
  (fila 22). No se duplica.

### 24.8 Condiciones de las auditorías de la enmienda (2026-12-15)

**Dictámenes:** `auditor-de-plan`, **APROBADO CON CONDICIONES** (9); `auditor-fable`, **APROBADO CON CONDICIONES**
(4), «Modelo: Fable 5.2 (claude-fable-5-2)». Ninguno con hallazgo bloqueante. Las condiciones ya están en el texto de
24.1 a 24.7; lo que no se escribe arriba, se escribe aquí.

| # | Condición | Quién | Dónde queda |
|---|---|---|---|
| 1 | La purga bloquea la cuenta y borra en la misma sentencia o en la misma transacción, solo las filas del lote y con su predicado de vencimiento; mutación nueva: soltar el candado antes de borrar | auditor-fable 1; auditor-de-plan 1 | 24.3; prueba 74 y mutaciones |
| 2 | `hastaVaciar` cuenta las filas seleccionadas, no las borradas | auditor-de-plan 2 | 24.3; prueba 74 |
| 3 | Caso (d), alcanzable hoy: dos borrados por lote, y «salir» con la cookie vieja de dos filas vencidas; corregir «vigente» en (b) | auditor-fable 2; auditor-de-plan 3 | 24.3; prueba 74 |
| 4 | Lotes de enlaces y de la bandeja con `FOR UPDATE SKIP LOCKED` en la subconsulta | auditor-de-plan 4 | 24.3 |
| 5 | 24.4 contradice ADR-0008 §3, punto 4: nota fechada de David antes de construir; T4 y la cabecera de `cola-de-calculo.ts` se ajustan; «como el despertar de T6b», no «como entrar» | auditor-de-plan 5 | 24.4; decisión de David |
| 6 | La devolución del 503 restaura el contador **y** `espera_hasta`; función propia para `cambiar_contrasena` y `sesion`; la prueba 75 cubre el borde de 4 fallos | auditor-de-plan 6; auditor-fable (rec.) | 24.4; prueba 75 |
| 7 | `tomada_hasta` de 30 s; cierre condicionado a su propia toma; candidatas sin bloquear la fila; tomar solo los lugares libres; la cuenta inactiva termina; `ON CONFLICT DO NOTHING` | auditor-fable 3; auditor-de-plan 7 | 24.1, punto 3b; prueba 68 |
| 8 | RLS fijada ahora; `SELECT` para `labden_respaldo`; filas de la matriz para la bandeja y para `enlaces` | auditor-fable 4; auditor-de-plan 8 | 24.1 y 24.2; prueba 71 |
| 9 | Pruebas que faltan: tomar con la cuenta ocupada no espera y reintenta (mata la mutación de `SKIP LOCKED`); cierre con la cuenta tomada más de 5 s; sin proveedor no hay fila | auditor-de-plan 9 | pruebas 68 a 70 (abajo) |
| Rec. | Evidencia de BD de las dos migraciones; `disponible` opcional; sección 18; confirmar en P6 que ACC-033 y `primera_alta` no leen enlaces viejos; reversión con filas pendientes (inocuo); el caso (c) depende de una fila de `enlaces` por transacción; que la revisión experta vea también tomar, mandar y cerrar | ambos | 24.1, 24.6, 24.7 y sección 9 |

**Pruebas, además de la tabla de 24.5:**
- **68:** un cierre tardío no pisa una toma posterior; con la cuenta tomada más de 5 s al cerrar, la fila queda
  `tomada`, se retoma y se reenvía una vez.
- **69:** tomar con la cuenta ocupada por otra conexión no espera y se reintenta en la vuelta siguiente; la cuenta
  inactiva deja la fila `fallida`.
- **70:** con `disponible: false`, se comprueba también que no hay fila.
- **74:** el caso (d); lo saltado se purga en la misma vuelta si el lote salió lleno.
- **75:** con 4 fallos y la cola llena, el 503 deja la sesión sin espera.

**Riesgos que se suman a 24.6:** un segundo correo cuando el cierre falla dos veces tras un envío exitoso; filas
`pendiente` sin atender si se revierte el código (inocuo: nadie tiene token).

**Para la revisión experta (§11):** el caso (c) depende de que cada transacción toque una sola fila de `enlaces` (si P6
marca varias, se revisa), y quien revise ve también el código de la bandeja.
