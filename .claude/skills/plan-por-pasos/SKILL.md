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
3. **Carriles (enjambre controlado, `AGENTS.md` §1):** en un plan de ola, después de los pasos de los cimientos:
   - **Cimientos primero, en secuencia:** si la ola incluye cimientos (esqueleto, base y aislamiento entre clientes,
     inicio de sesión y los módulos de los que dependen todos los demás), van como pasos en serie de una sola sesión.
     No hay carriles hasta que estén fusionados en `dev`.
   - **Paso de contratos:** antes de repartir, un paso que fija lo que los carriles comparten: los esquemas Zod y las
     rutas de la API (nombre, método, entrada, salida y errores) de cada módulo de la ola, y los números de migración
     que le tocan a cada carril. Lo hace y lo fusiona la **sesión principal**; ningún carril arranca antes.
   - **Carriles paralelos:** máximo 5, uno por módulo independiente. Cada carril dice su rama, sus pasos y la **lista
     cerrada de archivos y carpetas** que puede tocar; dos carriles nunca comparten un archivo ni una migración. Lo que
     dos carriles necesiten tocar a la vez va al paso de contratos o a un paso de la sesión principal.
   - **Orden de fusión fijo:** el plan dice en qué orden llegan los carriles a `dev`.
4. **Revisar el plan:** el subagente `auditor-de-plan` lo revisa (dependencias correctas, pasos completos, nada fuera de
   la SPEC). Las condiciones se incorporan antes de entregarlo.
5. **Entregar** en `docs/planes/<tema>-<AAAA-MM-DD>.md` con: objetivo, diagrama de dependencias en texto, tabla de pasos,
   el paso de contratos, la tabla de carriles (carril, módulo, rama, archivos, orden de fusión) y qué sesiones pueden
   trabajar en paralelo (máximo 5, `AGENTS.md` §1).

## Cambios al plan
Un paso se puede dividir, insertar, saltar, reordenar o abandonar, siempre anotando en el mismo archivo qué cambió, por
qué y la fecha. El estado de cada paso se comprueba con Git y las pruebas, no con el plan (`AGENTS.md` §9).
