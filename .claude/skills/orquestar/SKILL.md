---
name: orquestar
description: Lleva un cambio de principio a fin con los agentes del kit - clasifica su tamaño, decide qué fases corren (investigar, plan, prueba primero, revisión, commit) y se detiene en dos puertas que decide David. Usar con "orquestar agregar|cambiar|corregir|reestructurar|mvp - <qué>". Reescrita de ECC (orch-*).
---

# Orquestar un cambio

Reescrita de la familia `orch-*` de ECC (`orch-pipeline` y sus cinco operaciones) con los agentes, las skills y las
reglas de este kit. No hace el trabajo por sí misma: clasifica el pedido, decide qué fases corren y pasa cada fase al
agente o la skill que ya existe. Lee `AGENTS.md` antes de empezar; si algo de aquí choca con él, manda `AGENTS.md`.

Uso: `orquestar <operación> - <qué se quiere>`. Si David no dice la operación, propónla en una línea y pregunta.

## Las cinco operaciones

| Operación | Cuándo | Primer movimiento | Tamaño mínimo | Tipo de commit |
|-----------|--------|-------------------|---------------|----------------|
| `agregar` | la capacidad no existe | pruebas nuevas que fallan para el comportamiento nuevo | estándar | `agrega` |
| `cambiar` | funciona, pero se quiere distinto | modificar las pruebas existentes al comportamiento nuevo, verlas fallar, luego el código | pequeño | `cambia` |
| `corregir` | está roto: error, caída, dato mal | reproducir el error como prueba que falla (regresión) | pequeño | `corrige` |
| `reestructurar` | mismo comportamiento, mejor estructura | confirmar que las pruebas existen y pasan **antes** de tocar nada | estándar | `reestructura` |
| `mvp` | arrancar un módulo u ola desde su SPEC | leer la SPEC del módulo y cortarla en rebanadas verticales | grande | `agrega` |

Cómo distinguirlas: si no hay error que reproducir, no es `corregir`; si la capacidad ya existe, no es `agregar`; si el
comportamiento cambia aunque sea poco, no es `reestructurar`. Cambiar las pruebas primero es lo que separa `cambiar` de
`corregir`.

## Paso 0 — Tamaño

La ceremonia crece con el alcance del daño. (Este «nivel» mide el tamaño del trabajo; no es el nivel de riesgo de
`AGENTS.md` §1, que decide push, PR y fusión.) Se califica con las tres señales y se toma el nivel **más alto** que
alcance cualquiera. Se dice en una línea para que David pueda corregirlo.

| Nivel | Archivos | Dependencia o contrato nuevo | Dudas de diseño | Fases |
|-------|----------|------------------------------|-----------------|-------|
| trivial | 1, pocas líneas | ninguno | ninguna | 4 → 5 → 6 |
| pequeño | 1 archivo o 1 función | ninguno | se aclara al leer el código | (1 ligera) → 4 → 5 → 6 |
| estándar | 2 a 5 | quizá un módulo interno nuevo | una decisión real | 1 → 2 → 4 → 5 → 6 |
| grande | muchos o transversal | dependencia externa, API pública, migración o SPEC | varias abiertas | 1 → 2 → (3) → 4 → 5 → 6 |

Desempate: todo lo que sea **cambio de riesgo** según `AGENTS.md` §2.1 (producción, seguridad, permisos,
autenticación, base de datos, dinero, datos personales, borrado de datos) o toque una API o contrato público es **al
menos estándar**, aunque sea un archivo.

## Las fases

Cada fase se delega; ninguna se hace "a mano" en línea.

0. **Entrada.** Reformula el pedido en dos o tres líneas. Confirma rama y commit con Git; el trabajo va en una rama
   corta desde `origin/dev` (`AGENTS.md` §1). Busca en las decisiones del cliente, la SPEC y
   `docs/PREGUNTAS-CLIENTE.md` lo que gobierna el pedido. Si depende de una pregunta abierta, se detiene ahí: no se
   construye sobre una respuesta supuesta.
1. **Investigar y reusar.** Skill `buscar-antes-de-construir`. Para bibliotecas, `AGENTS.md` §2.11 (versión instalada
   y su documentación). Una dependencia nueva necesita el OK de David.
2. **Plan.** Corto y verificable (`AGENTS.md` §2.1). Si el trabajo es de varias sesiones o es una ola, con la skill
   `plan-por-pasos`. En cambios de riesgo, el plan lo audita el subagente `auditor-de-plan`, nunca la sesión que lo
   escribió. → **PUERTA 1**.
3. **Esqueleto** (solo `mvp`). La primera rebanada de punta a punta (pantalla, API, base y prueba), sin rellenar el
   resto del módulo.
4. **Implementar con prueba primero.** Skill `tdd`, respetando el primer movimiento de la operación. Si la rebanada
   toca reglas de dinero o de negocio, corre sus casos dorados (skill `casos-dorados`). Si toca la base, skill
   `migraciones-bd`. La verificación local de `AGENTS.md` §6 corre aquí.
5. **Revisar.** Skill `myreview`, que llama a `revisor-spec` y `verificador`, y a `revisor-seguridad` cuando hay
   disparador de seguridad (abajo). Lo que toque pantalla se le muestra a David en local (`AGENTS.md` §1, "primero en
   local"). Los hallazgos 🔴 se resuelven antes de la puerta 2; las rondas siguen `REVIEW.md` (tope 3).
6. **Commit.** Skill `commit-seguro`: `tipo(ámbito): descripción` con el tipo de la tabla de arriba (`AGENTS.md`
   §8), un commit por pedazo lógico. →
   **PUERTA 2**.

## Las dos puertas

Esta skill **no es autónoma**:

1. **Puerta 1, después del plan.** Se presenta el plan (y el resultado de `auditor-de-plan` si hubo). No se escribe
   código de producción hasta que David lo apruebe. En `trivial` y `pequeño` sin plan, la puerta 1 no existe.
2. **Puerta 2, antes del commit.** Se presenta el resumen del diff, el resultado de `myreview` y el mensaje propuesto.
   No se hace commit hasta que David lo confirme, salvo que el proyecto tenga una autorización vigente y anotada para
   ese tipo de commit (el nivel bajo de `AGENTS.md` §1 lo es). Push, PR y fusión son acciones aparte:
   siguen los niveles de riesgo de `AGENTS.md` §1.

Entre las dos puertas el trabajo fluye sin detenerse, salvo que aparezca una pregunta de alcance: esa se le hace a David
en vez de suponer.

## Mapa de fase a agente o skill

| Fase | Principal | Si hace falta |
|------|-----------|---------------|
| Entrada | lectura de SPEC y decisiones | `mapas-codigo` para ubicar el código; `minero-spec` si la SPEC no describe lo que ya existe |
| Investigar | `buscar-antes-de-construir` | Context7 o documentación oficial |
| Plan | `plan-por-pasos` | `auditor-de-plan` en cambios de riesgo |
| Implementar | `tdd` | `casos-dorados`, `migraciones-bd`, `diseno-api` |
| Revisar | `myreview` (`revisor-spec`, `verificador`) | `revisor-seguridad`; `pruebas-navegador` o `qa-navegador` (solo local) en pantallas |
| Commit | `commit-seguro` | — |
| `reestructurar` con restos | `limpiar-codigo-muerto` | en su propia rama y PR |

## Disparador de seguridad

Se suma `revisor-seguridad` cuando el diff toca: autenticación o permisos, entrada del usuario, consultas a la base,
políticas RLS o roles, rutas de archivos, llamadas a servicios externos, criptografía, secretos o datos personales.

## Detalles por operación

- **`agregar`:** si sale `trivial` o `pequeño`, colapsa a 4 → 5 → 6.
- **`cambiar`:** plan ligero; el `plan-por-pasos` completo solo desde `estándar`. La puerta 1 aprueba las pruebas
  cambiadas, que son la nueva definición del comportamiento.
- **`corregir`:** si la causa no es obvia, primero se ubica (`mapas-codigo`, logs, la prueba que falla) y después se
  escribe la prueba roja. Si el error vino de producción, se anota en `docs/INCIDENTS.md` y, si deja enseñanza, la
  skill `lecciones` la propone.
- **`reestructurar`:** si la cobertura es poca, primero pruebas de caracterización (fijan lo que hace hoy, sin juzgarlo)
  y se ven pasar. Después, pasos chicos con las pruebas en verde tras cada uno. El diff no debe cambiar comportamiento;
  si `revisor-spec` detecta un cambio de comportamiento, se separa a otra rama como `cambiar`.
- **`mvp`:** sustituye al bucle generador–evaluador de ECC (`/gan-build`), que no es parte de este kit. La ola se
  planea con `plan-por-pasos` en rebanadas verticales (un camino de punta a punta primero, no "todas las tablas y luego
  todas las pantallas"). Cada rebanada pasa por 4 → 5 → 6 y se le muestra a David en local. Antes de la ola siguiente,
  la auditoría de `AGENTS.md` §2.8 (`minero-spec` en modo auditoría).

## Carriles en paralelo (enjambre controlado, `AGENTS.md` §1)

Solo después de los cimientos y del paso de contratos del plan de ola (skill `plan-por-pasos`), ya fusionados en
`dev`. La sesión principal:
1. **Lanza cada carril en su propio worktree** desde `origin/dev` actualizado
   (`git worktree add ../<carril> -b <tipo>/<tema> origin/dev`), con su rama y su PR, máximo 5 a la vez. Le pasa al
   agente del carril el resumen de contexto de su paso y su **lista cerrada de archivos**.
2. **Si un carril necesita un archivo fuera de su lista** (de otro carril o compartido), el carril **se detiene** y se
   lo reporta a la sesión principal. Nunca lo edita por su cuenta. La sesión principal lo resuelve en su propia rama y
   PR (o ampliando los contratos), lo fusiona a `dev` según su nivel de riesgo, y el carril trae `dev` a su rama antes
   de seguir.
3. **Fusiona a `dev` en el orden fijo del plan**, un carril a la vez. Cada PR pasa por `myreview` (con sus revisores)
   y su CI en verde leído sobre el commit exacto que se fusiona. **Push, PR y fusión de cada carril y de los contratos
   siguen los niveles de riesgo de `AGENTS.md` §1**, con el OK de David que pida cada PR: no hay un OK general para
   todo el enjambre. Antes de fusionar el siguiente, ese carril trae `dev` a su rama, fija el número de sus
   migraciones (skill `plan-por-pasos`) y vuelve a correr la verificación local, incluidas sus pruebas con base y de
   aislamiento, y el CI. **Después se recalcula el nivel y, si el diff cambió desde la última revisión, se repite
   `myreview`** (`AGENTS.md` §1); conviene traer `dev` y fijar los números antes de la ronda final de revisión.
4. Al fusionar cada carril, borra su worktree y su rama local.

## Ejemplo

```
orquestar corregir - la orden se guarda sin dentista cuando el formulario se envía dos veces
→ tamaño: pequeño (1 archivo, sin contrato nuevo)
→ prueba roja que reproduce el doble envío → corrección a verde
→ myreview (revisor-spec, verificador; revisor-seguridad: entrada del usuario)
→ PUERTA 2: diff, resultado de myreview y «corrige(ordenes): evita guardar la orden dos veces» → David confirma
  → commit-seguro
```

## Verificación al cerrar

- Se dijo el tamaño y correspondió al trabajo.
- Las puertas que aplicaban se respetaron.
- `revisor-seguridad` corrió si, y solo si, hubo disparador de seguridad.
- El comportamiento nuevo o cambiado tiene pruebas, y se vieron fallar antes de pasar.
- Cada commit es de un solo pedazo lógico y su encabezado pasa `scripts/kit/validar-commit.mjs`.
