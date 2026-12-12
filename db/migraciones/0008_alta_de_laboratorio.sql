-- 0008: contactos de rescate, alta de un laboratorio y las solicitudes de reinicio desde la sesión `pendiente` (plan de
-- P3, 6.4 y 7.2; GEN-008, GEN-013, GEN-020, GEN-039, GEN-122, LAB-001 a LAB-007, LAB-011, LAB-013, LAB-014, ACC-032,
-- ACC-080, D-ACC-19, D-LAB-13, A3, A4, Q3; ADR-0002 pieza 5, ADR-0008 2.3). Ningún dato de ejemplo: solo los tipos de
-- bitácora reservados a la base.

-- LAB-013, LAB-R04: el contacto de rescate vive fuera de la fila que lee la aplicación, y la aplicación no lo lee.
CREATE TABLE labden.contactos_rescate (
  laboratorio_id uuid PRIMARY KEY REFERENCES labden.laboratorios (id),
  correo text COLLATE "C" NOT NULL,
  telefono text NOT NULL CHECK (btrim(telefono) <> ''),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT contactos_rescate_correo_normalizado
    CHECK (correo = normalize(lower(normalize(btrim(correo), NFC) COLLATE pg_unicode_fast), NFC)
           AND position('@' IN correo) > 1)
);

REVOKE ALL ON labden.contactos_rescate FROM PUBLIC;
ALTER TABLE labden.contactos_rescate ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.contactos_rescate FORCE ROW LEVEL SECURITY;

GRANT CREATE ON SCHEMA labden TO labden_funciones;
GRANT TRIGGER ON labden.permiso_protegido TO labden_funciones;
GRANT SELECT, INSERT ON labden.contactos_rescate TO labden_funciones;
CREATE POLICY funciones_lee ON labden.contactos_rescate FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_crea ON labden.contactos_rescate FOR INSERT TO labden_funciones WITH CHECK (true);

SET LOCAL ROLE labden_funciones;

-- Interna: el correo como lo guarda la base (ADR-0008, «Correo»; la misma expresión que el CHECK de `cuentas`).
CREATE FUNCTION labden.normalizar_correo(p_correo text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT normalize(lower(normalize(btrim(p_correo), NFC) COLLATE pg_unicode_fast), NFC) COLLATE "C"
$$;

-- Interna (D-LAB-13): dos correos son el mismo buzón si coinciden recortados, en NFC, en minúsculas y sin lo que va entre
-- `+` y `@`.
CREATE FUNCTION labden.correos_equivalentes(a text, b text) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT regexp_replace(labden.normalizar_correo(a), '^([^@+]*)\+[^@]*@', '\1@')
       = regexp_replace(labden.normalizar_correo(b), '^([^@+]*)\+[^@]*@', '\1@')
$$;

-- LAB-013 (b): el correo de rescate nunca es el de un titular. Se comprueba al dar el permiso protegido (la invitación del
-- dueño, el rescate de ADM o P8).
CREATE FUNCTION labden.permiso_protegido_rescate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM labden.contactos_rescate cr
              JOIN labden.persona_laboratorio pl ON pl.laboratorio_id = NEW.laboratorio_id AND pl.id = NEW.relacion_id
              JOIN labden.cuentas c ON c.id = pl.persona_id
             WHERE cr.laboratorio_id = NEW.laboratorio_id AND labden.correos_equivalentes(cr.correo, c.correo)) THEN
    RAISE EXCEPTION 'el correo de rescate no puede ser el de un titular' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER permiso_protegido_rescate BEFORE INSERT ON labden.permiso_protegido
  FOR EACH ROW EXECUTE FUNCTION labden.permiso_protegido_rescate();

-- GEN-008, LAB-001 a LAB-007: solo el operador, en modo normal, con el factor pasado y un sello de `crear_laboratorio` de
-- esta misma sesión cuyo destino es lo que la persona vio al reconfirmar: el nombre, el correo del dueño y el correo y el
-- teléfono de rescate que recibe la función (Q3; los de rescate, D-P3-4, David 2026-12-12). Todo en una transacción:
-- si algo falla, incluida la bitácora, no queda nada (GEN-122). No consulta `cuentas`: la respuesta es la misma exista o
-- no una cuenta con ese correo (LAB-004).
CREATE FUNCTION labden.crear_laboratorio(p_nombre text, p_zona_horaria text, p_correo_rescate text, p_telefono_rescate text,
  p_correo_dueno text, p_invitacion_hash bytea) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_persona uuid;
  v_nombre text := normalize(btrim(p_nombre), NFC);
  v_correo text := labden.normalizar_correo(p_correo_dueno);
  v_rescate text := labden.normalizar_correo(p_correo_rescate);
  v_telefono text := btrim(p_telefono_rescate);
  v_laboratorio uuid;
  v_administrador uuid;
  v_invitacion uuid;
  v_ahora timestamptz;
BEGIN
  SELECT v.persona_id INTO v_persona FROM labden.sesion_vigente() v
   WHERE v.modo = 'normal' AND v.estado_efectivo = 'pasado'
     AND EXISTS (SELECT 1 FROM labden.operadores o WHERE o.persona_id = v.persona_id);
  IF v_persona IS NULL THEN
    RAISE EXCEPTION 'solo el operador crea laboratorios' USING ERRCODE = '42501';
  END IF;
  -- LAB-013 (a).
  IF labden.correos_equivalentes(v_rescate, v_correo) THEN
    RAISE EXCEPTION 'el correo de rescate no puede ser el del dueño' USING ERRCODE = '23514';
  END IF;
  -- A3, A4, Q3, D-P3-4: el destino lo recalcula la función con sus propios argumentos ya normalizados, separados por un
  -- byte 0x00 (que un texto de PostgreSQL no puede contener): nombre ‖ correo del dueño ‖ correo de rescate ‖ teléfono.
  IF v_nombre IS NULL OR v_correo IS NULL OR v_rescate IS NULL OR v_telefono IS NULL
     OR NOT labden.consumir_sello('crear_laboratorio',
       sha256(convert_to(v_nombre, 'UTF8') || '\x00'::bytea || convert_to(v_correo, 'UTF8') || '\x00'::bytea
              || convert_to(v_rescate, 'UTF8') || '\x00'::bytea || convert_to(v_telefono, 'UTF8'))) THEN
    RAISE EXCEPTION 'falta la reconfirmación' USING ERRCODE = '42501';
  END IF;

  INSERT INTO labden.laboratorios (nombre, zona_horaria, creado_por) VALUES (v_nombre, p_zona_horaria, v_persona)
  RETURNING id INTO v_laboratorio;
  INSERT INTO labden.contactos_rescate (laboratorio_id, correo, telefono) VALUES (v_laboratorio, v_rescate, v_telefono);
  PERFORM labden.instanciar_roles_de_partida(v_laboratorio);
  SELECT r.id INTO v_administrador FROM labden.roles r
   WHERE r.laboratorio_id = v_laboratorio AND r.clave_partida = 'administrador';

  -- LAB-004: la invitación del dueño, 72 horas, con el rol Administrador y el permiso protegido (GEN-020 a).
  v_ahora := clock_timestamp();
  INSERT INTO labden.invitaciones (laboratorio_id, token_hash, correo, tipo_relacion, roles_propuestos, otorga_protegido,
                                   origen, vence, estado, creada_en)
  VALUES (v_laboratorio, p_invitacion_hash, v_correo, 'personal', ARRAY[v_administrador], true, 'operador',
          v_ahora + interval '72 hours', 'pendiente', v_ahora)
  RETURNING id INTO v_invitacion;

  -- LAB-007: en la bitácora del laboratorio, con el operador como autor.
  PERFORM labden.escribir_bitacora(v_laboratorio, v_persona, 'normal', 'laboratorio_creado', 'laboratorio', v_laboratorio, '{}');
  PERFORM labden.escribir_bitacora(v_laboratorio, v_persona, 'normal', 'invitacion_creada', 'invitacion', v_invitacion, '{}');
  RETURN v_laboratorio;
END $$;

-- ADR-0008 2.3, función 1: solo laboratorio y nombre de las relaciones activas de la persona de una sesión `pendiente`.
CREATE FUNCTION labden.laboratorios_de_sesion_pendiente() RETURNS TABLE (laboratorio_id uuid, nombre text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT l.id, l.nombre FROM labden.sesion_pendiente() p
  JOIN labden.persona_laboratorio pl ON pl.persona_id = p.persona_id AND pl.estado = 'activa'
  JOIN labden.laboratorios l ON l.id = pl.laboratorio_id
  ORDER BY l.nombre, l.id
$$;

-- ACC-032, D-ACC-19 (ADR-0008 2.3, función 2): la persona de una sesión `pendiente` pide el reinicio en un laboratorio
-- donde tiene relación activa; si no la tiene, «no encontrado», igual que uno ajeno. Primero cierra las vencidas (72 h) o
-- superadas (la persona pasó su factor después); luego crea una, o deja la abierta. Devuelve si la creó: el servicio
-- manda el aviso solo al crearla (ACC-032, D-ACC-24); a la persona le responde lo mismo en los dos casos.
CREATE FUNCTION labden.solicitar_reinicio_factor(p_laboratorio uuid) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_persona uuid;
  v_relacion uuid;
  v_solicitud uuid;
BEGIN
  SELECT p.persona_id INTO v_persona FROM labden.sesion_pendiente() p;
  IF v_persona IS NULL THEN
    RAISE EXCEPTION 'solo desde una sesión pendiente' USING ERRCODE = '42501';
  END IF;
  -- Bloquea la relación: dos peticiones a la vez no abren dos solicitudes ni chocan con el índice.
  SELECT pl.id INTO v_relacion FROM labden.persona_laboratorio pl
   WHERE pl.laboratorio_id = p_laboratorio AND pl.persona_id = v_persona AND pl.estado = 'activa'
   FOR NO KEY UPDATE;
  IF v_relacion IS NULL THEN
    RAISE EXCEPTION 'no encontrado' USING ERRCODE = 'P0002';
  END IF;
  UPDATE labden.solicitudes_reinicio_factor s SET cancelada_en = clock_timestamp()
   WHERE s.laboratorio_id = p_laboratorio AND s.relacion_id = v_relacion
     AND s.atendida_en IS NULL AND s.cancelada_en IS NULL
     AND (s.creada_en <= clock_timestamp() - interval '72 hours'
          OR s.creada_en <= (SELECT c.ultimo_factor_pasado_en FROM labden.cuentas c WHERE c.id = v_persona));
  IF EXISTS (SELECT 1 FROM labden.solicitudes_reinicio_factor s
              WHERE s.laboratorio_id = p_laboratorio AND s.relacion_id = v_relacion
                AND s.atendida_en IS NULL AND s.cancelada_en IS NULL) THEN
    RETURN false;
  END IF;
  INSERT INTO labden.solicitudes_reinicio_factor (laboratorio_id, relacion_id) VALUES (p_laboratorio, v_relacion)
  RETURNING id INTO v_solicitud;
  PERFORM labden.escribir_bitacora(p_laboratorio, v_persona, 'normal', 'reinicio_factor_solicitado', 'solicitud_reinicio',
                                   v_solicitud, '{}');
  RETURN true;
END $$;

-- D-ACC-19 (función 2): la persona cancela su solicitud abierta en ese laboratorio; queda en la bitácora (ACC-080).
CREATE FUNCTION labden.cancelar_solicitud_reinicio(p_laboratorio uuid) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_persona uuid;
  v_relacion uuid;
  v_solicitud uuid;
BEGIN
  SELECT p.persona_id INTO v_persona FROM labden.sesion_pendiente() p;
  IF v_persona IS NULL THEN
    RAISE EXCEPTION 'solo desde una sesión pendiente' USING ERRCODE = '42501';
  END IF;
  SELECT pl.id INTO v_relacion FROM labden.persona_laboratorio pl
   WHERE pl.laboratorio_id = p_laboratorio AND pl.persona_id = v_persona AND pl.estado = 'activa'
   FOR NO KEY UPDATE;
  IF v_relacion IS NULL THEN
    RAISE EXCEPTION 'no encontrado' USING ERRCODE = 'P0002';
  END IF;
  UPDATE labden.solicitudes_reinicio_factor s SET cancelada_en = clock_timestamp()
   WHERE s.laboratorio_id = p_laboratorio AND s.relacion_id = v_relacion
     AND s.atendida_en IS NULL AND s.cancelada_en IS NULL
  RETURNING s.id INTO v_solicitud;
  IF v_solicitud IS NOT NULL THEN
    PERFORM labden.escribir_bitacora(p_laboratorio, v_persona, 'normal', 'reinicio_factor_cancelado', 'solicitud_reinicio',
                                     v_solicitud, '{}');
  END IF;
END $$;

GRANT EXECUTE ON FUNCTION labden.crear_laboratorio(text, text, text, text, text, bytea) TO labden_app;
GRANT EXECUTE ON FUNCTION labden.laboratorios_de_sesion_pendiente(), labden.solicitar_reinicio_factor(uuid),
  labden.cancelar_solicitud_reinicio(uuid) TO labden_auth;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
REVOKE TRIGGER ON labden.permiso_protegido FROM labden_funciones;

CREATE POLICY respaldo_lee ON labden.contactos_rescate FOR SELECT TO labden_respaldo USING (true);
GRANT SELECT ON labden.contactos_rescate TO labden_respaldo;

INSERT INTO labden.tipos_accion (codigo, reservado_a_base, claves_permitidas, descripcion) VALUES
  ('laboratorio_creado', true, '{}', 'El operador dio de alta el laboratorio'),
  ('invitacion_creada', true, '{}', 'Se creó una invitación al laboratorio'),
  ('reinicio_factor_solicitado', true, '{}', 'Una persona pidió el reinicio de su segundo factor en el laboratorio'),
  ('reinicio_factor_cancelado', true, '{}', 'Una persona canceló su solicitud de reinicio del segundo factor');
