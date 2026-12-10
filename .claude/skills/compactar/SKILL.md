---
name: compactar
description: Guía para decidir cuándo compactar el contexto (/compact) en los cambios de fase y no a la mitad de una tarea, qué sobrevive a la compactación y qué hay que dejar escrito antes. Usar en sesiones largas, al cambiar de fase o cuando la sesión se vuelve lenta o confusa. Adaptada de ECC (strategic-compact).
---

# Cuándo compactar

La compactación automática ocurre en momentos arbitrarios, a veces a la mitad de una tarea. Compactar a mano en los
cambios de fase conserva lo importante.

| Cambio de fase | ¿Compactar? | Por qué |
|---|---|---|
| Investigar → planear | Sí | La investigación pesa mucho; el plan es lo que queda |
| Planear → implementar | Sí, con el plan ya escrito en un archivo | Libera espacio para el código |
| Implementar → probar | Depende | Si las pruebas usan lo recién escrito, no; si cambias de tema, sí |
| Depurar → siguiente tarea | Sí | Los rastros de depuración estorban |
| A la mitad de implementar | **No** | Se pierden rutas, nombres y estado parcial |
| Después de un intento fallido | Sí | Limpia el razonamiento del camino muerto |

## Qué sobrevive y qué se pierde
- **Sobrevive:** `CLAUDE.md` y `AGENTS.md`, los archivos en disco, el estado de Git, la lista de tareas si la sesión la
  tiene.
- **Se pierde:** el razonamiento intermedio, el contenido de archivos leídos, el contexto de varios pasos y las
  preferencias que David dijo de palabra y no quedaron escritas.

## Antes de compactar
1. Escribe el corte con la skill `guardar-sesion`.
2. Las decisiones de David que deban durar, a su lugar permanente (`docs/decisiones/`, `CONTINUIDAD-IA.md`).
3. Después de compactar, la sesión sigue con `retomar-sesion`.

Compactar también ahorra cuota: cada mensaje nuevo vuelve a enviar todo el contexto acumulado.
