# ADR-0002 (ADR-T1): Cómo separa la base a los laboratorios

- **Estado:** propuesto — **pendiente de segunda opinión** (David hará una auditoría externa antes de aceptarlo)
- **Fecha:** 2026-12-10 (corregido el mismo día tras la auditoría Fable, ronda 1)
- **Decide:** David
- **Cumple:** GEN-100 a GEN-104, GEN-003, GEN-004, GEN-006, GEN-110 (solo lectura impuesto por la base) y GEN-031 (en
  la parte de base). Fija el nombre de la columna que separa a los laboratorios (`AGENTS.md` §0). Sigue `AGENTS.md` §4.
- **Depende de:** ADR-0001 (PostgreSQL 18), ADR-0003 (Better Auth) y ADR-0005 (sesiones opacas en el servidor).
- **Prueba real:** `pruebas/poc/adr-0002/` contra PostgreSQL 18.6 en Docker local (ver «Prueba de concepto»).

## Contexto
La SPEC exige que **la base misma** impida ver o tocar datos de otro laboratorio aunque el código olvide el filtro
(GEN-100), que cada dato guarde su laboratorio (GEN-101), que una sesión no pueda cambiar de laboratorio por sí misma
(GEN-102) y que nadie pueda saltarse la separación ni cambiar la estructura de la base a través de la aplicación
(GEN-103). WL filtra solo en el código (riesgo R1 del minado); LID usa seguridad por filas forzada con un dueño de
tablas distinto de la cuenta de la aplicación.

Lo que dice la documentación oficial de PostgreSQL (versión actual):
- Con seguridad por filas activa y sin política, **no se ve ni se modifica ninguna fila**.
- Los superusuarios y los roles con `BYPASSRLS` **siempre** se la saltan; el dueño de la tabla también, **salvo** que la
  tabla tenga `FORCE ROW LEVEL SECURITY`.
- Las comprobaciones de llaves foráneas se saltan la seguridad por filas.
- Cualquier rol puede fijar con `set_config` una variable propia (por ejemplo `app.algo`); no hay permiso que lo
  impida sin una extensión, y Cloud SQL no admite extensiones propias.
- `pgcrypto` no calcula Argon2id ni verifica firmas asimétricas; `sha256()` sí viene en el núcleo (desde la versión 11).

## Opciones consideradas
1. **Una base, una columna `laboratorio_id` en toda tabla con datos de un laboratorio, y seguridad por filas
   forzada.** Fundamento: es lo que pide la SPEC, lo que ya funciona en LID y el patrón documentado por PostgreSQL.
   Costo: ninguno extra de proveedor; algo más de trabajo en cada migración.
   - **Variante ingenua:** la aplicación fija `app.laboratorio_id` y las políticas confían en esa variable.
     **Caso concreto** (demostrado en `control-ingenuo.sql`): quien ejecute SQL con la cuenta de la aplicación fija la
     variable con otro laboratorio y lo lee entero. Mitiga, no cumple, GEN-102 y GEN-103.
   - **Variante reforzada (la elegida):** descrita abajo. Ninguna política confía en un valor que fije la aplicación.
2. **Un esquema por laboratorio.** Riesgo: migraciones multiplicadas, consultas de plataforma más complicadas, y el
   aislamiento sigue dependiendo de que la conexión apunte al esquema correcto. Costo: operación mucho mayor.
3. **Una base por laboratorio.** El aislamiento más fuerte y restaurar un laboratorio es trivial (GEN-171). Riesgo:
   costo y operación que crecen con cada cliente; contradice en la práctica el «un solo sistema» de GEN-001.

## Diseño reforzado

### La sesión es la única prueba (cierra B1 y la pieza 1)
- La aplicación no fija el laboratorio. Lo único que entrega en cada transacción es el **token opaco de la sesión**
  (el de la cookie, ADR-0005) con `set_config('app.sesion', $1, true)`, siempre como parámetro.
- La base guarda solo el **hash** del token (`sha256`) en la tabla `sesiones`, junto con la persona, el laboratorio
  elegido, el modo y los vencimientos. **La cuenta de la aplicación no puede leer ni escribir esa tabla.**
- Las políticas obtienen el laboratorio con `(SELECT laboratorio_actual())`: una función `SECURITY DEFINER` que busca
  el hash del token en `sesiones` y devuelve el laboratorio solo si la sesión es válida y no venció. Sin token, con
  token vacío, inventado o vencido, no devuelve nada y **no se ve ninguna fila** (falla cerrada; el valor vacío se
  trata con `nullif`).
- Fijar a mano cualquier otra variable (por ejemplo `app.laboratorio_id`) ya no sirve: ninguna política la lee. Para
  ver otro laboratorio haría falta el token de una sesión de ese laboratorio, que solo tiene el navegador de esa
  persona (256 bits al azar; la base solo guarda su hash).
- Esto sustituye la «prueba firmada con llave asimétrica» de la versión anterior de este ADR: PostgreSQL en Cloud SQL
  no puede verificar esas firmas, y el token cumple el mismo fin sin guardar ninguna llave en la base.
- El token nunca se escribe en registros: la llamada va con parámetro y el registro de consultas de la base no guarda
  valores de parámetros (`log_parameter_max_length = 0`).
- **Costo medido:** la función se evalúa una vez por consulta (subconsulta inicial), no por fila. Contar las órdenes
  de un laboratorio entre 200,003 filas tardó 5.6 ms en la prueba.

### Cuentas de base (cierra B2 y la pieza 2)
| Cuenta | Para qué | Qué puede |
|---|---|---|
| `labden_dueno` | Migraciones; nunca la usa un servicio en marcha | Dueña de tablas. Las migraciones de datos llevan una política explícita para ella, revisada en su PR; nunca se quita `FORCE`. |
| `labden_funciones` | Dueña de las funciones `SECURITY DEFINER`; sin inicio de sesión | Solo lo que cada función necesita, con política y `GRANT` explícitos por tabla. Cada función nueva es cambio de riesgo alto y entra en la evidencia de base. |
| `labden_app` | La aplicación | Datos de laboratorio según las políticas. De cuentas, solo `id` y `nombre` de las personas de su laboratorio. **Nada** de credenciales, correos, sesiones, contadores ni operadores. |
| `labden_auth` | **Solo el módulo de inicio de sesión** (Better Auth), con su propia conexión | Lee y escribe cuentas, credenciales (hashes), sesiones y contadores del freno (GEN-033). **No ve** datos de laboratorio ni la relación persona–laboratorio. |
| `labden_plataforma` | Tareas programadas de la plataforma (cifras agregadas GEN-011, purga GEN-160) | Solo funciones de su lista cerrada; credenciales solo en esas tareas, nunca en el servicio de la aplicación. |
| `labden_respaldo` | Respaldo lógico (ADR-0006) | **Lee todo** con políticas explícitas de lectura tabla por tabla (no `BYPASSRLS`); no escribe nada; credenciales solo en la tarea de respaldo. Es el único que cruza laboratorios en lectura, y por eso su acceso es el más vigilado. |

- Ninguna tiene superusuario ni `BYPASSRLS` (comprobado en la prueba).
- Argon2id se calcula en la API (ADR-0005). Lo hace el módulo de inicio de sesión con `labden_auth`, el único que lee
  el hash. Un `JOIN` defectuoso o una inyección en el resto de la aplicación no puede devolver hashes ni correos: esa
  cuenta no tiene permiso sobre esas columnas.
- **Disparador en `sesiones`:** al crear o cambiar una sesión, la base exige que el laboratorio sea uno de la persona
  (modo normal), o que la persona sea operador, en un solo laboratorio y con un máximo de 15 minutos (acompañamiento).
  Así ni un error del módulo de inicio de sesión puede poner a alguien en un laboratorio ajeno. Quién es operador
  vive en una tabla aparte que solo cambia el dueño (por migración o por la plataforma con OK de David), nunca
  `labden_auth` ni `labden_app`.

### Tablas globales (sin `laboratorio_id`)
GEN-006 exige que la cuenta de la persona sea global. Lista cerrada, que solo crece por un ADR o un PR de riesgo alto:
**cuentas, credenciales, sesiones, contadores del freno de intentos (GEN-033), operadores y laboratorios** (la tabla
de laboratorios es la raíz: cada laboratorio solo ve su propia fila). Cuentas y laboratorios llevan seguridad por
filas forzada; credenciales, sesiones, contadores y operadores no la necesitan porque la aplicación no tiene ningún
permiso sobre ellas.

### Antes de tener laboratorio (cierra B3)
- `mis_laboratorios()` **no recibe a la persona como dato**: la toma de la sesión de la transacción. Sin sesión, o con
  una sesión de alguien sin laboratorios, devuelve vacío.
- **Regla general:** toda función `SECURITY DEFINER` que la cuenta de la aplicación pueda ejecutar obtiene a la persona
  y al laboratorio de la sesión, nunca de un argumento, o no devuelve nada que cruce laboratorios. Su prueba
  obligatoria: llamarla sin sesión o con la de otra persona no devuelve nada ajeno.
- La comprobación de contraseñas no es una función de la base: la hace el módulo de inicio de sesión, que pasa
  siempre por el freno de GEN-033 (ADR-0003).

### Modo acompañamiento: solo lectura impuesto por la base (pieza 4)
- La sesión del operador en acompañamiento lleva `modo = 'acompanamiento'`, un solo laboratorio y su vencimiento
  (15 minutos, GEN-110). Vencido, no ve nada; el vencimiento se comprueba en cada consulta.
- Las políticas de escritura exigen `modo = 'normal'`. Aunque una ruta olvide la comprobación, la base rechaza crear,
  cambiar o borrar.
- La bitácora acepta registros también en acompañamiento (cada consulta queda escrita, GEN-110), firmados siempre con
  la persona de la sesión, y nunca se cambia ni se borra. El aviso al laboratorio (GEN-111) lo escribe el módulo de
  inicio de sesión al abrir o renovar el modo, por una función que también exige la sesión del operador.

### Operaciones del operador (pieza 5)
Crear un laboratorio (GEN-008), los datos de cuenta de todos los laboratorios (GEN-011) y el rescate (GEN-051) son
funciones de la lista cerrada, con dueño `labden_funciones`. Exigen que la sesión de la transacción sea de un operador
(si no, error de permiso) y dejan bitácora. Ninguna se resuelve con una política permisiva.

### Invitaciones (pieza 6)
`aceptar_invitacion(token, persona)` solo la ejecuta `labden_auth`, después de verificar a la persona. Busca la
invitación por el hash de su token, la marca usada (una sola vez, con vencimiento) y crea la relación con el
laboratorio. La aplicación no puede ejecutarla.

### Respaldo (pieza 7)
Ver `labden_respaldo` arriba. Compensaciones: solo lectura, credenciales solo en la tarea de respaldo, sin acceso desde
la aplicación, y su uso queda en los registros del proveedor. Falta confirmar en Cloud SQL que `pg_dump` funciona con
esas políticas (ADR-0006).

### Reglas para cada migración
- Toda tabla con `laboratorio_id` nace con `ENABLE` y `FORCE ROW LEVEL SECURITY`, políticas por acción (lectura,
  creación, cambio, borrado) y las de escritura con `modo = 'normal'`.
- Las tablas hijas llevan su `laboratorio_id` y una llave foránea compuesta `(laboratorio_id, id_padre)`.
- Toda restricción `UNIQUE` incluye `laboratorio_id` (si no, el error de duplicado revela que otro laboratorio ya
  tiene ese valor, GEN-004).
- Las vistas se crean con `security_invoker = true`.
- `REVOKE ALL ... FROM PUBLIC` y `GRANT` mínimo y explícito a cada cuenta, en la misma migración.
- La evidencia de base (`docs/plantillas/EVIDENCIA-BD.sql`) se amplía con: dueño de cada función y si cruza
  laboratorios, todos los roles con `rolbypassrls`, tablas sin `relforcerowsecurity` fuera de la lista global, y
  permisos por columna de las tablas globales.

## Prueba de concepto (2026-12-10)
`pruebas/poc/adr-0002/correr.sh` crea un contenedor local y desechable de PostgreSQL 18.6, corre las pruebas y lo
borra. Sin nube, sin datos reales, sin tocar ninguna base de trabajo.
1. **Control (debe fallar la seguridad):** con la variante ingenua, la aplicación lee otro laboratorio fijando la
   variable y mueve su sesión a otro laboratorio. Las dos cosas ocurrieron, como se esperaba.
2. **Diseño reforzado:** 52 comprobaciones, todas en verde, entre ellas:
   - **B1:** la aplicación no puede crear, leer ni cambiar sesiones, ni cambiar correos, ni hacerse operador; ni el
     módulo de inicio de sesión puede poner a alguien en un laboratorio ajeno ni abrir un acompañamiento indebido.
   - **B2:** la aplicación no lee hashes ni correos; el módulo de inicio de sesión sí lee el hash y no ve órdenes ni
     relaciones.
   - **B3:** `mis_laboratorios()` no acepta a una persona como dato; con la sesión de Ana no se descubre que Dora
     también trabaja con otro laboratorio.
   - **Acompañamiento:** ve su laboratorio, no puede crear, cambiar ni borrar, sí registra en la bitácora, y vencido
     no ve nada.
   - Además: separación básica, llave compuesta, unicidad por laboratorio, operador, invitaciones, respaldo y costo.

## Decisión
David (2026-12-10) **elige la opción 1 con la variante reforzada**, y para B2 **una cuarta cuenta de base solo para el
módulo de inicio de sesión**. No se acepta hasta la auditoría externa que hará David; mientras tanto, el estado sigue
«propuesto».

## Consecuencias
- **ADR-0003 (ajuste propuesto):** Better Auth debe conectarse con `labden_auth`, en una conexión aparte de la del
  resto de la aplicación. Antes de aceptar se confirma en su documentación que admite un adaptador o conexión propios,
  y que puede guardar solo el **hash** del token de sesión (si guarda el token tal cual, su tabla queda solo para
  `labden_auth` y la tabla `sesiones` con el hash la escribe el mismo módulo).
- **ADR-0005 (ajuste propuesto):** la sesión en Postgres guarda el hash del token, no el token, y lleva modo y
  vencimientos; el cambio de laboratorio lo hace el módulo de inicio de sesión, no la aplicación.
- Con un intermediario de conexiones en modo transacción, `set_config(..., true)` sigue funcionando porque vive en la
  transacción; un valor de sesión (sin `true`) **no** se permite.
- Restaurar un solo laboratorio (GEN-171): cumplimiento pendiente (ADR-0006).
- Para cambiar de opinión: pasar a la opción 3 más adelante es posible copiando por `laboratorio_id`.

## Pendiente para aceptar
- Auditoría externa de David (revisión por una persona con experiencia en seguridad de PostgreSQL).
- Repetir la prueba de concepto en Cloud SQL: cuentas sin `BYPASSRLS`, `FORCE` sobre el dueño, `sha256()` disponible y
  `pg_dump` con `labden_respaldo`.
- Confirmar los dos puntos de Better Auth de «Consecuencias».

## Fuentes (consultadas 2026-12-10)
- https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- https://www.postgresql.org/docs/current/functions-admin.html (`set_config`, `current_setting`)
- https://www.postgresql.org/docs/current/functions-binarystring.html (`sha256`)
- https://www.postgresql.org/docs/current/pgcrypto.html
- Informes `docs/specs/minado/transversal-lid-2026-12-10.md` (MIN-TEN-004 a MIN-TEN-009, R2) y
  `docs/specs/minado/transversal-web-labden-2026-12-10.md` (R1, R8)
- Dictamen de `auditor-fable`, ronda 1, en el PR #6
