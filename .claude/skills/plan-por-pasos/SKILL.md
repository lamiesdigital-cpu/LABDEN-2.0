---
name: plan-por-pasos
description: Convierte un objetivo grande en un plan de pasos del tamaño de un PR, con dependencias, orden, qué puede ir en paralelo entre sesiones y un resumen de contexto en cada paso para que cualquier sesión lo ejecute sin la conversación original. Usar para una ola de LABDEN 2.0, una migración o cualquier trabajo de varias sesiones. Adaptada de ECC (blueprint).
---

# Plan por pasos

Produce un plan en Markdown, no código. No se usa para tareas que caben en un solo PR.

## Pasos
1. **Investigar:** estado de Git (rama, commit), estructura del proyecto, SPEC y decisiones del alcance, planes que ya
   existan en `docs/planes/` y `docs/CONTINUIDAD-IA.md`.
2. **Diseñar:** dividir el objetivo en pasos de un PR cada uno (normalmente 3 a 12). Cada paso dice:
   - qué cambia y los ID de SPEC que cumple;
   - de qué pasos depende;
   - qué archivos toca (para saber qué puede ir en paralelo: dos pasos que tocan el mismo archivo o la misma migración
     nunca van a la vez, `AGENTS.md` §1);
   - criterio de aceptación verificable y la prueba que falla primero (skill `tdd`);
   - riesgo (bajo, medio o alto) y si requiere plan auditado (`AGENTS.md` §2);
   - modelo sugerido (regla de modelos de `AGENTS.md` §2);
   - un **resumen de contexto** de 5 a 10 líneas para que una sesión nueva lo ejecute sin leer esta conversación.
3. **Revisar el plan:** el subagente `auditor-de-plan` lo revisa (dependencias correctas, pasos completos, nada fuera de
   la SPEC). Las condiciones se incorporan antes de entregarlo.
4. **Entregar** en `docs/planes/<tema>-<AAAA-MM-DD>.md` con: objetivo, diagrama de dependencias en texto, tabla de pasos
   y qué sesiones pueden trabajar en paralelo (máximo 5, `AGENTS.md` §1).

## Cambios al plan
Un paso se puede dividir, insertar, saltar, reordenar o abandonar, siempre anotando en el mismo archivo qué cambió, por
qué y la fecha. El estado de cada paso se comprueba con Git y las pruebas, no con el plan (`AGENTS.md` §9).
