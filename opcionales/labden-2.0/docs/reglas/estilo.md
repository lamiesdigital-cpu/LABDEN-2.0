<!-- estilo: extraído de Web-LABDEN origin/main b55dc6e (2026-11-16), nivel grande (~1,000 archivos .ts/.tsx), muestreo dirigido. Solo lectura. -->
# Estilo de código de LABDEN 2.0 (heredado de Web-LABDEN)

Se copia a `docs/reglas/estilo.md` del repo de LABDEN 2.0 cuando se cree, y `CLAUDE.md` lo importa con
`@docs/reglas/estilo.md` (gancho suave: se carga en cada sesión, no bloquea). Sale de la skill `inherit-legacy-style` de
ECC (V20), aplicada una sola vez sobre Web-LABDEN como pidió David.

Qué es y qué no es:
- Fija **forma** (dónde va cada cosa, cómo se nombra, cómo se manejan errores). No juzga el stack ni la calidad.
- Manda sobre el estilo de Web-LABDEN cuando chocan: las decisiones de David (K01–K10) y `docs/reglas/codigo.md`.
- De los archivos ejemplares se copia la **estructura**, no sus errores.

## Archivos ejemplares (de Web-LABDEN, solo como referencia de forma)

| Archivo | Qué enseña |
|---------|------------|
| `apps/api/src/modules/orders/doctor-lock.logic.ts` | Regla de negocio **pura** (sin base) en `*.logic.ts`; comentario inicial con la decisión, su fecha y quién la tomó; resultado como unión discriminada (`kind`); mensajes al usuario como constantes exportadas. |
| `apps/api/src/error-handler.ts` | Manejador global de errores: errores del cliente (<500) con su status real y sin Sentry; datos personales borrados antes de registrar (`redactSensitiveText`). |
| `apps/api/src/modules/orders/` | Módulo por dominio con archivos por papel: `*.routes.ts`, `*.service.ts`, `*.repository.ts`, `*.logic.ts`, `*.validators.ts`. |
| `apps/app/src/lib/hooks/useOrders.ts` | Hook de datos con TanStack Query y fábrica de llaves (`orderKeys`), que llama al cliente de API (`ordersApi`), no a `fetch`. |
| `apps/app/src/components/orders/` | Un componente por archivo, en PascalCase, agrupado por dominio. |

## Reglas de nombres y estructura

1. **Idioma de los nombres (K04):** todo en español, también tablas, columnas, valores de enum, funciones y tipos.
   Web-LABDEN usa inglés en el código y mezcla idiomas en los enums (`order_status` en español, `user_status` en
   inglés); eso **no se hereda**. Términos técnicos sin traducción natural (hook, query, id) se quedan como están.
2. **Ramas:** las del kit, `<tipo>/<tema>` con los tipos del commit (`AGENTS.md` §1); no se heredan `feat/` ni `fix/`.
   **Archivos:** kebab-case (`candado-dentista.logica.ts`); componentes de React en PascalCase (`DetalleOrden.tsx`);
   hooks con `use` (`useOrdenes.ts`). En Web-LABDEN: 617 kebab, 212 Pascal, 162 camel (casi todos hooks y archivos
   viejos de `lib/`).
3. **API por módulo de dominio**, con un archivo por papel: rutas (delgadas: validan y delegan), servicio (orquesta),
   repositorio (única capa que habla con la base), lógica (funciones puras, sin base, probadas en unidad) y
   validadores (Zod). Una ruta nunca consulta la base directo.
4. **Reglas de negocio puras** en su archivo de lógica, con un comentario inicial que dice la regla, la decisión que
   la respalda (fecha, quién) y los casos límite. Los resultados con varios desenlaces se devuelven como unión con
   campo `tipo`, no como booleanos sueltos.
5. **Mensajes al usuario** en español, como constantes exportadas junto a la regla que los produce.
6. **Base:** tablas y columnas en snake_case; en TypeScript, camelCase. Dinero en `numeric`/`decimal`, nunca flotante
   (Web-LABDEN ya lo cumple: 11 `decimal`, 0 `real`).
7. **Exportaciones con nombre** (`export function`); `export default` solo donde el framework lo exige (páginas de
   Next.js).
8. **Frontend:** datos del servidor solo con TanStack Query y una fábrica de llaves por dominio; el hook llama al
   cliente de API compartido, que pone el token y traduce errores. Estilos con clases de Tailwind.
9. **Logs:** con etiqueta de módulo (`[FINANZAS]`) y siempre pasando por el borrado de datos personales.

## Manejo de errores (David, 2026-12-10: un solo manejador central)

Es la regla general del kit (`docs/reglas/codigo.md`, «Errores y entradas»); aquí va con las referencias de Web-LABDEN.

10. **Las rutas no arman respuestas de error.** Todo error llega al manejador global de la API (el de Web-LABDEN es
    `createOnError` en `apps/api/src/error-handler.ts`), que decide el status, borra los datos personales antes de
    registrar y avisa a Sentry solo si el error es del servidor (≥ 500).
11. **Errores de negocio con clase propia**, que llevan un código estable y su status (como `FinanceError` en
    Web-LABDEN, pero con una clase base común para todo el sistema). La lógica pura lanza el error; el manejador lo
    traduce. La respuesta tiene siempre la misma forma: `{ error: { codigo, mensaje } }`.
12. **`try/catch` dentro de una ruta solo para recuperarse** (reintentar, seguir sin un dato opcional, liberar un
    recurso), nunca para armar la respuesta de error. Si después de recuperarse el error sigue, se vuelve a lanzar.
13. El manejador central tiene sus propias pruebas por la ruta real: un error de cliente conserva su status, un error
    de base no deja ver la consulta ni sus valores, y un error desconocido responde 500 sin detalles.

## Formato de commits (David, 2026-12-10)

El del kit: `tipo(ámbito): descripción` en español, con los tipos de `docs/reglas/tipos-commit.json` (`AGENTS.md` §8).
No se heredan los prefijos en inglés de Web-LABDEN (`fix(odontograma): …`).

## No hacer (no se heredan)

- **`fetch` directo con el token armado a mano dentro de un hook** (`useOrderMessages`, `useOrderFiles`,
  `useOrderTests`: 20 usos contra 257 del cliente compartido). Siempre por el cliente de API.
- **`useState` para "cargando" de datos del servidor** (32 casos) cuando TanStack Query ya da `isLoading`.
- **Nombres en inglés o enums con idiomas mezclados** (regla 1).
- **Rutas con `try/catch` que arman su propia respuesta de error** (casi 200 en Web-LABDEN, como
  `normalizeError` en `messages.routes.ts`): ver reglas 10 a 12.
- **`console.log` suelto** en la API (24): solo `console.error`/`warn`/`info` con etiqueta y borrado de datos
  personales, o el registro que se elija.
- **Archivos en camelCase** fuera de hooks (`emailService.ts`, `errorHandler.ts`).
- **Archivos sin papel claro** dentro de un módulo (37 en Web-LABDEN): cada archivo dice su papel con su sufijo.
- **Comentarios en inglés** (cabeceras viejas como `apps/app/src/lib/api/client.ts`).

## Bitácora de cambios de estilo

Se agrega al final, con fecha; nunca se reescriben reglas viejas.

### [2026-12-10] Extracción inicial
Hecha sobre Web-LABDEN `origin/main` b55dc6e. Pendientes: manejo de errores y formato de commits.

### [2026-12-10] Decisiones de David
Manejo de errores: un solo manejador central con errores de negocio con código (reglas 10 a 13). Formato de commits:
el del kit (`tipo(ámbito): descripción` en español).
