---
name: myreview
description: Revisión de un cambio (PR, rama o diff) antes de fusionar a dev o de pasar dev a main. Aplica el checklist y lanza a los revisores (revisor-spec, verificador, revisor-seguridad) en subagentes con contexto limpio. Usar al pedir "review", "revisa", "revisa el PR" o "revisa los cambios".
---

# Revisión antes de fusionar

Alcance: el argumento (PR, rama o ruta). Sin argumento: el diff de la rama contra su base (`origin/dev`; en un pase a
`main`, `dev` contra `origin/main`).

Solo revisa; no edita, no corrige, no hace commit, push ni merge. Lee `AGENTS.md` y `REVIEW.md` antes de empezar.

## 1. Preparar
1. Confirma rama, `HEAD` y `git status`. Distingue los cambios de otras sesiones.
2. Guarda el diff en `test-results/revision/<rama>-ronda<N>.diff` (Git ignora esa carpeta). Desde la ronda 2, guarda
   también el diff solo de lo que cambió desde la ronda anterior.
3. Identifica qué pedía la tarea, sus ID de SPEC, el módulo tocado, los archivos cambiados (con
   `git diff --name-only --no-renames origin/dev...HEAD` más `git status --porcelain`) y el nivel de riesgo, que sale
   de esa lista según `AGENTS.md` §1 («Niveles de riesgo»). Pasa la lista y el nivel al `revisor-spec`.

## 2. Lanzar a los revisores (cada uno en su subagente, en paralelo cuando se pueda)
- `revisor-spec`: siempre antes de fusionar en `dev`.
- `verificador`: si el cambio toca pantallas o la API de un módulo.
- `revisor-seguridad`: si el nivel es alto (cualquier archivo de la lista de alto de `AGENTS.md` §1), si el cambio toca SQL o migraciones (revisa además rendimiento e índices), y
  siempre antes de un PR de `dev` a `main`.

Si la sesión que pide la revisión es la misma que escribió el cambio, la revisión del checklist (paso 3) también va en
un subagente nuevo: nadie revisa su propio trabajo en el mismo contexto.

## 3. Checklist (lo aplica quien revisa, con la regla anti-ruido de REVIEW.md)
1. **Corrección:** hace lo que dice; casos borde (vacío, nulo, duplicado, concurrente). Si es funcional, cita los ID de
   SPEC y no inventa reglas donde las fuentes callan.
2. **Permisos:** cada acción valida en el servidor quién puede hacerla; la interfaz no ofrece lo que el servidor rechaza,
   y ocultar en la interfaz no autoriza.
3. **Aislamiento entre clientes:** el cliente sale del token o del servidor; nadie lee ni modifica datos de otro cliente;
   un recurso ajeno responde 404, igual que uno inexistente.
4. **Entradas:** todo lo que llega del usuario se valida con esquema; SQL siempre con parámetros; los errores no exponen
   detalles internos ni datos personales.
5. **Integridad y fallas silenciosas** (reglas de `silent-failure-hunter` de ECC): lo que debe guardarse junto va en una
   transacción; nada crítico «dispara y olvida»; reintentos sin duplicar. Ningún error tragado: sin `catch` vacío, sin
   convertir un error en `null` o lista vacía sin registrarlo, sin `.catch(() => [])`, sin valores por defecto que
   esconden una falla real. Los errores conservan su causa al relanzarse; toda llamada a red, archivo o base tiene
   manejo de error y tiempo máximo; el trabajo transaccional se deshace si falla a la mitad.
6. **Dinero y números:** nunca en flotante; los importes los decide el servidor. Si el cambio toca reglas de dinero o de
   negocio, los casos dorados del módulo (skill `casos-dorados`) corrieron y su resultado está en el PR; un caso dorado
   que falla es 🔴.
7. **Datos sensibles:** sin secretos en el código ni en el historial; sin datos personales en logs, URLs ni analítica.
8. **Base de datos:** migración nueva (nunca editar una fusionada), compatible con la versión anterior; RLS y grants
   mínimos; consultas con índice; sin N+1. Si es un cambio grande, la evidencia de AGENTS.md §4 está en el PR.
9. **Pruebas** (más las reglas de `pr-test-analyzer` de ECC): cada arreglo trae una prueba que **falla** con el código
   anterior; lo que toca SQL se prueba contra Postgres real; ruta nueva con datos de clientes trae la prueba de otro
   cliente (404); ninguna prueba omitida fuera de `pruebas/omitidas-permitidas.json`. Además: cada función o ruta que
   cambió tiene una prueba que la ejercita; los caminos nuevos, los casos de error y los bordes están cubiertos; las
   aserciones comprueban un resultado concreto (no solo «no lanzó error»); sin patrones de pruebas intermitentes
   (esperas fijas, dependencia del orden o del reloj). Los huecos se reportan como crítico, importante o deseable.
10. **Validación local:** lint, tipos, build y pruebas de `kit.config.json` en verde, con la salida pegada. Se lee en el
    log que las suites corrieron; un verde sin log no cuenta.
11. **Dependencias:** sin vulnerabilidades altas en producción; versiones fijadas en el lockfile; dependencia nueva con OK
    de David.
12. **Archivos sensibles:** sin `.env*`, llaves ni certificados; un cambio en ganchos, workflows o conexión a la base trae
    plan auditado.
13. **Documentación:** si cambia el comportamiento visible, se actualizan la ayuda, los textos y la SPEC si aplica.
14. **Ramas y publicación:** el PR apunta a `dev` (o es un pase a `main` con OK de David); en un pase a `main`, la skill
    `my-deploy` cuadra con el contenido.

## 4. Reglas anti-ruido (para todos los revisores)
- Solo se reporta lo que se tiene **más de 80% de seguridad** de que es real; lo demás va como duda, con la prueba que
  la confirmaría.
- Un 🔴 sin caso concreto (entrada → daño) baja a 🟡.
- Hallazgos parecidos se juntan en uno solo, con todas sus ubicaciones.
- Nada sobre código que el cambio no tocó, salvo seguridad grave (va aparte como ⚪).

## 5. Informe final (uno solo para David)
- Hallazgos por severidad (🔴 bloquea · 🟡 detalle menor · ⚪ ya estaba), con `ruta:línea` y el caso concreto.
- La tabla de discrepancias SPEC–código de `revisor-spec` (o «ninguna»).
- La tabla de pruebas del `verificador` (aprobadas, fallidas, omitidas, no ejecutadas).
- El resultado de `revisor-seguridad` (o «no aplica: riesgo bajo o medio»).
- Número de ronda de cada revisor. Tope de 3 rondas (REVIEW.md). Correcciones menores después de la última ronda:
  las condiciones y exclusiones completas están en `AGENTS.md` §1 (manda ese texto); se listan con su hallazgo y su
  commit, más el commit revisado y `git diff --stat <commit revisado>..<commit final>`.
- Lo que no se pudo verificar. No se declara verde lo que no se comprobó.
