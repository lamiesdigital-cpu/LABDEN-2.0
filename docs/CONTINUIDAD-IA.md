# Continuidad del trabajo con IA

Orienta el arranque de Claude y Codex al retomar. No concede autorizaciones de infraestructura ni decide reglas de
negocio.

## Al retomar
1. Leer `AGENTS.md` y las instrucciones del área. Confirmar con Git la rama, `HEAD`, el diff de trabajo y lo que está en
   stage antes de atribuirse cambios. No mover ni limpiar cambios de otras sesiones.
2. Leer la SPEC y el plan de la tarea (`docs/specs/`), y las decisiones del área (`docs/decisiones/`,
   `docs/DECISIONES-DISCREPANCIAS-SPEC.md`).
3. Tomar como decisión vigente solo la confirmada por David, con su fuente y fecha. Una autorización limitada a una
   sesión, una noche o una tarea no se vuelve permiso permanente. Si hay contradicción, aislar esa parte y reportarla.
4. Derivar el estado actual de Git, de los archivos y de evidencia reciente (pruebas ejecutadas). Las notas son ayudas;
   no sustituyen esa comprobación. Registrar resultados como aprobados, fallidos, omitidos o no ejecutados.

## Decisiones vigentes que corrigen informes anteriores
<!-- Una entrada por decisión: **Título (David, AAAA-MM-DD).** Qué se decidió, qué sustituye y dónde está el detalle. -->
- **Plan de GitHub (David, 2026-12-10).** Seguir en Free; pasar a Pro antes del primer pase de código real del ERP a
  `main` o antes de migrar clientes, lo que ocurra primero, para proteger `main`. No sustituye ninguna decisión
  anterior. No hay más detalle escrito: David la dictó en la sesión del 2026-12-10.
- **Prueba primero, sin desvíos (David, 2026-12-12).** En P4 (#38) las pruebas de la API se escribieron junto con el
  código; David aceptó ese desvío solo para P4, por la evidencia de las 18 mutaciones que las pruebas atrapan. De P5 en
  adelante la prueba se escribe y se ve fallar antes del código (skill `tdd`, `AGENTS.md` §2.4); las mutaciones son
  respaldo, no reemplazo. No sustituye ninguna decisión anterior: confirma la regla del kit.

## Antecedentes
| Fuente | Cómo usarla |
|---|---|
| Instalación del kit de agentes (2026-12-10, commit `a3e1046` en `main` y `dev`) | Antecedente: el kit quedó instalado hoy. Pendientes de David: comandos de `kit.config.json`, skill `my-deploy` y `docs/AMENAZAS.md`. |
| SPEC general de LABDEN 2.0 fusionada (2026-12-10, `cc0fd1f` en `dev`) | Fuente de los requisitos GEN (`docs/specs/SPEC-GENERAL.md`). Lo que queda pendiente está en su sección 7. |

## Estado comprobado al actualizar
<!-- Fecha, rama, commit y qué se comprobó (comandos y resultado). Se reescribe cada vez; no es un historial. -->
