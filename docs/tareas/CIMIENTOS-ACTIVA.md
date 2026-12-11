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

### P1: ronda 1 de revisión corregida · 2026-12-10
- **Rama y commit:** `agrega/esqueleto-repositorio`, sin push.
- **Hecho:** correcciones de la ronda 1 de `revisor-spec` y `revisor-seguridad`:
  - la guarda de permisos revisa todos los manejadores de la ruta y rechaza un manejador declarado dos veces;
  - `LABDEN_ORIGEN` es un origen exacto;
  - el registro borra correos con acentos, tokens largos y campos sensibles por su nombre, escapa los saltos de
    línea y recorta los textos largos;
  - la antifalsificación protege todo método salvo GET, HEAD y OPTIONS;
  - el validador de secretos rechaza secuencias y filas del teclado, y las pruebas generan secretos al azar;
  - el arnés borra el contenedor ante Ctrl+C o SIGTERM y fija la imagen por su digest;
  - el CI muestra `npm audit` (informe, no bloquea);
  - el ADR-0007 lleva una nota sobre la CSP de la API.
- **Verificación:** `npm run verificar` en verde (56 pruebas sin base); `npm run pruebas:base` 1 aprobada y 0
  omitidas; Ctrl+C a media corrida deja 0 contenedores (salida 130).
- **Desviaciones anotadas para David (no bloquean P1):**
  - D7 pedía que el correo falso guardara los mensajes en la base de pruebas; en P1 los guarda en memoria porque
    aún no hay tablas. Se mueve a la base cuando exista (P2 o P5).
  - `dist/` de `apps/api` y `apps/auth` todavía no corre fuera del monorepo (importa paquetes `.ts` del espacio de
    trabajo); se resuelve en el plan de despliegue.
  - Quedan para pasos posteriores: P5 debe atar el token antifalsificación a la sesión con vencimiento; tamaño
    máximo del cuerpo, límites de frecuencia y `statement_timeout` van en sus pasos; las pruebas de RLS usarán un rol
    sin BYPASSRLS.
- **Siguiente:** ronda 2 de los revisores y, con el OK de David, push, PR y CI.
- **Relevo:** en curso por la sesión principal.

### P1 fusionado; P2 detenido · 2026-12-10
- **Rama y commit:** P1 fusionado en dev (#16, ce8d073); PR #15 fusionado (7203f54, con D-ACC-22). P2 en
  `documenta/investigacion-better-auth`, solo en local (sin push).
- **Hecho:** investigación de P2 en `docs/planes/cimientos-investigacion-better-auth.md`.
- **Detenido:** Better Auth 1.7.30 guarda el token de sesión en claro y no tiene opción de hash; es la condición de
  parada de P2 (ADR-0002, ADR-0003, ADR-0005). Los códigos de respaldo también son reversibles. Además, `better-auth`
  tiene un solo mantenedor en npm (D1) y no se instaló.
- **Otros resultados:** Argon2id viene de serie en Node 24 (`crypto.argon2`), así que no hace falta biblioteca. El
  reenvío de Next.js no conserva la IP real de origen. Cloud Run recibe tráfico externo por un solo puerto.
- **Decisión de David (2026-12-10):** salida 1, sesiones y credenciales propias sin Better Auth, con las condiciones
  de la sección 6 del documento.
- **Siguiente:** el ADR nuevo de autenticación propia, con `auditor-de-plan` y `auditor-fable`; David lo aprueba antes
  de construir.
- **Relevo:** en curso por la sesión principal.
