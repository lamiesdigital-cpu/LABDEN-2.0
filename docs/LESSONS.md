# Lecciones de construcción

Cada error o aprendizaje se vuelve una regla escrita. Reglas: fechas absolutas (nunca «la semana pasada»), sin datos
personales, sin secretos ni datos reales de clientes. Una lección = una fila; enlaza al PR, commit o ADR si aplica. Se
agrega al cerrar el trabajo en el que salió la lección. Las propone el agente; las que cambian reglas de `AGENTS.md`
necesitan el OK de David antes de pasar allá.

| Fecha | Lección | Cómo aplicarla |
|---|---|---|
| <!-- AAAA-MM-DD --> | <!-- qué pasó y qué se aprendió --> | <!-- qué hacer distinto la próxima vez --> |
| 2026-12-11 | En el PR #22, al pasar D-ACC-23 a la SPEC, el agente escribió una interpretación suya (que «el Administrador» es el rol nacido de la plantilla, identificado por su origen y no por su nombre, y que si el laboratorio lo borra nadie lo recibe solo) dentro de un texto marcado «decidido por David», como si fuera decisión de David. Era una interpretación del agente, no una decisión; la detectó `revisor-spec` y pasó a ser la pregunta D-ACC-26. David sí la decidió después, con la opción (a) de D-ACC-26, el 2026-12-12. | Al copiar una decisión de David, citar solo lo que dijo; lo que el agente agregue va aparte, marcado «propuesta» o «lectura por confirmar», y se le presenta. Pedir a `revisor-spec` que compare cada «decidido por David» con su texto literal. |
| 2026-12-13 | Los informes de minado del 2026-12-10 solo cubrían lo transversal y no los módulos de negocio; se notó al empezar las SPEC del carril B (propuesta del carril B, PR #46). | Antes de abrir un carril de SPEC, comprobar que exista el minado de ese módulo. |
| 2026-12-13 | Un revisor en contexto limpio, al querer comprobar un dato, abrió por su cuenta la carpeta de trabajo de Web-LABDEN, que estaba en otra rama que la autorizada (propuesta del carril B, PR #46). | Decirle a cada subagente, en su encargo, qué carpetas no puede abrir, aunque su tarea no las mencione. |
| 2026-12-13 | La SPEC de ARC decía que el máximo de píxeles «no se minó», y sí estaba en el informe (MIN-ARC-009); lo encontró el revisor en la ronda 2 (propuesta del carril C, PR #48). | Antes de escribir en una SPEC que algo «no se minó», buscar el dato en el informe. |
| 2026-12-14 | En P5a (#57), el log de mutaciones que se citó como evidencia era anterior a la última prueba agregada; lo detectaron `revisor-spec` y `auditor-fable`, y hubo que regenerarlo. | Correr las mutaciones sobre el commit final, después de la última prueba, y citar en el informe el commit del log. |
| 2026-12-14 | En P5a (#57), la regla de lint que prohíbe `===` sobre hashes casi nunca disparaba: en esquery, `[left.name='undefined']` se cumple cuando `left` no tiene nombre, y excluía casi todo. Una mutación que conservaba el import la dejó ver. | Toda regla de lint nueva lleva una prueba que la ve fallar sobre un caso real; en esquery, filtrar por tipo (`[left.type='Identifier']`) antes de comparar el nombre. |
