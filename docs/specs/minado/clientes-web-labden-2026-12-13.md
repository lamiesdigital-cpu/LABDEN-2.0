# Minado: clientes del laboratorio (CLI) en Web-LABDEN

Evidencia para que David decida. No es una SPEC aprobada. Todo lo minado está **«por validar»**.
Autorización: David, 2026-12-13, dictada en la sesión del carril B (decisión D-CLI-01 del
paquete de `SPEC-CLIENTES.md`, que llega en otro PR del mismo carril).

## 1. Encabezado

| Repo | Referencia | Commit | Fecha del commit | Uso |
|------|-----------|--------|------------------|-----|
| Web-LABDEN | `origin/main` (copia local) | `4c0a32d` | 2026-12-03 | Fuente principal |
| repo LID (ruta omitida) | `dev` | `6cf92988` | 2026-12-12 | Solo prácticas genéricas |
| Destino (contraste) | carril de documentos | `fb119cc` | — | `SPEC-GENERAL`, `SPEC-ACCESO`, consulta a `SPEC-AUDITORIA` |

Rutas abreviadas de Web-LABDEN: `api/` = `apps/api/src/`, `app/` = `apps/app/src/`, `shared/` = `packages/shared/`.

**Archivos leídos de Web-LABDEN** (completos o por tramos):
- `api/modules/users/`: `routes.ts`, `users.schemas.ts`, `users.logic.ts`, `deactivation.service.ts`.
- `api/services/`: `user-visibility.ts`, `user-mutation-policy.ts`, `payment-terms.ts`, `lab-export.ts` (tramo).
- `api/modules/orders/`: `doctor-lock.logic.ts`, `segment-price.logic.ts`, `price-map-access.logic.ts`,
  `service.ts` y `repository.ts` (tramos).
- `api/modules/catalog/`: `routes.ts`, `repository.ts` (tramos). `api/modules/auth/routes.ts` (login, recuperación).
- `api/modules/admin/order-correction.ts`, `api/lib/`: `middleware.ts`, `audit.ts`, `onboarding-access.ts`.
- `shared/src/schema.ts` (tramos), `shared/src/domain/permissions/capabilities.ts`,
  migraciones `0001`, `0015`, `0018`, `0023`.
- `app/components/lab/`: `DoctorFormModal.tsx`, `QuickCreateDoctorModal.tsx`; `app/app/lab/DashboardClient.tsx`,
  `app/app/admin/users/page.tsx`, `app/components/settings/AdminSettings.tsx` (tramos).
- `apps/Chat_context/`: `alta-de-dentistas.md`, `segmentos-y-descuentos.md`, `pagos-y-plazos.md`.

**De LID:** `specs/08-dentistas/spec.md` (parcial).

**Archivos saltados por sensibles:** ninguno. Varios comentarios del código citan `ops/incidents/`; no se abrieron.

**Pendiente de minar:**
- `shared/src/domain/orders/computeOrderCost.ts` y `computeRemovibleCost.ts` completos (solo búsquedas).
- Finanzas por dentista (`api/modules/finance/analytics.ts`, saldos, antigüedad) y reportes: es de FIN.
- Notificaciones y correos al dentista; chat de la orden.
- Pantallas del portal del dentista (salvo lo que toca sus datos) y `SegmentsManager` / `SegmentPricesEditor`.
- Importar catálogo, exportación y borrado del laboratorio (`lab-deletion.ts`).
- Las pruebas se ubicaron por nombre y algunos títulos; **no se ejecutó ninguna**.

## 2. Resumen de auditoría

| Resultado | Cuántos |
|-----------|---------|
| Coincide | 5 |
| Difiere | 12 |
| Solo en el código | 23 |
| Solo en la SPEC | 5 |
| Riesgos (aparte) | 9 |

Los 40 requisitos minados se reparten en las tres primeras filas. «Solo en la SPEC» está en §4.2.

## 3. Riesgos

**R-CLI-1. El personal del laboratorio puede tomar la cuenta del dentista.**
`api/modules/users/routes.ts:505-597`, `users.logic.ts:32-61`.
Entrada: alguien con `team.manage` (Gerente) manda una contraseña nueva o cambia el correo del dentista.
Daño: entra como el dentista y ve y captura sus órdenes. El dentista pierde su sesión. Queda en bitácora, sin aviso
visible en esa ruta. En 2.0, con una cuenta para varios laboratorios, abriría datos de otros (GEN-006, GEN-040).

**R-CLI-2. El alta y la edición revelan cuentas de otros laboratorios.**
`users/routes.ts:411-423` y `601-609`, `users.logic.ts:64-75`.
Entrada: el laboratorio A captura el correo de un dentista del laboratorio B.
Daño: recibe «ya está registrado en LABDEN» o «pertenece a un usuario dado de baja». A se entera de que existe
y de que B lo dio de baja. Choca con GEN-006 y ACC-002.

**R-CLI-3. Cualquier colaborador lee el directorio y los contactos, sin permiso.**
`users/routes.ts:77-143`, `146-170`, `285-326`.
Entrada: un usuario de Producción (sin `dentists.*`) pide `GET /users?role=doctor&limit=1000`.
Daño: obtiene nombre, correo, teléfono y último acceso de todos los dentistas, y los permisos de sus compañeros.
Solo se le ocultan descuento y segmento. La pantalla esconde el directorio, pero la API no lo protege.

**R-CLI-4. El descuento del dentista no lo garantiza el servidor en todos los casos.**
`api/modules/orders/service.ts:776-808`, `shared/src/domain/orders/computeOrderCost.ts:91,113`.
Entrada: personal con `orders.edit_pricing` crea una orden de fija, removible o implanto y el navegador manda un importe
sin el descuento (o con otro).
Daño: se guarda el importe del navegador; el cobro no corresponde a la condición del cliente. Además, el cálculo
usa números de coma flotante (choca con GEN-140 en ambos puntos).

**R-CLI-5. Cambiar condiciones comerciales no deja rastro.**
`users.logic.ts:77-93` (la foto de bitácora no trae descuento, segmento ni teléfono);
`api/modules/catalog/routes.ts:124-237, 263-295` (segmentos y sus precios sin bitácora).
Entrada: alguien sube el descuento de un dentista, captura órdenes y lo regresa.
Daño: no se puede saber quién ni cuándo; solo quedan «se editó el usuario» y los importes rebajados.

**R-CLI-6. Un dentista dado de baja todavía puede recibir órdenes.**
`orders/service.ts:320-326, 699-702` (solo comprueba que exista el lazo, no el estado).
Entrada: una petición de alta de orden con el identificador de un dentista dado de baja.
Daño: se crea la orden y su deuda a nombre de alguien sin acceso. El selector de la pantalla oculta a los
`suspended`, pero no a los `inactive` (`users/routes.ts:88`).

**R-CLI-7. Convertir un dentista en colaborador borra sus condiciones.**
`users/routes.ts:541-543, 575-577, 676-678`.
Entrada: alguien con `team.manage` edita un dentista y manda rol `laboratorio`.
Daño: se borra su lazo (descuento, segmento, plazo); deja de ser dentista del laboratorio y sus órdenes
anteriores siguen apuntando a una cuenta que ahora es de personal. No se pide confirmación en el servidor.

**R-CLI-8. La base no impone las reglas del cliente.**
`shared/src/schema.ts:246-266`, migración `0018`.
Entrada: una escritura que no pase por la validación (script, ruta nueva, error).
Daño: admite descuento de 500 o negativo, o un segmento de otro laboratorio en el lazo (la llave foránea no
incluye laboratorio). El precio del segmento ajeno se ignora al cotizar (`repository.ts:286-296`); el descuento no
se vuelve a validar al leerlo (`repository.ts:262-269`; el cálculo solo lo acota a 0-100).

**R-CLI-9. Cuenta activa y «correo verificado» sin comprobar nada.**
`users/routes.ts:439-455`, `users.schemas.ts:13-15`.
Entrada: el laboratorio captura mal el correo y pone una contraseña de 6 caracteres.
Daño: el dueño de ese buzón puede recuperar la contraseña (`api/modules/auth/routes.ts:767-814`) y entrar como el
dentista, con las órdenes y los datos de pacientes que se le carguen.

## 4. Discrepancias para David

Las tres salidas de `REVIEW.md` para cada fila: **(a)** prevalece la SPEC, **(b)** prevalece el código y se
actualiza la SPEC, **(c)** manda el cliente (si no se sabe, fila en `PREGUNTAS-CLIENTE.md`). No se propone ninguna.

### 4.1 Difieren

| # | SPEC | Qué dice la SPEC | Qué hace Web-LABDEN | MIN | (a) | (b) | (c) |
|---|------|------------------|---------------------|-----|-----|-----|-----|
| D1 | GEN-006, ACC-001, ACC-003 | Cuenta de la persona separada de su relación con cada laboratorio; nombre por relación | Nombre, correo, teléfono y estado viven en la cuenta; el lazo solo guarda condiciones | 001 | ☐ | ☐ | ☐ |
| D2 | GEN-006 | Un dentista, varios laboratorios | Un dentista, un laboratorio (el modelo de datos admite varios; la operación no) | 002 | ☐ | ☐ | ☐ |
| D3 | GEN-031, GEN-040, ACC-070, ACC-051 | El dentista entra por invitación y fija su contraseña | El laboratorio fija la contraseña; queda activo y verificado, sin correo de invitación | 003 | ☐ | ☐ | ☐ |
| D4 | GEN-006, ACC-002 | El laboratorio no se entera de otros laboratorios | El mensaje de correo repetido lo revela | 006 | ☐ | ☐ | ☐ |
| D5 | GEN-040, ACC-041 | Nadie fija la contraseña de otro; solo se manda enlace | El laboratorio cambia contraseña y correo del dentista | 010 | ☐ | ☐ | ☐ |
| D6 | ACC-050 | El tipo de relación (personal o portal) no cambia nunca | Se puede pasar de dentista a personal y al revés | 011 | ☐ | ☐ | ☐ |
| D7 | GEN-006, GEN-011 | Cada relación es un dato de su laboratorio | El superadmin «traslada» la cuenta; las órdenes quedan en el anterior | 012 | ☐ | ☐ | ☐ |
| D8 | GEN-004 | Lo ajeno responde «no encontrado» | Responde «no autorizado» (403), distinto de inexistente (404) | 019 | ☐ | ☐ | ☐ |
| D9 | ACC-073 | Suspende y da de baja quien tiene «gestionar clientes del portal» | Exige `team.manage`; Recepción no puede | 022 | ☐ | ☐ | ☐ |
| D10 | ACC-053 | Activa, suspendida, dada de baja (esta no se reactiva) | La baja escribe `suspended` y se puede reactivar; hay además `inactive` | 023 | ☐ | ☐ | ☐ |
| D11 | GEN-140 | Los importes los decide el servidor, sin coma flotante | Con permiso de precio, se guarda el importe del navegador | 035 | ☐ | ☐ | ☐ |
| D12 | AUD-005, AUD-011 | Datos personales como «cambió»; sin bitácora no hay acción | Guarda nombre y correo enmascarado; si la bitácora falla, la acción sigue | 039 | ☐ | ☐ | ☐ |

Nota: ACC-070 a ACC-073 tratan el **acceso al portal**. La **ficha del cliente** (datos comerciales) es del módulo
CLI, que aún no tiene SPEC. Antes de decidir D1, D3, D9 y D10 conviene separar las dos cosas (ver §7, S-01).

### 4.2 Solo en la SPEC

| # | SPEC | Qué pide y Web-LABDEN no tiene |
|---|------|--------------------------------|
| E1 | GEN-007, GEN-025 a GEN-029 | Dos tipos de cliente (independiente y clínica) con su personal (ola 2). No hay nada de clínica en el esquema |
| E2 | GEN-031, ACC-070 | Invitación de un solo uso; y configuración «los independientes usan el portal», sin valor de fábrica |
| E3 | ACC-052 | Revocar y reenviar una invitación |
| E4 | ACC-004, GEN-102 | Elegir laboratorio al entrar y sesión nueva por laboratorio |
| E5 | ACC-003 | Nombre de la persona propio de cada laboratorio |

## 5. Lo que Web-LABDEN hace (todo «por validar»)

Formato: ID · tipo · entidades · resultado · evidencia · prueba (si se ubicó).

### 5.1 Ficha y alta

**MIN-CLI-001 (invariante) · Difiere** La ficha del dentista DEBE ser una fila de `users` con rol `doctor` más una
fila en `doctor_laboratories`. No hay un registro de cliente aparte de la cuenta.
· `shared/src/schema.ts:208-266`; `users/routes.ts:443-465`. · **por validar**

**MIN-CLI-002 (invariante) · Difiere** Un dentista DEBE tener laboratorio principal y lista de laboratorios
asociados no vacía; el alta pone uno solo en ambos y el correo único impide repetirlo en otro.
· `schema.ts:235-241`; `users/routes.ts:450-451, 411-423`; `user-visibility.ts:11-14`; MIN-TEN-007, MIN-TEN-008.
· **por validar**

**MIN-CLI-003 (requisito) · Difiere** CUANDO se da de alta un dentista ENTONCES se exige correo, contraseña
(mínimo 6), nombre (mínimo 2) y laboratorio; teléfono opcional. La cuenta nace activa, con correo marcado como
verificado, sin permisos, y en la misma transacción se crea el lazo con descuento (0 si falta) y segmento.
El alta no manda correo.
- Escenario: personal del lab manda un alta con otro `laboratoryId` → se ignora y se usa el suyo.

· `users.schemas.ts:13-31`; `users/routes.ts:398-466`; MIN-TEN-009. · **por validar**

**MIN-CLI-004 (requisito) · Solo en código** CUANDO personal del laboratorio crea un dentista ENTONCES necesita
`dentists.manage` o `dentists.create`; si manda descuento mayor que 0 o un segmento, además `dentists.pricing`.
- Administrador: todo. Gerente: `manage`, `pricing`, `team.manage`. Recepción: `manage`. Recepción y
  aprobación: `create`. Producción, Ver finanzas y Contabilidad: nada de dentistas.
- Escenario: Recepción manda descuento 10 → 403 y no se crea.

· `users/routes.ts:370-390`; `capabilities.ts:40-62`. · Prueba: `tests-db/roles/role-matrix.spec.ts`. · **por validar**

**MIN-CLI-005 (requisito) · Solo en código** CUANDO se usa el alta rápida desde «Nueva orden» ENTONCES solo el
nombre es obligatorio; sin correo, **el navegador** inventa un correo de marcador (dominio `sin-correo.invalid`)
y una contraseña aleatoria, y usa la misma ruta de alta. El dentista queda seleccionado en la orden. A esas
direcciones no se les manda correo.
- Se ofrece con `dentists.manage` o `dentists.create`, cuenta con escritura y laboratorio.
- «Más opciones» muestra correo, contraseña, teléfono y, con `dentists.pricing`, descuento y segmento.

· `QuickCreateDoctorModal.tsx:19-25, 57-73`; `DoctorFormModal.tsx:182-257`; `app/app/lab/orders/new/page.tsx:109-112`;
`shared/src/constants.ts:151-154`; `api/lib/emailService.ts:327, 445`.
· Prueba: `apps/app/e2e/order-quick-doctor.spec.ts`. · **por validar**

**MIN-CLI-006 (requisito) · Difiere** CUANDO el correo ya existe en cualquier laboratorio ENTONCES se rechaza el
alta o el cambio; si la cuenta está de baja, el mensaje es distinto (`EMAIL_SUSPENDED` frente a `EMAIL_EXISTS`).
· `users/routes.ts:411-423, 601-609`. · Prueba: `tests/users/users-logic.spec.ts`. · **por validar**

**MIN-CLI-007 (invariante) · Solo en código** El correo se guarda en minúsculas y sin espacios en los extremos al
darlo de alta, cambiarlo e iniciar sesión. La unicidad de la base distingue mayúsculas; la igualdad la garantiza
la aplicación. · `users/routes.ts:373`; `users.logic.ts:20-25`; `schema.ts:211`. · **por validar**

**MIN-CLI-008 (invariante) · Solo en código** No hay control de duplicados por nombre ni por teléfono, ni aviso de
«dentista parecido»; el teléfono es texto libre sin formato.
· `users.schemas.ts:13-23` y `schema.ts:208-216` (sin restricción). · **por validar**

### 5.2 Edición, visibilidad y lista

**MIN-CLI-009 (requisito) · Solo en código** CUANDO se edita la ficha de otro ENTONCES exige `team.manage` (no
basta `dentists.manage`), mismo laboratorio, y si alguien cambió rol, laboratorio, estado o permisos mientras
tanto responde 409. Pueden cambiar nombre, correo, teléfono, contraseña, descuento, segmento, estado y rol.
El segmento solo viaja si cambió.
· `users/routes.ts:505-549, 646-695`; `DoctorFormModal.tsx:100-111`. · **por validar**

**MIN-CLI-010 (requisito) · Difiere** CUANDO quien tiene `team.manage` manda contraseña no vacía de un dentista
ENTONCES se reemplaza, se cierran sus sesiones y queda en bitácora; vacía significa «no cambiar». Comparte un
límite de cambios por actor con la otra ruta de contraseñas.
· `users/routes.ts:43-54, 505-514, 584-599, 724-741`. · Prueba: `tests/users/password-reset-cross.spec.ts`.
· **por validar**

**MIN-CLI-011 (requisito) · Difiere** CUANDO se cambia el rol de un dentista a personal ENTONCES se borra su lazo;
de personal a dentista se crea. Un dentista nunca conserva permisos.
· `users/routes.ts:575-577, 636-638, 676-686`; `user-mutation-policy.ts:8-11`. · **por validar**

**MIN-CLI-012 (requisito) · Difiere** CUANDO se traslada un usuario a otro laboratorio ENTONCES solo el superadmin
puede, el destino debe estar operativo, el lazo anterior se borra y se crea uno nuevo. Las órdenes no se mueven.
· `users/routes.ts:551-565, 676-686, 716-722`; MIN-TEN-017. · **por validar**

**MIN-CLI-013 (requisito) · Solo en código** CUANDO el dentista edita «su perfil» por la API ENTONCES solo cambia
nombre (mínimo 2) y teléfono; no correo, descuento ni segmento. **El portal no ofrece esa pantalla**: su menú solo
tiene cambiar contraseña y salir.
· `users/routes.ts:61-65, 214-247`; `app/components/doctor/UserMenu.tsx:5-11`. · **por validar**

**MIN-CLI-014 (requisito) · Coincide (GEN-040)** CUANDO el dentista cambia su contraseña ENTONCES debe dar la
actual; se cierran sus sesiones. También puede recuperarla por enlace al correo (vence en 10 minutos en WL;
2.0 fija otro plazo en GEN-036). · `users/routes.ts:880-953`; `auth/routes.ts:767-878`; MIN-ROL-011.
· **por validar**

**MIN-CLI-015 (requisito) · Solo en código** CUANDO el dentista consulta sus datos ENTONCES recibe nombre, correo,
teléfono, estado, nombre del laboratorio, **su descuento** y el identificador de su segmento. No recibe los datos
de otros dentistas ni la lista de sus laboratorios asociados. Su pantalla usa el descuento para mostrar precios.
· `users/routes.ts:173-212, 318-325`; `app/app/doctor/orders/new/page.tsx:206`.
· Prueba: `tests/users/user-detail-visibility.spec.ts`. · **por validar**

**MIN-CLI-016 (requisito) · Solo en código** CUANDO se abre el Directorio de Dentistas ENTONCES lo ven quienes
tienen `dentists.manage` o `dentists.create`; trae a todos los dentistas del laboratorio sin paginar, ordenados por
nombre, separados en «Activos» y «Dados de baja» (todo lo que no es `active`). No tiene buscador. Editar y dar de
baja solo aparecen a Administrador y Gerente.
- La lista general `GET /users` busca por nombre o correo (no teléfono), pagina de 20 en 20 (máximo 1000) y por
  omisión excluye a los `suspended`.

· `users/routes.ts:77-143, 249-281`; `DashboardClient.tsx:96-101, 175-177, 518-521, 1184-1256`. · **por validar**

**MIN-CLI-017 (requisito) · Solo en código** CUANDO cualquier usuario de laboratorio consulta `GET /users` o
`GET /users/:id` ENTONCES ve los datos de contacto de los usuarios de su laboratorio, sin exigir permiso.
· `users/routes.ts:77-97, 285-301`; MIN-TEN-005. Ver R-CLI-3. · **por validar**

**MIN-CLI-018 (invariante) · Coincide (GEN-017)** El descuento y el segmento de un dentista DEBEN llegar vacíos a
quien no tiene `orders.view_prices`. · `users/routes.ts:27-33, 134-135, 280, 313-316`.
· Prueba: `user-detail-visibility.spec.ts`, `role-matrix.spec.ts`. · **por validar**

**MIN-CLI-019 (requisito) · Difiere** CUANDO se consulta o edita a alguien de otro laboratorio, o un dentista
consulta a otro, ENTONCES 403; si no existe, 404.
· `users/routes.ts:294-301, 533-536`; `user-visibility.ts:18-26`; MIN-TEN-006. · **por validar**

### 5.3 Estados, baja, borrado y órdenes

**MIN-CLI-020 (requisito) · Coincide (ACC-054)** CUANDO un dentista no está `active` ENTONCES no puede entrar y
sus sesiones abiertas se rechazan en la siguiente petición.
· `auth/routes.ts:185-195`; `api/services/session-freshness.ts:8`; `deactivation.service.ts:87-109`.
· **por validar**

**MIN-CLI-021 (requisito) · Coincide (ACC-054, ACC-055)** CUANDO se da de baja a un dentista ENTONCES su estado
pasa a `suspended`, se revocan sus sesiones y queda bitácora en la misma transacción; **no se borra** y sus
órdenes, mensajes, archivos y saldos no se tocan. Nadie se da de baja a sí mismo.
· `deactivation.service.ts:28-96`; `users/routes.ts:786-798`. · Prueba: `tests-db/users/deactivate-reassign.spec.ts`
(colaboradores). · **por validar**

**MIN-CLI-022 (requisito) · Difiere** CUANDO se quiere dar de baja o reactivar ENTONCES se exige `team.manage`
(Administrador o Gerente), y un Gerente no actúa sobre administradores ni gerentes.
· `users/routes.ts:505, 787`; `deactivation.service.ts:50-52`. · **por validar**

**MIN-CLI-023 (requisito) · Difiere** CUANDO se edita con estado `active` a un usuario de baja ENTONCES se
reactiva. `inactive` se puede poner por API; `suspended` no (hay que usar la baja). **El panel del laboratorio no
tiene botón para reactivar dentistas**: solo existe para colaboradores y en la pantalla del superadmin.
· `users/routes.ts:519-522`; `users.schemas.ts:39`; `AdminSettings.tsx:36-40, 127-133`;
`app/app/admin/users/page.tsx:261-268`; `DoctorFormModal.tsx:100-111`. · **por validar**

**MIN-CLI-024 (requisito) · Solo en código** CUANDO se pide el borrado definitivo ENTONCES exige `team.manage` y
solo procede si no tiene órdenes (ni siquiera eliminadas), mensajes, archivos ni asignaciones; si las tiene, 409.
Al borrar, el lazo se va con la cuenta. No exige estar de baja antes.
· `users/routes.ts:800-860`; `DashboardClient.tsx:103-139`. · **por validar**

**MIN-CLI-025 (requisito) · Solo en código** CUANDO se asigna un dentista a una orden ENTONCES no se revisa su
estado; uno de baja se puede asignar por API. La herramienta de corrección de Soporte sí ofrece solo activos.
· `orders/service.ts:320-326`; `api/modules/admin/order-correction.ts:22-23`. · **por validar**

**MIN-CLI-026 (invariante) · Coincide (GEN-002, GEN-101)** El dentista de una orden DEBE tener lazo con el
laboratorio de esa orden. Una orden puede no tener dentista.
· `orders/service.ts:315-326, 699-702`; `schema.ts:294`. · **por validar**

**MIN-CLI-027 (requisito) · Solo en código** Bloqueo por dentista (`doctor-lock`):
- CUANDO la orden no tiene dentista ENTONCES se le puede asignar uno del laboratorio.
- CUANDO ya tiene uno y se manda otro ENTONCES solo el superadmin real (Soporte) puede; el resto recibe 400.
  El modo fantasma no cuenta como Soporte.
- CUANDO se intenta dejarla sin dentista ENTONCES nadie puede. Mandar el mismo no es cambio.
- Las secciones de un mismo caso tienen un solo dentista; si una hermana tiene otro, asignar da 400.
- Se decide contra el dentista guardado; si cambió mientras tanto, 409. El dentista nunca lo cambia.
- Salida ofrecida al laboratorio: cancelar la orden En revisión o pedir corrección a Soporte.

· `api/modules/orders/doctor-lock.logic.ts:1-74`; `orders/service.ts:328-347`; `orders/repository.ts:66`.
· Pruebas: `tests/orders/doctor-lock.logic.spec.ts`, `tests-db/orders/doctor-lock.spec.ts`. · **por validar**

No se encontró «bloqueo de cliente» por adeudo: el bloqueo por dentista es solo sobre **cambiar el dentista de una
orden**, no sobre suspender a un cliente.

### 5.4 Segmentos

**MIN-CLI-028 (requisito) · Solo en código** Un segmento es un grupo de clientes de un laboratorio con su lista de
precios alternativa. CUANDO se crea, edita, desactiva o elimina ENTONCES exige `lab.configure` (Administrador y
Gerente). El nombre no se repite entre los activos (comparación exacta). Tiene orden y una marca «por omisión»
que se guarda y se exporta pero no se encontró que haga nada.
· `catalog/routes.ts:73-237`; `schema.ts:551-563`; `lab-export.ts:203`. · **por validar**

**MIN-CLI-029 (requisito) · Solo en código** CUANDO se asigna un segmento a un dentista (uno o ninguno) ENTONCES
debe ser del mismo laboratorio y estar activo; uno desactivado solo se conserva si ya lo tenía.
· `users/routes.ts:425-437, 612-634`; `user-mutation-policy.ts:30-53`.
· Prueba: `tests-db/users/doctor-segment-inactive.spec.ts`. · **por validar**

**MIN-CLI-030 (requisito) · Solo en código** CUANDO se cotiza para un dentista con segmento activo ENTONCES el
precio del segmento reemplaza al base concepto por concepto; lo que no tenga precio de segmento usa el base.
El dentista solo obtiene sus propios precios; el personal solo los de dentistas de su laboratorio.
· `orders/repository.ts:271-313`; `segment-price.logic.ts`; `price-map-access.logic.ts`. · **por validar**

**MIN-CLI-031 (requisito) · Solo en código** CUANDO se desactiva un segmento ENTONCES sus dentistas conservan la
asignación pero cotizan a precio base en lo que se capture o recalcule; antes la pantalla muestra cuántos
dentistas y órdenes en curso toca. CUANDO se elimina definitivamente y tiene dentistas o precios ENTONCES 409.
La lista solo muestra activos.
· `catalog/routes.ts:94-121, 177-237`; `catalog/repository.ts:134-173`.
· Pruebas: `tests-db/catalog/segment-usage.spec.ts`, `tests-db/pricing/segment-deactivated-edit-freeze.spec.ts`.
· **por validar**

### 5.5 Descuento

**MIN-CLI-032 (invariante) · Solo en código** El descuento del cliente es un **porcentaje** entero de 0 a 30, en
pasos de 5, guardado en `doctor_laboratories.discount_percentage`. El rango lo impone solo la validación de la API.
· `users.schemas.ts:21, 42`; `DoctorFormModal.tsx:223-235`. · **por validar**

**MIN-CLI-033 (requisito) · Solo en código** CUANDO se fija al dar de alta ENTONCES exige `dentists.pricing`;
CUANDO se cambia después ENTONCES la ruta exige `team.manage` (los perfiles que lo tienen también tienen
`dentists.pricing`). Lo ven quienes tienen `orders.view_prices` y el propio dentista.
· `users/routes.ts:387-389, 505, 687-695`; `capabilities.ts:40-62`. · **por validar**

**MIN-CLI-034 (requisito) · Solo en código** CUANDO el servidor calcula el importe (guardas y ortodoncia; orden
creada por el dentista; personal sin permiso de precio; recálculo al cambiar el trabajo) ENTONCES aplica sobre el
subtotal (ya con precios de segmento y descuentos por línea) el porcentaje vigente del **dentista de la orden**,
y la urgencia se suma después, una vez. No se aplica al cobrar: el pago va contra el importe guardado.
· `orders/service.ts:770-808, 1212-1227`; `computeOrderCost.ts:112-116`; `segmentos-y-descuentos.md` (ayuda).
· Prueba: `tests/orders/service-recompute.spec.ts`. · **por validar**

**MIN-CLI-035 (requisito) · Difiere** CUANDO personal con `orders.edit_pricing` crea una orden de un tipo sin
cálculo obligatorio del servidor ENTONCES se guarda el importe que manda el navegador (que aplicó el descuento).
· `orders/service.ts:661, 776, 806-808`. · **por validar**

**MIN-CLI-036 (invariante) · Solo en código** Cambiar el descuento o el segmento NO DEBE recotizar por sí solo las
órdenes guardadas; se recalculan cuando cambia su trabajo.
· `orders/service.ts:1204-1227`; `orders/price-freeze.logic.ts` (ubicado, no leído); ayuda de segmentos.
· Pruebas: `tests-db/pricing/edit-freeze.spec.ts`. · **por validar**

### 5.6 Crédito y términos de pago

**MIN-CLI-037 (requisito) · Solo en código** El crédito es un **plazo en días**, no un límite de importe. CUANDO
una orden se entrega por primera vez y no tiene fecha compromiso ENTONCES vence en el día de entrega (zona del
laboratorio) más: plazo de la orden, si no el del lazo dentista-laboratorio, si no el del laboratorio, si no 30.
0 es de contado.
- El plazo de la orden solo se acepta de quien puede fijar precios.
- **El plazo por dentista y el del laboratorio no se pueden escribir desde la aplicación** (no hay ruta ni
  pantalla que los guarde): en la práctica rige el de la orden o 30.
- No se encontró límite de crédito ni que el adeudo o el vencimiento bloqueen nada.
- El plazo y el vencimiento se ocultan a quien no ve precios.

· `payment-terms.ts:8-46`; `orders/service.ts:818, 1100, 1943-1958`; `orders/repository.ts:736-743`;
`labs/routes.ts:250-270`; `order-visibility.logic.ts:75`; migración `0015`.
· Prueba: `tests/orders/payment-terms.spec.ts`. · **por validar**

### 5.7 Importación, exportación y bitácora

**MIN-CLI-038 (invariante) · Solo en código** No existe importación masiva de dentistas. Sí salen en la
exportación del laboratorio: contacto, estado, plazo, descuento y segmento.
· Búsqueda en `apps/` sin resultado; `api/services/lab-export.ts:131-144`. · **por validar**

**MIN-CLI-039 (requisito) · Difiere** CUANDO cambia la ficha ENTONCES quedan en `audit_logs`: `user.create`,
`user.update` (antes y después: correo enmascarado, nombre, rol, estado, laboratorio, permisos),
`user.profile_update`, `user.email_change`, `user.password_reset`, `user.password_change`, `user.deactivate`,
`user.tenant_transfer`, `USER_PERMANENT_DELETE` y `USER_CREATE_FAILED`. Salvo la baja, si la escritura falla la
acción sigue. El borrado definitivo y los intentos fallidos no llenan la columna de laboratorio.
· `users/routes.ts:232-239, 395-421, 483-490, 707-753, 857`; `users.logic.ts:77-93`; `api/lib/audit.ts:35-76`.
· **por validar**

**MIN-CLI-040 (invariante) · Solo en código** Descuento, segmento, teléfono, plazo, segmentos y precios por
segmento **no** quedan en bitácora con su valor ni como «cambió». (GEN-120 pide bitácora para «dinero»; si las
condiciones comerciales cuentan como dinero, esto pasa a discrepancia.)
· `users.logic.ts:77-93`; `catalog/routes.ts` (sin escritura de bitácora). · **por validar**

## 6. Errores y huecos de Web-LABDEN (para no heredar)

Los de seguridad son R-CLI-1 a R-CLI-9 (§3). Además, errores de funcionamiento:

| ID | Caso concreto | Dónde |
|----|---------------|-------|
| X-01 | Se da de baja un dentista por error: el laboratorio no tiene botón para reactivarlo, aunque su ayuda dice «puedes reactivarlo después» | `AdminSettings.tsx:36-40`; `DashboardClient.tsx:1224-1256` |
| X-02 | La cadena de crédito promete plazo por dentista y por laboratorio, pero nada los escribe | `payment-terms.ts:18-28`; `users/routes.ts:458-463, 687-695` |
| X-03 | La ayuda dice «vacío = sin plazo definido»; el código vence a 30 días | `pagos-y-plazos.md`; `payment-terms.ts:8, 23-27` |
| X-04 | La ayuda dice que eliminar un segmento regresa a sus dentistas a precio base; el servidor lo rechaza si está en uso | `segmentos-y-descuentos.md`; `catalog/routes.ts:223-228` |
| X-05 | El filtro de dentista en Finanzas usa la lista que excluye a los de baja: no se puede filtrar su adeudo desde ahí | `app/app/lab/finanzas/page.tsx:54`; `users/routes.ts:88` |
| X-06 | El selector de «Nueva orden» pide 500 y Finanzas 200; más dentistas se cortan sin aviso | `lab/orders/new/page.tsx:265`; `finanzas/page.tsx:54` |
| X-07 | Guardar precios por segmento escribe fila por fila sin transacción: un fallo deja la lista a medias | `catalog/routes.ts:285-292` |
| X-08 | Renombrar o reactivar un segmento con el nombre de otro activo choca con el índice único; la ruta de edición no lo traduce (probable 500, **sin verificar**) | `catalog/routes.ts:158-175` |
| X-09 | El alta rápida depende de que el navegador invente correo y contraseña: la API no conoce «cliente sin acceso» | `QuickCreateDoctorModal.tsx:22-25` |
| X-10 | No hay forma de distinguir una clínica de un dentista; el nombre hace de todo | `schema.ts:208-233` |

## 7. Sugerencias para 2.0 (propuestas del agente, **no** son decisiones)

- **S-01** Separar tres cosas: **cuenta** de la persona (global), **ficha del cliente** (del laboratorio, con su
  nombre, teléfono, condiciones y estado) y **acceso al portal** (la relación de ACC). Un cliente puede existir sin
  cuenta; así no hacen falta correos inventados.
- **S-02** Tipo de cliente desde la primera migración (independiente o clínica), aunque las clínicas sean de la ola 2.
- **S-03** El alta rápida crea solo la ficha; la invitación es otro paso con su permiso.
- **S-04** Aviso de posibles duplicados (nombre normalizado, teléfono) **dentro** del laboratorio, sin bloquear.
  Nunca comparar contra otros laboratorios.
- **S-05** Permisos separados para ver contactos, editar la ficha, cambiar condiciones y dar de baja.
- **S-06** Condiciones comerciales (descuento, segmento, plazo) con historial: quién, cuándo, antes y después.
  No son datos personales. Falta decidir si admiten fecha de vigencia.
- **S-07** Descuento, rangos, plazo por omisión y segmentos como configuración del laboratorio, **sin valor de
  fábrica** (AGENTS §3); decidir qué hace el sistema si faltan. El 0-30 en pasos de 5 y los 30 días son de WL y
  necesitan confirmación del cliente.
- **S-08** Restricciones en la base: rango del descuento y segmento del mismo laboratorio (llave compuesta).
- **S-09** Un cliente inactivo no recibe órdenes nuevas (decidir), y conserva órdenes y saldos visibles y
  filtrables.
- **S-10** Importación desde archivo con vista previa y todo o nada, útil para laboratorios nuevos. La migración de
  WL es otra cosa.

Preguntas que probablemente haya que hacer (no se agregaron a `PREGUNTAS-CLIENTE.md`): ¿quién puede editar la
ficha y dar de baja (¿Recepción?)?, ¿hay límite de crédito o bloqueo por adeudo?, ¿qué descuentos se permiten?,
¿el dentista ve su porcentaje?, ¿el dentista edita sus datos?, ¿qué datos fiscales lleva un cliente? (WL no tiene
ninguno en la ficha; no se inventan).

## 8. Tablas y campos (para la migración; sin datos)

`id` es `varchar` con identificador aleatorio por omisión salvo que se diga otra cosa. «Obl.» = `NOT NULL`.

### `users` (la ficha y la cuenta del dentista; también el personal)

| Columna | Tipo | Obl. | Notas |
|---------|------|------|-------|
| `id` | varchar | sí | Llave primaria |
| `auth_id` | text | no | Único. Guarda el **hash de la contraseña** pese al nombre |
| `email` | text | sí | Único en todo el sistema (sensible a mayúsculas en la base) |
| `name` | text | sí | |
| `phone` | text | no | Texto libre; puede ser cadena vacía |
| `avatar_url` | text | no | |
| `role` | enum `role` | sí | `superadmin`, `laboratorio`, `doctor` |
| `laboratory_id` | varchar | no | FK `laboratories`. CHECK: obligatorio si `doctor` o `laboratorio` |
| `associated_lab_ids` | json | no | Por omisión `[]`; CHECK: no vacío si `doctor` |
| `status` | enum `user_status` | sí | `active` (omisión), `inactive`, `suspended` |
| `permissions` | json | no | Vacío en dentistas |
| `session_version` | bigint | sí | 0; CHECK ≥ 0 |
| `email_verified_at`, `last_login_at` | timestamp | no | |
| `preferences` | json | no | Tema, idioma, avisos |
| `created_at`, `updated_at` | timestamp | sí | |

### `doctor_laboratories` (lazo y condiciones)

| Columna | Tipo | Obl. | Notas |
|---------|------|------|-------|
| `doctor_id` | varchar | sí | FK `users`, borrado en cascada. Parte de la llave primaria |
| `laboratory_id` | varchar | sí | FK `laboratories`, cascada. Parte de la llave primaria |
| `net_days` | integer | no | Sin CHECK; la aplicación no lo escribe |
| `discount_percentage` | integer | no | Omisión 0; sin CHECK |
| `segment_id` | varchar | no | FK `client_segments`, al borrar queda nulo |

Sin fecha de alta, sin estado propio y sin auditoría de cambios en el lazo.

### `client_segments`

| Columna | Tipo | Obl. | Notas |
|---------|------|------|-------|
| `id` | varchar | sí | Llave primaria |
| `laboratory_id` | varchar | sí | FK `laboratories`, cascada |
| `name` | text | sí | Único por laboratorio entre activos (índice parcial) |
| `is_default` | boolean | sí | falso |
| `sort_order` | integer | sí | 0 |
| `is_active` | boolean | sí | verdadero |
| `created_at`, `updated_at` | timestamp | sí | |

### `services_catalog_segment_prices`

| Columna | Tipo | Obl. | Notas |
|---------|------|------|-------|
| `id` | varchar | sí | Llave primaria |
| `catalog_id` | varchar | sí | FK `services_catalog`, cascada |
| `segment_id` | varchar | sí | FK `client_segments`, cascada |
| `price` | numeric(10,2) | no | Nulo = usar precio base |
| `created_at`, `updated_at` | timestamp | sí | |

Único (`catalog_id`, `segment_id`). Sin `laboratory_id` propio (choca con GEN-101).

### Columnas relacionadas en otras tablas

| Tabla.columna | Tipo | Obl. | Notas |
|---------------|------|------|-------|
| `orders.doctor_id` | varchar | no | FK `users`, al borrar queda nulo |
| `orders.net_days` | integer | no | Plazo de la orden |
| `orders.payment_due_date` | date | no | Fecha compromiso (nació `timestamp` en `0015`) |
| `laboratories.settings.defaultNetDays` | json (número) | no | La aplicación no lo escribe |
| `audit_logs` | — | — | `user_id`, `user_email`, `action`, `entity`, `entity_id`, `laboratory_id`, `changes`, `metadata`, IP, navegador, fecha |

El aislamiento en la base de estas tablas ya está minado: MIN-TEN-010, MIN-TEN-011.

## 9. Buenas prácticas genéricas de LID (anonimizadas)

Solo como ideas; no son reglas de 2.0. Cada una cita la línea de `specs/08-dentistas/spec.md` del repo LID
(rama `dev`, `6cf92988`) de donde sale; es una spec escrita por ingeniería inversa, no se verificó su código.

- El **cliente** (cuenta comercial) y el **dentista** son registros distintos entre sí y del usuario que entra
  (`:17`).
- El tipo de cliente no cambia una vez creado y la orden no cambia de cliente (`:90`).
- Las condiciones comerciales solo viajan a quien tiene permiso de ver importes, y se editan aparte (`:66`, `:80`).
- Duplicados detectados por código y nombre normalizado, con la misma regla en alta, edición e importación (`:91`).
- Edición con número de revisión (la segunda edición simultánea se rechaza) y comandos repetibles sin duplicar
  (`:79`, `:100`).
- Estados comerciales y sus transiciones como configuración, sin valores escritos en el código (`:96`).
- Cambios de estado con motivo (`:82`); se puede vincular y desvincular un dentista de un cliente (`:85`).
- Importación con plantilla, validación sin efectos, todo o nada, filtro de archivos peligrosos y bitácora también
  de lo rechazado (`:92`, `:94`, `:108`).
- Varios contactos por cliente, con un responsable de cobro que no se puede desactivar (`:41`, `:83`).
- Cada alta, edición y cambio deja bitácora (`:103`).

## 10. Preguntas concretas

| Pregunta | Respuesta corta | Evidencia |
|----------|-----------------|-----------|
| ¿Ficha = usuario? ¿Sin cuenta? ¿Cómo entra? | Es la misma fila de `users` más el lazo. No hay ficha sin cuenta (se simula con correo de marcador). Entra con la contraseña que le pone el laboratorio o recuperándola | MIN-CLI-001, 003, 005 |
| ¿Campos y obligatorios? ¿Clínica? | Correo, contraseña, nombre; teléfono opcional; descuento y segmento. Sin distinción de clínica | MIN-CLI-003; X-10 |
| ¿Duplicados? | Solo correo, único en todo el sistema; nada por teléfono ni nombre | MIN-CLI-006 a 008 |
| ¿Estados, borrar, órdenes? | `active`, `inactive`, `suspended`. Baja = `suspended`; borrado solo sin registros; las órdenes no se tocan | MIN-CLI-020 a 025 |
| ¿Descuento? | Porcentaje 0-30 de 5 en 5, en el lazo; al calcular el importe, no al cobrar; lo cambia Administrador o Gerente | MIN-CLI-032 a 036 |
| ¿Segmentos? | Lista de precios por grupo; `lab.configure`; desactivar = precio base; eliminar en uso se rechaza | MIN-CLI-028 a 031 |
| ¿Crédito? | Solo días (orden, dentista, laboratorio, 30); sin límite de importe ni bloqueos | MIN-CLI-037 |
| ¿Bloqueo por dentista? | No se puede cambiar el dentista de una orden; solo Soporte | MIN-CLI-027 |
| ¿Alta rápida? | Solo nombre; `dentists.manage` o `dentists.create` | MIN-CLI-005 |
| ¿Qué ve y edita el dentista? | Ve sus datos y su descuento; en pantalla solo cambia contraseña (la API admite nombre y teléfono) | MIN-CLI-013 a 015 |
| ¿Importación masiva? | No existe | MIN-CLI-038 |
| ¿Bitácora? | Alta, edición, baja y contraseñas; **no** descuento, segmento, teléfono ni segmentos | MIN-CLI-039, 040 |

## 11. Dudas

1. ¿Existen en producción plazos en `doctor_laboratories.net_days` o `defaultNetDays` puestos a mano? El código no
   los escribe; no se consultaron datos. Importa para la migración.
2. ¿Hay dentistas con estado `inactive`, con varios lazos o con correo de marcador? Se ve posible, no frecuencia.
3. ¿Qué significa la marca «por omisión» de un segmento? No se encontró efecto.
4. Los mensajes de la tarjeta usan «Inactiva» para todo lo que no es `active`: no queda claro si `inactive` es un
   estado de negocio distinto de la baja.
5. Si el segmento desactivado se puede volver a activar desde alguna pantalla (la API sí; la lista solo trae
   activos).
6. Los avisos y correos a dentistas de baja no se comprobaron.
7. X-08 es una inferencia: no se leyó el manejador global de errores completo ni se ejecutó el caso.
