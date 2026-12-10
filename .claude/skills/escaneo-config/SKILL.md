---
name: escaneo-config
description: Escanea la configuración de Claude del repositorio (.claude/, CLAUDE.md, AGENTS.md, .mcp.json, ganchos) con AgentShield, de Affaan Mustafa, buscando secretos, instrucciones inyectadas, permisos de más y ganchos peligrosos, en modo solo lectura y sin red. Usar al crear un proyecto desde el kit, después de cambiar ganchos o configuración de MCP, y antes de un pase a main que toque .claude/. Matriz V23.
---

# Escaneo de la configuración de Claude (AgentShield)

## Por qué es seguro usarlo así
Se revisó el código de AgentShield (`affaan-m/agentshield`, versión 1.6.0, licencia MIT, publicado en npm como
`ecc-agentshield` por su autor). El escaneo básico (`scan`) **solo lee archivos y analiza en local**: no usa la red, no
manda nada a ningún servicio y no modifica archivos (salvo el informe, si se pide con `-o`).
Las opciones que **no** se usan en este kit, porque salen de esa forma de trabajar:

| Opción | Qué hace | Por qué no |
|---|---|---|
| `--fix` | Reescribe tu configuración | Ningún cambio sin revisión ni OK de David |
| `--opus`, `--injection`, `--deep` | Mandan tu configuración a un modelo con tu llave de API | Sale información del repo y gasta dinero |
| `--sandbox` | **Ejecuta** de verdad los comandos de tus ganchos | Corre código; riesgo innecesario |
| `--supply-chain-online` | Consulta el registro de npm | Red; no hace falta para este uso |

## Cómo se corre (lo corre David en su Mac, o la sesión con su OK)
Desde la raíz del repositorio, con la versión fija (nunca `@latest`):
```
npx --yes ecc-agentshield@1.6.0 scan --path . --format markdown -o test-results/escaneo-config.md
```
`test-results/` está en `.gitignore`: el informe no se versiona. Si se actualiza la versión, se revisa antes el cambio de
código de AgentShield y se anota aquí la nueva versión.

## Qué hacer con el resultado
- Lee el informe y separa hallazgos reales de falsos positivos (por ejemplo, los ganchos del kit que corren `npm test`
  son intencionales).
- Cada hallazgo real se presenta a David con su archivo, el riesgo y la corrección propuesta. Las correcciones van por
  su rama y su PR, como cualquier cambio a `.claude/` (riesgo alto: pasa por `revisor-seguridad`).
- Nunca se aplica `--fix`.
