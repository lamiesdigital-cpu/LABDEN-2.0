# Instrucciones para Claude Code

Las reglas del repositorio son las de `AGENTS.md`, comunes a Claude y Codex; se importan aquí y no se repiten:

@AGENTS.md
@docs/reglas/estilo.md

## Solo para Claude Code

- Lanza `claude` desde la raíz del repositorio: `CLAUDE.md`, `AGENTS.md`, `.claude/agents/` y `.claude/skills/` se
  resuelven desde ahí.
- Comandos principales: `/orquestar` (lleva un cambio de punta a punta con dos puertas), `/myreview` (revisión
  antes de fusionar; lanza a los revisores), `/commit-seguro`, `/tdd`,
  `/plan-por-pasos`, `/casos-dorados` y `/my-deploy` (manda sobre cualquier otra skill de despliegue).
- Auditorías y verificación: `/auditoria-clics`, `/qa-navegador` (solo local), `/rendimiento`, `/auditoria-produccion`,
  `/vigilancia-publicacion` y `/escaneo-config`.
- Sesiones y documentos: `/guardar-sesion`, `/retomar-sesion`, `/compactar`, `/lecciones`, `/mapas-codigo`,
  `/gobierno-docs`.
- Guías: `/buscar-antes-de-construir`, `/diseno-api`, `/pruebas-navegador`, `/migraciones-bd`.
- Subagentes: `revisor-spec`, `revisor-seguridad`, `verificador`, `auditor-de-plan`, `auditor-fable` y `minero-spec`.
  Todos corren en Sonnet salvo `auditor-fable`, que corre en Fable: `.claude/settings.json` apaga
  `CLAUDE_CODE_SUBAGENT_MODEL_FORCE` en este repo para que valga el modelo de cada archivo (David, 2026-12-10).
- **Procesos externos** (`claude -p`, scripts o CI que lancen a Claude): siempre con `--model` explícito, `sonnet` por
  defecto y Fable solo para `auditor-fable`. El modelo de las sesiones interactivas lo elige David (David, 2026-12-10).
- **Quien lanza `auditor-fable` pasa siempre el modelo explícito** (`fable` en la herramienta de subagentes; `--model`
  en un proceso externo). El subagente solo se da por Fable si su ambiente trae el identificador exacto
  `claude-fable-5-2`; si no, responde «NO EJECUTADO» y dice qué identificador vio (David, 2026-12-19). La regla
  vale para toda skill o sesión que lo lance, la nombre o no.
- La auditoría del plan (`AGENTS.md` §2) se lanza con el subagente `auditor-de-plan`, en contexto limpio; nunca la hace
  la misma sesión que escribió el plan.
- Los ganchos de `.claude/settings.json` (verificar al terminar, vigilar mapas, bloquear secretos y hechos antes de editar)
  no se desactivan sin el OK de David. Los avisos de «vigilar mapas» y «hechos antes de editar» no bloquean: son datos.
