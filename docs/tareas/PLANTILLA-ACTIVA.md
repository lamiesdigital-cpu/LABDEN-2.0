# Registro de la tarea activa: <tema>

Única fuente del estado de este trabajo (`AGENTS.md` §9). Copiar como `<TEMA>-ACTIVA.md`.

- Se escribe **al final**, un corte por sesión o por paso terminado; nunca se reescriben cortes viejos.
- Se lee **solo el corte más reciente** (el archivo crece: usar `tail` o leer por rangos).
- Una sola tarea en curso a la vez. Otra sesión solo toma el relevo si el último corte dice **Relevo: disponible**.
- Antes de atribuir el estado al árbol actual, se confirma con Git: rama, commit, índice y diff.
- Retomar el estado no autoriza implementar: manda el rol y el alcance de la petición actual.

<!-- Un corte por bloque, el más nuevo al final. -->

### <Título del corte> · AAAA-MM-DD
- **Rama y commit:** `<rama>` en `<hash>` (con o sin cambios sin commit).
- **Hecho:** <qué quedó, con sus ID de SPEC>.
- **Verificación:** aprobadas, fallidas, omitidas y no ejecutadas, con sus números.
- **Migraciones:** <cuáles entraron>; siguiente número libre: **<n>**.
- **Decisiones abiertas:** <qué espera a David o al cliente, y dónde está anotado>.
- **Siguiente:** <un solo paso>.
- **Relevo:** en curso por <sesión> / disponible.
