# ADR-0002 (ADR-T1): Cómo separa la base a los laboratorios

- **Estado:** propuesto
- **Fecha:** 2026-12-10
- **Decide:** David
- **Cumple:** GEN-100, GEN-101, GEN-102, GEN-103, GEN-104 (y GEN-003, GEN-004); `AGENTS.md` §4 («Aislamiento entre
  clientes», «Revisión de seguridad de BD»). Fija además el nombre de la columna que separa a los laboratorios
  (`AGENTS.md` §0).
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
     que comparan `laboratorio_id` con el laboratorio de la transacción.
   - **Tres roles:** el dueño de las tablas (solo migraciones), la cuenta de la aplicación (sin superusuario, sin
     `BYPASSRLS`, sin permisos de estructura, `GRANT` mínimo) y una cuenta de procesos de la plataforma para lo que
     cruza laboratorios (respaldos, tareas del operador), también sin `BYPASSRLS` y con políticas propias auditadas.
   - El laboratorio lo fija **la capa de datos de la API** al abrir cada transacción, con
     `set_config('app.laboratorio_id', <valor de la sesión del servidor>, true)`; nunca sale del navegador (GEN-003).
     Fuera de una transacción con ese valor, las políticas no dejan ver nada (falla cerrada).
   - Las tablas hijas (pagos, mensajes, archivos y eventos de una orden) llevan su propio `laboratorio_id` y una llave
     foránea compuesta `(laboratorio_id, id_padre)` para que un hijo no pueda apuntar a un padre de otro laboratorio.
   - Fundamento: es lo que pide la SPEC, lo que ya funciona en LID y el patrón documentado por PostgreSQL.
   - Riesgo: si alguien logra ejecutar SQL arbitrario con la cuenta de la aplicación, puede llamar a `set_config` y
     cambiar de laboratorio. Mitigación: solo consultas con parámetros (nunca SQL armado con texto), revisión de
     seguridad en todo cambio de consultas, prueba de 404 entre laboratorios en cada ruta (GEN-104), y la variante
     reforzada de abajo si David la elige.
   - Costo: ninguno extra de proveedor; algo más de trabajo en cada migración.
   - **Variante reforzada (para GEN-102):** en vez de `set_config` directo, la API llama a una función
     `SECURITY DEFINER` con `search_path` fijo que recibe una prueba firmada de la sesión y es la única que puede fijar
     el laboratorio. Más segura contra inyección; más compleja. Se puede añadir después sin cambiar el modelo.
2. **Un esquema por laboratorio** (mismas tablas repetidas en `lab_001`, `lab_002`, …). Fundamento: separación visible.
   Riesgo: migraciones multiplicadas por cada laboratorio, conexiones y consultas de la plataforma más complicadas, y
   el aislamiento sigue dependiendo de que la conexión apunte al esquema correcto. Costo: operación mucho mayor.
3. **Una base por laboratorio.** Fundamento: el aislamiento más fuerte y restaurar un laboratorio es trivial (GEN-171).
   Riesgo: costo y operación que crecen con cada cliente; contradice el «un solo sistema» de GEN-001 en la práctica.
   Costo: una instancia (o base) por laboratorio.

## Recomendación
**Opción 1**, con la variante reforzada como mejora planeada antes de migrar clientes de WL. Nombre de la columna:
**`laboratorio_id`** (en español, `docs/reglas/estilo.md` regla 1). Cada ruta nueva lleva su prueba de «otro laboratorio
recibe 404» contra Postgres real (`pruebas/plantillas/`).

## Decisión
Pendiente de David.

## Consecuencias
- Toda migración con datos de un laboratorio lleva la evidencia de `docs/plantillas/EVIDENCIA-BD.sql` en su PR.
- Restaurar un solo laboratorio (GEN-171) no es nativo: se resuelve en ADR-T5.
- Con un intermediario de conexiones en modo transacción, `set_config(..., true)` sigue funcionando porque vive en la
  transacción; un valor de sesión (sin `true`) **no** se permite.
- Para cambiar de opinión: pasar a la opción 3 más adelante es posible copiando por `laboratorio_id`.

## Pendiente para aceptar
- Probar en el proveedor elegido (ADR-T5) que se puede crear la cuenta de la aplicación **sin `BYPASSRLS`** y con un
  dueño de tablas distinto, y que `FORCE` aplica al dueño.

## Fuentes (consultadas 2026-12-10)
- https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- https://www.postgresql.org/docs/current/functions-admin.html (`set_config`, `current_setting`)
- Informes `docs/specs/minado/transversal-lid-2026-12-10.md` (MIN-TEN-004 a MIN-TEN-009, R2) y
  `docs/specs/minado/transversal-web-labden-2026-12-10.md` (R1, R8)
