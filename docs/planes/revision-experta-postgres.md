# Paquete para la revisión experta de PostgreSQL

- **Para quién:** una persona experta en seguridad de PostgreSQL (seguridad por filas, roles, funciones
  `SECURITY DEFINER`, disparadores, concurrencia), contratada por pocas horas.
- **Pedido por:** David, 2026-12-11 (D-0008-11 y ADR-0002, «Pendiente»). Va **antes de abrir la ola 1a a usuarios** y
  empieza por la migración `0003`. No bloquea fusionar P3a (no hay datos reales; un error se corrige con una migración
  nueva).
- **Tiempo estimado:** 4 a 6 horas. Primera sesión: 0001 a 0003 (lo de este paquete). Si sobra tiempo o en una segunda
  sesión: P3b (permisos, invitaciones, sellos) y P3c (instalación), cuando estén fusionados.

## 1. Qué es LABDEN 2.0 (en 5 líneas)
Un ERP para laboratorios dentales: **un solo sistema para muchos laboratorios** (multi-cliente). Cada fila de datos de un
laboratorio lleva `laboratorio_id` y la **base misma** impide que un laboratorio vea o toque datos de otro, aunque el
código de la aplicación olvide un filtro. La aplicación no le dice a la base de qué laboratorio es: solo le entrega,
en cada transacción, el **token opaco de la sesión** (`set_config('app.sesion', $1, true)`, siempre como parámetro), y la
base deriva persona, laboratorio y modo de una tabla de sesiones que la aplicación no puede leer.

## 2. Qué leer, en este orden
| # | Archivo | Para qué | Tiempo |
|---|---|---|---|
| 1 | `docs/adr/0002-separacion-entre-laboratorios-en-la-base.md` | El diseño y sus amenazas (cuentas de base, «la sesión es la única prueba», acompañamiento de solo lectura). Leer también sus notas al pie | 30 min |
| 2 | `docs/adr/0008-autenticacion-propia.md`, secciones 1, 2 (2.1 a 2.8) y 11 | Estado del segundo factor fijo en cada sesión, resolutor único `sesion_vigente()`, carrera con el reinicio | 30 min |
| 3 | `db/migraciones/0003_nucleo_de_sesion.sql` | **El centro de la revisión:** `sesiones`, `validar_sesion()`, `sesion_resolver()`, políticas, bitácora de solo agregar | 1,5 a 2 h |
| 4 | `db/migraciones/0001_cuentas_y_credenciales.sql` y `0002_factores_y_enlaces.sql` | Tablas globales sin `laboratorio_id`, permisos por columna | 30 min |
| 5 | `db/roles.ts`, `db/ejecutor.ts`, `db/instalar.ts` | Cómo se crean las cuentas de base y cómo corren las migraciones (como `labden_dueno`, sin superusuario) | 20 min |
| 6 | `pruebas/con-base/apoyo/matriz-esperada.json` y `pruebas/con-base/*.prueba.ts` | Qué se afirma hoy y con qué cuenta real se prueba | 30 min |
| 7 | `docs/plantillas/EVIDENCIA-BD.sql` | Consultas de solo lectura para la evidencia (roles, `FORCE`, dueños, permisos) | 10 min |

La prueba de concepto original (`pruebas/poc/adr-0002/`) es el antecedente: un esquema mínimo con 86 comprobaciones en
SQL. Las migraciones reales la sustituyen; sirve para entender la intención.

## 3. Cómo correr todo en local (sin nube ni datos reales)
Requisitos: Docker, Node 24 (`.nvmrc`), Git. Ningún secreto: las contraseñas de las cuentas de base se generan al azar
en cada corrida y la base vive en un contenedor desechable con el puerto solo en `127.0.0.1`.

```sh
npm ci --ignore-scripts
npm run pruebas:base                   # migraciones reales + todas las pruebas con base (PostgreSQL 18.6 fijado por digest)
pruebas/poc/adr-0002/correr.sh         # la prueba de concepto original (psql dentro del contenedor)
```

Para explorar a mano, abrir una terminal con una base desechable ya migrada (el contenedor se borra al salir):

```sh
node scripts/arnes-aislado.mjs -- sh -c 'LABDEN_BD_ADMIN_URL="$LABDEN_BD_PRUEBA_URL" node db/instalar.ts && exec bash'
# dentro: psql "$LABDEN_BD_PRUEBA_URL" entra como administrador del contenedor;
# sin psql local: docker exec -it "$LABDEN_BD_PRUEBA_CONTENEDOR" psql -U postgres
# las claves de cada cuenta de base están en LABDEN_CLAVE_APP, _AUTH, _DUENO y _RESPALDO
```

## 4. Preguntas concretas
Contestar cada una con **sí / no / duda**, y en «no» o «duda», el caso concreto (sentencia y cuenta que la ejecuta).

**Aislamiento entre laboratorios**
1. Con la cuenta `labden_app` y el token de una sesión válida del laboratorio A, ¿hay **alguna** forma de leer o cambiar
   una fila del laboratorio B? Pensar en: otras variables de `set_config`, funciones `SECURITY DEFINER` ejecutables,
   llaves foráneas (que saltan RLS), mensajes de error de `UNIQUE` o de llave foránea, operadores o funciones no
   `LEAKPROOF` en un `WHERE` que filtren por error o por tiempo, `EXPLAIN`, `pg_stats` y estadísticas.
2. ¿Las políticas evalúan `laboratorio_actual()` una vez por consulta (`(SELECT …)` como InitPlan) y no por fila? ¿La
   volatilidad `STABLE` de `sesion_resolver()` es correcta si dentro usa `clock_timestamp()` o `statement_timestamp()`?
   ¿Puede una consulta larga ver la sesión todavía vigente después de su vencimiento de forma explotable?
3. ¿El token puede aparecer en `pg_stat_activity` de otra conexión, en los registros del servidor, en
   `pg_stat_statements` o en un mensaje de error? (Se envía como parámetro enlazado y `log_parameter_max_length = 0`.)

**Funciones `SECURITY DEFINER` y cuentas de base**
4. ¿Cada función `SECURITY DEFINER` fija `search_path`, revoca `EXECUTE` de `PUBLIC` y toma persona, laboratorio y modo
   de la sesión y no de un argumento (salvo las de `labden_auth`, que están listadas)? ¿Alguna se puede abusar con un
   argumento armado (por ejemplo, `registrar_evento` con un objeto de otro laboratorio)?
5. Modelo de cuentas: `labden_dueno` es dueña de las tablas, con `FORCE ROW LEVEL SECURITY`; `labden_funciones` es dueña
   de las funciones; `labden_dueno` puede hacer `SET ROLE labden_funciones` sin heredar sus permisos
   (`WITH INHERIT FALSE, SET TRUE`). ¿Hay un camino para que una cuenta de servicio (`labden_app`, `labden_auth`,
   `labden_respaldo`) gane privilegios, cree objetos, use tablas temporales o cambie la estructura? ¿Los privilegios por
   defecto (`pg_default_acl`) amplían algo?
6. La bitácora es de solo agregar por disparadores. ¿Quién puede saltarse esos disparadores (dueño con
   `ALTER TABLE … DISABLE TRIGGER`, `session_replication_role`, `TRUNCATE`)? ¿Basta con que solo `labden_dueno` pueda, y
   que no la use ningún servicio en marcha?

**Disparador de sesiones (`validar_sesion`) y concurrencia**
7. ¿El disparador hace cumplir todas las reglas que dicen ADR-0002 («Límites de la sesión que impone la base») y
   ADR-0008 2.1? En especial: una sesión no cambia de persona, modo, laboratorio ni hora de autenticación; el
   vencimiento nunca crece; una sesión retirada no se «des-retira»; `pasado` solo nace de una `pendiente` vigente o de
   una `pasado` efectiva; `factor_pasado_en` contra `factor_reiniciado_en` con nulos.
8. Carrera entre «pasar el segundo factor» y «reiniciar el factor» (ADR-0008 2.1): las dos bloquean la fila de la
   cuenta con `SELECT … FOR UPDATE` y usan `clock_timestamp()`. ¿Queda alguna intercalación en la que una sesión termine
   `pasado` después de un reinicio sin haber pasado un factor que existía? ¿Hay riesgo de interbloqueo con los
   disparadores de `operadores` y `persona_laboratorio`, que bloquean la misma fila?
9. `renovada_de` con `ON DELETE SET NULL` y un disparador que solo admite ese cambio: ¿es correcto con la acción
   referencial ejecutándose bajo `FORCE` y con los permisos del dueño?
10. Modo acompañamiento (operador de la plataforma en un laboratorio, solo lectura, 15 minutos): ¿hay alguna forma de
    escribir en ese modo, directa o por una función?

**Operación**
11. ¿Qué cambia en **Cloud SQL para PostgreSQL 18** (Google Cloud, México)? Por ejemplo: `cloudsqlsuperuser`, crear roles
    sin superusuario real, `FORCE` sobre el dueño, `GRANT … WITH INHERIT FALSE, SET TRUE`, `sha256()`, `uuidv7()`,
    Query Insights y pgaudit guardando valores de parámetros.
12. Respaldo: `labden_respaldo` lee todo por políticas explícitas (no `BYPASSRLS`) y `pg_dump --enable-row-security`.
    ¿Es sólido? ¿Qué pasa con una tabla nueva sin su política (se respaldaría vacía sin error)?
13. Rendimiento: con 200,000 filas, contar las de un laboratorio tardó milisegundos en la prueba de concepto. ¿Ves algún
    índice que falte o una política que impida usar índices?

## 5. Qué entregar
Un documento corto con:
- las respuestas a las 13 preguntas (sí / no / duda, con el caso);
- los hallazgos por severidad: **crítico** (un laboratorio ve o cambia datos de otro, o una cuenta de servicio gana
  privilegios), **importante** (falla una regla de la sesión o de la bitácora), **menor**;
- lo que no alcanzó a revisar.

Los hallazgos se corrigen con migraciones nuevas (las fusionadas no se editan) y cada corrección trae su prueba.

## 6. Qué no hay en el repositorio
Ningún dato real, ninguna credencial y ninguna conexión a la nube. Si algo de eso aparece, es un hallazgo crítico.
