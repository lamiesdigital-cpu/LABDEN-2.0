# Plan: P4, capa de datos de la API

- **Estado:** ronda 1 de auditorías hecha (`auditor-de-plan` y `auditor-fable`: APROBADO CON CONDICIONES, aplicadas en
  la sección 17). David lo revisó y decidió la sección 13 el 2026-12-12; dio OK para construir.
- **Fecha:** 2026-12-12. **Hecho con:** skill `plan-por-pasos`.
- **Base:** `origin/dev` en `d5646a8`, con P3 terminado (#23, #27, #32) y las migraciones 0001 a 0010 fusionadas.
- **Nivel de riesgo:** alto. Toca autenticación (la sesión de cada petición), permisos (GEN-014, GEN-016), aislamiento
  (GEN-004, GEN-104), una migración nueva (0011), la configuración de lint y `package.json`. Pasa por las dos
  auditorías.
- **Detalla:** el paso P4 de `docs/planes/cimientos-ola-1a-2026-12-10.md`, con su condición A2 (sección 5b), ADR-0002
  (C1, C6, «un solo envoltorio de transacción»), ADR-0008 (secciones 2.2 y 6) y la regla 3 de `docs/reglas/estilo.md`.
  Si este plan y el general chocan en P4, manda este, y el cambio se anota en el general en el mismo PR.

## 1. Objetivo y alcance

Que cada petición de la API hable con la base **solo** a través de un envoltorio que entrega el token de la sesión
como parámetro, que los permisos se consulten en la base en cada petición, y que la API sepa avisar cuando alguien
reutiliza un identificador retirado. Es la base de P7, P8 y P9: ninguna ruta de módulo existe todavía.

**Entra en P4:**
- el envoltorio de transacción, el grupo de conexiones de `labden_app` y su configuración (GEN-132, C6);
- el intermedio de sesión y el verificador real de permisos del registro de P1 (GEN-014, GEN-015, GEN-016, GEN-045);
- la detección de un identificador retirado y la migración 0011 con su función (GEN-042, A2), y el **puerto** que avisa
  al servicio de inicio de sesión, con una implementación falsa para las pruebas;
- la regla de lint que prohíbe consultar la base fuera de los repositorios (estilo, regla 3);
- la plantilla de aislamiento adaptada y la API levantada dentro de `pruebas:base` (GEN-104).

**No entra en P4:**
- ninguna ruta de módulo (LAB, ACC y AUD llegan en P7, P8 y P9);
- la ruta interna del servicio de inicio de sesión y la identidad entre servicios (P5, A2); la prueba de punta a punta
  de GEN-042 va en el PR de P5;
- el cliente HTTP real del puerto de aviso (P5, cuando exista la ruta que lo recibe);
- la conexión de `labden_auth`, que nunca vive en la API (ADR-0002, servicio aparte).

## 2. Reglas que gobiernan este plan

- `AGENTS.md` §4: el laboratorio sale de la sesión, nunca del cuerpo, la URL ni el navegador; un recurso ajeno
  responde 404 igual que uno inexistente; cada ruta con datos de un laboratorio trae su prueba de 404.
- ADR-0002: el token viaja **siempre como parámetro enlazado**, con `set_config('app.sesion', $1, true)`; nunca escrito
  en el texto de la consulta; un solo envoltorio lo fija y ninguna ruta lo hace por su cuenta; vive solo en su
  transacción. La aplicación nunca lee `sesiones` (ADR-0008 2.6) y no tiene la clave de `labden_auth`.
- ADR-0008 2.2: un solo resolutor, `sesion_vigente()`; las políticas usan `laboratorio_actual()` y `modo_actual()`.
- Estilo, reglas 3 y 10 a 13: rutas delgadas, repositorio como única capa que habla con la base, errores por el
  manejador central.
- `AGENTS.md` §3: lo que la SPEC no dice no se inventa. Los números que no salen de una fuente van como **propuesta**
  (sección 12).

## 3. Decisiones técnicas de este plan (propuestas del agente)

Ninguna es decisión de David. Las que él debe ver van en la sección 13.

- **T1. Dos transacciones por petición, solo para rutas con permiso.** La guardia del registro de P1 sabe qué permiso
  declara la ruta. Para una ruta pública no abre nada. Para una con permiso:
  1. **Transacción corta de sesión:** fija el token, comprueba que hay sesión con `labden.modo_actual() IS NOT NULL`
     (devuelve `'normal'` también en una sesión sin laboratorio y nulo sin sesión válida, `0003`), llama a
     `tocar_sesion()` y confirma enseguida. Así el bloqueo de la fila de `sesiones` que toma `tocar_sesion` dura solo
     esa transacción, y ni otra petición de la misma persona ni el servicio de inicio de sesión (con `lock_timeout` de
     5 s, `db/roles.ts`) esperan a que termine una petición lenta (Fable, condición 3). Si no hay sesión, ahí mismo
     pregunta por `sesion_retirada()` (sección 4), cierra la transacción (no escribió nada) y responde 401.
  2. **Transacción de la petición:** vuelve a fijar el token, vuelve a comprobar `modo_actual() IS NOT NULL` (si la
     sesión venció o se retiró entre los dos pasos, responde 401 y no 403, como pide GEN-016), comprueba el permiso (T5), pasa el ejecutor al manejador
     y, al volver, **confirma solo si `c.error` está vacío y el status es menor que 400**; en cualquier otro caso la
     deshace. Hono atrapa el error del manejador, lo guarda en `c.error` y no lo relanza al intermedio
     (`hono/dist/compose.js`), así que un `try/catch` alrededor de `siguiente()` no basta (las dos auditorías,
     condición 2). Si el `COMMIT` falla, la respuesta es un error, nunca el 200 del manejador. La conexión se libera
     siempre en un `finally`, también cuando la guardia lanza 401 o 403 antes de `siguiente()`. En ese `finally`, si
     la transacción sigue abierta se hace `ROLLBACK` explícito, y si falla el `ROLLBACK` o el `COMMIT` la conexión se
     destruye (`release(true)`) en vez de volver al grupo con una transacción abierta o el token fijado
     (`revisor-seguridad`, ronda 1, detalle 1).
  - **`labden_app` no recibe permiso sobre `sesion_vigente()` ni `sesion_actual()`** (ADR-0002, D-P3-2; prueba POC 41
    de `separacion-basica.prueba.ts`): la guardia usa solo funciones que ya ejecuta. Una sesión válida sin laboratorio
    elegido pasa el paso 1 y recibe 403 en el 2, porque `tiene_permiso` no encuentra permisos (las dos auditorías,
    condición 1).
  - **Rutas no declaradas:** siguen respondiendo 403 antes de mirar la sesión, como en P1; no revela nada.

  Resultado: el permiso y los datos se leen en la misma transacción, y el orden de GEN-016 sale solo: sin sesión, 401; sin
  permiso, 403; recurso ajeno o inexistente, 404 (lo decide la seguridad por filas: el repositorio no encuentra la fila).
- **T2. El envoltorio vive en `apps/api/src/datos/` y es la única pieza que llama a `set_config`.** Expone
  `conSesion(token, trabajo)`; el resto de la API recibe un ejecutor de consultas ya atado a esa transacción. Los
  repositorios no ven el token ni el cliente de `pg`. El ejecutor **lanza un error si se usa después de cerrar la
  transacción** (un `await` olvidado no puede consultar en una conexión que ya tomó otra petición, con la sesión de
  otra), y las rutas con permiso no devuelven respuestas en flujo (`c.stream`), porque correrían después del `COMMIT`
  (`revisor-seguridad`, ronda 1, detalle 1).
- **T3. El token se lee solo de la cookie `__Host-labden-sesion`** (ADR-0008, tabla de primitivas). Antes de ir a la
  base se comprueba su forma (base64url de 43 caracteres, 256 bits); si no cuadra, 401 sin consulta. Nunca se acepta
  de una cabecera, del cuerpo ni de la URL.
- **T4. `tocar_sesion()` se llama una vez por petición**, en la transacción corta del paso 1 de T1 (ADR-0002, «el
  último uso lo mueve la aplicación»), no en la de la petición.
- **T5. Verificador de permisos:** `SELECT labden.tiene_permiso($1)` dentro de la transacción de la petición. La
  función ya exige modo normal y el estado del factor (P3b). Sin caché: GEN-014 pide consultar en cada petición.
- **T6. Sin sesión válida, la respuesta es siempre la misma:** 401 `SIN_SESION` con un mensaje constante («Inicia
  sesión para continuar»), haya o no cookie, sea el token inventado, vencido o retirado. No revela cuál de los casos fue.
- **T7. Base caída o error al resolver la sesión = acceso negado** (GEN-045): 503 `SERVICIO_NO_DISPONIBLE`, sin
  detalles, y nunca se ejecuta el manejador. El error se registra con su código, sin la consulta ni sus valores.
- **T8. Grupo de conexiones de `labden_app`:** `LABDEN_BD_APP_URL`, validada al arrancar (GEN-150). Fuera de local,
  TLS con verificación del certificado (`rejectUnauthorized: true` y la CA del servidor por variable); en local, el
  mismo criterio de `motivoNoLocal` de P3c. La API se niega a arrancar si la URL trae otra cuenta que no sea
  `labden_app` y, ya conectada, si `current_user` no es `labden_app` o si esa cuenta tiene `rolsuper` o
  `rolbypassrls` (un intermediario de conexiones podría entrar con otra; Fable, recomendación 4). Los tiempos máximos de transacción e inactividad ya están en la cuenta (`db/roles.ts`, C6); la API
  los comprueba al arrancar leyendo `current_setting` y se niega si faltan.
  - **La URL no puede pisar el TLS ni los tiempos** (`revisor-seguridad`, ronda 1, detalle 2): `pg` deja que lo que
    trae la cadena de conexión gane sobre el objeto `ssl` (`pg/lib/connection-parameters.js`), así que
    `?sslmode=disable` anularía la verificación. La URL se valida con la misma guarda de `db/entorno.ts` (exige
    `verify-full` fuera de local y rechaza `host`, `hostaddr` y `sslmode` repetidos) y además rechaza `options`, que
    pisaría los `ALTER ROLE … SET` de la cuenta. Fuera de local, ya conectada, la API confirma con
    `SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()` y se niega si no es `true`.
  - **`log_parameter_max_length` del servidor** (`auditor-de-plan`, condición 3): la protección del token en los
    registros (C1) solo vale si el servidor no registra los valores de los parámetros, y el valor de fábrica de
    PostgreSQL (-1) los registra completos. La API lee al arrancar `log_parameter_max_length` y
    `log_parameter_max_length_on_error` y se niega si no son 0. Si `labden_app` no puede leerlos en Cloud SQL, queda
    como pendiente declarado del plan de despliegue, no como hecho. Va su fila en `docs/LISTA-ARRANQUE.md`: si falta,
    la API no arranca. Lee también `current_setting('pgaudit.log_parameter', true)` y se niega si vale `on`
    (`pgaudit` registraría el token del `set_config` aunque `log_parameter_max_length` sea 0; `docs/AMENAZAS.md`
    exige ese ajuste apagado). Si la extensión no está, el valor es nulo y no bloquea (`revisor-seguridad`, ronda 1,
    detalle 5).
- **T9. Puerto de aviso de reutilización:** una interfaz `AvisoDeReutilizacion` con un método que recibe el token.
  La guardia no lo espera: lo entrega a un despachador fuera de línea que registra cada fallo (sin el token), con un
  tope de avisos en vuelo (diseño del agente, no decisión de David) para que una ráfaga de tokens retirados no acumule memoria (los que pasen del tope se
  registran como perdidos). El despachador **deduplica por la huella del token**: un solo aviso en vuelo por token, y
  al pasar del tope se descartan primero los repetidos, para que quien reutilice en ráfaga su propio token retirado
  no tape el aviso de un robo real (`revisor-seguridad`, ronda 1, detalle 3). P4 trae la implementación falsa (registra la llamada, para las pruebas) y una que, si no
  está configurada, registra el error. P5 trae la real, contra su ruta interna, y su cola de reintentos (D-P4-2).
- **T10. Rutas de prueba solo en las pruebas.** Para probar 401, 403 y 404 de punta a punta antes de que existan rutas
  de módulos, `crearAplicacionApi` acepta, solo desde las pruebas, módulos de rutas adicionales. En producción no se
  monta ninguno. Las rutas de prueba usan el envoltorio, el verificador y un repositorio reales, sobre tablas que ya
  existen: `laboratorios` (la seguridad por filas deja ver solo la fila del laboratorio de la sesión) y
  `persona_laboratorio` (la política deja ver solo la fila propia de la persona en ese laboratorio, `0003`), con un permiso que ya existe en el catálogo
  (`gestionar_equipo`).

## 4. La migración 0011: identificador retirado (GEN-042, A2)

`db/migraciones/0011_identificador_retirado.sql`. Una función, sin tablas nuevas.

- **`labden.sesion_retirada()` RETURNS boolean**, `SECURITY DEFINER`, dueña `labden_funciones`,
  `SET search_path = pg_catalog, pg_temp`, `STABLE`.
  - Lee el token de `app.sesion`, como el resolutor; **no recibe argumentos**.
  - Devuelve `true` solo si existe una fila de `sesiones` con ese `token_hash` y con `retirada_en` **fuera** de la
    ventana de gracia de 30 segundos (`retirada_en <= clock_timestamp() - interval '30 seconds'`). En cualquier otro
    caso devuelve `false`: sin token, token inventado, sesión vigente, retirada dentro de la gracia, vencida sin
    retirar o borrada al cerrar sesión (ADR-0008 2.7).
  - No devuelve la persona, el laboratorio ni ninguna hora: solo sí o no (plan general, P4).
  - No escribe nada.
- **Permisos:** `REVOKE EXECUTE … FROM PUBLIC`; `GRANT EXECUTE` solo a `labden_app`. `labden_auth` no la necesita:
  comprueba el hash por su cuenta en P5.
- **Por qué es seguro que la aplicación la ejecute:** la única entrada es el token, que es la prueba (ADR-0008 6, «sobre
  la propia sesión»). Saber que un token está retirado solo le sirve a quien ya lo tiene.
- La gracia de 30 segundos se repite en el texto de la función y en `sesion_resolver` (0003). P4 no la mueve a una
  constante compartida, porque eso pide reemplazar una función ya fusionada: queda anotado en la sección 11.

- La función lleva un comentario que cita la gracia de `sesion_resolver` en 0003, y la prueba 24 ancla las dos.

**Flujo en la API:** si en la transacción corta de T1 `modo_actual()` es nulo, la guardia llama a `sesion_retirada()`
en esa misma transacción. Si es `true`, **encola** el aviso (T9) después de cerrar la transacción y de devolver la
conexión, y responde 401 igual que en T6 **sin esperar al aviso** (D-P4-1): el tiempo de la respuesta no depende de
la detección. El aviso sale fuera de línea (D-P4-1), en el mismo proceso (diseño del agente): si falla, se registra el error sin el token, y la
respuesta ya fue la misma (D-P4-2). En P4 no hay cola durable: un aviso en vuelo se pierde si el proceso se reinicia.
La cola de reintentos durable es de P5 (D-P4-2).

**Alcance:** el aviso solo sale en rutas con permiso; un token retirado usado contra una ruta pública (`/salud`) no
avisa, porque esa ruta no lee la cookie (`auditor-de-plan`, recomendación).

## 5. Regla de lint (estilo, regla 3)

En `eslint.config.js`: `no-restricted-imports` de `pg` en todo `apps/` y `packages/`, salvo `apps/api/src/datos/**`
(el envoltorio y el grupo); los repositorios reciben el ejecutor de T2 y tampoco importan `pg`; y un `no-restricted-syntax` que prohíbe llamar a
`set_config` fuera del envoltorio. `db/`, `scripts/` y `pruebas/` quedan fuera de la regla, porque son herramientas
de administración y de prueba. Prueba: un archivo de muestra dentro de las pruebas de lint que importa `pg` desde
una ruta hace fallar la regla.

## 6. Pruebas (prueba primero, skill `tdd`)

Todas se escriben antes del código y se ven fallar. Las que tocan SQL o la API completa corren en `pruebas:base`,
contra Postgres real y la API levantada en el mismo proceso, conectada como `labden_app` (sin `BYPASSRLS`).

| # | Qué garantiza | Requisito | Dónde |
|---|---|---|---|
| 1 | Sin cookie, con cookie vacía, con forma inválida, inventada, vencida, inactiva y retirada fuera de la gracia: 401 con el mismo cuerpo; el manejador nunca corre | GEN-045, GEN-016, T6 | con base |
| 2 | Con el token de A, el recurso de B responde 404, igual que un id que no existe; no aparece en la lista de A | GEN-004, GEN-104 | con base, plantilla adaptada |
| 3 | Sesión válida sin el permiso de la ruta: 403, sin revelar si el recurso existe (mismo cuerpo para un id de A y uno de B) | GEN-016 | con base |
| 4 | Quitar un permiso vale desde la siguiente petición, sin cerrar la sesión | GEN-014 | con base |
| 5 | **Provisional** (David, 2026-12-12) hasta que se decida cómo lee el operador un módulo en acompañamiento (hueco de la SPEC, sección 7 de la general; D-P3-3 solo resolvió la bitácora): en acompañamiento, una ruta con permiso recibe 403, porque `tiene_permiso` exige modo normal. Que la base rechace la escritura en acompañamiento ya lo prueban P3a y P3b; `labden_app` no tiene hoy escritura directa en ninguna tabla | GEN-110, ADR-0002 | con base |
| 6 | El token no aparece en `pg_stat_activity` visto desde otra conexión de `labden_app` mientras corre una consulta lenta | ADR-0002 C1 | con base, con `pg` |
| 7 | Con `log_statement = all`, `log_parameter_max_length = 0` y `log_parameter_max_length_on_error = 0`, el token no aparece en el registro del servidor; **control:** con `log_parameter_max_length = -1` sí aparece (la prueba puede fallar) | ADR-0002 C1 | con base, con `pg` |
| 8 | Una transacción que se pasa del tiempo máximo se corta, la petición responde sin detalles y la conexión vuelve sana al grupo | ADR-0002 C6 | con base (con el tiempo bajado solo en esa conexión) |
| 9 | La API se niega a arrancar sin `LABDEN_BD_APP_URL`, con otra cuenta en la URL o en `current_user`, con una cuenta con `rolsuper` o `rolbypassrls`, sin TLS fuera de local, sin los tiempos máximos en la cuenta, con `log_parameter_max_length` distinto de 0, con `pgaudit.log_parameter` en `on`, con `sslmode`, `host`, `hostaddr` u `options` en la URL, o fuera de local sin TLS efectivo en `pg_stat_ssl` | GEN-132, GEN-150, T8 | sin base y con base |
| 10 | Base caída: 503 sin detalles y el manejador no corre | GEN-045, T7 | con base (grupo apuntando a un puerto cerrado) |
| 11 | `sesion_retirada()`: `true` solo fuera de la gracia; `false` sin token, inventado, vigente, dentro de la gracia, vencido y borrado; no devuelve nada más; `labden_auth` y PUBLIC no la ejecutan | GEN-042, A2 | con base, en SQL |
| 12 | Un token retirado fuera de la gracia llama al puerto de aviso una vez, con ese token, después de cerrar la transacción, y responde 401 igual que en la prueba 1; con un puerto falso que tarda 2 segundos, la respuesta llega antes de que termine (D-P4-1); uno dentro de la gracia sigue funcionando y no avisa | GEN-042, D-P4-1 | con base, con el puerto falso |
| 13 | Una ráfaga del mismo token retirado deja un solo aviso en vuelo y no impide el aviso de otro token (T9). Si el puerto de aviso falla, no está configurado o pasa del tope de avisos en vuelo (diseño del agente, T9), la respuesta sigue siendo 401 (D-P4-2) y el error se registra sin el token | GEN-042, GEN-045 | sin base |
| 14 | El token no aparece en el registro de la API ni en ningún error, en ninguna de las pruebas anteriores | estilo regla 9, `AGENTS.md` §4 | con base |
| 15 | `tocar_sesion` mueve el último uso en cada petición con permiso y no en una ruta pública | ADR-0002 | con base |
| 16 | Una ruta pública (`/salud`) no abre transacción ni consulta la base | T1 | sin base |
| 17 | La regla de lint rechaza `pg` fuera de los repositorios y `set_config` fuera del envoltorio | estilo regla 3 | sin base |
| 18 | La matriz de permisos y la evidencia de BD cambian **solo** en `sesion_retirada` (ejecutable solo por `labden_app`); `labden_app` no gana ningún otro permiso, y `sesion_vigente()` y `sesion_actual()` siguen sin ejecutarse por ella | Q10, ADR-0002 D-P3-2 | con base |
| 19 | Sin sesión, 401; con una sesión válida sin laboratorio elegido, 403 (no 401 ni 503) | GEN-016, T1 | con base |
| 20 | Una ruta de prueba que escribe con `registrar_evento` y después lanza un error no deja la fila en la bitácora; con un 4xx devuelto sin lanzar, tampoco | T1 | con base |
| 21 | Si el `COMMIT` falla, la respuesta es un error y no el 200 del manejador | T1 | con base |
| 22 | Treinta respuestas 401, 403 y 404 seguidas no agotan el grupo de conexiones (todas vuelven); una conexión devuelta al grupo no conserva `app.sesion`; un manejador que deja una consulta sin esperar no la ejecuta en otra petición (el ejecutor lanza); si falla el `ROLLBACK` o el `COMMIT`, la conexión se destruye | T1, ADR-0002 | con base |
| 23 | Dos peticiones simultáneas de la misma sesión, una lenta: la rápida no espera a la lenta; y el servicio de inicio de sesión puede borrar la fila de esa sesión mientras la lenta sigue | T1, T4 | con base |
| 24 | La gracia de 30 segundos es la misma en `sesion_resolver` y en `sesion_retirada`: en el segundo 29 la sesión sirve y no está «retirada»; en el 31 no sirve y sí lo está | GEN-042 | con base, en SQL |
| 25 | Si la sesión se borra entre la transacción corta y la de la petición (con un gancho de prueba entre los dos pasos), la respuesta es 401 y no 403 | GEN-016, T1 | con base |

**Mutaciones** que deben hacer fallar al menos una prueba: escribir el token en el texto de la consulta; fijar
`app.sesion` sin `true`; quitar la comprobación de forma del token; llamar al manejador antes del permiso; cachear el
permiso entre peticiones; devolver otro cuerpo para el token retirado; avisar antes de cerrar la transacción; esperar al aviso antes de responder (la prueba 12 falla);
quitar `tocar_sesion`; aceptar el token desde una cabecera; confirmar aunque el manejador falle (sin mirar
`c.error`); no liberar la conexión cuando la guardia lanza; llamar a `tocar_sesion` en la transacción de la petición
(la prueba 23 falla); quitar la segunda comprobación de `modo_actual()` (la prueba 25 falla).

## 7. Evidencia de BD

Es cambio grande (función nueva y `GRANT`). El PR pega la salida de `docs/plantillas/EVIDENCIA-BD.sql` por los dos
caminos desde cero, con atención a las secciones 11 a 13 (la función nueva, `SECURITY DEFINER`, `search_path` fijo y
nada para PUBLIC) y a la 17 (la suma de 0011).

## 8. Orden de trabajo

1. Pruebas de la migración 0011 (11, 18 y 24) → verlas fallar → la migración → matriz y evidencia.
2. Pruebas sin base del envoltorio, la configuración y el puerto (9, 13, 16) → verlas fallar → `apps/api/src/datos/`,
   `apps/api/src/sesion/`, `apps/api/src/permisos/`.
3. Pruebas con base de la API (1 a 8, 10, 12, 14, 15 19 a 23 y 25) y la plantilla adaptada → verlas fallar → la guardia con sesión,
   el verificador real y las rutas de prueba.
4. Regla de lint y su prueba (17).
5. Mutaciones, `verificar`, `pruebas:base` dos veces, evidencia de BD, revisores.

## 9. Criterios de aceptación

- Las 25 pruebas en verde; `pruebas:base` dos veces seguidas sin omitidas; `verificar` en verde.
- Cada mutación de la sección 6 hace fallar al menos una prueba.
- Ninguna ruta de producción nueva; las de prueba no se montan fuera de las pruebas.
- `pg` solo se importa en `apps/api/src/datos/` y en los repositorios, y `set_config` solo en el envoltorio.
- 0011 aplica sobre una base nueva por los dos caminos, y la evidencia de BD está en el PR.
- El plan general se ajusta en lo que este plan cambia (sección 11).

## 10. Riesgos

- **La cuenta de la aplicación puede bajar sus propios tiempos máximos** con `SET`: una aplicación comprometida podría
  quitárselos y alargar una transacción. Los tiempos defienden contra errores, no contra una aplicación tomada; el
  vencimiento se mide con la hora de cada consulta (C6) y eso sí lo impone la base. Se documenta en el PR.
- **Una conexión por petición durante toda la petición:** si un manejador espera algo lento fuera de la base, retiene
  la conexión. Los tiempos de inactividad la cortan; el tamaño del grupo es propuesta y se mide (sección 12).
- **Aviso de reutilización perdido:** si el servicio de inicio de sesión no responde o el proceso se reinicia con el
  aviso en vuelo, las sesiones no se cierran en ese momento. Hasta P5 queda solo el registro del error; P5 guarda el
  aviso pendiente y lo reintenta (D-P4-2), para no perder la alerta si el token se usa una sola vez.
- **Carga sin autenticar** (`revisor-seguridad`, ronda 1, detalle 4): en una ruta con permiso, cada cookie bien
  formada abre una transacción. Una ráfaga de cookies inventadas puede agotar el grupo (10 conexiones, 5 s de espera)
  y dejar a todos en 503. **Propuesta del agente, decide David:** no se publica ninguna ruta con permiso sin un límite
  de peticiones por IP delante (en el proxy o en la API); va como fila en `docs/LISTA-ARRANQUE.md` y en el plan de
  despliegue. Además, `labden_app` recibe en `db/roles.ts` el mismo `lock_timeout` de 5 s que `labden_auth`, para que
  una espera de bloqueo no retenga una conexión 30 s. P4 no publica rutas, así que el efecto llega con P7 a P9.
- **`log_parameter_max_length` en Cloud SQL:** si la API no puede leerlo, la protección del token en los registros
  depende de configurar bien la instancia; queda en `docs/LISTA-ARRANQUE.md` y en el plan de despliegue (T8).
- **La plantilla de aislamiento queda a medias:** prueba también 404 al cambiar y al borrar, y `labden_app` no escribe
  hoy en ninguna tabla. P4 ejercita la lectura y la lista; la parte de escritura queda marcada en la plantilla como
  pendiente de P7 a P9, y no se declara completa.
- **Rutas de prueba en el código de la API:** la puerta para montarlas existe en `crearAplicacionApi`. Se cierra
  porque el arranque (`arranque.ts`) nunca la usa, con una prueba que lo comprueba.

## 11. Ajustes al plan general y deudas anotadas

- El plan general dice «pregunta a una función si ese token corresponde a una sesión retirada»: aquí se fija su nombre
  (`sesion_retirada`), que no recibe argumentos y que avisa después de cerrar la transacción.
- Dos puntos chocan con el texto de ADR-0008 y David los decidió en D-P4-4 (`revisor-spec`, ronda 1).
- La gracia de 30 segundos queda escrita en dos funciones (0003 y 0011). Si cambia, cambian las dos en la misma
  migración.
- **Ratificación de David (2026-12-12) de los ajustes de P3c**, para el registro del plan de P3
  (`docs/planes/cimientos-p3-base.md`, sección 20): la instalación anota la emisión del enlace en el registro de la
  cuenta; el registro de la cuenta no devuelve nada en acompañamiento; la instalación no convierte en operador una
  cuenta que ya existe. Ya consta en el corte de `docs/tareas/CIMIENTOS-ACTIVA.md` (#35); se anota en ese plan en
  este mismo PR.

## 12. Números que son propuesta

- Tamaño del grupo de conexiones: 10 por instancia; tiempo para obtener una conexión: 5 segundos. Se ajustan al medir.
- Los tiempos máximos de transacción (30 s) e inactividad (10 s) ya son propuesta de ADR-0002 y no cambian aquí.

## 13. Decisiones de David (2026-12-12)

Las cuatro se presentaron como propuestas del agente y David las decidió al revisar el plan:

- **D-P4-1.** A un token reutilizado se responde 401, sin revelar que se detectó, y el aviso de GEN-042 sale **fuera
  de línea**: la respuesta no espera al aviso, para que el tiempo de respuesta no delate la detección (T9, sección 4,
  prueba 12).
- **D-P4-2.** Se responde igual aunque el aviso falle. **Para P5:** el servicio guarda el aviso pendiente y lo
  reintenta (cola de reintentos), en vez de confiar en el siguiente uso del token, para no perder la alerta si el token
  se usa una sola vez. No bloquea P4 (anotado en el plan general, P5).
- **D-P4-3.** OK a `pg` 8.23.1 como dependencia de producción de la API.
- **D-P4-4.** Enmienda fechada en ADR-0008, sin reescribir el texto original, dentro del PR de P4: (a)
  `sesion_retirada()` puede leer el token fuera del resolutor porque solo responde sí o no; (b) la ruta de GEN-042
  acepta un token retirado **solo** para detectar y avisar, sin dar ningún acceso ni dato.

**Acompañamiento (David, 2026-12-12):** la prueba 5 queda provisional, y cómo lee el operador un módulo en ese modo
queda anotado como hueco de la SPEC pendiente (`docs/specs/SPEC-GENERAL.md`, sección 7).

## 14. Nivel de riesgo y revisión

| PR | Nivel | Por qué | Revisores | Auditorías |
|---|---|---|---|---|
| Este plan | alto | plan que toca autenticación, permisos y aislamiento | `revisor-spec` | `auditor-de-plan` y `auditor-fable` |
| P4 | alto | migración 0011, autenticación, permisos, lint, `package.json` | `revisor-spec`, `revisor-seguridad`, `auditor-fable` (código, como en 0003, P3b y P3c) | la de este plan |

`verificador`: toca la API, así que corre las pruebas de la API en aislamiento antes de fusionar.

Fable pide además que `revisor-seguridad` vuelva a mirar sobre el código las condiciones 2 y 3 (confirmar o deshacer, y
el bloqueo de la sesión), y que el envoltorio entre en la revisión experta prevista antes de la ola 1b (ADR-0002).

## 15. Archivos

- `db/migraciones/0011_identificador_retirado.sql`
- `apps/api/src/datos/` (grupo y envoltorio), `apps/api/src/sesion/` (cookie, guardia y aviso), `apps/api/src/permisos/`
  (verificador), `apps/api/src/aplicacion.ts`, `apps/api/src/arranque.ts`, `apps/api/package.json`, `package.json` y `package-lock.json` (`pg` 8.23.1, la versión que ya está en el
  repositorio, como dependencia de producción de la API: no es versión nueva, pero pide el OK de David, D-P4-3)
- `packages/servidor/src/permisos.ts` (la guardia acepta el paso de sesión antes del permiso) y `errores.ts`
  (`SIN_SESION`, `SERVICIO_NO_DISPONIBLE`, `NO_ENCONTRADO` como error de negocio)
- `eslint.config.js`
- `db/roles.ts` (`lock_timeout` de `labden_app`; `revisor-seguridad`, ronda 1, detalle 4)
- `docs/adr/0008-autenticacion-propia.md` (enmienda fechada de D-P4-4)
- `docs/LISTA-ARRANQUE.md` (filas de `log_parameter_max_length` y del límite de peticiones delante de las rutas con permiso) y `docs/AMENAZAS.md` (GEN-042: el puerto de aviso y lo
  que pasa si falla; Fable, recomendación 7)
- `pruebas/con-base/api/`, `pruebas/sin-base/`, `pruebas/plantillas/aislamiento-api.prueba.ts` (adaptada),
  `pruebas/con-base/apoyo/` (levantar la API), `pruebas/con-base/apoyo/matriz-esperada.json`
- `docs/planes/cimientos-ola-1a-2026-12-10.md` (ajuste de P4) y `docs/planes/cimientos-p3-base.md` (ratificación)

## 16. Registro de cambios de este plan

- 2026-12-12: versión inicial, para `auditor-de-plan` y `auditor-fable`.
- 2026-12-12 (ronda 1): aplicadas las condiciones de las dos auditorías (sección 17).
- 2026-12-12: David decide D-P4-1 a D-P4-4 y el hueco del acompañamiento (sección 13); el aviso pasa a fuera de línea.
- 2026-12-12: `revisor-seguridad` (ronda 1, sin importantes): sus cinco detalles quedan en T1, T2, T8, T9, riesgos,
  archivos y las pruebas 9, 13 y 22. Las mediciones que pidió (`EXPLAIN (ANALYZE, BUFFERS)` de los dos pasos y una
  ráfaga sobre la misma sesión) van con la prueba 23 y la sección 12; cuánto se conserva una sesión retirada antes de
  borrarla (sin eso `sesion_retirada()` deja de detectar) lo fija P5.

## 17. Condiciones de las auditorías (ronda 1)

`auditor-de-plan`: APROBADO CON CONDICIONES. `auditor-fable`: APROBADO CON CONDICIONES, «Modelo: Fable 5.2
(claude-fable-5-2)».

| # | Condición | Quién | Dónde queda |
|---|---|---|---|
| R1 | La guardia no usa `sesion_vigente()`, que `labden_app` no ejecuta; usa `modo_actual() IS NOT NULL`, sin permisos nuevos | las dos (1) | T1, pruebas 18 y 19 |
| R2 | Confirmar solo si `c.error` está vacío y el status es menor que 400; liberar en `finally`; error si falla el `COMMIT` | las dos (2) | T1, pruebas 20 a 22, mutaciones |
| R3 | `tocar_sesion` en una transacción corta, para no bloquear la fila de la sesión durante la petición | Fable (3) | T1, T4, prueba 23, mutaciones |
| R4 | `log_parameter_max_length = 0` en el servidor: la API lo comprueba al arrancar y va a `LISTA-ARRANQUE.md` | `auditor-de-plan` (3) | T8, prueba 9, riesgos, archivos |
| R5 | OK de David para `pg` como dependencia de producción | las dos (4 y recomendación 6) | D-P4-3 |

Recomendaciones aplicadas: comprobar `current_user`, `rolsuper` y `rolbypassrls` al arrancar;
`log_parameter_max_length_on_error = 0` en la prueba 7; descripción exacta de la política de `persona_laboratorio`;
alcance de la plantilla y de GEN-042 en rutas públicas; la gracia anclada por una prueba (24); la pista de tiempo en
D-P4-1; la fila de AMENAZAS; la revisión experta antes de la ola 1b.
