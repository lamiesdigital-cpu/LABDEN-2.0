# Herramientas de Inovatech para adaptar (referencia, no se copian tal cual)

Herramientas ya probadas en `davazm3-cmd/inovatech-erp` (rama `dev`, commit 90dc605, 2026-12-10), bajo
`production-board-v2/`. Resuelven problemas que todo proyecto del kit va a tener, pero están atadas al stack de
Inovatech (JavaScript, `node --test`, Keycloak, Railway, Docker Compose). No entran al kit como código porque
generalizarlas sin un proyecto real donde probarlas metería piezas sin verificar (David, 2026-12-10, opción 1).

**Cuándo se usan:** en la primera ola de un proyecto nuevo (LABDEN 2.0), con el stack ya decidido. Se lee la
herramienta, se reescribe para ese stack con prueba primero, y se anota en `docs/KIT-ORIGEN.md`. Son código de David:
se pueden leer y adaptar. No se copian datos, credenciales ni configuración de ninguna instalación.

| Herramienta | Archivo en Inovatech | Qué resuelve | Qué llena en el kit | Atada a |
|---|---|---|---|---|
| Verificación previa al PR | `dev/erp/verificar-pr.mjs`, `dev/erp/ci-pasos.mjs` | Un solo comando que no se detiene en el primer fallo y entrega la tabla de aprobadas, fallidas, omitidas y no ejecutadas para el PR. Revisa cada commit que se sube (`--hasta`), no el árbol de trabajo. Lee los pasos del propio `ci.yml`, así lo local y el CI no divergen | `comandos.verificar` de `kit.config.json` y `.githooks/pre-push` (hoy corre un comando sobre el árbol de trabajo) | Los nombres de los jobs de su `ci.yml`, npm |
| Entorno de prueba aislado | `dev/erp/entorno-prueba.mjs`, `dev/erp/base-prueba.mjs` | Cada corrida crea su base propia, migrada y sembrada, y su API y su web en puertos dedicados; al terminar detiene solo lo que lanzó y borra solo la base que él creó (la marca y se niega a borrar una sin marca) | `arnesAislado` de `kit.config.json` (hoy vacío) y el subagente `verificador` | Postgres local en Docker, Keycloak de pruebas, puertos fijos |
| Clúster desechable | `dev/erp/pruebas-aisladas.mjs`, `dev/compose.erp-aislado.yml` | Corre en un Postgres sin puertos publicados y en memoria las pruebas que alteran el clúster (migrador, roles, privilegios), y lo baja al terminar | Las pruebas de `pruebas/plantillas/` que tocan roles y RLS | Docker Compose |
| Sincronizar y vista previa | `dev/erp/sincronizar.mjs`, `dev/erp/sincronizar.ejemplo.json` | Tras cada fusión deja el portal local en `dev` y producción en `main`, y comprueba con la huella del código que cada lugar corre lo que dice. `--vista-previa <rama>` pone el portal local en una rama sin migrar la base | La regla «primero en local» (`AGENTS.md` §1), que hoy no tiene herramienta, y el paso 6 de `my-deploy` | Railway, la huella de su API |
| Respaldo y restauración | `dev/erp/respaldo.mjs`, `dev/erp/restaurar.mjs` | Respaldo por flujo con su huella sha256; la restauración exige la huella | `my-deploy` y `auditoria-produccion` (mencionan respaldos, sin herramienta) | Postgres en contenedor |

Otras piezas que conviene leer al adaptar: `dev/erp/suites-por-cambio.mjs` (más fina que la del kit: reparte suites en
partes y detecta el núcleo), `.claude/hooks/verificar-al-terminar.sh` (cambia a la versión de Node del proyecto con nvm)
y `docs/ERP-LOCAL-MAC.md` (cómo se monta el ambiente local).
