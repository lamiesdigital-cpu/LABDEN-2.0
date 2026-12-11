<!-- Plantilla del kit (AGENTS.md §8). Si el PR se abre con gh, copiar estas secciones: GitHub solo la rellena en la web. -->

## Qué cambia y por qué
<!-- Resumen corto y los ID de SPEC que cumple. -->

## Cómo se probó
<!-- Verificación local (AGENTS.md §6). Si el gancho Stop avisó de un fallo sin corregir, va aquí como fallida o no ejecutada. -->

| Comprobación | Aprobadas | Fallidas | Omitidas | No ejecutadas |
|---|---|---|---|---|
| | | | | |

- **Prueba primero (skill tdd):** tabla de lo que se garantiza, con el rojo y el verde vistos.
- **verificador:** suites corridas y resultado (o «no aplica: no toca pantallas ni la API de un módulo»).
- **revisor-spec:** número de rondas y hallazgos con su estado final.
- **revisor-seguridad:** número de rondas y hallazgos (o «no aplica: riesgo bajo o medio»).
- **Correcciones menores tras la última ronda:** cada una con su hallazgo y su commit, el commit revisado y
  `git diff --stat <commit revisado>..<commit final>`, o «ninguna» (`AGENTS.md` §1).
- **Cambio grande de BD:** evidencia de `docs/plantillas/EVIDENCIA-BD.sql` (o «no aplica»).
- **PR de `dev` a `main`:** enlace a la corrida del CI completo sobre `dev`. Si se usa una corrida anterior o
  evidencia combinada (AGENTS.md §7): los dos árboles o la lista de archivos `.md` que cambiaron, las corridas
  enlazadas con sus commits y por qué vale. Resultado de Semgrep comparado con la tabla de `docs/AMENAZAS.md`.

## Discrepancias SPEC–código
<!-- La tabla de revisor-spec con las tres salidas para que elija David, o «ninguna». -->

## Riesgo
<!-- Nivel: bajo, medio o alto (AGENTS.md §1, «Niveles de riesgo»). Sale de los archivos tocados, no se declara:
     pega la salida de `git diff --name-only --no-renames origin/dev...HEAD`. Manda el archivo de nivel más alto; si
     hay duda, el más alto. Alto: archivos de control y de autoridad (lista en AGENTS.md §1), migraciones, dinero,
     permisos o autenticación, datos personales, despliegue o infraestructura. Bajo: solo el README.md de la raíz,
     docs/LESSONS.md y docs/INCIDENTS.md. Medio: todo lo demás. -->
**Nivel:** 

## Cómo se deshace
<!-- Pasos concretos. Una migración no se revierte editándola, sino con una nueva (decir cuál). Si ya llegó a main: qué
     pasa con el entorno desplegado. -->
