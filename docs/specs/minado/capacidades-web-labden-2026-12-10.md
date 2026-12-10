# Mapa de capacidades de Web-LABDEN (Fase 1 · Alcance)

Todo lo de este documento es **por validar**: son lecturas ligeras (nombres de carpetas, rutas, tablas, enums), no minado de comportamiento.

- **Repo leído:** repo WL (copia local, solo lectura; ruta omitida) (solo lectura)
- **Commit:** `c3415c2` · **Rama:** `feat/exocad-local-pilot` (no es `main`: puede incluir trabajo no liberado)
- **Fecha:** 2026-12-10
- **SPEC destino:** `docs/specs/SPEC-GENERAL.md` (plantilla vacía; no se contrasta)
- **Alcance:** solo Fase 1. No se leyó lógica ni cadenas de llamadas. No se abrieron `.env`, credenciales, respaldos, volcados ni `ops/incidents`. `ops/` y `scratchpad/` se vieron solo por nombre de carpeta.

## Estructura detectada

Monorepo npm con Turbo (`apps/api`, `apps/app`, `packages/shared`), Node 24.
- `apps/api`: API (módulos por dominio en `src/modules/`, servicios transversales en `src/services/` y `src/lib/`, tarea diaria en `src/jobs/dailyCron.ts`).
- `apps/app`: frontend Next.js (carpetas `app/lab`, `app/doctor`, `app/admin`, `app/auth`, `app/ayuda`), con Playwright y Vitest.
- `packages/shared`: esquema de base (`schema.ts`, Drizzle), constantes y tipos compartidos, y 50 archivos de migración en `drizzle/`.
- `apps/shared` y `apps/Chat_context`: no se examinaron (pendiente).
- Ignorados: `node_modules`, `dist`, `coverage`, `test-results`.
- Aprox. 266 archivos `.ts/.tsx` en el frontend; aprox. 220 rutas HTTP declaradas en los módulos de la API (conteo grueso por coincidencia de `.get/.post/...`).
- Las tablas dicen 3 roles: `superadmin`, `laboratorio`, `doctor`.

## Tabla de capacidades (por validar)

| # | Capacidad | Qué hace (llano) | Evidencia (entradas principales) | Tamaño aprox. | Señales notables |
|---|---|---|---|---|---|
| 1 | Órdenes de trabajo | Alta, edición, estados (pendiente, en revisión, en proceso, terminada, entregada, cancelada), historial, correcciones y vista de impresión. Incluye el odontograma. | API `modules/orders/routes.ts`, `service.ts`, `repository.ts`; front `app/lab/orders/*`, `app/doctor/orders/*`; `components/orders`, `Odontogram.tsx`, `BridgeBuilder.tsx` | 45 archivos API; 49 rutas en el archivo principal | **Salud/personales** (paciente, piezas dentales). **Dinero** (congelado de precios, órdenes entregadas sin precio). Concurrencia. Bloqueo por dentista (`doctor-lock`). |
| 2 | Archivos de la orden | Subida de archivos (escaneos, imágenes) a una orden, miniaturas y enlaces firmados. | `orders/files.routes.ts`, `files.service.ts`, `upload-detect.logic.ts`, `thumbnail.logic.ts`, `signed-url-cache.ts`; `lib/storage.ts`, `services/lab-storage.ts` | ~8 archivos; 6 rutas | **Almacenamiento externo** (Supabase). **Datos clínicos**. Retención (`storage-retention.ts`). |
| 3 | Mensajes de la orden | Conversación entre laboratorio y doctor dentro de una orden. | `orders/messages.routes.ts`, `.service.ts`, `.repository.ts`; hook `useOrderMessages` | ~4 archivos; 8 rutas | Datos personales en texto libre. Genera notificaciones. |
| 4 | Pruebas (try-in) de una orden | Seguimiento de pruebas del trabajo (pendiente, completada, requiere ajuste, enviada). | `orders/order-tests.*`; catálogo `pruebas-catalog.data.ts`; hook `useOrderTests` | ~5 archivos; 6 rutas | Estado propio por prueba. |
| 5 | Producción y estaciones | Tablero de producción por estaciones (áreas del laboratorio), responsables, enrutamiento de órdenes, asignación de técnicos y capacidad diaria. | `modules/stations/*`; `orders/stations-routing.logic.ts`; `services/technician-assignment.ts`, `least-loaded.ts`; front `app/lab/produccion`, `components/production`, `OrderCapacityCalendar` | ~6 archivos API; 16 rutas | Escalamiento (`services/escalation.ts`). Tablas `lab_stations`, `order_station_events`. |
| 6 | Catálogo de servicios y precios | Catálogo del laboratorio (fija, removible, oclusal, ortodoncia, servicios, pruebas), carga masiva, asistente de configuración y precios por segmento de cliente. | `modules/catalog/*` (carga con semillas de datos de catálogo); front `settings/Catalog*`, `SegmentPricesEditor`, `lib/catalog-upload`, `lib/catalog-wizard` | 8 archivos API; 29 rutas | **Dinero** (precios, precio por segmento). Semillas de catálogo dentro del código. Scripts de relleno (`backfill-*`). |
| 7 | Segmentos de cliente | Agrupa doctores/clínicas en segmentos con precios distintos. | tablas `client_segments`, `services_catalog_segment_prices`; `SegmentsManager.tsx`; `useSegments` | Pequeño | **Dinero**. |
| 8 | Finanzas del laboratorio | Cuentas por cobrar, pagos de doctores (efectivo, transferencia, tarjeta), tendencias, mejores dentistas y reporte de cobranza. | `modules/finance/routes.ts`, `payment-input.logic.ts`, `payment-visibility.logic.ts`, `analytics.ts`; `services/payment-terms.ts`; front `app/lab/finanzas`, `components/finance`, `reports/CollectedReport` | ~14 archivos API (parte es facturación SaaS); 24 rutas | **Dinero** (tabla `payments`, saldos, términos de pago). Ver duda sobre la mezcla con la capacidad 9. |
| 9 | Suscripción y facturación de la plataforma (SaaS) | Cobro del propio servicio a cada laboratorio: planes, prueba gratuita, gracia, cobro fallido (dunning), modo solo lectura, pantalla de pago. | `finance/webhooks.ts`, `webhookHandlers.ts`, `billingAccountSync.ts`, `subscriptionTransitions.ts`, `invoiceRecovery*`; `lib/stripe.ts`; `services/billing-*.ts`, `trial.ts`; front `lab/settings/billing`, `admin/billing`, `components/billing` | ~14 archivos API; tablas `plans`, `subscriptions`, `billing_accounts`, `billing_invoices`, `billing_events` | **Pagos externos (Stripe)** con webhooks. **Dinero**. Máquina de estados del laboratorio (`domain/laboratoryStateMachine.ts`). Puede no ser parte de LABDEN 2.0 (ver dudas). |
| 10 | Reportes | Reportes operativos y de cobranza para el laboratorio. | `modules/reports/*`; front `app/lab/reportes`, `components/reports`, `lib/reports`; `useReports` | 2 archivos API; 4 rutas | Dinero. |
| 11 | Gestión de usuarios y equipo | Alta, edición, desactivación y visibilidad de usuarios (equipo del laboratorio y doctores), permisos del equipo. | `modules/users/*` (`deactivation.service.ts`, `users.logic.ts`); `services/user-mutation-policy.ts`, `user-visibility.ts`, `technician-eligibility.ts`; front `admin/users`, `TeamMemberModal`, `DoctorFormModal`, `useMyLabPermissions` | 4 archivos API; 34 rutas | **Datos personales** (correos, nombres). Política de qué cambios se permiten. |
| 12 | Doctores y relación con laboratorios | Un doctor puede estar vinculado a uno o varios laboratorios; alta rápida de doctor desde una orden. | tabla `doctor_laboratories`; `QuickCreateDoctorModal`; `app/doctor/*` | Pequeño | Vínculo N a N entre doctor y laboratorio. **Personales**. |
| 13 | Laboratorio: configuración y ciclo de vida | Datos del laboratorio, logo, zona horaria, contacto, exportación de datos, borrado y purga. | `modules/labs/*`; `services/lab-export*.ts`, `lab-deletion.ts`, `purge.ts`, `lab-self-view.ts`, `tz.ts`; front `app/lab/settings` | 2 archivos módulo + ~8 servicios; 31 rutas | **Datos personales** (exportación, borrado: derechos del titular). Tokens de exportación. |
| 14 | Autenticación y sesiones | Inicio de sesión, registro, verificación de correo, recuperación y cambio de contraseña, sesiones. Ver sección transversal. | `modules/auth/*`; `lib/auth.ts`, `tokenStore.ts`; front `LoginClient`, `app/auth`, `forgot-password`, `reset-password`; tablas `auth_session_*` | 3 archivos módulo; 16 rutas | **Credenciales**. Correo (Resend). Límite de intentos. Sesión con "frescura". |
| 15 | Notificaciones (internas, correo, push) | Avisos dentro de la app, correo y notificaciones push (web-push). Ver transversal. | `modules/notifications/*`, `modules/push/*`; `lib/emailService.ts`; hook `useNotifications`; `components/pwa` | ~11 archivos; 10 rutas | **Correo (Resend)** y **push**. Datos personales en mensajes. |
| 16 | Asistente de soporte (bot) y ayuda | Chatbot de soporte con base de conocimiento propia (fragmentos de ayuda), escalamiento a persona y artículos de ayuda. | `modules/support-bot/*`; `services/help-*.ts`; tablas `bot_*`; front `SupportWidget`, `app/ayuda`, `lib/support-bot`, `lib/help`; `admin/support` | 3 archivos módulo; 20 rutas | Conversaciones guardadas (posibles datos personales). Parece usar un modelo de lenguaje: **por validar**. |
| 17 | Administración de la plataforma (superadmin) | Panel interno: laboratorios, usuarios, ingresos, métricas, marketing, seguridad (auditoría, incidentes, monitoreo), operaciones, inteligencia y corrección de órdenes. "Modo fantasma" de solo lectura para ver como un laboratorio. | `modules/admin/*` (`audit.ts`, `order-correction.ts`, `revenue.ts`, `platformMetrics`); front `app/admin/*`, `components/admin`; tablas `revenue_events`, `platform_metrics_daily`, `acquisition_spend_monthly` | 7 archivos API; 4 rutas en el archivo principal (más en otros); ~13 pantallas | **Dinero** (ingresos y gasto de adquisición del proveedor). Acceso transversal a todos los laboratorios. Observabilidad con Sentry. |
| 18 | Integración Exocad (piloto) | Diagnóstico y ajustes de una integración con el software de diseño Exocad, en piloto local. | `orders/exocad*.ts` (`exocad.logic`, `exocad-pilot.logic`, `exocad-diagnosis.logic`, `exocad.settings`); `components/settings/ExocadSettings` | 4 archivos | **Integración externa** en piloto, de la rama leída. **Por validar** si está en uso. |

## Capacidades transversales (por validar)

- **Autenticación:** módulo `auth` más `lib/auth.ts`, `tokenStore.ts`, `session-freshness.ts` y tablas `auth_session_activations` y `auth_session_state`. Registro con verificación de correo, recuperación de contraseña, cookies (`auth.cookie.logic.ts`) y límite de intentos (`lib/rateLimit.ts`). El middleware rechaza con códigos como `SESSION_INCONSISTENT`. Falta ver el mecanismo del token.
- **Roles y permisos:** tres roles en el esquema: `superadmin`, `laboratorio`, `doctor`. Hay permisos de equipo dentro del laboratorio (`useMyLabPermissions`, `user-mutation-policy`, `user-visibility`). Además, el middleware tiene bloqueos por estado: `LAB_READ_ONLY` y `GHOST_MODE_READ_ONLY`. Estados de laboratorio: activo, inactivo, prueba, suspendido, solo lectura, archivado. Estados de usuario: activo, inactivo, suspendido.
- **Multi-cliente (tenant):** el tenant es el **laboratorio** (tabla `laboratories`, columna `lab_id`, vista en 9 líneas del esquema). Los doctores se vinculan por `doctor_laboratories` (N a N). Se ve alcance por orden en `services/order-scope.ts` y `orders/order-access.ts`. La migración `0042_public_schema_rls_hardening.sql` indica que hay endurecimiento de RLS en el esquema público. **Falta ver** de dónde sale `lab_id` en cada petición (token o petición) y si las políticas RLS se aplican a todas las tablas con `lab_id`.
- **Auditoría:** tabla `audit_logs`, `lib/audit.ts`, `orders/audit-actions.ts`, historial de órdenes (`history-*`), pantallas `admin/security/audit`, `incidents`, `monitoring` y `backlog`. También `services/sensitive-change.ts`.
- **Notificaciones:** ver capacidad 15; tipos: orden creada, actualizada, completada, mensaje, pago fallido, sistema, entrada a estación, pago recibido.
- **Manejo de errores y registro:** `error-handler.ts`, `lib/errorHandler.ts`, `services/request-logger.ts`, `pii.ts` (parece borrar datos personales), Sentry (`sentry-ops-*`).
- **Tareas programadas:** `jobs/dailyCron.ts` (servicio programado en Railway según su comentario), con latido (`cron-heartbeat`), expiración, purga, retención de almacenamiento y dunning.
- **Infraestructura:** Postgres sobre Supabase (`supabase-ref`, `supabaseRootCa`, `dbSslPolicy`), Stripe, Resend, web-push, Sentry, Railway. `readiness.ts` y `public-surface.ts` sin examinar.
- **Pruebas y gobierno propios:** `ops/agents/constitution-tests` y `ops/security/CONSTITUTIONAL_INVARIANTS.spec.ts` (invariantes de seguridad ya escritas en Web-LABDEN; candidatas a minar). `apps/api/tests-db` hay pruebas contra base.

## Dudas (por validar)

1. ¿Qué parte de Web-LABDEN es del producto de laboratorio dental y cuál es del negocio de vender el SaaS (capacidades 9 y 17)? ¿LABDEN 2.0 incluye la suscripción y el cobro por laboratorio?
2. ¿La rama `feat/exocad-local-pilot` es representativa? ¿La integración Exocad se llevará a 2.0?
3. ¿Hay facturación electrónica fiscal (CFDI) del laboratorio a sus doctores? No se vio ningún módulo; las facturas vistas (`billing_invoices`) parecen ser del cobro del SaaS. No se afirma.
4. ¿El asistente de soporte usa un modelo de lenguaje externo? No se vio el proveedor.
5. ¿De dónde sale el `lab_id` de cada petición y cómo se aplica el aislamiento (filtro en consultas, RLS o ambos)? Es lo primero que conviene minar.
6. ¿Qué es `apps/shared`, `apps/Chat_context` y `apps/api/scripts` (scripts de relleno)? No examinados.
7. ¿`finance` (cobranza al doctor) y la facturación SaaS conviene separarlas en dos capacidades al minar? Hoy comparten carpeta.
8. Hay nombres de enums en inglés y español mezclados (`user_status` en inglés, `order_status` en español): a tener en cuenta al migrar.

## Pendiente de minar

Todo. Orden sugerido de riesgo (opinión de alcance, no decisión): aislamiento de clientes y permisos, finanzas, órdenes, catálogo y precios, ciclo de vida del laboratorio (exportación y borrado).
