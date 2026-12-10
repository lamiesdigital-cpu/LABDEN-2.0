---
name: guardar-sesion
description: Al cerrar una sesión o antes de llegar al límite de contexto, guarda un corte de lo que se hizo, qué funcionó con su evidencia, qué falló y por qué, qué falta y el siguiente paso exacto, para retomarlo en otra sesión. Usar al decir «guarda la sesión», «vamos a cortar» o antes de compactar. Adaptada de ECC (save-session).
---

# Guardar la sesión

## Dónde se guarda
En `.sesiones/<rama>.md` dentro del worktree (Git lo ignora: `.gitignore` del kit). Un archivo por rama, que se
reescribe en cada corte. No se escribe en `docs/CONTINUIDAD-IA.md`: con varias sesiones en paralelo chocarían en el mismo
archivo; `CONTINUIDAD-IA.md` queda para decisiones vigentes y antecedentes del proyecto. Si en la sesión David tomó una
decisión que debe durar, esa decisión sí va a `CONTINUIDAD-IA.md` o a `docs/decisiones/` (con su fecha), no solo al corte.

## Qué se reúne antes de escribir
- `git rev-parse --abbrev-ref HEAD`, `git rev-parse --short HEAD`, `git status --short` y `git diff --stat`.
- Lo que se intentó, lo que se decidió y lo que falló en la conversación.
- El estado de verificación: qué comandos corrieron y su resultado (aprobadas, fallidas, omitidas, no ejecutadas).

## Formato
```
# Corte de sesión — AAAA-MM-DD HH:MM — rama <rama> — commit <hash>
## Qué se está construyendo (y sus ID de SPEC)
## Qué funcionó (con evidencia: comando y resultado)
## Qué NO funcionó y por qué (el error exacto)
## Qué falta probar o hacer
## Estado de archivos (lo que muestra git status, con una línea de qué es cada uno)
## Decisiones de David en esta sesión (con su fecha; copiadas también a su lugar permanente)
## Bloqueos y preguntas abiertas (y si tienen fila en PREGUNTAS-CLIENTE.md)
## Siguiente paso exacto
## Notas de ambiente (puertos, comandos, variables necesarias; nunca secretos)
```
Sin secretos, sin datos personales, sin datos reales de clientes. Lo que no tiene evidencia se escribe como «sin
verificar».
