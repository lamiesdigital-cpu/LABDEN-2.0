# Decisiones de David sobre discrepancias SPEC–código

Misma autoridad que las decisiones del cliente (`AGENTS.md` §3). Una fila por decisión. Antes de presentar una
discrepancia en un PR, buscar aquí si ya está decidida.

| Fecha | PR | Qué chocaba (SPEC ↔ código) | Salida elegida | Regla dictada |
|---|---|---|---|---|
| <!-- AAAA-MM-DD --> | <!-- #n --> | <!-- ID de SPEC y ruta:línea --> | <!-- prevalece SPEC / prevalece código / manda el cliente --> | <!-- la regla, en una frase --> |
| 2026-12-12 | #27 (P3b) | GEN-009 y ACC-060 (dar acceso es solo del permiso protegido) ↔ la descripción de `gestionar_equipo` en el catálogo de la base (`db/migraciones/0005_permisos_y_roles.sql:260`, borrador de P3b), que decía que daba acceso | Prevalece la SPEC | `gestionar_equipo` es ver la lista del personal y editar sus datos de trabajo que no dan acceso; dar acceso es de `administrar_accesos`. Solo cambia el texto del catálogo; la SPEC ya lo decía |

## Cierre cuando el cliente contesta un pendiente
1. La respuesta va a `docs/decisiones/DECISIONES-CLIENTE-<fecha>.md`.
2. Su fila se borra de `docs/PREGUNTAS-CLIENTE.md`.
3. Se agrega aquí la fila de la decisión.
4. La SPEC y el código se ajustan en un PR.
