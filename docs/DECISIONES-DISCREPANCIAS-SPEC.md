# Decisiones de David sobre discrepancias SPEC–código

Misma autoridad que las decisiones del cliente (`AGENTS.md` §3). Una fila por decisión. Antes de presentar una
discrepancia en un PR, buscar aquí si ya está decidida.

| Fecha | PR | Qué chocaba (SPEC ↔ código) | Salida elegida | Regla dictada |
|---|---|---|---|---|
| <!-- AAAA-MM-DD --> | <!-- #n --> | <!-- ID de SPEC y ruta:línea --> | <!-- prevalece SPEC / prevalece código / manda el cliente --> | <!-- la regla, en una frase --> |
| 2026-12-12 | #27 (P3b) | GEN-009 y ACC-060 (dar acceso es solo del permiso protegido) ↔ la descripción de `gestionar_equipo` en el catálogo de la base (`db/migraciones/0005_permisos_y_roles.sql:260`, borrador de P3b), que decía que daba acceso | Prevalece la SPEC | `gestionar_equipo` es ver la lista del personal y editar sus datos de trabajo que no dan acceso; dar acceso es de `administrar_accesos`. Solo cambia el texto del catálogo; la SPEC ya lo decía |
| 2026-12-13 | PR del plan de P5 (rama `documenta/plan-p5`; D-P5-11 de `docs/planes/cimientos-p5-inicio-sesion.md`) | GEN-034 (`docs/specs/SPEC-GENERAL.md:141`) y ADR-0008 sección 8 (D-0008-4: la contraseña no puede contener el nombre del laboratorio en el que se registra) ↔ plan de P5: el servicio de inicio de sesión (`labden_auth`) no lee el nombre del laboratorio al fijar una contraseña | Prevalece la SPEC | GEN-034 no cambia, pero su parte del nombre del laboratorio queda fuera de P5 (David); las demás palabras de la sección 8 sí se aplican en P5. Se retoma en **P8** (invitaciones de ACC, donde la invitación ya trae el laboratorio): el paso es propuesta del agente, igual que hacerlo antes de cerrar los cimientos |
| 2026-12-14 | P5a (rama `agrega/auth-p5a`; confirma la fila del 2026-12-13 de D-P5-11) | GEN-034 (`docs/specs/SPEC-GENERAL.md:141`) y ADR-0008 sección 8 (la contraseña no puede contener el nombre del laboratorio) ↔ `labden_auth` no lee el nombre del laboratorio en P5 | Prevalece la SPEC | David confirma que la parte del nombre del laboratorio se retoma en **P8** (invitaciones de ACC); deja de ser propuesta del agente |
| 2026-12-14 | P5a (rama `agrega/auth-p5a`; enmienda fechada a D-0008-4) | GEN-034 y ADR-0008 sección 8 (D-0008-4: la contraseña no puede contener la parte del correo antes de la arroba ni el nombre del laboratorio) ↔ `apps/auth/src/contrasenas/regla-contrasena.logica.ts` solo busca esas palabras si tienen 4 caracteres o más | Prevalece el código y se anota la regla (enmienda de D-0008-4) | David, 2026-12-14: se acepta el umbral de 4 caracteres para la parte del correo antes de la arroba y para el nombre del laboratorio; una palabra del contexto más corta no se busca dentro de la contraseña (sin umbral, una parte local de una letra rechazaría casi cualquier contraseña). |

## Cierre cuando el cliente contesta un pendiente
1. La respuesta va a `docs/decisiones/DECISIONES-CLIENTE-<fecha>.md`.
2. Su fila se borra de `docs/PREGUNTAS-CLIENTE.md`.
3. Se agrega aquí la fila de la decisión.
4. La SPEC y el código se ajustan en un PR.
