# Skills externas

`skills-lock.json` registra de dónde viene cada skill de terceros (origen, ruta y hash). Se versiona el lock; los
árboles de las skills en `.agents/skills` y `.claude/skills/<externa>` se instalan por proyecto y Git los ignora.

| Skill | Origen | Para qué | Activarla en |
|---|---|---|---|
| supabase | `supabase/agent-skills` | Tareas de Supabase (Auth, Storage, RLS, CLI) | Proyectos en Supabase |
| supabase-postgres-best-practices | `supabase/agent-skills` | Buenas prácticas de Postgres: índices, bloqueos, RLS | Todos (sirve también con Postgres propio) |
| use-railway | `railwayapp/railway-skills` | Infraestructura en Railway | Proyectos en Railway, solo con trabajo autorizado |

Reglas:
- Cada proyecto activa solo las de su proveedor.
- Para instalar o actualizar una: usar el instalador elegido, verificar origen y revisión, comparar el lock antes de
  aceptar el cambio. No copiar árboles completos al repositorio.
- Ninguna skill externa sustituye a `my-deploy` ni concede autorización para tocar datos reales o crear servicios.

## Skills opcionales de ECC
El catálogo de skills de ECC que cada proyecto puede activar (stack y dominio), con su commit de origen y cómo se
recortan, está en `opcionales/ECC.md`.
