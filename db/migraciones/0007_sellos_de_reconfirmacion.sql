-- 0007: sellos de reconfirmación (plan de P3, 6.4 y 7.2, T7; GEN-039, A3, A4, Q3; ADR-0004, ADR-0008 sección 7). El
-- servicio de inicio de sesión escribe el sello cuando la persona vuelve a confirmar quién es (lo construye P6); la base lo
-- consume una sola vez, desde la misma sesión, para esa operación y ese destino. La aplicación no ve ni toca los sellos.

-- Lista cerrada de las acciones críticas (GEN-039): cada PR que agrega una agrega su fila.
CREATE TABLE labden.operaciones_criticas (
  codigo text PRIMARY KEY CHECK (codigo ~ '^[a-z][a-z0-9_]*$'),
  descripcion text NOT NULL,
  -- Si el sello debe atar lo que la persona vio al reconfirmar (Q3).
  destino_obligatorio boolean NOT NULL
);

CREATE TABLE labden.sellos_reconfirmacion (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  -- La sesión que reconfirmó; renovar el identificador deja el sello atrás (A4).
  token_hash bytea NOT NULL REFERENCES labden.sesiones (token_hash) ON DELETE CASCADE,
  operacion text NOT NULL REFERENCES labden.operaciones_criticas (codigo),
  -- `sha256` de lo que la persona vio al reconfirmar; nulo si la operación no lo pide.
  destino bytea CHECK (destino IS NULL OR length(destino) = 32),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  vence timestamptz NOT NULL,
  usado_en timestamptz
);
CREATE INDEX sellos_reconfirmacion_sesion ON labden.sellos_reconfirmacion (token_hash, operacion);

REVOKE ALL ON labden.operaciones_criticas, labden.sellos_reconfirmacion FROM PUBLIC;
-- A3: con FORCE, aunque no tenga columna de laboratorio.
ALTER TABLE labden.sellos_reconfirmacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.sellos_reconfirmacion FORCE ROW LEVEL SECURITY;

GRANT CREATE ON SCHEMA labden TO labden_funciones;
GRANT TRIGGER ON labden.sellos_reconfirmacion TO labden_funciones;
GRANT SELECT ON labden.operaciones_criticas TO labden_funciones;
GRANT SELECT ON labden.sellos_reconfirmacion TO labden_funciones;
GRANT UPDATE (usado_en) ON labden.sellos_reconfirmacion TO labden_funciones;
CREATE POLICY funciones_lee ON labden.sellos_reconfirmacion FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_consume ON labden.sellos_reconfirmacion FOR UPDATE TO labden_funciones USING (true) WITH CHECK (true);

SET LOCAL ROLE labden_funciones;

-- Al escribir el sello: la sesión existe y no es `pendiente` (quien no pasó el factor no reconfirma), vence en 5 minutos
-- como máximo (propuesta del plan, 6.4) y trae destino si la operación lo exige. Nace sin usar.
CREATE FUNCTION labden.sellos_reconfirmacion_validar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_estado text;
BEGIN
  SELECT s.estado_factor INTO v_estado FROM labden.sesiones s WHERE s.token_hash = NEW.token_hash;
  IF v_estado IS NULL OR v_estado = 'pendiente' THEN
    RAISE EXCEPTION 'la sesión no puede reconfirmar' USING ERRCODE = '42501';
  END IF;
  IF NEW.vence > clock_timestamp() + interval '5 minutes' THEN
    RAISE EXCEPTION 'el sello dura 5 minutos como máximo' USING ERRCODE = '23514';
  END IF;
  IF NEW.destino IS NULL AND EXISTS (SELECT 1 FROM labden.operaciones_criticas o
                                      WHERE o.codigo = NEW.operacion AND o.destino_obligatorio) THEN
    RAISE EXCEPTION 'la operación exige el destino en el sello' USING ERRCODE = '23514';
  END IF;
  NEW.creado_en := clock_timestamp();
  NEW.usado_en := NULL;
  RETURN NEW;
END $$;
CREATE TRIGGER sellos_reconfirmacion_validar BEFORE INSERT ON labden.sellos_reconfirmacion
  FOR EACH ROW EXECUTE FUNCTION labden.sellos_reconfirmacion_validar();

-- Un sello usado no se reanima y nada más de él cambia (revisor-seguridad, P3b ronda 1, hallazgo 5).
CREATE FUNCTION labden.sellos_reconfirmacion_solo_usar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF OLD.usado_en IS NOT NULL OR NEW.usado_en IS NULL
     OR (NEW.id, NEW.token_hash, NEW.operacion, NEW.destino, NEW.creado_en, NEW.vence)
        IS DISTINCT FROM (OLD.id, OLD.token_hash, OLD.operacion, OLD.destino, OLD.creado_en, OLD.vence) THEN
    RAISE EXCEPTION 'un sello solo se marca usado, una vez' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER sellos_reconfirmacion_solo_usar BEFORE UPDATE ON labden.sellos_reconfirmacion
  FOR EACH ROW EXECUTE FUNCTION labden.sellos_reconfirmacion_solo_usar();

-- Interna: consume el sello de la sesión de esta transacción (`app.sesion`) para la operación y el destino que calcula
-- quien llama con sus propios argumentos (Q3). El bloqueo de la fila hace que dos llamadas con el mismo sello no lo usen
-- las dos: la segunda espera, vuelve a mirar `usado_en` y no encuentra nada (A3). Solo con la sesión vigente, en modo
-- normal y con el factor pasado según el estado efectivo: quien llama no tiene que repetirlo (revisor-seguridad, P3b
-- ronda 1, hallazgo 5). Devuelve si lo consumió.
CREATE FUNCTION labden.consumir_sello(p_operacion text, p_destino bytea) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_id uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM labden.sesion_vigente() v WHERE v.modo = 'normal' AND v.estado_efectivo = 'pasado') THEN
    RETURN false;
  END IF;
  SELECT s.id INTO v_id FROM labden.sellos_reconfirmacion s
   WHERE s.token_hash = sha256(convert_to(nullif(current_setting('app.sesion', true), ''), 'UTF8'))
     AND s.operacion = p_operacion
     AND s.destino IS NOT DISTINCT FROM p_destino
     AND s.usado_en IS NULL
     AND s.vence > clock_timestamp()
   ORDER BY s.creado_en
   LIMIT 1
   FOR UPDATE;
  IF v_id IS NULL THEN
    RETURN false;
  END IF;
  UPDATE labden.sellos_reconfirmacion SET usado_en = clock_timestamp() WHERE id = v_id AND usado_en IS NULL;
  RETURN FOUND;
END $$;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
REVOKE TRIGGER ON labden.sellos_reconfirmacion FROM labden_funciones;

-- `labden_auth` escribe y lee sus sellos; no los cambia ni los marca usados.
CREATE POLICY auth_crea ON labden.sellos_reconfirmacion FOR INSERT TO labden_auth WITH CHECK (true);
CREATE POLICY auth_lee ON labden.sellos_reconfirmacion FOR SELECT TO labden_auth USING (true);
CREATE POLICY respaldo_lee ON labden.sellos_reconfirmacion FOR SELECT TO labden_respaldo USING (true);
GRANT SELECT ON labden.sellos_reconfirmacion TO labden_auth;
GRANT INSERT (token_hash, operacion, destino, vence) ON labden.sellos_reconfirmacion TO labden_auth;
GRANT SELECT ON labden.operaciones_criticas, labden.sellos_reconfirmacion TO labden_respaldo;

INSERT INTO labden.operaciones_criticas (codigo, descripcion, destino_obligatorio) VALUES
  ('crear_laboratorio', 'Dar de alta un laboratorio (solo el operador)', true);
