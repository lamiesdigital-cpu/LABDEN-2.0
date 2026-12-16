# Minado: cobranza (cuentas por cobrar y caja) en Web-LABDEN

Evidencia para que David decida. No es una SPEC aprobada ni un cambio de código. Todo lo minado está
**«por validar»**: retrata lo que Web-LABDEN (WL) hace hoy, con sus errores incluidos. Lo que va marcado
**«lectura del minero»** es interpretación mía, no algo que el código diga con todas sus letras.

## 1. Encabezado

| Repo | Rama | Commit | Fecha del commit | Fecha de lectura |
|------|------|--------|------------------|------------------|
| Web-LABDEN (WL) | `origin/main` | `4c0a32d72b3d014cb94e7417db817d6738c4ffa1` | 2026-12-03 | 2026-12-15 |

Contraste contra: `SPEC-GENERAL`, `SPEC-CLIENTES`, `SPEC-ORDENES`, `SPEC-AUDITORIA`, `SPEC-ACCESO`,
`SPEC-NOTIFICACIONES` y `SPEC-CATALOGO` del carril B (commit `93a405d`). **No existe todavía `SPEC-COBRANZA`**
(COB está «por escribir», ola 1b, `SPEC-GENERAL` §5): por eso casi todo lo minado queda «solo en el código».

Lectura solo por git (`git show`, `git grep`, `git ls-tree` sobre `origin/main`). No se ejecutó nada, no se tocó la
carpeta de trabajo de WL, no se abrió ningún `.env`, respaldo, volcado ni `ops/incidents`.

Rutas abreviadas: `api/` = `apps/api/src/`, `app/` = `apps/app/src/`, `shared/` = `packages/shared/`.

**Alcance:** lo que el dentista le paga al laboratorio: pagos, saldos, vencimientos, antigüedad de saldos, reporte
de cobrado y lo que ve el dentista. El cobro de la suscripción del propio WL (Stripe) se separó y no se minó (§4).

**Archivos leídos (completos o por tramos):**
- `api/modules/finance/`: `routes.ts` (hasta la línea 470; el resto es Stripe), `repository.ts`, `analytics.ts`,
  `types.ts`, `payment-input.logic.ts`, `payment-visibility.logic.ts`.
- `api/modules/reports/`: `routes.ts`, `repository.ts`.
- `api/services/payment-terms.ts`; `api/lib/`: `middleware.ts` (tramos), `errorHandler.ts` (tramo), `audit.ts` (tramo).
- `api/modules/orders/`: `service.ts` (tramos: sello de entrega, fecha compromiso, borrado permanente, listado),
  `repository.ts` (tramos: expresiones de saldo, totales), `order-visibility.logic.ts`, `order-access.ts` (tramo),
  `validators.ts` (búsqueda de plazo y fecha). `api/modules/notifications/notifications.service.ts` (tramo).
  `api/services/lab-export.ts` (tramo de pagos).
- `shared/src/schema.ts` (tablas de pagos, órdenes, dentista-laboratorio, bitácora), `shared/src/domain/orders/balance.ts`,
  `shared/src/domain/permissions/capabilities.ts`; migraciones `0000` (tabla de pagos), `0015`, `0022`, `0038`,
  `0042` y `0045` (encabezado).
- `app/app/lab/finanzas/page.tsx`, `app/app/lab/reportes/page.tsx` (tramo), `app/components/finance/PaymentsSection.tsx`,
  `ReceivablesTable.tsx`, `FinanceSummary.tsx` (etiquetas), `app/components/reports/CollectedReport.tsx` (tramo),
  `app/lib/reports/collected.ts`, `periods.ts`, `app/lib/hooks/useFinance.ts`, `usePayments.ts`,
  `app/lib/orders/saldoVencido.ts`, `app/app/doctor/page.tsx` (tramos).
- `apps/Chat_context/finanzas-del-laboratorio.md`, `pagos-y-plazos.md` (ayuda al usuario; solo para contrastar
  lo que WL promete con lo que hace).
- Pruebas: solo se ubicaron por nombre (y la cabecera de `saldo-invariant.spec.ts` y `routes-guard-order.spec.ts`).
  **No se ejecutó ninguna.**

**Pendiente de minar (no se leyó):**
- `api/modules/finance/` Stripe: `billingAccountSync.ts`, `invoiceRecovery*.ts`, `invoiceRow.logic.ts`,
  `revenueEventService.ts`, `subscriptionTransitions.ts`, `webhookHandlers.ts`, `webhooks.ts` (es SUS).
- `api/services/billing-grace.ts`, `billing-dunning.ts`, `latest-subscription.ts`, `app/lib/billing/paymentGrace.ts` (SUS).
- Resto de `DashboardClient.tsx` (tablero de órdenes: exportes con saldo, tarjeta «Entregadas por cobrar»), solo
  se vieron las líneas que citan saldo.
- `TopDentists.tsx`, `TrendChart.tsx`, `FinanceFilters.tsx`: solo se miraron etiquetas.
- `OrderDetailModal.tsx` (cómo se decide `canEditDueDate`), `DeliveredUnpricedForm.tsx` (precio una vez, ya en MIN-ORD-034).
- Texto de `order-history.ts` (cómo se redacta el cambio de fecha compromiso), `lab-deletion.ts`.
- Pruebas de `tests/finance/` y `tests-db/finance|reports/`: solo títulos.

## 2. Resumen de auditoría

| Resultado | Cuántos |
|-----------|---------|
| Coincide | 8 elementos de SPEC (6 reglas minadas lo llevan marcado) |
| Difiere | 5 elementos de SPEC (2 reglas minadas lo llevan marcado: 008 y 061) |
| Solo en el código | 54 reglas de las 62 (MIN-COB-WL marcadas «Solo en código», §5, incluida la 028); además el aviso de pago (NOT) |
| Solo en la SPEC | 2 (GEN-038 y AUD-035; GEN-121 queda sin verificar, §8) |
| Riesgos (aparte, §3) | 16 |

Total de reglas minadas: **62** (`MIN-COB-WL-001` a `062`). El detalle del contraste está en §7.

Lo más importante, en una línea cada uno:
1. **No existe caja ni corte de caja, ni estado de cuenta, ni pagos repartidos entre varias órdenes, ni anticipos de cliente, ni editar o anular un pago.** Solo se registra un pago a una orden y se puede borrar (solo el Administrador).
2. **Un sobrepago se acepta sin aviso y el excedente desaparece de las cifras** (solo una orden cancelada muestra «a favor»).
3. **Nada impide registrar el mismo pago dos veces** (sin llave de repetición ni restricción en la base).
4. **Las cifras de «por cobrar» no coinciden entre pantallas**: finanzas deja fuera las archivadas y el tablero las incluye; finanzas cuenta órdenes aún no entregadas.
5. **El dashboard mensual deja fuera casi todo el último día del periodo.**

## 3. Riesgos

Cada uno con archivo:línea y el caso concreto (entrada → daño). Nada de esto se corrigió ni se propone corregir aquí.

**RIE-COB-WL-01. Pago duplicado por doble envío o reintento.**
`api/modules/finance/repository.ts:60-89`; `shared/drizzle/0000_opposite_midnight.sql:184-192`; `app/components/finance/PaymentsSection.tsx:311-317`.
Entrada: la red se corta después de que el servidor guardó el pago y la persona vuelve a pulsar «Registrar pago»,
o dos pestañas lo envían a la vez. Daño: dos pagos iguales; el saldo baja el doble y el dentista recibe dos avisos.
La tabla no tiene llave de repetición ni restricción única, y la pantalla solo bloquea el botón mientras la petición
está en curso. Solo el Administrador puede deshacerlo (borrar).

**RIE-COB-WL-02. Sobrepago aceptado y excedente invisible.**
`api/modules/finance/payment-input.logic.ts:14-39`; `shared/src/domain/orders/balance.ts:38-48`; `api/modules/finance/analytics.ts:68`.
Entrada: pago de 5,000 a una orden de 3,000. Daño: el servidor lo guarda sin avisar; el saldo queda en 0 y los 2,000
sobrantes no aparecen en ninguna pantalla (el «a favor» solo se calcula para órdenes canceladas). Ese dinero ni baja
el saldo de otras órdenes ni se ve como crédito del dentista.

**RIE-COB-WL-03. Se aceptan pagos sobre cualquier orden viva, sin mirar su estado.**
`api/modules/finance/repository.ts:16-20, 60-74`.
Entrada: pago a una orden cancelada, archivada, aún no aprobada o sin importe. Daño: el pago queda en la base sin que
nadie lo vea reflejado en el saldo (la cancelada lo muestra «a favor»; la que no tiene importe muestra «—»).
Es una elección de WL (los pagos «a favor» de canceladas son decisión de David del 2026-10-08), pero también deja
registrar pagos a órdenes que no deberían cobrarse. **Lectura del minero.**

**RIE-COB-WL-04. Borrar un pago es definitivo y su rastro es «lo mejor posible».**
`api/modules/finance/routes.ts:108-121`; `api/lib/audit.ts:59-66`; `api/modules/finance/repository.ts:141-166`.
Entrada: el Administrador borra un pago. Daño: la fila desaparece de la base; lo único que queda es la bitácora, que
se escribe **después** del borrado y, si falla, WL solo lo anota en su registro técnico y sigue (`audit.ts:62-65`).
Un pago puede desaparecer sin ningún rastro. No pide motivo. Choca con GEN-122.

**RIE-COB-WL-05. Registrar un pago tampoco queda en la bitácora de forma segura.**
`api/modules/finance/routes.ts:363-381`.
Entrada: se crea el pago y falla el guardado de la bitácora. Daño: pago real sin registro de quién lo capturó
(la tabla de pagos no guarda quién lo registró; §9). Choca con GEN-120 y GEN-122.

**RIE-COB-WL-06. Los pagos no guardan el laboratorio ni quién los capturó.**
`shared/src/schema.ts:578-589`; `api/services/lab-export.ts:36, 158-172`.
Daño: el aislamiento entre laboratorios depende de cruzar siempre con la orden; basta una consulta nueva que se
olvide del cruce para mezclar laboratorios. Choca con GEN-101. La seguridad por filas de la base (`0042`) solo cierra
el acceso a roles externos; no separa laboratorios (no vi política por laboratorio).

**RIE-COB-WL-07. Importes en números de coma flotante en pantalla y exportes.**
`app/components/finance/PaymentsSection.tsx:82-85`; `app/components/finance/ReceivablesTable.tsx:59-69`;
`api/modules/finance/analytics.ts:311-323`; `app/app/doctor/page.tsx:229-233`; `shared/src/domain/orders/balance.ts:28-42`;
`api/modules/finance/repository.ts:80`.
Entrada: sumar decenas de pagos o saldos en el navegador. Daño: diferencias de centavos entre la pantalla, los exportes
(PDF y Excel) y la base. El pago viaja como número y se convierte a texto antes de guardar. La base sí usa decimales
exactos y el reporte «Cobrado» suma en SQL y viaja como texto (`reports/repository.ts:129`): ese sí es exacto.
Choca con GEN-140.

**RIE-COB-WL-08. El dashboard deja fuera casi todo el último día del periodo.**
`api/modules/finance/analytics.ts:59-60, 108-109, 220-221, 368-369`.
Entrada: periodo 1 al 31 del mes (el valor por omisión de la pantalla, `app/app/lab/finanzas/page.tsx:26-29`).
Daño: la condición es «creada hasta el 31 a las 00:00», así que las órdenes creadas el día 31 no cuentan en Ingresos,
Por cobrar, Ticket promedio ni Top dentistas. Además la fecha de creación se compara tal cual está en la base (sin
convertir a la zona del laboratorio). **Lectura del minero** sobre el tipo exacto de `created_at` (sin zona, `schema.ts:349`).

**RIE-COB-WL-09. Dos definiciones de «por cobrar» que no cuadran.**
`api/modules/finance/analytics.ts:57-62, 102-107` contra `api/modules/orders/repository.ts:92-122, 597-643`.
Daño: la cartera de finanzas excluye las archivadas y cuenta órdenes en cualquier estado no cancelado (incluso en
producción); el pie del tablero incluye las archivadas, y la tarjeta «Entregadas por cobrar» cuenta solo entregadas.
Tres cifras de «lo que me deben» para la misma situación. Archivar una orden con adeudo la saca de cuentas por cobrar
(ya anotado como RIE-07 y D-ORD-21 del minado de órdenes).

**RIE-COB-WL-10. Una orden sin fecha de vencimiento nunca vence.**
`api/modules/finance/analytics.ts:117-119`; `app/lib/orders/saldoVencido.ts:12`; `app/components/finance/PaymentsSection.tsx:203-205`.
Entrada: el laboratorio pulsa «Quitar» en la fecha, o la orden se entregó por un camino que no la selló.
Daño: la orden cae siempre en «Corriente» aunque debe desde hace meses. Cualquier laboratorio con muchas órdenes sin
fecha ve una antigüedad de saldos engañosa.

**RIE-COB-WL-11. Corregir un error de captura de un pago solo lo puede hacer el Administrador.**
`shared/src/domain/permissions/capabilities.ts:39`; `api/modules/finance/routes.ts:94`.
No hay forma de editar un pago (no existe ruta; `repository.ts:124-139` lo hacía pero nadie lo llama).
Contabilidad, que registra pagos, no puede corregir su propia captura. No es un hueco de seguridad sino operativo.
El comentario de la ruta y la prueba de orden dicen «Admin o Gerente (manage_team)»: es texto viejo; la capacidad real
es solo del Administrador.

**RIE-COB-WL-12. Datos de entrada sin validar en la ruta.**
`api/modules/finance/routes.ts:355-372, 232-299, 320-321`; `api/lib/errorHandler.ts:47-53`.
Entradas: método de pago distinto de efectivo/transferencia/tarjeta; notas de tamaño enorme; fechas `from`, `to`,
`asOf` que no son fecha; `limit` no numérico. Daño: la base rechaza y la persona recibe un 500
(«No fue posible obtener los datos financieros») en lugar de un 400 con el motivo. Las notas no tienen largo máximo.
El reporte «Cobrado» sí valida todo (`reports/routes.ts:27-56`).

**RIE-COB-WL-13. Con suscripción cancelada o vencida, borrar un pago sigue funcionando.**
`api/modules/finance/routes.ts:94` frente a `routes.ts:172-177`.
La ruta de borrado se registra antes del candado de suscripción, así que ese candado no le aplica (sí le aplican el de
«solo lectura» y el modo fantasma, línea 94). Las lecturas de pagos de una orden tampoco lo llevan. **Lectura del
minero** sobre el orden de registro; la prueba `routes-guard-order.spec.ts` confirma que esa ruta está antes del candado
de permisos.

**RIE-COB-WL-14. El laboratorio de las rutas viejas de finanzas puede venir de la URL (solo superadmin).**
`api/modules/finance/routes.ts:204-218, 244, 268, 287, 318`.
Para el superadmin el laboratorio se toma de `?laboratoryId=`. Un usuario de laboratorio siempre usa el de su token.
El reporte «Cobrado» ya quitó esa vía (`reports/routes.ts:8-11`). Contradice la regla «nunca de la URL» (`AGENTS.md` §4).

**RIE-COB-WL-15. Registro técnico con posibles datos personales.**
`api/lib/errorHandler.ts:27-33`; `api/modules/finance/routes.ts:84-87`.
Cada error de finanzas se escribe con el mensaje completo y la traza. Según la versión de la biblioteca de base
(drizzle `^0.45.4`, `api/package.json:32`), el mensaje de un error de consulta puede traer el texto de la consulta con
sus valores (monto, notas, identificadores). Las notas son texto libre y podrían llevar el nombre del paciente.
**Duda: no se verificó el contenido real del mensaje.**

**RIE-COB-WL-16. Lista de dentistas del dashboard cortada en 200.**
`app/app/lab/finanzas/page.tsx:52-58`.
Un laboratorio con más de 200 dentistas no puede filtrar por los demás en el dashboard. (El reporte «Cobrado» ya lo
resolvió con su propia lista: `reports/repository.ts:171-192`.)

## 4. Pertenece a otros módulos o a la ola 2

| Qué | Dónde está en WL | Módulo de 2.0 |
|-----|------------------|---------------|
| Suscripción, planes, portal de Stripe, pantalla de pago del servicio | `api/modules/finance/routes.ts:42-88, 417-558` (`/access`, `/portal`, `/plans`, `/checkout`) | SUS |
| Cobro fallido, gracia, aviso de adeudo del servicio | `billing-dunning.ts`, `billing-grace.ts`, `invoiceRecovery*.ts`, `invoiceRow.logic.ts`, `app/lib/billing/paymentGrace.ts` | SUS |
| Webhooks de Stripe, transiciones de suscripción, ingresos de la plataforma | `finance/webhooks.ts`, `webhookHandlers.ts`, `subscriptionTransitions.ts`, `revenueEventService.ts`, `billingAccountSync.ts`; `app/app/admin/revenue/` | SUS / ADM |
| Candado de suscripción sobre las rutas de finanzas | `api/lib/middleware.ts:422-472` (`subscriptionAccessMiddleware`) | SUS (cómo afecta a COB: dato por decidir) |
| Reportes e indicadores (más allá de «Cobrado») | `app/app/lab/reportes/page.tsx:20-22`: hoy solo hay «Cobrado» | REP, ola 1b |
| Facturación electrónica (CFDI) | No existe en WL; la exportación usa la palabra «facturación» para la suscripción | FAC, pendiente de David |
| Cobro en ruta, entrega con cobro | No existe en WL (ninguna ruta de pagos del repartidor) | LOG, ola 2 |
| Cuentas por pagar, nómina, costos | No existe en esta carpeta | PAG, ola 2 |
| Importe de la orden, descuentos, urgencia, precio manual (`finalValue`, `totalAmount`) | `api/modules/orders/`, `shared/src/domain/orders/` | ORD / CAT |
| Plazo por cliente (captura) | `doctor_laboratories.net_days`, sin forma de escribirse | CLI-060, ola 1b |

## 5. Lo que WL hace (todo «por validar»)

Etiquetas: **Coincide** (con SPEC aprobada), **Difiere**, **Solo en código**. Dónde se hace cumplir: archivo:línea.
Las pruebas se citan por nombre; no se ejecutaron.

### 5.1 Saldo: cuánto debe una orden y un cliente

**MIN-COB-WL-001 (invariante) · Solo en código** Lo que debe una orden = su importe menos la suma de sus pagos con
fecha, y nunca menos de cero.
- Entidades: orden, pago. · `api/modules/finance/analytics.ts:68, 122`; `orders/repository.ts:98, 107, 122`;
  `shared/src/domain/orders/balance.ts:38-42` · `tests/finance/saldo-invariant.spec.ts`, `analytics-sql.spec.ts` · por validar.

**MIN-COB-WL-002 (invariante) · Solo en código** Solo cuentan los pagos con fecha de pago. Un pago sin fecha no
suma en ningún saldo.
- `analytics.ts:52, 98`; `orders/repository.ts:98, 107`; `payment-input.logic.ts:5-8` (por eso la fecha es obligatoria
  al crear) · por validar.

**MIN-COB-WL-003 (invariante) · Solo en código** El saldo se limita a cero **por orden** antes de sumar: lo que se
pagó de más en una orden no baja la deuda de otras.
- `analytics.ts:37-40, 68`; `orders/repository.ts:92-98` · `saldo-invariant.spec.ts` (regla R1) · por validar.

**MIN-COB-WL-004 (invariante) · Coincide (ORD-053; el destino de lo pagado es de COB)** Una orden cancelada conserva
su importe pero no suma en saldos, cuentas por cobrar ni ingresos. Lo pagado de una cancelada queda «a favor del
dentista», sin aplicarse solo a otra orden.
- `analytics.ts:21-30, 58, 105`; `balance.ts:1-15, 38-48`; `orders/repository.ts:83-90` · `tests-db/finance/cancelled-balance.spec.ts`
  · decisión de David 2026-10-08 · por validar.

**MIN-COB-WL-005 (invariante) · Solo en código** Una orden sin importe, o con importe 0, no tiene saldo ni entra a
las cuentas por cobrar; la pantalla muestra «—» (el dentista lee «Por cotizar»), no «$0».
- `analytics.ts:61-62, 106-107`; `PaymentsSection.tsx:91-95, 165-173` · por validar.

**MIN-COB-WL-006 (invariante) · Solo en código** El «a favor» solo existe para órdenes canceladas. En una orden
activa, lo pagado de más no se muestra en ninguna parte.
- `balance.ts:44-48` · por validar. Ver RIE-COB-WL-02.

**MIN-COB-WL-007 (requisito) · Solo en código** CUANDO se consulta la cartera ENTONCES el saldo de un cliente es la
suma de los saldos de sus órdenes abiertas (cada una topada en 0), agrupado por dentista; las órdenes sin dentista se
agrupan como «Sin asignar».
- Escenario: un dentista con tres órdenes abiertas aparece en una fila con la suma. Sin dentista → «Sin asignar».
- `analytics.ts:124-139, 142` · por validar.

**MIN-COB-WL-008 (invariante) · Difiere (ORD-125, ORD-126, D-ORD-21)** Las órdenes archivadas no entran en finanzas
(resumen, tendencia, cartera, top). Las eliminadas con borrado lógico tampoco entran en ninguna cifra de saldo.
- `analytics.ts:57-59, 103-104, 143-147, 270-271, 363-364`. En cambio el pie del tablero sí incluye archivadas:
  `orders/repository.ts:582, 597-643` · por validar. Ver RIE-COB-WL-09.

**MIN-COB-WL-009 (requisito) · Solo en código** CUANDO se calcula la cartera por cobrar ENTONCES entran todas las
órdenes no canceladas con importe mayor a 0 y saldo mayor a 0, en cualquier estado (también las que aún están en
producción). La tarjeta «Entregadas por cobrar» del tablero usa otra definición: solo entregadas.
- `analytics.ts:102-107, 122`; `orders/repository.ts:113-116` · por validar.

### 5.2 Registro de pagos

**MIN-COB-WL-010 (requisito) · Solo en código** CUANDO se registra un pago ENTONCES se piden: orden, monto, fecha del
pago, y opcionalmente método y nota; el servidor responde 201 con el pago guardado.
- Escenario: orden + monto 500 + fecha de hoy + «transferencia» → pago guardado.
- `routes.ts:345-395`; `payment-input.logic.ts:14-39` · `tests/finance/payment-input.logic.spec.ts` · por validar.

**MIN-COB-WL-011 (requisito) · Solo en código** CUANDO el monto no es un número finito mayor a 0 ENTONCES se rechaza
con 400 («amount debe ser un número mayor a 0»). Cero y negativos incluidos.
- `payment-input.logic.ts:18-27` (el comentario dice que un pago negativo «infla el saldo») · por validar.

**MIN-COB-WL-012 (requisito) · Solo en código** CUANDO falta la fecha del pago o no es una fecha válida ENTONCES se
rechaza con 400. La fecha es obligatoria a propósito. No se rechazan fechas futuras ni muy antiguas.
- `payment-input.logic.ts:29-36` · por validar.

**MIN-COB-WL-013 (invariante) · Solo en código** La fecha del pago es el día elegido en la pantalla, guardado a
medianoche (un comentario del reporte afirma que así están todos los pagos guardados; no se verificó). Es una fecha-calendario,
no un instante.
- `reports/repository.ts:16-21`; `PaymentsSection.tsx:74, 285-292` · por validar.

**MIN-COB-WL-014 (requisito) · Solo en código** Las formas de pago son tres: efectivo, transferencia y tarjeta; el
método es opcional (un pago puede quedar «sin método»). La ruta no valida el valor: lo rechaza la base.
- `schema.ts:67-71`; `repository.ts:24-30, 82`; `routes.ts:356`; `app/lib/reports/collected.ts:24-26`
  · por validar. Ver RIE-COB-WL-12.

**MIN-COB-WL-015 (requisito) · Solo en código** La referencia del pago (folio, número de transferencia) es la «nota»:
texto libre, opcional, **interno del laboratorio**, sin largo máximo ni formato.
- `repository.ts:83`; `PaymentsSection.tsx:294-303` · por validar.

**MIN-COB-WL-016 (invariante) · Solo en código** Cada pago pertenece a una sola orden. No existe un pago que se
reparta entre varias órdenes ni un pago a cuenta del cliente: quien paga varias órdenes con un solo depósito debe
registrar un pago por orden.
- `schema.ts:578-589` (una sola orden por pago); `routes.ts:358-372` · lectura del minero: la ausencia de una ruta de
  reparto se concluye de no haber encontrado ninguna · por validar.

**MIN-COB-WL-017 (requisito) · Solo en código** CUANDO una orden recibe varios pagos (abonos) ENTONCES todos se
guardan y se muestran, del más reciente al más antiguo; el saldo se recalcula con la suma. No hay tope ni aviso si
superan el importe.
- `repository.ts:91-104`; `PaymentsSection.tsx:211-253` · por validar. Ver RIE-COB-WL-02.

**MIN-COB-WL-018 (invariante) · Solo en código** No hay anticipos a nivel del cliente. Lo más cercano es pagar una
orden aún sin importe o no entregada (el pago se guarda, el saldo se muestra «—» o se descuenta cuando haya importe),
o el «a favor» de una orden cancelada.
- `repository.ts:60-89` (sin condición de estado) · lectura del minero · por validar. Ver RIE-COB-WL-03.

**MIN-COB-WL-019 (requisito) · Coincide (GEN-004, ORD-102; falta la prueba con base real de GEN-104)** CUANDO se registra, consulta o borra un pago de una orden que no
es del laboratorio de quien lo pide, o que ya fue eliminada ENTONCES la respuesta es 404 «Orden no encontrada», igual
que si no existiera.
- `repository.ts:16-22, 45-58, 73-74, 148-158`; `routes.ts:108-111` · `tests-db/reports/collected.spec.ts`
  (aislamiento, del reporte) · por validar.

**MIN-COB-WL-020 (requisito) · Solo en código** CUANDO se registra un pago y se borra la orden a la vez ENTONCES uno
espera al otro: o el pago entra y la orden se conserva con borrado lógico, o la orden se borra primero y el pago recibe
404. Nunca queda un pago huérfano.
- `repository.ts:64-75, 141-158`; `orders/service.ts:1561-1566` · por validar.

**MIN-COB-WL-021 (requisito) · Solo en código** CUANDO se registra un pago ENTONCES quién puede es: Administrador,
Contabilidad, y el Gerente **solo si además tiene «Ver finanzas»** (se exige registrar y ver saldos juntos). «Ver
finanzas» solo lee. Recepción ve saldos pero no registra. El dentista recibe 403.
- `routes.ts:164, 345`; `capabilities.ts:44-62` · `tests/finance/payments-permission.spec.ts` (cinco casos) · por validar.

**MIN-COB-WL-022 (requisito) · Solo en código** CUANDO el servidor está en modo solo lectura (laboratorio sin
suscripción, modo fantasma del superadmin) ENTONCES no se registran pagos (403 o 402).
- `routes.ts:169, 176`; `middleware.ts:212-253, 422-472` · por validar. Lectura del minero: un superadmin sin laboratorio
  elegido tampoco puede (400 «Usuario sin laboratorio asignado», `routes.ts:213-215`), aunque la prueba dice que «supera
  autorización».

### 5.3 Corregir, borrar o cancelar pagos

**MIN-COB-WL-023 (invariante) · Solo en código** Un pago registrado no se edita. Existe una función para confirmar la
fecha (`markAsPaid`) pero ninguna ruta la usa.
- `repository.ts:124-139`; `payment-input.logic.ts:5-8` · por validar.

**MIN-COB-WL-024 (requisito) · Solo en código** CUANDO el Administrador borra un pago ENTONCES la fila se elimina de
verdad (no se marca), responde `success`, y la bitácora guarda cómo era (orden, monto, método, fecha; **sin la nota**).
Pide confirmación en pantalla («No se puede deshacer»), no pide motivo.
- `routes.ts:94-127`; `repository.ts:141-166`; `payment-visibility.logic.ts:14-26`; `PaymentsSection.tsx:233-249`
  · `tests/finance/payment-audit.spec.ts` (foto sin notas) · por validar. Ver RIE-COB-WL-04.

**MIN-COB-WL-025 (requisito) · Solo en código** CUANDO alguien que no es Administrador intenta borrar un pago ENTONCES
recibe 403 por permiso (el botón tampoco aparece). La capacidad es solo de `lab_admin`.
- `capabilities.ts:39`; `routes.ts:94, 98-100`; `PaymentsSection.tsx:47-49` · por validar.

**MIN-COB-WL-026 (invariante) · Solo en código** No existe anular, devolver ni reembolsar un pago, ni cancelar un
pago «pendiente». Corregir = borrar y volver a registrar.
- No se encontró ruta ni tabla · lectura del minero · por validar.

**MIN-COB-WL-027 (requisito) · Solo en código** CUANDO se borra la última orden con pagos de forma permanente ENTONCES
la orden no se borra: se oculta con borrado lógico y sus pagos siguen contando en «Cobrado». Una orden sin pagos sí se
borra de verdad.
- `orders/service.ts:1561-1606`; `repository.ts:12-15` (ya minado como MIN-ORD-048) · por validar.

### 5.4 Plazo de pago y fecha de vencimiento

**MIN-COB-WL-028 (invariante) · Solo en el código; la SPEC lo deja a COB (CLI-060, D-CLI-16)** Los días de crédito se resuelven en este orden: plazo de la
orden, plazo del cliente con el laboratorio, plazo del laboratorio, y 30 si no hay ninguno. El valor 0 se respeta
(vence el mismo día). Los 30 días son un valor de fábrica que nadie confirmó (D-CLI-16): no es regla de 2.0.
- `api/services/payment-terms.ts:8, 23-28`; `orders/service.ts:1943-1958` · `tests/orders/payment-terms.spec.ts`
  · por validar. (Ya en MIN-CLI-037.)

**MIN-COB-WL-029 (requisito) · Coincide solo en el sellado único de la entrega (ORD-046); el vencimiento es de COB, sin regla todavía (ORD-121)** CUANDO la orden pasa por primera vez a
Entregada y no tiene fecha de vencimiento ENTONCES se guarda la fecha de entrega y el vencimiento = día de entrega en
la zona horaria del laboratorio + los días de crédito. Si ya tenía fecha de vencimiento, esa se respeta y solo se
sella la entrega.
- Escenario: entregada el 10 con 15 días → vence el 25.
- `payment-terms.ts:41-46`; `orders/service.ts:1943-1958` (líneas 1947-1948: una sola vez, respeta la fecha previa)
  · por validar. (Ya en MIN-ORD-019.)

**MIN-COB-WL-030 (requisito) · Solo en código** CUANDO el laboratorio cambia, fija o quita la fecha de vencimiento
(«Pagar saldo antes del…») ENTONCES queda lo que escriba, también en una orden Entregada. Pueden hacerlo quien tiene
«cambiar fecha compromiso» (Administrador, Contabilidad) o quien puede fijar precios (Gerente).
- `capabilities.ts:33, 49, 61`; `orders/routes.ts:398`; `orders/service.ts:961, 1002-1029, 1099-1102`;
  `PaymentsSection.tsx:175-208`. El dentista no puede (`service.ts:1102` solo laboratorio) · por validar.

**MIN-COB-WL-031 (requisito) · Solo en código** CUANDO se cambia el plazo en días de una orden ENTONCES solo lo acepta
quien fija precios, entero de 0 en adelante sin máximo. No recalcula una fecha ya puesta: solo sirve para el cálculo
de la primera entrega.
- `orders/validators.ts:131`; `service.ts:1100, 1948-1952` · lectura del minero · por validar.

**MIN-COB-WL-032 (invariante) · Solo en código** El plazo del cliente con el laboratorio y el del laboratorio no se
pueden escribir desde ninguna pantalla ni ruta; en la práctica rige el de la orden o los 30 días.
- `shared/src/schema.ts:255, 132`; MIN-CLI-037 / X-02 · por validar.

**MIN-COB-WL-033 (requisito) · Solo en código** CUANDO una orden ya entregada antes del cambio de WL no tenía fecha
ENTONCES la migración le puso fecha de creación + 30 días (solo a entregadas). Las demás quedan sin fecha.
- `shared/drizzle/0015_rfc005_payment_due_date_net_days.sql:8-12` (el comentario dice que la fecha de entrega
  «nunca se guardaba» antes de ese momento); `0022:1-2` (la fecha se volvió «fecha sin hora») · por validar.

**MIN-COB-WL-034 (invariante) · Solo en código** Una orden sin fecha de vencimiento no vence nunca.
- `analytics.ts:117-119`; `saldoVencido.ts:12` · por validar. Ver RIE-COB-WL-10.

### 5.5 Vencidas y antigüedad de saldos

**MIN-COB-WL-035 (requisito) · Solo en código** CUANDO se pide la cartera ENTONCES cada saldo abierto se clasifica
por días de atraso = fecha de corte menos fecha de vencimiento (mínimo 0): Corriente (0), 1-30, 31-60, 61-90 y más
de 90, por dentista y en total.
- `analytics.ts:113-139` · por validar.

**MIN-COB-WL-036 (requisito) · Solo en código** CUANDO no se indica fecha de corte ENTONCES es «hoy» en la zona
horaria del laboratorio (por omisión, Ciudad de México). Si se indica, vale cualquier texto que la base entienda como
fecha (incluso futura).
- `analytics.ts:298-339`; `ReceivablesTable.tsx:157-170` (el campo se limita a hoy) · por validar.

**MIN-COB-WL-037 (invariante) · Solo en código** La fecha de corte solo mueve los días de atraso. Los pagos hechos
después de esa fecha **también** se descuentan: no es una foto del saldo de aquel día.
- `analytics.ts:98, 119` (el pagado no se limita por fecha) · lectura del minero · por validar.

**MIN-COB-WL-038 (requisito) · Solo en código** CUANDO se filtra la cartera por «Al día / Entregados / Vencidos»
ENTONCES se queda con los dentistas cuyo **mayor atraso** es 0 / entre 1 y 30 / más de 30 días. El filtro es por
dentista, no por orden, y las etiquetas («Entregados») no dicen lo que hace.
- `analytics.ts:165-167`; `ReceivablesTable.tsx:192-228` · lectura del minero · por validar.

**MIN-COB-WL-039 (requisito) · Solo en código** CUANDO el dentista o el laboratorio ve un saldo vencido ENTONCES es
vencido si hay saldo y la fecha de vencimiento es anterior a hoy (en la zona del laboratorio): vence al día
siguiente de la fecha.
- `saldoVencido.ts:7-15`; `app/app/doctor/page.tsx:59-62`; `DashboardClient.tsx:93` · por validar.

**MIN-COB-WL-040 (requisito) · Solo en código** CUANDO se ve la cartera ENTONCES la pantalla no usa el rango del
dashboard (muestra toda la deuda abierta, sin importar el mes de creación), aunque el servidor acepta desde/hasta por
fecha de creación.
- `ReceivablesTable.tsx:47-55`; `analytics.ts:108-109` · por validar.

**MIN-COB-WL-041 (requisito) · Solo en código** CUANDO se exporta la cartera ENTONCES se arma en el navegador (PDF y
Excel) con las mismas columnas y una fila de total; el botón «Ver detalle» lleva al tablero de órdenes filtrado por
ese dentista.
- `ReceivablesTable.tsx:71-140, 305-312` · por validar. Ver RIE-COB-WL-07.

**MIN-COB-WL-042 (invariante) · Solo en código** WL no manda recordatorios de adeudo ni de vencimiento al dentista,
no cobra intereses o recargos, no bloquea órdenes nuevas por deber y no tiene límite de crédito.
- Búsqueda sin resultados en `api/src` de recordatorios o cobro automático; confirma CLI-061 · lectura del minero.

### 5.6 Resumen del dashboard

**MIN-COB-WL-043 (requisito) · Solo en código** CUANDO se abre el dashboard financiero ENTONCES muestra, para un
periodo elegido (mes actual por omisión) y un dentista opcional: **Ingresos** (suma de importes de las órdenes
creadas en el periodo, no de lo cobrado), **Por cobrar** (saldo de esas mismas órdenes), **Ticket promedio** (promedio
del importe) y **Crecimiento** (ingresos contra el periodo anterior de igual duración, a un decimal; 0 si el anterior
fue 0).
- `analytics.ts:41-72, 178-248`; `FinanceSummary.tsx:103-121` · por validar. Ver RIE-COB-WL-08.

**MIN-COB-WL-044 (requisito) · Solo en código** CUANDO se ve la tendencia ENTONCES son los importes por mes de
creación de los últimos 6 o 12 meses (cualquier otro valor da 12); los meses sin órdenes salen en 0.
- `routes.ts:265-266`; `analytics.ts:253-293` (usa la fecha del servidor, no la zona del laboratorio) · por validar.

**MIN-COB-WL-045 (requisito) · Solo en código** CUANDO se pide el Top de dentistas ENTONCES se ordena por importe
facturado (órdenes no canceladas, no archivadas), con número de órdenes y ticket promedio; por omisión 5.
- `analytics.ts:344-393`; `routes.ts:310-339` · por validar.

### 5.7 Estado de cuenta y caja

**MIN-COB-WL-046 (invariante) · Solo en código** No existe estado de cuenta del cliente (movimientos con saldo
corrido, cargos y abonos por fecha), ni para el laboratorio ni para el dentista. Lo más parecido: la cartera por
dentista y el tablero de órdenes filtrado por dentista, con columnas de importe, saldo y «a favor».
- Búsqueda sin resultados de «estado de cuenta» en `api/src` y `app/src` · lectura del minero · por validar.

**MIN-COB-WL-047 (invariante) · Solo en código** No existe caja, apertura, cierre ni corte de caja, ni arqueo por
método de pago. Lo más cercano es el reporte «Cobrado» (§5.8).
- Búsqueda sin resultados de «corte de caja» o «caja» · lectura del minero · por validar.

### 5.8 Reporte «Cobrado»

**MIN-COB-WL-048 (requisito) · Solo en código** CUANDO se pide el reporte «Cobrado» ENTONCES se piden `from` y `to`
(AAAA-MM-DD, fecha real, `from` no posterior a `to`, máximo 366 días contados con ambos extremos) y opcionalmente
dentista y método; se devuelven los pagos del periodo, **inclusivo por día del pago**, con totales.
- `reports/routes.ts:27-56, 80-93`; `reports/repository.ts:77-85` · `tests/reports/collected-route.spec.ts`,
  `tests-db/reports/collected.spec.ts` · por validar.

**MIN-COB-WL-049 (invariante) · Solo en código** «Cobrado» cuenta solo pagos con fecha de pago, **sin tope por orden**,
e **incluye** pagos de órdenes canceladas, archivadas y eliminadas (es dinero recibido). Cada fila lleva el estado de
la orden y si está archivada o eliminada («Orden #N (eliminada)»).
- `reports/repository.ts:70-90, 91-112`; `collected.ts:28-42` · por validar.

**MIN-COB-WL-050 (requisito) · Solo en código** CUANDO se arma el reporte ENTONCES lleva: fecha del pago, orden con su
folio, dentista (o «Sin asignar»), método (o «Sin método»), estado de la orden y monto; y totales: general, por
método y por dentista (de mayor a menor), todo de la misma consulta (una sola foto de los datos).
- `reports/repository.ts:91-166, 194-220` · por validar.

**MIN-COB-WL-051 (invariante) · Solo en código** Los montos del reporte se suman en la base con decimales exactos y
viajan como texto; el navegador solo los convierte para mostrar o para la celda de Excel.
- `reports/repository.ts:14, 129`; `collected.ts:44-49` · por validar. (La conversión final sí es de coma flotante.)

**MIN-COB-WL-052 (requisito) · Solo en código** CUANDO se elige el filtro de dentista ENTONCES la lista incluye a
los dentistas del laboratorio, a los asociados, a los que tienen órdenes históricas aunque estén de baja, y «Sin
asignar» si hay pagos de órdenes sin dentista.
- `reports/repository.ts:171-192` · `tests-db/reports/collected.spec.ts` (directorio, «Sin asignar») · por validar.

**MIN-COB-WL-053 (requisito) · Solo en código** CUANDO se abre la pantalla ENTONCES está vacía hasta pulsar «Buscar»;
periodos rápidos: este mes, mes anterior (en la zona del laboratorio) o rango libre; exporta PDF y Excel tal como se ve.
- `app/app/lab/reportes/page.tsx`; `app/lib/reports/periods.ts`; `CollectedReport.tsx:84-114, 182, 219` · por validar.

**MIN-COB-WL-054 (requisito) · Solo en código** CUANDO alguien pide un reporte ENTONCES necesita ver saldos (Administrador,
Ver finanzas, Contabilidad, Recepción, Recepción y aprobación); solo personal del laboratorio (el dentista recibe 403);
el laboratorio sale del token, nunca de la URL.
- `reports/routes.ts:8-11, 60-65, 68-93` · `tests-db/reports/collected.spec.ts` (aislamiento, 403) · por validar.

### 5.9 Qué ve el dentista

**MIN-COB-WL-055 (requisito) · Coincide (GEN-022)** CUANDO el dentista abre una de sus órdenes ENTONCES ve la lista de
pagos (monto, fecha, método, registrado) **sin la nota interna**. Una orden de otro dentista o laboratorio responde 404.
- `routes.ts:135-160`; `payment-visibility.logic.ts:8-12` · `tests/finance/payment-visibility.logic.spec.ts` · por validar.

**MIN-COB-WL-056 (requisito) · Solo en código** CUANDO el dentista ve su lista de órdenes ENTONCES ve por orden:
importe, saldo, «a tu favor» (solo canceladas) y «saldo vencido» en rojo; en el pie, el monto, el saldo y lo vencido
de las órdenes visibles no archivadas ni canceladas. Las órdenes sin importe muestran «Por cotizar».
- `app/app/doctor/page.tsx:57-62, 229-233, 505-515, 575-593`; `orders/order-visibility.logic.ts:94-117` · por validar.

**MIN-COB-WL-057 (invariante) · Solo en código** El dentista no registra ni borra pagos, no ve la cartera de otros ni
tiene estado de cuenta, y no tiene forma de pagar dentro de WL (no hay pasarela para dentistas; Stripe es solo de la
suscripción del laboratorio).
- `routes.ts:164` (el dentista no pasa el candado de saldos) · lectura del minero · por validar.

**MIN-COB-WL-058 (requisito) · Solo en código** CUANDO se registra un pago ENTONCES se avisa al dentista de la orden
dentro de la aplicación («Pago registrado… $monto en la orden #N»). No hay correo. No se duplica nunca (dos abonos =
dos avisos). No se avisa si quien registra es el propio dentista, ni si la orden no tiene dentista. Un fallo del aviso
no deshace el pago.
- `routes.ts:383-388`; `notifications.service.ts:171-200`; `schema.ts:64`; `0038:1` · por validar.

### 5.10 Permisos, bitácora, dinero y datos

**MIN-COB-WL-059 (invariante) · Coincide (GEN-017)** El dinero tiene permisos separados: ver importes (`orders.view_prices`),
ver saldos y pagos (`finance.balances`), ver el dashboard y reportes (`finance.view`), registrar pagos, borrar pagos
(solo Administrador) y cambiar la fecha compromiso. Quien no ve importes recibe los montos en nulo, y quien no ve saldos
recibe pagado, plazo y vencimiento en nulo (nulo, no cero).
- `capabilities.ts:14-62`; `order-visibility.logic.ts:41-77, 86-92`; `orders/service.ts:411, 441`
  · `role-matrix.spec.ts` (por nombre, en `tests-db/roles/`) · por validar.

| Rol de WL | Ve saldos | Dashboard y reportes | Registra pagos | Borra pagos | Cambia fecha de pago |
|-----------|-----------|----------------------|----------------|-------------|----------------------|
| Administrador | sí | sí | sí | **sí** | sí |
| Gerente | no (necesita Ver finanzas) | no | solo con Ver finanzas | no | sí (por precios) |
| Ver finanzas | sí | sí | no | no | no |
| Contabilidad | sí | sí | sí | no | sí |
| Recepción / Recepción y aprobación | sí | no (el reporte «Cobrado» sí) | no | no | no |
| Producción | no | no | no | no | no |
| Dentista | solo lo suyo | no | no | no | no |

(Lectura del minero sobre la tabla, a partir de `capabilities.ts:40-62`; el reporte «Cobrado» pide `finance.balances`,
no `finance.view`.)

**MIN-COB-WL-060 (requisito) · Coincide (GEN-120)** CUANDO se registra o se borra un pago ENTONCES queda en la
bitácora la acción (`payment.create`, `payment.delete`), quién, cuándo, el laboratorio, IP y la «foto» (orden, monto,
método, fecha; sin nota). Se escribe en una operación aparte y su falla no frena el pago.
- `routes.ts:114-121, 374-381`; `audit.ts:59-66` · `payment-audit.spec.ts` · por validar. **El «falla no frena»
  difiere de GEN-122** (ver §7).

**MIN-COB-WL-061 (invariante) · Difiere (GEN-140)** El importe de un pago se guarda con 12 dígitos y 2 decimales; el
de una orden, con 10 dígitos y 2 decimales (tope de unos 99.9 millones). Moneda única, pesos mexicanos, sin columna de
moneda (la pantalla fija «MXN»). El pago llega como número y se convierte a texto antes de guardar; la base redondea a
2 decimales. No hay regla propia de redondeo en pagos.
- `schema.ts:319, 581`; `repository.ts:80`; `ReceivablesTable.tsx:23-28` · lectura del minero sobre el redondeo de
  la base (por comportamiento estándar del tipo, no verificado en WL) · por validar.

**MIN-COB-WL-062 (invariante) · Solo en código** El importe de lo que se debe lo decide el servidor: la ruta de pagos
no recibe saldos, y los saldos se recalculan en cada consulta (no hay columna de saldo). El navegador solo manda
orden, monto, fecha, método y nota.
- `routes.ts:355-372`; no hay columna `paid_amount` en `schema.ts:291-350` · por validar.

## 6. Lo que WL ofrece hoy (a decidir si se migra)

Lectura del minero (lo que WL ofrece y la ayuda del producto dice a los usuarios; no hay datos de uso aquí):
- Registrar abonos parciales por orden con método y nota, con la fecha que elija quien captura (MIN-COB-WL-010 a 017).
- Ver el saldo por orden y por dentista; la antigüedad en cinco columnas, con fecha de corte, filtro y PDF/Excel
  (035 a 041), «lista de llamadas de cobranza priorizada» (así lo llama su ayuda).
- El reporte «Cobrado» por periodo, dentista y método, con exportes (048 a 054).
- «A favor del dentista» en órdenes canceladas (004).
- Fecha compromiso editable a mano, aun en órdenes entregadas (030).
- El dentista ve sus pagos, saldo y vencido, sin notas (055, 056) y recibe aviso de cada pago (058).
- Pagos de órdenes eliminadas siguen contando como cobrado (049, 027).
- Para la migración, a decidir: los 62 puntos de arriba; en particular las órdenes sin fecha de vencimiento (034), los pagos con
  fecha nula si los hubiera (002: la regla actual dice que no cuentan; WL afirma que ya no se crean) y los pagos
  «sin método».

## 7. Contraste con las SPEC aprobadas

| Resultado | Elemento SPEC | Qué dice la SPEC | Qué hace WL (evidencia) | Reglas |
|-----------|---------------|------------------|--------------------------|--------|
| Coincide | GEN-017 | Ver importes, ver saldos, registrar y borrar pagos son permisos distintos | Seis capacidades separadas (`capabilities.ts:14-36`) | 059 |
| Coincide | GEN-022 | El cliente del laboratorio ve sus pagos, nunca las notas internas | Pagos del dentista sin nota (`payment-visibility.logic.ts:8-12`) | 055 |
| Coincide | GEN-004, ORD-102 | Otro laboratorio recibe «no encontrado» | 404 en crear, ver, borrar (`repository.ts:16-22`). Falta la prueba con base real de GEN-104 para pagos (la única hallada es la del reporte) | 019 |
| Coincide | GEN-120 | Acción de dinero en bitácora | `payment.create` y `payment.delete` (`routes.ts:114, 374`) | 060 |
| Coincide | CLI-061 | No hay límite de crédito ni bloqueo por adeudo | **Confirmado tras mirar finanzas** (la SPEC pedía traerlo a David si aparecía): no hay | 042 |
| Coincide | ORD-046 | La entrega se sella una vez (el vencimiento es de COB, ORD-121, sin regla todavía) | `service.ts:1947-1957` | 029 |
| Coincide | ORD-053 | Cancelada conserva importe y no suma; lo pagado es de COB | Lo pagado queda «a favor», sin aplicarse | 004 |
| Coincide | ORD-063 | Entregada no se edita, salvo fecha de pago (COB) | `service.ts:1002-1040` | 030 |
| Difiere | GEN-101 | Cada dato guarda su laboratorio, también los pagos | `payments` solo guarda la orden (`schema.ts:578-589`) | RIE-06 |
| Difiere | GEN-122 | Acción de dinero: si la bitácora falla, no se hace | WL sigue adelante (`audit.ts:62-65`) | 060, RIE-04, 05 |
| Difiere | GEN-140 | Nunca flotantes; importes del servidor | Base exacta, pero pantallas, exportes y reparto en flotante | 061, RIE-07 |
| Difiere | ORD-125 / D-ORD-21 | Archivar no existe y no oculta cartera | Archivar saca la orden de finanzas | 008, RIE-09 |
| Difiere | ORD-126 | Una orden no se borra, se cancela | Borra sin pagos y oculta con pagos | 027 |
| Solo en la SPEC | GEN-038 | Segundo factor para registrar o borrar pagos y ver saldos | WL no tiene segundo factor en ninguna ruta de finanzas | — |
| Solo en la SPEC | AUD-035 | Quien no ve importes no ve cifras en la bitácora de dinero | **No verificado**: no leí cómo se muestra `audit_logs` (la foto del pago trae el monto) | — |
| Solo en el código | NOT (aviso de pago) | NOT dice que COB agregue el aviso | Aviso interno «Pago registrado» | 058 |
| Solo en el código | CLI-060 (lo deja a COB) | COB sin SPEC | 54 reglas marcadas «Solo en código» (§5): saldo, antigüedad, «Cobrado», pagos parciales, etc. | ver §5 |

### Tabla de discrepancias para David (las tres salidas de `REVIEW.md`)

| # | Tema | SPEC | WL | Salidas |
|---|------|------|----|---------|
| K-1 | Bitácora de pagos si falla el guardado (GEN-122) | La acción no se hace | Sigue adelante y solo lo anota | a) Prevalece SPEC; b) Prevalece código y se actualiza SPEC; c) Manda el cliente |
| K-2 | Laboratorio en cada pago (GEN-101) | Cada pago guarda su laboratorio | Solo la orden | a) / b) / c) |
| K-3 | Importes sin flotantes (GEN-140) | Nunca flotantes | Flotantes en pantalla y exportes | a) / b) / c) |
| K-4 | Archivar y cartera (ORD-125) | Archivar no existe | Archivar oculta la deuda | a) / b) / c) |
| K-5 | Borrar órdenes con pagos (ORD-126) | No se borra | Se borra o se oculta | a) / b) / c) |

Estas cinco ya tienen decisión de David en los módulos de origen (GEN, ORD); aquí solo se confirma que WL difiere.

## 8. Dudas abiertas

Toda interpretación es «lectura del minero».

1. **¿Se espera un tope al pago?** WL acepta un pago mayor al saldo. ¿Se rechaza, se avisa o se guarda el excedente
   como saldo a favor del cliente? Es regla de negocio: nadie la confirmó (`AGENTS.md` §3).
2. **¿Un pago se reparte entre varias órdenes?** WL no lo permite. ¿Lo usan los laboratorios hoy (un depósito, varias
   órdenes)? Si sí, hoy lo capturan como varios pagos sueltos.
3. **¿Quién corrige un error de captura?** Hoy solo el Administrador puede borrar. ¿Se quiere editar/anular con motivo?
4. **¿La cartera debe incluir órdenes no entregadas?** WL las cuenta; la tarjeta del tablero solo las entregadas.
5. **¿«Al día / Entregados / Vencidos» quiere decir 0, 1-30 y más de 30 días?** La ayuda lo llama así; el código lo calcula
   por dentista con su mayor atraso.
6. **¿La fecha de corte debe reconstruir el saldo de aquel día?** Hoy descuenta pagos posteriores.
7. **¿Hay pagos con fecha nula en producción?** Un comentario del reporte afirma que no hay; no se verificó (no se leyó ningún dato).
8. **Valor de «sin plazo»:** la ayuda dice «vacío = sin plazo»; el código usa 30 días (X-03 del minado de clientes).
9. **¿Cómo muestra WL el cambio de fecha compromiso en el historial?** Existe como campo del historial de la orden
   (`order-history.ts:193`, solo se vio la línea); no se leyó el formato.
10. **¿La bitácora (`audit_logs`) se puede editar o borrar desde la aplicación?** No se leyó (GEN-121).
11. **¿El registro técnico de errores guarda valores de consulta?** Depende de la versión de drizzle (RIE-15).
12. **¿El superadmin puede registrar pagos?** La prueba dice «supera autorización», pero la ruta exige un laboratorio y el
    modo fantasma bloquea escrituras (MIN-COB-WL-022).
13. **Orden de los candados de Hono:** las conclusiones de RIE-13 dependen de que el orden de registro importe como dice la
    prueba `routes-guard-order.spec.ts`; no se ejecutó.
14. **Estado «Pagada»:** la ayuda dice que la orden «queda Pagada» al cubrirse; no hay tal estado en el código (solo saldo 0).
15. **Qué pasa con las órdenes entregadas sin importe de WL** (ORD-063, MIG): aquí no tienen saldo ni aparecen en cartera.

## 9. Tablas y campos (para la migración; sin datos)

«Obl.» = la base no admite vacío. Los saldos **no** se guardan: se recalculan.

**`payments`** (`shared/src/schema.ts:578-589`, `0000_opposite_midnight.sql:184-192`)

| Campo | Tipo | Obl. | Para qué sirve |
|-------|------|------|----------------|
| `id` | texto (uuid por omisión) | sí | Identificador |
| `order_id` | texto | sí | Orden a la que se abona; borra en cascada con la orden; **única conexión con el laboratorio** |
| `amount` | decimal(12,2) | sí | Monto; sin CHECK de mayor a 0 (solo lo valida la ruta) |
| `paid_at` | fecha y hora sin zona | no | Día del pago (medianoche); nulo = no cuenta en saldos |
| `method` | enumerado: `cash`, `transfer`, `card` | no | Forma de pago |
| `notes` | texto | no | Nota o referencia interna |
| `created_at` | fecha y hora sin zona | sí | Cuándo se registró |

Índices: por `order_id` y por `paid_at`. **No tiene**: laboratorio, quién lo registró, quién lo borró, moneda, ni
referencia estructurada. Seguridad por filas activada en `0042` (cierra a roles externos).

**`orders`** (campos de dinero y cobro; `schema.ts:291-350`; el resto está en el minado de órdenes)

| Campo | Tipo | Obl. | Para qué sirve |
|-------|------|------|----------------|
| `estimated_value` | decimal(10,2) | no | Importe de la orden (la base de todo saldo); nulo = sin importe |
| `final_value`, `total_amount` | decimal(10,2), decimal(12,2) | no | Existen; no los usa ninguna consulta de cobranza leída |
| `urgency_amount` | decimal(10,2) | no | Parte de la urgencia dentro del importe |
| `net_days` | entero | no | Plazo en días de esta orden |
| `payment_due_date` | fecha (sin hora, desde `0022`) | no | Fecha de vencimiento («Pagar saldo antes del…»); índice propio |
| `delivered_at` | fecha y hora sin zona | no | Entrega; sirve de base del vencimiento |
| `archived`, `archived_at` | booleano, fecha y hora | sí, no | Excluye la orden de finanzas |
| `deleted_at` | fecha y hora con zona | no | Borrado lógico (orden con pagos); fuera de todo salvo «Cobrado» |
| `status` | enumerado (`cancelada` no suma) | sí | Estado |
| `doctor_id` | texto | no | Dentista; nulo = «Sin asignar» |
| `created_at` | fecha y hora sin zona | sí | Base de los periodos del dashboard |

**`doctor_laboratories`** (`schema.ts:246-265`): `net_days` (entero, no obl.): plazo del cliente con el laboratorio;
**nada lo escribe** (MIN-CLI-037). También `discount_percentage` y `segment_id` (de CLI).

**`laboratories.settings`** (JSON, `schema.ts:117-132`): `defaultNetDays` (plazo del laboratorio; **nada lo
escribe**) y `timezone` (zona para «hoy», día de entrega y vencimiento; por omisión Ciudad de México).

**`notifications`** (`schema.ts:408`): tipo `payment_received` agregado en `0038`; guarda el aviso con orden y pago.

**`audit_logs`** (`schema.ts:453-474`): acción `payment.create` / `payment.delete`, entidad `payments`, id del pago,
laboratorio, usuario y correo, «antes/después» (orden, monto, método, fecha), IP y navegador.

Restricciones a tener presentes: sin `CHECK` en importes ni en plazos; clave foránea de pago a orden con borrado en
cascada (la protección contra borrar una orden con pagos vive en la aplicación, `orders/service.ts:1561-1606`);
`orders(laboratory_id, order_number)` único; los pagos no tienen laboratorio.
