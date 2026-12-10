---
name: qa-navegador
description: Verificación en navegador, como usuario real, de las pantallas que tocó un cambio, SOLO en el ambiente local - errores de consola, peticiones fallidas, enlaces, formularios con datos válidos e inválidos, vistas de escritorio y celular, y accesibilidad básica. Usar antes de mostrarle un cambio a David («primero en local») o antes del PR. Adaptada de ECC (browser-qa).
---

# QA en navegador (solo local)

Decisión de David (matriz V08): **solo en local**. Nunca contra staging ni producción, nunca con cuentas ni datos reales.
Usa el navegador de pruebas del proyecto (Playwright) o el navegador disponible en la sesión, siempre sobre la URL local.

## Antes de empezar
- Confirma que la URL es local (`localhost`, `127.0.0.1` o el portal local del proyecto). Si no lo es, detente.
- Usa los usuarios de prueba de las semillas. Si una captura de pantalla muestra datos que parecen reales, no la guardes.

## Fase 1 · Humo
1. Abre cada pantalla tocada por el cambio.
2. Errores de consola (ignora ruido conocido) y peticiones con 4xx o 5xx.
3. Captura en escritorio (1440 px) y celular (375 px).

## Fase 2 · Interacción
1. Cada enlace y botón de la pantalla: ¿lleva a donde dice?
2. Formularios con datos válidos: ¿aparece el estado de éxito y se guardó?
3. Formularios con datos inválidos: ¿aparece el error junto al campo, sin perder lo escrito?
4. Permisos: con un usuario sin permiso, ¿la pantalla no ofrece lo que el servidor rechazaría?
5. Los recorridos que cambian datos solo se hacen en la base local de desarrollo.

## Fase 3 · Visual
- Capturas en 375, 768 y 1440 px. Si existen capturas de referencia, compara (desplazamientos, elementos faltantes,
  desbordes). Si no hay referencia, el resultado es «no concluyente», nunca «aprobado».

## Fase 4 · Accesibilidad básica
- axe-core o equivalente sobre cada pantalla; contraste, etiquetas, orden del foco; recorrido completo con teclado.
- Un análisis automático cubre solo una parte: nunca reportes «accesible» solo con él.

## Informe
```
QA local — [pantallas] — [fecha y hora] — rama y commit
Humo: errores de consola, peticiones fallidas
Interacción: [✓/✗] por punto, con la falla concreta
Visual: [✓/✗/no concluyente]
Accesibilidad: hallazgos
Veredicto: listo para mostrar / listo con arreglos / no listo
```
Cada falla confirmada se vuelve una prueba (skill `tdd`).
