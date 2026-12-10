---
name: auditoria-clics
description: Auditoría de lectura que recorre cada botón, interruptor o formulario de una pantalla y sigue en orden qué estado cambia cada función, para encontrar fallas donde las funciones sirven por separado pero se anulan entre sí o el resultado final no es el que promete el botón. Usar sobre un módulo después de cambiarlo, o cuando «funciona» pero algo no queda como debería. Adaptada de ECC (click-path-audit).
---

# Auditoría de clics

Encuentra lo que una lectura normal del código no ve: efectos secundarios sobre el estado compartido, carreras entre
llamadas y funciones que deshacen lo que hizo la anterior. Solo lee y reporta: no corrige.

Ejemplo real (de ECC): un botón «Nuevo correo» llamaba `activarRedaccion(true)` y luego `elegirHilo(null)`. Cada una
funcionaba sola, pero `elegirHilo` regresaba `redaccion` a `false` como efecto secundario. El botón no hacía nada.

## Pasos
1. **Alcance:** el módulo o la pantalla indicada. Si no te dijeron, pregunta; no audites toda la aplicación.
2. **Mapa del estado compartido:** por cada almacén de estado (contexto de React, Zustand, Redux, caché de consultas) en
   el alcance, lista cada acción con lo que **pone** y lo que **reinicia** como efecto secundario. Marca aparte las
   acciones que limpian campos que no son suyos.
3. **Recorrido de cada punto de contacto** (botón, interruptor, envío de formulario): el manejador, cada llamada en
   orden, qué lee y qué escribe cada una, y si una llamada posterior deshace a una anterior. Compara el estado final con
   lo que promete la etiqueta del botón.
4. **Patrones a buscar:**
   - **Deshacer en secuencia:** una llamada reinicia lo que puso la anterior.
   - **Carrera asíncrona:** dos promesas cambian el mismo campo y gana la que termina al último.
   - **Cierre viejo:** el manejador usa un valor capturado que ya cambió.
   - **Transición faltante:** el botón dice «Guardar» y solo valida; dice «Eliminar» y solo pone una marca; la ruta de la
     API que llama ya no existe.
   - **Camino muerto:** una condición que en ese momento siempre es falsa.
   - **Interferencia de efectos:** un `useEffect` que regresa el estado que el botón acaba de poner.
5. **Reporte**, una entrada por falla:
   ```
   CLIC-NNN · gravedad (🔴 / 🟡 / ⚪ de REVIEW.md)
     Punto: [etiqueta del botón] en ruta:línea
     Patrón: [uno de los de arriba]
     Recorrido: 1. llamada → pone {campo}; 2. llamada → REINICIA {campo}  ← choque
     Esperado: [lo que el usuario espera]
     Real: [lo que pasa]
     Corrección propuesta: [en una frase]
     Prueba que lo confirmaría: [prueba de navegador o de componente]
   ```
   Aplica la regla anti-ruido de `REVIEW.md`: solo lo que tienes más de 80% de seguridad, con caso concreto. Lo demás va
   como duda con la prueba que la confirmaría.

Cada falla confirmada debe terminar en una prueba (skill `tdd`) para que no vuelva.
