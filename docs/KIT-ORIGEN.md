# De dónde sale cada pieza del kit

Matriz de decisión aprobada por David el 2026-12-10 («Matriz de decisión del kit de agentes»). Cada fila aprobada y dónde
quedó. Las que eligió «Solo en su proyecto» o «Descartar» no están en el kit, salvo la estructura que se indica.

## Reglas de trabajo
| ID | Pieza | Decisión | Dónde quedó | Origen |
|---|---|---|---|---|
| R01 | Ramas main/dev, OK de David para main (nota: primero en local, luego dev, luego main) | Entra | `AGENTS.md` §1 | LABDEN instalación dedicada (LID), admisioncrm, Web-LABDEN |
| R02 | Plan y auditoría por subagente limpio | Entra | `AGENTS.md` §2, `.claude/agents/auditor-de-plan.md` | admisioncrm, Web-LABDEN |
| R03 | La SPEC manda; ausencia no es permiso | Entra | `AGENTS.md` §3 | admisioncrm, LID |
| R04 | Discrepancias SPEC–código con tres salidas | Entra | `AGENTS.md` §3, `REVIEW.md`, `docs/DECISIONES-DISCREPANCIAS-SPEC.md` | LID |
| R05 | Registro único de preguntas y decisiones fechadas | Entra | `docs/PREGUNTAS-CLIENTE.md`, `docs/decisiones/` | LID, admisioncrm |
| R06 | Revisión de seguridad de BD con evidencia SQL | Entra | `AGENTS.md` §4, `docs/plantillas/EVIDENCIA-BD.sql` | admisioncrm, Web-LABDEN |
| R07 | Aislamiento entre clientes | Entra | `AGENTS.md` §4, `pruebas/plantillas/` | los cuatro repos |
| R08 | Migraciones inmutables | Entra | `AGENTS.md` §4 | LID, admisioncrm |
| R09 | Migraciones compatibles: primero la app | Entra | `AGENTS.md` §4 | Mi-espacio, admisioncrm |
| R10 | Primero en local | Entra | `AGENTS.md` §1 | LID |
| R11 | Sesiones en paralelo (nota: hasta 5, nunca dos sobre el mismo archivo; ampliada por K17) | Entra | `AGENTS.md` §1 | LID |
| R12 | El estado sale de Git, no de las notas | Entra | `AGENTS.md` §9, `docs/CONTINUIDAD-IA.md` | LID, Web-LABDEN |
| R13 | Documentación de la versión instalada | Entra | `AGENTS.md` §2 | LID |
| R14 | Control de minutos de GitHub Actions | Entra | `AGENTS.md` §1 y §7, `.github/workflows/ci.yml` | LID, admisioncrm |
| R15 | Reportar aprobadas/fallidas/omitidas/no ejecutadas | Entra | `AGENTS.md` §6 | LID, admisioncrm |

## Subagentes
| ID | Pieza | Decisión | Dónde quedó |
|---|---|---|---|
| A01 | revisor-spec | Entra (generalizado) | `.claude/agents/revisor-spec.md` |
| A02 | revisor-seguridad | Entra (generalizado) | `.claude/agents/revisor-seguridad.md`, `docs/AMENAZAS.md` |
| A03 | verificador | Entra (generalizado) | `.claude/agents/verificador.md` |
| A04 | auditor-de-plan | Entra | `.claude/agents/auditor-de-plan.md` |
| A05 | code-reviewer de ECC | Opción 2: sus reglas dentro de myreview, sin agente aparte | `REVIEW.md` «Regla anti-ruido», `.claude/skills/myreview/SKILL.md` §4 |

## Skills
| ID | Pieza | Decisión | Dónde quedó |
|---|---|---|---|
| S01 | myreview unificada | Entra | `.claude/skills/myreview/SKILL.md` (checklist de 14 puntos de admisioncrm y Web-LABDEN; orquesta a los revisores, K06) |
| S02 | my-deploy | Solo en su proyecto; el kit trae la plantilla | `.claude/skills/my-deploy/SKILL.md` (plantilla) |
| S03 | commit-seguro | Entra | `.claude/skills/commit-seguro/SKILL.md` |
| S04 | tdd | Entra (recortada) | `.claude/skills/tdd/SKILL.md` |
| S05 | buscar-antes-de-construir | Entra | `.claude/skills/buscar-antes-de-construir/SKILL.md` |
| S06 | verification-loop | Descartar | — |
| S07 | Buenas prácticas de Postgres | Entra (la de Supabase) | `skills-lock.json`, `docs/SKILLS-EXTERNAS.md` |
| S08 | api-design | Entra | `.claude/skills/diseno-api/SKILL.md` |
| S09 | Pruebas de navegador | Entra | `.claude/skills/pruebas-navegador/SKILL.md` |
| S10 | security-review de ECC | Descartar | — |
| S11 | continuous-learning-v2 | Descartar | — |
| S12 | Skills de proveedor | Entra (cada proyecto activa la suya) | `skills-lock.json`, `docs/SKILLS-EXTERNAS.md` |
| S13 | skills-lock e inventario | Entra | `skills-lock.json`, `docs/SKILLS-EXTERNAS.md` |

## Ganchos
| ID | Pieza | Decisión | Dónde quedó |
|---|---|---|---|
| H01 | Verificar al terminar cada turno | Entra | `.claude/hooks/verificar-al-terminar.mjs`, `.claude/settings.json` |
| H02 | Guardia del verificador | Entra | `.claude/hooks/guardia-verificador.mjs` |
| H03 | Bloquear secretos al escribir | Entra | `.claude/hooks/bloquear-secretos.mjs`, `.claude/settings.json` |
| H04 | pre-commit con gitleaks | Entra | `.githooks/pre-commit`, `.gitleaks.toml` |
| H05 | pre-push con verificación | Entra | `.githooks/pre-push` |

## Pruebas, CI y documentos
| ID | Pieza | Decisión | Dónde quedó |
|---|---|---|---|
| P01 | Pruebas constitucionales | Entra (las genéricas) | `pruebas/plantillas/rls-cobertura.prueba.ts`, `aislamiento-api.prueba.ts`, `sin-datos-personales.prueba.ts` |
| P02 | Aislamiento por tabla (Supabase) | Entra | `pruebas/plantillas/supabase/` |
| P03 | Lista de pruebas omitidas | Entra | `pruebas/omitidas-permitidas.json`, `scripts/kit/revisar-omitidas.mjs` |
| C01 | Pruebas según archivos cambiados | Entra | `scripts/kit/suites-por-cambio.mjs`, `kit.config.json` |
| C02 | Migration guard | Solo en su proyecto | — (cada proyecto lo agrega a su CI si lo quiere) |
| C03 | Secretos en CI | Entra (gitleaks, K07) | `.github/workflows/ci.yml` |
| C04 | Manifiesto de aceptación | Entra (opcional) | `scripts/kit/manifiesto-aceptacion.mjs`; informe en el CI, no bloquea salvo `--estricto` |
| C05 | Reporte semanal de salud | Entra (plantilla apagada) | `.github/workflows/salud-semanal.yml` |
| D01 | Plantilla de PR | Entra | `.github/pull_request_template.md` |
| D02 | REVIEW.md | Entra (plantilla) | `REVIEW.md` |
| D03 | LESSONS e INCIDENTS | Entra | `docs/LESSONS.md`, `docs/INCIDENTS.md` |
| D04 | ADR | Entra | `docs/adr/0000-plantilla.md` |
| D05 | AGENTS.md como única fuente | Entra | `AGENTS.md`, `CLAUDE.md` |
| E01 | Plugin ECC completo | Descartar | — |
| E02 | Reglas de ECC (nota: si chocan, se descartan) | Entra (recortadas) | `docs/reglas/codigo.md` |

## Contradicciones resueltas
| ID | Tema | Elección | Dónde quedó |
|---|---|---|---|
| K01 | Fusión | Squash a dev; merge commit a main | `AGENTS.md` §1 |
| K02 | Lenguaje | TypeScript estricto en LABDEN 2.0 y proyectos nuevos | `AGENTS.md` §0, `docs/reglas/codigo.md` |
| K03 | CI | Opción 3: automático solo el job barato; navegador en local | `.github/workflows/ci.yml`, `AGENTS.md` §7 |
| K04 | Idioma | Todo en español, también nombres en el código | `AGENTS.md` §8 |
| K05 | Memoria | CONTINUIDAD-IA + LESSONS/INCIDENTS | `AGENTS.md` §9, `docs/` |
| K06 | Revisión | myreview orquesta a los subagentes | `.claude/skills/myreview/SKILL.md` |
| K07 | Secretos | gitleaks local y en CI | `.githooks/pre-commit`, `.claude/hooks/bloquear-secretos.mjs`, `ci.yml` |
| K08 | Paquetes | npm por defecto | `kit.config.json`, `ci.yml` (también acepta pnpm si hay su lockfile) |
| K09 | Pruebas | Vitest en proyectos nuevos | `pruebas/plantillas/*.prueba.ts`, `.claude/skills/tdd/SKILL.md` |
| K10 | Ambiente de prueba | Cada proyecto lo declara; LABDEN 2.0 con staging en la nube | `AGENTS.md` §0, plantilla de `my-deploy` |

## Segunda vuelta de ECC y métodos de los ganadores de Opus 4.7 (aprobada el 2026-12-10)
| ID | Pieza | Decisión de David | Dónde quedó |
|---|---|---|---|
| V01 | spec-miner | Entra, adaptado: además de minar, contrasta contra la SPEC y entrega resultado tipo auditoría | `.claude/agents/minero-spec.md` |
| V02 | database-migrations | Entra | `.claude/skills/migraciones-bd/SKILL.md` |
| V03 | database-reviewer | Solo su valor nuevo (rendimiento e índices), fusionado en revisor-seguridad | `.claude/agents/revisor-seguridad.md` |
| V04 | silent-failure-hunter | Sus reglas dentro de myreview | `.claude/skills/myreview/SKILL.md` punto 5 |
| V05 | pr-test-analyzer | Sus reglas dentro de myreview | `.claude/skills/myreview/SKILL.md` punto 9 |
| V06 | typescript-reviewer y react-reviewer | Sus reglas integradas | `docs/reglas/codigo.md` |
| V07 | click-path-audit | Entra | `.claude/skills/auditoria-clics/SKILL.md` |
| V08 | browser-qa | Entra, solo en local | `.claude/skills/qa-navegador/SKILL.md` |
| V09 | canary-watch | Entra como paso de my-deploy | `.claude/skills/vigilancia-publicacion/SKILL.md`, paso 6 de `my-deploy` |
| V10 | production-audit | Entra | `.claude/skills/auditoria-produccion/SKILL.md` |
| V11 | healthcare-phi-compliance | Entra (patrones técnicos; lo legal lo confirma un abogado) | `.claude/skills/datos-sensibles/SKILL.md` |
| V12 | data-throughput-accelerator | Entra | `.claude/skills/migraciones-bd/SKILL.md` («Migrar clientes») |
| V13 | orch-* | Reescrita (David, 2026-12-10) | `.claude/skills/orquestar/SKILL.md`: una sola skill con las cinco operaciones, el clasificador de tamaño y las dos puertas; usa los agentes y skills del kit; el bucle `/gan-build` se sustituye por olas con `plan-por-pasos` |
| V14 | blueprint | Entra | `.claude/skills/plan-por-pasos/SKILL.md` |
| V15 | save-session y resume-session | Entra, adaptado | `.claude/skills/guardar-sesion/`, `.claude/skills/retomar-sesion/` (cortes en `.sesiones/`, ignorado por Git) |
| V16 | strategic-compact | Entra | `.claude/skills/compactar/SKILL.md` |
| V17 | hookify | Sus reglas integradas | `.claude/skills/lecciones/SKILL.md` (proponer ganchos ante errores repetidos) |
| V18 | learn-eval | Entra, adaptado (propone, David aprueba) | `.claude/skills/lecciones/SKILL.md` |
| V19 | update-codemaps | Entra, con vigilancia para que no envejezcan | `.claude/skills/mapas-codigo/SKILL.md`, `.claude/hooks/vigilar-mapas.mjs` |
| V20 | inherit-legacy-style | Aplicada una vez a Web-LABDEN para LABDEN 2.0 (David, 2026-12-10) | `opcionales/labden-2.0/docs/reglas/estilo.md` (origin/main b55dc6e, solo lectura); manejo de errores: manejador central (David, 2026-12-10, opción 1) |
| V21 | refactor-clean | Entra | `.claude/skills/limpiar-codigo-muerto/SKILL.md` |
| V22 | gateguard | Opción 1: versión que da hechos sin bloquear | `.claude/hooks/hechos-antes-de-editar.mjs` |
| V23 | security-scan (AgentShield) | Código revisado; entra en modo solo lectura y sin red | `.claude/skills/escaneo-config/SKILL.md` |
| V24 | living-docs-governance | Entra | `.claude/skills/gobierno-docs/SKILL.md` |
| V25 | model-route | Entra como regla | `AGENTS.md` §2 punto 10 |
| V26 | Skills del stack | Entran como catálogo que cada proyecto activa | `opcionales/ECC.md` |
| V27 | Skills de dominio | Entran como catálogo de consulta | `opcionales/ECC.md` |
| V28 | benchmark | Entra | `.claude/skills/rendimiento/SKILL.md` |
| M01 | Casos dorados | Entra | `.claude/skills/casos-dorados/SKILL.md`, `pruebas/casos-dorados/`, `AGENTS.md` §2 punto 9 |
| M02 | Auditar antes de la siguiente ola | Entra | `AGENTS.md` §2 punto 8 |
| M03 | Claude Design → Claude Code | Entra, verificado en la guía oficial el 2026-12-10 (David) | `AGENTS.md` §2 punto 12, `docs/proceso-pantallas.md` |
| M04 | Zod como fuente única | Entra | `docs/reglas/codigo.md` |
| M05 | Archivo de conocimiento | Entra | `docs/reglas/codigo.md` («Agentes de IA dentro del producto») |

## Decisiones posteriores

| ID | Qué | Decisión | Dónde quedó |
|----|-----|----------|-------------|
| K11 | Formato de commits y títulos de PR | `tipo(ámbito): descripción` en español (David, 2026-12-10, opción 1). Para que las herramientas de versiones no sean riesgo: tabla única con equivalencias y validador propio sin dependencias (David, 2026-12-10, opción 1). Ninguno de sus cuatro repos usa hoy esas herramientas (revisado el 2026-12-10) | `AGENTS.md` §8, `docs/reglas/tipos-commit.json`, `scripts/kit/validar-commit.mjs` y sus pruebas, `.githooks/commit-msg`, `ci.yml` (título del PR), `commit-seguro`, `orquestar` |
| K12 | Nombres de ramas | Los mismos tipos del commit: `<tipo>/<tema>` (David, 2026-12-10) | `AGENTS.md` §1, `my-deploy` |
| K13 | Manejo de errores en la API | Un solo manejador central con errores de negocio con código, para proyectos nuevos (David, 2026-12-10) | `docs/reglas/codigo.md` («Errores y entradas»); referencias de Web-LABDEN en `opcionales/labden-2.0/docs/reglas/estilo.md` |
| K14 | Niveles de riesgo | Bajo, medio y alto, con distinta autorización para push, PR y fusión a `dev`; si hay duda, el más alto. Pases de `dev` a `main`, producción, despliegues, migraciones en ambientes reales, servicios pagados y ajustes del repositorio, siempre con OK de David (David, 2026-12-10) | `AGENTS.md` §1 y §8, `.github/pull_request_template.md`, skills `commit-seguro` y `orquestar` |
| K15 | Segunda auditoría con Fable | Todo ADR o plan de riesgo alto que toque aislamiento entre laboratorios, autenticación, permisos, dinero o datos de pacientes pasa además por `auditor-fable` (modelo `claude-fable-5-2`); si Fable no está disponible, se detiene y se avisa, sin sustituir el modelo. Los demás subagentes quedan en Sonnet y el repo apaga el forzado de modelo de subagentes (David, 2026-12-10) | `AGENTS.md` §2, `CLAUDE.md`, `.claude/agents/auditor-fable.md`, `.claude/settings.json` |
| K16 | Correcciones menores tras la última ronda | No exigen otra ronda si solo tocan lo que el revisor señaló como menor y no cambian el nivel del PR; el PR las lista con su hallazgo y su commit; si van más allá, se repite la revisión (David, 2026-12-10) | `AGENTS.md` §1, `REVIEW.md` («Rondas de revisión»), skill `myreview`, `.github/pull_request_template.md` |
| K17 | Enjambre controlado | Los cimientos (esqueleto, base y aislamiento entre clientes, inicio de sesión y los módulos de los que dependen todos) se construyen en secuencia por una sola sesión; después, hasta 5 carriles en paralelo, uno por módulo independiente, cada uno en su worktree, rama y PR, sin compartir archivos; un paso previo de contratos (esquemas Zod y rutas de la API, cada ruta con su permiso) lo fusiona la sesión principal; un carril que necesita un archivo ajeno se detiene; fusión a `dev` en orden fijo, con revisores, CI y el OK de cada nivel en cada PR; el número de migración de un carril se fija al fusionar (David, 2026-12-10) | `AGENTS.md` §1, skills `plan-por-pasos` y `orquestar` |

## Enriquecimiento desde LID (David, 2026-12-10, opción 1)

Comparación del kit contra el repo de LID `dev` 90dc605. Las reglas y plantillas generales entran; las herramientas
quedan como referencia hasta que exista un proyecto donde probarlas.

| ID | Qué | Dónde quedó |
|----|-----|-------------|
| I01 | Definición de terminado (`ERP-GUIA-MODULOS.md` §6) | `AGENTS.md` §6 |
| I02 | Evidencia del CI completo: árbol igual, solo documentos, corrida dirigida tras un rojo | `AGENTS.md` §7, plantilla de PR |
| I03 | Semgrep antes de pasar a `main`, contra tabla de hallazgos revisados (`ERP-AMENAZAS-STRIDE.md` §3) | `AGENTS.md` §7, `docs/AMENAZAS.md` |
| I04 | Migraciones desde cero por dos caminos (desarrollo e instalación real) | `AGENTS.md` §4, skill `migraciones-bd` |
| I05 | gitleaks del CI fijado por huella sha256 | `.github/workflows/ci.yml` |
| I06 | Pruebas de carga con días, horarios y datos ficticios | skill `rendimiento` |
| I07 | Registro de tarea activa con relevo (`docs/tareas/CAPTURA-ACTIVA.md`) | `AGENTS.md` §9, `docs/tareas/PLANTILLA-ACTIVA.md` |
| I08 | Lista de arranque del cliente (`ERP-LISTA-ARRANQUE.md`) | `AGENTS.md` §3, `docs/LISTA-ARRANQUE.md` |
| I09–I13 | Verificación previa al PR, entorno aislado, clúster desechable, sincronizar y vista previa, respaldo | Referencia en `opcionales/lid.md` |

No entran: las reglas propias del laboratorio (carga de su información, Captura, sin tope de memoria) ni lo que David
ya decidió distinto para el kit (sesiones en paralelo, forma de fusionar a `dev`).
