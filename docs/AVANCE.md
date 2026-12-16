# Avance de LABDEN 2.0

**Cimientos 41.7 % · Ola 1a 30.0 % · Requisitos probados 0.0 %** (citados 23.0 %: pasan en local, falta el CI completo)

Corte: 2026-12-14, sobre `dev` 2e1a22c (P5a fusionado en #57; SPEC de NOT, CLI y ARC 1.2 en #49, #47 y #59). Se actualiza al cerrar cada paso del plan y se reporta en cada corte de
sesión (`guardar-sesion`). Pedido por David el 2026-12-10. El estado real sale de Git y de las pruebas; este archivo
solo lo resume. Por ahora lo actualiza la sesión principal a mano. Agregar el recordatorio a la skill `guardar-sesion`
o al plan es un cambio de nivel alto (`.claude/`) que va aparte.

## 1. Plan de cimientos: 5 / 12 pasos terminados (41.7 %)
Plan: `docs/planes/cimientos-ola-1a-2026-12-10.md`. Un paso está terminado cuando está fusionado en `dev`.

| Paso | Qué | Estado |
|---|---|---|
| P0 | SPEC de LAB, ACC y AUD | ✅ terminado (#12, #13, #14, #15) |
| P1 | Esqueleto del repositorio | ✅ terminado (#16) |
| P2 | Investigación de Better Auth | ✅ terminado (#17; salida 1: autenticación propia, ADR-0008 aceptado en #20) |
| P3 | Base, permisos e instalación | ✅ terminado: P3a (#23: migraciones 0001 a 0003), P3b (#27: 0004 a 0008) y P3c (#32: 0009 y 0010) |
| P4 | Capa de datos de la API | ✅ terminado (plan en #36, código en #38: migración 0011) |
| P5 | Servicio de inicio de sesión | 🟨 parcial: P5-0 (#51) y P5a (#57: entrar, freno, sesión y purga; migración 0012) fusionados; faltan P5b y P5c |
| P6 | Segundo factor, reconfirmación y operaciones con comprobante | ⬜ pendiente |
| P7 | LAB (API) | ⬜ pendiente |
| P8 | ACC: personal, invitaciones, roles y permisos | ⬜ pendiente |
| P9 | AUD: consulta de la bitácora | ⬜ pendiente |
| P10 | Pantallas de los cimientos | ⬜ pendiente |
| P11 | Cierre de los cimientos | ⬜ pendiente |

## 2. Olas 1a y 1b
Cada módulo tiene cuatro etapas, cada una vale 25 %:
- **escrita:** la SPEC existe;
- **aprobada:** David aprobó la SPEC;
- **construida:** el código está fusionado en `dev`;
- **probada:** sus requisitos tienen pruebas que pasan y el módulo cumple la definición de terminado de `AGENTS.md` §6.

El porcentaje de la ola es el promedio de sus módulos. Los módulos y sus olas salen de `docs/specs/SPEC-GENERAL.md` §5.

### Ola 1a: 30.0 % (12 de 40 etapas)
| Módulo | Escrita | Aprobada | Construida | Probada | % |
|---|---|---|---|---|---|
| LAB Laboratorio | ✅ | ✅ | ⬜ | ⬜ | 50 |
| ACC Acceso | ✅ | ✅ | ⬜ | ⬜ | 50 |
| AUD Auditoría | ✅ | ✅ | ⬜ | ⬜ | 50 |
| NOT Notificaciones | ✅ | ✅ (David, 2026-12-14; #49) | ⬜ | ⬜ | 50 |
| ARC Archivos | ✅ | ✅ (David, 2026-12-14; #48) | ⬜ | ⬜ | 50 |
| CLI Clientes del laboratorio | ✅ | ✅ (David, 2026-12-14; #47) | ⬜ | ⬜ | 50 |
| CAT Catálogo y precios | ⬜ | ⬜ | ⬜ | ⬜ | 0 |
| ORD Órdenes de trabajo | ⬜ | ⬜ | ⬜ | ⬜ | 0 |
| MEN Mensajes de la orden | ⬜ | ⬜ | ⬜ | ⬜ | 0 |
| POR Portal de los clientes | ⬜ | ⬜ | ⬜ | ⬜ | 0 |

### Ola 1b: 0.0 % (0 de 24 etapas)
Las partes de LAB, ACC y AUD que la SPEC deja para la ola 1b se cuentan en la 1a. Son: la baja, la exportación y los
estados de LAB; el rescate de ACC; y la consulta del operador de AUD.

| Módulo | Escrita | Aprobada | Construida | Probada | % |
|---|---|---|---|---|---|
| PRO Producción por estaciones | ⬜ | ⬜ | ⬜ | ⬜ | 0 |
| COB Cuentas por cobrar y caja | ⬜ | ⬜ | ⬜ | ⬜ | 0 |
| REP Reportes e indicadores | ⬜ | ⬜ | ⬜ | ⬜ | 0 |
| ADM Administración de la plataforma | ⬜ | ⬜ | ⬜ | ⬜ | 0 |
| SUS Suscripción y cobro (Stripe) | ⬜ | ⬜ | ⬜ | ⬜ | 0 |
| MIG Migración de clientes de WL | ⬜ | ⬜ | ⬜ | ⬜ | 0 |

## 3. Avance real: requisitos probados (0.0 %; citados 23.0 %)
Salida de `node scripts/avance-requisitos.mjs`. Un requisito cuenta como **probado** si una prueba lo cita y el CI del
mismo commit sale en verde: el script mide la cita y el «pasa» sale del CI. El total cuenta solo las SPEC aprobadas.

**Diferencia con lo pedido** (decide David): David pidió la medida «según `scripts/kit/manifiesto-aceptacion.mjs`».
El script **replica su criterio**: las mismas carpetas de pruebas, el mismo patrón de ID y las mismas extensiones.
No usa su salida, porque la lista «sin prueba» del manifiesto deja fuera todo ID que **alguna** línea de la SPEC marque
«pendiente», y esos ID contarían como probados. Con la salida del manifiesto daba LAB 1/23 y ACC 4/39 sin ninguna
prueba que los cite. Corregir el manifiesto es un cambio de nivel alto (`scripts/kit/`).

| Módulo | SPEC | Citados por una prueba / requisitos | % |
|---|---|---|---|
| GEN | no aprobada | 35 / 72 | — % |
| LAB | aprobada | 13 / 23 | 56.5 % |
| ACC | aprobada | 20 / 40 | 50.0 % |
| AUD | aprobada | 10 / 24 | 41.7 % |
| NOT | aprobada | 0 / 29 | 0.0 % |
| ARC | aprobada | 0 / 37 | 0.0 % |
| CLI | aprobada | 0 / 34 | 0.0 % |
| **Total (solo SPEC aprobadas)** | | **43 / 187** | **23.0 %** |

Notas:
- **Citados no es probados (P3a #23, P3b #27, P3c #32, P4 #38, P5a #57):** las 43 citas de LAB, ACC y AUD vienen de
  las pruebas contra base de `pruebas/con-base/`. Pasaron en local con el arnés aislado: 496 aprobadas y ninguna
  omitida, en el pre-push del commit 1866a69 de P5a. Entre 1866a69 y `dev` 124a7ec (el squash de #57) solo
  cambió `docs/planes/despliegue-staging.md` (#56, carril D). El CI de cada PR corre solo el job barato, que no incluye las pruebas con base (`AGENTS.md` §7). Con la regla de
  esta sección, ninguna cuenta como probada todavía. Pasarán a probadas cuando la corrida completa del CI salga en
  verde; esa corrida se lanza antes del pase de `dev` a `main`.
- **NOT, ARC y CLI:** sus SPEC las aprobó David el 2026-12-14 (#49, #48 y #47) y sus 100 requisitos entran en el
  total, sin código todavía; por eso el porcentaje de citados bajó de 49.4 % a 23.0 %. Desde este corte, el script
  toma el estado de cada SPEC de la columna «Estado» de la tabla §5 de la SPEC general, no de la línea de versión de
  cada SPEC.
- **Requisitos GEN:** la SPEC general sigue en «borrador» en su tabla de módulos, así que no entra en el total. Las
  pruebas de `pruebas/` citan 35 ID de GEN que cuentan, de las pruebas de concepto de `pruebas/poc/`, de
  `pruebas/con-base/` y de `pruebas/sin-base/` (GEN-006 no cuenta porque su fila está marcada «pendiente»).
- **Pruebas de P1 que no se cuentan:** citan GEN-015, GEN-043, GEN-130 y GEN-133, pero viven en `apps/` y `packages/`
  (GEN-150 ya cuenta, porque desde P3a también lo citan pruebas de `pruebas/`). El manifiesto (`kit.config.json`, `spec.carpetasDePruebas`) solo revisa `pruebas/`, `tests/` y
  `e2e/`, así que esas pruebas no cuentan. Agregar esas carpetas es un cambio de nivel alto que decide David.
