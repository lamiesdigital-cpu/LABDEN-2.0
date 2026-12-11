# Registro de la tarea activa: cimientos de la ola 1a

Única fuente del estado de este trabajo (`AGENTS.md` §9). Plan: `docs/planes/cimientos-ola-1a-2026-12-10.md`.

- Se escribe **al final**, un corte por sesión o por paso terminado; nunca se reescriben cortes viejos.
- Se lee **solo el corte más reciente** (el archivo crece: usar `tail` o leer por rangos).
- Una sola tarea en curso a la vez. Otra sesión solo toma el relevo si el último corte dice **Relevo: disponible**.
- Antes de atribuir el estado al árbol actual, se confirma con Git: rama, commit, índice y diff.
- Retomar el estado no autoriza implementar: manda el rol y el alcance de la petición actual.

### P0 terminado y P1 en revisión · 2026-12-10
- **Rama y commit:** `agrega/esqueleto-repositorio`, sin push (P1 es de riesgo alto: OK de David antes del push).
- **Hecho:**
  - P0: las SPEC de LAB, ACC y AUD están aprobadas y fusionadas en dev (#12, #13 y #14). El PR #15 (D-ACC-19 a
    D-ACC-21) espera el OK de David para fusionarse.
  - P1: monorepo npm con `apps/api`, `apps/auth`, `apps/web`, `packages/config`, `packages/contratos`,
    `packages/correo` y `packages/servidor`; arnés aislado; kit.config.json con Node 24.
- **Verificación:** lint, tipos y build en verde; 35 pruebas sin base aprobadas; 1 prueba con base aprobada (arnés con
  PostgreSQL 18.6); 0 omitidas.
- **Migraciones:** ninguna; siguiente número libre: **0001**.
- **Decisiones abiertas:** el OK de David para el push de P1 y la fusión del PR #15.
- **Siguiente:** revisión de P1 (`/myreview`) y, con el OK, push, PR y CI.
- **Relevo:** en curso por la sesión principal.
