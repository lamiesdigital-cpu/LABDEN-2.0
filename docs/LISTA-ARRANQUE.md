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
| 4 | Dejar en 0 `log_parameter_max_length` y `log_parameter_max_length_on_error` en el servidor de base, y `pgaudit.log_parameter` apagado | Quien crea la instancia (operación, con el OK de David) | Plan de P4, T8 (`apps/api/src/datos/grupo.ts`); ADR-0002 C1; `docs/AMENAZAS.md`, defensa 3 | **Rechaza**: la API no arranca (`ErrorDeConfiguracion`, «La conexión de la API no es segura: …»). Si `labden_app` no puede leerlos en Cloud SQL, queda como pendiente del plan de despliegue, no como hecho. |
| 5 | Poner un límite de peticiones por dirección delante de las rutas con permiso (en el proxy o en la API) | Quien despliega (operación, con el OK de David) | Plan de P4, riesgos (propuesta del agente; revisor-seguridad, ronda 1 del plan, detalle 4); sin código todavía | **En silencio** (propuesta, la decide David): sin límite, una ráfaga de cookies inventadas abre una transacción por petición y puede agotar el grupo de conexiones; todos reciben 503. P4 no publica rutas con permiso: el riesgo llega con P7 a P9. Riesgo de operación: avisado a David el 2026-12-12. |
