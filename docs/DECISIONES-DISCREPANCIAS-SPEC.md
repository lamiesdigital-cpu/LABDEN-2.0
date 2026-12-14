# Decisiones de David sobre discrepancias SPEC–código

Misma autoridad que las decisiones del cliente (`AGENTS.md` §3). Una fila por decisión. Antes de presentar una
discrepancia en un PR, buscar aquí si ya está decidida.

| Fecha | PR | Qué chocaba (SPEC ↔ código) | Salida elegida | Regla dictada |
|---|---|---|---|---|
| <!-- AAAA-MM-DD --> | <!-- #n --> | <!-- ID de SPEC y ruta:línea --> | <!-- prevalece SPEC / prevalece código / manda el cliente --> | <!-- la regla, en una frase --> |
| 2026-12-12 | #27 (P3b) | GEN-009 y ACC-060 (dar acceso es solo del permiso protegido) ↔ la descripción de `gestionar_equipo` en el catálogo de la base (`db/migraciones/0005_permisos_y_roles.sql:260`, borrador de P3b), que decía que daba acceso | Prevalece la SPEC | `gestionar_equipo` es ver la lista del personal y editar sus datos de trabajo que no dan acceso; dar acceso es de `administrar_accesos`. Solo cambia el texto del catálogo; la SPEC ya lo decía |
| 2026-12-13 | PR del plan de P5 (`docs/planes/cimientos-p5-inicio-sesion.md`, D-P5-11) | GEN-034 y ADR-0008 sección 8 (D-0008-4: la contraseña no puede contener el nombre del laboratorio en el que se registra) ↔ P5: el servicio de inicio de sesión (`labden_auth`) no lee el nombre del laboratorio al fijar una contraseña | Aplazado por David (ni prevalece la SPEC ni el código por ahora; la regla de GEN-034 no cambia) | En P5 la lista de palabras se aplica sin el nombre del laboratorio; las demás palabras de la sección 8 sí se aplican. Se retoma en **P8** (invitaciones de ACC, donde la invitación ya trae el laboratorio; paso propuesto por el agente), antes de cerrar los cimientos |

## Cierre cuando el cliente contesta un pendiente
1. La respuesta va a `docs/decisiones/DECISIONES-CLIENTE-<fecha>.md`.
2. Su fila se borra de `docs/PREGUNTAS-CLIENTE.md`.
3. Se agrega aquí la fila de la decisión.
4. La SPEC y el código se ajustan en un PR.
