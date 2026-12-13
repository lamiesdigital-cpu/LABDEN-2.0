# SPEC — Módulo Auditoría (prefijo AUD)

- **Versión:** 0.7 (aprobada por David) · **Fecha:** 2026-12-12 · **Depende de:** ACC (personas y permisos) y LAB (el
  laboratorio). Los demás módulos escriben en la bitácora; este módulo fija cómo se guarda y quién la consulta.
- **Fuentes:** SPEC general (GEN-006, GEN-011, GEN-016, GEN-104, GEN-110, GEN-111, GEN-120 a GEN-122, GEN-130,
  GEN-131); ADR-0002 (bitácora escrita por la base, acompañamiento, `registro_sesiones`, cuentas de base); informes de
  minado de WL (capacidad 17, R7, R9, R12, MIN-TEN-010, MIN-TEN-014) y de LID (bitácoras con huellas de integridad,
  R5, MIN-ROL-008, MIN-AUT-011, MIN-AUT-015); SPEC de LAB y de ACC (en sus PR); plan de los cimientos (P3 y P9).
- **Convenciones:** las mismas de la SPEC general. «Propuesta» quiere decir que ninguna fuente ni decisión lo dice: se
  propone para cerrar un hueco y **David lo decide** (sección 7). «Decidido (D-AUD-n)» quiere decir que David ya la
  decidió el 2026-12-10. Lo que dice «pendiente» no se construye.

**Estado de los requisitos:** **aprobada por David el 2026-12-10**, con sus decisiones de la sección 7. Lo que dice
«pendiente» sigue sin construirse.

## 1. Objetivo
La bitácora es el registro de **quién hizo qué, cuándo, en qué laboratorio y sobre qué** (glosario de la SPEC
general). Este módulo fija qué guarda cada entrada, que nadie la cambia ni la borra, qué pasa si no se puede escribir,
y quién la consulta.

**Qué entra en la ola 1a** (plan P3 y P9): la bitácora de cada laboratorio y su protección (AUD-001 a AUD-012), las
entradas que escriben LAB, ACC y la base (AUD-020 a AUD-023), su consulta por el laboratorio (AUD-030 a AUD-036) y el
registro de la cuenta: lo escriben P3 y P5; su consulta por la propia persona (AUD-040, AUD-041) entra en P9
(D-AUD-4).

**Qué no entra en la ola 1a:**
- la bitácora técnica que ve el operador (GEN-011) y la consulta del operador: ADM, ola 1b (AUD-050);
- las entradas de cada consulta en modo acompañamiento (GEN-110): llegan con ADM (AUD-022);
- plazos de conservación y exportación de la bitácora: pendientes (AUD-060, AUD-061);
- huellas de integridad encadenadas: ola 1b, antes de migrar a clientes reales, con una huella guardada fuera del
  alcance de la cuenta dueña de la base, en la bitácora y en el registro de la cuenta (AUD-062, D-AUD-10).

## 2. Usuarios y permisos
| ID | Rol | Puede | No puede |
|---|---|---|---|
| AUD-R01 | Personal con el permiso **«consultar la bitácora»** | Consultar la bitácora de su laboratorio (AUD-030). | Consultar la de otro laboratorio. Cambiar o borrar una entrada (nadie puede). |
| AUD-R02 | Resto del personal | Nada de AUD. | Consultar la bitácora. |
| AUD-R03 | Cualquier persona | Ver el registro de **su propia cuenta** (sus entradas, salidas e intentos fallidos) (AUD-040). Decidido (D-AUD-4). | Ver el registro de la cuenta de otra persona. |
| AUD-R04 | Usuarios del portal | Lo de AUD-R03. | Consultar la bitácora del laboratorio. |
| AUD-R05 | Operador de la plataforma | En la ola 1b, lo que fije ADM (AUD-050). | Consultar la bitácora de un laboratorio fuera del modo acompañamiento (GEN-011). |

- **Quién trae «consultar la bitácora»:** decidido (D-AUD-1): el rol de partida **Administrador** y, siempre, cada
  **titular del permiso protegido**, para que el laboratorio nunca pierda la vista de los avisos de acompañamiento
  aunque salga su último Administrador. Lo que llega **por ser titular** se usa solo con el **segundo factor
  pasado** en esa sesión, como el permiso protegido; quien lo trae por su rol (Administrador) lo usa igual que antes
  (decidido por David, 2026-12-12, D-P3-5 del plan de P3). La bitácora dice quién hizo qué con el dinero y con los accesos; en WL la
  pantalla de auditoría es del panel del superadmin (capacidad 17).
- La bitácora del laboratorio puede mostrar **acciones de dinero** (GEN-120). Decidido (D-AUD-2): quien no tenga el permiso
  de ver esas cifras (GEN-017) ve que la acción ocurrió, pero **no los importes**.

## 3. Requisitos

### 3.1 Qué es una entrada y cómo se protege
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| AUD-001 | Cada entrada guarda: **quién** (la persona de la sesión), **qué** (un tipo de acción de una lista cerrada), **cuándo** (la hora la pone la base), **en qué laboratorio**, **sobre qué** (el recurso o la persona afectada) y **en qué modo** (normal o acompañamiento). Persona, laboratorio y modo salen de **la sesión, del comprobante o de la fila sobre la que opera la función de la base** (por ejemplo, la invitación que se acepta o el laboratorio que crea el operador), **nunca del navegador**. El modo lo toma la base de la sesión: la cuenta de la aplicación no lo puede escribir. Los tipos que escribe la base (inicio, renovación y fin del acompañamiento) **no los puede insertar** la cuenta de la aplicación. **Autor «sistema»:** la alta automática de un permiso nuevo en el rol Administrador (ACC-044) no tiene persona; su entrada lleva como autor al sistema y un tipo reservado a la base, que la cuenta de la aplicación tampoco puede insertar (David, 2026-12-12, D-ACC-27). | Prueba: una entrada creada con una hora, una persona o un modo enviados por la petición guarda los de la base y la sesión; en SQL, insertar con un modo distinto al de la sesión, o un tipo reservado a la base, se rechaza; la alta automática de un permiso nuevo queda con autor «sistema» y la cuenta de la aplicación no puede insertar ese tipo ni ese autor. | GEN-003, GEN-120; ADR-0002 («firmados siempre con la persona de la sesión; la hora la pone la base»). Que la base imponga también el modo y reserve los tipos del acompañamiento: decidido (D-AUD-12) |
| AUD-002 | Cada entrada pertenece a **un solo laboratorio** y lleva su `laboratorio_id`. Lo que no es de ningún laboratorio (entrar, fallar, recuperar la contraseña antes de elegir laboratorio) va al **registro de la cuenta** (AUD-040), nunca a la bitácora de un laboratorio. | Prueba: un intento fallido no aparece en la bitácora de ningún laboratorio. | GEN-002, GEN-006; ACC-081 |
| AUD-003 | **Nadie cambia ni borra una entrada** desde la aplicación: ni la cuenta de la aplicación, ni la del inicio de sesión, ni una función. Vale para la bitácora del laboratorio **y para el registro de la cuenta** (AUD-040). La base lo impone, y ninguna llave foránea borra entradas en cascada. | Prueba en SQL con cada cuenta de servicio: `UPDATE`, `DELETE` y `TRUNCATE` sobre la bitácora y sobre el registro de la cuenta fallan; ninguna función los hace; no hay llaves foráneas con borrado en cascada hacia ellas. | GEN-121; ADR-0002 («nunca se cambia ni se borra»); plan P9. Extenderlo al registro de la cuenta, a `TRUNCATE` y a las cascadas: decidido (D-AUD-12) |
| AUD-004 | La bitácora tiene la misma separación que el resto de los datos: desde un laboratorio **no se ve ni se escribe** la de otro. | Prueba de aislamiento contra base real: desde A, cero entradas de B; una entrada con el laboratorio de B se rechaza. | GEN-100, GEN-104; ADR-0002 |
| AUD-005 | Las entradas **no guardan** contraseñas, tokens, códigos del segundo factor, enlaces ni su contenido, ni direcciones IP. Lo que guardan de la persona es su **identificador**; el nombre se muestra al consultar (AUD-033). Los cambios de datos personales (por ejemplo, un correo o un teléfono de contacto) se registran como **«cambió»**, sin el valor anterior ni el nuevo. | Revisión de la lista de tipos de acción y prueba: ninguna entrada contiene un correo, un token ni una IP. | GEN-130 (que solo prohíbe la IP junto a una persona en registros técnicos; prohibirla en toda entrada: decidido, D-AUD-12); corrige WL R9 (`audit_logs` guarda el correo completo) e LID R5 (IP junto al usuario). Lo de no guardar valores personales: decidido (D-AUD-3) |
| AUD-006 | Una persona dada de baja **sigue apareciendo** en las entradas que ya escribió. | Prueba: tras la baja, sus entradas siguen y muestran su nombre en el laboratorio. | ACC-055 |

### 3.2 Si la bitácora no se puede escribir
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| AUD-010 | En las **acciones críticas** (la lista de GEN-039; con el cambio que trae el PR de la SPEC de ACC, incluye toda acción del permiso protegido sobre otra persona de GEN-052) y en los **movimientos de dinero**, la entrada se escribe **en la misma transacción** que la acción. Si no se puede escribir, **la acción no ocurre**. | Prueba: con la bitácora fallando, la acción crítica se revierte completa. | GEN-122; plan A5 |
| AUD-011 | En las demás acciones, si la entrada no se puede escribir, la acción **tampoco ocurre**. | Prueba: igual que AUD-010 para un cambio de nombre del laboratorio. | Decidido (D-AUD-5): GEN-122 solo lo exige en las críticas; WL sigue adelante aunque falle (R7), y una bitácora con huecos no sirve para auditar |
| AUD-012 | Las entradas del **modo acompañamiento** (inicio y cada renovación) las escribe **la propia base**; si no puede, la sesión no se crea ni se renueva. El **fin**, cuando la sesión se cierra, también lo escribe la base (así está en la prueba de concepto). Si la sesión solo **vence**, no hay entrada de fin: la de inicio y la de cada renovación guardan su vencimiento, y con eso se sabe cuándo terminó. | Prueba en SQL: inicio, renovación y cierre dejan su entrada (ya en la prueba de concepto de ADR-0002); la de inicio trae el vencimiento (prueba nueva de P3, D-AUD-11; la prueba de concepto no lo guarda). | GEN-110; ADR-0002 y su prueba de concepto. Guardar el vencimiento en la entrada: decidido (D-AUD-11) |

### 3.3 Qué escribe cada módulo en la ola 1a
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| AUD-020 | **LAB** escribe: alta del laboratorio, cada invitación al dueño y su aceptación, y los cambios de datos y configuración que fije la SPEC de LAB. Las de la invitación al dueño siguen AUD-021. | Prueba: una entrada por acción, con el tipo correcto. | GEN-120; SPEC de LAB (LAB-007, LAB-016) |
| AUD-021 | **ACC** escribe: elegir laboratorio (no cada renovación del identificador de la sesión), invitaciones (envío, reenvío, revocación, aceptación), cambios de roles, de permisos, del permiso protegido y de estado, envío de enlaces de recuperación a otra persona, y reinicios del segundo factor. Cada una dice **sobre quién**, con una excepción: el envío, el reenvío y la revocación de una invitación apuntan a **la invitación**, nunca a la cuenta ni al correo; la persona aparece solo desde que acepta. Así la entrada es igual exista o no la cuenta (GEN-006). | Prueba: una entrada por acción, con la persona afectada; la entrada de invitar a un correo con cuenta y a uno sin cuenta es idéntica en forma. | GEN-006 (la entrada no puede revelar si la cuenta existe), GEN-120; SPEC de ACC (ACC-080) |
| AUD-022 | El **modo acompañamiento** deja su inicio, cada renovación y su fin (AUD-012) y, cuando llegue ADM, **cada consulta** (GEN-110). Esas entradas llevan al operador como «quién» y el modo «acompañamiento». | Prueba (ola 1a): inicio, renovación y fin quedan escritos. Cada consulta: con ADM. | GEN-110, GEN-111; ADR-0002; plan §1 (cada consulta, con ADM) |
| AUD-023 | Cada módulo nuevo que tenga acciones de seguridad o de dinero agrega sus tipos de acción a la lista cerrada **en su propio PR**, con su prueba. | Revisión: un tipo de acción sin prueba no entra. | GEN-120 |

### 3.4 Consulta de la bitácora del laboratorio (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| AUD-030 | Con **«consultar la bitácora»** se consulta la bitácora del propio laboratorio, de la más reciente a la más vieja, por páginas. | Prueba de API: sin el permiso, 403; con él, solo entradas de su laboratorio. | Plan P9; GEN-016 |
| AUD-031 | Se puede filtrar por **fechas**, **persona** (quién o sobre quién) y **tipo de acción**. | Prueba: cada filtro devuelve solo lo que corresponde. | WL capacidad 17 (pantalla de auditoría). Decidido (D-AUD-6) |
| AUD-032 | Pedir una entrada de otro laboratorio por su identificador responde **«no encontrado»**; filtrar por una persona que no es del laboratorio devuelve **vacío**, igual que una que no existe. | Prueba de aislamiento: las dos respuestas son idénticas a las de algo inexistente. | GEN-004, GEN-006, GEN-104 |
| AUD-033 | Cada entrada se muestra con el **nombre de la persona en ese laboratorio** (ACC-003), nunca con su correo. **Toda entrada cuyo autor sea un operador** (acompañamiento, alta del laboratorio, invitación al dueño) dice «operador de la plataforma» y no su nombre: el operador no tiene relación con el laboratorio (ACC-006). Esa marca sale de un dato que escribe la base (el modo, o la función de operador que firma la entrada), nunca de que falte el nombre de la persona en el laboratorio. | Prueba: la respuesta no trae correos; las del operador no traen su nombre; una entrada de una persona sin nombre en el laboratorio no sale como «operador». | GEN-130; la forma de mostrar al operador: decidido (D-AUD-7) |
| AUD-034 | Que el **personal en modo normal** consulte la bitácora **no deja entrada** en ella. Las consultas del operador en modo acompañamiento sí, como toda consulta suya (GEN-110). | Prueba: consultar en modo normal no agrega filas. | Decidido (D-AUD-8): evita que la bitácora se llene con sus propias consultas; GEN-120 no pide registrar lecturas del personal |
| AUD-035 | Quien no tiene permiso de ver importes (GEN-017) no ve cifras en las entradas de dinero. | Prueba: la misma entrada de un pago sale con importe a quien tiene el permiso y sin él a quien no. | GEN-017. Decidido (D-AUD-2) |
| AUD-036 | Las entradas del modo acompañamiento **siempre aparecen** en la consulta de quien tenga «consultar la bitácora» (es el aviso de GEN-111 en la bitácora); ningún filtro ni permiso de dinero las oculta (decidido, D-AUD-12). El aviso a quien administra los accesos es otro canal (NOT). | Prueba: el inicio de un acompañamiento aparece en la consulta del laboratorio. | GEN-111 |

### 3.5 Registro de la propia cuenta (ola 1a)
| ID | Requisito | Criterio de aceptación (cómo se comprueba) | Fuente |
|---|---|---|---|
| AUD-040 | Cada persona puede ver el **registro de su cuenta**: sus entradas, salidas, intentos fallidos sobre su cuenta (uno por intento evaluado; los que llegan durante la espera del freno de GEN-033 no se anotan uno por uno, decidido D-AUD-12), cambios de contraseña y de segundo factor, enlaces de recuperación pedidos y el cierre de todas sus sesiones por reutilización de una credencial (GEN-042). Ningún laboratorio lo ve. La lectura toma a la persona **de la sesión**, nunca de un argumento. Sirve para que note un uso que no reconoce. | Prueba: Ana ve el suyo; pedir el de otra persona no devuelve nada; ningún laboratorio lo ve. | ACC-081; ADR-0002 (regla general de las funciones). Decidido (D-AUD-4): el plan P3 lo dejaba legible solo por el registro técnico del operador; P3 agrega la función de lectura que toma a la persona de la sesión (sección 7c, condición 1) y P9 la consulta; el plan de los cimientos se ajusta en el PR de P3 |
| AUD-041 | Ese registro **no muestra** contraseñas, tokens ni direcciones IP (AUD-005), y por ahora **no guarda ni muestra el dispositivo ni el lugar aproximado** (decidido, D-AUD-9). | Prueba: la respuesta no trae IP; el registro no tiene columnas de dispositivo ni de lugar. | GEN-130; D-AUD-9 (David, 2026-12-10) |

### 3.6 Operador y bitácora técnica (ola 1b)
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| AUD-050 | La **bitácora técnica** que ve el operador (GEN-011): qué contiene y cómo se consulta lo fija la SPEC de ADM. Nunca lleva datos de pacientes ni de los clientes del laboratorio (GEN-011, GEN-130). | — | GEN-011 |

### 3.7 Pendientes
| ID | Requisito | Criterio de aceptación | Fuente |
|---|---|---|---|
| AUD-060 | **Cuánto tiempo** se conserva la bitácora y qué pasa con ella al purgar un laboratorio: **pendiente** (depende de GEN-131 y GEN-160). Mientras tanto, **no se borra nada**. | — | GEN-131, GEN-160 |
| AUD-061 | **Exportar** la bitácora (por ejemplo, para un auditor externo): **pendiente**. | — | Sin fuente |
| AUD-062 | **Huellas de integridad** encadenadas: cada entrada lleva la huella de la anterior, para detectar un cambio hecho directo en la base por fuera de la aplicación. Se construyen en la **ola 1b, antes de migrar a clientes reales** (decidido, D-AUD-10). Cómo se encadenan y cómo se verifican lo fija el plan de la ola 1b. **Requisito obligatorio** (David, 2026-12-12): la cadena guarda una huella **fuera del alcance de la cuenta dueña de la base** (`labden_dueno`), en otro sistema o firmada con una clave que esa cuenta no tenga, para que ni ella pueda recalcular la cadena ni borrar las últimas entradas sin que se note (`docs/AMENAZAS.md`, riesgo aceptado de la cuenta dueña). Sin esa huella externa, la cadena no cuenta como construida. **El registro de la cuenta (AUD-040) queda cubierto por el mismo requisito** (David, 2026-12-12): su cadena de huellas también se ancla fuera del alcance de `labden_dueno`, porque esa cuenta también puede borrarlo. Cómo cumplirlo: condiciones 5 a 9 de la sección 7c. LID las usa en sus bitácoras de custodia. | En la ola 1b: cambiar una entrada directo en la base hace fallar la verificación; con la clave de `labden_dueno`, recalcular toda la cadena o borrar las últimas entradas también la hace fallar, porque no coincide con la huella guardada fuera. Lo mismo en el registro de la cuenta. | LID (migraciones 086 a 090, capacidades transversales); D-AUD-10 (David, 2026-12-10) |

## 4. Datos
- **Entrada de la bitácora** (con `laboratorio_id`; `ENABLE` y `FORCE ROW LEVEL SECURITY`; política de inserción con
  la persona, el laboratorio y el modo de la sesión; ninguna política de cambio ni de borrado; política de lectura para
  `labden_respaldo`): identificador, hora (de la base), persona, modo, tipo de acción, recurso o persona afectada y un
  detalle sin datos personales (AUD-005).
- **Registro de la cuenta** (global, sin `laboratorio_id`; lo escribe una función de la base con una lista cerrada de
  eventos, como dice el plan P3; nadie lo cambia ni lo borra; lo lee la propia persona (D-AUD-4), y el
  registro técnico del operador según ADM): persona, hora, tipo de evento.
- **Rastro de sesiones** (`registro_sesiones`, ADR-0002): lo escribe la base; no se consulta desde la aplicación.
- **Dinero:** las entradas de dinero pueden llevar importes (siempre en decimal exacto, GEN-140); su visibilidad sigue
  AUD-035.
- **Datos personales:** el identificador de la persona. El nombre se toma al consultar.

## 5. Casos de error
Forma: `{ error: { codigo, mensaje } }` (`docs/reglas/estilo.md`, regla 11). Los códigos los fija la implementación y
se anotan aquí en el PR de P9.

| Caso | Respuesta |
|---|---|
| Sin sesión | 401 «Inicia sesión» |
| Sin «consultar la bitácora» | 403 (GEN-016) |
| Entrada de otro laboratorio o inexistente | 404 |
| Filtro por una persona ajena o inexistente | Lista vacía |
| Filtros inválidos (fechas al revés, tipo desconocido, cursor inválido) | 422 con el campo |
| Intento de cambiar o borrar una entrada | No existe la operación; en la base, error de permiso |
| La bitácora no se puede escribir | 500 sin detalles; la acción no ocurre (AUD-010, AUD-011) |

## 6. Fuera de alcance
- Los registros técnicos del servidor (errores, rendimiento): no son la bitácora; siguen GEN-130 y las reglas de
  registro de `docs/reglas/estilo.md`.
- La consulta del operador y su bitácora técnica: ADM, ola 1b.
- El historial de una orden (sus cambios de estado y quién los hizo): SPEC de ORD.

## 7. Pendientes y decisiones para David
Ninguna lleva fila en `docs/PREGUNTAS-CLIENTE.md`: las decide David (SPEC general §7). Toda regla marcada como
*propuesta* en esta SPEC quedó decidida el 2026-12-10 (columna «Decidido»): David fijó D-AUD-9 (no guardar dispositivo
ni lugar por ahora) y D-AUD-10 (huellas encadenadas en la ola 1b, antes de migrar a clientes reales), y acepta todas
las demás propuestas.

| ID | Decisión | Decidido (David, 2026-12-10) | Afecta |
|---|---|---|---|
| D-AUD-1 | ¿Quién trae «consultar la bitácora»? Ojo: si los titulares lo traen siempre, por GEN-018 también pueden darlo a otros | El rol Administrador y, siempre, los titulares del permiso protegido. Lo que llega por ser titular exige el segundo factor pasado; el Administrador por su rol queda igual (David, 2026-12-12, D-P3-5) | AUD-R01 |
| D-AUD-2 | En la bitácora, ¿quien no ve importes ve la acción sin la cifra? | Sí | AUD-035 |
| D-AUD-3 | Cambios de datos personales: ¿se registran sin el valor anterior ni el nuevo? Si no, quien consulte la bitácora leería, por ejemplo, los contactos de rescate que LAB no le deja ver | Sí, solo «cambió» (la SPEC de LAB ya lo sigue, LAB-016) | AUD-005 |
| D-AUD-4 | ¿Cada persona ve el registro de su propia cuenta? Cambia lo que el plan P3 dejó escrito (solo lo leía el registro técnico del operador) | Sí | AUD-040, AUD-041 |
| D-AUD-5 | Si la bitácora falla en una acción **no** crítica, ¿la acción tampoco ocurre? | Sí | AUD-011 |
| D-AUD-6 | Filtros de la consulta: fechas, persona y tipo de acción | Sí | AUD-031 |
| D-AUD-7 | ¿Toda entrada cuyo autor es un operador muestra «operador de la plataforma» sin su nombre? | Sí | AUD-033 |
| D-AUD-8 | ¿Consultar la bitácora queda sin registrar? | Sí | AUD-034 |
| D-AUD-9 | ¿El registro de la cuenta muestra dispositivo o lugar aproximado? | **No** guardar dispositivo ni lugar aproximado, por ahora | AUD-041 |
| D-AUD-10 | ¿Huellas de integridad encadenadas, y en qué ola? | **Sí, en la ola 1b**, antes de migrar a clientes reales. **Requisito obligatorio** (David, 2026-12-12): una huella guardada fuera del alcance de `labden_dueno`, también en el registro de la cuenta | AUD-062 |
| D-AUD-11 | ¿Las entradas de inicio y renovación del acompañamiento guardan su vencimiento, para saber cuándo terminó si solo venció? | Sí | AUD-012 |
| D-AUD-12 | **Endurecimientos sugeridos por la auditoría** (no vienen de ninguna decisión): la base impone el modo y reserva los tipos del acompañamiento (AUD-001); la inmutabilidad cubre el registro de la cuenta, `TRUNCATE` y las cascadas (AUD-003); ninguna entrada guarda IP (AUD-005); las entradas del acompañamiento no se ocultan con ningún filtro (AUD-036); los intentos durante la espera del freno no se anotan uno por uno (AUD-040) | Sí a todos | AUD-001, AUD-003, AUD-005, AUD-036, AUD-040 |
| GEN-131 / GEN-160 | Conservación de la bitácora | Pendiente; no se borra nada | AUD-060 |

## 7b. Condiciones de la auditoría Fable (ronda 2, se cumplen al implementar)
1. El vencimiento en la entrada de inicio del acompañamiento es una prueba nueva de P3 (D-AUD-11).
2. La marca de «operador» de AUD-033 sale de un dato que escribe la base, con prueba (P3 y P9).
3. P5: anotar un intento fallido solo cuando la cuenta existe no debe notarse en el tiempo de respuesta (GEN-033 c).

## 7c. Condiciones de `revisor-seguridad` (rondas 1 y 2, se cumplen al implementar)
1. **Registro de la cuenta en la base:** nace con `ENABLE` y `FORCE ROW LEVEL SECURITY`, sin ningún permiso para la
   cuenta de la aplicación, con lectura solo por una función que toma a la persona de la sesión y con su política de
   lectura para `labden_respaldo`; prueba de que la cuenta de la aplicación no puede leerlo directo.
2. **Identificador de la persona en la API (GEN-006):** la consulta nunca devuelve ni acepta como filtro el
   identificador global de la cuenta, sino el de la relación persona–laboratorio (SPEC de ACC) u otro opaco por
   laboratorio; prueba: la misma persona sale con identificadores distintos en dos laboratorios.
3. **Crecimiento del registro de la cuenta:** la tasa de escritura queda acotada por el freno de GEN-033 y los límites
   de recuperación; AUD-060 incluye su política de conservación cuando se decida.
4. **Rendimiento:** paginación por cursor (hora e identificador), no por desplazamiento; la bitácora tiene llave
   primaria e índices por laboratorio y hora, por laboratorio y persona, por persona afectada y por tipo; `EXPLAIN
   ANALYZE` con datos de volumen cuando exista la consulta.

**De la ronda 2 (2026-12-12), sobre el requisito obligatorio de AUD-062.** Son condiciones para el plan de la ola 1b,
no decisiones de David; si el plan no puede cumplir alguna, se le presenta a David.
5. **Frecuencia del anclaje:** el plan fija cada cuánto se guarda la huella fuera, con un máximo. Las entradas
   posteriores al último anclaje son una ventana sin cobertura: se declara como riesgo residual, o el anclaje se hace
   al escribir las acciones críticas. La prueba cubre las dos cosas: borrar una entrada anclada falla, y queda escrito
   qué pasa con una que aún no se anclaba.
6. **Qué protege la huella externa:** el almacén es de solo agregar o con retención bloqueada. La firma se calcula
   fuera de la base (por ejemplo, con una clave de KMS), nunca con una clave guardada en una tabla o en una función,
   porque `labden_dueno` las alcanza con `SET ROLE labden_funciones`. La cuenta que ancla o firma no es la que aplica
   migraciones ni la que puede leer el secreto de `labden_dueno`.
7. **Quién verifica:** el plan dice quién corre la verificación, cada cuánto y qué alerta salta, con alguien que la
   atienda. Se compara contra la huella externa, no contra la guardada en la base.
8. **Lo que se prueba y lo que no:** la prueba contra Postgres real con la clave dueña (cambiar, borrar, recalcular)
   va en el criterio de AUD-062. Que el almacén externo quede fuera del alcance de esa cuenta es configuración de IAM y
   se comprueba aparte, en el plan de despliegue. Falsificar entradas **nuevas** antes del siguiente anclaje no queda
   cubierto: la cadena las firmaría como legítimas, y AUD-062 no lo da por cerrado.
   Tampoco cubre una entrada que nunca se escribió: si `labden_dueno` emite un enlace directo en `enlaces`, sin la
   función que lo anota, el registro de la cuenta no tiene entrada que anclar; el plan dice si la verificación
   contrasta `enlaces` contra el registro de la cuenta (`docs/AMENAZAS.md`).
9. **`registro_sesiones`:** el plan decide si entra en la cadena y, si la deja fuera, lo justifica, porque sin ella
   una sesión falsificada no deja huella.

## 8. Registro de cambios
- 0.1 (2026-12-10): versión inicial.
- 0.2 (2026-12-10): corregida tras la ronda 1 de `revisor-spec` (sin importantes) y de `auditor-fable` (RECHAZADO):
  - B1: las entradas de una invitación apuntan a la invitación, no a la cuenta ni al correo (AUD-021);
  - B2: el modo de cada entrada lo pone la base, y los tipos del acompañamiento solo los escribe la base (AUD-001);
  - correcciones de Fable: AUD-034 solo para el personal en modo normal; el registro de la cuenta tampoco se cambia ni
    se borra y se lee con la persona de la sesión; fuentes legítimas de persona y laboratorio; autor operador en toda
    entrada suya; D-AUD-3 explica qué abre rechazarla;
  - recomendaciones: `TRUNCATE` y sin cascadas; titulares con «consultar la bitácora»; reutilización de credencial
    y espera del freno en el registro de la cuenta; renovar el identificador no es «elegir laboratorio»;
  - menores del revisor: alcance de AUD-040 en la ola 1a, quién escribe el fin del acompañamiento, AUD-010 cita el
    cambio de GEN-039 del PR de ACC, AUD-036 aclarado y la nota de propuestas de la sección 7.
- 0.2, ronda 2 (2026-12-10): `revisor-spec` sin importantes; `auditor-fable` **APROBADO CON CONDICIONES** (sección 7b).
  Detalles menores corregidos sin otra ronda: los endurecimientos sin decisión quedan como propuesta D-AUD-12; fila de
  AUD-021 arreglada (celda de más); AUD-012 ya no atribuye el vencimiento a la prueba de concepto; AUD-033 dice de dónde
  sale la marca de operador; D-AUD-1 avisa de GEN-018.
- 0.2, seguridad (2026-12-10): `revisor-seguridad` ronda 1 sin importantes; sus detalles menores y la nota de
  rendimiento van como condiciones en la sección 7c.
- 0.3 (2026-12-10): **aprobada por David**, con sus decisiones (sección 7): D-AUD-9 (no guardar dispositivo ni lugar),
  D-AUD-10 (huellas encadenadas en la ola 1b, antes de migrar a clientes reales) y las demás propuestas aceptadas.
  Cambia el texto de AUD-041 y AUD-062, y el alcance de la sección 1 (la lectura del registro de la cuenta entra en
  P9).
- 0.4 (2026-12-12): David vuelve obligatorio, en D-AUD-10, que la cadena de AUD-062 guarde una huella fuera del
  alcance de la cuenta dueña de la base, al aceptar ese riesgo en `docs/AMENAZAS.md`. Cambian AUD-062, D-AUD-10 y el
  alcance de la sección 1. `revisor-seguridad` (ronda 2) agrega las condiciones 5 a 9 de la sección 7c.
- 0.5 (2026-12-12, P3b): David decide que «consultar la bitácora», cuando llega por ser titular, exige el segundo
  factor pasado; el Administrador que la trae por su rol queda igual (D-P3-5 del plan de P3). Cambian la sección 2 y
  D-AUD-1.
- 0.6 (2026-12-12): David decide D-ACC-27 en la SPEC de ACC: la alta automática de un permiso nuevo en el rol
  Administrador lleva autor «sistema», con un tipo reservado a la base. Cambia AUD-001.
- 0.7 (2026-12-12, P3c): David extiende el requisito obligatorio de D-AUD-10 al registro de la cuenta, que
  `labden_dueno` también puede borrar (`docs/AMENAZAS.md`). Cambian AUD-062, D-AUD-10 y el alcance de la sección 1.
