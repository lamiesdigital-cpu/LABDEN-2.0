---
name: rendimiento
description: Mide una línea base de rendimiento (carga de pantallas, latencia de la API, tamaño del paquete, tiempos de build y de pruebas) y la compara antes y después de un cambio para detectar cuándo un cambio hizo más lento el sistema. Usar en cambios que tocan consultas, listas grandes, pantallas pesadas o dependencias, y antes de un lanzamiento. Adaptada de ECC (benchmark).
---

# Rendimiento: línea base y comparación

Las mediciones corren en local o en el ambiente aislado del proyecto, nunca contra producción con carga. En proyectos con
reglas propias de rendimiento (por ejemplo, Inovatech: sin tope de memoria ni CPU, se mide por tiempos de respuesta),
mandan las del proyecto.

## Qué se mide
1. **Pantallas:** tiempo hasta el contenido principal (LCP), saltos de diseño (CLS), respuesta a la interacción (INP),
   peso total de la página y del JavaScript, peticiones y recursos que bloquean el dibujo.
2. **API:** cada ruta tocada, varias veces; latencia p50, p95 y p99; tamaño de la respuesta; códigos de estado; y una
   prueba corta con solicitudes simultáneas (por ejemplo 10).
3. **Ciclo de desarrollo:** build en frío, chequeo de tipos, lint y duración de las pruebas.

## Línea base y comparación
- `línea base`: mide y guarda en `pruebas/rendimiento/linea-base.json` (se versiona, para que todas las sesiones comparen
  contra lo mismo), con el commit y la fecha.
- `comparar`: mide otra vez y entrega la tabla:

| Métrica | Antes | Después | Diferencia | Veredicto |
|---|---|---|---|---|

Veredicto: mejor / igual / advertencia (más de 20% peor o 500 ms más) / grave (más del doble). Se repite cada medición al
menos 3 veces y se reporta la mediana, para no confundir ruido con regresión.

## Reglas
- Una medición solo vale con el comando exacto y el commit en el informe.
- No se «optimiza» nada en esta skill: se mide y se reporta. Arreglar va por su rama y su plan (`AGENTS.md` §2).
- Un empeoramiento grave en una ruta de uso diario es 🔴 para `myreview`.
- **Pruebas de carga con días, horarios y datos ficticios.** Lo que importa es medir la velocidad con el volumen
  objetivo, no el día ni la hora reales. Ninguna medición se condiciona a un día hábil o a un horario real ni se
  invalida por ellos: si la copia de datos no tiene actividad donde la prueba la necesita, sus fechas se mueven al
  momento de la prueba y se mide ahí. Nunca se cargan datos reales de clientes para medir.
