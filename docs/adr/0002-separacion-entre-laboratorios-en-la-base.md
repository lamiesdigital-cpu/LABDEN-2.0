# ADR-0002 (ADR-T1): Cómo separa la base a los laboratorios

- **Estado:** aceptado (David, 2026-12-10). Segunda opinión: auditoría Fable, ronda 3, **aprobado con condiciones**,
  todas aplicadas o anotadas para la implementación. Antes de migrar clientes reales (ola 1b), revisión de seguridad
  por una persona experta.
- **Fecha:** 2026-12-10 (corregido el mismo día tras las rondas 1, 2 y 3 de la auditoría Fable)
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
  (el de la cookie, ADR-0005) con `set_config('app.sesion', $1, true)`, siempre como parámetro. El token tiene al
  menos 128 bits al azar (se confirma con Better Auth; el hash va sin sal, así que la entropía es la defensa).
- La base guarda solo el **hash** del token (`sha256`) en la tabla `sesiones`, junto con la persona, el laboratorio
  elegido, el modo y los vencimientos. **La cuenta de la aplicación no puede leer ni escribir esa tabla.**
- Las políticas obtienen el laboratorio con `(SELECT laboratorio_actual())`: una función `SECURITY DEFINER` que busca
  el hash del token en `sesiones` y devuelve el laboratorio solo si la sesión es válida y no venció. Sin token, con
  token vacío, inventado o vencido, no devuelve nada y **no se ve ninguna fila** (falla cerrada; el valor vacío se
  trata con `nullif`).
- Fijar a mano cualquier otra variable (por ejemplo `app.laboratorio_id`) ya no sirve: ninguna política la lee. Para
  ver otro laboratorio haría falta el token de una sesión de ese laboratorio, que solo tiene el navegador de esa
  persona (la base solo guarda su hash).
- Esto sustituye la «prueba firmada con llave asimétrica» de la versión anterior de este ADR: PostgreSQL en Cloud SQL
  no puede verificar esas firmas, y el token cumple el mismo fin sin guardar ninguna llave en la base.
- **El token viaja siempre como parámetro enlazado (C1), nunca escrito dentro del texto de la consulta.** Motivo:
  todas las conexiones de la aplicación usan la misma cuenta, y PostgreSQL le muestra a esa cuenta el texto de las
  consultas en curso de sus otras conexiones (`pg_stat_activity`). Con el token en el texto, quien ejecutara SQL desde
  un laboratorio podría cosechar tokens de otros. Un solo envoltorio de transacción en la capa de datos fija el token;
  ninguna ruta lo hace por su cuenta. Además, el registro de consultas no guarda valores de parámetros
  (`log_parameter_max_length = 0`), y en Cloud SQL se confirma lo mismo para Query Insights y pgaudit.
- El token vive solo en su transacción (`set_config(..., true)`); en la siguiente ya no está.
- Un identificador retirado (al renovarse, ADR-0005) deja de dar acceso en cuanto pasa su ventana de gracia: la
  función que lee la sesión lo rechaza en cada consulta (*propuesta:* 30 segundos, se ajusta al medir). Probado.
- **Límites de la sesión que impone la base (ronda 3):** la hora de inicio de sesión (`autenticada_en`) no se puede
  cambiar ni poner en el futuro; el vencimiento nunca crece y nunca pasa de 12 horas desde el inicio de sesión ni del
  límite más estricto que fije el laboratorio (GEN-110); una sesión retirada no se puede «des-retirar»; y la sesión
  deja de servir tras 30 minutos sin uso (*propuesta*). El «último uso» lo mueve la aplicación con una función
  (`tocar_sesion`), para que el módulo de inicio de sesión no esté en cada petición. Todo esto vive en el disparador
  de `sesiones`, así que ni un error del módulo de inicio de sesión lo salta.
- **Rastro de sesiones:** cada sesión creada, cambiada o borrada deja una fila en `registro_sesiones`, que nadie puede
  cambiar ni borrar y que `labden_auth` no puede leer. El inicio, la renovación y el fin de cada acompañamiento quedan
  además en la bitácora del laboratorio, escritos por la base.
- **La pertenencia se vuelve a comprobar en cada consulta (C2):** si el laboratorio da de baja a una persona, su sesión
  abierta deja de ver datos al instante, aunque nadie la haya cerrado. Cerrar las sesiones de una baja le toca al
  módulo de inicio de sesión (ADR-0005), pero la base no depende de eso.
- **El vencimiento usa la hora de cada consulta (C6),** no la del inicio de la transacción, y la cuenta de la
  aplicación tiene tiempos máximos de transacción y de inactividad (*propuesta:* 30 y 10 segundos, se ajustan al
  medir), para que nadie estire una sesión o un acompañamiento manteniendo una transacción abierta.
- **Costo medido:** la función se evalúa una vez por consulta (subconsulta inicial), no por fila. Contar las órdenes
  de un laboratorio entre 200,003 filas tardó 5.6 ms en la prueba.

### Cuentas de base (cierra B2 y la pieza 2)
| Cuenta | Para qué | Qué puede |
|---|---|---|
| `labden_dueno` | Migraciones; nunca la usa un servicio en marcha | Dueña de tablas. Las migraciones de datos llevan una política explícita para ella, revisada en su PR; nunca se quita `FORCE`. |
| `labden_funciones` | Dueña de las funciones `SECURITY DEFINER`; sin inicio de sesión | Solo lo que cada función necesita, con política y `GRANT` explícitos por tabla. Cada función nueva es cambio de riesgo alto y entra en la evidencia de base. |
| `labden_app` | La aplicación | Datos de laboratorio según las políticas. De cuentas, solo `id` y `nombre` de las personas de su laboratorio. **Nada** de credenciales, correos, sesiones, contadores ni operadores. |
| `labden_auth` | **Solo el módulo de inicio de sesión** (Better Auth), con su propia conexión | Lee y escribe cuentas, credenciales (hashes), sesiones, contadores del freno (GEN-033) y las tablas del segundo factor, llaves de acceso y enlaces de recuperación (ADR-0004). **No ve** datos de laboratorio ni puede leer la tabla de pertenencias; aun así, **se entera** de qué persona trabaja en qué laboratorio, porque crea sesiones y el disparador le dice si una pertenencia existe. No ve quién es operador ni los permisos: lo que ADR-0004 necesite de eso (por ejemplo, exigir segundo factor a operadores) se le da por una función de lista cerrada. |
| `labden_plataforma` | Tareas programadas de la plataforma (cifras agregadas GEN-011, purga GEN-160) | Solo funciones de su lista cerrada; credenciales solo en esas tareas, nunca en el servicio de la aplicación. |
| `labden_respaldo` | Respaldo lógico (ADR-0006) | **Lee todo** con políticas explícitas de lectura tabla por tabla (no `BYPASSRLS`); no escribe nada; credenciales solo en la tarea de respaldo. Es el único que cruza laboratorios en lectura, y por eso su acceso es el más vigilado. |

- Ninguna tiene superusuario ni `BYPASSRLS` (comprobado en la prueba con las cinco que existen en ella; `labden_plataforma` aún no está).
- Argon2id se calcula en la API (ADR-0005). Lo hace el módulo de inicio de sesión con `labden_auth`, el único que lee
  el hash. Un `JOIN` defectuoso o una inyección en el resto de la aplicación no puede devolver hashes ni correos: esa
  cuenta no tiene permiso sobre esas columnas.
- **Disparador en `sesiones`:** al crear o cambiar una sesión, la base exige que el laboratorio sea uno de la persona
  (modo normal), o que la persona sea operador, en un solo laboratorio y con un máximo de 15 minutos (acompañamiento).
  Así ni un error del módulo de inicio de sesión puede poner a alguien en un laboratorio ajeno. **Una sesión nunca
  cambia de persona, de modo ni de laboratorio (C3, GEN-006):** elegir o cambiar de laboratorio abre una sesión nueva,
  con otro token; de una sesión solo se renuevan sus vencimientos. Quién es operador
  vive en una tabla aparte que solo cambia el dueño (por migración o por la plataforma con OK de David), nunca
  `labden_auth` ni `labden_app`.

### Tablas globales (sin `laboratorio_id`)
GEN-006 exige que la cuenta de la persona sea global. Lista cerrada, que solo crece por un ADR o un PR de riesgo alto:
**cuentas, credenciales, sesiones, contadores del freno de intentos (GEN-033), operadores, las del segundo factor,
llaves de acceso y enlaces de recuperación (ADR-0004), y laboratorios** (la tabla
de laboratorios es la raíz: cada laboratorio solo ve su propia fila). Cuentas y laboratorios llevan seguridad por
filas forzada; credenciales, sesiones, contadores y operadores no la necesitan porque la aplicación no tiene ningún
permiso sobre ellas.

### Antes de tener laboratorio (cierra B3)
- `mis_laboratorios()` **no recibe a la persona como dato**: la toma de la sesión de la transacción. Sin sesión, o con
  una sesión de alguien sin laboratorios, devuelve vacío.
- **Regla general:** toda función `SECURITY DEFINER` que la cuenta de la aplicación pueda ejecutar obtiene a la persona,
  al laboratorio **y al modo** de la sesión, nunca de un argumento, o no devuelve nada que cruce laboratorios. Si
  escribe, exige `modo = 'normal'` (C7): dentro de una función no aplican las políticas de la aplicación, así que el
  solo lectura del acompañamiento lo tiene que comprobar la función. Su prueba obligatoria: llamarla sin sesión, con la
  de otra persona o en acompañamiento no devuelve ni cambia nada ajeno.
- **Trabajo sin sesión** (enlaces sin sesión de GEN-105, tareas por laboratorio, avisos de terceros): la aplicación no
  ve nada sin sesión, y así debe quedarse. Cada caso se resuelve con una función de la lista cerrada que valida su
  propio token con hash (como las invitaciones) o con `labden_plataforma`; nunca con una política permisiva.
- La comprobación de contraseñas no es una función de la base: la hace el módulo de inicio de sesión, que pasa
  siempre por el freno de GEN-033 (ADR-0003).

### Modo acompañamiento: solo lectura impuesto por la base (pieza 4)
- La sesión del operador en acompañamiento lleva `modo = 'acompanamiento'`, un solo laboratorio y su vencimiento
  (15 minutos, GEN-110). Vencido, no ve nada; el vencimiento se comprueba en cada consulta.
- Las políticas de escritura exigen `modo = 'normal'`. Aunque una ruta olvide la comprobación, la base rechaza crear,
  cambiar o borrar.
- La bitácora acepta registros también en acompañamiento (cada consulta queda escrita, GEN-110), firmados siempre con
  la persona de la sesión; la hora la pone la base, y nunca se cambia ni se borra.
- **El inicio y cada renovación los escribe la propia base:** un disparador en `sesiones` registra en la bitácora del
  laboratorio el inicio y cada renovación; si no se puede escribir, la sesión no se crea ni se renueva (GEN-110). Esa
  bitácora es el aviso que GEN-111 deja en el laboratorio; el aviso a quien administra los accesos lo manda la
  aplicación después.
- La duración la fija la SPEC (GEN-110: 15 minutos, renovable, nunca más que la sesión del operador), y la base no
  acepta un acompañamiento más largo ni que pase del vencimiento de la sesión.

### Operaciones del operador (pieza 5)
Crear un laboratorio (GEN-008), los datos de cuenta de todos los laboratorios (GEN-011) y el rescate (GEN-051) son
funciones de la lista cerrada, con dueño `labden_funciones`. Exigen que la sesión de la transacción sea de un operador
(si no, error de permiso) y dejan bitácora. Ninguna se resuelve con una política permisiva.

### Invitaciones (pieza 6)
`aceptar_invitacion(token, persona)` solo la ejecuta `labden_auth`, después de verificar a la persona. Busca la
invitación por el hash de su token, comprueba que es **de esa persona** (su correo, GEN-031) y que no es operador
(GEN-011), la marca usada (una sola vez, con vencimiento) y crea la relación con el laboratorio. La aplicación no
puede ejecutarla.

### Respaldo (pieza 7)
Ver `labden_respaldo` arriba. Compensaciones: solo lectura, credenciales solo en la tarea de respaldo, sin acceso desde
la aplicación, y su uso queda en los registros del proveedor.
- `pg_dump` se corre **siempre con `--enable-row-security`**. Sin esa opción se niega, lo que está bien: no respalda a
  medias en silencio. Con ella, respalda todos los laboratorios (probado).
- **Riesgo (C4):** una tabla nueva sin su política de lectura para `labden_respaldo` se respaldaría con cero filas y
  sin error. Por eso es regla de cada migración (abajo), la evidencia de base lista las tablas sin esa política, y la
  revisión diaria de respaldos (GEN-173) compara los conteos de filas del respaldo con los de la base.

### Reglas para cada migración
- Toda tabla con `laboratorio_id` nace con `ENABLE` y `FORCE ROW LEVEL SECURITY`, políticas por acción (lectura,
  creación, cambio, borrado) y las de escritura con `modo = 'normal'`.
- Las tablas hijas llevan su `laboratorio_id` y una llave foránea compuesta `(laboratorio_id, id_padre)`.
- Toda restricción `UNIQUE` incluye `laboratorio_id` (si no, el error de duplicado revela que otro laboratorio ya
  tiene ese valor, GEN-004).
- Las vistas se crean con `security_invoker = true`.
- Toda tabla nueva con seguridad por filas lleva su política de lectura para `labden_respaldo` (C4).
- Las funciones de `labden_funciones` no nacen ejecutables por todos (`ALTER DEFAULT PRIVILEGES ... REVOKE EXECUTE`),
  y ninguna cuenta de servicio crea objetos ni tablas temporales (`REVOKE CREATE` y `REVOKE TEMPORARY`).
- `REVOKE ALL ... FROM PUBLIC` y `GRANT` mínimo y explícito a cada cuenta, en la misma migración.
- La evidencia de base (`docs/plantillas/EVIDENCIA-BD.sql`) se amplía con: dueño de cada función y si cruza
  laboratorios, todos los roles con `rolbypassrls`, tablas sin `relforcerowsecurity` fuera de la lista global,
  permisos por columna de las tablas globales, tablas sin política de lectura para `labden_respaldo` y pertenencias
  entre roles.

## Prueba de concepto (2026-12-10)
`pruebas/poc/adr-0002/correr.sh` crea un contenedor local y desechable de PostgreSQL 18.6, corre las pruebas y lo
borra. Sin nube, sin datos reales, sin tocar ninguna base de trabajo.
1. **Control (debe fallar la seguridad):** con la variante ingenua, la aplicación lee otro laboratorio fijando la
   variable y mueve su sesión a otro laboratorio. Las dos cosas ocurrieron, como se esperaba.
2. **Diseño reforzado:** 86 comprobaciones, todas en verde (en SQL y con conexiones y herramientas reales), entre
   ellas:
   - **B1:** la aplicación no puede crear, leer ni cambiar sesiones, ni cambiar correos, ni hacerse operador; ni el
     módulo de inicio de sesión puede poner a alguien en un laboratorio ajeno ni abrir un acompañamiento indebido.
   - **B2:** la aplicación no lee hashes ni correos; el módulo de inicio de sesión sí lee el hash y no ve órdenes ni
     relaciones.
   - **B3:** `mis_laboratorios()` no acepta a una persona como dato; con la sesión de Ana no se descubre que Dora
     también trabaja con otro laboratorio.
   - **Acompañamiento:** ve su laboratorio, no puede crear, cambiar ni borrar, sí registra en la bitácora, y vencido
     no ve nada.
   - **Condiciones de la ronda 2:** el token no aparece en `pg_stat_activity` de otra conexión (C1); una baja corta
     una sesión abierta (C2); una sesión no cambia de laboratorio ni de persona (C3); `pg_dump` con
     `labden_respaldo` respalda todas las filas y sin la opción se niega (C4); en acompañamiento tampoco se escribe
     por una función (C7).
   - **Condiciones de la ronda 3:** una sesión retirada deja de servir pasada la gracia y sirve dentro de ella; la
     inactividad corta la sesión; el tope de 12 horas y el límite más estricto de un laboratorio (10 minutos en la
     prueba) se imponen; no se alarga una sesión ni se reinicia su hora de inicio; no se «des-retira»; `labden_auth`
     no lee ni borra el rastro; quitar a un operador corta su acompañamiento; el fin del acompañamiento queda en la
     bitácora; y con el registro de todas las consultas encendido y `log_parameter_max_length = 0`, el token enlazado
     no aparece en los registros del servidor (el control con el token escrito en la consulta sí lo deja ver).
   - Además: separación básica, llave compuesta, unicidad por laboratorio, sesión vencida, operador, invitaciones
     personales, bitácora del acompañamiento escrita por la base, sin tablas temporales y costo.
3. **No cubre todavía:** `labden_plataforma` y sus funciones (GEN-011, GEN-051), los contadores del freno y el inicio
   de sesión real de cada cuenta (las pruebas cambian de cuenta con `SET ROLE`; la de C1 y la de `pg_dump` sí entran
   con su cuenta).

## Decisión
David (2026-12-10) **elige la opción 1 con la variante reforzada**, y para B2 **una cuarta cuenta de base solo para el
módulo de inicio de sesión**. La segunda opinión es la auditoría Fable (rondas 1 a 3). **Antes de migrar clientes
reales (ola 1b) habrá una revisión de seguridad por una persona experta.**

**C5, decidido por David (2026-12-10):** no se usa el complemento de organizaciones de Better Auth. Miembros e
invitaciones van por nuestras tablas y funciones (`aceptar_invitacion`), ya probadas; así `labden_auth` nunca escribe
la relación persona–laboratorio.

**Condición 2 de la ronda 3, custodia de `labden_auth` — decidido por David (2026-12-10): servicio aparte.** El
inicio de sesión corre como **un servicio propio**, separado del de la aplicación, con **su propia identidad de
servicio y su propia clave** de `labden_auth`. El servicio de la aplicación no tiene esa clave ni permiso para leerla.
Motivo: si el módulo corriera en el mismo proceso, quien lograra ejecutar código en la aplicación tendría también la
conexión de `labden_auth`, y la separación de cuentas solo protegería contra una inyección de SQL. Consecuencias:
- La aplicación recibe el token del navegador y lo pasa a la base (C1); para crear, renovar o cerrar sesiones llama
  al servicio de inicio de sesión, que es el único que habla con `labden_auth`.
- El despliegue lleva un servicio más (ADR-0001). La comunicación entre los dos servicios va autenticada y cifrada;
  el detalle lo fija el plan de los cimientos.

## Consecuencias
- **ADR-0003 (ajustado):** Better Auth se conecta con `labden_auth`, en una conexión aparte de la del resto de la
  aplicación, y sin su complemento de organizaciones (C5). **Debe guardar solo el hash del token de sesión**; ninguna
  tabla guarda el token tal cual. Si al implementar resulta que Better Auth no puede, se detiene esa parte y se
  consulta a David.
- **ADR-0005 (ajustado):** la sesión en Postgres guarda el hash del token, no el token, y lleva modo, vencimientos,
  hora de inicio de sesión, último uso y retiro; el cambio de laboratorio abre una sesión nueva desde el módulo de
  inicio de sesión, no la aplicación. Los dos ajustes rigen desde la aceptación de este ADR (2026-12-10).
- **Una sesión puede revivir tras una re-alta:** si a una persona se le da de baja y se le vuelve a dar de alta en
  menos de 12 horas, su sesión anterior, si no se cerró, vuelve a servir. Por eso la baja también cierra las sesiones
  (ADR-0005); la base corta el acceso mientras dura la baja, pero no borra la sesión.
- **`labden_auth` es la cuenta más sensible:** puede crear sesiones para cualquier persona en sus laboratorios y abrir
  acompañamientos para cualquier operador. Sus credenciales viven solo en el módulo de inicio de sesión, y su custodia
  entra en la revisión experta antes de la ola 1b. Solo el servicio de inicio de sesión tiene esas credenciales.
- Con un intermediario de conexiones en modo transacción, `set_config(..., true)` sigue funcionando porque vive en la
  transacción; un valor de sesión (sin `true`) **no** se permite.
- Restaurar un solo laboratorio (GEN-171): cumplimiento pendiente (ADR-0006).
- Para cambiar de opinión: pasar a la opción 3 más adelante es posible copiando por `laboratorio_id`.

## Pendiente antes de migrar clientes reales (ola 1b) o al implementar
- Revisión de seguridad por una persona experta en PostgreSQL.
- Repetir la prueba de concepto en Cloud SQL: cuentas sin `BYPASSRLS`, `FORCE` sobre el dueño, `sha256()` disponible y
  `pg_dump` con `labden_respaldo`.
- Confirmar con Better Auth: conexión propia, token de sesión guardado como hash y de al menos 128 bits, y la
  decisión C5.
- Confirmar en Cloud SQL que Query Insights y pgaudit no guardan los valores de los parámetros (C1), y fijar también
  `auto_explain.log_parameter_max_length = 0`. Al implementar se repite la prueba de los registros con el controlador
  real de la aplicación, no solo con `psql`.

## Fuentes (consultadas 2026-12-10)
- https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- https://www.postgresql.org/docs/current/functions-admin.html (`set_config`, `current_setting`)
- https://www.postgresql.org/docs/current/functions-binarystring.html (`sha256`)
- https://www.postgresql.org/docs/current/pgcrypto.html
- Informes `docs/specs/minado/transversal-lid-2026-12-10.md` (MIN-TEN-004 a MIN-TEN-009, R2) y
  `docs/specs/minado/transversal-web-labden-2026-12-10.md` (R1, R8)
- Dictámenes de `auditor-fable`, rondas 1 y 2, en el PR #6

## Nota posterior (2026-12-11): ADR-0008
ADR-0008 (aceptado por David el 2026-12-11) ajusta este ADR; lo decidido arriba no se reescribe.
- Donde dice «Better Auth», se lee «servicio de inicio de sesión» (`apps/auth`, conectado como `labden_auth`).
- `sesiones` suma `estado_factor`, `factor_pasado_en`, `renovada_de`, `cadena_id`, `intentos_factor` y el agente de
  usuario resumido. Su disparador valida el estado al insertar (ADR-0008, 2.1).
- `cuentas` suma `factor_reiniciado_en`, `protegido_suspendido_en` y `ultimo_factor_pasado_en`.
- **Un solo resolutor**, `sesion_vigente()` (ADR-0008, 2.2), detrás de `sesion_actual()`, `laboratorio_actual()`,
  `mis_laboratorios()` y `tocar_sesion()`. Aparte, `sesion_pendiente()`, solo para la lista cerrada de una sesión
  `pendiente`.
- `labden_auth` «no ve datos de laboratorio» salvo por estas funciones nuevas de `labden_funciones`, cada una de riesgo
  alto y en la evidencia de base:
  1. listar el id y el nombre de los laboratorios con relación activa de la persona de una sesión `pendiente`;
  2. registrar y cancelar la solicitud de reinicio del factor en el laboratorio elegido;
  3. aplicar el reinicio al consumir su comprobante (borrar factores, poner las marcas y escribir las bitácoras);
  4. consumir una invitación;
  5. comprobar los permisos de GEN-038 y el permiso protegido contra el estado efectivo y la marca de suspensión.
- El correo se guarda normalizado (ADR-0008, sección 1).
- En «Pendiente», la línea «Confirmar con Better Auth: … token de sesión guardado como hash y de al menos 128 bits» se
  resuelve así: token de 256 bits guardado como hash (ADR-0008).

## Nota posterior (2026-12-11): plan de P3, decisión D-P3-2
David aprueba, para la construcción de P3 (`docs/planes/cimientos-p3-base.md`, sección 16), tres desvíos más estrictos o
complementarios que lo decidido arriba; lo demás no cambia:
- `labden_app` no tiene `SELECT` sobre `cuentas` ni ve `persona_laboratorio.persona_id`: el nombre que ve es el de la
  relación (ACC-003). Arriba decía que veía `id` y `nombre` de `cuentas`.
- `labden_app` no ejecuta `sesion_actual()`; las políticas usan `laboratorio_actual()`, `modo_actual()` y
  `relacion_actual()`.
- `persona_laboratorio` tiene un `id` propio, la identidad opaca por laboratorio que ve la aplicación.
