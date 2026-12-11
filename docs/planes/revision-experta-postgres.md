# Paquete para la revisión experta de PostgreSQL

- **Para quién:** una persona experta en seguridad de PostgreSQL: seguridad por filas, roles, funciones
  `SECURITY DEFINER`, disparadores y concurrencia. Se le contrata por pocas horas.
- **Pedido por:** David, 2026-12-11 (D-0008-11 y la sección «Pendiente» de ADR-0002). La revisión va **antes de abrir la
  ola 1a a usuarios** y empieza por la migración `0003`. No bloqueó fusionar P3a, porque no hay datos reales y un error
  se corrige con una migración nueva.
- **Estado:** listo para enviar. **No se ha enviado a nadie.** Cuándo y a quién se envía lo decide David.
- **Qué se revisa:** las migraciones `0001` a `0003`, fusionadas en `dev` con el PR #23 (commit `baed4b9`).
- **Tiempo estimado:** de 4 a 6 horas. La primera sesión cubre de `0001` a `0003`. Si sobra tiempo, o en una segunda
  sesión, sigue con P3b (permisos, invitaciones y sellos) y P3c (instalación), cuando estén fusionados.

## 0. Resumen para David (en llano)

**Qué es esto.** Es la carpeta que se le entrega a la persona experta. Su pregunta de fondo es: ¿la base de datos, por sí
sola, impide que un laboratorio vea o cambie datos de otro, y que alguien entre sin haber pasado su contraseña y su
segundo factor, aunque el código de la aplicación tenga un error?

**Qué ya revisaron los agentes.** `auditor-fable` revisó el plan y, como código, la migración 0003: tres rondas, al final
APROBADO. `revisor-seguridad` y `revisor-spec` revisaron las tres migraciones, también en tres rondas, y no quedó nada
importante abierto. Hay 232 pruebas contra una base PostgreSQL real, y todas pasan.

**Por qué hace falta una persona.** Todos los revisores hasta ahora son modelos de IA, y comparten puntos ciegos. Una
persona experta conoce trucos de PostgreSQL que no aparecen en las pruebas: mensajes de error que filtran datos, cómo
se comportan los disparadores bajo carga y cómo cambian las cosas en Cloud SQL. Las preguntas de la sección 5 apuntan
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
| `0003_nucleo_de_sesion.sql` (641 líneas) | **El centro.** Los laboratorios, quién pertenece a cuál, la bitácora (donde nada se borra ni se cambia), las sesiones abiertas y las funciones que, a partir del token, deciden quién eres y en qué laboratorio estás. | Crea `laboratorios`, `persona_laboratorio`, `tipos_accion`, `bitacora`, `sesiones` y `registro_sesiones`. Las tres primeras con datos por laboratorio llevan `ENABLE` y `FORCE ROW LEVEL SECURITY`, con políticas por cuenta de servicio. `sesiones` y `registro_sesiones` no llevan seguridad por filas porque la aplicación no tiene ningún privilegio sobre ellas (ADR-0002, «Tablas globales»). Tiene 18 `SECURITY DEFINER`: el resolutor `sesion_resolver(p_alta)` y sus derivados (`sesion_vigente`, `sesion_vigente_para_alta`, `sesion_pendiente`, `sesion_actual`, `laboratorio_actual`, `modo_actual`, `relacion_actual` y `mis_laboratorios`), más `tocar_sesion`, `registrar_evento` y `escribir_bitacora`, y los disparadores `validar_sesion` (las reglas de la sesión), `registrar_sesion` (el rastro con operación alta, cambio o baja, y las entradas de acompañamiento) y `solo_agregar` (la bitácora y el rastro solo aceptan registros nuevos). |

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
- **Cuentas de base separadas** (tabla de la sección 2). Ninguna cuenta de servicio es superusuario, tiene `BYPASSRLS`
  ni es dueña de tablas.
- **Tablas globales en una lista cerrada.** Las tablas con `laboratorio_id` llevan `FORCE ROW LEVEL SECURITY`.
- **Acompañamiento de solo lectura**, impuesto por la base. Es el modo en que un operador de la plataforma entra a un
  laboratorio, por 15 minutos. La base anota en la bitácora el inicio, la renovación y el fin.
- **Límites de la sesión que impone la base.** Una sesión no cambia de persona, modo, laboratorio ni hora de
  autenticación. Su vencimiento nunca crece (y no admite nulo). Una sesión retirada no vuelve a valer.
- **Desvíos aprobados por David** (D-P3-2, 2026-12-11): los cinco que lista la nota posterior del ADR. Uno de ellos:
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

**Riesgos ya anotados y aceptados** (`docs/AMENAZAS.md`): la cuenta `labden_dueno` puede saltarse cualquier regla de la
base (es la dueña). La defensa es guardar bien su clave, registrar cada uso y, en la ola 1b, la cadena de huellas de la
bitácora (D-AUD-10). Queremos su opinión sobre esa decisión en la pregunta 6.

**Recomendaciones que se dejaron para pasos posteriores:**
- P3b: unicidad con restricciones y no con `NOT EXISTS`, y `EXPLAIN` de tres tablas con política.
- P3c: comprobar que la base es UTF8 (de eso depende `pg_unicode_fast`) y el permiso de Cloud SQL.
- P5 y P6: retención y limpieza de la bitácora y de `registro_sesiones`, y fin del acompañamiento al retirar a un
  operador.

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
| 8 | `docs/AMENAZAS.md` | Riesgos aceptados | 5 min |

La prueba de concepto original (`pruebas/poc/adr-0002/`) es el antecedente: un esquema mínimo con 86 comprobaciones en
SQL. Las migraciones reales la sustituyen, pero sirve para entender la intención.

## 6. Cómo correr todo en local (sin nube ni datos reales)
Requisitos: Docker, Node 24 (`.nvmrc`) y Git. No hace falta ningún secreto: las contraseñas de las cuentas de base se
generan al azar en cada corrida, y la base vive en un contenedor desechable con el puerto solo en `127.0.0.1`.

```sh
npm ci --ignore-scripts
npm run pruebas:base                   # migraciones reales + todas las pruebas con base (PostgreSQL 18.6 fijado por digest)
pruebas/poc/adr-0002/correr.sh         # la prueba de concepto original (psql dentro del contenedor)
```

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
   forma explotable?
3. ¿El token puede aparecer en `pg_stat_activity` de otra conexión, en los registros del servidor, en
   `pg_stat_statements` o en un mensaje de error? Hoy se envía como parámetro enlazado, con
   `log_parameter_max_length = 0`.
4. `sesiones` y `registro_sesiones` llevan `laboratorio_id` pero no seguridad por filas: la aplicación no tiene ningún
   privilegio sobre ellas y solo las tocan las funciones. ¿Es aceptable o conviene `FORCE` con políticas de todos modos?

**Funciones `SECURITY DEFINER` y cuentas de base**
5. ¿Cada función `SECURITY DEFINER` fija `search_path`, sin `EXECUTE` para `PUBLIC`, y toma persona, laboratorio y modo
   de la sesión y no de un argumento? Las excepciones son las de `labden_auth`, que están listadas. ¿Se puede abusar de
   alguna con un argumento armado, por ejemplo `registrar_evento` con un objeto de otro laboratorio, o
   `tiene_factor(p_persona)` para saber si una cuenta ajena tiene factor?
6. Modelo de cuentas: `labden_dueno` es dueña de las tablas, con `FORCE ROW LEVEL SECURITY`; `labden_funciones` es dueña
   de las funciones; `labden_dueno` puede hacer `SET ROLE labden_funciones` sin heredar sus permisos.
   - ¿Hay un camino para que una cuenta de servicio (`labden_app`, `labden_auth` o `labden_respaldo`) gane
     privilegios, cree objetos, use tablas temporales o cambie la estructura?
   - ¿Los privilegios por defecto (`pg_default_acl`) amplían algo?
   - **Riesgo aceptado** (`docs/AMENAZAS.md`): quien tenga la clave de `labden_dueno` puede saltarse todo. ¿Ves un diseño
     razonable que lo reduzca? Por ejemplo, separar la cuenta que migra de la dueña de la bitácora, o quitar el
     `SET TRUE` de T3 después de migrar.
7. La bitácora y `registro_sesiones` solo aceptan registros nuevos, por disparadores; además, `labden_dueno` no tiene
   `UPDATE`, `DELETE` ni `TRUNCATE` sobre ellas, salvo `UPDATE (id)` por la llave foránea. ¿Hay algún camino fuera de
   `labden_dueno`? Por ejemplo `session_replication_role`, acciones referenciales en cascada o `ALTER … DISABLE
   TRIGGER` desde otra cuenta.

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
10. `renovada_de` usa `ON DELETE SET NULL`, con un disparador que solo admite ese cambio. ¿Es correcto con la acción
    referencial ejecutándose bajo `FORCE` y con los permisos del dueño?
11. Modo acompañamiento (operador de la plataforma en un laboratorio, solo lectura, 15 minutos): ¿hay alguna forma de
    escribir en ese modo, directa o por una función? ¿El rastro de inicio, renovación y fin en `registrar_sesion` cubre
    todos los caminos, incluido un `DELETE` de la sesión?
12. `sesiones` tiene `fillfactor = 80` para que `tocar_sesion` (que actualiza `ultimo_uso` en cada petición) haga
    actualizaciones HOT. ¿Es razonable, o la frecuencia de esas escrituras pide otro diseño?

**Datos de las cuentas**
13. El correo se guarda `COLLATE "C"` con un `CHECK` que exige que ya venga normalizado (`pg_unicode_fast` y NFC). ¿Puede
    entrar el mismo correo dos veces con distinta forma (mayúsculas especiales, compatibilidad Unicode,
    `ǅ`/`ǆ`, sigma final)? ¿Depende de algo de la base, como la codificación o la versión de ICU?

**Operación**
14. ¿Qué cambia en **Cloud SQL para PostgreSQL 18** (Google Cloud, México)? Por ejemplo:
    - `cloudsqlsuperuser` y crear roles sin superusuario real;
    - `FORCE` sobre el dueño y `GRANT … WITH INHERIT FALSE, SET TRUE`;
    - `sha256()`, `uuidv7()` y `pg_unicode_fast`;
    - Query Insights y `pgaudit` guardando valores de parámetros.

    ¿Qué clases de `pgaudit` recomiendas para registrar el uso de `labden_dueno` sin guardar datos personales?
15. Respaldo: `labden_respaldo` lee todo por políticas explícitas (no `BYPASSRLS`) con
    `pg_dump --enable-row-security`. ¿Es sólido? ¿Qué pasa con una tabla nueva sin su política? (Se respaldaría vacía
    sin error.)
16. Rendimiento: en la prueba de concepto, contar las filas de un laboratorio entre 200,000 tardó milisegundos. ¿Ves
    algún índice que falte, o una política que impida usar índices?

## 8. Qué entregar
Un documento corto con:
- las respuestas a las 16 preguntas (sí / no / duda, con el caso);
- los hallazgos por severidad:
  - **crítico:** un laboratorio ve o cambia datos de otro, alguien entra sin pasar su factor, o una cuenta de servicio
    gana privilegios;
  - **importante:** falla una regla de la sesión o de la bitácora;
  - **menor:** lo demás;
- lo que no alcanzó a revisar.

Los hallazgos se corrigen con migraciones nuevas (las fusionadas no se editan), y cada corrección trae su prueba.

## 9. Qué no hay en el repositorio
Ningún dato real, ninguna credencial y ninguna conexión a la nube. Si algo de eso aparece, es un hallazgo crítico.
