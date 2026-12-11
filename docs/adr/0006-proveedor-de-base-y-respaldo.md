# ADR-0006 (ADR-T5): Proveedor de base de datos y de respaldo

- **Estado:** aceptado (David, 2026-12-10), con lo pendiente al final
- **Fecha:** 2026-12-10
- **Decide:** David
- **Cumple:** GEN-170 (perder como máximo 15 minutos; volver en 4 horas), GEN-172 (respaldos cifrados y aparte), GEN-173 (revisión diaria con aviso y prueba real mensual), GEN-174 (si el
  proveedor no puede, se detiene y se consulta a David), GEN-175 (prueba completa antes de migrar clientes de WL),
  GEN-132 (conexión cifrada y verificada). **GEN-171 (restaurar un solo laboratorio): cumplimiento pendiente** (ver
  abajo).
- **Depende de:** ADR-0001 (proveedor y PostgreSQL 18), ADR-T1 (roles sin `BYPASSRLS`).

## Contexto
Perder como máximo 15 minutos exige recuperación a un punto en el tiempo (registro continuo de cambios), no solo un
respaldo diario. Restaurar **un solo** laboratorio no lo da ningún proveedor de forma nativa: se restaura todo en un
ambiente aparte y se copia solo lo de ese laboratorio (por `laboratorio_id`, ADR-T1).

## Opciones consideradas
1. **Google Cloud SQL para PostgreSQL, región México (`northamerica-south1`).**
   - Fundamento: mismo proveedor que la aplicación (ADR-0001); respaldos cifrados por defecto (llaves de Google o
     propias); recuperación a un punto en el tiempo; copia de respaldos a otra región o proyecto para GEN-172.
   - Riesgo: **no se confirmó** en la documentación el rango de recuperación a un punto en el tiempo ni el precio en esa
     región; hay que verificar que la cuenta de la aplicación queda sin `BYPASSRLS`.
   - Costo aproximado, **por confirmar**: del orden de 100–250 USD al mes con alta disponibilidad, más almacenamiento.
2. **AWS RDS para PostgreSQL, región México (`mx-central-1`).**
   - Fundamento: recuperación a un punto en el tiempo dentro del periodo de retención (registros cada 5 minutos a
     almacenamiento aparte), maduro, región en México.
   - Riesgo: precios no confirmados; el usuario maestro pertenece a `rds_superuser` y hay que confirmar cómo se crea la
     cuenta de la aplicación sin `BYPASSRLS`.
   - Costo: parecido a la opción 1, por confirmar.
3. **Supabase o Neon (sin región en México).**
   - Fundamento: lo que WL conoce; Supabase Pro desde 25 USD al mes más 100 USD al mes por 7 días de recuperación a un
     punto en el tiempo (registro cada 2 minutos); Neon con historial de hasta 7 o 30 días según el plan, por consumo.
   - Riesgo: datos en EE. UU.; en Supabase los roles de sistema traen `BYPASSRLS`; la documentación revisada no habla
     del cifrado de los respaldos.
   - Costo: del orden de 125–200 USD al mes con la recuperación incluida (consultado 2026-12-10, por confirmar).

## Recomendación
**Opción 1** si se confirma lo pendiente; si no, **se detiene y se consulta a David** (GEN-174), con la opción 2 como
alternativa propuesta. En cualquiera:
- **GEN-170:** recuperación a un punto en el tiempo activa. Las 4 horas son un **requisito**, no una meta: si una prueba
  real las supera, aplica GEN-174. **Escenario que cubre:** errores de datos y fallas de la instancia dentro del mismo
  proyecto. **Hueco declarado:** si se borra la instancia o se compromete el proyecto entero, los respaldos automáticos
  pueden perderse con ella y queda la copia lógica externa; con una copia diaria, la pérdida sería de hasta 24 horas,
  no 15 minutos. Para cerrarlo hace falta enviar también el registro continuo de cambios fuera del proyecto, o copias
  externas más frecuentes; se decide al aceptar (consultar a David, GEN-174).
- **GEN-171 (pendiente):** el camino propuesto es restaurar en una instancia aislada y copiar solo las filas de ese
  `laboratorio_id`. Falta decidir si se reemplazan o se combinan las filas actuales, y qué pasa con las tablas globales
  (cuentas, ADR-T1). No se da por cumplido hasta su primera prueba real; el detalle va en la SPEC de LAB.
- **GEN-172:** respaldos cifrados y además una copia lógica diaria cifrada en otro proyecto o cuenta, con acceso
  separado. **Con qué cuenta se hace:** `pg_dump` con una cuenta sujeta a seguridad por filas forzada falla o devuelve
  datos parciales; tampoco se le da `BYPASSRLS` a la cuenta de la aplicación. Se usa una cuenta de respaldo exclusiva
  (de la plataforma, ADR-T1), de solo lectura, cuyas credenciales viven solo en la tarea de respaldo; si el proveedor
  no permite eso sin `BYPASSRLS`, se le consulta a David antes de seguir.
- **GEN-132:** toda conexión a la base con TLS verificado (modo `verify-full`, con el certificado del proveedor), con una
  prueba que demuestre que una conexión sin verificación es rechazada.
- **GEN-173:** una tarea diaria verifica el último respaldo y avisa si falla; una vez al mes se restaura de verdad en
  un ambiente aislado (alternando completo y un solo laboratorio) y se registra resultado y duración.
- **GEN-175:** prueba completa antes de la migración, con su registro.
- **GEN-174:** si al verificar algo de lo anterior no se cumple, se detiene y se consulta a David.

## Decisión
David (2026-12-10) acepta la **opción 1: Cloud SQL para PostgreSQL, edición Enterprise, en `northamerica-south1`**
(ADR-0001), y **cierra el hueco declarado de GEN-170** así: copia **continua** de los respaldos y del registro de
cambios a **otro proyecto de Google** en la **misma región de México**, con acceso separado.

Cómo se haría (documentación oficial, 2026-12-10): con los **respaldos mejorados** de Cloud SQL (servicio Backup and
DR), que guardan los respaldos en una bóveda que Google recomienda poner en un proyecto distinto; Backup and DR está
disponible en `northamerica-south1` (unos 0.10 USD por GB al mes entre almacenamiento y gestión). La recuperación a
un punto en el tiempo sigue disponible con ellos. **Por confirmar antes de dar el hueco por cerrado:** que el
registro de cambios también llegue a la bóveda de forma continua (la documentación dice que la recuperación funciona
«con los registros», pero no explica dónde viven); se prueba borrando una instancia de prueba y recuperando desde el
otro proyecto. Si no llega, la pérdida en ese escenario sigue siendo la de la última copia y se consulta a David
(GEN-174).

**Pendiente (decide David con el asesor legal, GEN-131):** una copia adicional **fuera de México**.

## Consecuencias
- Crear cualquier recurso pagado requiere el OK explícito de David (`AGENTS.md` §7).
- El costo real se confirma con la calculadora oficial antes de aceptar este ADR.

## Pendiente (se cierra al implementar)
- Rango confirmado: el registro de cambios se guarda hasta 7 días en Enterprise. Costo real con la calculadora.
- Prueba de que el registro de cambios llega a la bóveda del otro proyecto (arriba).
- Prueba real de una cuenta sin `BYPASSRLS` (ADR-T1) en el proveedor elegido.

## Fuentes (consultadas 2026-12-10)
- https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/backups
- https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html
- https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.RegionsAndAvailabilityZones.html
- https://supabase.com/pricing; https://supabase.com/docs/guides/platform/backups
- https://neon.com/pricing; https://neon.com/docs/manage/roles
- https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/backup-options;
  https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/configure-pitr
- https://cloud.google.com/backup-disaster-recovery/pricing
