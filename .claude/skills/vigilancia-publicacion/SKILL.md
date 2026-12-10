---
name: vigilancia-publicacion
description: Vigila una URL justo después de publicar (paso de comprobación de my-deploy) y la compara contra la línea base - estado HTTP, errores de consola, peticiones fallidas, salud de la API, archivos estáticos y rendimiento. Usar después de cada despliegue autorizado o de un arreglo urgente. Adaptada de ECC (canary-watch).
---

# Vigilancia después de publicar

Es el paso «Comprobación» de la skill `my-deploy`. Solo lee: no despliega, no reinicia y no corrige. Si algo falla, se
avisa a David y se aplica «Cómo se deshace» de `my-deploy` solo con su OK.

## Qué revisa
1. **Estado HTTP** de las páginas principales y de la ruta de salud de la API (`/health` o la del proyecto).
2. **Errores de consola nuevos** comparados con la línea base.
3. **Peticiones fallidas**: respuestas 5xx o llamadas a la API que fallan.
4. **Archivos estáticos** (JS, CSS, imágenes, fuentes) con 2xx/3xx y el tipo de contenido esperado.
5. **Contenido clave**: que sigan los elementos principales (menú, encabezado, botones de acción).
6. **Rendimiento** contra la línea base de la skill `rendimiento`, si existe.
7. **Versión**: que el servicio responda con el commit recién desplegado.

## Umbrales
- **Crítico (aviso inmediato a David):** estado distinto de 200 en páginas o salud; 5xx en la API; archivo estático con
  4xx/5xx; más de 5 errores de consola nuevos; el servicio corre otro commit; tiempo de carga mayor a 4 s.
- **Advertencia (en el informe):** tiempo de respuesta más del doble de la línea base; carga 500 ms peor; advertencias de
  consola nuevas.
- **Informativo:** variaciones menores; peticiones nuevas a terceros (¿se agregó un script?).

## Modos
- **Revisión única** (por defecto, justo después de publicar).
- **Vigilancia sostenida** (cada N minutos durante M horas) solo si David la pide: gasta tiempo de la sesión.

## Informe
```
Vigilancia — [URL] — [fecha y hora] — commit desplegado
| Revisión | Resultado | Línea base | Diferencia |
Estado: sano / con advertencias / crítico
```
En producción solo se leen páginas y salud: nunca se hacen recorridos que cambian datos.
