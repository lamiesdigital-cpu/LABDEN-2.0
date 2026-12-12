-- 0006: invitaciones (plan de P3, 6.4 y 7.2; GEN-020, GEN-031, ACC-003, ACC-006, ACC-045, ACC-050 a ACC-052, ACC-070,
-- ACC-071, LAB-004, LAB-005, D-ACC-14, D-ACC-16, T13, T14). El token nunca llega a la base: el servicio guarda y busca su
-- `sha256`. La aplicación no tiene permiso alguno sobre la tabla (la lectura y la revocación las abre P8). Aceptar lo hace
-- solo `labden_auth`, con `aceptar_invitacion`, y toda invitación que no sirve responde lo mismo. Ningún dato de ejemplo.

CREATE TABLE labden.invitaciones (
  laboratorio_id uuid NOT NULL REFERENCES labden.laboratorios (id),
  id uuid NOT NULL DEFAULT uuidv7(),
  -- El token de 256 bits, guardado como `sha256` de su cadena base64url (ADR-0008 sección 4).
  token_hash bytea NOT NULL CHECK (length(token_hash) = 32),
  correo text COLLATE "C" NOT NULL,
  tipo_relacion text NOT NULL CHECK (tipo_relacion IN ('personal', 'portal')),
  roles_propuestos uuid[] NOT NULL DEFAULT '{}',
  otorga_protegido boolean NOT NULL DEFAULT false,
  origen text NOT NULL CHECK (origen IN ('operador', 'titular')),
  -- Nulo si la hizo el operador.
  invitada_por_relacion_id uuid,
  vence timestamptz NOT NULL,
  estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aceptada', 'revocada', 'reemplazada')),
  relacion_id uuid,
  aceptada_en timestamptz,
  creada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (laboratorio_id, id),
  -- A9: ninguna UNIQUE sin `laboratorio_id`. El token lo genera el servidor con 256 bits: no choca.
  UNIQUE (laboratorio_id, token_hash),
  FOREIGN KEY (laboratorio_id, invitada_por_relacion_id) REFERENCES labden.persona_laboratorio (laboratorio_id, id),
  FOREIGN KEY (laboratorio_id, relacion_id) REFERENCES labden.persona_laboratorio (laboratorio_id, id),
  -- El mismo correo normalizado que `cuentas` (ADR-0008, «Correo»): aceptar compara exacto.
  CONSTRAINT invitaciones_correo_normalizado
    CHECK (correo = normalize(lower(normalize(btrim(correo), NFC) COLLATE pg_unicode_fast), NFC)
           AND position('@' IN correo) > 1),
  -- GEN-031: vence como máximo a las 72 horas.
  CONSTRAINT invitaciones_vigencia CHECK (vence <= creada_en + interval '72 hours'),
  -- ACC-070, ACC-071: el portal no recibe roles ni el permiso protegido.
  CONSTRAINT invitaciones_portal CHECK (tipo_relacion <> 'portal' OR (roles_propuestos = '{}' AND NOT otorga_protegido)),
  -- GEN-020 a: el protegido solo llega por la invitación del operador (el dueño, LAB-004); un titular lo da con P8.
  CONSTRAINT invitaciones_protegido_del_operador CHECK (NOT otorga_protegido OR origen = 'operador'),
  CONSTRAINT invitaciones_origen CHECK ((origen = 'operador') = (invitada_por_relacion_id IS NULL)),
  CONSTRAINT invitaciones_aceptada CHECK ((estado = 'aceptada') = (relacion_id IS NOT NULL AND aceptada_en IS NOT NULL))
);
-- Solo para buscar al aceptar (no único: A9).
CREATE INDEX invitaciones_token ON labden.invitaciones (token_hash);
-- ACC-052: reenviar invalida la anterior; una sola pendiente por laboratorio y correo.
CREATE UNIQUE INDEX invitaciones_una_pendiente ON labden.invitaciones (laboratorio_id, correo) WHERE estado = 'pendiente';
CREATE INDEX invitaciones_invitada_por ON labden.invitaciones (laboratorio_id, invitada_por_relacion_id);
CREATE INDEX invitaciones_relacion ON labden.invitaciones (laboratorio_id, relacion_id);

REVOKE ALL ON labden.invitaciones FROM PUBLIC;
ALTER TABLE labden.invitaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.invitaciones FORCE ROW LEVEL SECURITY;

GRANT CREATE ON SCHEMA labden TO labden_funciones;
GRANT TRIGGER ON labden.invitaciones TO labden_funciones;
GRANT SELECT, INSERT ON labden.invitaciones TO labden_funciones;
GRANT UPDATE (estado, relacion_id, aceptada_en) ON labden.invitaciones TO labden_funciones;
CREATE POLICY funciones_lee ON labden.invitaciones FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_crea ON labden.invitaciones FOR INSERT TO labden_funciones WITH CHECK (true);
CREATE POLICY funciones_acepta ON labden.invitaciones FOR UPDATE TO labden_funciones USING (true) WITH CHECK (true);

SET LOCAL ROLE labden_funciones;

-- Una invitación solo sale de `pendiente`, nunca vuelve, y lo demás no cambia: un token usado o revocado no se reanima
-- (revisor-seguridad, P3b ronda 1, hallazgo 5; el mismo criterio que `enlaces`, Q17).
CREATE FUNCTION labden.invitaciones_validar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF OLD.estado <> 'pendiente'
     OR (NEW.laboratorio_id, NEW.id, NEW.token_hash, NEW.correo, NEW.tipo_relacion, NEW.roles_propuestos,
         NEW.otorga_protegido, NEW.origen, NEW.invitada_por_relacion_id, NEW.vence, NEW.creada_en)
        IS DISTINCT FROM
        (OLD.laboratorio_id, OLD.id, OLD.token_hash, OLD.correo, OLD.tipo_relacion, OLD.roles_propuestos,
         OLD.otorga_protegido, OLD.origen, OLD.invitada_por_relacion_id, OLD.vence, OLD.creada_en) THEN
    RAISE EXCEPTION 'una invitación solo deja de estar pendiente; no se cambia ni se reabre' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER invitaciones_validar BEFORE UPDATE ON labden.invitaciones
  FOR EACH ROW EXECUTE FUNCTION labden.invitaciones_validar();

-- GEN-031 y las reglas de 7.2. Persona y token llegan del servicio de inicio de sesión: la persona es la de la cuenta que
-- acaba de entrar o de crearse, y el hash lo calcula el servicio (la base nunca ve el token, T13). Toda invitación que no
-- sirve (inexistente, usada, vencida, revocada, reemplazada, de otra cuenta, para un operador, para quien ya tiene
-- relación, o de quien ya no puede darla) responde el mismo error (P0002), para no decir cuál de todas fue.
CREATE FUNCTION labden.aceptar_invitacion(p_token_hash bytea, p_persona uuid) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_inv labden.invitaciones%ROWTYPE;
  v_cuenta record;
  v_relacion uuid;
  v_invitador uuid;
  v_permisos text[];
BEGIN
  SELECT i.* INTO v_inv FROM labden.invitaciones i
   WHERE i.token_hash = p_token_hash AND i.estado = 'pendiente'
   FOR UPDATE;
  IF NOT FOUND OR v_inv.vence <= clock_timestamp() THEN
    RAISE EXCEPTION 'invitación no válida' USING ERRCODE = 'P0002';
  END IF;

  -- La cuenta: activa y con el mismo correo (ACC-050). Bloqueada, igual que al dar de alta una relación (Q20).
  SELECT c.id, c.correo, c.nombre INTO v_cuenta FROM labden.cuentas c WHERE c.id = p_persona AND c.activa FOR UPDATE;
  IF NOT FOUND OR v_cuenta.correo <> v_inv.correo
     OR EXISTS (SELECT 1 FROM labden.operadores o WHERE o.persona_id = p_persona)                     -- ACC-006
     OR EXISTS (SELECT 1 FROM labden.persona_laboratorio pl                                           -- D-ACC-16
                 WHERE pl.laboratorio_id = v_inv.laboratorio_id AND pl.persona_id = p_persona) THEN
    RAISE EXCEPTION 'invitación no válida' USING ERRCODE = 'P0002';
  END IF;

  -- Los roles propuestos siguen existiendo en ese laboratorio.
  IF EXISTS (SELECT 1 FROM unnest(v_inv.roles_propuestos) AS r(id)
              WHERE NOT EXISTS (SELECT 1 FROM labden.roles x WHERE x.laboratorio_id = v_inv.laboratorio_id AND x.id = r.id)) THEN
    RAISE EXCEPTION 'invitación no válida' USING ERRCODE = 'P0002';
  END IF;

  -- D-ACC-14, ACC-045: al aceptar se vuelve a comprobar a quien invitó. Para personal, que siga siendo titular con el
  -- protegido vigente y que tenga todos los permisos de los roles que propuso. Para el portal, que conserve
  -- `gestionar_clientes_portal`: lectura propia (la SPEC habla de los permisos de ACC-045 y calla sobre el portal), más
  -- estricta; se le presenta a David en el PR de P3b.
  IF v_inv.origen = 'titular' THEN
    v_invitador := v_inv.invitada_por_relacion_id;
    v_permisos := ARRAY(SELECT p.codigo FROM labden.permisos_de_relacion(v_inv.laboratorio_id, v_invitador) p);
    IF (v_inv.tipo_relacion = 'personal' AND NOT ('administrar_accesos' = ANY (v_permisos)))
       OR (v_inv.tipo_relacion = 'portal' AND NOT ('gestionar_clientes_portal' = ANY (v_permisos)))
       OR EXISTS (SELECT 1 FROM labden.roles_permisos rp
                   WHERE rp.laboratorio_id = v_inv.laboratorio_id AND rp.rol_id = ANY (v_inv.roles_propuestos)
                     AND NOT (rp.permiso_codigo = ANY (v_permisos))) THEN
      RAISE EXCEPTION 'invitación no válida' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  -- La relación copia el nombre de la cuenta (ACC-003); el tipo lo fija la invitación y no cambia (ACC-050).
  INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id, tipo, nombre)
  VALUES (v_inv.laboratorio_id, p_persona, v_inv.tipo_relacion, v_cuenta.nombre)
  RETURNING id INTO v_relacion;

  INSERT INTO labden.roles_personas (laboratorio_id, relacion_id, rol_id)
  SELECT DISTINCT v_inv.laboratorio_id, v_relacion, r.id FROM unnest(v_inv.roles_propuestos) AS r(id);

  -- GEN-020 a, LAB-005: el dueño recibe el permiso protegido. Si su correo equivale al de rescate, el disparador de
  -- `permiso_protegido` lo rechaza (LAB-013 b, 0008).
  IF v_inv.otorga_protegido THEN
    INSERT INTO labden.permiso_protegido (laboratorio_id, relacion_id, origen) VALUES (v_inv.laboratorio_id, v_relacion, 'invitacion');
  END IF;

  UPDATE labden.invitaciones SET estado = 'aceptada', relacion_id = v_relacion, aceptada_en = clock_timestamp()
   WHERE laboratorio_id = v_inv.laboratorio_id AND id = v_inv.id;

  -- En la misma transacción (GEN-122): si la bitácora falla, no se acepta.
  PERFORM labden.escribir_bitacora(v_inv.laboratorio_id, p_persona, 'normal', 'invitacion_aceptada', 'invitacion', v_inv.id, '{}');
  RETURN v_inv.laboratorio_id;
END $$;

GRANT EXECUTE ON FUNCTION labden.aceptar_invitacion(bytea, uuid) TO labden_auth;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
REVOKE TRIGGER ON labden.invitaciones FROM labden_funciones;

CREATE POLICY respaldo_lee ON labden.invitaciones FOR SELECT TO labden_respaldo USING (true);
GRANT SELECT ON labden.invitaciones TO labden_respaldo;

INSERT INTO labden.tipos_accion (codigo, reservado_a_base, claves_permitidas, descripcion) VALUES
  ('invitacion_aceptada', true, '{}', 'Una persona aceptó una invitación al laboratorio');
