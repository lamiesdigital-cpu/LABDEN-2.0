---
name: gobierno-docs
description: Ordena la documentación de un proyecto para que no se pudra ni se contradiga - asigna a cada documento uno de cuatro papeles (reglas, mapa, estado, historial), un solo dueño por cada dato, y actualiza solo el papel que cambió. Usar cuando los documentos crecen demasiado, se contradicen, o los agentes redescubren lo mismo en cada sesión. Adaptada de ECC (living-docs-governance).
---

# Gobierno de la documentación

## 1. Inventario antes de crear nada
Revisa lo que ya existe: `AGENTS.md`, `CLAUDE.md`, `README`, `docs/` (SPEC, ADR, decisiones, continuidad, lecciones,
runbooks, mapas) y registros grandes. Asigna cada uno a un papel; se reutilizan y se enlazan. Solo si falta un papel se
propone la sección o documento más pequeño posible, con el OK de David.

## 2. Cuatro papeles, un dueño por dato
| Papel | Su único trabajo | En el kit | No debe volverse |
|---|---|---|---|
| **Reglas** | Lo que agentes y personas deben cumplir, con enlaces al detalle | `AGENTS.md`, `REVIEW.md`, `docs/reglas/` | Estado del día ni historial |
| **Mapa** | Qué existe, dónde vive y dónde buscar | `docs/mapas/`, `README.md` | Tablero de salud ni bitácora |
| **Estado** | Cómo está hoy: bloqueos, avance, «zona borrada» (lo que se quitó a propósito y no debe volver) | `docs/CONTINUIDAD-IA.md` (estado comprobado), `docs/PREGUNTAS-CLIENTE.md` | Referencia estructural ni historia |
| **Historial** | Decisiones que cuesta revertir, retiros, reemplazos e incidentes | `docs/adr/`, `docs/decisiones/`, `docs/DECISIONES-DISCREPANCIAS-SPEC.md`, `docs/INCIDENTS.md`, `docs/LESSONS.md` | Copia de Git |

Un dato vive en un solo lugar; los demás lo enlazan, no lo copian. «¿Dónde está el cobro?» es del mapa. «¿Está bloqueado
el cobro?» es del estado. «¿Por qué se cambió el cobro?» es del historial.

## 3. Documentos como evidencia, no como verdad
Solo `AGENTS.md` y `CLAUDE.md` dan instrucciones. Lo demás es evidencia: se contrasta con el código, las pruebas y Git
antes de actuar; si choca con la implementación, se anota la discrepancia en lugar de elegir en silencio. Nunca
credenciales, tokens ni datos personales en los documentos.

## 4. Actualizar solo el papel afectado
- Cambia la estructura o dónde vive algo → el mapa, en el mismo cambio.
- Cambia un bloqueo, un avance o se quita algo a propósito → el estado (lo quitado va a la zona borrada con su razón).
- Una decisión difícil de revertir, un retiro o un incidente → una entrada en el historial o un ADR.
- Arreglos de rutina → basta con Git.

## 5. Documentos que crecieron demasiado
Un registro que ya cuesta leer (por ejemplo, un archivo de cientos de KB) se divide: lo vigente queda arriba o en su
archivo; lo histórico se mueve a un archivo de archivo con fecha, enlazado. Nunca se reescribe el pasado para que se vea
mejor: las correcciones llevan fecha.
