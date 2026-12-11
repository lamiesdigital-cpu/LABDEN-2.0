-- 0003: núcleo de sesión (plan de P3, 6.3 y 7.1; ADR-0002, ADR-0005, ADR-0008 secciones 2 y 11; GEN-006, GEN-011,
-- GEN-037, GEN-042, GEN-100, GEN-110, GEN-120, ACC-006, ACC-050, ACC-053, AUD-001 a AUD-005, AUD-012, LAB-010 a LAB-022).
-- Crea laboratorios, relaciones persona–laboratorio, la lista cerrada de tipos de bitácora, la bitácora, las sesiones, su
-- rastro y las funciones que resuelven la sesión. Las funciones nacen con `SET LOCAL ROLE labden_funciones` (T3).
-- Ningún dato de ejemplo: solo los cuatro tipos de bitácora reservados a la base.

-- Tablas --------------------------------------------------------------------------------------------------------------
CREATE TABLE labden.laboratorios (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  -- Sin UNIQUE: dos laboratorios pueden llamarse igual (LAB-011).
  nombre text NOT NULL CHECK (btrim(nombre) <> ''),
  zona_horaria text NOT NULL,
  -- Nulos = el de la plataforma (30 minutos sin uso, 12 horas de duración). SPEC de LAB 8b.1, D-LAB-7.
  limite_sin_uso interval,
  limite_maximo interval,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  creado_por uuid REFERENCES labden.cuentas (id),
  CONSTRAINT laboratorios_limite_sin_uso CHECK (limite_sin_uso BETWEEN interval '10 minutes' AND interval '30 minutes'),
  CONSTRAINT laboratorios_limite_maximo CHECK (limite_maximo BETWEEN interval '1 hour' AND interval '12 hours')
);

CREATE TABLE labden.persona_laboratorio (
  laboratorio_id uuid NOT NULL REFERENCES labden.laboratorios (id),
  -- Identificador propio de la relación (desvío de ADR-0002, D-P3-2): es lo único de la persona que ve la aplicación.
  id uuid NOT NULL DEFAULT uuidv7(),
  persona_id uuid NOT NULL REFERENCES labden.cuentas (id),
  tipo text NOT NULL CHECK (tipo IN ('personal', 'portal')),
  estado text NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'suspendida', 'baja')),
  nombre text NOT NULL CHECK (btrim(nombre) <> ''),
  contacto_trabajo text,
  creada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  estado_cambiado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (laboratorio_id, id),
  -- Una relación por persona y laboratorio, en cualquier estado (ACC-053).
  UNIQUE (laboratorio_id, persona_id),
  UNIQUE (laboratorio_id, id, tipo)
);
CREATE INDEX persona_laboratorio_persona ON labden.persona_laboratorio (persona_id);

CREATE TABLE labden.tipos_accion (
  codigo text PRIMARY KEY CHECK (codigo ~ '^[a-z][a-z0-9_]*$'),
  reservado_a_base boolean NOT NULL DEFAULT false,
  claves_permitidas text[] NOT NULL DEFAULT '{}',
  descripcion text NOT NULL
);

CREATE TABLE labden.bitacora (
  laboratorio_id uuid NOT NULL REFERENCES labden.laboratorios (id),
  id uuid NOT NULL DEFAULT uuidv7(),
  creada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  autor_persona_id uuid NOT NULL REFERENCES labden.cuentas (id),
  autor_relacion_id uuid,
  es_operador boolean NOT NULL,
  modo text NOT NULL CHECK (modo IN ('normal', 'acompanamiento')),
  accion text NOT NULL REFERENCES labden.tipos_accion (codigo),
  sobre_tipo text,
  sobre_id uuid,
  detalle jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(detalle) = 'object'),
  PRIMARY KEY (laboratorio_id, id),
  -- Sin borrado en cascada hacia la bitácora ni desde ella (AUD-003): una relación con bitácora no se borra, se da de baja.
  FOREIGN KEY (laboratorio_id, autor_relacion_id) REFERENCES labden.persona_laboratorio (laboratorio_id, id),
  CHECK ((sobre_tipo IS NULL) = (sobre_id IS NULL))
);
CREATE INDEX bitacora_por_fecha ON labden.bitacora (laboratorio_id, creada_en DESC, id DESC);
CREATE INDEX bitacora_por_autor ON labden.bitacora (laboratorio_id, autor_relacion_id, creada_en);
CREATE INDEX bitacora_por_objeto ON labden.bitacora (laboratorio_id, sobre_id);
CREATE INDEX bitacora_por_accion ON labden.bitacora (laboratorio_id, accion, creada_en);

CREATE TABLE labden.sesiones (
  token_hash bytea PRIMARY KEY CHECK (length(token_hash) = 32),
  persona_id uuid NOT NULL REFERENCES labden.cuentas (id),
  laboratorio_id uuid REFERENCES labden.laboratorios (id),
  modo text NOT NULL DEFAULT 'normal' CHECK (modo IN ('normal', 'acompanamiento')),
  modo_vence timestamptz,
  autenticada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  ultimo_uso timestamptz NOT NULL DEFAULT clock_timestamp(),
  retirada_en timestamptz,
  vence timestamptz NOT NULL,
  estado_factor text NOT NULL CHECK (estado_factor IN ('pendiente', 'sin_factor', 'pasado')),
  factor_pasado_en timestamptz,
  creada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- Q6: al borrar la fila anterior (cerrar sesión, limpieza) la nueva queda sin enlace y conserva todo lo demás.
  renovada_de bytea REFERENCES labden.sesiones (token_hash) ON DELETE SET NULL,
  cadena_id uuid NOT NULL DEFAULT uuidv7(),
  intentos_factor integer NOT NULL DEFAULT 0,
  -- Resumido y sin IP (D-0008-1): sirve para la lista de sesiones de la persona.
  agente_usuario text,
  CONSTRAINT sesiones_factor_pasado CHECK ((estado_factor = 'pasado') = (factor_pasado_en IS NOT NULL)),
  CONSTRAINT sesiones_pendiente_sin_laboratorio CHECK (estado_factor <> 'pendiente' OR (laboratorio_id IS NULL AND modo = 'normal')),
  CONSTRAINT sesiones_intentos_solo_pendiente CHECK (intentos_factor = 0 OR estado_factor = 'pendiente'),
  CONSTRAINT sesiones_modo_vence CHECK ((modo = 'acompanamiento') = (modo_vence IS NOT NULL)),
  CONSTRAINT sesiones_acompanamiento_con_laboratorio CHECK (modo <> 'acompanamiento' OR laboratorio_id IS NOT NULL)
);
CREATE INDEX sesiones_persona ON labden.sesiones (persona_id);
CREATE INDEX sesiones_cadena ON labden.sesiones (cadena_id);
CREATE INDEX sesiones_renovada_de ON labden.sesiones (renovada_de);
CREATE INDEX sesiones_vence ON labden.sesiones (vence);
-- Para cerrar las sesiones de un laboratorio (ACC-057) sin recorrer la tabla.
CREATE INDEX sesiones_laboratorio ON labden.sesiones (laboratorio_id);
-- `tocar_sesion` actualiza `ultimo_uso` en cada petición: espacio libre en la página para que la nueva versión de la
-- fila quepa ahí mismo (actualización HOT; revisor-seguridad, rendimiento 1).
ALTER TABLE labden.sesiones SET (fillfactor = 80);

CREATE TABLE labden.registro_sesiones (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  persona_id uuid NOT NULL,
  laboratorio_id uuid,
  modo text NOT NULL,
  estado_factor text NOT NULL,
  -- ADR-0002: cada sesión creada, cambiada o borrada deja su fila. `tocar_sesion` (solo `ultimo_uso`) no cuenta.
  operacion text NOT NULL CHECK (operacion IN ('alta', 'cambio', 'baja')),
  creada_en timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- Los retos de llave de acceso mueren con su sesión (ADR-0008 sección 11). La tabla nació en 0002.
ALTER TABLE labden.retos_webauthn ADD CONSTRAINT retos_webauthn_sesion
  FOREIGN KEY (sesion_token_hash) REFERENCES labden.sesiones (token_hash) ON DELETE CASCADE;
CREATE INDEX retos_webauthn_sesion ON labden.retos_webauthn (sesion_token_hash);

REVOKE ALL ON labden.laboratorios, labden.persona_laboratorio, labden.tipos_accion, labden.bitacora, labden.sesiones,
  labden.registro_sesiones FROM PUBLIC;

ALTER TABLE labden.laboratorios ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.laboratorios FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.persona_laboratorio ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.persona_laboratorio FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.bitacora ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.bitacora FORCE ROW LEVEL SECURITY;

-- Permisos de `labden_funciones` y sus políticas (antes de crear las funciones: las de lenguaje SQL se comprueban) -------
GRANT CREATE ON SCHEMA labden TO labden_funciones;
GRANT TRIGGER ON labden.laboratorios, labden.persona_laboratorio, labden.bitacora, labden.sesiones,
  labden.registro_sesiones TO labden_funciones;
GRANT SELECT, INSERT ON labden.laboratorios TO labden_funciones;
GRANT SELECT, INSERT, UPDATE ON labden.persona_laboratorio TO labden_funciones;
GRANT SELECT ON labden.tipos_accion TO labden_funciones;
GRANT SELECT, INSERT ON labden.bitacora TO labden_funciones;
GRANT SELECT ON labden.sesiones TO labden_funciones;
GRANT UPDATE (ultimo_uso) ON labden.sesiones TO labden_funciones;
GRANT INSERT ON labden.registro_sesiones TO labden_funciones;

CREATE POLICY funciones_lee ON labden.laboratorios FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_crea ON labden.laboratorios FOR INSERT TO labden_funciones WITH CHECK (true);
CREATE POLICY funciones_lee ON labden.persona_laboratorio FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_crea ON labden.persona_laboratorio FOR INSERT TO labden_funciones WITH CHECK (true);
CREATE POLICY funciones_cambia ON labden.persona_laboratorio FOR UPDATE TO labden_funciones USING (true) WITH CHECK (true);
CREATE POLICY funciones_lee ON labden.bitacora FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_registra ON labden.bitacora FOR INSERT TO labden_funciones WITH CHECK (true);

-- Funciones y disparadores (dueña: labden_funciones) -------------------------------------------------------------------
SET LOCAL ROLE labden_funciones;

-- LAB-014 (Q8): la zona debe existir en `pg_timezone_names`; `AT TIME ZONE` aceptaría abreviaturas POSIX como 'XYZ5'.
CREATE FUNCTION labden.laboratorios_validar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.zona_horaria IS NULL OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = NEW.zona_horaria) THEN
    RAISE EXCEPTION 'la zona horaria no existe' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER laboratorios_validar BEFORE INSERT OR UPDATE OF zona_horaria ON labden.laboratorios
  FOR EACH ROW EXECUTE FUNCTION labden.laboratorios_validar();

-- ACC-050 y ACC-006. Al insertar bloquea primero la fila de la cuenta (el mismo bloqueo que `operadores`, Q20): dos
-- transacciones cruzadas no dejan a una persona operador y con relación a la vez.
CREATE FUNCTION labden.persona_laboratorio_validar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.persona_id IS DISTINCT FROM OLD.persona_id OR NEW.laboratorio_id IS DISTINCT FROM OLD.laboratorio_id
       OR NEW.tipo IS DISTINCT FROM OLD.tipo OR NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'la persona, el laboratorio, el tipo y el identificador de una relación no cambian' USING ERRCODE = '42501';
    END IF;
    IF NEW.estado IS DISTINCT FROM OLD.estado THEN
      NEW.estado_cambiado_en := clock_timestamp();
    END IF;
  ELSE
    PERFORM 1 FROM labden.cuentas WHERE id = NEW.persona_id FOR UPDATE;
    IF EXISTS (SELECT 1 FROM labden.operadores WHERE persona_id = NEW.persona_id) THEN
      RAISE EXCEPTION 'un operador no puede tener relación con un laboratorio' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER persona_laboratorio_validar BEFORE INSERT OR UPDATE ON labden.persona_laboratorio
  FOR EACH ROW EXECUTE FUNCTION labden.persona_laboratorio_validar();

-- Bitácora: solo de agregar (AUD-003) y con el detalle dentro de la lista cerrada de su tipo (AUD-005).
CREATE FUNCTION labden.bitacora_validar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_claves text[];
BEGIN
  SELECT t.claves_permitidas INTO v_claves FROM labden.tipos_accion t WHERE t.codigo = NEW.accion;
  IF v_claves IS NULL OR NOT (ARRAY(SELECT jsonb_object_keys(NEW.detalle)) <@ v_claves) THEN
    RAISE EXCEPTION 'el detalle trae claves que el tipo de acción no permite' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bitacora_validar BEFORE INSERT ON labden.bitacora
  FOR EACH ROW EXECUTE FUNCTION labden.bitacora_validar();

CREATE FUNCTION labden.solo_agregar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'la tabla % es solo de agregar', TG_TABLE_NAME USING ERRCODE = '42501';
END $$;
CREATE TRIGGER bitacora_solo_agregar BEFORE UPDATE OR DELETE ON labden.bitacora
  FOR EACH ROW EXECUTE FUNCTION labden.solo_agregar();
CREATE TRIGGER bitacora_sin_truncar BEFORE TRUNCATE ON labden.bitacora
  FOR EACH STATEMENT EXECUTE FUNCTION labden.solo_agregar();
CREATE TRIGGER registro_sesiones_solo_agregar BEFORE UPDATE OR DELETE ON labden.registro_sesiones
  FOR EACH ROW EXECUTE FUNCTION labden.solo_agregar();
CREATE TRIGGER registro_sesiones_sin_truncar BEFORE TRUNCATE ON labden.registro_sesiones
  FOR EACH STATEMENT EXECUTE FUNCTION labden.solo_agregar();

-- Interna: única puerta de escritura de la bitácora. Persona, laboratorio y modo vienen de la fila sobre la que opera
-- quien la llama (la sesión), nunca de la aplicación; el operador y la relación salen de la base (AUD-001, AUD-033).
CREATE FUNCTION labden.escribir_bitacora(p_laboratorio uuid, p_persona uuid, p_modo text, p_accion text,
  p_sobre_tipo text, p_sobre_id uuid, p_detalle jsonb) RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  INSERT INTO labden.bitacora (laboratorio_id, autor_persona_id, autor_relacion_id, es_operador, modo, accion, sobre_tipo,
                               sobre_id, detalle)
  VALUES (p_laboratorio, p_persona,
          (SELECT pl.id FROM labden.persona_laboratorio pl
            WHERE pl.laboratorio_id = p_laboratorio AND pl.persona_id = p_persona AND p_modo = 'normal'),
          EXISTS (SELECT 1 FROM labden.operadores o WHERE o.persona_id = p_persona),
          p_modo, p_accion, p_sobre_tipo, p_sobre_id, p_detalle)
$$;

-- La sesión, resuelta una sola vez y con todas las reglas (ADR-0002, ADR-0008 2.1 y 2.2). `p_alta` solo la usa
-- `sesion_vigente_para_alta`: no aplica Q16 (la sesión sin factor de quien ya tiene factor deja de valer). Q16 mira el
-- estado efectivo, no el guardado: una `pasado` degradada por un reinicio vale `sin_factor` y deja de valer en cuanto la
-- persona vuelve a tener factor. Los vencimientos se miden con `clock_timestamp()`: la hora de la sentencia no avanza
-- dentro de un bloque largo y dejaría viva una sesión ya vencida (auditor-fable, condiciones 2 y 3).
CREATE FUNCTION labden.sesion_resolver(p_alta boolean)
RETURNS TABLE (persona_id uuid, laboratorio_id uuid, modo text, estado_efectivo text, cadena_id uuid, autenticada_en timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT s.persona_id, s.laboratorio_id, s.modo, e.estado, s.cadena_id, s.autenticada_en
  FROM labden.sesiones s
  JOIN labden.cuentas c ON c.id = s.persona_id AND c.activa
  LEFT JOIN labden.laboratorios l ON l.id = s.laboratorio_id
  CROSS JOIN LATERAL (
    SELECT CASE WHEN s.estado_factor = 'pasado'
                  AND (c.factor_reiniciado_en IS NULL OR s.factor_pasado_en >= c.factor_reiniciado_en)
                THEN 'pasado' ELSE 'sin_factor' END AS estado
  ) e
  WHERE s.token_hash = sha256(convert_to(nullif(current_setting('app.sesion', true), ''), 'UTF8'))
    AND s.estado_factor <> 'pendiente'
    AND (p_alta OR e.estado <> 'sin_factor' OR NOT labden.tiene_factor(s.persona_id))
    AND s.vence > clock_timestamp()
    AND s.autenticada_en + least(interval '12 hours', coalesce(l.limite_maximo, interval '12 hours')) > clock_timestamp()
    AND s.ultimo_uso > clock_timestamp() - least(interval '30 minutes', coalesce(l.limite_sin_uso, interval '30 minutes'))
    AND (s.retirada_en IS NULL OR s.retirada_en > clock_timestamp() - interval '30 seconds')
    AND (s.modo <> 'normal' OR s.laboratorio_id IS NULL OR EXISTS (
          SELECT 1 FROM labden.persona_laboratorio pl
           WHERE pl.laboratorio_id = s.laboratorio_id AND pl.persona_id = s.persona_id AND pl.estado = 'activa'))
    AND (s.modo <> 'acompanamiento' OR (
          e.estado = 'pasado' AND s.modo_vence > clock_timestamp()
          AND EXISTS (SELECT 1 FROM labden.operadores o WHERE o.persona_id = s.persona_id)))
$$;

CREATE FUNCTION labden.sesion_vigente()
RETURNS TABLE (persona_id uuid, laboratorio_id uuid, modo text, estado_efectivo text, cadena_id uuid, autenticada_en timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT r.persona_id, r.laboratorio_id, r.modo, r.estado_efectivo, r.cadena_id, r.autenticada_en
  FROM labden.sesion_resolver(false) r
$$;

CREATE FUNCTION labden.sesion_vigente_para_alta()
RETURNS TABLE (persona_id uuid, laboratorio_id uuid, modo text, estado_efectivo text, cadena_id uuid, autenticada_en timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT r.persona_id, r.laboratorio_id, r.modo, r.estado_efectivo, r.cadena_id, r.autenticada_en
  FROM labden.sesion_resolver(true) r
$$;

-- Solo filas `pendiente` (ADR-0008 2.2): la fila que se usa para pasar el factor. Nunca da acceso a datos.
CREATE FUNCTION labden.sesion_pendiente()
RETURNS TABLE (persona_id uuid, laboratorio_id uuid, modo text, estado_efectivo text, cadena_id uuid, autenticada_en timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT s.persona_id, s.laboratorio_id, s.modo, 'pendiente'::text, s.cadena_id, s.autenticada_en
  FROM labden.sesiones s
  JOIN labden.cuentas c ON c.id = s.persona_id AND c.activa
  WHERE s.token_hash = sha256(convert_to(nullif(current_setting('app.sesion', true), ''), 'UTF8'))
    AND s.estado_factor = 'pendiente'
    AND s.vence > clock_timestamp()
    AND (s.retirada_en IS NULL OR s.retirada_en > clock_timestamp() - interval '30 seconds')
$$;

CREATE FUNCTION labden.sesion_actual()
RETURNS TABLE (persona_id uuid, laboratorio_id uuid, modo text, estado_efectivo text, cadena_id uuid, autenticada_en timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT v.persona_id, v.laboratorio_id, v.modo, v.estado_efectivo, v.cadena_id, v.autenticada_en
  FROM labden.sesion_vigente() v
$$;

CREATE FUNCTION labden.laboratorio_actual() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT v.laboratorio_id FROM labden.sesion_vigente() v
$$;

CREATE FUNCTION labden.modo_actual() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT v.modo FROM labden.sesion_vigente() v
$$;

-- El identificador de la relación de la persona en el laboratorio de la sesión; nulo para el operador en acompañamiento.
CREATE FUNCTION labden.relacion_actual() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT pl.id FROM labden.sesion_vigente() v
  JOIN labden.persona_laboratorio pl ON pl.laboratorio_id = v.laboratorio_id AND pl.persona_id = v.persona_id
  WHERE v.modo = 'normal'
$$;

-- Los laboratorios donde la persona de la sesión tiene relación activa. Sin argumento: no se pregunta por otra persona (B3).
CREATE FUNCTION labden.mis_laboratorios() RETURNS TABLE (laboratorio_id uuid, nombre text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT l.id, l.nombre FROM labden.sesion_vigente() v
  JOIN labden.persona_laboratorio pl ON pl.persona_id = v.persona_id AND pl.estado = 'activa'
  JOIN labden.laboratorios l ON l.id = pl.laboratorio_id
  WHERE v.modo = 'normal'
  ORDER BY l.nombre, l.id
$$;

-- GEN-037: mueve el último uso de la sesión vigente. No escribe «renovación» en la bitácora.
CREATE FUNCTION labden.tocar_sesion() RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  UPDATE labden.sesiones SET ultimo_uso = clock_timestamp()
  WHERE token_hash = sha256(convert_to(nullif(current_setting('app.sesion', true), ''), 'UTF8'))
    AND EXISTS (SELECT 1 FROM labden.sesion_vigente())
$$;

-- T12, AUD-001: persona, laboratorio, modo, operador y hora salen de la sesión y de la base; la aplicación solo dice qué
-- pasó (`p_accion`), sobre qué (tipo e identificador dentro de su laboratorio) y el detalle permitido (Q22).
CREATE FUNCTION labden.registrar_evento(p_accion text, p_sobre_tipo text, p_sobre_id uuid, p_detalle jsonb)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_sesion record;
  v_reservado boolean;
  v_claves text[];
BEGIN
  SELECT * INTO v_sesion FROM labden.sesion_vigente() LIMIT 1;
  IF NOT FOUND OR v_sesion.laboratorio_id IS NULL THEN
    RAISE EXCEPTION 'no hay una sesión con laboratorio' USING ERRCODE = '42501';
  END IF;
  -- GEN-038: las funciones del operador exigen el factor pasado.
  IF v_sesion.estado_efectivo <> 'pasado' AND EXISTS (SELECT 1 FROM labden.operadores o WHERE o.persona_id = v_sesion.persona_id) THEN
    RAISE EXCEPTION 'el operador necesita el factor pasado' USING ERRCODE = '42501';
  END IF;
  SELECT t.reservado_a_base, t.claves_permitidas INTO v_reservado, v_claves FROM labden.tipos_accion t WHERE t.codigo = p_accion;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'tipo de acción desconocido' USING ERRCODE = '22023';
  END IF;
  IF v_reservado THEN
    RAISE EXCEPTION 'ese tipo de acción lo escribe solo la base' USING ERRCODE = '42501';
  END IF;
  IF p_detalle IS NULL OR jsonb_typeof(p_detalle) <> 'object' OR NOT (ARRAY(SELECT jsonb_object_keys(p_detalle)) <@ v_claves) THEN
    RAISE EXCEPTION 'el detalle no cumple la lista de claves del tipo' USING ERRCODE = '22023';
  END IF;
  IF (p_sobre_tipo IS NULL) <> (p_sobre_id IS NULL) OR p_sobre_tipo NOT IN ('laboratorio', 'relacion') THEN
    RAISE EXCEPTION 'sobre qué se actuó: tipo o identificador no válidos' USING ERRCODE = '22023';
  END IF;
  -- Q22: un identificador de otro laboratorio responde igual que uno inexistente.
  IF p_sobre_tipo = 'laboratorio' AND p_sobre_id IS DISTINCT FROM v_sesion.laboratorio_id
     OR p_sobre_tipo = 'relacion' AND NOT EXISTS (
          SELECT 1 FROM labden.persona_laboratorio pl WHERE pl.laboratorio_id = v_sesion.laboratorio_id AND pl.id = p_sobre_id) THEN
    RAISE EXCEPTION 'el objeto no existe' USING ERRCODE = 'P0002';
  END IF;
  PERFORM labden.escribir_bitacora(v_sesion.laboratorio_id, v_sesion.persona_id, v_sesion.modo, p_accion, p_sobre_tipo,
                                   p_sobre_id, p_detalle);
END $$;

-- Disparador `validar_sesion` (ADR-0002, ADR-0008 2.1). Valida cada fila contra la base y no confía en lo que mande
-- `labden_auth`: el estado del factor, la hora del factor, la vigencia de la fila anterior y el límite del laboratorio.
CREATE FUNCTION labden.validar_sesion() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_ahora timestamptz := clock_timestamp();
  v_cuenta labden.cuentas%ROWTYPE;
  v_prev labden.sesiones%ROWTYPE;
  v_limite_sin_uso interval;
  v_limite_maximo interval;
  v_tiene boolean;
BEGIN
  IF NEW.modo_vence IS NOT NULL AND NEW.modo_vence IS DISTINCT FROM (CASE WHEN TG_OP = 'UPDATE' THEN OLD.modo_vence END)
     AND NEW.modo_vence > v_ahora + interval '15 minutes' THEN
    RAISE EXCEPTION 'el acompañamiento dura 15 minutos como máximo' USING ERRCODE = '42501';
  END IF;
  IF NEW.retirada_en IS NOT NULL AND NEW.retirada_en > v_ahora THEN
    RAISE EXCEPTION 'la retirada no puede estar en el futuro' USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.token_hash IS DISTINCT FROM OLD.token_hash OR NEW.persona_id IS DISTINCT FROM OLD.persona_id
       OR NEW.laboratorio_id IS DISTINCT FROM OLD.laboratorio_id OR NEW.modo IS DISTINCT FROM OLD.modo
       OR NEW.autenticada_en IS DISTINCT FROM OLD.autenticada_en OR NEW.estado_factor IS DISTINCT FROM OLD.estado_factor
       OR NEW.factor_pasado_en IS DISTINCT FROM OLD.factor_pasado_en OR NEW.cadena_id IS DISTINCT FROM OLD.cadena_id
       OR NEW.creada_en IS DISTINCT FROM OLD.creada_en THEN
      RAISE EXCEPTION 'esa parte de la sesión no cambia: una sesión nueva es otra fila' USING ERRCODE = '42501';
    END IF;
    -- Q6: `renovada_de` solo pasa a nulo, sin ningún otro cambio (lo que hace ON DELETE SET NULL).
    IF NEW.renovada_de IS DISTINCT FROM OLD.renovada_de
       AND (OLD.renovada_de IS NULL OR NEW.renovada_de IS NOT NULL
            OR (to_jsonb(NEW) - 'renovada_de') IS DISTINCT FROM (to_jsonb(OLD) - 'renovada_de')) THEN
      RAISE EXCEPTION 'renovada_de solo pasa a nulo y sin otro cambio' USING ERRCODE = '42501';
    END IF;
    -- `vence = NULL` también es alargar: `least()` ignora el nulo y lo cambiaría por el tope (revisor-seguridad, 1).
    IF NEW.vence IS NULL OR NEW.vence > OLD.vence THEN
      RAISE EXCEPTION 'una sesión no se alarga' USING ERRCODE = '42501';
    END IF;
    IF NEW.intentos_factor < OLD.intentos_factor THEN
      RAISE EXCEPTION 'los intentos del factor no se bajan' USING ERRCODE = '42501';
    END IF;
    IF OLD.retirada_en IS NOT NULL AND NEW.retirada_en IS DISTINCT FROM OLD.retirada_en THEN
      RAISE EXCEPTION 'un identificador retirado no se des-retira ni cambia su hora' USING ERRCODE = '42501';
    END IF;
  ELSE
    -- Bloqueo literal de la cuenta (ADR-0008 2.1): el mismo que tomará el reinicio de P6. Todo lo que sigue se lee ya con él.
    SELECT * INTO v_cuenta FROM labden.cuentas WHERE id = NEW.persona_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'la cuenta no existe' USING ERRCODE = '23503';
    END IF;
    IF NOT v_cuenta.activa THEN
      RAISE EXCEPTION 'la cuenta no está activa' USING ERRCODE = '23514';
    END IF;
    IF NEW.autenticada_en > v_ahora THEN
      RAISE EXCEPTION 'la autenticación no puede estar en el futuro' USING ERRCODE = '42501';
    END IF;
    NEW.creada_en := v_ahora;

    IF NEW.modo = 'acompanamiento' THEN
      IF NOT EXISTS (SELECT 1 FROM labden.operadores o WHERE o.persona_id = NEW.persona_id) THEN
        RAISE EXCEPTION 'solo un operador abre un acompañamiento' USING ERRCODE = '42501';
      END IF;
      IF NEW.estado_factor <> 'pasado' THEN
        RAISE EXCEPTION 'el acompañamiento exige el factor pasado' USING ERRCODE = '42501';
      END IF;
    ELSIF NEW.laboratorio_id IS NOT NULL AND NEW.estado_factor <> 'pendiente' AND NOT EXISTS (
        SELECT 1 FROM labden.persona_laboratorio pl
         WHERE pl.laboratorio_id = NEW.laboratorio_id AND pl.persona_id = NEW.persona_id AND pl.estado = 'activa') THEN
      RAISE EXCEPTION 'la persona no tiene relación activa con ese laboratorio' USING ERRCODE = '42501';
    END IF;

    IF NEW.renovada_de IS NOT NULL THEN
      SELECT * INTO v_prev FROM labden.sesiones WHERE token_hash = NEW.renovada_de;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'la sesión anterior no existe' USING ERRCODE = '23503';
      END IF;
      IF NEW.persona_id IS DISTINCT FROM v_prev.persona_id OR NEW.autenticada_en IS DISTINCT FROM v_prev.autenticada_en
         OR NEW.cadena_id IS DISTINCT FROM v_prev.cadena_id THEN
        RAISE EXCEPTION 'una renovación conserva la persona, la autenticación y la cadena' USING ERRCODE = '42501';
      END IF;
      -- Q7: la fila anterior debe estar vigente al insertar, en los tres estados.
      SELECT l.limite_sin_uso INTO v_limite_sin_uso FROM labden.laboratorios l WHERE l.id = v_prev.laboratorio_id;
      IF v_prev.vence <= v_ahora THEN
        RAISE EXCEPTION 'la sesión anterior no está vigente: venció' USING ERRCODE = '42501';
      END IF;
      IF v_prev.ultimo_uso <= v_ahora - least(interval '30 minutes', coalesce(v_limite_sin_uso, interval '30 minutes')) THEN
        RAISE EXCEPTION 'la sesión anterior no está vigente: estuvo inactiva' USING ERRCODE = '42501';
      END IF;
      IF v_prev.retirada_en IS NOT NULL AND v_prev.retirada_en <= v_ahora - interval '30 seconds' THEN
        RAISE EXCEPTION 'la sesión anterior no está vigente: fue retirada' USING ERRCODE = '42501';
      END IF;
    END IF;

    -- «Tener factor» se lee con el bloqueo ya tomado y como sentencia aparte (instantánea nueva, READ COMMITTED).
    v_tiene := labden.tiene_factor(NEW.persona_id);

    IF NEW.estado_factor = 'pendiente' THEN
      IF NEW.renovada_de IS NOT NULL THEN
        RAISE EXCEPTION 'una sesión pendiente no se renueva' USING ERRCODE = '23514';
      END IF;
      IF NOT v_tiene THEN
        RAISE EXCEPTION 'la persona no tiene factor: no hay sesión pendiente' USING ERRCODE = '23514';
      END IF;
      IF (SELECT count(*) FROM labden.sesiones s
           WHERE s.persona_id = NEW.persona_id AND s.estado_factor = 'pendiente' AND s.vence > v_ahora) >= 5 THEN
        RAISE EXCEPTION 'como máximo 5 sesiones pendientes vivas por cuenta' USING ERRCODE = '23514';
      END IF;
    ELSIF NEW.estado_factor = 'sin_factor' THEN
      IF v_tiene THEN
        RAISE EXCEPTION 'la persona ya tiene factor: la sesión no puede ser sin factor' USING ERRCODE = '23514';
      END IF;
    ELSE
      IF NEW.renovada_de IS NULL THEN
        RAISE EXCEPTION 'una sesión pasado nace de una anterior' USING ERRCODE = '42501';
      END IF;
      IF NEW.factor_pasado_en IS NULL THEN
        RAISE EXCEPTION 'falta la hora en que se pasó el factor' USING ERRCODE = '23514';
      END IF;
      IF v_prev.estado_factor = 'pendiente' THEN
        IF NOT v_tiene THEN
          RAISE EXCEPTION 'la persona no tiene factor' USING ERRCODE = '23514';
        END IF;
        NEW.factor_pasado_en := v_ahora;
      ELSIF v_prev.estado_factor = 'pasado'
            AND (v_cuenta.factor_reiniciado_en IS NULL OR v_prev.factor_pasado_en >= v_cuenta.factor_reiniciado_en) THEN
        IF NOT v_tiene THEN
          RAISE EXCEPTION 'la persona no tiene factor' USING ERRCODE = '23514';
        END IF;
        NEW.factor_pasado_en := v_prev.factor_pasado_en;
      -- Excepción del alta (2.1, Q5): desde una sin_factor efectiva, solo con un factor confirmado en esta misma transacción.
      ELSIF EXISTS (SELECT 1 FROM labden.factores_totp f WHERE f.cuenta_id = NEW.persona_id AND f.confirmado_en = transaction_timestamp())
         OR EXISTS (SELECT 1 FROM labden.llaves_acceso k WHERE k.cuenta_id = NEW.persona_id AND k.confirmado_en = transaction_timestamp()) THEN
        NEW.factor_pasado_en := v_ahora;
      ELSE
        RAISE EXCEPTION 'la sesión anterior no es un pasado efectivo o hubo un reinicio del factor' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  -- Límites de la plataforma y del laboratorio (LAB-020, LAB-021), y los 10 minutos de una pendiente.
  SELECT l.limite_maximo INTO v_limite_maximo FROM labden.laboratorios l WHERE l.id = NEW.laboratorio_id;
  NEW.vence := least(NEW.vence, NEW.autenticada_en + least(interval '12 hours', coalesce(v_limite_maximo, interval '12 hours')));
  IF NEW.estado_factor = 'pendiente' THEN
    NEW.vence := least(NEW.vence, NEW.creada_en + interval '10 minutes');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar_sesion BEFORE INSERT OR UPDATE ON labden.sesiones
  FOR EACH ROW EXECUTE FUNCTION labden.validar_sesion();

-- Disparador `registrar_sesion`: el rastro de cada sesión creada y, en la bitácora, lo que escribe la propia base
-- (D-AUD-11, GEN-110, AUD-021). Si no se puede escribir, la sesión no se crea ni se renueva.
CREATE FUNCTION labden.registrar_sesion() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_prev labden.sesiones%ROWTYPE;
  v_hay_prev boolean := false;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO labden.registro_sesiones (persona_id, laboratorio_id, modo, estado_factor, operacion)
    VALUES (NEW.persona_id, NEW.laboratorio_id, NEW.modo, NEW.estado_factor, 'alta');
    IF NEW.renovada_de IS NOT NULL THEN
      SELECT * INTO v_prev FROM labden.sesiones WHERE token_hash = NEW.renovada_de;
      v_hay_prev := FOUND;
    END IF;
    IF NEW.modo = 'acompanamiento' THEN
      -- Sobre un acompañamiento vivo del mismo laboratorio es una renovación (si cambia el vencimiento); si no, un inicio.
      -- Así ninguna fila nueva alarga un acompañamiento sin dejarlo en la bitácora (auditor-fable, condición 1).
      IF v_hay_prev AND v_prev.modo = 'acompanamiento' AND v_prev.laboratorio_id IS NOT DISTINCT FROM NEW.laboratorio_id
         AND v_prev.modo_vence > clock_timestamp() THEN
        IF NEW.modo_vence IS DISTINCT FROM v_prev.modo_vence THEN
          PERFORM labden.escribir_bitacora(NEW.laboratorio_id, NEW.persona_id, NEW.modo, 'acompanamiento_renovacion', NULL,
                                           NULL, jsonb_build_object('vence', NEW.modo_vence));
        END IF;
      ELSE
        PERFORM labden.escribir_bitacora(NEW.laboratorio_id, NEW.persona_id, NEW.modo, 'acompanamiento_inicio', NULL, NULL,
                                         jsonb_build_object('vence', NEW.modo_vence));
      END IF;
    ELSIF NEW.laboratorio_id IS NOT NULL AND (NOT v_hay_prev OR v_prev.laboratorio_id IS DISTINCT FROM NEW.laboratorio_id) THEN
      -- AUD-021: renovar el identificador en el mismo laboratorio no es elegir laboratorio.
      PERFORM labden.escribir_bitacora(NEW.laboratorio_id, NEW.persona_id, NEW.modo, 'sesion_laboratorio_elegida', NULL, NULL, '{}');
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF (to_jsonb(NEW) - 'ultimo_uso') IS DISTINCT FROM (to_jsonb(OLD) - 'ultimo_uso') THEN
      INSERT INTO labden.registro_sesiones (persona_id, laboratorio_id, modo, estado_factor, operacion)
      VALUES (NEW.persona_id, NEW.laboratorio_id, NEW.modo, NEW.estado_factor, 'cambio');
    END IF;
    IF NEW.modo = 'acompanamiento' AND NEW.modo_vence IS DISTINCT FROM OLD.modo_vence THEN
      -- Reanimar uno ya vencido es un inicio, igual que con una fila nueva (revisor-seguridad, ronda 2, menor 4).
      PERFORM labden.escribir_bitacora(NEW.laboratorio_id, NEW.persona_id, NEW.modo,
                                       CASE WHEN OLD.modo_vence > clock_timestamp() THEN 'acompanamiento_renovacion'
                                            ELSE 'acompanamiento_inicio' END,
                                       NULL, NULL, jsonb_build_object('vence', NEW.modo_vence));
    END IF;
    RETURN NEW;
  ELSE
    INSERT INTO labden.registro_sesiones (persona_id, laboratorio_id, modo, estado_factor, operacion)
    VALUES (OLD.persona_id, OLD.laboratorio_id, OLD.modo, OLD.estado_factor, 'baja');
    IF OLD.modo = 'acompanamiento' AND OLD.retirada_en IS NULL THEN
      PERFORM labden.escribir_bitacora(OLD.laboratorio_id, OLD.persona_id, OLD.modo, 'acompanamiento_fin', NULL, NULL, '{}');
    END IF;
    RETURN OLD;
  END IF;
END $$;
-- Orden: `validar_sesion` es BEFORE y `registrar_sesion` es AFTER, así que el rastro y la bitácora solo se escriben
-- sobre una fila ya validada, y si fallan deshacen la sentencia entera. No dependen del orden alfabético de PostgreSQL.
CREATE TRIGGER registrar_sesion AFTER INSERT OR UPDATE OR DELETE ON labden.sesiones
  FOR EACH ROW EXECUTE FUNCTION labden.registrar_sesion();

-- Permisos de ejecución: los da la dueña de las funciones (T3), nadie más puede darlos.
-- Para crear una política que llama a estos resolutores, quien migra necesita poder ejecutarlos (PostgreSQL lo comprueba
-- al crear la política). Sin sesión devuelven nulo: no le dan datos a `labden_dueno`. Las migraciones de cada módulo lo
-- necesitan para su plantilla de políticas (plan 5.3).
GRANT EXECUTE ON FUNCTION labden.laboratorio_actual(), labden.modo_actual(), labden.relacion_actual() TO labden_dueno;
GRANT EXECUTE ON FUNCTION labden.laboratorio_actual(), labden.modo_actual(), labden.relacion_actual(),
  labden.mis_laboratorios(), labden.tocar_sesion(), labden.registrar_evento(text, text, uuid, jsonb) TO labden_app;
GRANT EXECUTE ON FUNCTION labden.sesion_pendiente(), labden.sesion_vigente_para_alta() TO labden_auth;

-- Explícito en la migración, aunque los privilegios por defecto ya lo hagan: no depende de que `instalar` haya corrido
-- (AGENTS.md §4; revisor-spec, hallazgo 2).
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
REVOKE TRIGGER ON labden.laboratorios, labden.persona_laboratorio, labden.bitacora, labden.sesiones,
  labden.registro_sesiones FROM labden_funciones;

-- Políticas de la aplicación y del respaldo ----------------------------------------------------------------------------
CREATE POLICY app_lee ON labden.laboratorios FOR SELECT TO labden_app
  USING (id = (SELECT labden.laboratorio_actual()));
CREATE POLICY respaldo_lee ON labden.laboratorios FOR SELECT TO labden_respaldo USING (true);

-- Solo su propia fila (P8 la amplía por permiso).
CREATE POLICY app_lee ON labden.persona_laboratorio FOR SELECT TO labden_app
  USING (laboratorio_id = (SELECT labden.laboratorio_actual()) AND id = (SELECT labden.relacion_actual()));
CREATE POLICY respaldo_lee ON labden.persona_laboratorio FOR SELECT TO labden_respaldo USING (true);

-- Q2: la bitácora nace sin `app_lee`; P3b la agrega atada a `tiene_permiso`. Ninguna política de escritura para la aplicación.
CREATE POLICY respaldo_lee ON labden.bitacora FOR SELECT TO labden_respaldo USING (true);

-- Permisos ------------------------------------------------------------------------------------------------------------
GRANT SELECT (id, nombre, zona_horaria, limite_sin_uso, limite_maximo) ON labden.laboratorios TO labden_app;
GRANT SELECT (laboratorio_id, id, tipo, estado, nombre, contacto_trabajo) ON labden.persona_laboratorio TO labden_app;

GRANT SELECT ON labden.sesiones TO labden_auth;
GRANT INSERT (token_hash, persona_id, laboratorio_id, modo, modo_vence, autenticada_en, retirada_en, vence, estado_factor,
  factor_pasado_en, renovada_de, cadena_id, intentos_factor, agente_usuario) ON labden.sesiones TO labden_auth;
GRANT UPDATE (vence, modo_vence, retirada_en, intentos_factor) ON labden.sesiones TO labden_auth;
GRANT DELETE ON labden.sesiones TO labden_auth;

-- La bitácora y el rastro son solo de agregar: ni el dueño conserva esos privilegios (AUD-003).
REVOKE UPDATE, DELETE, TRUNCATE ON labden.bitacora, labden.registro_sesiones FROM labden_dueno;
-- Salvedad: la comprobación de la llave foránea (bitacora → persona_laboratorio, cuentas, laboratorios) corre como la
-- dueña de la tabla y bloquea filas de la bitácora con FOR KEY SHARE, que exige UPDATE sobre al menos una columna. Sin
-- él, borrar una fila referenciada fallaría con «permiso denegado» y no con la violación de la llave. El disparador
-- `bitacora_solo_agregar` rechaza todo UPDATE de todos modos.
GRANT UPDATE (id) ON labden.bitacora TO labden_dueno;

GRANT SELECT ON labden.laboratorios, labden.persona_laboratorio, labden.tipos_accion, labden.bitacora, labden.sesiones,
  labden.registro_sesiones TO labden_respaldo;

-- Tipos de bitácora reservados a la base (AUD-001, D-AUD-11). Cada migración que agrega una acción la siembra aquí.
INSERT INTO labden.tipos_accion (codigo, reservado_a_base, claves_permitidas, descripcion) VALUES
  ('acompanamiento_inicio', true, ARRAY['vence'], 'Un operador abrió un acompañamiento en el laboratorio'),
  ('acompanamiento_renovacion', true, ARRAY['vence'], 'Un operador renovó su acompañamiento'),
  ('acompanamiento_fin', true, '{}', 'Un operador cerró su acompañamiento'),
  ('sesion_laboratorio_elegida', true, '{}', 'Una persona eligió este laboratorio al iniciar o cambiar de sesión');
