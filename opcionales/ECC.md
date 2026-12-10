# Skills opcionales de ECC (catálogo)

Decisión de David (segunda vuelta, matriz V26 y V27): estas skills de Everything Claude Code entran al kit, pero **no se
cargan solas** en cada sesión (sumarían contexto y cuota en proyectos que no las usan). Cada proyecto activa solo las de
su stack o su dominio.

Origen fijo: `affaan-m/everything-claude-code`, commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53` (19-nov-2026), carpeta
`skills/<nombre>/SKILL.md`. Licencia MIT.

## Cómo se activa una en un proyecto
1. Copiar `skills/<nombre>/SKILL.md` de ese commit a `.claude/skills/<nombre>/SKILL.md` del proyecto.
2. Recortarla igual que las reglas de ECC (matriz E02): se quita todo lo que choque con `AGENTS.md` del kit, de
   LABDEN instalación dedicada (LID), de LABDEN o de Mi-espacio (por ejemplo, commits «conventional» en inglés, cobertura obligatoria del 80%,
   pruebas en cuarentena con `skip`). En la cabecera se anota qué se quitó.
3. Registrarla en `skills-lock.json` y `docs/SKILLS-EXTERNAS.md` con el commit de origen.

## Del stack (V26)
| Skill | Para proyectos con |
|---|---|
| `typescript-patterns` | TypeScript |
| `react-patterns` | React |
| `react-testing` | Pruebas de componentes React |
| `frontend-a11y` | Interfaces web (accesibilidad) |
| `backend-patterns` | API en Node |
| `error-handling` | Cualquier proyecto |
| `nextjs-turbopack` | Next.js 16 o superior |
| `vite-patterns` | Vite |
| `deployment-patterns` | Pipelines de despliegue, salud y regreso a la versión anterior |
| `docker-patterns` | Contenedores |

## De dominio, solo como consulta (V27)
Sirven para preparar preguntas al cliente y redactar SPEC. **Nunca son regla:** lo que manda es el levantamiento y las
respuestas del cliente (`AGENTS.md` §3, «ausencia no es permiso»). Al activarlas se agrega en su cabecera: «Consulta. No
define reglas del proyecto».

| Skill | Para módulos de |
|---|---|
| `inventory-demand-planning` | Inventarios y abasto |
| `production-scheduling` | Programación de producción y estaciones |
| `logistics-exception-management` | Logística: entregas, retrasos, daños |
| `returns-reverse-logistics` | Devoluciones y repeticiones |
| `quality-nonconformance` | Control de calidad y no conformidades |
