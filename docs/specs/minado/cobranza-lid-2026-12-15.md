# Minado: COBRANZA (cuentas por cobrar y caja) en LID — 2026-12-15

> Evidencia para que David decida. **No es una SPEC** ni propone cambios de código ni de SPEC. Todo lo minado queda
> **«por validar»**: lo que LID hace no es lo que LABDEN 2.0 debe hacer, y aquí entran también sus huecos y errores.
> El sistema se cita como «LID», sin el nombre de su cliente. Lo que solo tiene sentido para ese cliente va marcado
> **«propia del cliente»** y no se propone para 2.0. No se copian montos, porcentajes, nombres ni datos reales: los
> ejemplos son inventados.
>
> **Aviso de contraste:** en 2.0 todavía **no existe `SPEC-COBRANZA.md`** (`SPEC-GENERAL.md` §5 la lista como «por
> escribir», ola 1b). El contraste de la sección 8 se hace contra las reglas aprobadas de otras SPEC que tocan este
> tema (GEN, CLI, ORD, AUD).

## 1. Encabezado

| Dato | Valor |
|---|---|
| Sistema leído | LID (copia local de David), rama `dev` |
| Commit completo | `803d37e223b7663ff32a573f33f749215045f06f` |
| Fecha del commit | 2026-12-15 21:18:57 -06:00 |
| Fecha de lectura | 2026-12-15 |
| Contrastado contra | SPEC aprobadas de 2.0 en el carril B2: `SPEC-GENERAL`, `SPEC-CLIENTES`, `SPEC-ORDENES`, `SPEC-AUDITORIA`, `SPEC-ACCESO`, `SPEC-NOTIFICACIONES` (solo lo que toca dinero, cobro y portal) |
| Informe de 2.0 que se lee con este | `mensajes-portal-lid-2026-12-15.md` (formato) y `transversal-lid-2026-12-10.md` |

**Cómo se leyó.** Solo con `git show`, `git grep` y `git ls-tree` sobre la rama `dev`; sin checkout, sin ejecutar nada,
sin abrir `.env`, volcados ni datos. Todo es deducido del código y de los comentarios; nada se reprodujo. «(lectura del
minero)» marca lo que es interpretación mía.

**Alcance.** Cuentas por cobrar de los clientes del laboratorio (dentistas y clínicas): cargos, pagos, anticipos, notas de
crédito y de cargo, reversos, saldos, antigüedad, vencimientos, cobranza (casos y gestiones), decisión de cobranza sobre
órdenes canceladas, y la **frontera de Caja** (recibir, conciliar y reabrir el efectivo que entrega el mensajero), más lo
que ve el cliente en su portal.

**Nota sobre el tope de 15 archivos.** El módulo se partió en tres subcapacidades (cuentas por cobrar, anticipos y caja) y
cada una quedó dentro del tope; entre las tres se abrieron unos 35 archivos, algunos solo en el tramo citado.

**Convención de rutas.** `A/` = `production-board-v2/apps/api/` · `W/` = `production-board-v2/apps/web/src/components/` ·
`D/` = documentos de LID. Abreviaturas de archivo: **FIN** = `A/src/modulos/finanzas.js` · **DFIN** =
`A/src/dominio/finanzas.js` · **PA** = `A/src/dominio/pago-anticipado.js` · **ANT** = `A/src/modulos/captura-anticipo.js` ·
**CAJA** = `A/src/modulos/logistica/comandos-caja.js` · **LCAJA** = `A/src/modulos/logistica/lecturas.js` ·
**ORD** = `A/src/dominio/ordenes.js` · **INC** = `A/src/dominio/captura-incorporacion.js` · **CAN** =
`A/src/dominio/captura-cancelacion-integracion.js` · **TAB** = `A/src/modulos/tablero-ordenes.js` · **CLI** =
`A/src/modulos/captura-clientes.js` · **CRM** = `A/src/dominio/crm.js` · **NETO** = `A/src/dominio/ingreso-neto.js` ·
**CMD** = `A/src/commands.js` · **COM** = `A/src/comun.js` · **MPG** = `A/src/manual-payment-grants.js` ·
**FAB** = `A/src/ajustes-fabrica.js` · **AB** = `A/src/ajustes/base.js` · **AJ** = `A/src/ajustes/finanzas.js` ·
**Mnnn** = `A/migrations/nnn_*.sql`. Los números de línea son del commit `803d37e`.

**Qué se leyó (resumen).** FIN completo; DFIN, PA y ANT completos; CAJA completo; `A/src/modulos/finanzas-notas-credito.js`
completo (resultó ser de **proveedores**, ver sección 6); AJ completo; tramos de ORD, INC, CAN, TAB (aprobación, vista de
aprobación y cancelación), CLI (cuenta del portal), CRM (cargos), NETO (cabecera y definiciones), `captura-cancelacion.js`
y `captura-cancelacion-trabajo.js` (solo el tramo de dinero), `customer-access.js`, MPG, `order-access.js` (acción de pago
manual), COM (comandos, bitácora, avisos), CMD (corrida idempotente), `roles-propuestos.js`, `avisos-catalogo.js`, FAB y AB
(política de crédito), LCAJA y `logistica/base.js` (Caja y saldo esperado); migraciones 024, 029, 069, 070, 225, 233, 244,
y los tramos citados de 020, 073 y 248; `D/docs/specs/SPEC-FINANZAS.md` y `D/specs/11-finanzas/spec.md` (documentos de
intención; si contradicen al código manda el código).

**Qué NO se leyó.** `.env`, respaldos, volcados, semillas con datos; el **cuerpo** de las pruebas (solo sus nombres; por eso
la columna «Prueba» dice «probable por nombre»); las pantallas de `W/finanzas/`, `W/logistica/Caja.jsx`,
`W/logistica/AnticiposCaja.jsx`, `W/captura/AnticipoCotizacion.jsx` y `CuentaPortalCaptura.jsx`; `A/src/privilegios/*`;
`security.js`; `planificador.js`; la tabla de bitácora (migración 019); `finanzas-analisis.js` (solo su descripción en
FIN:31-32); el resto de la cancelación, la cotización y la captura de órdenes; `finanzas-cxp.js` y todo lo de proveedores.

## 2. Resumen de auditoría

| Resultado | Cuántos | Dónde |
|---|---|---|
| Reglas minadas (`MIN-COB-LID-NNN`) | **92** (48 requisitos, 44 invariantes) | sección 5 |
| Coincide con SPEC aprobada de 2.0 | 8 | sección 8 (C-01, 02, 03, 05, 09, 16, 17, 18) |
| Difiere (a David, con tres salidas) | 8 | sección 4 y 8 (C-06, 07, 10, 11, 12, 13, 14, 15) |
| Solo en el código (candidato a requisito nuevo, o a no heredar) | 12 | sección 8 (S-01 a S-12) |
| Solo en la SPEC / no verificado | 3 | sección 8 (F-01 a F-03) |
| **Riesgos** (huecos de seguridad, de dinero o de diseño de LID) | **16** | sección 3 |
| Propias del cliente (no se proponen) | 6 | sección 9 |
| Dudas abiertas | 18 | sección 10 |

**Lo más importante, en una línea cada uno:**
1. LID está hecho para **un solo laboratorio por servidor** (el laboratorio sale de la configuración del servidor y la base
   se niega a trabajar si hay más de uno): nada de esto se hereda tal cual.
2. En cuentas por cobrar **ninguna acción de dinero pide una segunda persona** (registrar, reversar, nota de crédito,
   decisión de cobranza, validar anticipo): una sola persona con Finanzas puede crear y borrar un cobro, o perdonar una deuda.
3. LID hace nacer la deuda **al pasar la orden a producción**, no al entregarla; 2.0 todavía no decidió cuándo.
4. «Caja» en LID **no es una caja registradora ni tiene corte de día**: es la custodia del efectivo que cobra el mensajero
   y su conciliación contra un pago que Finanzas registra aparte.
5. Hay una figura propia de LID, «por decidir» (saldo de una orden cancelada con pagos aplicados), con muchas reglas
   alrededor que 2.0 tendría que decidir si quiere.

## 3. Riesgos de LID (van arriba y aparte)

Cada uno con archivo:línea y el caso concreto (entrada → daño). «Multi-lab» dice si el supuesto deja de servir con varios
laboratorios en un mismo sistema.

| ID | Riesgo | Dónde | Caso concreto (entrada → daño) | Multi-lab |
|---|---|---|---|---|
| R-01 | **El laboratorio sale de la configuración del servidor, no del token.** Cada consulta usa un identificador de laboratorio único fijado al arrancar; la zona horaria también es única. | `A/src/config.js:70,91` (se declara); usado en todo FIN, DFIN, PA, CAJA | Con dos laboratorios en el mismo servidor, todos los pagos, saldos y avisos caerían en el laboratorio equivocado o fallarían. Hoy es correcto solo porque hay uno. (lectura del minero: no leí dónde se asigna el valor) | **Sí: no sirve** |
| R-02 | **La base se niega si no hay exactamente un laboratorio.** Una función `single_laboratory()` lanza «laboratorio no configurado» si hay 0 o más de 1 y se usa en 46 líneas de migraciones. | `M020:50-55`; `M248:28-30` (las funciones privilegiadas se saltan RLS y filtran con esa función) | Dar de alta el segundo laboratorio rompe las reglas de la base que usan esa función, incluidas guardas del módulo de dinero. | **Sí: no sirve** |
| R-03 | **RLS encendida sin FORCE**; el dueño de las tablas es superusuario y las funciones privilegiadas (SECURITY DEFINER) se saltan RLS por decisión documentada; solo el rol de la aplicación queda sujeto a la política. | `M248:10-11, 28-30` | Un descuido en una de esas funciones leería o escribiría datos de otro laboratorio; la defensa depende de que cada función filtre a mano. | **Sí: revisar** |
| R-04 | **Folios de una secuencia global.** Cargo (CAR/NCA), nota de crédito (NCR), pago (PAG) y caso (COB) toman su número de una columna de identidad de toda la tabla, con unicidad por laboratorio. | `M024:25,41,48,57,65,82`; `M029:19,27` | Con varios laboratorios, cada uno vería saltos de numeración causados por los demás y podría deducir su volumen. Con uno solo, solo hay huecos por reintentos (documentado como aceptable). | **Sí** |
| R-05 | **Candado global de la evaluación de vencidos** (`hashtext('finanzas.vencidos')`), no por laboratorio. | FIN:555 | Con varios laboratorios, la evaluación de uno bloquearía la de los demás. | Sí |
| R-06 | **Sin «cuatro ojos» en el dinero de cobranza.** Registrar un pago, reversarlo, emitir una nota de crédito, decidir «se cobra/se acredita» y validar un anticipo los hace una sola persona; ningún comando compara quién lo inició con quién lo cierra. | FIN:583-614, 642-683, 689-712, 727-776; PA:131-176; ANT:8-10 | Una persona con rol Finanzas (y la concesión de pago manual) registra un pago en efectivo que no existió, lo aplica a una deuda y la deuda desaparece; o la deuda se borra con una nota de crédito sin que nadie más lo vea. Solo queda la bitácora. | No |
| R-07 | **Nota de crédito = perdón de deuda con un solo permiso** (`finanzas.facturar`, sin pedir cobranza), motivo de 1 carácter como mínimo, sin tope ni aprobación; y no existe forma de anular una nota ya emitida. | FIN:689-712; `M024:46-61` (motivo 1 a 500; inmutable) | Quien tiene «facturar» baja a cero el saldo de cualquier cliente con motivo «x». Si se equivocó, la nota no se puede deshacer; solo se compensa con una nota de cargo. | No |
| R-08 | **Un pago puede registrarse con fecha atrás sin límite.** Solo se rechaza la fecha futura. | FIN:597 | Registrar hoy un pago «de hace seis meses» cambia el saldo corrido y el saldo inicial de estados de cuenta de periodos ya entregados al cliente, y puede dar por cumplida una promesa de pago vieja (FIN:510-511). No hay cierre de periodo. | No |
| R-09 | **Reversar un pago no tiene límite de antigüedad** ni de periodo cerrado. | FIN:642-683 | Un reverso de un pago antiguo mueve saldos históricos y la fecha del reverso cuenta en el día en que se hace (FIN:386), pero el pago original sigue en su fecha. | No |
| R-10 | **Quien registra el pago de efectivo también puede conciliarlo.** Registrar el pago pide `finanzas.leer` más la concesión de pago manual; recibir el conteo y conciliar piden `finanzas.cobranza`; el rol Finanzas trae todo. Solo se separa «quien entregó no confirma». | FIN:584-594; CAJA:72-128; `A/src/roles-propuestos.js:30-31` | Una persona registra el pago en efectivo, recibe el conteo (si no fue quien entregó) y concilia: el efectivo «cuadra» sin que nadie más lo mire. | No |
| R-11 | **Se conserva el descuento del anticipo aunque el anticipo se rechace o su pago se reverse.** El cargo ya emitido queda con el descuento y sin el pago que lo justificaba; solo se avisa. | PA:166-168, 201-217; `M233:21-24` | Recepción registra un anticipo, pasa la orden a producción (con descuento), Caja rechaza el anticipo: el cliente queda debiendo el importe con descuento, sin haber dado el anticipo. Decisión de David (2026-11-27), pero es una fuga de dinero que depende de que alguien lea el aviso. | No |
| R-12 | **El mismo permiso registra y valida un anticipo.** Registrar pide `ordenes.gestionar` o `finanzas.cobranza`; validar o rechazar pide `logistica.caja` o `finanzas.cobranza`; nada compara a las personas. | ANT:8-10; PA:131-176 | Una persona con `finanzas.cobranza` registra un anticipo y lo valida ella misma. | No |
| R-13 | **El servidor deja aplicar un pago a un cargo «por decidir»** (orden cancelada sin decisión); solo la pantalla lo evita. | DFIN:83-98; FIN:617-638 (sin revisión de «por decidir»); FIN:294-295 | Una llamada directa a la API aplica un pago sobre un cargo cuya decisión de cobranza no se ha tomado, saltándose la decisión. | No |
| R-14 | **Datos del paciente en las pantallas y búsquedas de cobranza**: la referencia del paciente se muestra y se busca en cuentas y cargos. | FIN:305, 335, 350 | Quien solo debería ver saldos (`finanzas.leer`) puede buscar por la referencia del paciente. (Duda: qué contiene esa referencia; regla de 2.0 sobre datos de pacientes.) | No |
| R-15 | **Quien custodia la caja ve el saldo esperado de cualquier cliente sin tener permiso de finanzas.** | LCAJA:700-705; `A/src/modulos/logistica/base.js:27-29` | Logística (permiso `logistica.caja`) ve cuánto debía la orden de cualquier cliente. Contradice la idea de «el dinero es un permiso aparte» (GEN-017). | No |
| R-16 | **La cuenta de una clínica completa llega a todo contexto con «ver precios» encendido**, no solo a la administración ni a los dentistas que pidieron cada orden. | CLI:36-38, 49-59 | Un asistente de clínica con precios visibles ve los importes, pagos y saldo de toda la clínica y el nombre de cada dentista. Es decisión de David (2026-10-22, comentario en CLI:36-37), pero choca con GEN-026. | No |

Otros puntos menores (sin caso de daño claro) están en las dudas: cliente dado de baja que aún recibe pagos o notas de
cargo (DU-11), valor de fábrica de 30 días (DU-12), descancelar con nota automática (DU-09).

## 4. Tabla de discrepancias para David

Las tres salidas de `REVIEW.md`: **(a)** prevalece la SPEC; **(b)** prevalece el código y se actualiza la SPEC; **(c)** manda el
cliente (fila en `docs/PREGUNTAS-CLIENTE.md`). No decido cuál tiene razón.

| # | Tema | SPEC aprobada de 2.0 | LID (código) | Salidas |
|---|---|---|---|---|
| D-1 | Cuándo nace la deuda | ORD-046 solo sella la fecha de entrega y ORD-121 deja el vencimiento a COB; CLI-060 describe que WL lo calcula al entregar, sin adoptarlo | El cargo nace **al pasar la orden a producción** y vence ese día más el plazo (INC:20-25; ORD:139-148); en la ruta heredada, al aprobar (TAB:695) | (a) COB decide el disparador; la SPEC lo difiere (CLI-060, ORD-121) y WL usa la entrega; (b) como LID; (c) el cliente |
| D-2 | Plazo de pago y valor de fábrica | CLI-060/D-CLI-16: plazo por orden, cliente y laboratorio, 30 días si falta; los 30 días son un valor sin confirmar, y en 2.0 sería configuración con fila en LISTA-ARRANQUE | LID guarda el plazo por cliente (editable en la ficha) y uno predeterminado en la política de crédito, **y la instalación carga 30 días de fábrica** (FAB:33; ORD:141-142; FIN:842) | (a) sin valor de fábrica, la política pendiente rechaza; (b) como LID; (c) el cliente |
| D-3 | Límite de crédito y bloqueo por adeudo | CLI-061: no se construyen | LID los tiene: aviso de tope (FIN:278,287-288) y bloqueo de aprobar órdenes con cargos vencidos (TAB:658-664; `captura-revision.js:143-145`), configurables y apagados de fábrica | (a) no se construyen; (b) se construyen como LID y se actualiza CLI-061; (c) el cliente |
| D-4 | Qué pasa con lo pagado en una orden cancelada | ORD-053: la cancelada conserva su importe, no cuenta en totales ni en saldos; lo pagado es de COB | LID: la cancelada **sí** cuenta en el saldo del cliente si quedó deuda; si no hay pagos aplicados se acredita sola; si hay pagos, queda «por decidir» (sección 5.5) | (a) como ORD-053: no cuenta en saldos; (b) como LID y se ajusta ORD-053; (c) el cliente |
| D-5 | Permiso del dinero | GEN-017: ver importes, ver saldos, registrar o borrar pagos son permisos distintos | LID parte el dinero en 7 permisos y el registro de pagos no es un permiso de rol sino una **concesión por persona** (MPG; FIN:590-594); y `logistica.caja` ve saldos esperados (R-15) | (a) los permisos de GEN-017 tal cual; (b) el modelo de LID; (c) el cliente |
| D-6 | Cuatro ojos | GEN-021: lo exige la SPEC de cada módulo, configurable | En cobranza no existe; sí existe fijo en Caja («quien entregó no confirma») y configurable en la concesión de pago manual (MPG:9-14) | (a) COB decide qué acciones lo llevan; (b) como LID (casi ninguna); (c) el cliente |
| D-7 | Cuenta de la clínica en el portal | GEN-026: el dentista de clínica ve solo lo que pidió (ola posterior) | LID abre la cuenta completa a quien tenga precios visibles (CLI:36-38) | (a) GEN-026; (b) como LID; (c) el cliente |
| D-8 | Caja con «corte» | GEN y COB aún no hablan de caja | LID **no tiene corte de caja**; tiene custodia de efectivo y conciliación | (a) COB define si hay corte; (b) como LID; (c) el cliente |

## 5. Requisitos minados (todos «por validar»)

Tipo: **R** = requisito (se dispara: «CUANDO … → ENTONCES …», con escenario «Ej.»); **I** = invariante (siempre cierto, sin
escenario). La columna «Prueba» dice qué archivo de `A/test-erp/` lo cubre **según su nombre y el documento de intención de
LID; no se leyó el cuerpo** («probable»). Todas las reglas están **por validar**.

### 5.1 Cargos (cuándo nace la deuda) y facturación no fiscal

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-001 | R | CUANDO una orden pasa a producción con importe congelado mayor que cero → ENTONCES nace su cargo por ese importe (ya con el descuento de pago anticipado si hay anticipo, ver 5.4), con fecha de emisión = hoy del laboratorio. Ej.: una orden de 1,000 pasa a producción → cargo de 1,000 emitido hoy. | INC:20-25; ORD:139-148 | `finanzas.test.js`, `captura-paridad-financiera.test.js` (probable) |
| MIN-COB-LID-002 | R | CUANDO la orden pasa por la ruta heredada (aprobar, orden no nacida en captura) con importe > 0 → ENTONCES el cargo nace al aprobar. Ej.: aprobar una orden antigua de 800 → cargo de 800 al aprobar. | TAB:695; ORD:133-138 | (probable) `finanzas.test.js` |
| MIN-COB-LID-003 | R | CUANDO el importe de la orden es cero → ENTONCES no nace cargo; la base rechaza un cargo si el total de la cotización es cero y ya hay uno (`CARGO_INCOMPATIBLE`). Ej.: orden de cortesía → sin cargo. | INC:25; `M225:63-66` | (probable) `captura-c2-pago-anticipado.test.js` |
| MIN-COB-LID-004 | R | CUANDO se intenta pasar a producción una orden que ya tiene cargo y aún no está congelada → ENTONCES 409 `CARGO_PREVIO_INCOMPATIBLE`. | INC:19-22 | no identificada |
| MIN-COB-LID-005 | I | Una orden tiene a lo más **un** cargo de tipo orden. | `M024:38` | (probable) `finanzas.test.js` |
| MIN-COB-LID-006 | I | Un cargo no se edita ni se borra; su importe, cliente y vencimiento quedan fijos. Los ajustes son notas de crédito, notas de cargo o pagos. | `M024:44`; FIN:717 | (probable) `finanzas-folios-aplicaciones.test.js` |
| MIN-COB-LID-007 | I | Importe del cargo mayor que cero con dos decimales; moneda única «MXN»; vencimiento no anterior a la emisión; folio con prefijo CAR- (orden) o NCA- (nota de cargo). | `M024:23-43` | (probable) |
| MIN-COB-LID-008 | R | CUANDO nace un cargo → ENTONCES su vencimiento = fecha de emisión + días de crédito del cliente, o los días predeterminados de la política de crédito del laboratorio si el cliente no tiene; si la política no está configurada → 409 `CONFIGURACION_PENDIENTE` y no nace el cargo. Ej.: cliente con 20 días, cargo del 1 → vence el 21. | ORD:140-148; FIN:841-843 | (probable) `finanzas.test.js` |
| MIN-COB-LID-009 | I | El vencimiento se fija al crear el cargo y no cambia aunque después cambie el plazo del cliente. | FIN:545-546; `M024:44` | (lectura del minero) |
| MIN-COB-LID-010 | R | CUANDO una persona con permiso de facturar emite una **nota de cargo** (cargo sin orden) → ENTONCES nace un cargo con concepto de 1 a 300 caracteres e importe > 0, vencimiento igual que 008, sin aplicar anticipos automáticamente (se aplican desde Pagos). Ej.: cargo de 150 por «reposición de caja de envío». | FIN:831-855 | (probable) `finanzas.test.js` |
| MIN-COB-LID-011 | R | CUANDO nace el cargo de una orden → ENTONCES se aplican solos a ese cargo los pagos del cliente que aún tengan remanente (anticipos), del más antiguo al más nuevo (fecha de recepción, luego número de pago), empezando por el anticipo ligado a esa orden; los anticipos ligados a otra orden no se tocan. Ej.: cliente con 300 sin aplicar y cargo de 1,000 → quedan 300 aplicados y 700 de saldo. (lectura del minero: no recorre cargos anteriores; solo el cargo nuevo.) | ORD:149-165 | (probable) `finanzas.test.js` |
| MIN-COB-LID-012 | I | No hay facturación fiscal: ni CFDI, ni timbrado, ni datos fiscales del cliente; el permiso «facturar» solo autoriza notas internas. Los folios (CAR-, NCA-, NCR-, PAG-, COB-) no son fiscales y pueden tener huecos. El IVA no se calcula (solo una preferencia de presentación). Confirmado. | FIN:30, 685-688; `M024:6`; `M029:10`; `M073:9-11`; AB:14-15, 39-44; `M248:9` | (probable) `finanzas-fase2.test.js` (rechazo de IVA en cuentas por pagar) |

### 5.2 Pagos (formas, parciales, aplicación a varias órdenes, sobrepago, saldo a favor)

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-013 | R | CUANDO una persona interna con `finanzas.leer` y la **concesión de pago manual** en su contexto registra un pago → ENTONCES queda registrado a nombre del cliente indicado, con quién y en qué contexto. Sin la concesión → 403 `FACULTAD_PAGO_REQUERIDA`. Ej.: recepcionista sin concesión intenta registrar → 403. | FIN:583-594; `A/src/order-access.js:71-74` | `finanzas-facultad-autoconcesion.test.js`, `finanzas.test.js` (probable) |
| MIN-COB-LID-014 | R | CUANDO el contexto de quien registra está ligado a un cliente (recepción) y el pago es de otro cliente → ENTONCES 403 `CLIENTE_FUERA_DE_CONTEXTO`. | FIN:593 | (probable) |
| MIN-COB-LID-015 | I | Las únicas formas de pago manual son **efectivo y transferencia**; la transferencia exige referencia. | FIN:585,587; `M024:67,72`; `A/src/order-access.js:73` | (probable) |
| MIN-COB-LID-016 | R | CUANDO la fecha de recepción es posterior a hoy (fecha del laboratorio) → ENTONCES 422 `FECHA_FUTURA`. No hay límite hacia atrás (ver R-08). | FIN:597 | `captura-resp-fechas-cobros.test.js` (probable) |
| MIN-COB-LID-017 | I | Importe del pago: texto con hasta 12 enteros y 2 decimales, mayor que cero; en la base `numeric(14,2)`. Nunca se redondea un tercer decimal en silencio. | FIN:38-41; `M024:66` | (probable) |
| MIN-COB-LID-018 | R | CUANDO un pago trae aplicaciones → ENTONCES cada cargo debe ser del mismo cliente (422 `CARGO_AJENO`), cada aplicación no excede el saldo del cargo (422 `APLICACION_EXCEDE_SALDO`), la suma no excede el importe del pago (422 `APLICACION_EXCEDE_PAGO`), sin cargo repetido y máximo 100. Ej.: un pago de 500 aplicado a dos órdenes del mismo cliente: 300 y 200. | DFIN:83-98; FIN:42-43 | `finanzas-folios-aplicaciones.test.js` (probable) |
| MIN-COB-LID-019 | R | CUANDO el pago es mayor que lo aplicado → ENTONCES la diferencia queda como **remanente** del pago (anticipo o saldo a favor del cliente); no se devuelve dinero y no hay forma de devolverlo en el sistema. Ej.: pago de 900 aplicado 700 → 200 de saldo a favor. | DFIN:28-31; FIN:543-544; `M069:9-10` | (probable) `finanzas.test.js` |
| MIN-COB-LID-020 | R | CUANDO se aplica el remanente de un pago existente (permiso de cobranza) → ENTONCES rigen las mismas validaciones que 018, con el remanente como tope; pago reversado → 409 `PAGO_REVERSADO`; debe traer al menos una aplicación. | FIN:617-638 | `finanzas-folios-aplicaciones.test.js` (probable) |
| MIN-COB-LID-021 | I | Un cargo nunca queda con saldo negativo, un pago nunca aplica más de su importe ni queda con aplicaciones netas negativas, y el pago y el cargo de una aplicación son del mismo cliente. La base lo comprueba al cerrar la transacción y el comando lo adelanta para dar un rechazo de negocio (409 `SALDO_CAMBIO`). | `M024:111-127`; DFIN:65-71; `M073:12-13` | (probable) |
| MIN-COB-LID-022 | I | Saldo del cargo = importe − suma de aplicaciones (con signo) − suma de notas de crédito. Nunca se guarda: se deriva. Saldo neto del cliente = cargos − notas de crédito − pagos + reversos. | DFIN:4-9, 15-19; `M024:5-6` | `finanzas.test.js` (probable) |
| MIN-COB-LID-023 | I | Estado del pago derivado: «reversado», «aplicado» (sin remanente), «parcial» o «sin aplicar»; un pago reversado no tiene remanente. | DFIN:28-34 | (probable) |
| MIN-COB-LID-024 | I | Pagos, aplicaciones y notas son un libro de solo alta: un pago admite una única marca de reverso; nada se borra ni se edita. | `M024:61,86-95,109` | (probable) |
| MIN-COB-LID-025 | R | CUANDO se sube un comprobante a un pago → ENTONCES se adjunta al pago ya registrado: ver lo lee quien tiene `finanzas.leer`, subir `finanzas.cobranza`, retirar `finanzas.reversar`. | FIN:158-161 | no identificada |
| MIN-COB-LID-026 | I | (lectura del minero) El servidor no pide ni propone importes a aplicar; la «distribución automática» es solo de la pantalla y evita lo por decidir. | FIN:294-295 | — |

### 5.3 Reversos y notas de crédito (quién los hace)

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-027 | R | CUANDO una persona con `finanzas.reversar` reversa un pago con motivo (1 a 500 caracteres) → ENTONCES se crean aplicaciones negativas que devuelven el saldo a cada cargo y se marca el pago como reversado con quién, cuándo y por qué; el pago no se borra. **No se pide una segunda persona.** Ej.: pago de 500 aplicado a un cargo → el cargo recupera 500 de saldo. | FIN:642-683 | `finanzas.test.js` (probable) |
| MIN-COB-LID-028 | R | CUANDO se reversa un pago ya reversado → ENTONCES 409 `YA_REVERSADO`. | FIN:656 | (probable) |
| MIN-COB-LID-029 | R | CUANDO el pago concilia efectivo de Caja → ENTONCES el reverso se rechaza (409 `EFECTIVO_CONCILIADO`) hasta reabrir la conciliación con motivo; la base lo repite. | FIN:660-664; `M073:1-8`; `M244:24-33` | `finanzas-efectivo-conciliado.test.js` |
| MIN-COB-LID-030 | R | CUANDO el pago reversado era el anticipo de una orden → ENTONCES el anticipo pasa a «rechazado» en la misma transacción, con evento en la orden y aviso a quien tiene `finanzas.reversar`; el cargo ya emitido con descuento no se toca. | FIN:651,673; PA:188-217; `M233:1-4` | `anticipo-reverso-a1.test.js`, `anticipo-reverso-produccion-a1.test.js` |
| MIN-COB-LID-031 | R | CUANDO se reversa un pago → ENTONCES se avisa («Pago reversado») a quien tiene `finanzas.leer`, con el motivo recortado a 200 caracteres. | FIN:678-679; `A/src/avisos-catalogo.js:108` | (probable) |
| MIN-COB-LID-032 | R | CUANDO una persona con `finanzas.facturar` emite una **nota de crédito** sobre un cargo, con motivo (1 a 500) y un importe > 0 que no exceda el saldo vigente → ENTONCES baja el saldo del cargo; si lo excede → 422 `NOTA_EXCEDE_SALDO`. Folio NCR-. Se permiten notas parciales y varias por cargo. Ej.: cargo con saldo 400, nota de 150 → saldo 250. | FIN:685-712; `M024:46-61,128-139`; `M073:9-11` | `finanzas.test.js` (probable) |
| MIN-COB-LID-033 | I | Una nota de crédito no se edita, no se borra y **no existe comando para anularla**. (lectura del minero: se compensa con una nota de cargo.) | `M024:61`; FIN (sin comando de anulación) | — |
| MIN-COB-LID-034 | I | Las notas de crédito y de cargo se fechan en el día del laboratorio en que se registran; una nota de un periodo posterior resta en ese periodo y no reexpresa uno ya informado. | FIN:382; NETO:2-5 | (probable) |

### 5.4 Anticipos (validado, reversado) — la promoción en sí es **propia del cliente**

Un **anticipo** de LID es un pago ligado a una orden concreta, con descuento, que Recepción registra y Caja valida. No es
lo mismo que el «saldo a favor» de 019 (un pago sin aplicar). El mecanismo (pago ligado a la orden, validación de Caja,
rechazo que reversa) podría reutilizarse; **el descuento y su porcentaje son propios del cliente**.

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-035 | I | El porcentaje del descuento por pago anticipado es un dato de Configuración **sin valor de fábrica**; sin él no hay descuento ni se puede registrar el anticipo (422 `SIN_PORCENTAJE`). [propia del cliente] | PA:9, 25-28, 90; `A/src/ajustes/base.js:46-48` | `captura-c2-pago-anticipado.test.js` |
| MIN-COB-LID-036 | R | CUANDO la cotización muestra la opción de pago anticipado → ENTONCES dice si aplica o el motivo por el que no: sin porcentaje, orden cerrada, ya en producción (o anticipo rechazado), sin cotización completa, o **el cliente tiene saldo** (cualquier cargo con saldo, vencido o no, incluido lo por decidir). Ej.: cliente con un cargo de 50 pendiente → «no aplica: adeudo». | PA:29-33, 60-78 | `captura-c2-pago-anticipado.test.js` |
| MIN-COB-LID-037 | R | CUANDO Recepción (o Finanzas) registra el anticipo → ENTONCES se exige: contexto interno con la concesión de pago manual, orden abierta y antes de producción, cotización vigente (si cambió, 409), sin otro anticipo vigente, cliente sin saldo (se revisa de nuevo ya con la cuenta bloqueada), importe **exacto** = total de la cotización menos el descuento, fecha no futura. Crea el pago y el anticipo «por validar», anota evento en la orden y bitácora, y avisa a Caja. Ej.: total 1,000 con descuento del X% → el anticipo debe ser justo el total con descuento; otra cifra → 422 `ANTICIPO_NO_CUBRE`. | PA:81-123; ANT:33-39 | `captura-c2-pago-anticipado.test.js` |
| MIN-COB-LID-038 | I | El descuento = importe de la cotización × porcentaje, redondeado a centavos en la base; total = cotización − descuento; los tres con dos decimales. (lectura del minero: el redondeo de la base lleva la mitad hacia arriba.) | PA:38-41; `M225:7-9,19` | (probable) |
| MIN-COB-LID-039 | I | Un solo anticipo vigente por orden (el rechazado queda como historia). | `M225:23-24` | (probable) |
| MIN-COB-LID-040 | R | CUANDO Caja (o Finanzas) valida un anticipo «por validar» → ENTONCES pasa a «validado»; si su pago ya está reversado → 409 `PAGO_REVERSADO`. Solo se revisa una vez (salvo 043). | PA:139-145; `M225:26-39` | `anticipo-reverso-a1.test.js` |
| MIN-COB-LID-041 | R | CUANDO Caja rechaza un anticipo con motivo → ENTONCES se desaplican sus aplicaciones, se reversa el pago (sin sobrescribir un reverso previo), el anticipo queda «rechazado», se anota evento y se avisa a quien tiene `finanzas.reversar`; si el efectivo está conciliado → 409 `EFECTIVO_CONCILIADO`. | PA:146-171 | `finanzas-anticipo-cancelacion.test.js` (probable) |
| MIN-COB-LID-042 | R | CUANDO la orden pasa a producción con un anticipo vigente (por validar o validado) cuyo pago cubre el total con descuento → ENTONCES el cargo nace con el importe descontado y el pago del anticipo se aplica primero; si Caja aún no validó, pasa igual con el descuento. | PA:7-8, 180-186; INC:24-26 | `captura-c2-pago-anticipado.test.js` |
| MIN-COB-LID-043 | R | CUANDO el anticipo se rechaza (por Caja o por reverso en Finanzas) después de que el cargo salió con el descuento → ENTONCES el cargo **conserva** el descuento y el aviso lo dice; un anticipo validado cuyo pago se reversa pasa a «rechazado». Ver R-11. | PA:166-168, 201-217; `M233:5-24` | `anticipo-reverso-produccion-a1.test.js` |
| MIN-COB-LID-044 | I | Estas rutas son internas: el portal de clínicas y dentistas no ve el anticipo. | ANT:1-2 | — |

### 5.5 «Decisión de cobranza por decidir» y su reversión

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-045 | I | Un cargo está **«por decidir»** cuando su orden fue cancelada antes de llegar a producción (sin ninguna unidad), el cargo tiene saldo > 0 y cobranza no ha decidido «se cobra» (o la revirtió). Ocurre porque la nota de crédito automática no se emite si ya había un pago aplicado por una persona. | NETO:48-78; `M069:1-15`; `M070:53-55` | `finanzas-vencidos-por-decidir.test.js` |
| MIN-COB-LID-046 | I | Lo por decidir **sigue en el saldo** del cliente pero queda **fuera** de los vencidos, de los tramos de antigüedad (va aparte como «Orden cancelada · por decidir»), de los contadores, del aviso de vencidos, del bloqueo por vencido, del estado de cobro y del portal (que lo llama «en revisión»). Saldo = corriente + vencido + por decidir. | FIN:71-77, 267-274, 556-561; TAB:514-528; CRM:73-93; ORD:49-61; CLI:44-48 | `finanzas-vencidos-por-decidir.test.js` |
| MIN-COB-LID-047 | R | CUANDO cobranza decide **«se cobra»** con motivo (1 a 500) → ENTONCES el cargo deja de estar por decidir y su saldo completo vuelve a los tramos y a los vencidos desde ese instante; importe y vencimiento del cargo no cambian; se guarda quién, cuándo y por qué. Ej.: orden cancelada con pago de 100 sobre cargo de 1,000 → «se cobra» → 900 vuelven a la cartera. | FIN:727-776 (decisión), 716-718; `M069:56-57` | `finanzas-decision-cobranza.test.js` |
| MIN-COB-LID-048 | R | CUANDO cobranza decide **«se acredita»** → ENTONCES se emite, en la misma operación, una nota de crédito por todo el saldo (motivo «Cobranza decide acreditar el saldo: …», recortado a 500) y el saldo queda en cero. Pide **cobranza y facturar**; sin facturar → 403 antes de escribir nada. La devolución de dinero queda fuera. | FIN:733-737, 748-756; `M069:58-63`; `A/src/dominio/finanzas.js:14` | `finanzas-decision-acreditar.test.js` |
| MIN-COB-LID-049 | R | CUANDO se decide sobre un cargo que no está por decidir → ENTONCES 409 `NO_POR_DECIDIR`; si dos «se cobra» llegan a la vez, la segunda se rechaza. La base repite todas estas reglas. | FIN:744-746, 758; `M069:38-68`; `M070:56-87` | `finanzas-decision-movimientos.test.js` (probable) |
| MIN-COB-LID-050 | R | CUANDO cobranza **revierte** una decisión «se cobra» con motivo → ENTONCES el saldo vuelve a «por decidir», la decisión original queda intacta y la reversión es su propio registro; una «se acredita» no se revierte (409 `NO_REVERSIBLE`); una decisión se revierte una sola vez (409 `YA_REVERTIDA`); y solo si **después de la decisión no hubo pagos, reversos de pago ni notas de crédito** sobre ese cargo (409 `MOVIMIENTOS_POSTERIORES`). | FIN:778-829; `M070:1-43` | `finanzas-decision-reversion.test.js`, `finanzas-decision-movimientos.test.js` |
| MIN-COB-LID-051 | I | Revertida una decisión, cobranza puede decidir otra vez; el sistema numera la «ronda» de cada decisión y permite una «se cobra» vigente por cargo y ronda. | `M070:45-51,71-72` | (probable) |
| MIN-COB-LID-052 | I | Decisión y reversión son solo de alta, se registran en bitácora (quién, cuándo, motivo, importe) y solo las crean sus comandos. | `M069:36,41-43`; `M070:28,33-35`; FIN:765-771, 822-824 | (probable) |
| MIN-COB-LID-053 | R | CUANDO una orden se cancela **antes de producción** → ENTONCES (a) se desaplican los anticipos que el propio sistema aplicó al crear el cargo (aplicaciones negativas); (b) si no queda nada aplicado y quien cancela tiene cobranza y facturar → nota de crédito automática por todo el saldo; (c) si quien cancela no tiene esos permisos el saldo queda por decidir y se avisa; (d) si quedaron pagos aplicados por una persona no hay nota: queda por decidir y se avisa a cobranza. | TAB:785-823; CAN:12-33; DFIN:12-14 | `finanzas-anticipo-cancelacion.test.js`, `finanzas-nota-solo-finanzas.test.js` |
| MIN-COB-LID-054 | R | CUANDO una orden se cancela **en producción** (con unidades) → ENTONCES no se anula ningún pago ni cargo; se avisa a cobranza («Cobranza debe resolver los movimientos existentes»). Igual al cancelar un trabajo en producción y al descancelar una orden (no se restauran ni se revierten movimientos). | CAN:18; `captura-cancelacion-trabajo.js:65-66`; `captura-cancelacion.js:56,60` | (probable) |

### 5.6 Saldos, antigüedad y vencimientos

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-055 | I | Estado del cargo, a la fecha del laboratorio: **pagado** (saldo ≤ 0), **vencido** (saldo > 0 y vencimiento anterior a hoy; el día de vencimiento todavía es corriente) o **corriente**. Días vencidos = hoy − vencimiento, mínimo 0. | DFIN:35-37; FIN:176 | `finanzas.test.js` (probable) |
| MIN-COB-LID-056 | I | Todas las fechas de corte son las del laboratorio (zona IANA de configuración del servidor), nunca la del navegador. | COM:264-267; FIN:249-250 | (probable) |
| MIN-COB-LID-057 | R | CUANDO se pide la antigüedad de saldos → ENTONCES se agrupa por tramos con límites configurables (1 a 8 límites crecientes entre 1 y 3650 días; ej. 30/60/90 → Corriente, 1–30, 31–60, 61–90, más de 90), por tramo y por cliente; total = tramos + por decidir. **Los límites no traen valor de fábrica**: sin ellos 409 `CONFIGURACION_PENDIENTE`. | DFIN:114-126; FIN:93-148, 360-364; AJ:14-18 | `finanzas.test.js` (probable) |
| MIN-COB-LID-058 | R | CUANDO se consultan las cuentas por cobrar → ENTONCES cada cliente muestra saldo, vencido, corriente, por decidir, anticipos (remanentes), cargos abiertos y vencidos, días máximos de mora, revisión de la cuenta y bandera «excede límite» (solo si la política pide avisar). Lista de 1,000 como máximo; cargos de 500 con marca `truncated`; estados de cuenta de 2,000 movimientos. | FIN:262-289, 329-353, 414 | (probable) |
| MIN-COB-LID-059 | R | CUANDO se pide el **estado de cuenta** de un cliente por periodo → ENTONCES trae saldo inicial, movimientos con signo (cargos y notas de cargo +; notas de crédito y pagos −; reversos de pago +), saldo corrido, saldo final y las aplicaciones del periodo; el servidor comprueba que saldo final = saldo inicial + movimientos. «Desde» posterior a «hasta» → 400. | FIN:369-416 | `finanzas.test.js` |
| MIN-COB-LID-060 | I | Los contadores y el resumen cuentan pagos del mes, tendencia de 6 meses (cargos, notas, pagos y saldo de cierre por mes) y pagos recientes, siempre por fecha de negocio. | FIN:216-257 | `inteligencia-finanzas.test.js` (probable) |
| MIN-COB-LID-061 | R | CUANDO la política de crédito pide avisar y el saldo de un cliente excede su límite de crédito → ENTONCES la lista de cuentas marca «excede límite». No bloquea nada. | FIN:278, 286-288 | no identificada |
| MIN-COB-LID-062 | R | CUANDO la política de crédito tiene «bloquear con vencido» encendido y el cliente tiene algún cargo vencido (sin contar lo por decidir) → ENTONCES no se acepta ni aprueba una orden nueva suya (409 `CLIENTE_CON_VENCIDO`). La política es obligatoria de declarar: sin ella 409. | TAB:650-664; `A/src/dominio/captura-revision.js:143-145` | (probable) `finanzas.test.js` |

### 5.7 Cobranza (casos y gestiones) y aviso de saldos vencidos

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-063 | R | CUANDO cobranza abre o cambia un **caso** (uno por cliente: prioridad alta/media/baja y responsable) → ENTONCES el responsable debe ser un usuario activo con permiso de cobranza (422 `RESPONSABLE_INVALIDO`) y se controla por revisión (409 `REVISION_CAMBIO`). Folio COB-. | FIN:528-537, 857-886; `M029:13-42` | `finanzas.test.js` |
| MIN-COB-LID-064 | R | CUANDO se registra una **gestión** (solo alta) → ENTONCES lleva tipo del catálogo `tipos_gestion_cobranza` (existente y activo), resultado «pendiente», «promesa» o «incobrable», nota (1 a 2000), y la promesa exige fecha e importe; fechas de promesa y próxima acción no anteriores a hoy. **No envía nada** (ni correo ni llamada): solo registra que ocurrió. | FIN:888-917; `M029:44-67` | `finanzas.test.js` |
| MIN-COB-LID-065 | I | «Incobrable» es solo una marca de gestión: no castiga saldos ni tiene efecto contable o fiscal (pendiente de política del negocio). «Pagado» no se captura: resulta de saldo cero. | `M029:5-8` | — |
| MIN-COB-LID-066 | I | La promesa de pago se evalúa sola: **cumplida** si los pagos vigentes del cliente entre la fecha del contacto y la fecha prometida suman al menos lo prometido; **incumplida** si la fecha ya pasó sin cumplirse; si no, **vigente**. | FIN:508-511 | (probable) |
| MIN-COB-LID-067 | R | CUANDO se evalúa el aviso de saldos vencidos (botón con `finanzas.cobranza` o tarea programada, que viene apagada) → ENTONCES se crea un aviso por cliente con cargos vencidos y por día del laboratorio, para quien tiene `finanzas.leer`, **sin importes**; con un candado para que botón y tarea no lo repitan. | FIN:545-581 | (probable) |

### 5.8 Caja y conciliación (frontera; registrar y entregar son de logística)

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-068 | I | «Caja» es **custodia del efectivo que cobra el mensajero** y su entrega a Finanzas; **no es un pago y no mueve saldos**. Los pagos los registra Finanzas aparte; la caja solo confirma lo contado y luego se vincula a un pago ya registrado. **No existe corte de caja, cierre de día ni arqueo** (búsqueda sin resultados). | CAJA:9-11 | `erp-caja-dinero.e2e.mjs` (probable) |
| MIN-COB-LID-069 | R | CUANDO Finanzas (cobranza) recibe el efectivo entregado → ENTONCES registra el monto contado; la diferencia = contado − declarado; con diferencia el motivo es obligatorio (422 `MOTIVO_REQUERIDO`) y queda «diferencia»; sin diferencia, «recibido». **Quien entregó no puede confirmar la recepción** (409 `SEGREGACION_FUNCIONES`). Ej.: declarado 500, contado 480 → diferencia −20 con motivo. | CAJA:72-93 | `erp-caja-dinero.e2e.mjs` (probable) |
| MIN-COB-LID-070 | R | CUANDO Finanzas concilia un efectivo recibido o con diferencia con un pago → ENTONCES el pago debe existir, ser en **efectivo**, vigente (no reversado), del **mismo cliente**, **por el mismo importe contado** y con fecha de recepción no anterior al día del cobro; un pago concilia a lo más un efectivo. Conciliar no crea ni aplica pagos y no cambia saldos. | CAJA:100-128; `M244:35-40` | `finanzas-efectivo-conciliado.test.js` |
| MIN-COB-LID-071 | R | CUANDO Finanzas **reabre** una conciliación con motivo → ENTONCES el efectivo vuelve a «recibido» (o «diferencia»), se desvincula el pago y se avisa a quienes concilian (menos a quien reabrió, sin montos); es la única salida de «conciliado». Volver a conciliar resuelve ese aviso. | CAJA:140-162, 123-125; `M244:24-33` | `finanzas-efectivo-conciliado.test.js` |
| MIN-COB-LID-072 | I | Estados del efectivo y sus transiciones fijas (en custodia → entregado → recibido o diferencia → conciliado; solo la reapertura sale de conciliado); importe, origen, entrega y recepción son inmutables; la base lo repite. | `M244:10-42`; CAJA:60,78,107 | (probable) |
| MIN-COB-LID-073 | R | CUANDO el mensajero registra un cobro de una orden → ENTONCES se guarda el **saldo esperado** de la orden en ese instante (suma de saldos de sus cargos), sin bloquear ni rechazar el cobro; Caja compara siempre contra ese valor, no contra el saldo de hoy; nulo si no hay orden o cargos («Sin saldo»), nunca se rellena después. Lo ven quienes tienen `logistica.caja` o `finanzas.leer`. Ver R-15. | `M244:1-8`; `A/src/modulos/logistica/base.js:348-354`; CAJA:42-45; LCAJA:697-705 | (probable) |
| MIN-COB-LID-074 | I | El efectivo entregado y no recibido se suma como «efectivo por recibir» en los contadores de Finanzas. | FIN:198-199 | (probable) |

### 5.9 Idempotencia, concurrencia y redondeo

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-075 | I | Todo comando de dinero lleva clave de idempotencia por persona; repetir la misma clave y el mismo cuerpo devuelve el mismo resultado sin volver a ejecutar; la misma clave con otro cuerpo → 409 `OPERACION_REUTILIZADA`; un rechazo de negocio también se guarda y se repite igual. | COM:94-113; CMD:45-110 | (probable) |
| MIN-COB-LID-076 | I | Todo comando de dinero sobre un cliente recibe la **revisión esperada de su cuenta**, la bloquea primero y la avanza al terminar; si cambió → 409 `SALDO_CAMBIO`. Orden de bloqueo común: orden (si aplica) → cuenta → pago/cargo. Un deadlock se reintenta hasta 3 veces. | DFIN:45-63; FIN:650-653, 697, 742; PA:84-87; CMD:9-11,35-44 | (probable) `finanzas-folios-aplicaciones.test.js` |
| MIN-COB-LID-077 | I | El dinero va como texto en la API y en `numeric(14,2)` en la base; la aritmética se hace en la base; nunca flotante; los importes los decide el servidor. | DFIN:4-5; FIN:38-41; `M024:29,66` | (probable) |
| MIN-COB-LID-078 | I | El redondeo explícito es solo el del descuento por anticipo (a centavos); en el resto el importe se rechaza si trae un tercer decimal. | PA:38-41; FIN:38-41 | (probable) |

### 5.10 Bitácora y avisos

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-079 | I | Cada comando de dinero deja una entrada de bitácora **en la misma transacción** (quién, operación, módulo, entidad, acción y un resumen cerrado: folios, importes como texto, motivo); si falla, todo se revierte. (lectura del minero: no leí la tabla de bitácora ni sus privilegios.) | COM:208-214; FIN:609,633,676,707,765-771,822-824,850,913; CMD:109 | (probable) |
| MIN-COB-LID-080 | I | Los avisos financieros salen al panel para quien tiene el permiso de su audiencia: pago reversado y saldo vencido (`finanzas.leer`); orden cancelada, trabajo cancelado, orden descancelada, efectivo por recibir y conciliación reabierta (`finanzas.cobranza`); anticipo por validar (`logistica.caja`); anticipo rechazado (`finanzas.reversar`). Un aviso no lleva importes cuando su audiencia es amplia. | `A/src/avisos-catalogo.js:26,99-114`; FIN:547-548 | (probable) |

### 5.11 Permisos por rol

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-081 | I | Permisos de cobranza (alcance de laboratorio, evaluados en servidor en cada lectura y comando): **leer** todo = `finanzas.leer`; **registrar pago manual** = `finanzas.leer` + concesión por persona; **aplicar remanente, casos, gestiones, «se cobra», revertir, aviso de vencidos, recibir/conciliar/reabrir caja** = `finanzas.cobranza`; **reversar pago** = `finanzas.reversar`; **notas de crédito y de cargo** = `finanzas.facturar`; **«se acredita»** = cobranza + facturar; **configurar** = `finanzas.configurar` o `configuracion.gestionar`; **validar/rechazar anticipo** = `logistica.caja` o `finanzas.cobranza`; **registrar anticipo** = `ordenes.gestionar` o `finanzas.cobranza` (+ concesión). | FIN:20-29, 57-65; ANT:8-10; AJ:7-8; `A/src/modulos/logistica/base.js:15-29` | `finanzas.test.js`, `finanzas-fase2.test.js` (probable) |
| MIN-COB-LID-082 | I | Los permisos propuestos de partida (el laboratorio los ajusta; «P5 sigue abierto»): el rol **Finanzas** trae leer, facturar, cobranza, reversar y configurar; **Logística** trae `logistica.caja`; **Atención a clientes** (recepción) trae `ordenes.gestionar` pero **no** trae pagos; **Dirección** y **Administración** traen casi todo (sin accesos; Dirección sin «política de pagos manuales»). Coordinación y técnico reciben 403 en las lecturas de Finanzas. | `A/src/roles-propuestos.js:10-58` | `finanzas.test.js` (probable) |
| MIN-COB-LID-083 | R | CUANDO se concede o retira la facultad de pago manual → ENTONCES la concede solo una persona con la facultad de delegar y **nadie se la concede ni se la retira a sí mismo** (regla encendida de fábrica; apagarla exige motivo y queda como excepción en bitácora); la base lo repite. | MPG:9-35; `M073:14-16` | `finanzas-facultad-autoconcesion.test.js` |
| MIN-COB-LID-084 | I | Los contextos que pueden recibir la facultad de pago manual son los internos (administrador, personal, técnico), no los de dentistas ni clínicas. | FIN:34, 47-55; `A/src/order-access.js:71-74` | (probable) |
| MIN-COB-LID-085 | I | Sin la configuración de fábrica de la **política de crédito** no se crean cargos ni se aprueban órdenes (409 `CONFIGURACION_PENDIENTE`), pero la instalación **carga** una de partida (plazo de 30 días, aviso de tope encendido, bloqueo apagado) por decisión de David del 2026-11-27. | FAB:1-5,33; AB:49-50; ORD:140; TAB:654 | (probable) |

### 5.12 Lo que ve el cliente en el portal

| ID | Tipo | Regla | Dónde | Prueba |
|---|---|---|---|---|
| MIN-COB-LID-086 | R | CUANDO el dentista independiente o la administración de una clínica abren «Mi cuenta» → ENTONCES ven su saldo, lo vencido (sin lo por decidir), el saldo «en revisión», el estado de cobro, la lista de sus órdenes (con dentista, importe, pagos, notas de crédito y saldo) y sus últimos 50 pagos vigentes (folio, fecha, monto, método). Ej.: cliente con una orden de 1,000 y un pago de 300 → ve saldo 700. | CLI:34-64 | (probable) |
| MIN-COB-LID-087 | R | CUANDO un dentista o personal **de una clínica** pide su cuenta → ENTONCES solo la ve si ve importes y la clínica tiene confirmada su configuración de portal con «estado de cuenta» visible (decisión de David, 2026-10-22); si no → 403. | CLI:36-43 | (probable) |
| MIN-COB-LID-088 | I | El cliente se toma del contexto de la sesión (que pertenece a la persona autenticada), nunca del cuerpo ni de la URL; el portal no ve folios internos de reversos, motivos ni notas internas. | `A/src/customer-access.js:14-45`; CLI:34-35,60-62 | (probable) |
| MIN-COB-LID-089 | I | El portal no ve un pago reversado en su lista de pagos; sí ve el efecto en saldos. (lectura del minero.) | CLI:60-62 | — |
| MIN-COB-LID-090 | R | CUANDO el laboratorio ve la cuenta de un cliente en Dentistas (vista interna) → ENTONCES muestra saldo, vencido, por decidir, cargos y notas del mes, último pago y hasta 100 movimientos (cargo, pago, reverso con motivo, nota de crédito), solo con permiso de economía. | `A/src/modulos/dentistas.js:140-177` | (probable) |
| MIN-COB-LID-091 | I | El estado de cobro de una orden (sin cargo, pagado, por decidir, vencido, pendiente) y el del cliente (sin cargos, al corriente, pendiente, vencido) se derivan; lo por decidir nunca es «vencido» ni «pendiente». | ORD:56-61; CRM:87-93 | (probable) |
| MIN-COB-LID-092 | I | El aviso de saldo vencido que recibe el laboratorio no lleva importes; los importes solo se ven con permiso de economía (Cuentas por cobrar). | FIN:547-548, 567-568 | (probable) |

## 6. Pertenece a otros módulos o a la ola 2 (no se minó; solo se separa)

| Qué | Dónde está en LID | Va a |
|---|---|---|
| **Cuentas por pagar** (facturas de proveedores, conciliación a tres vías, pagos a proveedor, excedentes, política de pagos manuales) | `A/src/modulos/finanzas-cxp.js`, `A/src/dominio/finanzas-cxp.js`, migraciones 034, 074-079, `AJ:27-43`; contadores en FIN:190-197 | PAG, ola 2 |
| **Notas de crédito de proveedor y devoluciones a proveedor** — OJO: el archivo `finanzas-notas-credito.js` **no es de clientes**; es de proveedores (anulación de devolución con «otra persona», reembolso) | `A/src/modulos/finanzas-notas-credito.js` | PAG, ola 2 (y inventarios) |
| **Cobro en ruta del mensajero** y **custodia del efectivo** (registrar el cobro, entregarlo, alertas de efectivo sin entregar) | CAJA:21-69 (registrar y entregar), 164-200 (alertas); `A/src/modulos/logistica/comandos-salida.js:812`; `logistics_cash_custody` | Logística, ola 2 |
| **Nómina y destajo** (pago de nómina productiva, cuatro ojos de nómina) | `AJ` no; `A/src/ajustes/destajo.js`; pestaña Nómina | Nómina |
| **Reportes e inteligencia**: ingreso neto, ventas, «días promedio de cobro», rentabilidad, valuación de inventario, activos y depreciación, alertas de cartera | `NETO`; `A/src/modulos/finanzas-analisis.js`; `A/src/ajustes/inteligencia.js:47-51`; FIN:216-257 (resumen) | REP / reportes, ola 1b (lo de inventario, activos y depreciación es de INV y EQU, ola 2) |
| **Facturación fiscal (CFDI)** | no existe en LID | no aplica (ver MIN-COB-LID-012) |
| **Plazo y condiciones comerciales del cliente** (ficha) | `customer_profiles.credit_days/credit_limit` | CLI (CLI-060) y COB |
| **Cotización y precio de la orden** | `A/src/dominio/ordenes.js` (cotizar) | ORD / CAT |
| **Cancelación de la orden** (la parte de estados) | `captura-cancelacion*.js` | ORD (solo se minó su efecto en dinero) |

## 7. Tablas principales de cobranza (solo referencia, sin datos)

Todas llevan `laboratory_id` y desde la 248 política de RLS (sin FORCE).

| Tabla | Para qué sirve |
|---|---|
| `customer_account_state` | Una ficha por cliente con un número de revisión; se bloquea y avanza en cada comando de dinero (concurrencia). |
| `charges` | Cargos: de orden o nota de cargo; importe, emisión y vencimiento; inmutables. |
| `charge_credits` | Notas de crédito sobre un cargo (reducen el saldo). |
| `payments` | Pagos manuales (efectivo o transferencia) con una sola marca de reverso. |
| `payment_applications` | Aplicación de pagos a cargos, con signo (el reverso agrega negativas). |
| `collection_cases`, `collection_activities` | Caso de cobranza por cliente y sus gestiones (solo alta). |
| `collection_decisions`, `collection_decision_reversals` | Decisión de cobranza sobre lo «por decidir» y su reversión. |
| `order_prepayments` | Anticipo ligado a una orden (por validar, validado o rechazado). |
| `logistics_cash_custody`, `logistics_cash_events` | Custodia de efectivo y su historia (frontera con logística). |
| `manual_payment_grant_*` | Concesión de pago manual y su historia. |

## 8. Contraste con las SPEC aprobadas de 2.0

### Coincide

| # | SPEC | Evidencia en LID | Reglas |
|---|---|---|---|
| C-01 | GEN-140: el dinero nunca en flotante; los importes los decide el servidor | `numeric(14,2)`, texto en la API, aritmética en la base (FIN:38-41; DFIN:4-5; `M024:29,66`) | 017, 077 |
| C-02 | GEN-101: cada dato guarda su propio laboratorio | llave primaria compuesta con `laboratory_id` en todas las tablas de cobranza (`M024`; `M248:3-4`) | 005, tablas |
| C-03 | GEN-120: toda acción de dinero queda en bitácora (quién, qué, cuándo, laboratorio) | una entrada por comando (lista en 079) | 079 |
| C-05 | GEN-122: si la bitácora no se puede guardar, la acción de dinero no se hace | la bitácora se escribe en la misma transacción y un fallo revierte todo (COM:208-214; CMD:109). (lectura del minero) | 079 |
| C-09 | GEN-022/GEN-024: el dentista independiente ve sus pagos e importes y nunca notas internas | CLI:34-64 | 086-089 |
| C-16 | ORD-063: la fecha de pago de una orden entregada vive en COB | los pagos tienen su propia fecha de recepción; la orden no la edita | 013-016 |
| C-17 | ORD-121: pagos, saldos, plazo y vencimiento son de COB; ORD solo da fecha de entrega e importe | el cargo se calcula en finanzas a partir del importe de la orden (INC:25) | 001, 008 |
| C-18 | AUD-035: sin permiso de importes, la bitácora y los avisos de dinero no muestran cifras | avisos sin importes; lecturas con permiso de finanzas (FIN:547-548) | 080, 092 |

### Difiere (van a la tabla de la sección 4)

| # | SPEC | Diferencia | Reglas |
|---|---|---|---|
| C-06 | GEN-017 (permisos de dinero) | granularidad distinta y `logistica.caja` ve saldos | 081, R-15 → D-5 |
| C-07 | GEN-021 (cuatro ojos configurable) | en cobranza no existe; en caja es fijo | 069, 083, R-06 → D-6 |
| C-10 | GEN-026/028 (clínica; ola posterior) | cuenta completa a todo contexto con precios visibles | 087 → D-7 |
| C-11 | GEN-001 / aislamiento entre laboratorios | LID es de un solo laboratorio por servidor | R-01 a R-05 |
| C-12 | CLI-060, D-CLI-16 (plazo de pago) | plazo editable, nace al pasar a producción, 30 días de fábrica | 001, 008, 085 → D-1, D-2 |
| C-13 | CLI-061 (sin límite de crédito ni bloqueo) | LID los tiene | 061, 062 → D-3 |
| C-14 | ORD-046 (sella la fecha de entrega una vez; el vencimiento es de COB, ORD-121) | el vencimiento no depende de la entrega en LID | 001, 008 → D-1 |
| C-15 | ORD-053 (la cancelada no cuenta en saldos) | la cancelada con deuda sí cuenta, aparte («por decidir») | 045, 046, 053 → D-4 |

### Solo en el código (candidatos a requisito nuevo «por validar», o a «no debe pasar»)

| # | Qué hace LID que la SPEC no menciona | Reglas |
|---|---|---|
| S-01 | Anticipo ligado a la orden con descuento, validado por Caja (**la promoción es propia del cliente**; el mecanismo, candidato) | 035-044 |
| S-02 | «Por decidir» y la decisión de cobranza con su reversión | 045-052 |
| S-03 | Caso de cobranza, gestiones y promesa de pago | 063-066 |
| S-04 | Nota de cargo (cargo sin orden) | 010 |
| S-05 | Estado de cuenta por periodo con saldo corrido | 059 |
| S-06 | Antigüedad de saldos configurable | 057 |
| S-07 | Conciliación de efectivo de caja y reapertura (frontera con logística) | 068-074 |
| S-08 | Aplicación automática de anticipos al nacer el cargo | 011 |
| S-09 | Aviso de saldos vencidos (botón o tarea programada) | 067 |
| S-10 | Comprobantes de pago | 025 |
| S-11 | Facultad de pago manual por persona y regla de no autoconcesión | 013, 083 |
| S-12 | Cancelación de orden con compensación automática de dinero | 053, 054 |

### Solo en la SPEC o no verificado

| # | SPEC | Estado |
|---|---|---|
| F-01 | GEN-038 (segundo factor para quien mueva dinero) | **no verificado**: no se leyó el inicio de sesión de LID en este módulo |
| F-02 | GEN-121 (la bitácora no se edita desde la aplicación) | **no verificado**: no se leyó la tabla de bitácora ni sus privilegios |
| F-03 | GEN-021 en COB (qué acciones llevan cuatro ojos y si vienen activas) | la SPEC de COB aún no existe; en LID no hay nada configurable en cobranza |

## 9. Propio del cliente (no se propone para 2.0)

1. **El descuento por pago anticipado**: su porcentaje, la condición de «no debe nada» y el hecho de que se conserve el
   descuento cuando se rechaza (MIN-COB-LID-035 a 043). El mecanismo de un pago ligado a la orden puede reutilizarse; la
   promoción, no.
2. **La figura de decisión «se cobra/se acredita» sobre órdenes canceladas** nace de una decisión de política del
   laboratorio (la nota automática solo si no hay pagos aplicados por una persona) y de sus propios casos; es candidata a
   discusión, pero hoy es propia (MIN-COB-LID-045 a 054).
3. **Los permisos propuestos de partida** (roles Finanzas, Logística, Atención a clientes, Dirección) y los puestos que
   los usan (MIN-COB-LID-082): 2.0 ya tiene sus 7 roles (GEN-013).
4. **Las decisiones comerciales aún no construidas** que el documento de intención de LID lista como pendientes (grupos
   de clientes con condiciones de cobro distintas, tratamiento de retrabajos que no son culpa del laboratorio,
   condicionar el IVA a la forma de pago): no están en el código y no se minan.
5. **La concesión por persona del pago manual** como paso obligatorio del arranque de cada laboratorio (documento de
   intención de LID): propia de su operación.
6. **Los 30 días de plazo de fábrica**: un valor sin confirmar (MIN-COB-LID-085). No se propone como valor de fábrica; si hay plazo por omisión lo decide David en COB (se discute en D-2 y DU-12).

## 10. Dudas abiertas

| # | Duda | Por qué importa |
|---|---|---|
| DU-01 | ¿Debe la deuda nacer al pasar a producción (LID) o al entregar (WL)? | Cambia vencimientos, antigüedad y avisos (D-1). |
| DU-02 | ¿Cómo y quién fija el plazo de pago de un cliente en 2.0, y qué pasa si falta? | CLI-060 lo dejó para COB. |
| DU-03 | ¿Se quiere en 2.0 un **corte o cierre de caja**? En LID no existe; solo la custodia del efectivo del mensajero. | Evita construir algo que el cliente no usa. |
| DU-04 | ¿El pago de un cobro en ruta debe crearse solo al conciliar, o el cobro del mensajero debe generar el pago? Hoy son dos pasos a mano. | Riesgo de doble conteo o de olvido (R-10). |
| DU-05 | ¿Quién puede reversar un pago, con qué plazo máximo y con segunda persona? | R-06, R-09. |
| DU-06 | ¿Debe poder anularse una nota de crédito de cliente? En LID no. | R-07. |
| DU-07 | ¿Hay cierre de periodo contable? En LID no; los registros con fecha pasada se aceptan sin límite. | R-08. |
| DU-08 | ¿Se quiere la figura «por decidir» o basta con acreditar o cobrar al cancelar? | Gran parte de las reglas 045-054 dependen de esto. |
| DU-09 | Al **descancelar** una orden cuyo cargo ya se acreditó solo, ¿qué debe pasar con la nota? LID la deja y solo avisa a cobranza; además, en captura el cargo nace al pasar a producción, así que (lectura del minero) un cargo sin unidades solo ocurre en la ruta heredada o en pasos intermedios: no pude confirmar cuándo existe. | Puede dejar una orden activa con cargo en cero. |
| DU-10 | ¿Quién debe poder registrar un pago: los técnicos también (el contexto «técnico» puede recibir la concesión)? | Menor privilegio. |
| DU-11 | ¿Se permite registrar pagos o notas de cargo a un cliente **dado de baja**? LID no revisa que esté activo. | CLI-007. |
| DU-12 | ¿Hay valor de fábrica en la política de crédito (30 días)? 2.0 dice que lo que falta queda sin valor. | AGENTS §3, «ausencia no es permiso». |
| DU-13 | ¿Qué contiene la «referencia del paciente» que ve y busca Finanzas? ¿Es dato personal? | R-14; datos de pacientes. |
| DU-14 | ¿Los técnicos y recepción deben ver el saldo esperado en caja? Hoy `logistica.caja` lo ve sin `finanzas.leer`. | R-15. |
| DU-15 | El aviso de saldos vencidos viene apagado de fábrica según el documento de intención: ¿lo quiere el cliente? (lectura del minero: no leí el planificador.) | Aviso opcional. |
| DU-16 | ¿Hay devolución de dinero al cliente (saldo a favor)? LID la deja fuera, a mano. | Saldo a favor sin salida. |
| DU-17 | ¿Los anticipos automáticos solo se aplican al cargo nuevo y no a deudas viejas? (lectura del minero: así lo hace el código.) | Orden de aplicación. |
| DU-18 | ¿El «segundo factor» (GEN-038) debe cubrir a quien registra, reversa o concilia? No se verificó en LID. | F-01. |

## 11. Pendiente de minar

- Pantallas: `W/finanzas/*` (Pagos, Cuentas por cobrar, Cobranza, Notas, Estados de cuenta, Configuración),
  `W/logistica/Caja.jsx`, `W/logistica/AnticiposCaja.jsx`, `W/captura/AnticipoCotizacion.jsx`, `CuentaPortalCaptura.jsx`.
- Cuerpos de las pruebas de `A/test-erp/` y `A/tests/` listadas arriba (solo se usó su nombre).
- `A/src/privilegios/024_cxc.js` y compañeras; `security.js`; `planificador.js`; tabla de bitácora (019); `finanzas-analisis.js`.
- La definición exacta de la cotización y del importe manual de una orden (ORD/CAT).
- Cobro en ruta del mensajero (`comandos-salida.js`) y alertas de caja (logística, ola 2).
- Cuentas por pagar completas (PAG, ola 2).
