# Avance de LABDEN 2.0

**Cimientos 25.0 % · Ola 1a 15.0 % · Requisitos probados 0.0 %** (citados 45.3 %: pasan en local, falta el CI completo)

Corte: 2026-12-12, sobre `dev` c1101c8 (P3b fusionado en #27). Se actualiza al cerrar cada paso del plan y se reporta en cada corte de
sesión (`guardar-sesion`). Pedido por David el 2026-12-10. El estado real sale de Git y de las pruebas; este archivo
solo lo resume. Por ahora lo actualiza la sesión principal a mano. Agregar el recordatorio a la skill `guardar-sesion`
o al plan es un cambio de nivel alto (`.claude/`) que va aparte.

## 1. Plan de cimientos: 3 / 12 pasos terminados (25.0 %)
Plan: `docs/planes/cimientos-ola-1a-2026-12-10.md`. Un paso está terminado cuando está fusionado en `dev`.

| Paso | Qué | Estado |
|---|---|---|
| P0 | SPEC de LAB, ACC y AUD | ✅ terminado (#12, #13, #14, #15) |
| P1 | Esqueleto del repositorio | ✅ terminado (#16) |
| P2 | Investigación de Better Auth | ✅ terminado (#17; salida 1: autenticación propia, ADR-0008 aceptado en #20) |
| P3 | Base, permisos e instalación | 🟡 en curso: P3a (#23: migraciones 0001 a 0003) y P3b (#27: 0004 a 0008) fusionados; falta P3c (0009 y 0010). Cuenta como terminado cuando estén las tres partes |
| P4 | Capa de datos de la API | ⬜ pendiente |
| P5 | Servicio de inicio de sesión | ⬜ pendiente (sobre ADR-0008) |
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

### Ola 1a: 15.0 % (6 de 40 etapas)
| Módulo | Escrita | Aprobada | Construida | Probada | % |
|---|---|---|---|---|---|
| LAB Laboratorio | ✅ | ✅ | ⬜ | ⬜ | 50 |
| ACC Acceso | ✅ | ✅ | ⬜ | ⬜ | 50 |
| AUD Auditoría | ✅ | ✅ | ⬜ | ⬜ | 50 |
| NOT Notificaciones | ⬜ | ⬜ | ⬜ | ⬜ | 0 |
| ARC Archivos | ⬜ | ⬜ | ⬜ | ⬜ | 0 |
| CLI Clientes del laboratorio | ⬜ | ⬜ | ⬜ | ⬜ | 0 |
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

## 3. Avance real: requisitos probados (0.0 %; citados 45.3 %)
Salida de `node scripts/avance-requisitos.mjs`. Un requisito cuenta como **probado** si una prueba lo cita y el CI del
mismo commit sale en verde: el script mide la cita y el «pasa» sale del CI. El total cuenta solo las SPEC aprobadas.

**Diferencia con lo pedido** (decide David): David pidió la medida «según `scripts/kit/manifiesto-aceptacion.mjs`».
El script **replica su criterio**: las mismas carpetas de pruebas, el mismo patrón de ID y las mismas extensiones.
No usa su salida, porque la lista «sin prueba» del manifiesto deja fuera todo ID que **alguna** línea de la SPEC marque
«pendiente», y esos ID contarían como probados. Con la salida del manifiesto daba LAB 1/23 y ACC 4/39 sin ninguna
prueba que los cite. Corregir el manifiesto es un cambio de nivel alto (`scripts/kit/`).

| Módulo | SPEC | Citados por una prueba / requisitos | % |
|---|---|---|---|
| GEN | no aprobada | 27 / 71 | — % |
| LAB | aprobada | 13 / 23 | 56.5 % |
| ACC | aprobada | 18 / 39 | 46.2 % |
| AUD | aprobada | 8 / 24 | 33.3 % |
| **Total (solo SPEC aprobadas)** | | **39 / 86** | **45.3 %** |

Notas:
- **Citados no es probados (P3a #23, P3b #27):** las 39 citas de LAB, ACC y AUD vienen de las pruebas contra base de
  `pruebas/con-base/`. Pasaron en local con el arnés aislado: 334 aprobadas y ninguna omitida, en el commit 45fc981, que
  tiene el mismo árbol que `dev` 6acb15a (`7d5eaf7`); `dev` c1101c8 solo suma `docs/LESSONS.md`. El CI de cada PR corre solo el job barato, que no incluye las
  pruebas con base (`AGENTS.md` §7). Con la regla de esta sección, ninguna cuenta como probada todavía. Pasarán a
  probadas cuando la corrida completa del CI salga en verde; esa corrida se lanza antes del pase de `dev` a `main`.
- **Requisitos GEN:** la SPEC general sigue en «borrador» en su tabla de módulos, así que no entra en el total. Las
  pruebas de `pruebas/` citan 27 ID de GEN que cuentan, de las pruebas de concepto de `pruebas/poc/`, de
  `pruebas/con-base/` y de `pruebas/sin-base/` (GEN-006 no cuenta porque su fila está marcada «pendiente»).
- **Pruebas de P1 que no se cuentan:** citan GEN-015, GEN-043, GEN-130 y GEN-133, pero viven en `apps/` y `packages/`
  (GEN-150 ya cuenta, porque desde P3a también lo citan pruebas de `pruebas/`). El manifiesto (`kit.config.json`, `spec.carpetasDePruebas`) solo revisa `pruebas/`, `tests/` y
  `e2e/`, así que esas pruebas no cuentan. Agregar esas carpetas es un cambio de nivel alto que decide David.
