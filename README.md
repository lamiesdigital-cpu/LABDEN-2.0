# Kit de agentes de David

Plantilla para arrancar cualquier proyecto con las mismas reglas, subagentes, skills y ganchos de Claude Code. Junta lo
que ya funcionaba en LABDEN instalación dedicada (LID), admisioncrm, Web-LABDEN y Mi-espacio, más piezas elegidas de Everything Claude Code
(ECC). Qué entró y de dónde sale cada pieza: `docs/KIT-ORIGEN.md`.

## Qué trae
| Carpeta o archivo | Qué es |
|---|---|
| `AGENTS.md` | Las reglas (Claude y Codex las leen). La sección 0 se llena por proyecto. |
| `CLAUDE.md` | Importa `AGENTS.md` y agrega lo propio de Claude. |
| `REVIEW.md` | Qué cuenta como fallo, regla anti-ruido, gravedad, rondas y errores que se repiten. |
| `kit.config.json` | Comandos y rutas del proyecto. Lo leen los ganchos, los scripts y el CI. |
| `.claude/agents/` | `revisor-spec`, `revisor-seguridad`, `verificador`, `auditor-de-plan`, `minero-spec`. |
| `.claude/skills/` | 25 skills: orquestar un cambio de punta a punta, revisión y commits, prueba primero y casos dorados, planes por pasos, auditorías (clics, producción, rendimiento, configuración), QA local, vigilancia después de publicar, migraciones, datos sensibles, sesiones, lecciones, mapas, documentación y `my-deploy` (plantilla). Lista en `CLAUDE.md`. |
| `.claude/hooks/` y `.claude/settings.json` | Verificar al terminar cada turno, vigilar que los mapas no envejezcan, bloquear secretos al escribir, hechos antes de editar (sin bloquear), guardia del verificador. |
| `.githooks/` | `pre-commit` (gitleaks), `commit-msg` (formato `tipo(ámbito): descripción`, tabla en `docs/reglas/tipos-commit.json`) y `pre-push` (verificación). |
| `.github/` | CI barato en cada PR y completo a mano; plantilla de PR; salud semanal (apagada). |
| `scripts/kit/` | Pruebas según archivos cambiados, revisión de pruebas omitidas, manifiesto de aceptación. |
| `pruebas/` | Lista de omitidas permitidas y plantillas de pruebas constitucionales. |
| `opcionales/ECC.md` | Catálogo de skills de ECC (stack y dominio) que cada proyecto activa si las necesita. |
| `opcionales/lid.md` | Herramientas ya probadas en LID (verificación previa al PR, entorno aislado, vista previa, respaldo) para adaptar en la primera ola de un proyecto nuevo. |
| `opcionales/labden-2.0/` | Solo para LABDEN 2.0: estilo heredado de Web-LABDEN (`docs/reglas/estilo.md`), se copia al crear su repo. |
| `docs/` | Continuidad, lecciones, incidentes, preguntas al cliente, decisiones, ADR, SPEC, amenazas, reglas de código. |

## Cómo usarlo en un proyecto nuevo
1. **Copiar el kit** al repositorio nuevo (o crear el repositorio desde esta plantilla en GitHub).
2. **Llenar `AGENTS.md` §0** (qué es, clientes, stack, ambiente de prueba, despliegue).
3. **Ajustar `kit.config.json`**: comandos reales (lint, tipos, build, pruebas, verificar, ciCompleto), rutas de código,
   patrón de ID de la SPEC y el mapa de suites por módulo.
4. **Llenar la skill `my-deploy`** con el destino real. Mientras esté vacía, el agente no despliega.
5. **Llenar `docs/AMENAZAS.md`** y `docs/specs/SPEC-GENERAL.md`.
6. **Instalar los ganchos de Git** una vez por clon: `git config core.hooksPath .githooks`.
7. **Instalar gitleaks** en la Mac: `brew install gitleaks`.
8. **Copiar las pruebas constitucionales** que apliquen desde `pruebas/plantillas/` a la carpeta de pruebas del proyecto
   y renombrarlas a `.test.ts` (con el sufijo `.prueba.ts` el corredor no las toma, a propósito).
9. **Crear las ramas** `main` y `dev`, y proteger `main` en GitHub (solo por PR, sin forzar ni borrar).
10. **Activar solo las skills externas** del proveedor del proyecto (`docs/SKILLS-EXTERNAS.md`).

## Cómo usarlo en un proyecto que ya existe
No se copia encima. Se compara pieza por pieza contra lo que el proyecto ya tiene (como se hizo con la matriz) y se
adopta por partes, empezando por `REVIEW.md`, los revisores y los ganchos.

## Cómo se actualiza el kit
Una mejora que se descubre en un proyecto se trae aquí por PR, con su fila en `docs/KIT-ORIGEN.md`. Los proyectos que ya
usan el kit no se actualizan solos (es una plantilla): cada proyecto decide cuándo traer la mejora.

## Requisitos
Node 22 o superior, Git y gitleaks. Los ganchos y scripts no tienen dependencias de npm.
