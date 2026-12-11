# Lista de arranque del cliente

Pasos de configuración **sin valor de fábrica** que el cliente debe hacer antes de operar (`AGENTS.md` §3), uno por
fila. No es exhaustiva hasta que se declare cerrada: cada regla que queda «como configuración sin valor de fábrica»
agrega aquí su fila en el mismo PR.

«Si falta» dice qué hace el sistema sin ese paso: **rechaza** (responde con error y no deja seguir; se anota el código
del error) o **en silencio** (sigue operando sin la regla; se anota qué deja de pasar). Un paso «en silencio» es un
riesgo de operación: se le avisa a David al crearlo.

| # | Paso | Quién lo hace | Referencia (código y SPEC) | Si falta |
|---|------|---------------|----------------------------|----------|
| 1 | Decidir si los dentistas independientes del laboratorio pueden usar el portal | El laboratorio | SPEC GEN-007 (sin código todavía) | **Rechaza**: el dentista independiente no entra al portal, y se rechaza invitarlo (SPEC de ACC, ACC-070). El código de error lo fija la SPEC de POR. |
| 2 | Decidir si los dentistas y el personal de cada clínica ven los precios | La clínica (su administrador) | SPEC GEN-028 (ola 2, módulo CLN; sin código todavía) | **En silencio**: los dentistas y el personal de esa clínica no ven precios hasta que se configure. Riesgo de operación: avisado a David el 2026-12-10. |
| 3 | Elegir qué acciones exigen cuatro ojos | El laboratorio | SPEC GEN-021 (sin código todavía) | **En silencio**: mientras el laboratorio no elija acciones, no se exige cuatro ojos en ninguna. Riesgo de operación: avisado a David el 2026-12-10. Las SPEC de los módulos con dinero (COB, PAG, DES) deben decidir qué pasa con sus acciones si el laboratorio no configura nada, y agregan aquí su fila. |
