---
name: lecciones
description: Al cerrar un trabajo, extrae lo aprendido en la sesión (errores resueltos, trampas de una biblioteca, formas de depurar, correcciones de David que se repiten), lo evalúa y PROPONE filas para docs/LESSONS.md, una entrada para REVIEW.md o un gancho nuevo, que David aprueba antes de escribirse. Usar al terminar una tarea difícil, al cerrar la sesión o cuando David corrigió lo mismo dos veces. Adaptada de ECC (learn-eval y hookify).
---

# Lecciones de la sesión

Nada se guarda sin el OK de David: esta skill propone, no escribe sola (por eso se descartó el aprendizaje automático
de ECC, matriz S11).

## 1. Qué buscar
- **Errores resueltos:** causa raíz, arreglo y si se puede repetir en otro lado.
- **Formas de depurar** que no eran obvias.
- **Trampas** de una biblioteca, versión o servicio.
- **Correcciones de David que se repiten** (de `hookify` de ECC): cosas que David corrigió, cambios que se revirtieron,
  reacciones de frustración ante un error que ya había pasado.

## 2. Evaluar cada una
- ¿Ya está en `docs/LESSONS.md`, `REVIEW.md` o `AGENTS.md`? Si sí, no se repite (a lo más se refuerza la existente).
- ¿Es concreta (dice cuándo aplica y qué hacer) o es una generalidad («hay que probar más»)? Las generalidades se
  descartan.
- ¿Sirve en otros proyectos? Entonces se propone también para el kit.

## 3. A dónde va cada una
| Tipo | Destino |
|---|---|
| Lección de construcción | Fila en `docs/LESSONS.md` (fecha absoluta, sin datos personales) |
| Error que llegó a `dev` o `main` y se veía leyendo el diff | Entrada en «Errores que ya se repitieron» de `REVIEW.md` |
| Error que se detecta solo ejecutando algo | Una prueba (skill `tdd`), no una entrada |
| Conducta del agente que se repite y se puede detectar mecánicamente | Propuesta de gancho: qué evento (antes de escribir, antes de un comando, al terminar), qué patrón, qué mensaje. El gancho se escribe en `.claude/hooks/` como los del kit, con su prueba, y solo con el OK de David |
| Regla nueva de trabajo | Propuesta de cambio a `AGENTS.md`, con el OK de David |

## 4. Presentar a David
Una tabla: lección, evidencia (de qué momento de la sesión sale), destino propuesto y el texto exacto que se escribiría.
Él aprueba fila por fila. Lo aprobado se escribe; lo demás se descarta.
