-- 0014: bandeja de avisos de reutilización (GEN-042, A2; plan de P5, secciones 5 y 6; D-P5-1, opción A, de David,
-- 2026-12-13; D-P4-2 y D-P4-4 (a)). Aditiva y compatible con la versión anterior: una tabla y una función nuevas.
--
-- Cuando la API recibe un identificador retirado fuera de la gracia, responde 401 y, **fuera de la petición** (D-P4-1),
-- escribe el aviso aquí antes de intentar la llamada HTTP a `apps/auth`: si la API se reinicia, el aviso no se pierde.
-- `apps/auth` vacía la bandeja con el mismo procedimiento de su ruta interna, desde el hash, y marca `procesado_en`.
--
-- - Solo el `sha256` del token, nunca el token: con la bandeja leída no se puede usar ninguna sesión.
-- - Tabla global, sin `laboratorio_id`, como `sesiones` e `intentos`: entra en la lista cerrada de tablas globales de
--   la cobertura de RLS (`pruebas/con-base/apoyo/matriz-esperada.json`). Nadie la lee por laboratorio.
-- - `anotar_reutilizacion()`: sin argumentos (lee `app.sesion`, como `sesion_retirada()`), no devuelve nada, y
--   escribe solo si `sesion_retirada()` es verdadera. Una ráfaga del mismo token deja una fila (`ON CONFLICT DO
--   NOTHING`). Tope de 10.000 filas sin procesar (propuesta del agente, sección 6): pasado el tope no escribe y deja un
--   `WARNING` de texto fijo, sin datos, en el registro de la base y en la conexión que la llamó.
-- - Permisos: `labden_app` solo ejecuta la función; `labden_auth` lee, marca `procesado_en` y borra (su purga, 7 días
--   después de procesar); `labden_respaldo` lee, como en las demás tablas globales.

CREATE TABLE labden.avisos_reutilizacion (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  recibido_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  procesado_en timestamptz
);
-- Para contar las que faltan (tope) y para que el vaciado las encuentre sin barrer la tabla.
CREATE INDEX avisos_reutilizacion_sin_procesar ON labden.avisos_reutilizacion (recibido_en) WHERE procesado_en IS NULL;
-- Para la purga de las procesadas.
CREATE INDEX avisos_reutilizacion_procesados ON labden.avisos_reutilizacion (procesado_en)
  WHERE procesado_en IS NOT NULL;

REVOKE ALL ON labden.avisos_reutilizacion FROM PUBLIC;
-- La función cuenta las que faltan e inserta; nada más.
GRANT SELECT, INSERT ON labden.avisos_reutilizacion TO labden_funciones;
GRANT SELECT, DELETE ON labden.avisos_reutilizacion TO labden_auth;
GRANT UPDATE (procesado_en) ON labden.avisos_reutilizacion TO labden_auth;
GRANT SELECT ON labden.avisos_reutilizacion TO labden_respaldo;

GRANT CREATE ON SCHEMA labden TO labden_funciones;
SET LOCAL ROLE labden_funciones;

CREATE FUNCTION labden.anotar_reutilizacion() RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NOT labden.sesion_retirada() THEN
    RETURN;
  END IF;
  -- Cuenta hasta el tope y no más (revisor-seguridad, ronda 1).
  IF (SELECT count(*) FROM (SELECT 1 FROM labden.avisos_reutilizacion WHERE procesado_en IS NULL LIMIT 10000) t) >= 10000 THEN
    RAISE WARNING 'labden: bandeja de avisos llena; aviso descartado';
    RETURN;
  END IF;
  INSERT INTO labden.avisos_reutilizacion (token_hash)
  VALUES (sha256(convert_to(current_setting('app.sesion', true), 'UTF8')))
  ON CONFLICT (token_hash) DO NOTHING;
END
$$;

REVOKE EXECUTE ON FUNCTION labden.anotar_reutilizacion() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION labden.anotar_reutilizacion() TO labden_app;

RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
