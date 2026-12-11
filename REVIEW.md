# Revisión de cambios

Guía para quien revisa un diff (persona, `/myreview`, `revisor-spec`, `revisor-seguridad` u otra herramienta). Manda
sobre ella `AGENTS.md`.

## Qué cuenta como fallo
Solo lo que afecta la corrección:
- Un requisito de la SPEC o una decisión anotada (`docs/decisiones/`, `docs/DECISIONES-DISCREPANCIAS-SPEC.md`) sin
  cumplir o cumplido distinto.
- Una regla de `AGENTS.md` rota: autorización que vive solo en la interfaz; cliente tomado del navegador; filtro por
  cliente quitado; dinero en flotante; regla de negocio inventada o con valor de fábrica sin decisión; tabla nueva sin RLS
  o sin grants mínimos; secreto o dato personal en código, logs o errores.
- Una migración ya integrada en `dev` o `main` editada.
- Pruebas debilitadas, desactivadas u omitidas fuera de `pruebas/omitidas-permitidas.json`.
- Un arreglo sin prueba que falle con el código anterior.

Estilo, nombres y refactorizaciones **no** son fallos.

## Regla anti-ruido
- Solo se reporta lo que se tiene **más de 80% de seguridad** de que es un problema real. La duda se escribe como duda,
  con la prueba que la confirmaría, y no cuenta como importante.
- Un hallazgo sin **caso concreto** (entrada → daño) no puede ser importante: baja a detalle menor.
- Cuando el mismo fallo aparece en varios lugares, se reporta **una vez** como tipo de fallo, con todas las ubicaciones
  encontradas dentro del alcance del cambio.
- No se reportan problemas en código que el cambio no tocó, salvo que sean de seguridad graves; esos van aparte como
  «fallo que ya estaba».

## Discrepancias SPEC–código
Precedencia: decisiones del cliente y de David → SPEC → código. Cuando el código y la SPEC se contradicen y ninguna
decisión anotada lo resuelve, no es un fallo: es una **discrepancia SPEC–código**. Va aparte, sin gravedad, y no cuenta
como importante. Lleva: lo que dice la SPEC (archivo e ID), lo que hace el código (`ruta:línea`) y las decisiones
buscadas sin resultado. Si David ya la decidió en `docs/DECISIONES-DISCREPANCIAS-SPEC.md`, se aplica esa decisión y lo
que la contradiga es un hallazgo.

Nadie corrige el código ni la SPEC por su cuenta. El PR presenta a David una sola tabla con tres salidas por fila:
1. Prevalece la SPEC: el código se ajusta.
2. Prevalece el código: se actualiza la SPEC.
3. Manda el cliente: si ya se sabe, David dicta la respuesta y se anota; si no, fila en `docs/PREGUNTAS-CLIENTE.md` y
   el punto queda pendiente sin tocar SPEC ni código.

## Qué ignorar
`node_modules/`, `dist/`, `build/`, `coverage/`, `test-results/` (salvo el diff a revisar en `test-results/revision/`),
`playwright-report/`, archivos generados y el lockfile (salvo que cambie una dependencia).
<!-- El proyecto agrega aquí sus rutas propias. -->

## Formato de cada hallazgo
`ruta:línea`, la regla o decisión afectada con su cita, el caso concreto (entrada → daño), la corrección propuesta y si
es evidencia estática cierta o una sospecha por confirmar con una prueba. Sin archivo y línea, no es un hallazgo.

Gravedad:
- 🔴 **Importante**: fallo que el cambio introduce o empeora, con caso concreto. Bloquea la fusión en `dev`.
- 🟡 **Detalle menor**: no rompe nada hoy. Máximo 5 por informe; el resto se omite.
- ⚪ **Fallo que ya estaba**: existía antes del cambio. Va aparte y no bloquea.

## Rondas de revisión
- **Ronda 1:** el diff completo de la rama contra `dev`, más lo no confirmado.
- **Desde la ronda 2**, quien invoca entrega el número de ronda, la ruta del informe anterior y el diff solo de lo que
  cambió desde esa ronda. La sesión autora guarda cada informe en `test-results/revision/` (los revisores no escriben).
- **Desde la ronda 2** el revisor: dice de cada hallazgo importante anterior si quedó corregido, explicado o sigue
  abierto; revisa solo lo que cambió; no repite hallazgos; un importante en código sin cambios desde la ronda 1 va aparte
  como «no visto en la ronda 1».
- **Tope de 3 rondas:** si al terminar la ronda 3 queda un importante abierto, el informe dice «replantear el enfoque» y
  por qué. La sesión autora se detiene y se lo presenta a David con opciones. No hay ronda 4 sin su OK.
- Las discrepancias SPEC–código no abren ni sostienen rondas.
- **Correcciones menores después de la última ronda** (David, 2026-12-10): las condiciones y exclusiones completas
  están en `AGENTS.md` §1, y manda ese texto. En resumen: no abren otra ronda solo si tocan lo señalado como 🟡 y no
  cambian el nivel; nunca entran la corrección de un 🔴, otra parte del archivo ni otra lógica. Después de la ronda 3,
  una ronda nueva necesita el OK de David.

## Errores que ya se repitieron aquí (revisar siempre)
Cuándo entra un error a esta lista:
- Llegó a `dev` o `main`, se encontró después (CI, una prueba o David) y se veía leyendo el diff. Si solo se detecta
  ejecutando algo, la respuesta es una prueba, no una entrada.
- Cada entrada lleva los commits donde apareció.
- Tope de 10 entradas: al pasarlo, sale la que lleve más tiempo sin repetirse.
- Quien corrige un error que cumple la regla agrega su entrada en el mismo PR del arreglo.

<!-- 1. **Nombre corto del error** (commits). Qué buscar y cómo se corrige. -->
