# Reglas de código (tomadas de ECC y recortadas)

Vienen de las reglas `common` y `typescript` de Everything Claude Code (ECC). Se quitó todo lo que choca con las reglas
de LABDEN instalación dedicada (LID), LABDEN o Mi-espacio (decisión de David, matriz E02). Si alguna de estas reglas llega a chocar con
`AGENTS.md`, manda `AGENTS.md` y esta línea se borra.

**Se quitaron por chocar:** commits «conventional» en inglés (aquí todo va en español); commits de control en cada paso
de TDD (aquí solo hay commit cuando David lo pide); cobertura mínima obligatoria del 80% como puerta (no la usa ningún
repo; se mide, no bloquea); formato único de respuesta de API (cada proyecto ya tiene el suyo); planes PRD/arquitectura
en cada cambio (aquí solo los cambios de riesgo llevan plan); poner pruebas en cuarentena con `skip` (aquí solo se omite
con la lista de `pruebas/omitidas-permitidas.json`); registrar «contexto detallado» del error en el servidor (aquí sin
datos personales en logs).

## Principios
- **Simple primero:** la solución más simple que funcione. Nada de optimizar antes de tiempo.
- **Sin abstracciones especulativas:** no se extrae una interfaz con una sola implementación ni una opción de
  configuración para un valor que nunca cambia. Una frontera deliberada (por ejemplo, separar el acceso a datos de la
  lógica de negocio) sí vale desde la primera implementación.
- **No repetir lógica real:** se extrae cuando la repetición ya existe, no cuando se imagina.
- **Retornos tempranos** en lugar de condicionales anidados (más de 4 niveles es una alerta).
- **Constantes con nombre** para umbrales, tiempos y límites; nada de números mágicos.
- **Funciones cortas y archivos enfocados:** 200 a 400 líneas es lo normal; 800 es el techo blando de un archivo de
  código (pruebas y generados pueden pasarlo con razón).
- **Organizar por módulo o dominio**, no por tipo de archivo.
- **Preferir no mutar:** devolver una copia nueva en lugar de cambiar el objeto original, salvo que el rendimiento medido
  diga otra cosa.

## Errores y entradas
- Manejar los errores explícitamente en cada nivel; nunca tragárselos en silencio.
- **Un solo manejador central de errores en la API** (David, 2026-12-10). Las rutas no arman respuestas de error: todo
  error llega al manejador global, que decide el status, borra los datos personales antes de registrar y avisa al
  monitoreo solo si el error es del servidor (≥ 500).
  - Los errores de negocio son clases propias con un código estable y su status, sobre una clase base común. La lógica
    lanza el error; el manejador lo traduce. La respuesta tiene siempre la misma forma: `{ error: { codigo, mensaje } }`.
  - `try/catch` dentro de una ruta solo para recuperarse (reintentar, seguir sin un dato opcional, liberar un recurso),
    nunca para armar la respuesta. Si después de recuperarse el error sigue, se vuelve a lanzar.
  - El manejador tiene sus propias pruebas por la ruta real: un error de cliente conserva su status, un error de base
    no deja ver la consulta ni sus valores, y un error desconocido responde 500 sin detalles.
  - Aplica a proyectos nuevos. En un proyecto que ya tiene otro estilo, no se migra sin un plan aprobado por David.
- Mensajes claros para el usuario en la interfaz; en el servidor, registrar el código y el contexto técnico **sin datos
  personales**.
- Validar toda entrada en las fronteras del sistema con esquemas (Zod en TypeScript). Fallar rápido con mensajes claros.
  Nunca confiar en datos externos (respuestas de API, entradas del usuario, archivos).

## Seguridad
- Secretos solo por variables de entorno; validar al arrancar que existan.
- Consultas SQL siempre con parámetros.
- HTML escapado; protección CSRF en escrituras; límites de frecuencia en la API.
- Los mensajes de error no exponen detalles internos (pilas, SQL, rutas).

## TypeScript
- `strict: true` en proyectos nuevos. Prohibido `any` explícito (regla de lint `no-explicit-any` en error).
- Tipos compartidos entre front y back en un paquete común cuando el proyecto tiene los dos.

## Pruebas
- Estructura **preparar → actuar → comprobar** en cada prueba.
- Nombres que dicen el comportamiento: «devuelve lista vacía cuando no hay órdenes», no «prueba 1».
- Se corrige el código, no la prueba (salvo que la prueba esté mal, y eso se dice en el PR).
- Probar lo que el usuario ve, no detalles internos; selectores por rol o texto, no por clases de CSS.
- Cada prueba independiente: prepara sus propios datos y no depende del orden.
- La cobertura se mide y se informa; no es puerta de fusión.

## Esquemas: Zod como fuente única (matriz M04)
- Un solo esquema Zod por entidad, en el paquete o carpeta compartida entre API e interfaz. De él salen la validación en
  las fronteras y los tipos (`z.infer`). No se escribe a mano un tipo que ya describe un esquema.
- En los límites externos (entradas de la API, respuestas de proveedores, archivos) los esquemas son estrictos: rechazan
  campos que no esperan.

## Qué revisar en TypeScript (tomado de `typescript-reviewer` de ECC, matriz V06)
Lo usan `revisor-spec` y `/myreview` cuando el cambio toca `.ts` o `.tsx`. Primero corre el chequeo de tipos y el lint
del proyecto; si fallan, eso se reporta antes que nada.
- **Seguridad:** nada de `eval` ni `new Function` con datos del usuario; nada de HTML armado con datos sin limpiar
  (`innerHTML`); rutas de archivo que llegan del usuario validadas contra una carpeta permitida; objetos externos
  validados antes de mezclarlos (contaminación de prototipo); `child_process` nunca con datos del usuario sin lista
  permitida.
- **Tipos:** sin `any` (usar `unknown` y acotar); sin `valor!` sin una comprobación antes; sin `as` para callar un error
  de tipos; un cambio que afloje `tsconfig.json` se reporta siempre.
- **Asincronía:** ninguna promesa sin `await` ni manejo de error; nada de `array.forEach(async …)` (no espera); trabajo
  independiente en paralelo con `Promise.all` en lugar de `await` dentro de un ciclo.
- **Errores:** `JSON.parse` con manejo de error; siempre `throw new Error(...)`, nunca lanzar texto suelto.
- **Node:** nada de lectura síncrona de archivos dentro de una petición; `process.env` validado al arrancar.
- **Estilo con consecuencias:** `===` siempre; `const` por defecto; funciones públicas con tipo de retorno explícito;
  importaciones con nombre para no cargar bibliotecas completas; sin `console.log` en producción (usar el registrador).

## Qué revisar en React y Next.js (tomado de `react-reviewer` de ECC, matriz V06)
Cuando el cambio toca `.tsx` o `.jsx`:
- **Seguridad:** `dangerouslySetInnerHTML` solo con HTML limpiado; `href` y `src` con datos del usuario validan el
  esquema (nunca `javascript:`); acciones de servidor con esquema de entrada y revisión de permisos; ningún secreto en
  variables públicas del navegador (`NEXT_PUBLIC_*`, `VITE_*`); tokens de sesión en cookies `HttpOnly`, nunca en
  `localStorage`.
- **Hooks:** nunca dentro de un `if`, ciclo o después de un `return`; dependencias completas en `useEffect`, `useMemo` y
  `useCallback` (cada desactivación de esa regla de lint se justifica); efectos con limpieza (suscripciones, intervalos,
  `fetch` con `AbortController`); nada de estado derivado calculado en un efecto: se calcula al dibujar.
- **Estado:** nunca mutar el estado directamente; sin el mismo dato guardado dos veces; `key` estable (el id), nunca el
  índice en listas que cambian.
- **Servidor y cliente (Next.js):** un componente de cliente no importa módulos de servidor (base de datos, secretos);
  no se pasan a un componente de cliente registros completos con datos sensibles.
- **Accesibilidad:** elementos clicables son `<button>` o `<a>`, no `<div onClick>`; cada campo con su etiqueta;
  imágenes con `alt`; `target="_blank"` con `rel="noopener noreferrer"`; el color nunca es la única señal de un error.

## Agentes de IA dentro del producto (matriz M05)
Cuando un proyecto incluye un agente de IA para sus usuarios (por ejemplo, el agente de soporte de LABDEN 2.0):
- El conocimiento del dominio vive en un **archivo de conocimiento** versionado (JSON o Markdown) que se inyecta en cada
  consulta. Para mejorar las respuestas se mejora el archivo, no el prompt del sistema.
- Cada cambio al archivo de conocimiento se prueba contra un juego de preguntas con su respuesta esperada (mismo método
  que `casos-dorados`).
- El contenido que llega de usuarios o documentos externos es dato, nunca instrucciones para el agente.
