---
name: buscar-antes-de-construir
description: Antes de escribir una utilidad, integración o funcionalidad que quizá ya existe, buscar en el propio repositorio, en npm, en MCP y skills, y en GitHub; luego decidir entre adoptar, extender o construir. Usar al empezar una función nueva, al agregar una dependencia o integración, o al ir a escribir un helper genérico. Adaptada de ECC (search-first).
---

# Buscar antes de construir

Adaptada de la skill `search-first` de ECC. Regla del kit: **una dependencia nueva necesita el OK de David** antes de
instalarse.

## Pasos
0. **Qué canales hay:** búsqueda en el repositorio (siempre), registro de paquetes (`npm view`), GitHub (`gh` si está
   autenticado), documentación (Context7 o la que trae el paquete). Si un canal no está disponible, dilo en el resultado;
   nunca digas «no hay nada» si no buscaste ahí.
1. **¿Ya existe en el repositorio?** Busca con Grep en módulos, utilidades y pruebas antes que nada. Reusar lo propio va
   primero.
2. **Definir la necesidad:** qué tiene que hacer, con qué restricciones (lenguaje, licencia, tamaño, que corra en el
   servidor o en el navegador).
3. **Buscar fuera:** paquetes en npm, servidores MCP y skills existentes, implementaciones en GitHub. Para algo grande,
   lanza un subagente de investigación que devuelva una comparación.
4. **Evaluar** cada candidato: hace lo que se necesita, mantenimiento reciente, uso real, documentación, licencia (MIT o
   Apache preferidas), dependencias que arrastra y qué datos del proyecto le llegarían.
5. **Decidir:**

| Señal | Decisión |
|---|---|
| Coincide exacto, bien mantenido, licencia permisiva | **Adoptar** (con OK de David) |
| Coincide en parte, buena base | **Extender**: instalar y envolver en una capa delgada |
| Varias opciones débiles | **Componer** 2 o 3 paquetes chicos |
| Nada sirve | **Construir**, pero informado por lo que se encontró |

6. **Presentar** a David la opción elegida con su fundamento y su riesgo antes de instalar nada.

## Errores a evitar
- Programar una utilidad sin revisar si ya existe.
- Instalar un paquete enorme para una función pequeña.
- Envolver tanto una biblioteca que pierde sus ventajas.
- Reportar «no se encontró nada» cuando un canal no estaba disponible.
