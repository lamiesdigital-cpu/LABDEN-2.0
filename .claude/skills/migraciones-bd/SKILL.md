---
name: migraciones-bd
description: Patrones para migraciones seguras de Postgres sin detener el servicio - agregar columnas e índices sin bloquear, renombrar con expandir y contraer, rellenar datos por lotes, separar estructura de datos y validar antes de cambiar lecturas. Usar al crear o revisar una migración, y en la migración de clientes de un sistema a otro. Adaptada de ECC (database-migrations).
---

# Migraciones seguras

Complementa `AGENTS.md` §4 (inmutables, compatibles hacia atrás, sin datos de ejemplo, RLS y permisos). Donde esta guía
y `AGENTS.md` digan cosas distintas, manda `AGENTS.md`.

## Principios
1. Todo cambio a la base es una migración versionada; nunca se altera la base de producción a mano.
2. **Solo hacia adelante:** una migración ya aplicada no se edita; se corrige con una nueva. «Cómo se deshace» se escribe
   en el PR (qué migración nueva lo revertiría y qué pasa con los datos ya escritos).
3. **Estructura y datos separados:** el cambio de estructura (DDL) y el relleno de datos (DML) van en migraciones
   distintas.
4. Se prueba contra una copia del tamaño real (o el volumen de prueba del proyecto): lo que tarda un segundo con 100 filas
   puede bloquear minutos con un millón.

## Antes de aplicar cualquier migración
- [ ] Pasa **desde cero por los dos caminos** (`AGENTS.md` §4): base de desarrollo (base nueva → migraciones → semillas) e
      instalación real (base nueva → migraciones → instalación, sin datos de ejemplo).
- [ ] Revisado qué bloqueo toma cada sentencia y por cuánto tiempo; `SET lock_timeout` para no quedarse esperando.
- [ ] En tablas con datos, la columna nueva admite nulos o tiene un valor por defecto compatible (no volátil).
- [ ] Índices en tablas existentes con `CREATE INDEX CONCURRENTLY` (no corre dentro de una transacción: la herramienta de
      migraciones debe permitirlo).
- [ ] El relleno de datos va en su propia migración y por lotes.
- [ ] Probado contra una copia o el volumen de prueba.
- [ ] «Cómo se deshace» escrito en el PR.
- [ ] Evidencia de seguridad de BD (`docs/plantillas/EVIDENCIA-BD.sql`) si la tabla es nueva o cambian permisos.

## Patrones
- **Agregar columna:** `ADD COLUMN ... NULL` o con valor por defecto no volátil (no reescribe la tabla, pero sí toma un
  bloqueo exclusivo breve: transacción corta). `NOT NULL` sin valor por defecto falla en una tabla con datos.
- **Índice sin bloquear escrituras:** `CREATE INDEX CONCURRENTLY`.
- **Renombrar sin parar (expandir y contraer):**
  1. Migración: agregar la columna nueva.
  2. App v2: lee la vieja y **escribe en las dos** (todas las rutas de escritura, tareas e importaciones).
  3. Migración de datos: rellenar por rangos de llave primaria, cada rango en su transacción, copiando el valor actual
     en el mismo `UPDATE` (`WHERE nueva IS DISTINCT FROM vieja`).
  4. Validar: `SELECT count(*) ... WHERE nueva IS DISTINCT FROM vieja` debe dar 0 antes de cambiar lecturas.
  5. App v3: lee la nueva y sigue escribiendo en las dos durante la ventana en que se podría regresar.
  6. App v4: solo la nueva.
  7. Migración aparte: borrar la vieja, después de revisar qué depende de ella.
- **Relleno grande:** por lotes acotados, reanudable, idempotente, con conteo de verificación al final.

## Migrar clientes de un sistema a otro
- Cada tabla y campo del sistema viejo tiene destino o razón escrita para dejarlo (SPEC de migración).
- Se migra primero a una base de prueba con una copia; se compara con conteos y sumas (órdenes, montos, saldos por
  cliente) entre origen y destino; las diferencias se explican antes de tocar producción.
- Volúmenes grandes (tomado de `data-throughput-accelerator` de ECC): se mide por separado la extracción, la
  transferencia, la carga y la transformación, para saber dónde está lo lento; se carga por lotes reanudables; cada lote
  deja conteo y suma de control; al final, la prueba de que llegó completo (conteos y sumas iguales en origen y destino)
  va en el informe.
- Ningún dato real se versiona ni se copia a la máquina de desarrollo sin el OK de David.
