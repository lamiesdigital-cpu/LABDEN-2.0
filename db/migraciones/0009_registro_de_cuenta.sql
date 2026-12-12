-- 0009: registro de la cuenta (plan de P3, 6.5 y 7.3; ACC-081, AUD-002, AUD-003, AUD-040, AUD-041, D-AUD-4, D-AUD-9,
-- D-AUD-12; SPEC de AUD 7c.1, 7c.3 y 7c.4). Lo que pasa antes de elegir laboratorio, o no es de ningún laboratorio,
-- queda aquí y no en la bitácora de un laboratorio. Global: no lleva `laboratorio_id`, y la seguridad por filas va
-- forzada para que nadie lo lea sin una política escrita (7c.1). Ningún dato de ejemplo: solo la lista cerrada de
-- eventos que usan las funciones de P3; P5 y P6 agregan los suyos con su migración.

CREATE TABLE labden.eventos_cuenta (
  codigo text PRIMARY KEY CHECK (codigo ~ '^[a-z][a-z0-9_]*$'),
  descripcion text NOT NULL
);

-- AUD-041, D-AUD-9: sin columnas de IP, dispositivo ni lugar. Sin borrado en cascada desde ni hacia el registro (AUD-003).
CREATE TABLE labden.bitacora_cuentas (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  persona_id uuid NOT NULL REFERENCES labden.cuentas (id),
  creada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  evento text NOT NULL REFERENCES labden.eventos_cuenta (codigo)
);
-- 7c.4: lectura por cursor de la propia persona (hora e identificador).
CREATE INDEX bitacora_cuentas_por_persona ON labden.bitacora_cuentas (persona_id, creada_en DESC, id DESC);
-- Índice de la llave foránea hacia el catálogo (revisor-seguridad, rendimiento).
CREATE INDEX bitacora_cuentas_por_evento ON labden.bitacora_cuentas (evento);

REVOKE ALL ON labden.eventos_cuenta, labden.bitacora_cuentas FROM PUBLIC;
ALTER TABLE labden.bitacora_cuentas ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.bitacora_cuentas FORCE ROW LEVEL SECURITY;

-- Permisos de `labden_funciones` y sus políticas (antes de crear las funciones) ----------------------------------------
GRANT CREATE ON SCHEMA labden TO labden_funciones;
GRANT TRIGGER ON labden.bitacora_cuentas TO labden_funciones;
GRANT SELECT ON labden.eventos_cuenta TO labden_funciones;
GRANT SELECT, INSERT ON labden.bitacora_cuentas TO labden_funciones;
CREATE POLICY funciones_lee ON labden.bitacora_cuentas FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_registra ON labden.bitacora_cuentas FOR INSERT TO labden_funciones WITH CHECK (true);

SET LOCAL ROLE labden_funciones;

-- AUD-003: solo de agregar, con el mismo disparador que la bitácora del laboratorio (0003).
CREATE TRIGGER bitacora_cuentas_solo_agregar BEFORE UPDATE OR DELETE ON labden.bitacora_cuentas
  FOR EACH ROW EXECUTE FUNCTION labden.solo_agregar();
CREATE TRIGGER bitacora_cuentas_sin_truncar BEFORE TRUNCATE ON labden.bitacora_cuentas
  FOR EACH STATEMENT EXECUTE FUNCTION labden.solo_agregar();

-- Interna: única puerta de escritura del registro, para las funciones de la base que lo necesitan (0010).
CREATE FUNCTION labden.escribir_registro_cuenta(p_persona uuid, p_evento text) RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  INSERT INTO labden.bitacora_cuentas (persona_id, evento) VALUES (p_persona, p_evento)
$$;

-- ACC-081, AUD-002: la escribe el servicio de inicio de sesión. Recibe la persona porque aún no hay sesión que la dé
-- (plan de P3, 5.3, lista cerrada de excepciones), y nunca un laboratorio. Solo acepta eventos de la lista cerrada (la
-- llave foránea lo impone; el mensaje propio evita que la respuesta diga más). La hora la pone la base.
CREATE FUNCTION labden.registrar_evento_cuenta(p_persona uuid, p_evento text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM labden.eventos_cuenta e WHERE e.codigo = p_evento) THEN
    RAISE EXCEPTION 'evento de cuenta desconocido' USING ERRCODE = '22023';
  END IF;
  PERFORM labden.escribir_registro_cuenta(p_persona, p_evento);
END $$;

-- AUD-040, AUD-041: la propia persona lee su registro. La persona sale de la sesión vigente en modo normal (con o sin
-- laboratorio elegido), nunca de un argumento; sin sesión, en acompañamiento o con la sesión `pendiente` no devuelve
-- nada. Cursor por hora e identificador (7c.4): los dos o ninguno. No devuelve la persona ni nada de la conexión.
-- La hora del cursor tiene microsegundos: quien la lee la conserva como texto, no como `Date` de JavaScript, que la corta
-- a milisegundos (revisor-spec y revisor-seguridad, menores). La persona se resuelve primero, para que la consulta use
-- el índice por persona y no una unión con la función de la sesión (revisor-seguridad, rendimiento).
CREATE FUNCTION labden.mi_registro_de_cuenta(p_limite integer, p_antes_en timestamptz, p_antes_id uuid)
RETURNS TABLE (id uuid, creada_en timestamptz, evento text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_persona uuid;
BEGIN
  IF p_limite IS NULL OR p_limite < 1 OR p_limite > 100 THEN
    RAISE EXCEPTION 'el límite va de 1 a 100' USING ERRCODE = '22023';
  END IF;
  IF (p_antes_en IS NULL) <> (p_antes_id IS NULL) THEN
    RAISE EXCEPTION 'el cursor lleva la hora y el identificador, o ninguno' USING ERRCODE = '22023';
  END IF;
  SELECT v.persona_id INTO v_persona FROM labden.sesion_vigente() v WHERE v.modo = 'normal';
  IF v_persona IS NULL THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT b.id, b.creada_en, b.evento
      FROM labden.bitacora_cuentas b
     WHERE b.persona_id = v_persona
       AND (p_antes_en IS NULL OR (b.creada_en, b.id) < (p_antes_en, p_antes_id))
     ORDER BY b.creada_en DESC, b.id DESC
     LIMIT p_limite;
END $$;

GRANT EXECUTE ON FUNCTION labden.registrar_evento_cuenta(uuid, text) TO labden_auth;
GRANT EXECUTE ON FUNCTION labden.mi_registro_de_cuenta(integer, timestamptz, uuid) TO labden_app;
-- Explícito en la migración: no depende de los privilegios por defecto que pone `instalar` (AGENTS.md §4).
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
REVOKE TRIGGER ON labden.bitacora_cuentas FROM labden_funciones;

-- Políticas y permisos del respaldo ------------------------------------------------------------------------------------
-- 7c.1: ninguna política ni permiso para la aplicación ni para `labden_auth`: solo por funciones.
CREATE POLICY respaldo_lee ON labden.bitacora_cuentas FOR SELECT TO labden_respaldo USING (true);
GRANT SELECT ON labden.eventos_cuenta, labden.bitacora_cuentas TO labden_respaldo;

-- AUD-003: ni el dueño conserva UPDATE, DELETE ni TRUNCATE sobre el registro. Misma salvedad que la bitácora (0003): la
-- comprobación de la llave foránea hacia `cuentas` corre como la dueña de la tabla y bloquea filas con FOR KEY SHARE,
-- que exige UPDATE sobre al menos una columna; sin él, borrar una cuenta con registro daría «permiso denegado» y no la
-- violación de la llave. El disparador `bitacora_cuentas_solo_agregar` rechaza todo UPDATE de todos modos.
REVOKE UPDATE, DELETE, TRUNCATE ON labden.bitacora_cuentas FROM labden_dueno;
GRANT UPDATE (id) ON labden.bitacora_cuentas TO labden_dueno;

-- ACC-081: la lista cerrada. P3 siembra el evento que escribe su propia función (`instalar_primer_operador`, 0010); P5 y
-- P6 agregan los de entrar, salir, fallar, cambiar la contraseña o el factor, usar un enlace y el cierre por
-- reutilización, cada uno con la función que lo escribe.
INSERT INTO labden.eventos_cuenta (codigo, descripcion) VALUES
  ('recuperacion_pedida', 'Se emitió un enlace de recuperación de la contraseña para la cuenta');
