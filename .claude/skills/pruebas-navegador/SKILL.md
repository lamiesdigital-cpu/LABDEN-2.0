---
name: pruebas-navegador
description: Patrones para escribir y mantener pruebas de punta a punta en navegador con Playwright - organización, objetos de página, esperas correctas, pruebas intermitentes y flujos de dinero. Usar al escribir una prueba de navegador o al investigar una que falla a veces. Adaptada de ECC (e2e-testing).
---

# Pruebas de navegador

Adaptada de la skill `e2e-testing` de ECC. Se quitó la cuarentena con `test.skip` o `test.fixme`: aquí una prueba solo
se omite si está en `pruebas/omitidas-permitidas.json` con el OK de David. Las suites de navegador corren en el entorno
aislado del proyecto (`kit.config.json`, `arnesAislado`), nunca contra la base de trabajo ni producción.

## Organización
- Una carpeta por módulo (`pruebas/navegador/ordenes/…`), un archivo por recorrido.
- **Objetos de página:** una clase o módulo por pantalla con sus localizadores y acciones; las pruebas hablan en términos
  del usuario («capturar orden»), no de selectores.
- El nombre de la prueba cita el ID de SPEC que comprueba.
- Cada prueba prepara sus propios datos y no depende de otra.

## Localizadores y esperas
- Por rol, etiqueta o texto visible (`getByRole`, `getByLabel`); `data-testid` si no hay otra forma. Nunca por clases de
  CSS.
- Usar localizadores que esperan solos (`locator(...).click()`), no `page.click` sobre algo que quizá no existe aún.
- **Nunca** `waitForTimeout` con un número fijo: esperar una condición concreta (una respuesta de la API, un elemento
  visible, el fin de la carga).

## Pruebas que fallan a veces
1. Reproducir: `npx playwright test <archivo> --repeat-each=10`.
2. Causas comunes: carrera con la red, animaciones, datos compartidos entre pruebas, dependencia del reloj o de la zona
   horaria (fijarla en la configuración).
3. Corregir la causa. Si no se puede ya, se reporta como fallida con su análisis; no se omite por cuenta propia.

## Flujos de dinero y críticos
- Comprobar la vista previa antes de confirmar y el resultado después (importe, estado y registro).
- Nunca correr contra producción ni con dinero real.

## Evidencia
- Capturas y trazas solo al fallar (`screenshot: 'only-on-failure'`, `trace: 'retain-on-failure'`), en `test-results/`.
- Al reportar: tabla de suites con aprobadas, fallidas, omitidas y no ejecutadas; por cada falla, la prueba, el error, el
  archivo y la línea, y si se repitió.
