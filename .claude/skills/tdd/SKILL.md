---
name: tdd
description: Desarrollo con prueba primero - escribir la prueba que falla, verla fallar, implementar lo mínimo para que pase y luego limpiar, dejando evidencia en el PR. Usar al escribir una función nueva, corregir un error o cambiar comportamiento. Adaptada de ECC (tdd-workflow).
---

# Prueba primero

Adaptada de la skill `tdd-workflow` de ECC. Se quitaron los commits de control en cada paso (aquí solo hay commit
cuando David lo pide, skill `commit-seguro`) y la cobertura mínima como puerta (se mide, no bloquea).

## Cuándo
- Una función o pantalla nueva.
- Un error que corregir: **la prueba reproduce el error primero**.
- Un cambio de comportamiento (por una decisión nueva del cliente o de David).
- No aplica a cambios solo de documentos o de estilo.

## Paso 0 · Saber con qué se prueba
Lee `kit.config.json` (`comandos.pruebas`, `comandos.pruebasNavegador`) y el script `test` de `package.json`. No supongas
el corredor: en proyectos nuevos es Vitest; en otros puede ser `node --test` u otro. Usa el comando del proyecto.

## Paso 1 · Qué debe garantizarse
Desde la SPEC (ID) o la decisión, escribe en una lista corta los comportamientos que el usuario verá. Cada uno será una
prueba. Si la SPEC calla sobre un caso, no lo inventes: pregúntalo (`docs/PREGUNTAS-CLIENTE.md`).

## Paso 2 · Escribir la prueba (ROJO)
- Estructura **preparar → actuar → comprobar**. El nombre dice el comportamiento y, si existe, cita el ID de SPEC
  (`ORD-012 rechaza una orden sin dentista`), para que el manifiesto de aceptación la cuente.
- Se prueba lo que el usuario ve, no detalles internos.
- Si toca datos de clientes: incluye la prueba de que otro cliente recibe 404 y, si hay permisos, la de 403.
- Lo que toca SQL se prueba contra Postgres real (en el entorno aislado), no con simulaciones.

## Paso 3 · Verla fallar (puerta obligatoria)
Corre la prueba. **No se toca código de producción hasta ver el rojo**, y el rojo debe venir de lo que falta o del error
buscado, no de un error de sintaxis, de preparación o de una dependencia rota. Una prueba escrita pero no ejecutada no
cuenta como roja. Guarda el comando y la salida.

## Paso 4 · Implementar lo mínimo (VERDE)
Solo lo necesario para que la prueba pase. Corre la misma prueba otra vez y confirma el verde. Guarda el comando y la
salida.

## Paso 5 · Limpiar
Mejora nombres, quita repetición, simplifica, sin cambiar el comportamiento. Las pruebas siguen en verde. Si limpiar
obliga a cambiar una prueba, explica por qué en el PR.

## Paso 6 · Correr lo demás
Corre lint, tipos, build y pruebas de `kit.config.json`. Si algo que ya pasaba se rompió, se corrige el código, no la
prueba (salvo que la prueba esté mal, y eso se dice en el PR).

## Paso 7 · Evidencia para el PR
En «Cómo se probó» del PR, una tabla:

| # | Qué se garantiza (ID de SPEC) | Prueba | Tipo | Rojo visto (comando) | Verde (comando) |
|---|---|---|---|---|---|

Más la cobertura si el proyecto la mide, y lo que quedó sin probar y por qué. Nunca escribas «pasa» para una prueba que
no corriste.

## Errores comunes
- Probar detalles internos en lugar de lo que el usuario ve.
- Selectores frágiles (clases de CSS) en lugar de rol, etiqueta o texto.
- Pruebas que dependen del orden o de datos de otra prueba: cada una prepara los suyos.
- Omitir una prueba que falla: solo con la lista `pruebas/omitidas-permitidas.json` y el OK de David.
