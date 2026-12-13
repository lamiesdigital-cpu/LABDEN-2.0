# Plan: P4, capa de datos de la API

- **Estado:** borrador para `auditor-de-plan` y `auditor-fable` (`AGENTS.md` §2). Después lo revisa David antes de
  construir (David, 2026-12-12).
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

- **T1. Una transacción por petición, solo para rutas con permiso.** La guardia del registro de P1 sabe qué permiso
  declara la ruta. Para una ruta pública no abre nada. Para una con permiso, abre la transacción, resuelve la sesión,
  comprueba el permiso, pasa el cliente al manejador y confirma al terminar; si algo falla, la deshace. Así la sesión,
  el permiso y los datos se leen en la misma transacción, y el orden de GEN-016 sale solo: sin sesión, 401; sin
  permiso, 403; recurso ajeno o inexistente, 404 (lo decide la seguridad por filas: el repositorio no encuentra la fila).
- **T2. El envoltorio vive en `apps/api/src/datos/` y es la única pieza que llama a `set_config`.** Expone
  `conSesion(token, trabajo)`; el resto de la API recibe un ejecutor de consultas ya atado a esa transacción. Los
  repositorios no ven el token ni el cliente de `pg`.
- **T3. El token se lee solo de la cookie `__Host-labden-sesion`** (ADR-0008, tabla de primitivas). Antes de ir a la
  base se comprueba su forma (base64url de 43 caracteres, 256 bits); si no cuadra, 401 sin consulta. Nunca se acepta
  de una cabecera, del cuerpo ni de la URL.
- **T4. `tocar_sesion()` se llama una vez por petición**, después de resolver la sesión y antes del permiso, dentro de
  la misma transacción (ADR-0002, «el último uso lo mueve la aplicación»).
- **T5. Verificador de permisos:** `SELECT labden.tiene_permiso($1)` dentro de la transacción de la petición. La
  función ya exige modo normal y el estado del factor (P3b). Sin caché: GEN-014 pide consultar en cada petición.
- **T6. Sin sesión válida, la respuesta es siempre la misma:** 401 `SIN_SESION` con un mensaje constante («Inicia
  sesión para continuar»), haya o no cookie, sea el token inventado, vencido o retirado. No revela cuál de los casos fue.
- **T7. Base caída o error al resolver la sesión = acceso negado** (GEN-045): 503 `SERVICIO_NO_DISPONIBLE`, sin
  detalles, y nunca se ejecuta el manejador. El error se registra con su código, sin la consulta ni sus valores.
- **T8. Grupo de conexiones de `labden_app`:** `LABDEN_BD_APP_URL`, validada al arrancar (GEN-150). Fuera de local,
  TLS con verificación del certificado (`rejectUnauthorized: true` y la CA del servidor por variable); en local, el
  mismo criterio de `motivoNoLocal` de P3c. La API se niega a arrancar si la URL trae otra cuenta que no sea
  `labden_app`. Los tiempos máximos de transacción e inactividad ya están en la cuenta (`db/roles.ts`, C6); la API
  los comprueba al arrancar leyendo `current_setting` y se niega si faltan.
- **T9. Puerto de aviso de reutilización:** una interfaz `AvisoDeReutilizacion` con un método que recibe el token.
  P4 trae solo la implementación falsa (registra la llamada, para las pruebas) y una que **falla cerrada** si no está
  configurada: responde 401 y registra un error. P5 trae la real, contra su ruta interna.
- **T10. Rutas de prueba solo en las pruebas.** Para probar 401, 403 y 404 de punta a punta antes de que existan rutas
  de módulos, `crearAplicacionApi` acepta, solo desde las pruebas, módulos de rutas adicionales. En producción no se
  monta ninguno. Las rutas de prueba usan el envoltorio, el verificador y un repositorio reales, sobre tablas que ya
  existen: `laboratorios` (la seguridad por filas deja ver solo la fila del laboratorio de la sesión) y
  `persona_laboratorio` (solo las relaciones de ese laboratorio), con un permiso que ya existe en el catálogo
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

**Flujo en la API:** si `sesion_vigente()` no devuelve fila, la guardia llama a `sesion_retirada()` en la misma
transacción. Si es `true`, llama al puerto de aviso (T9) **después** de deshacer la transacción, y responde 401 igual
que en T6. Si el aviso falla, responde igual y registra el error: la persona no recibe otra respuesta, y el cierre de
sesiones lo reintenta el siguiente uso del mismo token.

## 5. Regla de lint (estilo, regla 3)

En `eslint.config.js`: `no-restricted-imports` de `pg` en todo `apps/` y `packages/`, salvo `apps/api/src/datos/**`
(el envoltorio y el grupo) y `apps/api/src/**/*.repositorio.ts`; y un `no-restricted-syntax` que prohíbe llamar a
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
| 5 | En acompañamiento, una ruta con permiso recibe 403, porque `tiene_permiso` exige modo normal. Que la base rechace la escritura en acompañamiento ya lo prueban P3a y P3b; `labden_app` no tiene hoy escritura directa en ninguna tabla | GEN-110, ADR-0002 | con base |
| 6 | El token no aparece en `pg_stat_activity` visto desde otra conexión de `labden_app` mientras corre una consulta lenta | ADR-0002 C1 | con base, con `pg` |
| 7 | Con `log_statement = all` y `log_parameter_max_length = 0`, el token no aparece en el registro del servidor; **control:** con `log_parameter_max_length = -1` sí aparece (la prueba puede fallar) | ADR-0002 C1 | con base, con `pg` |
| 8 | Una transacción que se pasa del tiempo máximo se corta, la petición responde sin detalles y la conexión vuelve sana al grupo | ADR-0002 C6 | con base (con el tiempo bajado solo en esa conexión) |
| 9 | La API se niega a arrancar sin `LABDEN_BD_APP_URL`, con otra cuenta, sin TLS fuera de local o sin los tiempos máximos en la cuenta | GEN-132, GEN-150, T8 | sin base y con base |
| 10 | Base caída: 503 sin detalles y el manejador no corre | GEN-045, T7 | con base (grupo apuntando a un puerto cerrado) |
| 11 | `sesion_retirada()`: `true` solo fuera de la gracia; `false` sin token, inventado, vigente, dentro de la gracia, vencido y borrado; no devuelve nada más; `labden_auth` y PUBLIC no la ejecutan | GEN-042, A2 | con base, en SQL |
| 12 | Un token retirado fuera de la gracia llama al puerto de aviso una vez, con ese token, después de deshacer la transacción, y responde 401 igual que en la prueba 1; uno dentro de la gracia sigue funcionando y no avisa | GEN-042 | con base, con el puerto falso |
| 13 | Si el puerto de aviso falla o no está configurado, la respuesta sigue siendo 401 y el error se registra sin el token | GEN-042, GEN-045 | sin base |
| 14 | El token no aparece en el registro de la API ni en ningún error, en ninguna de las pruebas anteriores | estilo regla 9, `AGENTS.md` §4 | con base |
| 15 | `tocar_sesion` mueve el último uso en cada petición con permiso y no en una ruta pública | ADR-0002 | con base |
| 16 | Una ruta pública (`/salud`) no abre transacción ni consulta la base | T1 | sin base |
| 17 | La regla de lint rechaza `pg` fuera de los repositorios y `set_config` fuera del envoltorio | estilo regla 3 | sin base |
| 18 | La matriz de permisos y la evidencia de BD suman `sesion_retirada` (ejecutable solo por `labden_app`) | Q10 | con base |

**Mutaciones** que deben hacer fallar al menos una prueba: escribir el token en el texto de la consulta; fijar
`app.sesion` sin `true`; quitar la comprobación de forma del token; llamar al manejador antes del permiso; cachear el
permiso entre peticiones; devolver otro cuerpo para el token retirado; avisar antes de deshacer la transacción;
quitar `tocar_sesion`; aceptar el token desde una cabecera.

## 7. Evidencia de BD

Es cambio grande (función nueva y `GRANT`). El PR pega la salida de `docs/plantillas/EVIDENCIA-BD.sql` por los dos
caminos desde cero, con atención a las secciones 11 a 13 (la función nueva, `SECURITY DEFINER`, `search_path` fijo y
nada para PUBLIC) y a la 17 (la suma de 0011).

## 8. Orden de trabajo

1. Pruebas de la migración 0011 (prueba 11) → verlas fallar → la migración → matriz y evidencia.
2. Pruebas sin base del envoltorio, la configuración y el puerto (9, 13, 16) → verlas fallar → `apps/api/src/datos/`,
   `apps/api/src/sesion/`, `apps/api/src/permisos/`.
3. Pruebas con base de la API (1 a 8, 10, 12, 14, 15) y la plantilla adaptada → verlas fallar → la guardia con sesión,
   el verificador real y las rutas de prueba.
4. Regla de lint y su prueba (17).
5. Mutaciones, `verificar`, `pruebas:base` dos veces, evidencia de BD, revisores.

## 9. Criterios de aceptación

- Las 18 pruebas en verde; `pruebas:base` dos veces seguidas sin omitidas; `verificar` en verde.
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
- **Aviso de reutilización perdido:** si el servicio de inicio de sesión no responde, las sesiones de la persona no se
  cierran en ese momento. El siguiente uso del token vuelve a avisar. P5 decide si guarda el aviso para reintentarlo.
- **Rutas de prueba en el código de la API:** la puerta para montarlas existe en `crearAplicacionApi`. Se cierra
  porque el arranque (`arranque.ts`) nunca la usa, con una prueba que lo comprueba.

## 11. Ajustes al plan general y deudas anotadas

- El plan general dice «pregunta a una función si ese token corresponde a una sesión retirada»: aquí se fija su nombre
  (`sesion_retirada`), que no recibe argumentos y que avisa después de deshacer la transacción.
- La gracia de 30 segundos queda escrita en dos funciones (0003 y 0011). Si cambia, cambian las dos en la misma
  migración.
- **Ratificación de David (2026-12-12) de los ajustes de P3c**, para el registro del plan de P3
  (`docs/planes/cimientos-p3-base.md`, sección 20): la instalación anota la emisión del enlace en el registro de la
  cuenta; el registro de la cuenta no devuelve nada en acompañamiento; la instalación no convierte en operador una
  cuenta que ya existe. Se anota en ese plan en este mismo PR.

## 12. Números que son propuesta

- Tamaño del grupo de conexiones: 10 por instancia; tiempo para obtener una conexión: 5 segundos. Se ajustan al medir.
- Los tiempos máximos de transacción (30 s) e inactividad (10 s) ya son propuesta de ADR-0002 y no cambian aquí.

## 13. Decisiones abiertas para David

- **D-P4-1. Qué responde la API ante un identificador reutilizado.** Propuesta: el mismo 401 que cualquier sesión no
  válida (T6), sin decir que se detectó un robo. La persona legítima se entera por el cierre de sus sesiones y por el
  registro de su cuenta (ACC-081, en P5). Alternativa: un 401 con otro código. La propuesta no da pistas a quien robó
  el token.
- **D-P4-2. Si el aviso al servicio de inicio de sesión falla.** Propuesta: responder igual, registrar el error y
  esperar al siguiente uso del token (sección 10). Alternativa: que P5 guarde avisos pendientes y los reintente.

## 14. Nivel de riesgo y revisión

| PR | Nivel | Por qué | Revisores | Auditorías |
|---|---|---|---|---|
| Este plan | alto | plan que toca autenticación, permisos y aislamiento | `revisor-spec` | `auditor-de-plan` y `auditor-fable` |
| P4 | alto | migración 0011, autenticación, permisos, lint, `package.json` | `revisor-spec`, `revisor-seguridad`, `auditor-fable` (código, como en 0003, P3b y P3c) | la de este plan |

`verificador`: toca la API, así que corre las pruebas de la API en aislamiento antes de fusionar.

## 15. Archivos

- `db/migraciones/0011_identificador_retirado.sql`
- `apps/api/src/datos/` (grupo y envoltorio), `apps/api/src/sesion/` (cookie, guardia y aviso), `apps/api/src/permisos/`
  (verificador), `apps/api/src/aplicacion.ts`, `apps/api/src/arranque.ts`, `apps/api/package.json` (`pg`, que ya está
  en el repositorio, como dependencia de la API: no es dependencia nueva)
- `packages/servidor/src/permisos.ts` (la guardia acepta el paso de sesión antes del permiso) y `errores.ts`
  (`SIN_SESION`, `SERVICIO_NO_DISPONIBLE`, `NO_ENCONTRADO` como error de negocio)
- `eslint.config.js`
- `pruebas/con-base/api/`, `pruebas/sin-base/`, `pruebas/plantillas/aislamiento-api.prueba.ts` (adaptada),
  `pruebas/con-base/apoyo/` (levantar la API), `pruebas/con-base/apoyo/matriz-esperada.json`
- `docs/planes/cimientos-ola-1a-2026-12-10.md` (ajuste de P4) y `docs/planes/cimientos-p3-base.md` (ratificación)

## 16. Registro de cambios de este plan

- 2026-12-12: versión inicial, para `auditor-de-plan` y `auditor-fable`.
