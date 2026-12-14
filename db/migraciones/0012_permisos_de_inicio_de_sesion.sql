-- 0012: permisos de P5 y eventos de la cuenta (plan de P5, sección 5; T6, T6b, T8 y T12; D-P5-3 de David, 2026-12-13).
-- Aditiva y compatible con la versión anterior: una columna anulable, permisos nuevos para labden_auth y filas del
-- catálogo de eventos. labden_app no gana nada. Sin tablas nuevas.
--
-- 1. `intentos.turno_hasta` (T6b, propuesta del agente): el siguiente turno libre de una dirección pasada del tope de
--    GEN-033 (b). Columna propia y no `espera_hasta`, porque la reserva de T6 exige `espera_hasta <= ahora` y rechazaría
--    justo al turno que debe esperar.
-- 2. labden_auth lee, inserta y borra filas de `intentos`, y solo actualiza `fallos`, `espera_hasta`, `turno_hasta` y
--    `vence`: nunca la llave (acción, tipo de clave, clave). `intentos` sigue en la lista cerrada de tablas globales,
--    sin seguridad por filas: no tiene columna de laboratorio y guarda solo HMAC (T6).
-- 3. labden_auth ejecuta `mis_laboratorios()` (D-P5-3): solo id y nombre de los laboratorios con relación activa de la
--    persona de la sesión fijada en `app.sesion`, sin argumentos. Amplía la lista cerrada de ADR-0008 §12 (nota del
--    2026-12-13 en ADR-0008).
-- 4. Los eventos de la cuenta que escribe P5 (ACC-081, GEN-120), con `registrar_evento_cuenta`, que ya es de labden_auth.

ALTER TABLE labden.intentos ADD COLUMN turno_hasta timestamptz;

GRANT SELECT, INSERT, DELETE ON labden.intentos TO labden_auth;
GRANT UPDATE (fallos, espera_hasta, turno_hasta, vence) ON labden.intentos TO labden_auth;

GRANT CREATE ON SCHEMA labden TO labden_funciones;
SET LOCAL ROLE labden_funciones;
GRANT EXECUTE ON FUNCTION labden.mis_laboratorios() TO labden_auth;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;

INSERT INTO labden.eventos_cuenta (codigo, descripcion) VALUES
  ('entrada', 'La persona entró con su contraseña'),
  ('entrada_fallida', 'Un intento de entrar a la cuenta falló'),
  ('salida', 'La persona cerró su sesión'),
  ('salida_de_todos', 'La persona cerró todas sus sesiones'),
  ('contrasena_cambiada', 'La persona cambió su contraseña'),
  ('contrasena_recuperada', 'La persona fijó una contraseña nueva con un enlace de recuperación'),
  ('enlace_usado', 'Se usó un enlace de un solo uso de la cuenta'),
  ('cierre_por_reutilizacion', 'Se cerraron todas las sesiones porque se reutilizó un identificador retirado'),
  ('contrasena_sin_revision_de_filtradas', 'La contraseña nueva se aceptó sin revisar filtraciones: el servicio no respondió');
