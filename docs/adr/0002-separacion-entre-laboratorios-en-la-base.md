# ADR-0002 (ADR-T1): Cómo separa la base a los laboratorios

- **Estado:** propuesto — **pendiente de segunda opinión** (David hará una auditoría externa antes de aceptarlo)
- **Fecha:** 2026-12-10
- **Decide:** David
- **Cumple con la opción recomendada:** GEN-100, GEN-101, GEN-104 (y GEN-003, GEN-004). **Solo mitiga** GEN-102 y
  GEN-103: su cumplimiento completo depende de la variante reforzada (ver «Pendiente para aceptar»). Fija además el
  nombre de la columna que separa a los laboratorios (`AGENTS.md` §0). Sigue `AGENTS.md` §4.
- **Depende de:** ADR-0001 (PostgreSQL).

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
- `set_config(nombre, valor, true)` fija un valor **solo para la transacción actual**.

## Opciones consideradas
1. **Una base, una columna `laboratorio_id` en toda tabla con datos de un laboratorio, y seguridad por filas forzada.**
   - Cada tabla nace en su migración con `ENABLE` y `FORCE ROW LEVEL SECURITY` y políticas `USING` y `WITH CHECK`
     que comparan `laboratorio_id` con el laboratorio de la transacción. Las políticas tratan el valor vacío (`''`,
     que es lo que devuelve `current_setting` fuera de la transacción que lo fijó) y el nulo como «sin laboratorio»:
     no se ve nada (falla cerrada).
   - **Roles:** el dueño de las tablas (solo migraciones, nunca lo usa un servicio en marcha); la cuenta de la
     aplicación (sin superusuario, sin `BYPASSRLS`, sin permisos de estructura, `GRANT` mínimo y explícito); y la cuenta
     de procesos de la plataforma (ver abajo).
   - El laboratorio lo fija **la capa de datos de la API** al abrir cada transacción, con
     `set_config('app.laboratorio_id', <valor de la sesión del servidor>, true)`; nunca sale del navegador (GEN-003).
   - Las tablas hijas (pagos, mensajes, archivos y eventos de una orden) llevan su propio `laboratorio_id` y una llave
     foránea compuesta `(laboratorio_id, id_padre)` para que un hijo no pueda apuntar a un padre de otro laboratorio.
   - Fundamento: es lo que pide la SPEC, lo que ya funciona en LID y el patrón documentado por PostgreSQL.
   - Riesgo (caso concreto): si alguien logra ejecutar SQL arbitrario con la cuenta de la aplicación, puede llamar a
     `set_config('app.laboratorio_id', '<otro>', true)` y leer otro laboratorio. Mitigación de esta opción sola: solo
     consultas con parámetros (nunca SQL armado con texto), revisión de seguridad en todo cambio de consultas y prueba
     de 404 entre laboratorios en cada ruta (GEN-104). **Eso mitiga, no cumple, GEN-102 y GEN-103.**
   - **Variante reforzada (necesaria para cumplir GEN-102 y GEN-103):** la cuenta de la aplicación no puede fijar el
     laboratorio por sí misma; solo una función `SECURITY DEFINER` con `search_path` fijo lo hace, y exige una prueba
     de la sesión firmada por la API con una clave que **no vive en la base** (la tiene solo la API, como secreto,
     GEN-150). Quien ejecute SQL con la cuenta de la aplicación no tiene esa clave. El diseño exacto (cómo impedir que
     la cuenta de la aplicación escriba la variable directamente) se escribe y se prueba antes de aceptar.
   - Costo: ninguno extra de proveedor; algo más de trabajo en cada migración.
2. **Un esquema por laboratorio** (mismas tablas repetidas en `lab_001`, `lab_002`, …). Fundamento: separación visible.
   Riesgo: migraciones multiplicadas por cada laboratorio, conexiones y consultas de la plataforma más complicadas, y
   el aislamiento sigue dependiendo de que la conexión apunte al esquema correcto. Costo: operación mucho mayor.
3. **Una base por laboratorio.** Fundamento: el aislamiento más fuerte y restaurar un laboratorio es trivial (GEN-171).
   Riesgo: costo y operación que crecen con cada cliente; contradice el «un solo sistema» de GEN-001 en la práctica.
   Costo: una instancia (o base) por laboratorio.

## Recomendación
**Opción 1 con la variante reforzada** desde el primer esquema. Nombre de la columna: **`laboratorio_id`** (en español,
`docs/reglas/estilo.md` regla 1). Cada ruta nueva lleva su prueba de «otro laboratorio recibe 404» contra Postgres real
(`pruebas/plantillas/`).

### Tablas globales (sin `laboratorio_id`)
GEN-006 exige que la cuenta de la persona sea global. Lista cerrada propuesta, que solo crece por un ADR o un PR de
riesgo alto: **cuentas de persona, credenciales, sesiones y contadores del freno de intentos (GEN-033)**. Para ellas:
- La cuenta de la aplicación las lee solo por columnas permitidas (`GRANT` por columna). Las columnas de credenciales
  (hashes, secretos del segundo factor) solo las lee el módulo de autenticación mediante funciones `SECURITY DEFINER`
  con `search_path` fijo que devuelven «sí/no», nunca el valor.
- Caso que se evita: un `JOIN` defectuoso en una consulta de un laboratorio que devuelve correos y hashes de personas
  de otros laboratorios. Prueba obligatoria: la cuenta de la aplicación no puede leer hashes ni listar personas sin
  relación con el laboratorio de la transacción.
- La relación persona–laboratorio **sí** lleva `laboratorio_id` y seguridad por filas.

### Antes de tener laboratorio (elegir con cuál trabajar, GEN-006)
Tras iniciar sesión todavía no hay laboratorio fijado, y la seguridad por filas no deja ver ninguna relación. Para
listar **solo los laboratorios de esa persona** se usa una función `SECURITY DEFINER` con `search_path` fijo que recibe
la persona de la sesión verificada y devuelve solo sus relaciones activas (identificador y nombre del laboratorio).
Nunca se resuelve con una política permisiva ni con la cuenta de la plataforma.

### Cuenta de procesos de la plataforma
Es el punto más delicado: una política «ve todo» para ella equivale a `BYPASSRLS`. Propuesta:
- Credenciales propias, **nunca** presentes en el servicio de la aplicación; solo en las tareas programadas que la
  necesitan.
- Lista cerrada de operaciones (respaldo lógico, ADR-T5; cifras agregadas del operador, GEN-011; purga, GEN-160), cada
  una como función con su propio permiso y registro en la bitácora.
- El modo acompañamiento del operador (GEN-110) **no** usa esta cuenta: fija el laboratorio igual que una sesión normal,
  en solo lectura.

## Decisión
David (2026-12-10) **elige la opción 1 con la variante reforzada**. No se acepta hasta la auditoría externa que hará
David; mientras tanto, el estado sigue «propuesto».

## Consecuencias
- Toda migración con datos de un laboratorio lleva la evidencia de `docs/plantillas/EVIDENCIA-BD.sql` en su PR.
- Restaurar un solo laboratorio (GEN-171): cumplimiento pendiente (ADR-T5).
- Con un intermediario de conexiones en modo transacción, `set_config(..., true)` sigue funcionando porque vive en la
  transacción; un valor de sesión (sin `true`) **no** se permite.
- Para cambiar de opinión: pasar a la opción 3 más adelante es posible copiando por `laboratorio_id`.

## Pendiente para aceptar
- Diseño y prueba de la variante reforzada (que la cuenta de la aplicación no pueda fijar el laboratorio sin la prueba
  firmada). La firma debe ser **asimétrica**: la llave privada vive solo en la API y la base guarda solo la pública;
  una firma con clave compartida obligaría a guardar la clave en la base. Debe resolver también cómo se impide que la
  cuenta de la aplicación escriba la variable directamente.
- Probar en el proveedor elegido (ADR-T5) que se puede crear la cuenta de la aplicación **sin `BYPASSRLS`** y con un
  dueño de tablas distinto, y que `FORCE` aplica al dueño.
- Revisión adicional por otra persona o modelo con experiencia en seguridad de PostgreSQL (recomendación del
  auditor-de-plan).

## Fuentes (consultadas 2026-12-10)
- https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- https://www.postgresql.org/docs/current/functions-admin.html (`set_config`, `current_setting`)
- Informes `docs/specs/minado/transversal-lid-2026-12-10.md` (MIN-TEN-004 a MIN-TEN-009, R2) y
  `docs/specs/minado/transversal-web-labden-2026-12-10.md` (R1, R8)
