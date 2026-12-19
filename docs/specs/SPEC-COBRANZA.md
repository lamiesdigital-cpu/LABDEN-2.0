# SPEC — Módulo Cobranza: cuentas por cobrar y caja (prefijo COB)

- **Versión:** 1.0 · **Aprobada por David (2026-12-18)** · **Fecha:** 2026-12-18 · **Depende de:** ORD (importe y
  entrega de la orden), CLI (la ficha del cliente y su plazo), ACC (permisos), AUD (bitácora), NOT (avisos), LAB
  (zona horaria). Ola 1b.
- **Base elegida por David (2026-12-16):** la base es **LID** (su registro de cargos, pagos, aplicaciones, reversos y
  notas, donde nada se borra) y la enriquecen las pantallas y reportes de **Web-LABDEN (WL)**. De WL se conservan: la
  antigüedad de saldos en 5 columnas con fecha de corte y exportación, el reporte «Cobrado», lo que ve el dentista y
  el vencimiento ligado a la entrega. Fuera de la ola 1b: la figura «por decidir», los anticipos con descuento (propios
  del cliente de LID), el seguimiento de cobranza y la caja del mensajero. No se hereda de LID: que una sola persona
  anule un pago o perdone una deuda sin más control, ni los pagos con cualquier fecha pasada. **Límite de crédito y
  bloqueo por adeudo:** fuera de la ola 1b, como dice CLI-061; pendiente para revisar después de migrar.
- **Fuentes:** minado de LID `docs/specs/minado/cobranza-lid-2026-12-15.md` (MIN-COB-LID-001 a 092, riesgos R-01 a
  R-16), sobre LID `dev` `803d37e`; minado de WL `docs/specs/minado/cobranza-web-labden-2026-12-15.md`
  (MIN-COB-WL-001 a 062, riesgos RIE-COB-WL-01 a 16), sobre WL `origin/main` `4c0a32d`. SPEC aprobadas: SPEC-GENERAL
  (GEN-004, GEN-011, GEN-017, GEN-021, GEN-022, GEN-024, GEN-038, GEN-101, GEN-104, GEN-120 a GEN-122, GEN-130,
  GEN-140), SPEC-CLIENTES (CLI-007, CLI-060, CLI-061; D-CLI-16), SPEC-ORDENES (ORD-043, ORD-046, ORD-050, ORD-053,
  ORD-063, ORD-070, ORD-079, ORD-121, ORD-126), SPEC-AUDITORIA (AUD-010, AUD-023, AUD-035), SPEC-NOTIFICACIONES
  (NOT-001, NOT-005, NOT-006, NOT-010, NOT-014) y SPEC-LABORATORIO (LAB-014). **Todo lo minado está «por validar».**
- **Convenciones:** las de SPEC-PRODUCCION: «LID lo hace (MIN-COB-LID-n)» y «WL lo hace (MIN-COB-WL-n)» son evidencia;
  «Decidido por David (2026-12-16)»; «Propuesta (D-COB-n)»; «Lectura por confirmar»; «Pendiente».

**Estado de los requisitos (desde la versión 1.0).** David decidió el paquete D-COB-01 a D-COB-13 el 2026-12-18
(sección 7): en la columna «Fuente», **«Propuesta (D-COB-n)» se lee «decidido por David el 2026-12-18 (D-COB-n)»**,
con la opción que dice la sección 7. Ese día confirmó también **las 18 lecturas por confirmar de la versión 0.3**: en
ellas, «lectura por confirmar» se lee «confirmada por David el 2026-12-18». Las lecturas nuevas de la versión 1.0
siguen por confirmar y van aparte en la sección 7. El cargo al entregar y el rechazo sin plazo entran en SPEC-ORDENES
como enmienda de ORD-043 (David, 2026-12-18), en su propio PR.

## 1. Objetivo
COB lleva **lo que cada cliente le debe al laboratorio y lo que le ha pagado**: cargos, pagos, cómo se aplican, sus
correcciones, el saldo, el vencimiento, la antigüedad de saldos, el estado de cuenta, el reporte de lo cobrado y lo
que el dentista ve de su cuenta.

**Dos reglas de fondo:**
1. **El dinero solo cambia con un cambio guardado que deja rastro** (David). Nada se edita ni se borra: un error se
   corrige con otro movimiento (reverso o nota) que dice quién, cuándo y por qué. Los saldos **no se guardan**: salen
   de los movimientos.
2. **Las consultas solo leen** (David): saldos, antigüedad, estado de cuenta y reportes no guardan nada.

**Qué entra en la ola 1b:** cargos (3.1), pagos y su aplicación (3.2), correcciones (3.3), plazo y vencimiento (3.4),
saldos y antigüedad (3.5), estado de cuenta (3.6), reporte «Cobrado» (3.7), lo que ve el dentista (3.8), avisos
(3.9) y bitácora (3.10).

**Qué no entra** (3.12): «por decidir», anticipos con descuento, seguimiento de cobranza (casos, gestiones,
promesas, aviso de vencidos), caja del mensajero, corte de caja, límite de crédito y bloqueo por adeudo, facturación
fiscal (FAC), devolución de dinero y cuentas por pagar.

## 2. Usuarios y permisos
El dinero es un permiso aparte (GEN-017). Roles de partida: decidido por David (2026-12-18, D-COB-06 a).

| Permiso | Qué deja hacer | Roles de partida (D-COB-06) | Qué hace hoy |
|---|---|---|---|
| Ver saldos y pagos | Ver cargos, pagos, saldos, antigüedad, estado de cuenta y el reporte «Cobrado» | Administrador, Ver finanzas, Contabilidad, Recepción, Recepción y aprobación | WL: igual (MIN-COB-WL-059). LID: `finanzas.leer` |
| Registrar pagos | Registrar un pago y aplicarlo a cargos | Administrador, Contabilidad | WL: Administrador, Contabilidad, y Gerente si además ve finanzas (MIN-COB-WL-021). LID: una concesión por persona, propia de su cliente |
| Corregir saldos | Pedir un reverso de pago, una nota de crédito o una nota de cargo (3.3) | Administrador, Contabilidad | WL: solo el Administrador borra pagos (MIN-COB-WL-025). LID: `finanzas.reversar` y `finanzas.facturar` (MIN-COB-LID-081) |
| Aprobar correcciones | Aprobar o rechazar la corrección que pidió **otra** persona (D-COB-02) | Administrador | No existe en ninguno (LID R-06, R-07) |
| Configurar cobranza | Plazo del laboratorio y encender los cuatro ojos (D-COB-02, D-COB-04) | Administrador | LID: `finanzas.configurar` |
| Desactivar los cuatro ojos | Apagar la regla de cuatro ojos de cobranza (GEN-021 pide un permiso propio) | Administrador | No existe en ninguno |

- Quien tiene **cualquiera de los seis permisos** de esta tabla lleva **segundo factor obligatorio** (GEN-038): todos ven cifras, mueven dinero o cambian su control. Que «configurar cobranza» y «desactivar los cuatro ojos» también lo lleven: lectura por confirmar.
- **Volver a confirmar la identidad** (decidido por David el 2026-12-18, D-COB-13 a): aplicar o aprobar una corrección y cambiar la regla de
  cuatro ojos son acciones críticas de GEN-039; el segundo factor al entrar no basta. Incluye pedir una corrección
  cuando el laboratorio eligió «no exigir» (se aplica sola) y elegir la regla por primera vez. La reconfirmación se
  comprueba después del permiso y **antes de buscar el recurso** (404), del 403 de cuatro ojos, de la versión (409) y de
  las reglas de saldo (422); la regla de cuatro ojos se lee dentro de la transacción de la operación, así que un cambio
  de regla a la vez no deja aplicar sin reconfirmar (lectura del agente, por confirmar).
- **Salir de «sin elegir»:** encender los cuatro ojos pide «configurar cobranza»; cualquier otro valor, también el primero que se elige, pide «desactivar los cuatro ojos» (COB-024; lectura por confirmar: GEN-021 solo pide un permiso propio para desactivar).
- Quien no tiene «ver saldos y pagos» no ve cifras de cobranza en las pantallas ni en los avisos del personal. En la bitácora, las entradas de COB solo muestran cifras a quien tiene **los dos**: «ver saldos y pagos» y el permiso de ver importes de AUD-035 (GEN-017). Pedir los dos: lectura por confirmar.
- **Portal:** en la ola 1b COB sirve solo al dentista independiente (COB-070). Ningún rol de clínica ve cifras de cobranza hasta que CLN lo defina (lectura por confirmar; LID R-16: allá la cuenta de una clínica llega a todo el que ve precios).
- **Laboratorio en estado no normal:** registrar, aplicar y corregir siguen lo que LAB decida para el modo de solo lectura o suspendido (GEN-005); mientras LAB no lo decida, se rechazan (422); las consultas siguen leyendo (lectura por confirmar).
- El cliente sale siempre de la sesión o del cargo, nunca del navegador para elegir laboratorio (GEN-003). Ajeno e
  inexistente responden 404 idénticos (GEN-004).

| Operación | Personal | Portal |
|---|---|---|
| Leer saldos, cargos, pagos, antigüedad, estado de cuenta, «Cobrado» | «Ver saldos y pagos» | Lo suyo, por 3.8 |
| Registrar un pago y aplicarlo | «Registrar pagos» | No |
| Aplicar el saldo a favor de un pago ya registrado | «Registrar pagos» | No |
| Pedir reverso, nota de crédito o nota de cargo | «Corregir saldos» | No |
| Aprobar o rechazar una corrección pedida por otro | «Aprobar correcciones», nunca sobre la suya | No |
| Fijar el plazo del laboratorio, del cliente y de la orden (D-COB-12) y encender los cuatro ojos | «Configurar cobranza» | No |
| Apagar los cuatro ojos | «Desactivar los cuatro ojos» | No |
| Exportar antigüedad y «Cobrado» | «Ver saldos y pagos» | No |

## 3. Requisitos

### 3.1 Cargos: cuándo nace la deuda (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| COB-001 | Lo que un cliente debe se registra como **cargos**. Cada orden tiene **a lo más un cargo**, por el importe de la orden que calculó ORD (ORD-070), con decimales exactos (GEN-140). Una orden sin importe o con importe 0 no tiene cargo. | Prueba: una orden no puede tener dos cargos (la base lo impide); una orden de importe 0 no genera cargo. | LID lo hace (MIN-COB-LID-001, 003, 005) |
| COB-002 | **Cuándo nace el cargo** (decidido por David el 2026-12-18, D-COB-01 b: todo ligado a la entrega): en la misma operación en que ORD pasa la orden a **Entregada** (ORD-046; ORD-043 enmendado el 2026-12-18); si el cargo no se puede guardar, la orden no pasa a Entregada; si no hay plazo (COB-031), la entrega se rechaza. | Prueba: la orden entregada tiene su cargo con el importe de la orden; con el cargo fallando, la orden sigue Terminada. | LID: al pasar a producción (MIN-COB-LID-001). WL no tiene cargos: el saldo se calcula de la orden en cualquier estado (MIN-COB-WL-001, 009), y el vencimiento se fija al entregar (MIN-COB-WL-029) |
| COB-003 | **Un cargo no se edita ni se borra:** importe, cliente y vencimiento quedan fijos. Se corrige solo con una nota de crédito o de cargo (3.3). | Prueba en SQL: UPDATE y DELETE de un cargo fallan con la cuenta de la aplicación. | LID lo hace (MIN-COB-LID-006) |

### 3.2 Pagos y su aplicación (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| COB-010 | **Registrar un pago** de un cliente: importe mayor que 0 con dos decimales exactos (viaja como texto, nunca como número de coma flotante), forma de pago, fecha (COB-013) y una nota interna opcional con largo máximo. Queda quién lo registró. | Prueba: importe 0, negativo o con tres decimales, 422; nota más larga que el máximo, 422 (nunca 500). | LID (MIN-COB-LID-013, 017). WL lo hace sin tope en la nota y con errores 500 (MIN-COB-WL-010, 011, RIE-COB-WL-12) |
| COB-011 | **Formas de pago** (decidido por David el 2026-12-18, D-COB-07 a): efectivo, transferencia y tarjeta. La forma es obligatoria; la referencia, opcional. | Prueba: un pago sin forma, 422; una forma que no es de la lista, 422. | WL: efectivo, transferencia y tarjeta, método opcional (MIN-COB-WL-014). LID: efectivo y transferencia, con referencia obligatoria en la transferencia (MIN-COB-LID-015) |
| COB-012 | **Aplicar el pago:** al registrarlo se dice a qué cargos se aplica y cuánto a cada uno. Cada cargo debe ser del mismo cliente; ninguna aplicación pasa del saldo del cargo; la suma no pasa del importe del pago; sin cargos repetidos; con un máximo de aplicaciones (LID: 100). **La forma de WL se conserva:** registrar un pago «a una orden» es un pago con una sola aplicación a su cargo. | Prueba: un pago de 500 aplicado 300 y 200 a dos órdenes del mismo cliente baja los dos saldos; aplicar a un cargo de otro cliente, 404; pasar el saldo del cargo, 422. | LID lo hace (MIN-COB-LID-018). WL solo deja un pago por orden (MIN-COB-WL-016) |
| COB-013 | **Fecha del pago** (decidido por David el 2026-12-18, D-COB-03 a): la fecha que cuenta es **el día del laboratorio en que se registra** (LAB-014); el día en que el cliente dice que pagó se guarda aparte, solo como dato, y no mueve saldos ni reportes de días ya pasados. | Prueba: un pago registrado hoy con «depósito del día 3» cuenta hoy en saldo, estado de cuenta y «Cobrado». | **Decidido por David (2026-12-16): no se hereda** registrar pagos con cualquier fecha pasada. LID solo rechaza la futura (MIN-COB-LID-016, R-08); WL acepta cualquiera (MIN-COB-WL-012) |
| COB-014 | **Lo que sobra queda a favor del cliente:** si un pago es mayor que lo aplicado, la diferencia queda como **saldo a favor** de ese cliente, visible, y se aplica después a otros cargos suyos (COB-015). El sistema no devuelve dinero. | Prueba: un pago de 900 aplicado 700 deja 200 a favor, visibles en la cuenta del cliente. | LID lo hace (MIN-COB-LID-019, 020). Corrige a WL, donde el excedente desaparece (RIE-COB-WL-02) |
| COB-015 | **Pago antes de que haya cargo** (por ejemplo, el dentista paga una orden antes de la entrega): se registra ligado a esa orden y queda a favor. La orden ligada debe ser **del mismo cliente y del mismo laboratorio**, todavía sin cargo y no cancelada; si no, 404 (de otro cliente o laboratorio, igual que inexistente) o 422 (ya con cargo o cancelada). Cuando nace el cargo de esa orden, se le aplica solo, en la misma operación y con las mismas comprobaciones de COB-012, **por lo menor entre lo pagado y el saldo del cargo**: en la misma operación el pago **se desliga** de la orden (una fila nueva, causa «entrega», COB-091), así que lo que sobra queda a favor del cliente, libre para aplicarse a otro cargo; esa aplicación nunca hace fallar la entrega (lectura del agente, por confirmar). Si la orden se cancela, el pago deja de estar ligado (una fila nueva lo dice, COB-091) y queda a favor del cliente (COB-016). Aplicar a otro cargo un saldo a favor que no está ligado a una orden lo hace una persona con «registrar pagos». | Prueba: un pago de 300 a una orden En proceso queda a favor; al entregarla, su cargo de 1000 queda con 700 de saldo; ligar un pago del cliente A a una orden del cliente B, 404; un pago ligado de 1500 a una orden de 1000: al entregar se aplican 1000, quedan 500 a favor, aplicables a otro cargo, y la entrega pasa. | LID aplica sola la parte a favor al cargo nuevo, empezando por la ligada a esa orden (MIN-COB-LID-011). WL acepta el pago a una orden sin importe o no entregada (MIN-COB-WL-018). Que solo se aplique solo el pago ligado a esa orden: lectura por confirmar |
| COB-016 | **Lo pagado de una orden cancelada** queda **a favor del cliente**, sin aplicarse solo a otra orden; la orden cancelada no cuenta en saldos (ORD-053). Con D-COB-01 (b), una orden cancelada nunca tuvo cargo: no se cancela una Entregada (ORD-050). | Prueba: un pago a una orden que después se cancela aparece como saldo a favor del cliente y la orden no suma en su saldo. | WL lo hace con el «a favor» de la orden cancelada (MIN-COB-WL-004). **Decidido por David (2026-12-16): «por decidir» queda fuera** (LID MIN-COB-LID-045 a 054) |
| COB-017 | **Una operación repetida no hace nada dos veces:** cada operación de dinero lleva su identificador de operación, único **dentro del laboratorio**; la misma petición dos veces deja un solo pago, y el mismo identificador con otro contenido responde 422. **Toda escritura sobre la cuenta de un cliente**, la de una persona o la del sistema (nacer un cargo y su aplicación automática, desligar un pago al cancelar, aplicar una corrección), **bloquea la cuenta de ese cliente y sube su versión** en la misma operación; las de una persona comparan además la versión con la que se leyó: si cambió, conflicto y no se guarda nada. La base impone las reglas de fondo: aplicaciones de un pago ≤ su importe, aplicación ≤ saldo del cargo, nota de crédito ≤ saldo del cargo, un reverso por pago, un cargo por orden, una sola resolución final por corrección (aplicada, rechazada o retirada), y que pago, aplicación, cargo y orden ligada sean del mismo cliente y laboratorio (lectura por confirmar: salen de COB-012, COB-015, COB-021 y COB-025). La versión de la cuenta vive en la fila de la cuenta (sección 4), la única que cambia; retirar o rechazar una corrección también bloquea la cuenta. Cuando una operación toca una orden y una cuenta (entregar, cancelar, ligar un pago a una orden), el orden de bloqueo es fijo: **la orden y después la cuenta**, el mismo de ORD-043; fijar o cambiar el plazo de una orden también bloquea la orden y comprueba su estado en la misma operación (COB-033) (lectura del agente, por confirmar). | Prueba: el mismo registro de pago enviado dos veces deja un pago; dos aplicaciones simultáneas que juntas pasan el saldo, una se rechaza; reversar un pago ligado mientras se entrega su orden: el cargo queda con el saldo correcto; prueba concurrente con base real. | LID lo hace (MIN-COB-LID-075, 076). Corrige a WL, donde un pago se registra dos veces (RIE-COB-WL-01). Que el sistema también bloquee la cuenta: lectura por confirmar |
| COB-018 | Se pueden registrar pagos de un cliente **dado de baja** (CLI-007: sus saldos no se tocan); no se le hacen notas de cargo. | Prueba: registrar un pago a una ficha dada de baja, se guarda; una nota de cargo, 422. | Lectura por confirmar. LID no revisa el estado (duda DU-11 de su minado) |

### 3.3 Correcciones: reverso, nota de crédito y nota de cargo (ola 1b)
**Una sola regla de control para las tres** (D-COB-02): toda corrección manual del saldo la **pide** una persona con
«corregir saldos», con motivo, y no cambia el dinero hasta que se **aplica**. Si el laboratorio exige cuatro ojos, la
aplica otra persona con «aprobar correcciones»; si no, se aplica en la misma operación. En los dos casos queda quién
la pidió, quién la aplicó, cuándo y por qué.

| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| COB-020 | **Reverso de pago** (sustituye al borrado de WL): devuelve el saldo a cada cargo al que se aplicó, con aplicaciones de signo contrario; el reverso es una fila nueva y el pago «reversado» se lee de que exista ese reverso: el pago no se cambia ni se borra. Un pago se reversa una sola vez. El reverso cuenta en el día en que se aplica. | Prueba: reversar un pago de 500 aplicado a un cargo devuelve 500 al saldo; reversarlo otra vez, 409; el pago sigue en la lista, marcado. | LID lo hace (MIN-COB-LID-027, 028, 034). Corrige a WL, que borra la fila y puede no dejar rastro (MIN-COB-WL-024, RIE-COB-WL-04) |
| COB-021 | **Nota de crédito** sobre un cargo: baja su saldo; no pasa del saldo vigente; puede haber varias por cargo. Es la única forma de perdonar una deuda. No se anula: se compensa con una nota de cargo. | Prueba: una nota de 150 sobre un saldo de 400 lo deja en 250; una de 500, 422. | LID lo hace (MIN-COB-LID-032, 033) |
| COB-022 | **Nota de cargo** (decidido por David el 2026-12-18, D-COB-08 a): un cargo sin orden, con concepto e importe, que sigue el mismo control de 3.3. | Prueba: una nota de cargo pedida no suma al saldo hasta aplicarse; aplicada, suma y sale en el estado de cuenta. | LID lo hace (MIN-COB-LID-010). WL no tiene nada parecido |
| COB-023 | **Motivo obligatorio** de 3 a 500 caracteres en las tres. Es texto libre: la pantalla avisa de no escribir datos del paciente; no va a los avisos ni a registros técnicos; la bitácora guarda solo «hubo motivo». Lo mismo vale para la **nota interna del pago** (COB-010). | Prueba: sin motivo, 422; el aviso de un reverso no trae el motivo. | LID pide de 1 a 500 (MIN-COB-LID-027, 032; su R-07 señala el motivo de un carácter). El mismo criterio de ORD-052 y GEN-130 |
| COB-024 | **Control** (decidido por David el 2026-12-18, D-COB-02 a): cuatro ojos como **configuración del laboratorio sin valor de fábrica** (GEN-021). Mientras el laboratorio no elija, las correcciones se pueden **pedir** pero no **aplicar** (fila en `docs/LISTA-ARRANQUE.md`). Con cuatro ojos, quien pidió no puede aplicar la suya (403). Apagar los cuatro ojos exige el permiso propio «desactivar los cuatro ojos» y queda en la bitácora (GEN-021); elegir «no exigir» por primera vez, también (sección 2). | Prueba: con cuatro ojos, la misma persona pide y aplica, 403; otra con «aprobar correcciones» la aplica; sin elegir, aplicar responde 422 y el saldo no cambia; con «configurar cobranza» sin «desactivar los cuatro ojos», elegir «no exigir» responde 403; sin volver a confirmar la identidad (D-COB-13, sección 2), aprobar, pedir una corrección que se aplica sola (con «no exigir») y cambiar la regla, también la primera vez, se rechazan y el saldo no cambia; cambiar la regla a «no exigir» mientras se pide una corrección no la aplica sin reconfirmar. | **Decidido por David (2026-12-16): no se hereda** que una sola persona anule un pago o perdone una deuda sin más control (LID R-06, R-07). GEN-021 |
| COB-025 | Una corrección **pedida y no aplicada no mueve el dinero**: no cambia saldos, antigüedad ni reportes. Lo pedido (tipo, cargo o pago, importe, motivo) **no cambia** después de pedirse; quien aprueba aplica exactamente lo que vio (la petición lleva su versión). Se puede retirar quien la pidió o rechazar quien aprueba, con motivo; cada cambio de estado es una fila nueva. Si mientras tanto el saldo cambió y la corrección ya no cabe (por ejemplo, la nota pasa del saldo), al aplicarla se rechaza. | Prueba: una nota pedida no baja el saldo; aplicarla después de un pago que dejó el saldo por debajo, 422. | Lectura por confirmar (sigue la regla de David: el dinero solo cambia con un cambio guardado que deja rastro) |

### 3.4 Plazo y vencimiento (ola 1b; CLI-060, ORD-121)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| COB-030 | **El vencimiento va ligado a la entrega:** vencimiento = día de entrega en la zona del laboratorio (LAB-014) + días de plazo. Se fija al nacer el cargo y no cambia aunque después cambie el plazo. | Prueba: entregada el 10 con 15 días, vence el 25; cambiar después el plazo del cliente no mueve ese vencimiento. | **Decidido por David (2026-12-16):** como WL (MIN-COB-WL-029). Que no cambie después: LID (MIN-COB-LID-009) |
| COB-031 | **De dónde sale el plazo:** primero el de la orden, luego el del cliente (en su ficha, CLI-060), luego el del laboratorio. El valor 0 vence el mismo día. **Si no hay ninguno** (decidido por David el 2026-12-18, D-COB-04 a): sin valor de fábrica; la entrega se rechaza (ORD-043 enmendado). Un laboratorio nuevo fija su plazo antes de operar (fila de `docs/LISTA-ARRANQUE.md`). **Condición de David:** a los laboratorios que vienen de WL la migración les pone como plazo del laboratorio los 30 días que WL les aplica hoy, como valor explícito y avisado en la comunicación de la migración (sección 8, MIG). | Prueba: orden sin plazo y cliente con 20 días, vence a los 20; con plazo 0, el mismo día; sin ningún plazo, entregar responde 422 y no nace cargo. | WL lo hace con 30 días si no hay ninguno (MIN-COB-WL-028); D-CLI-16: los 30 días no están confirmados. LID: cliente y luego laboratorio; sin política configurada no nace el cargo (MIN-COB-LID-008) |
| COB-032 | **Quién fija cada plazo** (decidido por David el 2026-12-18, D-COB-12 a): los tres (laboratorio, cliente y orden) con «configurar cobranza»; el de la orden, antes de la entrega. Enteros de 0 a un máximo (lo fija el plan). El plazo del laboratorio, una vez fijado, se cambia pero no se quita; el de la orden vive en COB, ligado a la orden (sección 4) (lectura del agente, por confirmar). | Prueba: un plazo negativo, 422; sin el permiso, 403; dejar vacío el plazo del laboratorio, 422. | WL: el de la orden lo fija quien fija precios (MIN-COB-WL-031); el del cliente y el del laboratorio no se pueden capturar (MIN-COB-WL-032) |
| COB-033 | **El vencimiento no se cambia a mano** (decidido por David el 2026-12-18, D-COB-05 a): para dar más tiempo se cambia el plazo de la orden antes de entregarla. | Prueba: no existe operación que cambie el vencimiento de un cargo; cambiar el plazo de una orden ya entregada, 422. | WL deja cambiarlo o quitarlo, también en una entregada (MIN-COB-WL-030), y una orden sin vencimiento nunca vence (RIE-COB-WL-10). LID: fijo (MIN-COB-LID-009) |

### 3.5 Saldos y antigüedad (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| COB-040 | **Saldo de un cargo** = importe − aplicaciones (con signo) − notas de crédito. **Por cobrar del cliente** = suma de los saldos de sus cargos. **Saldo a favor** = lo pagado y no aplicado, sin contar los pagos reversados (un reverso devuelve sus aplicaciones al cargo y además resta el pago entero de lo pagado). **Saldo neto** = por cobrar − saldo a favor. Nada de esto se guarda: se calcula en la base con decimales exactos. | Prueba: un cliente con un cargo de 1000, un pago de 300 y una nota de 100 tiene 600 por cobrar; con 200 más pagados sin aplicar, 600 por cobrar, 200 a favor y 400 de saldo neto; un cargo de 500 con un pago de 500 aplicado y luego reversado: 500 por cobrar, 0 a favor, 500 de saldo neto, igual al saldo final del estado de cuenta (COB-050). | LID lo hace (MIN-COB-LID-022, 077). Separar las tres cifras: lectura por confirmar |
| COB-041 | **Estado de un cargo**, al día del laboratorio: pagado (saldo 0), vencido (saldo mayor que 0 y vencimiento anterior a hoy; el día del vencimiento todavía no vence) o corriente. Días de atraso = hoy − vencimiento, mínimo 0. | Prueba: un cargo que vence hoy es corriente; mañana, vencido con 1 día. | LID (MIN-COB-LID-055) y WL (MIN-COB-WL-039) coinciden |
| COB-042 | **Antigüedad de saldos en 5 columnas:** Corriente, 1 a 30, 31 a 60, 61 a 90 y más de 90 días, por cliente y en total. | Prueba: un cargo con 45 días de atraso cae en «31 a 60». | **Decidido por David (2026-12-16):** como WL (MIN-COB-WL-035). LID usa tramos configurables sin valor de fábrica (MIN-COB-LID-057) |
| COB-043 | **Fecha de corte:** por omisión, hoy del laboratorio; se puede elegir otra, no futura. En una fecha pasada muestra **el saldo como era ese día** (decidido por David el 2026-12-18, D-COB-11 a): no descuenta pagos posteriores. | Prueba: una fecha de corte futura, 422; con corte al día 10, un pago registrado el día 12 no baja el saldo de ese corte. | WL: la fecha de corte solo mueve los días, y descuenta también los pagos posteriores (MIN-COB-WL-036, 037) |
| COB-044 | **Exportar** la antigüedad a PDF y Excel con las mismas columnas y una fila de total. Las cifras salen del servidor como texto exacto; el archivo no las vuelve a sumar en coma flotante. Cada descarga comprueba el permiso; en Excel, en las columnas de texto libre (cliente, concepto, forma de pago, nota), una celda que empiece con `=`, `+`, `-`, `@`, tabulador o retorno de carro se neutraliza para que no se ejecute como fórmula; los importes van como número exacto, sin esa regla. Cada exportación deja rastro en la bitácora (quién, qué y cuándo, sin cifras; lectura por confirmar, como la neutralización ampliada); no hay descarga por enlace sin sesión (GEN-105). | Prueba: el total exportado coincide al centavo con el de la base; un cliente llamado «=1+1» sale como texto; sin «ver saldos y pagos», 403. | **Decidido por David (2026-12-16):** como WL (MIN-COB-WL-041), que hoy suma en el navegador en coma flotante (RIE-COB-WL-07): eso no se hereda (GEN-140) |
| COB-045 | **Qué entra en la cartera:** solo los cargos con saldo; una orden sin cargo no está en cuentas por cobrar. Una cifra de «por cobrar» (COB-040), la misma en todas las pantallas; el saldo a favor se muestra aparte. | Prueba: la cartera y el total del tablero dan la misma cifra. | Corrige a WL, que tiene tres cifras distintas (RIE-COB-WL-09) |
| COB-047 | **«Por cobrar» es solo lo entregado** (decidido por David el 2026-12-18, D-COB-01 b, precisado): los cargos nacen al entregar y solo ellos forman «por cobrar», la antigüedad y el saldo neto. **Aparte**, la lista de cuentas (COB-046), la antigüedad (COB-042) y sus exportaciones muestran, **como dato informativo que sale de las órdenes y no del registro de dinero**, el importe de lo que está **aprobado o en proceso y aún no se entrega**, por cliente. Nunca se suma a «por cobrar», al saldo neto ni a ningún total de cobranza. Es una consulta: no guarda nada. Las órdenes sin importe no suman. **Como son importes de órdenes, sigue ORD-079:** solo lo recibe quien tiene además «ver precios» y, por el alcance de ORD-103, «ver todas las órdenes» (lectura del agente, por confirmar); sin él, la columna llega vacía (no en cero) y no se puede filtrar ni ordenar por ella, tampoco en la exportación; la consulta aplica el mismo recorte de ORD-079 y no llega al portal. Lo que sigue es lectura del agente, por confirmar: entran las órdenes Aprobadas, En proceso y Terminadas (no En revisión ni Canceladas); la columna se rotula «Por entregar (informativo, no es deuda)», separada de las de saldo, y en la fila de total lleva su propio subtotal rotulado; con una fecha de corte pasada (COB-043) la columna no se muestra, porque sale del estado de hoy de las órdenes. | Prueba: un cliente con una orden entregada de 1000 y una En proceso de 500 tiene 1000 por cobrar y 500 «por entregar»; el total de «por cobrar» no cambia al aprobar otra orden; la exportación trae los 500 en su columna, fuera del total de deuda; sin «ver precios», la columna llega vacía y filtrar u ordenar por ella responde 403; con corte pasado no aparece; sin «ver todas las órdenes», la columna llega vacía; un cliente de otro laboratorio, 404. Un cliente sin cargos y con órdenes por entregar sale en la lista con 0 por cobrar solo para quien ve la columna, y no cuenta en ningún filtro de estado de deuda (lectura del agente, por confirmar). | Decidido por David (2026-12-18), D-COB-01 (b), precisado. ORD-079 y GEN-017 (aprobadas) |
| COB-046 | **Lista de cuentas** por cliente: por cobrar, vencido, corriente, saldo a favor, cargos abiertos y días máximos de atraso, por páginas, con filtros por estado. | Prueba: un cliente con un cargo vencido sale con el filtro «vencidos». | LID (MIN-COB-LID-058); WL agrupa por dentista (MIN-COB-WL-007, 038) |

### 3.6 Estado de cuenta (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| COB-050 | **Estado de cuenta** de un cliente por periodo: saldo inicial; cada movimiento con su signo (cargos y notas de cargo suman; notas de crédito y pagos restan; reversos suman); saldo corrido y saldo final. El servidor comprueba que saldo final = saldo inicial + movimientos. Lo ve el personal con «ver saldos y pagos». | Prueba: el saldo final coincide con la suma; un periodo «desde» posterior a «hasta», 422. | LID lo hace (MIN-COB-LID-059). WL no tiene estado de cuenta (MIN-COB-WL-046) |

### 3.7 Reporte «Cobrado» (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| COB-060 | **«Cobrado»** por periodo (fecha desde y hasta, como máximo 366 días con los dos extremos), con filtro opcional por cliente y por forma de pago: los pagos del periodo con fecha, orden y folio (o «varias órdenes» si se repartió), cliente, forma de pago, estado de la orden e importe; totales general, por forma de pago y por cliente, todos de la misma consulta. Cuenta lo recibido, también de órdenes canceladas. Los reversos restan en el día en que se aplican. Exporta a PDF y Excel con las cifras exactas del servidor y las mismas reglas de COB-044. | Prueba: un periodo de 367 días, 422; un pago reversado en el periodo resta; el total exportado coincide al centavo. | **Decidido por David (2026-12-16):** como WL (MIN-COB-WL-048 a 054). Que los reversos resten en su día: lectura por confirmar (en WL no hay reversos) |

### 3.8 Lo que ve el dentista (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| COB-070 | El dentista ve, **solo del laboratorio de su sesión** (GEN-006): por cada orden suya, el importe, lo pagado, el saldo y la marca de **saldo vencido**; los pagos de cada orden (importe, fecha, forma de pago) **sin la nota interna**; y su **saldo a favor**. Las órdenes sin importe dicen «por cotizar». Una orden de otro cliente responde 404. | Prueba: el dentista no recibe la nota interna ni quién registró el pago; un dentista con dos laboratorios ve en cada sesión solo lo de ese. | **Decidido por David (2026-12-16):** como WL (MIN-COB-WL-055, 056). Mostrar el saldo a favor del cliente en lugar del «a favor» por orden cancelada: lectura por confirmar. WL muestra «registrado» en cada pago; si es la persona y no la fecha: lectura por confirmar |
| COB-071 | El dentista **no ve** reversos pedidos y no aplicados, motivos, notas internas ni quién registró. Un pago reversado deja de salir en su lista y su saldo refleja el reverso. | Prueba: tras un reverso, el dentista ve el saldo nuevo y no ve el motivo. | LID (MIN-COB-LID-088, 089). Lectura por confirmar |
| COB-072 | **Estado de cuenta para el dentista:** no en la 1b; ve lo de COB-070 (decidido por David el 2026-12-18, D-COB-09 b). **Nota de David:** el estado de cuenta del dentista lo decide él en el paquete de PORTAL del carril C. | — | LID le muestra «Mi cuenta» (MIN-COB-LID-086); WL no (MIN-COB-WL-057) |
| COB-073 | El dentista **no registra ni corrige** pagos; no hay pago en línea en la ola 1b. | Prueba: registrar un pago desde el portal, 403. | WL (MIN-COB-WL-057); LID (MIN-COB-LID-084) |

### 3.9 Avisos (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| COB-080 | **Aviso de pago al dentista:** al registrarse un pago a sus órdenes, aviso dentro del sistema con el folio de la orden, **sin importe** en ningún canal (NOT-006; el aviso no se borra, NOT-037, y seguiría mostrando el monto de un pago reversado). El dentista ve el importe al abrir su orden. Un mismo pago no avisa dos veces (NOT-014). Se anota en la misma operación (NOT-010); si el envío falla, el pago no se deshace. | Prueba: un pago genera un aviso; el mismo pago reintentado no genera otro. | WL lo hace dentro del sistema, con el monto (MIN-COB-WL-058). Quitar el monto: lectura por confirmar |
| COB-081 | **Aviso de corrección:** cuando se pide una corrección y el laboratorio exige cuatro ojos, aviso dentro del sistema a quienes tienen «aprobar correcciones», menos a quien la pidió, sin importes ni motivo. Al aplicarse un reverso de un pago del dentista, se le avisa que su saldo cambió, sin motivo. | Prueba: pedir una nota avisa a quien aprueba y no a quien la pidió. | LID avisa del reverso a quien lee finanzas (MIN-COB-LID-031). Lectura por confirmar |

### 3.10 Bitácora (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| COB-090 | **Toda acción de dinero** (nacer un cargo, registrar y aplicar un pago, pedir, aplicar, rechazar o retirar una corrección, desligar un pago al cancelar una orden, cambiar plazos y la regla de cuatro ojos) deja su entrada en la bitácora **en la misma operación**; si no se puede escribir, la acción no ocurre. La entrada lleva folios e importes como texto, «hubo motivo» y nunca datos del paciente. Sus cifras las ve solo quien tiene los dos permisos de la sección 2. | Prueba por tipo: con la bitácora fallando, el pago no se guarda. | GEN-120, GEN-122, AUD-010. LID lo hace (MIN-COB-LID-079). Corrige a WL (RIE-COB-WL-04, 05) |
| COB-091 | Cargos, pagos, aplicaciones, reversos, notas, desligados, correcciones y sus cambios de estado guardan cada uno su `laboratorio_id` y son de **solo anexar**: la base impide cambiarlos o borrarlos, también por borrado en cascada. Lo que «cambia» (un pago reversado o desligado, una corrección aplicada) se lee de la fila nueva que lo dice. En la fila de la cuenta, la cuenta de la aplicación solo puede cambiar la versión y no la puede borrar. | Prueba en SQL con la cuenta de la aplicación: UPDATE y DELETE fallan en todas esas tablas; en la cuenta, cambiar algo distinto de la versión o borrarla falla; prueba de aislamiento por operación (GEN-104). | GEN-101; LID (MIN-COB-LID-024). Corrige a WL, cuyos pagos no llevan laboratorio (RIE-COB-WL-06) |

### 3.11 Lo que queda pendiente después de migrar
- **Límite de crédito y bloqueo por adeudo** (CLI-061): **decidido por David (2026-12-16)**: fuera de la ola 1b, se
  revisa después de migrar. LID los tiene (MIN-COB-LID-061, 062); WL no (MIN-COB-WL-042).

### 3.12 Fuera de la ola 1b
| ID | Tema | Fuente |
|---|---|---|
| COB-100 | **«Por decidir»** y la decisión de cobranza sobre órdenes canceladas. | Decidido por David (2026-12-16). LID (MIN-COB-LID-045 a 054) |
| COB-101 | **Anticipos con descuento** y su validación por Caja (propios del cliente de LID). Un pago antes de la entrega sí existe (COB-015), sin descuento. | Decidido por David (2026-12-16). LID (MIN-COB-LID-035 a 044) |
| COB-102 | **Seguimiento de cobranza:** casos, gestiones, promesas de pago y el aviso de saldos vencidos. | Decidido por David (2026-12-16). LID (MIN-COB-LID-063 a 067). Que el aviso de vencidos vaya con el seguimiento: lectura por confirmar |
| COB-103 | **Caja del mensajero** (custodia y conciliación del efectivo): logística, ola 2. **Corte de caja:** no existe en ninguno de los dos y no se inventa. | Decidido por David (2026-12-16). LID (MIN-COB-LID-068 a 074); WL (MIN-COB-WL-047) |
| COB-104 | **Comprobante del pago** (archivo adjunto): no en la 1b (decidido por David el 2026-12-18, D-COB-10 a). | LID (MIN-COB-LID-025) |
| COB-105 | **Devolver dinero** de un saldo a favor: no existe en ninguno; se hace fuera del sistema. Pendiente. | LID (duda DU-16); WL |
| COB-106 | **Facturación fiscal (CFDI):** módulo FAC, pendiente de David. **Cuentas por pagar:** PAG, ola 2. | SPEC general §5 |
| COB-107 | **Tablero financiero de WL** (ingresos, ticket promedio, crecimiento, tendencia, mejores clientes): es un reporte; va a REP (ola 1b). | WL (MIN-COB-WL-043 a 045). Sección 8 |

## 4. Datos
- **Cuenta del cliente** (con `laboratorio_id`): una por ficha de CLI, con su versión (COB-017). Es la única fila de COB que cambia, y solo en su versión.
- **Cargo** (con `laboratorio_id`): cliente, orden (o ninguna en una nota de cargo), importe, fecha, vencimiento,
  folio del cargo. Inmutable.
- **Pago** (con `laboratorio_id`): cliente, importe, forma de pago, fecha que cuenta, fecha que dice el cliente
  (D-COB-03 a), nota interna, orden ligada si se pagó antes del cargo, quién lo registró. El reverso y el desligado son filas aparte.
- **Aplicación** (con `laboratorio_id`): pago, cargo, importe con signo.
- **Nota de crédito y nota de cargo** (con `laboratorio_id`): cargo o cliente, importe, motivo.
- **Corrección pedida** (con `laboratorio_id`): tipo, lo que pide, motivo, quién pidió; fija desde que se pide.
- **Cambio de estado de una corrección** (con `laboratorio_id`): aplicada, rechazada o retirada, quién y cuándo.
- **Desligado de un pago** (con `laboratorio_id`): pago, orden, causa (cancelación o entrega), cuándo.
- **Ajustes de cobranza** (con `laboratorio_id`): plazo del laboratorio, regla de cuatro ojos.
- **Plazo de la orden** (con `laboratorio_id`): orden y días; se fija antes de la entrega (COB-032). El plazo del
  cliente vive en su ficha (CLI-060).
- **Dinero:** decimal exacto en la base y texto en la API; nunca coma flotante (GEN-140). Folios de cobranza con
  numeración **por laboratorio**: una secuencia global deja ver el volumen de otros (LID R-04).
- **Datos personales:** las notas y los motivos son texto libre (COB-023); no se busca por paciente en cobranza
  (LID R-14).

## 5. Casos de error
Forma: `{ error: { codigo, mensaje } }`. Sin sesión, 401. Sin permiso, 403, antes de buscar nada; aplicar la
corrección propia con cuatro ojos, 403. Cliente, cargo, pago u orden de otro laboratorio o inexistente, 404,
idénticos. Importe inválido, aplicación que pasa un saldo, nota que pasa el saldo, plazo fuera de rango, periodo
inválido, corrección sin regla de control elegida, 422. Versión de la cuenta cambiada o reverso repetido, 409, sin
cifras. Mismo identificador de operación con otro contenido, 422. Bitácora sin escribir: 500 y la acción no ocurre. Ningún error trae datos del paciente ni el texto de un motivo;
a quien no ve saldos, ninguno trae cifras.

## 6. Fuera de alcance
- El importe de la orden y sus cambios: ORD. La ficha del cliente y su permiso de condiciones: CLI. Avisos: NOT.
  Bitácora: AUD. Pantallas del portal: POR.
- Todo lo de 3.12.

## 7. Decisiones para David (paquete D-COB)
**Decidido por David (2026-12-18):** 01 (b) · 02 (a) · 03 (a) · 04 (a) · 05 (a) · 06 (a) · 07 (a) · 08 (a) · 09 (b) ·
10 (a) · 11 (a) · 12 (a) · 13 (a). **Precisiones de David:** D-COB-01 (b): «por cobrar» es solo lo entregado; los
reportes muestran aparte, como dato informativo que sale de las órdenes y no del registro de dinero, el importe de lo
aprobado o en proceso que aún no se entrega (COB-047). D-COB-04 (a): para los laboratorios que vienen de WL, la
migración lleva como plazo del laboratorio los 30 días que WL les aplica hoy, explícito y avisado (COB-031; sección 8,
MIG); un laboratorio nuevo lo fija antes de operar. D-COB-09 (b): el estado de cuenta del dentista lo decide David en
el paquete de PORTAL del carril C. Con D-COB-02 (a) queda aceptado el riesgo que dice su fila: un pago en efectivo que
no existió lo registra una sola persona con «registrar pagos»; con D-COB-07 (a), la referencia es opcional, así que
lo mismo vale para una transferencia o una tarjeta sin referencia, que no se pueden conciliar (precisión de la
revisión, no decisión nueva). La tabla queda como se presentó.

| ID | Qué decido | Qué hace LID | Qué hace Web-LABDEN | Opciones | Riesgo | Recomendación del agente |
|---|---|---|---|---|---|---|
| D-COB-01 | **Cuándo nace la deuda** (COB-002). Lo pediste con tres opciones; abajo, qué pasa en cada una con un pago anticipado y con una orden cancelada que ya tenía pagos | El cargo nace al pasar la orden a producción y vence ese día más el plazo (MIN-COB-LID-001, 008); en su ruta heredada nace al aprobar (MIN-COB-LID-002), como la opción (c); su importe ya está congelado | No hay cargo: el saldo sale de la orden en cualquier estado y el vencimiento se fija al entregar (MIN-COB-WL-009, 029) | (a) Como LID, al pasar a producción (En proceso); (b) como WL, todo ligado a la entrega: el cargo nace al pasar a Entregada; (c) el cargo nace al aprobar la orden y el vencimiento se cuenta desde la entrega | Ver la tabla de abajo. (a) y (c) necesitan reglas extra porque el importe de la orden todavía puede cambiar después de que nace el cargo (ORD-061, ORD-075 a ORD-077), porque una orden con cargo se puede cancelar (ORD-050) y porque el cargo nace sin fecha de entrega para su vencimiento (COB-003, COB-030). Las notas automáticas de (a) y (c) moverían dinero sin cuatro ojos (COB-024). Con (b), un precio manual de 0.00 (ORD-076) deja la orden sin cargo con un solo permiso de ORD | **(b)** |
| D-COB-02 | **Cómo se cierra que una sola persona anule un pago o perdone una deuda** (COB-024) | Una sola persona reversa, hace notas de crédito y valida anticipos (R-06, R-07) | Solo el Administrador borra pagos, sin motivo, y puede no quedar rastro (RIE-COB-WL-04) | (a) Cuatro ojos como configuración sin valor de fábrica (GEN-021): sin elegir, las correcciones se piden pero no se aplican; si el laboratorio la apaga, queda en la bitácora con quién; (b) cuatro ojos siempre, sin poder apagarse; (c) sin cuatro ojos: permiso propio, motivo y aviso a quien ve saldos | (a) deja que un laboratorio de una sola persona la apague, a sabiendas y con rastro. **(b) choca con GEN-021** (tabla de abajo) y bloquea a un laboratorio de una persona. (c) vuelve a dejarlo en una sola persona. En cualquiera, un pago en efectivo que no existió lo registra una sola persona con «registrar pagos»: es propio de todo libro de pagos y queda como riesgo aceptado: el reporte «Cobrado» lo deja a la vista de quien lo revise, pero no lo detecta | **(a)** |
| D-COB-03 | **Cómo se cierra el pago con cualquier fecha pasada** (COB-013) | Solo rechaza la fecha futura (R-08) | Acepta cualquier fecha (MIN-COB-WL-012) | (a) Cuenta el día en que se registra; la fecha que dice el cliente se guarda solo como dato; (b) hasta N días atrás, N del laboratorio sin valor de fábrica; (c) cierre de periodo: nada se registra con fecha de un mes cerrado | (a) cambia la costumbre de WL de elegir la fecha, y «Cobrado» de un mes cuenta lo registrado ese mes. (b) todavía cambia lo ya informado dentro de los N días. (c) agrega el cierre de periodo, que ninguno de los dos tiene | **(a)** |
| D-COB-04 | **Qué pasa si no hay plazo** en la orden, el cliente ni el laboratorio (COB-031) | Sin política configurada no nace el cargo (MIN-COB-LID-008); la instalación carga 30 días de fábrica (MIN-COB-LID-085) | 30 días (MIN-COB-WL-028), un valor que nadie confirmó (D-CLI-16) | (a) Sin valor de fábrica: el laboratorio fija su plazo antes de entregar órdenes; si falta, la entrega se rechaza (fila en `docs/LISTA-ARRANQUE.md`); (b) 30 días como WL; (c) sin plazo vence el mismo día | (a) detiene entregas en un laboratorio que no configuró. (b) inventa el plazo. (c) hace vencidas todas las órdenes sin plazo. Con (a), un laboratorio que viene de WL no trae plazo propio (en WL no se puede capturar, MIN-COB-WL-032) ni de sus clientes: la migración solo trae el de cada orden (`net_days`); el laboratorio fija el suyo antes de operar (fila de LISTA-ARRANQUE). **David lo precisó (arriba): la migración les lleva 30 días** | **(a)** |
| D-COB-05 | **¿Se puede cambiar a mano el vencimiento?** (COB-033) | No: queda fijo (MIN-COB-LID-009) | Sí, también en una entregada, y se puede quitar (MIN-COB-WL-030; RIE-COB-WL-10) | (a) No: para dar más tiempo se cambia el plazo de la orden antes de entregarla; (b) sí, con «corregir saldos», motivo y la misma regla de control de D-COB-02, sin poder quitarlo | (a) quita una herramienta que WL tiene. (b) mueve la antigüedad de saldos | **(a)** |
| D-COB-06 | **Permisos y roles de partida** (sección 2) | Siete permisos de finanzas y una concesión por persona para registrar pagos (propia de su cliente) | Ver saldos, registrar, borrar (solo Administrador), cambiar la fecha de pago (MIN-COB-WL-059) | (a) Los seis de la sección 2 con sus roles; (b) otro reparto | Con (a) Contabilidad pide correcciones y el Administrador las aprueba | **(a)** |
| D-COB-07 | **Formas de pago** (COB-011) | Efectivo y transferencia; la transferencia pide referencia (MIN-COB-LID-015) | Efectivo, transferencia y tarjeta; puede quedar «sin método» (MIN-COB-WL-014) | (a) Las tres de WL, forma obligatoria, referencia opcional; (b) las dos de LID | (b) deja fuera la tarjeta, que WL ofrece hoy | **(a)** |
| D-COB-08 | **Nota de cargo** (un cargo sin orden; COB-022) | Existe (MIN-COB-LID-010) | No existe | (a) Sí, con el mismo control de D-COB-02; (b) no en la 1b | Con (b), lo que faltó cobrar en una orden ya entregada (que no se edita, ORD-063) o el trabajo hecho en una orden cancelada no se puede cargar | **(a)** |
| D-COB-09 | **¿El dentista ve un estado de cuenta?** (COB-072) | Sí, «Mi cuenta» (MIN-COB-LID-086) | No (MIN-COB-WL-057) | (a) Sí, el mismo del laboratorio sin notas ni motivos; (b) no en la 1b: ve lo de COB-070 | (a) suma una pantalla al portal | **(b)** |
| D-COB-10 | **Comprobante del pago** (archivo; COB-104) | Sí (MIN-COB-LID-025) | No | (a) No en la 1b; (b) sí, con las reglas de ARC | (a) obliga a guardar el comprobante fuera del sistema | **(a)** |
| D-COB-11 | **Qué muestra la antigüedad en una fecha de corte pasada** (COB-043) | El registro deja calcular el saldo de cualquier día | La fecha solo mueve los días de atraso y descuenta también los pagos posteriores (MIN-COB-WL-037) | (a) El saldo como era ese día; (b) como WL | (b) mezcla pagos de después con atrasos de antes | **(a)** |
| D-COB-12 | **Quién fija los plazos** (COB-032) | `finanzas.configurar` (MIN-COB-LID-081) | El de la orden, quien fija precios (MIN-COB-WL-031); los otros no se capturan | (a) Los tres con «configurar cobranza»; (b) el del cliente con «fijar condiciones comerciales» y el de la orden con «ajustar precios de órdenes» | **(b) choca con CLI-R04 y ORD-R08** (tabla de abajo). (a) concentra los plazos en quien maneja cobranza | **(a)** |
| D-COB-13 | **¿Aplicar o aprobar una corrección y cambiar la regla de cuatro ojos piden volver a confirmar la identidad?** (GEN-039) | No verificado (minado de LID, F-01, DU-18) | No | (a) Sí, como acciones críticas de GEN-039; (b) no: basta el segundo factor al entrar | Con (b), una sesión abierta y desatendida apaga la regla y reversa pagos | **(a)** |

**D-COB-01: qué pasa en cada opción** (lectura del agente sobre lo que cada opción implica):

| | (a) Al pasar a producción | (b) Al entregar | (c) Cargo al aprobar, vencimiento desde la entrega |
|---|---|---|---|
| **Vencimiento** | LID lo cuenta desde ese día. Como decidiste el vencimiento ligado a la entrega (COB-030), el cargo nacería **sin vencimiento** y lo recibiría al entregar: una excepción a que el cargo no cambia (COB-003) | Nace con la entrega y queda fijo, sin excepción | Igual que (a) |
| **Si el importe cambia después** (editar, ajustes, urgencia: ORD-061, ORD-075 a ORD-077) | El cargo ya nació: cada cambio de importe necesita una nota automática que lo siga | No pasa: una Entregada no se edita (ORD-063) | Igual que (a), y desde antes |
| **Con un pago anticipado** | El pago queda a favor ligado a la orden y se aplica solo al nacer el cargo, al pasar a producción | Igual, pero se aplica al entregar | Igual, pero se aplica al aprobar |
| **Orden cancelada que ya tenía pagos** | Se puede cancelar En proceso (ORD-050) con el cargo ya nacido: hace falta una regla más (anular el cargo con nota automática y dejar los pagos a favor, u otra) | Nunca tiene cargo (no se cancela una Entregada, ORD-050): los pagos quedan a favor del cliente, sin más regla (COB-016) | Igual que (a), también en Aprobada |
| **Qué entra en «por cobrar»** | Lo que está en producción o después; la cartera de WL hoy suma las no canceladas en cualquier estado (MIN-COB-WL-009) | Solo lo entregado, como la tarjeta «Entregadas por cobrar» de WL | Lo aprobado |
| **Reglas que hacen falta** | Tres parches: seguir el importe, anular al cancelar y fijar el vencimiento después | Ninguna extra: COB-003 y COB-030 valen tal como están escritos | Los mismos tres parches |

**Lo que chocaba con una SPEC aprobada** (resuelto por David el 2026-12-18: en D-COB-12 y D-COB-02 eligió la opción que no choca; el de ORD-043 se resuelve con su enmienda):

| Tema | SPEC aprobada | Lo que pediría la opción | Quién decide |
|---|---|---|---|
| Plazos con permisos de CLI y ORD (D-COB-12, opción b) | CLI-R04: con «fijar condiciones comerciales», «nada más» que descuento y segmento; ORD-R08: descuentos, ajustes, precio manual y urgencia | Que esos permisos fijen también los plazos | David eligió (a) (2026-12-18): no cambia nada |
| Cuatro ojos que no se pueden apagar (D-COB-02, opción b) | GEN-021: «Desactivar esa regla exige un permiso propio y queda en la bitácora. Qué acciones la llevan y si viene activa: lo dice la SPEC de cada módulo, como configuración sin valor de fábrica» | Que en COB los cuatro ojos no se puedan apagar | David eligió (a) (2026-12-18): no cambia nada |
| Rechazar la entrega si falta el plazo (D-COB-04, opción a) | ORD-043: al avanzar, el servidor solo revisa y cambia el estado «con lo que ese cambio lleva por su requisito»; no incluye el plazo ni el cargo | Que pasar a Entregada se rechace sin plazo (y, con D-COB-01 b, que cree el cargo) | David. ORD-121 deja a COB el vencimiento, pero ORD-043 cierra la lista de lo que guarda un cambio de estado; David eligió (b) y (a) (2026-12-18): ORD-043 se enmienda en su propio PR, que se fusiona antes que este |

**Lecturas de la versión 0.3:** las 18, confirmadas por David el 2026-12-18:
1. Solo se aplica solo, al nacer el cargo, el pago ligado a esa orden; el resto del saldo a favor lo aplica una persona (COB-015).
2. Se registran pagos a un cliente dado de baja, pero no notas de cargo (COB-018).
3. Una corrección pedida no mueve el dinero hasta aplicarse; se puede retirar o rechazar (COB-025).
4. Quién fija cada plazo y su máximo (COB-032).
5. Los reversos restan en «Cobrado» el día en que se aplican (COB-060).
6. El dentista no ve reversos pedidos ni motivos, y un pago reversado sale de su lista (COB-071).
7. El aviso de pago no lleva el monto en ningún canal (COB-080).
8. Avisos de corrección a quien aprueba y al dentista cuyo pago se reversa (COB-081).
9. El aviso de saldos vencidos va con el seguimiento de cobranza, fuera de la 1b (COB-102).
10. El segundo factor alcanza también a «configurar cobranza» y «desactivar los cuatro ojos» (sección 2).
11. Las reglas que impone la base y la versión en la fila de la cuenta (COB-017); el rastro y la neutralización ampliada de las exportaciones (COB-044).
12. El sistema también bloquea la cuenta al escribir (COB-017).
13. Tres cifras: por cobrar, saldo a favor y saldo neto (COB-040).
14. El dentista ve el saldo a favor del cliente, y no quién registró el pago (COB-070).
15. Elegir «no exigir» por primera vez pide «desactivar los cuatro ojos» (sección 2, COB-024).
16. Ningún rol de clínica ve cifras de cobranza en la 1b (sección 2).
17. Mientras LAB no decida, un laboratorio en estado no normal no registra, aplica ni corrige (sección 2).
18. La bitácora pide los dos permisos para mostrar cifras de COB (sección 2).

**Lecturas nuevas de la versión 1.0, por confirmar:**
19. El dato informativo de COB-047 incluye las órdenes Aprobadas, En proceso y Terminadas, no las En revisión ni las
    Canceladas, y pide además «ver precios» (ORD-079).
20. Cambiar el plazo de una orden ya entregada se rechaza (COB-033): su vencimiento ya quedó fijo.
21. «Por entregar» se rotula aparte, con su subtotal, y no se muestra con fecha de corte pasada (COB-047).
22. La aplicación automática del pago ligado toma lo menor entre lo pagado y el saldo, y nunca hace fallar la entrega
    (COB-015).
23. Orden de bloqueo: la orden y después la cuenta (COB-017).
24. Qué abarca la reconfirmación y dónde se comprueba (sección 2, COB-024).
25. El plazo del laboratorio no se quita; el de la orden vive en COB (COB-032, sección 4).
26. La migración de los 30 días deja rastro y aviso; las Entregadas de WL migran con cargo y sus pagos aplicados (sección 8).
27. Al nacer el cargo, el pago ligado se desliga y lo que sobra queda libre (COB-015); fijar el plazo de una orden bloquea la orden (COB-017).
28. «Por entregar» pide también «ver todas las órdenes» (ORD-103); el cliente sin cargos sale con 0 y fuera de los filtros de deuda (COB-047).
29. La reconfirmación va antes de buscar el recurso, y la regla se lee dentro de la transacción (sección 2).

## 8. Para la sesión principal
Son propuestas: lo que cambia otro documento lo aplica la sesión principal.

- **Fila de la tabla §5 de la SPEC general:** COB, `SPEC-COBRANZA.md`, depende de ORD y CLI, ola 1b. Estado:
  **aprobada por David (2026-12-18)**. La etapa de `docs/AVANCE.md` la marca la sesión principal.
- **Plan de cimientos §6:** falta la ruta `docs/specs/SPEC-COBRANZA.md` entre las asignadas al carril B.
- **ORD:** que la transición de Terminada a Entregada cree el cargo y se rechace sin plazo ya va en la enmienda de
  ORD-043 (David, 2026-12-18), en su propio PR. Queda como propuesta: cancelar una orden (ORD-050) desliga sus pagos en la misma operación (COB-015, COB-017).
- **CLI-060:** con D-COB-12 (a), el plazo del cliente vive en su ficha y se edita con «configurar cobranza».
- **CLI-061:** límite de crédito y bloqueo, pendientes para revisar después de migrar (David, 2026-12-16).
- **Permisos nuevos para la plantilla de roles (ACC-044):** los seis de la sección 2 (ver saldos y pagos, registrar
  pagos, corregir saldos, aprobar correcciones, configurar cobranza y desactivar los cuatro ojos), con sus roles de
  partida (D-COB-06 a) y segundo factor obligatorio (GEN-038).
- **AUD-023:** los tipos de acción de COB-090 para la lista cerrada.
- **NOT:** tipos «pago registrado» (al dentista), «corrección por aprobar» y «pago reversado» (COB-080, COB-081).
- **`docs/LISTA-ARRANQUE.md`:** filas «plazo de pago del laboratorio» (si falta, la entrega se rechaza; D-COB-04 a) y
  «cuatro ojos en las correcciones» (si falta, las correcciones no se aplican; D-COB-02 a). La del plazo dice además
  que los laboratorios que vienen de WL la traen llena de la migración (30 días, D-COB-04 a).
- **GEN-039:** con D-COB-13 (a), agregar a su lista aplicar o aprobar una corrección y cambiar la regla de cuatro ojos.
- **AMENAZAS.md:** cuando se construya COB, la fila de `labden_dueno` y las tablas de solo anexar debe nombrar las de cobranza.
- **REP:** los reportes que muestren lo aprobado o en proceso sin entregar siguen COB-047 (aparte, informativo, con
  «ver precios»); el tablero financiero de WL (MIN-COB-WL-043 a 045) y los contadores de LID (MIN-COB-LID-060).
- **MIG** (trampas de los minados): los pagos de WL no guardan laboratorio ni quién los registró (RIE-COB-WL-06);
  hay pagos sin fecha, que hoy no cuentan (MIN-COB-WL-002), y pagos sin forma de pago; los pagos de órdenes
  canceladas pasan a saldo a favor; los sobrepagos de órdenes activas, que WL no muestra (RIE-COB-WL-02), también;
  las órdenes entregadas sin fecha de vencimiento (MIN-COB-WL-034) y las de la migración vieja con creación + 30 días
  (MIN-COB-WL-033); los pagos de órdenes eliminadas siguen contando como cobrado (MIN-COB-WL-027, 049); las órdenes
  entregadas sin importe (ORD-063); las órdenes en producción con pagos (con D-COB-01 b, quedan como pago a favor
  ligado a la orden); el plazo por orden de WL (`net_days`). **Para la SPEC de migración (condición de David,
  2026-12-18, D-COB-04 a):** cada laboratorio que viene de WL recibe como plazo del laboratorio los 30 días que WL le
  aplica hoy, como valor explícito (no de fábrica) y avisado en la comunicación de la migración. Lectura del agente, por
  confirmar: la migración lo deja en la bitácora con autor «sistema» y avisa dentro del sistema a quienes tienen
  «configurar cobranza». Además, las órdenes ya Entregadas en WL con importe mayor que 0 migran **con su cargo, su vencimiento y sus pagos
  aplicados a ese cargo**, tengan o no saldo,
  porque con D-COB-01 (b) el cargo solo nace al entregar y esas órdenes no vuelven a pasar por ahí.
- **AMENAZAS.md:** riesgo aceptado por David con D-COB-02 (a), 2026-12-18: un pago que no existió (en efectivo,
  o por transferencia o tarjeta sin referencia, D-COB-07 a) lo registra una sola persona con «registrar pagos»;
  «Cobrado» lo deja a la vista, pero no lo detecta.
- **`docs/PREGUNTAS-CLIENTE.md`, fila propuesta:** si el laboratorio usa la tarjeta como forma de pago (D-COB-07).
  El estado de cuenta del dentista (D-COB-09) ya no va aquí: lo decide David en el paquete de PORTAL del carril C.

## 9. Registro de cambios
- 0.1 (2026-12-16): borrador del carril B sobre las bases que eligió David (LID base, WL enriquece).
- 0.2 (2026-12-16): ronda 1 de revisión local: segundo factor para todos los permisos, salida de «sin elegir», pago ligado del mismo cliente, bloqueo de la cuenta también en las escrituras del sistema, todo de solo anexar, tres cifras de saldo, tercer parche en D-COB-01, D-COB-12 y D-COB-13.
- 0.3 (2026-12-16): ronda 2: el saldo a favor no cuenta pagos reversados; plazo del cliente según D-COB-12 en la sección 8; más reglas impuestas por la base; bitácora y exportaciones; lecturas nuevas marcadas.
- 1.0 (2026-12-18): decisiones de David. Paquete D-COB-01 a 13 decidido; «por cobrar» solo lo entregado y el
  dato informativo de lo aprobado o en proceso (COB-047); sin plazo se rechaza la entrega y los laboratorios de WL
  migran con 30 días explícitos (COB-031, sección 8); el estado de cuenta del dentista pasa al paquete de PORTAL
  (COB-072). Las 18 lecturas de la 0.3, confirmadas; lecturas nuevas 19 y 20. **Aprobada por David (2026-12-18).**
- 1.0, ronda 5 (2026-12-18): hallazgos de la ronda 4 corregidos sin cambiar decisiones: «por entregar» sigue ORD-079
  (solo con «ver precios», vacío sin él) y se rotula aparte (COB-047); reconfirmación con pruebas (COB-024); tope de
  la aplicación automática (COB-015); orden de bloqueo (COB-017); plazo de la orden y del laboratorio (COB-032,
  sección 4); riesgo aceptado con las tres formas; MIG. Lecturas 21 a 26.
- 1.0, menores de la ronda 5 (2026-12-18): la ronda 5 salió con 0 importantes en los dos revisores. Menores: desligar
  el pago al nacer el cargo, bloqueo al fijar el plazo de la orden, alcance de ORD-103 en «por entregar», cliente sin
  cargos, lugar de la reconfirmación, MIG de las Entregadas pagadas. Lecturas 27 a 29.
