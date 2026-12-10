---
name: casos-dorados
description: Arma y corre un juego de casos reales del cliente (sin datos personales) con su resultado correcto conocido - precios, descuentos, saldos, tiempos, reglas de negocio - como prueba que dice si un cambio sigue dando las respuestas correctas. Usar al empezar un módulo con reglas de dinero o de negocio, y antes de fusionar cualquier cambio que las toque. Método de los ganadores del hackathon Built with Opus 4.7 (matriz M01).
---

# Casos dorados

Un caso dorado es un ejemplo real con su respuesta correcta ya conocida y confirmada. Si el sistema deja de dar esa
respuesta, algo se rompió, aunque todas las demás pruebas sigan en verde.

## Reglas
- **Los casos los aporta el cliente o David; nunca se inventan.** Un caso sin respuesta confirmada no es dorado: va a
  `docs/PREGUNTAS-CLIENTE.md`.
- **Sin datos personales:** nombres de pacientes, doctores o clínicas se reemplazan por códigos (`CLINICA-A`); montos,
  fechas y cantidades se conservan, porque son lo que se prueba.
- Cada caso cita su fuente (respuesta del cliente, fecha) y el ID de SPEC que comprueba.
- Un caso dorado no se cambia para que la prueba pase. Si la regla cambió, primero va la decisión anotada
  (`docs/decisiones/`) y luego el caso, en el mismo PR.

## Dónde viven
`pruebas/casos-dorados/<modulo>.json`, con esta forma:
```json
{
  "modulo": "cobros",
  "casos": [
    {
      "id": "DOR-COB-001",
      "spec": ["COB-012"],
      "fuente": "Respuesta del laboratorio, 2026-11-19",
      "descripcion": "Clínica de volumen con 10% fijo, orden de 3 coronas",
      "entrada": { "segmento": "volumen", "partidas": [{ "producto": "CORONA-ZR", "cantidad": 3, "precioLista": "1450.00" }] },
      "esperado": { "subtotal": "4350.00", "descuento": "435.00", "total": "3915.00" }
    }
  ]
}
```
Los montos van como texto decimal para no perder precisión.

## Cómo se corren
Una prueba por módulo (`pruebas/casos-dorados.test.ts` o la del proyecto) que lee el JSON, pasa cada `entrada` por la
función real del sistema (no una copia) y compara contra `esperado`. El nombre de cada prueba incluye el `id` y los ID de
SPEC, así el manifiesto de aceptación los cuenta.

## En la revisión
`/myreview` exige que un cambio que toca reglas de dinero o de negocio corra los casos dorados del módulo, con el
resultado en el PR. Un caso dorado que falla es 🔴.
