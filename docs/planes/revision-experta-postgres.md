# Paquete para la revisión experta de PostgreSQL

- **Para quién:** una persona experta en seguridad de PostgreSQL: seguridad por filas, roles, funciones
  `SECURITY DEFINER`, disparadores y concurrencia. Se le contrata por pocas horas.
- **Pedido por:** David, 2026-12-11 (D-0008-11 y la sección «Pendiente» de ADR-0002). La revisión va **antes de abrir la
  ola 1a a usuarios** y empieza por la migración `0003`. No bloqueó fusionar P3a, porque no hay datos reales y un error
  se corrige con una migración nueva.
- **Estado:** listo. **No se ha enviado a nadie:** el envío lo hace David, y cuándo y a quién lo decide él. El
  2026-12-12 decidió que este documento no pasa por `auditor-de-plan` ni `auditor-fable`, porque no es un plan de
  cambio. La sección 10 son recomendaciones para el envío.
- **Qué se revisa:** las migraciones `0001` a `0003`, fusionadas en `dev` con el PR #23 (commit `baed4b9`).
- **Tiempo estimado:** de 4 a 6 horas. La primera sesión cubre de `0001` a `0003`. Si sobra tiempo, o en una segunda
  sesión, sigue con P3b (permisos, invitaciones y sellos) y P3c (instalación), cuando estén fusionados.

## 0. Resumen para David (en llano)

**Qué es esto.** Es la carpeta que se le entrega a la persona experta. Su pregunta de fondo tiene dos partes:
- Si la API (`labden_app`) tiene un error, ¿la base sigue impidiendo que un laboratorio vea o cambie datos de otro, y
  que se use una sesión que no pasó su segundo factor?
- El servicio de inicio de sesión (`labden_auth`) es el que comprueba contraseña y factor; la base no puede hacerlo. Si
  ese servicio tiene un error o lo comprometen, ¿hasta dónde llega el daño, y qué conviene encerrar dentro de la base?
  Hoy, por diseño, puede abrir sesiones a nombre de cualquiera (pregunta 17).

**Qué ya revisaron los agentes.** `auditor-fable` revisó el plan y, como código, la migración 0003: tres rondas, al final
APROBADO. `revisor-seguridad` y `revisor-spec` revisaron las tres migraciones, también en tres rondas, y no quedó nada
importante abierto. Hay 232 pruebas contra una base PostgreSQL real, y todas pasan.

**Por qué hace falta una persona.** Todos los revisores hasta ahora son modelos de IA, y comparten puntos ciegos. Una
persona experta conoce trucos de PostgreSQL que no aparecen en las pruebas: mensajes de error que filtran datos, cómo
se comportan los disparadores bajo carga y cómo cambian las cosas en Cloud SQL. Las preguntas de la sección 7 apuntan
justo a eso.

**Qué no le pedimos.** Que revise la aplicación, las pantallas ni la nube: todavía no existen.

## 1. Qué es LABDEN 2.0 (en 5 líneas)
Es un ERP para laboratorios dentales: **un solo sistema para muchos laboratorios** (multi-cliente). Cada fila de datos de
un laboratorio lleva `laboratorio_id`, y es la **base misma** la que impide que un laboratorio vea o toque datos de otro,
aunque el código de la aplicación olvide un filtro. La aplicación no le dice a la base de qué laboratorio es. En cada
transacción solo le entrega el **token opaco de la sesión** (`set_config('app.sesion', $1, true)`, siempre como
parámetro), y la base deriva persona, laboratorio y modo de una tabla de sesiones que la aplicación no puede leer.

## 2. Qué hace cada migración

Las tres corren como `labden_dueno`, que es dueña del esquema y de las tablas y no es superusuario. Las funciones nacen
dentro de `SET LOCAL ROLE labden_funciones`, así que su dueña es otra cuenta (T3). Al final, cada migración revoca
`EXECUTE` de `PUBLIC` sobre todas las funciones del esquema. Ninguna lleva datos de ejemplo, salvo los cuatro tipos de
bitácora que la 0003 reserva a la base.

| Migración | En llano | En técnico |
|---|---|---|
| `0001_cuentas_y_credenciales.sql` (104 líneas) | Las personas que pueden entrar (una por correo), su contraseña y quién es operador de la plataforma. | Tablas globales `cuentas`, `credenciales` y `operadores`, sin `laboratorio_id`. `cuentas.correo` es `COLLATE "C"`, con un `CHECK` de normalización (`normalize(lower(normalize(btrim(correo), NFC) COLLATE pg_unicode_fast), NFC)`) y `UNIQUE`. Políticas por cuenta de servicio sobre `cuentas`; `credenciales` y `operadores` cerradas a la aplicación. El disparador `operadores_validar` es la única `SECURITY DEFINER`. |
| `0002_factores_y_enlaces.sql` (170 líneas) | El segundo factor (código de app o llave de acceso), los enlaces de un solo uso que llegan por correo (por ejemplo, para recuperar la contraseña) y cuatro tablas que usarán los pasos P5 y P6. | Tablas globales sin seguridad por filas: `factores_totp`, `llaves_acceso`, `enlaces`, `intentos`, `retos_webauthn`, `codigos_respaldo` y `concesiones_alta`. Las cuatro últimas nacen **sin ningún privilegio** para `labden_app` ni `labden_auth`; P5 y P6 los abren con su propia migración y su prueba (T8). Tiene tres `SECURITY DEFINER`: `tiene_factor(p_persona)` y los disparadores `llaves_acceso_validar` y `enlaces_validar`. |
| `0003_nucleo_de_sesion.sql` (641 líneas) | **El centro.** Los laboratorios, quién pertenece a cuál, la bitácora (donde nada se borra ni se cambia), las sesiones abiertas y las funciones que, a partir del token, deciden quién eres y en qué laboratorio estás. | Crea `laboratorios`, `persona_laboratorio`, `tipos_accion`, `bitacora`, `sesiones` y `registro_sesiones`. Las tres primeras con datos por laboratorio llevan `ENABLE` y `FORCE ROW LEVEL SECURITY`, con políticas por cuenta de servicio. `sesiones` y `registro_sesiones` no llevan seguridad por filas porque la aplicación no tiene ningún privilegio sobre ellas (ADR-0002, «Tablas globales»). Tiene 18 `SECURITY DEFINER`, entre ellas el resolutor `sesion_resolver(p_alta)` y sus derivados (`sesion_vigente`, `sesion_vigente_para_alta`, `sesion_pendiente`, `sesion_actual`, `laboratorio_actual`, `modo_actual`, `relacion_actual` y `mis_laboratorios`), más `tocar_sesion`, `registrar_evento` y `escribir_bitacora`, y los disparadores `validar_sesion` (las reglas de la sesión), `registrar_sesion` (el rastro con operación alta, cambio o baja, y las entradas de acompañamiento) y `solo_agregar` (la bitácora y el rastro solo aceptan registros nuevos); las otras tres son los disparadores `laboratorios_validar`, `persona_laboratorio_validar` y `bitacora_validar`. |

Las cuentas de base las crea el instalador (`db/roles.ts`), no las migraciones:

| Cuenta | Para qué |
|---|---|
| `labden_dueno` | Aplicar migraciones; es dueña de las tablas |
| `labden_funciones` | Ser dueña de las funciones `SECURITY DEFINER`; no inicia sesión |
| `labden_app` | La API |
| `labden_auth` | El servicio de inicio de sesión; tiene `idle_in_transaction_session_timeout` de 10 s, `lock_timeout` de 5 s y `transaction_timeout` de 30 s |
| `labden_respaldo` | Respaldos, con lectura por políticas explícitas y sin `BYPASSRLS` |

La única pertenencia permitida es T3: `labden_dueno` es miembro de `labden_funciones` con `INHERIT FALSE, SET TRUE,
ADMIN FALSE`. `comprobarPertenencias` detiene la instalación ante cualquier otra pertenencia de una cuenta de servicio.

## 3. Decisiones de los ADR que aplican

Sirve para contrastar el código con lo que se decidió. Si algo de esto es mala idea en sí, también queremos saberlo.

**ADR-0002 (separación entre laboratorios en la base; aceptado el 2026-12-10)**
- **La sesión es la única prueba.** Persona, laboratorio y modo salen de la fila de `sesiones` que corresponde al token,
  nunca de un argumento ni de una variable que la aplicación pueda poner.
- **Cuentas de base separadas** (tabla de la sección 2). Ninguna es superusuario ni tiene `BYPASSRLS`, y ninguna de las
  que usan los servicios en marcha (`labden_app`, `labden_auth`, `labden_respaldo`) es dueña de tablas.
- **Tablas globales en una lista cerrada.** Las tablas con `laboratorio_id` llevan `FORCE ROW LEVEL SECURITY`, salvo
  `sesiones` (exenta en ADR-0002 porque la aplicación no tiene permisos sobre ella) y `registro_sesiones`, que no está
  en esa lista de exentas: es la pregunta 4.
- **Acompañamiento de solo lectura**, impuesto por la base. Es el modo en que un operador de la plataforma entra a un
  laboratorio, por 15 minutos. La base anota en la bitácora el inicio, la renovación y el fin.
- **Límites de la sesión que impone la base.** Una sesión no cambia de persona, modo, laboratorio ni hora de
  autenticación. Su vencimiento nunca crece (y no admite nulo). Una sesión retirada no vuelve a valer.
- **Desvíos aprobados por David** (D-P3-2, 2026-12-11): cinco. Tres están en la nota posterior de ADR-0002 y dos en
  la de ADR-0008 (`cuentas.activa` y `llaves_acceso.confirmado_en`); la lista completa está en el plan de P3, §16. Uno:
  `persona_laboratorio` tiene un identificador propio, que es lo único de la persona que ve la aplicación.

**ADR-0008 (autenticación propia, sin Better Auth; aceptado el 2026-12-11)**
- **2.1, estado del factor fijo en cada sesión:** `pendiente`, `sin_factor` o `pasado`. El estado efectivo tiene en
  cuenta `factor_reiniciado_en`. `pasado` solo nace de una `pendiente` vigente.
- **Un solo resolutor** (`sesion_resolver`) para todas las lecturas de la sesión. Q16: una sesión `sin_factor` de quien
  ya tiene factor deja de valer, salvo para dar de alta el factor (`p_alta`).
- **Carrera entre pasar el factor y reiniciarlo:** las dos operaciones bloquean la fila de la cuenta (`FOR UPDATE`) y
  usan `clock_timestamp()`.
- **2.6, quién lee `sesiones`:** solo las funciones, nunca la aplicación.
- **11, esquema que P3 debe crear.** Decisiones de David D-0008-2 a D-0008-13 en la sección 13 del ADR.

## 4. Qué revisaron ya los agentes (y qué no)

Las rondas y las cifras de esta sección se copiaron de la descripción del PR #23, para que se lean sin acceso al
repositorio. Las rondas 1 y 2 también están en el plan de P3, §20.

| Revisor | Sobre qué | Rondas | Resultado |
|---|---|---|---|
| `auditor-de-plan` | El plan de P3 (`docs/planes/cimientos-p3-base.md`) | 1 | APROBADO CON CONDICIONES (5), aplicadas |
| `auditor-fable` (modelo Fable) | El mismo plan | 1 | APROBADO CON CONDICIONES (8), aplicadas |
| `auditor-fable` | **El código de la migración 0003** | 3 | Ronda 1: APROBADO CON CONDICIONES. Ronda 2: APROBADO. Ronda 3: APROBADO. «Modelo: Fable 5.2 (claude-fable-5-2)» |
| `revisor-seguridad` | Las tres migraciones, `db/*.ts` y las pruebas | 3 | Dos hallazgos importantes, corregidos con su prueba; ninguno abierto |
| `revisor-spec` | El diff completo contra la SPEC y las decisiones | 3 | Sin hallazgos importantes ni discrepancias |

**Lo que `auditor-fable` encontró en la 0003 y se corrigió** (cada corrección con una prueba que fallaba antes):
1. Renovar un acompañamiento con una fila nueva no dejaba entrada en la bitácora.
2. Q16 usaba el estado guardado y no el efectivo: una sesión `pasado` degradada de quien volvió a tener factor seguía
   valiendo.
3. Los vencimientos usaban `statement_timestamp()`, que no avanza dentro de un bloque largo. Se cambió a
   `clock_timestamp()`.

**Lo que encontró `revisor-seguridad` y se corrigió:**
- `UPDATE sesiones SET vence = NULL` revivía una sesión hasta el tope de 12 horas.
- Una URL de conexión mal escrita mostraba la clave en el mensaje de error.

**Lo que ningún agente revisó a fondo:** `auditor-fable` revisó como código solo la 0003; la 0001, la 0002 y `db/roles.ts`
los revisaron `revisor-seguridad` y `revisor-spec`. Nadie lo ha probado en Cloud SQL: solo en PostgreSQL 18.6 de Docker,
fijado por digest. Tampoco hay pruebas de carga ni de concurrencia con muchas conexiones; la carrera del factor se probó
con dos conexiones.

**Riesgo aceptado sobre la cuenta dueña:** `labden_dueno` puede saltarse cualquier regla de la base, porque es la
dueña. `revisor-seguridad` lo encontró en la revisión de P3a. David lo aceptó con su alcance completo (2026-12-11 y
2026-12-12): alterar la bitácora, falsificar sesiones y leer entre laboratorios. En sus palabras, «es irreducible».
Está en `docs/AMENAZAS.md` («Hallazgos conocidos y aceptados», PR #25). Las defensas que dictó David: la clave vive
solo en Secret Manager; la aplicación nunca la usa, solo sirve para aplicar migraciones; cada uso queda en los
registros de auditoría de Cloud SQL (el mecanismo, `pgaudit`, está pendiente al crear la instancia), y en la ola 1b
la cadena de huellas de la bitácora. Desde el 2026-12-12 es requisito obligatorio que esa cadena guarde una huella
fuera del alcance de `labden_dueno` (D-AUD-10 y AUD-062 en `docs/specs/SPEC-AUDITORIA.md`, PR #25). Aun así queremos su opinión en la pregunta 6.

**Recomendaciones que se dejaron para pasos posteriores:**
- P3b: unicidad con restricciones y no con `NOT EXISTS`, y `EXPLAIN` de tres tablas con política.
- P3c: comprobar que la base es UTF8 (de eso depende `pg_unicode_fast`) y el permiso de Cloud SQL.
- P5 y P6: retención y limpieza de la bitácora y de `registro_sesiones`, y fin del acompañamiento al retirar el identificador de la
  sesión (va con el cierre de sesión de P5).

## 5. Qué leer, en este orden
| # | Archivo | Para qué | Tiempo |
|---|---|---|---|
| 1 | `docs/adr/0002-separacion-entre-laboratorios-en-la-base.md` | El diseño y sus amenazas. Leer también sus notas al pie | 30 min |
| 2 | `docs/adr/0008-autenticacion-propia.md`, secciones 1, 2 (2.1 a 2.8), 11 y 13 | Estado del factor, resolutor único, carrera con el reinicio | 30 min |
| 3 | `db/migraciones/0003_nucleo_de_sesion.sql` | **El centro de la revisión** | 1,5 a 2 h |
| 4 | `db/migraciones/0001_cuentas_y_credenciales.sql` y `0002_factores_y_enlaces.sql` | Tablas globales, permisos por columna, normalización del correo | 30 min |
| 5 | `db/roles.ts`, `db/ejecutor.ts`, `db/instalar.ts`, `db/entorno.ts` | Cómo se crean las cuentas, cómo corren las migraciones (como `labden_dueno`, sin superusuario) y cómo se valida la conexión (`sslmode=verify-full` fuera de local) | 20 min |
| 6 | `pruebas/con-base/apoyo/matriz-esperada.json` y `pruebas/con-base/*.prueba.ts` | Qué se afirma hoy y con qué cuenta real se prueba | 30 min |
| 7 | `docs/plantillas/EVIDENCIA-BD.sql` | Consultas de solo lectura para la evidencia: roles, `FORCE`, dueños y permisos | 10 min |

La prueba de concepto original (`pruebas/poc/adr-0002/`) es el antecedente: un esquema mínimo con 86 comprobaciones en
SQL. Las migraciones reales la sustituyen, pero sirve para entender la intención.

## 6. Cómo correr todo en local (sin nube ni datos reales)
Requisitos: Docker, Node 24 (`.nvmrc`) y Git. No hace falta ningún secreto: las contraseñas de las cuentas de base se
generan al azar en cada corrida, y la base vive en un contenedor desechable con el puerto solo en `127.0.0.1`.

```sh
npm ci --ignore-scripts
npm run pruebas:base                   # migraciones reales + todas las pruebas con base (PostgreSQL 18.6 fijado por digest)
pruebas/poc/adr-0002/correr.sh         # la prueba de concepto original (psql dentro del contenedor; imagen sin digest)
```

**Precaución:** estos comandos ejecutan código del repositorio con las variables de entorno de quien los corre, y usan
Docker. Conviene correrlos en una máquina virtual o con un entorno limpio (por ejemplo,
`env -i PATH="$PATH" HOME="$HOME" npm run pruebas:base`; si Docker usa un contexto propio, agregar también
`DOCKER_HOST="$DOCKER_HOST"`). No apuntes `db/instalar.ts` a ninguna otra base: cambia las
contraseñas de las cuentas (`ALTER ROLE … PASSWORD`).

Para explorar a mano, este comando abre una terminal con una base desechable ya migrada (el contenedor se borra al salir):

```sh
node scripts/arnes-aislado.mjs -- sh -c 'LABDEN_BD_ADMIN_URL="$LABDEN_BD_PRUEBA_URL" node db/instalar.ts && exec bash'
# dentro: psql "$LABDEN_BD_PRUEBA_URL" entra como administrador del contenedor;
# sin psql local: docker exec -it "$LABDEN_BD_PRUEBA_CONTENEDOR" psql -U postgres
# las claves de cada cuenta de base están en LABDEN_CLAVE_APP, _AUTH, _DUENO y _RESPALDO
```

## 7. Preguntas concretas
Contestar cada una con **sí / no / duda**. En «no» o «duda», dar el caso concreto: la sentencia y la cuenta que la
ejecuta.

**Aislamiento entre laboratorios**
1. Con la cuenta `labden_app` y el token de una sesión válida del laboratorio A, ¿hay **alguna** forma de leer o cambiar
   una fila del laboratorio B? Pensar en:
   - otras variables de `set_config` y funciones `SECURITY DEFINER` ejecutables;
   - llaves foráneas (que saltan la seguridad por filas) y mensajes de error de `UNIQUE` o de llave foránea;
   - operadores o funciones no `LEAKPROOF` en un `WHERE` que filtren datos por error o por tiempo;
   - `EXPLAIN`, `pg_stats` y estadísticas.
2. ¿Las políticas evalúan `laboratorio_actual()` una vez por consulta (con `(SELECT …)` como InitPlan) y no por fila?
   `sesion_resolver()` está declarada `STABLE` pero usa `clock_timestamp()` (a propósito, por la condición 3 de
   `auditor-fable`). ¿Esa combinación puede dar resultados distintos dentro de una misma consulta y causar daño, o hay
   que declararla `VOLATILE`? ¿Puede una consulta larga seguir viendo la sesión vigente después de su vencimiento, de
   forma explotable? Hay tres InitPlan por consulta (`laboratorio_actual`, `relacion_actual` y `modo_actual`), cada uno
   con su `clock_timestamp()`: ¿las lecturas parciales fallan cerradas? Pedimos un `EXPLAIN (ANALYZE)` de una consulta
   con política sobre `laboratorios` y `persona_laboratorio`.
3. ¿El token puede aparecer en `pg_stat_activity` de otra conexión, en los registros del servidor, en
   `pg_stat_statements` o en un mensaje de error? Se envía como parámetro enlazado. Las pruebas fijan
   `log_parameter_max_length = 0`; en Cloud SQL falta confirmarlo. ¿Puede la aplicación fijar `app.sesion` para toda
   la sesión (sin `true`), y qué pasa con un intermediario de conexiones (por ejemplo, el pooler de Cloud SQL) si lo
   olvida? ADR-0002 lo prohíbe, pero nada en la base lo impide.
4. `sesiones` y `registro_sesiones` llevan `laboratorio_id` pero no seguridad por filas: la aplicación no tiene ningún
   privilegio sobre ellas y solo las tocan las funciones. ¿Es aceptable o conviene `FORCE` con políticas de todos modos?

**Funciones `SECURITY DEFINER` y cuentas de base**
5. ¿Cada función `SECURITY DEFINER` fija `search_path`, sin `EXECUTE` para `PUBLIC`, y toma persona, laboratorio y modo
   de la sesión y no de un argumento? `tiene_factor(p_persona)` recibe una persona, pero no se concede a ninguna cuenta
   de servicio (solo la usan otras funciones). ¿Se puede abusar de alguna con un argumento armado, por ejemplo
   `registrar_evento` con un objeto de otro laboratorio? ¿Sobra algún privilegio de `labden_funciones`, por ejemplo el
   `UPDATE` de la tabla completa de `persona_laboratorio` (el disparador limita las columnas) o el `DELETE` sobre los
   factores?
6. Modelo de cuentas: `labden_dueno` es dueña de las tablas, con `FORCE ROW LEVEL SECURITY`; `labden_funciones` es dueña
   de las funciones; `labden_dueno` puede hacer `SET ROLE labden_funciones` sin heredar sus permisos.
   - ¿Hay un camino para que una cuenta de servicio (`labden_app`, `labden_auth` o `labden_respaldo`) gane
     privilegios, cree objetos, use tablas temporales o cambie la estructura?
   - ¿Los privilegios por defecto (`pg_default_acl`) amplían algo?
   - **Riesgo aceptado** (sección 4): quien tenga la clave de `labden_dueno` puede saltarse todo. Lo aceptamos como
     irreducible; ¿ves, aun así, un diseño razonable que lo reduzca? Por ejemplo, separar la cuenta que migra de la dueña de la bitácora, o quitar el
     `SET TRUE` de T3 después de migrar.
7. La bitácora y `registro_sesiones` solo aceptan registros nuevos, por disparadores; además, `labden_dueno` no tiene
   `UPDATE`, `DELETE` ni `TRUNCATE` sobre ellas (sobre `bitacora` conserva `UPDATE (id)`, por la llave foránea). ¿Hay algún camino fuera de
   `labden_dueno`? Por ejemplo `session_replication_role`, acciones referenciales en cascada o `ALTER … DISABLE
   TRIGGER` desde otra cuenta. Nota: la acción referencial `ON DELETE CASCADE` de `retos_webauthn` corre con
   los permisos del dueño, así que un `DELETE` de `labden_auth` sobre `sesiones` borra filas de una tabla sobre la que
   no tiene permisos. ¿Es aceptable?

**Disparador de sesiones (`validar_sesion`) y concurrencia**
8. ¿El disparador hace cumplir todas las reglas de ADR-0002 («Límites de la sesión que impone la base») y de ADR-0008
   2.1? En especial:
   - una sesión no cambia de persona, modo, laboratorio ni hora de autenticación;
   - el vencimiento nunca crece ni pasa a nulo;
   - `intentos_factor` nunca baja;
   - una sesión retirada no se «des-retira»;
   - `pasado` solo nace de una `pendiente` vigente o de una `pasado` efectiva;
   - `factor_pasado_en` contra `factor_reiniciado_en`, con nulos.
9. Carrera entre «pasar el segundo factor» y «reiniciar el factor» (ADR-0008 2.1). ¿Queda alguna intercalación en la que
   una sesión termine `pasado` después de un reinicio sin haber pasado un factor que existía? ¿Hay riesgo de
   interbloqueo con los disparadores de `operadores` y `persona_laboratorio`, que bloquean la misma fila?
10. `renovada_de` usa `ON DELETE SET NULL`, con un disparador que solo admite ese cambio. El `SET NULL` corre como
    `labden_dueno` y dispara `validar_sesion` y `registrar_sesion`, que escriben una fila `cambio` en
    `registro_sesiones` por cada sesión hija. ¿Es correcto el conjunto cuando el `DELETE` lo ejecuta `labden_auth`?
11. Modo acompañamiento (operador de la plataforma en un laboratorio, solo lectura, 15 minutos): ¿hay alguna forma de
    escribir en ese modo, directa o por una función? ¿El rastro de inicio, renovación y fin en `registrar_sesion` cubre
    todos los caminos? Casos: un `DELETE` de la sesión; un acompañamiento que vence por tiempo sin `DELETE`, que nunca
    deja `acompanamiento_fin`; `retirada_en` puesta sin sucesora; `modo_vence` bajado por `UPDATE`. Además,
    `registrar_evento` no comprueba el modo: cuando exista un tipo de acción no reservado, ¿un operador en
    acompañamiento podrá escribir en la bitácora del laboratorio? ¿Debe poder?
12. `sesiones` tiene `fillfactor = 80` para que `tocar_sesion` (que actualiza `ultimo_uso` en cada petición) haga
    actualizaciones HOT. Cada petición dispara además dos disparadores por fila (con `to_jsonb(NEW) - 'ultimo_uso'` y
    consultas a `laboratorios`) y escribe en el primario. ¿Es razonable, o la frecuencia de esas escrituras pide otro
    diseño?

**Datos de las cuentas**
13. El correo se guarda `COLLATE "C"` con un `CHECK` que exige que ya venga normalizado (`pg_unicode_fast`, del
    proveedor integrado, y NFC).
    - ¿Puede entrar el mismo correo dos veces con distinta forma (mayúsculas especiales, compatibilidad Unicode,
      `ǅ`/`ǆ`, sigma final)?
    - ¿La función del `CHECK` es idempotente (`f(f(x)) = f(x)`)? Si no, hay correos que no se pueden guardar.
    - ¿Rechaza alguna forma que produce `normalizarCorreo` en JavaScript (por ejemplo `İ` o la sigma final)?
    - ¿Qué pasa con los datos guardados cuando cambia la versión de Unicode de PostgreSQL en una actualización mayor o
      al restaurar un respaldo?

**Operación**
14. ¿Qué cambia en **Cloud SQL para PostgreSQL 18** (Google Cloud, México)? Por ejemplo:
    - `cloudsqlsuperuser` y crear roles sin superusuario real;
    - `FORCE` sobre el dueño y `GRANT … WITH INHERIT FALSE, SET TRUE`;
    - `sha256()`, `uuidv7()` y `pg_unicode_fast`;
    - Query Insights y `pgaudit` guardando valores de parámetros.

    ¿Qué clases de `pgaudit` recomiendas para registrar el uso de `labden_dueno` sin guardar datos personales?
15. Respaldo: `labden_respaldo` lee todo por políticas explícitas (no `BYPASSRLS`) con
    `pg_dump --enable-row-security`. ¿Es sólido? ¿Qué pasa con una tabla nueva sin su política? (Se respaldaría vacía
    sin error.) `labden_respaldo` inicia sesión y lee, entre laboratorios, `credenciales`, `secreto_cifrado`,
    `token_hash` y `codigos_respaldo`: ¿cómo se acota? Por ejemplo, sin las tablas efímeras (`sesiones`,
    `retos_webauthn`, `intentos`), con restricción de red o con autenticación por IAM.
16. Rendimiento: en la prueba de concepto, contar las filas de un laboratorio entre 200,000 tardó milisegundos. ¿Ves
    algún índice que falte, o una política que impida usar índices?

**Servicio de inicio de sesión y cuentas**
17. **Alcance de `labden_auth`** (la más importante de esta sección). ¿Qué puede lograr una `labden_auth` comprometida o
    con un error, sin conocer ninguna contraseña ni código? Casos que vemos:
    - crear una sesión `pendiente` para cualquier persona con factor, y luego la `pasado` que nace de ella;
    - borrar los factores de otra persona (tiene `DELETE` sobre `factores_totp` y `llaves_acceso`) y abrir una
      `sin_factor` con acceso al laboratorio;
    - abrir un acompañamiento para cualquier operador con factor;
    - `UPDATE` sobre `cuentas` y `credenciales`.

    ¿Qué pasos conviene mover a funciones `SECURITY DEFINER` que lo comprueben dentro de la base? Por ejemplo, que
    borrar un factor exija una sesión `pasado` de esa misma persona.
18. **Bloqueos.** Los disparadores de `operadores`, `persona_laboratorio` y `sesiones` (también al pasar y reiniciar el
    factor) usan `FOR UPDATE` sobre `cuentas`, que choca con el `FOR KEY SHARE` de
    toda llave foránea hacia esa tabla (inserciones en `bitacora`, `credenciales` y `sesiones`). `labden_app` no tiene
    `lock_timeout`. ¿Conviene `FOR NO KEY UPDATE`? ¿Hace falta `lock_timeout` para `labden_app`?
19. **Tiempos por cuenta.** `transaction_timeout`, `idle_in_transaction_session_timeout` y `lock_timeout` se fijan con
    `ALTER ROLE … SET`, pero la propia cuenta puede cambiarlos con `SET`. ¿Cómo se imponen de verdad (opciones de la
    instancia, pooler), o basta como defensa contra descuidos?
20. **Contraseñas de las cuentas en los registros.** `db/roles.ts` cambia las claves dentro de un `DO` con
    `EXECUTE format('ALTER ROLE … PASSWORD %L')`, para que `log_statement` no vea el valor. Con `pgaudit` (clases `role`
    o `ddl` y `log_nested_statements`), `pg_stat_statements.track = all` o `auto_explain` anidado, ¿la clave puede
    quedar en claro? ¿Cómo se rotan sin dejar claves en los registros? ¿Se comprueba
    `password_encryption = scram-sha-256`?
21. **Crecimiento de la bitácora.** `registrar_evento` valida las claves de `p_detalle`, pero no sus valores ni su
    tamaño. La bitácora solo acepta registros nuevos, así que un error o un abuso puede llenar el disco sin que se pueda
    deshacer. ¿Conviene un `CHECK` de tamaño sobre `detalle` y un plan de retención compatible con «solo agregar» (por
    ejemplo, particiones que se desprenden)? Lo mismo para `registro_sesiones`.
22. **Ejecutor de migraciones** (`db/ejecutor.ts`): envía cada migración con el protocolo simple, con el `search_path`
    por defecto, una tabla de sumas de verificación que la dueña puede editar y un bloqueo consultivo de clave fija.
    ¿Ves algo explotable o frágil?

## 8. Qué entregar
Un documento corto con:
- las respuestas a las 22 preguntas (sí / no / duda, con el caso);
- los hallazgos por severidad:
  - **crítico:** con `labden_app`, un laboratorio ve o cambia datos de otro o se usa una sesión que no pasó su factor;
    una cuenta de servicio gana privilegios; o con `labden_auth` se hace algo fuera de lo que lista la pregunta 17;
  - **importante:** falla una regla de la sesión o de la bitácora;
  - **menor:** lo demás;
- lo que no alcanzó a revisar.

Los hallazgos se corrigen con migraciones nuevas (las fusionadas no se editan), y cada corrección trae su prueba.

## 9. Qué no hay en el repositorio
Ningún dato real, ninguna credencial y ninguna conexión a la nube. Si algo de eso aparece, es un hallazgo crítico.

## 10. Cómo se entrega (decide David antes de enviar)
`revisor-seguridad` recomienda lo siguiente; nada de esto está decidido:
- **Un export y no el repositorio:** `git archive` del commit revisado, sin historial y sin `.claude/`, `.sesiones/` ni
  `docs/specs/minado/` (el minado de Web-LABDEN y LID). Antes de enviarlo: `git ls-files` del export y gitleaks sobre él.
- **Confidencialidad firmada**, con el compromiso de no subir el código a herramientas de terceros, incluidos
  asistentes de IA.
- **Un canal privado para el informe**, porque describirá fallas que se pueden explotar.
- **Enlaces rotos en el export:** los ADR y los planes citan archivos de `docs/specs/minado/` y `.claude/`. Si se
  excluyen, esos enlaces no abren. No es una fuga, pero conviene avisarle a la persona experta.
- **Comprobación del export (2026-12-12):** sobre el `git archive` de esta rama, sin `.claude/`, `.sesiones/` ni
  `docs/specs/minado/`, gitleaks no encontró fugas. El commit exacto y el número de archivos están en el PR que fusionó
  este documento.
  Además se buscó a mano: no hay archivos `.env`, llaves ni certificados; no hay rutas de una máquina; las cadenas de
  conexión son de ejemplo (claves como `x` o `secreto-xyz`, dominios `.test` o `127.0.0.1`), y el arnés genera su
  clave al azar en cada corrida; los correos y teléfonos son de ejemplo (`@ejemplo.com`, `55 1234 5678`), y no hay RFC
  ni CURP. Que no haya nombres de laboratorios o clientes reales no se puede demostrar con búsquedas: conviene que
  David lea por encima `docs/specs/`, `docs/adr/` y `docs/planes/` antes de enviar. **Hay que repetirla sobre el commit que se envíe**, porque `dev`
  habrá cambiado.
- **Una versión limpia del paquete:** las secciones 0 y 4 nombran a David, a los agentes y al modelo. Es inofensivo,
  pero conviene decidirlo a propósito.

## 11. Añadido para P5 (David, 2026-12-13)

David agregó al paquete cuatro decisiones del plan de P5 (`docs/planes/cimientos-p5-inicio-sesion.md`, sección 15b, y
la nota del 2026-12-13 de ADR-0008). **Quien revise debe saber de autenticación web, además de PostgreSQL** (sesiones
con cookie, freno de intentos, tokens firmados entre servicios): estas cuatro no se juzgan solo desde la base. Se
revisan cuando P5 esté fusionado, sobre el código y no solo sobre el plan.

| Decisión | Qué se le pregunta |
|---|---|
| **D-P5-2.** Pasado el tope por dirección, el intento se retrasa y se evalúa (no se rechaza sin verificar); el retraso ocupa el cupo de esa dirección con un turno global en la base | ¿El turno resiste peticiones en paralelo y varias instancias? ¿El máximo de 30 evaluados por minuto por dirección se cumple de verdad? ¿El `429` del «reintenta» delata algo de la cuenta? ¿La dirección se toma bien detrás del balanceador (ADR-0008 §3.1)? |
| **D-P5-3.** Elegir laboratorio por la ruta pública `POST /auth/sesion/laboratorio`, y `labden_auth` puede ejecutar `mis_laboratorios()` | ¿Ese permiso amplía lo que `labden_auth` puede hacer (pregunta 17)? ¿Puede una persona elegir un laboratorio donde está suspendida, dada de baja o sin relación? ¿La ruta resiste peticiones falsificadas desde otro sitio? |
| **D-P5-4.** El token de identidad de Google entre servicios se verifica con `jose` 6.3.1, envuelto en un solo módulo | ¿La lista cerrada de algoritmos, el emisor, la audiencia, el vencimiento, la lista de cuentas de servicio y la rotación de llaves bastan? ¿Hay confusión de algoritmos posible? |
| **D-P5-13.** Renovar y elegir laboratorio no aceptan una sesión retirada, ni dentro de los 30 s de gracia | ¿Queda alguna vía para que quien tiene una cookie vieja obtenga un identificador nuevo después de que la persona cambie su contraseña? ¿Dos renovaciones simultáneas pueden dar dos sesiones vivas? |

**Añadido (David, 2026-12-15).** D-P5-14 entra en el mismo paquete, con las mismas condiciones de quién revisa y
cuándo (plan de P5, sección 23).

| Decisión | Qué se le pregunta |
|---|---|
| **D-P5-14.** `labden.ver_invitacion(hash)` (migración 0013): con el hash del token devuelve solo el nombre del laboratorio si la invitación sirve, y `NULL` para cualquier causa de que no sirva; la usa `POST /auth/invitacion/ver`, que la página manda sola al abrir | ¿Ver y aceptar coinciden en todas las causas que no dependen de la persona (prueba 63)? ¿Cuánto revela la diferencia de tiempo dentro de la sentencia, que David aceptó? ¿La función amplía lo que `labden_auth` puede leer más allá del nombre? ¿El freno por origen, que cuenta solo las que no sirven, resiste que alguien pruebe tokens? ¿Un escáner de correo que abre la página causa algún daño además de gastar el cupo de su propia dirección? |

**Añadido (David, 2026-12-15).** El orden único de candados entra en el mismo paquete, con las mismas condiciones de
quién revisa y cuándo: plan de P5, registro del 2026-12-15 (B1) y sección 24.

| Decisión | Qué se le pregunta |
|---|---|
| **Orden único de candados** (arreglo de B1 en P5b; código: `bloquearCuenta` y `bloquearCuentaDelToken` en `apps/auth/src/sesion/sesion.repositorio.ts`). Toda transacción que crea, renueva o borra sesiones, o que cambia la credencial de una persona que ya existe, bloquea primero la fila de esa persona en `labden.cuentas` (`FOR UPDATE`); el disparador de 0003 toma el mismo candado al insertar una sesión. Corre en READ COMMITTED con `lock_timeout` de 5 s para `labden_auth`. La purga lo respeta con `SKIP LOCKED` si la prueba 74 confirma el interbloqueo | ¿El orden cubre todas las transacciones que tocan sesiones o credenciales, también las de la API y las funciones `SECURITY DEFINER`? ¿Quedan órdenes inversos escondidos en disparadores o llaves foráneas (la bitácora del fin de acompañamiento, `renovada_de … ON DELETE SET NULL`, el `FOR KEY SHARE` de las llaves foráneas frente al `FOR UPDATE`)? ¿Basta con READ COMMITTED y este candado frente a una renovación simultánea, o hace falta otro nivel de aislamiento? ¿El `lock_timeout` de 5 s y el 500 que hoy sale de `40P01` y `55P03` son razonables? ¿Saltarse con `SKIP LOCKED` las cuentas ocupadas puede dejar sin purgar filas para siempre? |

**Añadido en P5c (2026-12-16; plan de P5, 24.3, 24.6 y 24.8).** Lo que P5c construyó y quien revise el orden único de
candados debe ver también:

- **La prueba 74 confirmó el interbloqueo** de la purga con los borrados de sesiones (`40P01` en los casos a, b y d,
  con la versión de P5b). El arreglo: el lote elige con `JOIN` a `cuentas … FOR NO KEY UPDATE OF c SKIP LOCKED` y
  borra en la misma sentencia (un CTE), solo las filas elegidas y con su predicado de vencimiento
  (`apps/auth/src/purga/purga.repositorio.ts`, `borrarLoteDeSesiones`). `hastaVaciar` cuenta las elegidas.
- **Lotes nuevos de la purga** (0016): enlaces vencidos hace más de 24 h y filas terminadas de la bandeja de correos,
  con `FOR UPDATE SKIP LOCKED` en la subconsulta y sin tomar la cuenta. El caso (c) depende de que cada transacción de
  `apps/auth` toque una sola fila de `enlaces` o las de una sola persona con su cuenta tomada; si P6 marca varias, se
  revisa.
- **La bandeja de correos de cuenta** (0015; `apps/auth/src/correo/`): tomar bloquea la cuenta con `FOR UPDATE SKIP
  LOCKED` y después la fila; mandar va sin transacción; cerrar bloquea la cuenta con espera y solo actúa sobre su
  propia toma (`intentos` igual al que tomó). ¿Puede un cierre tardío, una toma vencida o dos instancias del vaciado
  mandar el mismo intento dos veces o dejar un enlace que sirva sin correo? ¿El plazo de 30 s de la toma cubre el tope
  de 8 s del correo más el `lock_timeout` del cierre?
- **Cambiar la contraseña revisa la sesión antes de la cola** (excepción a ADR-0008 §3, punto 4, David 2026-12-16):
  la reserva del contador por sesión se devuelve en una transacción aparte si la cola responde 503
  (`devolverReservaDeSesion`, en `apps/auth/src/freno/freno.repositorio.ts`). ¿La devolución relativa (resta uno y
  quita la espera solo si es la que puso esa reserva) es correcta con dos cambios simultáneos de la misma sesión?

## 12. Añadido para P6 (David, 2026-12-18)

David aceptó el 2026-12-18 la recomendación de `auditor-de-plan` y `auditor-fable`: una persona con experiencia en
PostgreSQL **y en autenticación web** revisa el SQL de **P6b y P6c** antes de staging, en este mismo paquete. Se revisa
sobre el código ya fusionado, no sobre el plan (`docs/planes/cimientos-p6-segundo-factor.md`, secciones 8, 9 y 10).

| Qué | Qué se le pregunta |
|---|---|
| **Sello de reconfirmación y comprobante** (P6b): el sello lo escribe solo `labden_auth` tras verificar a la persona; el comprobante lo emite una función de `labden_funciones` que consume el sello, y lo consume otra que revalida con la cuenta del destino bloqueada y hace la acción y la bitácora en la misma transacción | ¿Puede `labden_app` emitir o consumir un comprobante sin el sello, o usar uno de otra persona, operación, laboratorio o sesión? ¿La tabla con `FORCE ROW LEVEL SECURITY` y sus políticas por rol deja algún camino abierto? ¿Leer el comprobante sin bloquear, bloquear la cuenta y después el comprobante deja una carrera? |
| **Sello sin factor** (D-P6-4): un sello aparte, con contraseña, solo para una lista cerrada de operaciones de la propia cuenta | ¿Hay alguna vía para que ese sello abra una acción sobre otra persona o emita un comprobante? |
| **Permisos de `labden_funciones`** (los de P6b y P6c, más los de P6a que estas usan): `INSERT` y `DELETE` en `sesiones`, consumir concesiones, borrar códigos, insertar levantamientos | ¿Algún `GRANT` amplía lo que una función `SECURITY DEFINER` puede hacer más allá de su lista cerrada? ¿Los `search_path` fijos y los `REVOKE EXECUTE … FROM PUBLIC` están completos? |
| **Aplicar el reinicio, cerrar sesiones en un laboratorio y levantar la suspensión** (P6c) | ¿El orden cuenta → comprobante cubre las tablas nuevas (comprobantes, retos, concesiones, códigos)? ¿Un reinicio y un paso de factor simultáneos pueden dejar una sesión `pasado` posterior al reinicio? ¿La sesión tras un reinicio hecho por otra persona queda sin ningún permiso hasta el alta (enmienda de ACC-033 y ADR-0008 del 2026-12-18)? |
