# ADR-0006 (ADR-T5): Proveedor de base de datos y de respaldo

- **Estado:** propuesto
- **Fecha:** 2026-12-10
- **Decide:** David
- **Cumple:** GEN-170 (perder como máximo 15 minutos; volver en 4 horas), GEN-171 (restaurar un solo laboratorio),
  GEN-172 (respaldos cifrados y aparte), GEN-173 (revisión diaria con aviso y prueba real mensual), GEN-174 (si el
  proveedor no puede, se detiene y se consulta a David), GEN-175 (prueba completa antes de migrar clientes de WL),
  GEN-132 (conexión cifrada y verificada).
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
   - Costo: del orden de 125–200 USD al mes con la recuperación incluida.

## Recomendación
**Opción 1** si se confirma lo pendiente; si no, **opción 2**. En cualquiera:
- **GEN-170:** recuperación a un punto en el tiempo activa; meta de 4 horas medida en las pruebas reales.
- **GEN-171:** procedimiento escrito y probado: restaurar en una instancia aislada y copiar solo las filas de ese
  `laboratorio_id` (con su bitácora). Se detalla en la SPEC de LAB.
- **GEN-172:** respaldos cifrados y además una copia lógica diaria cifrada en otro proyecto o cuenta, con acceso
  separado.
- **GEN-173:** una tarea diaria verifica el último respaldo y avisa si falla; una vez al mes se restaura de verdad en
  un ambiente aislado (alternando completo y un solo laboratorio) y se registra resultado y duración.
- **GEN-175:** prueba completa antes de la migración, con su registro.
- **GEN-174:** si al verificar algo de lo anterior no se cumple, se detiene y se consulta a David.

## Decisión
Pendiente de David.

## Consecuencias
- Crear cualquier recurso pagado requiere el OK explícito de David (`AGENTS.md` §7).
- El costo real se confirma con la calculadora oficial antes de aceptar este ADR.

## Pendiente para aceptar
- Rango y costo de la recuperación a un punto en el tiempo en la región elegida.
- Prueba real de una cuenta sin `BYPASSRLS` (ADR-T1) en el proveedor elegido.

## Fuentes (consultadas 2026-12-10)
- https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/backups
- https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html
- https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.RegionsAndAvailabilityZones.html
- https://supabase.com/pricing; https://supabase.com/docs/guides/platform/backups
- https://neon.com/pricing; https://neon.com/docs/manage/roles
