-- 0005: permisos y roles (plan de P3, 6.4 y 7.2; GEN-012 a GEN-020, GEN-038, ACC-030, ACC-034, ACC-042 a ACC-047,
-- ACC-071, LAB-003, LAB-006, D-AUD-1, Q2, Q4, A3, A8). El catálogo de permisos y la plantilla de los 7 roles son datos de
-- instalación; los roles, sus permisos, quién tiene cada rol y el permiso protegido viven por laboratorio. La aplicación no
-- lee ni escribe ninguna de estas tablas: pregunta con `tiene_permiso` y `mis_permisos`, que calculan desde la sesión y
-- con el estado efectivo del factor. Ningún dato de ejemplo.

-- Tablas --------------------------------------------------------------------------------------------------------------
CREATE TABLE labden.permisos (
  codigo text PRIMARY KEY CHECK (codigo ~ '^[a-z][a-z0-9_]*$'),
  descripcion text NOT NULL,
  modulo text NOT NULL,
  -- GEN-038: dinero, datos personales y accesos se usan solo con el segundo factor pasado en esa sesión.
  exige_segundo_factor boolean NOT NULL,
  -- El permiso protegido (GEN-020) no se asigna a un rol: la llave de `roles_permisos` lo impide (ACC-043).
  asignable_a_rol boolean NOT NULL DEFAULT true,
  UNIQUE (codigo, asignable_a_rol)
);

CREATE TABLE labden.plantilla_roles (
  clave text PRIMARY KEY CHECK (clave ~ '^[a-z][a-z0-9_]*$'),
  nombre text NOT NULL,
  orden integer NOT NULL UNIQUE
);

CREATE TABLE labden.plantilla_roles_permisos (
  clave text NOT NULL REFERENCES labden.plantilla_roles (clave),
  permiso_codigo text NOT NULL,
  asignable boolean NOT NULL DEFAULT true CHECK (asignable),
  PRIMARY KEY (clave, permiso_codigo),
  FOREIGN KEY (permiso_codigo, asignable) REFERENCES labden.permisos (codigo, asignable_a_rol)
);

CREATE TABLE labden.roles (
  laboratorio_id uuid NOT NULL REFERENCES labden.laboratorios (id),
  id uuid NOT NULL DEFAULT uuidv7(),
  -- Sin UNIQUE sobre el nombre: la SPEC no lo pide.
  nombre text NOT NULL CHECK (btrim(nombre) <> ''),
  -- De qué rol de la plantilla nació; nulo si lo creó el laboratorio. Que el Administrador se identifique por su origen es
  -- D-ACC-26: decisión de David del 2026-12-12, aún sin anotar en la SPEC (la anota el PR de D-ACC-25 a D-ACC-27).
  clave_partida text REFERENCES labden.plantilla_roles (clave),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (laboratorio_id, id)
);
CREATE INDEX roles_clave_partida ON labden.roles (clave_partida);

CREATE TABLE labden.roles_permisos (
  laboratorio_id uuid NOT NULL,
  rol_id uuid NOT NULL,
  permiso_codigo text NOT NULL,
  asignable boolean NOT NULL DEFAULT true CHECK (asignable),
  PRIMARY KEY (laboratorio_id, rol_id, permiso_codigo),
  FOREIGN KEY (laboratorio_id, rol_id) REFERENCES labden.roles (laboratorio_id, id) ON DELETE CASCADE,
  -- ACC-043: ningún rol puede contener el permiso protegido (`asignable_a_rol = false` no tiene pareja aquí).
  FOREIGN KEY (permiso_codigo, asignable) REFERENCES labden.permisos (codigo, asignable_a_rol)
);
CREATE INDEX roles_permisos_permiso ON labden.roles_permisos (permiso_codigo, asignable);

CREATE TABLE labden.roles_personas (
  laboratorio_id uuid NOT NULL,
  relacion_id uuid NOT NULL,
  rol_id uuid NOT NULL,
  -- ACC-071: el portal nunca recibe un rol; la llave compuesta con el tipo lo impone.
  tipo text NOT NULL DEFAULT 'personal' CHECK (tipo = 'personal'),
  PRIMARY KEY (laboratorio_id, relacion_id, rol_id),
  FOREIGN KEY (laboratorio_id, relacion_id, tipo) REFERENCES labden.persona_laboratorio (laboratorio_id, id, tipo),
  FOREIGN KEY (laboratorio_id, rol_id) REFERENCES labden.roles (laboratorio_id, id) ON DELETE CASCADE
);
CREATE INDEX roles_personas_rol ON labden.roles_personas (laboratorio_id, rol_id);

CREATE TABLE labden.permiso_protegido (
  laboratorio_id uuid NOT NULL,
  relacion_id uuid NOT NULL,
  -- ACC-047: solo personal interno.
  tipo text NOT NULL DEFAULT 'personal' CHECK (tipo = 'personal'),
  otorgado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- El rescate agrega el suyo con ADM.
  origen text NOT NULL CHECK (origen IN ('invitacion', 'titular')),
  PRIMARY KEY (laboratorio_id, relacion_id),
  FOREIGN KEY (laboratorio_id, relacion_id, tipo) REFERENCES labden.persona_laboratorio (laboratorio_id, id, tipo)
);

REVOKE ALL ON labden.permisos, labden.plantilla_roles, labden.plantilla_roles_permisos, labden.roles, labden.roles_permisos,
  labden.roles_personas, labden.permiso_protegido FROM PUBLIC;

-- `permisos` y las dos de la plantilla son globales y cerradas (sin columna de laboratorio): sin seguridad por filas y sin
-- permisos para la aplicación. Las cuatro por laboratorio, con FORCE.
ALTER TABLE labden.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.roles FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.roles_permisos ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.roles_permisos FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.roles_personas ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.roles_personas FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.permiso_protegido ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.permiso_protegido FORCE ROW LEVEL SECURITY;

-- Permisos de `labden_funciones` y sus políticas -----------------------------------------------------------------------
GRANT CREATE ON SCHEMA labden TO labden_funciones;
GRANT TRIGGER ON labden.permiso_protegido, labden.persona_laboratorio TO labden_funciones;
GRANT SELECT ON labden.permisos, labden.plantilla_roles, labden.plantilla_roles_permisos TO labden_funciones;
GRANT SELECT, INSERT ON labden.roles, labden.roles_permisos, labden.roles_personas, labden.permiso_protegido TO labden_funciones;

CREATE POLICY funciones_lee ON labden.roles FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_crea ON labden.roles FOR INSERT TO labden_funciones WITH CHECK (true);
CREATE POLICY funciones_lee ON labden.roles_permisos FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_crea ON labden.roles_permisos FOR INSERT TO labden_funciones WITH CHECK (true);
CREATE POLICY funciones_lee ON labden.roles_personas FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_crea ON labden.roles_personas FOR INSERT TO labden_funciones WITH CHECK (true);
CREATE POLICY funciones_lee ON labden.permiso_protegido FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_crea ON labden.permiso_protegido FOR INSERT TO labden_funciones WITH CHECK (true);

-- Funciones y disparadores (dueña: labden_funciones) -------------------------------------------------------------------
SET LOCAL ROLE labden_funciones;

-- Interna: copia la plantilla en un laboratorio (GEN-013, LAB-003). La llama `crear_laboratorio` (0008).
CREATE FUNCTION labden.instanciar_roles_de_partida(p_laboratorio uuid) RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  WITH nuevos AS (
    INSERT INTO labden.roles (laboratorio_id, nombre, clave_partida)
    SELECT p_laboratorio, pr.nombre, pr.clave FROM labden.plantilla_roles pr ORDER BY pr.orden
    RETURNING id, clave_partida
  )
  INSERT INTO labden.roles_permisos (laboratorio_id, rol_id, permiso_codigo)
  SELECT p_laboratorio, n.id, prp.permiso_codigo
  FROM nuevos n JOIN labden.plantilla_roles_permisos prp ON prp.clave = n.clave_partida
$$;

-- Interna: el permiso protegido de la relación vale (ACC-034, ADR-0008 2.8). Con la marca de la cuenta, el otorgado antes
-- de ella no vale salvo que otro titular la haya levantado después en este laboratorio. La marca no quita el permiso: la
-- regla del último titular lo sigue contando.
CREATE FUNCTION labden.protegido_vigente(p_laboratorio uuid, p_relacion uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM labden.permiso_protegido pp
    JOIN labden.persona_laboratorio pl ON pl.laboratorio_id = pp.laboratorio_id AND pl.id = pp.relacion_id
    JOIN labden.cuentas c ON c.id = pl.persona_id
    WHERE pp.laboratorio_id = p_laboratorio AND pp.relacion_id = p_relacion
      AND (c.protegido_suspendido_en IS NULL
           OR pp.otorgado_en > c.protegido_suspendido_en
           OR EXISTS (SELECT 1 FROM labden.levantamientos_suspension ls
                       WHERE ls.laboratorio_id = p_laboratorio AND ls.relacion_id = p_relacion
                         AND ls.levantado_en > c.protegido_suspendido_en)))
$$;

-- Interna: los permisos de una relación personal activa, sin mirar el factor (lo mira quien la usa). Unión de sus roles
-- (ACC-042) más, si es titular con el protegido vigente, `administrar_accesos` (GEN-020) y `consultar_bitacora` (D-AUD-1).
-- `por_titular` dice si el permiso llegó por ser titular: así llegado, exige el segundo factor (D-P3-5). Un permiso que
-- llega por las dos vías sale dos veces, una por cada una. La usan `mis_permisos` y, para volver a comprobar a quien
-- invitó, `aceptar_invitacion` (0006).
CREATE FUNCTION labden.permisos_de_relacion(p_laboratorio uuid, p_relacion uuid)
RETURNS TABLE (codigo text, por_titular boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT rp.permiso_codigo, false
  FROM labden.persona_laboratorio pl
  JOIN labden.roles_personas rpe ON rpe.laboratorio_id = pl.laboratorio_id AND rpe.relacion_id = pl.id
  JOIN labden.roles_permisos rp ON rp.laboratorio_id = rpe.laboratorio_id AND rp.rol_id = rpe.rol_id
  WHERE pl.laboratorio_id = p_laboratorio AND pl.id = p_relacion AND pl.estado = 'activa' AND pl.tipo = 'personal'
  UNION
  SELECT t.codigo, true
  FROM labden.persona_laboratorio pl
  CROSS JOIN unnest(ARRAY['administrar_accesos', 'consultar_bitacora']) AS t(codigo)
  WHERE pl.laboratorio_id = p_laboratorio AND pl.id = p_relacion AND pl.estado = 'activa' AND pl.tipo = 'personal'
    AND labden.protegido_vigente(p_laboratorio, p_relacion)
$$;

-- Los permisos efectivos de la sesión (ACC-042, GEN-012): solo modo normal y relación personal activa en el laboratorio
-- de la sesión; el operador no tiene permisos de laboratorio (GEN-011). Un permiso que exige el segundo factor, o el
-- protegido, solo vale con el factor pasado en esta sesión según el estado efectivo (A8, ACC-030, GEN-038). Lo que llega
-- por ser titular, también: el titular lee la bitácora solo con el factor pasado; quien la trae por su rol (el
-- Administrador) la lee como cualquier permiso que no lo exige (D-P3-5, David 2026-12-12).
CREATE FUNCTION labden.mis_permisos() RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT DISTINCT p.codigo
  FROM labden.sesion_vigente() v
  JOIN labden.persona_laboratorio pl ON pl.laboratorio_id = v.laboratorio_id AND pl.persona_id = v.persona_id
  CROSS JOIN LATERAL labden.permisos_de_relacion(pl.laboratorio_id, pl.id) AS p
  JOIN labden.permisos k ON k.codigo = p.codigo
  WHERE v.modo = 'normal'
    AND (v.estado_efectivo = 'pasado' OR NOT (k.exige_segundo_factor OR NOT k.asignable_a_rol OR p.por_titular))
  ORDER BY 1
$$;

-- GEN-014: un código desconocido responde `false`.
CREATE FUNCTION labden.tiene_permiso(p_codigo text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM labden.mis_permisos() AS m(codigo) WHERE m.codigo = p_codigo)
$$;

-- Último titular (GEN-020, ACC-047): un laboratorio que ya tuvo titular no se queda sin ninguno con relación activa, ni al
-- quitar el permiso ni al suspender o dar de baja. Bajo un bloqueo por laboratorio, para que dos transacciones a la vez no
-- quiten a los dos últimos. El laboratorio recién creado no tiene titular hasta que el dueño acepta (LAB-006): suspender a
-- quien no es titular no cuenta.
CREATE FUNCTION labden.ultimo_titular_validar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_laboratorio uuid;
BEGIN
  IF TG_TABLE_NAME = 'persona_laboratorio' THEN
    IF OLD.estado <> 'activa' OR NEW.estado = 'activa' THEN
      RETURN NULL;
    END IF;
    v_laboratorio := NEW.laboratorio_id;
  ELSE
    v_laboratorio := OLD.laboratorio_id;
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('labden.titulares'), pg_catalog.hashtext(v_laboratorio::text));
  -- Después del bloqueo: cada consulta de esta función ve lo que otras transacciones confirmaron mientras esperaba.
  IF TG_TABLE_NAME = 'persona_laboratorio' THEN
    IF NOT EXISTS (SELECT 1 FROM labden.permiso_protegido pp
                    WHERE pp.laboratorio_id = v_laboratorio AND pp.relacion_id = NEW.id) THEN
      RETURN NULL;
    END IF;
  END IF;
  -- La cuenta de abajo necesita ver lo que otras transacciones confirmaron mientras esta esperaba el bloqueo: eso solo
  -- pasa en READ COMMITTED. Con un aislamiento mayor la instantánea sería la vieja y dos quitas a la vez pasarían.
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'quitar o suspender titulares exige READ COMMITTED' USING ERRCODE = '25001';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM labden.permiso_protegido pp
                 JOIN labden.persona_laboratorio pl ON pl.laboratorio_id = pp.laboratorio_id AND pl.id = pp.relacion_id
                 WHERE pp.laboratorio_id = v_laboratorio AND pl.estado = 'activa') THEN
    RAISE EXCEPTION 'el laboratorio se quedaría sin titular del permiso protegido' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER permiso_protegido_ultimo_titular AFTER DELETE ON labden.permiso_protegido
  FOR EACH ROW EXECUTE FUNCTION labden.ultimo_titular_validar();
CREATE TRIGGER persona_laboratorio_ultimo_titular AFTER UPDATE OF estado ON labden.persona_laboratorio
  FOR EACH ROW EXECUTE FUNCTION labden.ultimo_titular_validar();

-- La política de lectura de la bitácora llama a `tiene_permiso`: quien migra necesita poder ejecutarla (sin sesión
-- devuelve `false`: no le da datos a `labden_dueno`).
GRANT EXECUTE ON FUNCTION labden.tiene_permiso(text) TO labden_dueno;
GRANT EXECUTE ON FUNCTION labden.tiene_permiso(text), labden.mis_permisos() TO labden_app;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
REVOKE TRIGGER ON labden.permiso_protegido, labden.persona_laboratorio FROM labden_funciones;

-- Políticas del respaldo y de la bitácora ------------------------------------------------------------------------------
CREATE POLICY respaldo_lee ON labden.roles FOR SELECT TO labden_respaldo USING (true);
CREATE POLICY respaldo_lee ON labden.roles_permisos FOR SELECT TO labden_respaldo USING (true);
CREATE POLICY respaldo_lee ON labden.roles_personas FOR SELECT TO labden_respaldo USING (true);
CREATE POLICY respaldo_lee ON labden.permiso_protegido FOR SELECT TO labden_respaldo USING (true);
GRANT SELECT ON labden.permisos, labden.plantilla_roles, labden.plantilla_roles_permisos, labden.roles, labden.roles_permisos,
  labden.roles_personas, labden.permiso_protegido TO labden_respaldo;

-- Q2 (AUD-030, D-AUD-1, D-P3-3): la bitácora se lee con «consultar la bitácora», solo la del laboratorio de la sesión y
-- nunca en acompañamiento (`tiene_permiso` exige modo normal). Sin el identificador global del autor (GEN-006): la
-- aplicación ve la relación, no la cuenta.
CREATE POLICY app_lee ON labden.bitacora FOR SELECT TO labden_app
  USING (laboratorio_id = (SELECT labden.laboratorio_actual()) AND (SELECT labden.tiene_permiso('consultar_bitacora')));
GRANT SELECT (laboratorio_id, id, creada_en, autor_relacion_id, es_operador, modo, accion, sobre_tipo, sobre_id, detalle)
  ON labden.bitacora TO labden_app;

-- Catálogo de partida (ACC-044; los permisos de otros módulos los agrega cada módulo en su migración) ------------------
INSERT INTO labden.permisos (codigo, descripcion, modulo, exige_segundo_factor, asignable_a_rol) VALUES
  ('configurar_laboratorio', 'Configurar los datos del laboratorio', 'laboratorio', false, true),
  -- GEN-009, ACC-060: dar acceso no está aquí, es del permiso protegido (prevalece la SPEC, David 2026-12-12).
  ('gestionar_equipo', 'Gestionar el equipo: ver la lista del personal y editar sus datos de trabajo que no dan acceso',
   'acceso', false, true),
  ('gestionar_clientes_portal', 'Gestionar a los clientes del laboratorio en el portal', 'acceso', false, true),
  ('consultar_bitacora', 'Consultar la bitácora del laboratorio', 'auditoria', false, true),
  -- GEN-020: el permiso protegido; no se asigna a un rol y exige el segundo factor (GEN-038).
  ('administrar_accesos', 'Administrar los accesos del laboratorio (permiso protegido)', 'acceso', true, false);

-- Plantilla de los 7 roles (GEN-013). Producción, Ver finanzas y Contabilidad nacen sin permisos: los trae el módulo que
-- los define (LAB-003).
INSERT INTO labden.plantilla_roles (clave, nombre, orden) VALUES
  ('administrador', 'Administrador', 1),
  ('gerente', 'Gerente', 2),
  ('produccion', 'Producción', 3),
  ('ver_finanzas', 'Ver finanzas', 4),
  ('recepcion', 'Recepción', 5),
  ('recepcion_aprobacion', 'Recepción y aprobación', 6),
  ('contabilidad', 'Contabilidad', 7);

-- Q4: cada fila con su fuente. Lo que no se pueda citar nace sin permiso.
INSERT INTO labden.plantilla_roles_permisos (clave, permiso_codigo) VALUES
  -- Administrador, todo lo asignable: fila `lab_admin` («todas») de la tabla 7.2.1 del minado de Web-LABDEN y ACC-044.
  ('administrador', 'configurar_laboratorio'),
  ('administrador', 'gestionar_equipo'),
  ('administrador', 'gestionar_clientes_portal'),
  -- Administrador, consultar la bitácora: D-AUD-1 (SPEC de AUD).
  ('administrador', 'consultar_bitacora'),
  -- Gerente, configurar el laboratorio: SPEC-LABORATORIO, líneas 44-45, y fila `manage_team` de 7.2.1.
  ('gerente', 'configurar_laboratorio'),
  -- Gerente, gestionar el equipo: `manage_team` («gestionar el equipo») y ACC-044.
  ('gerente', 'gestionar_equipo'),
  -- Gerente, gestionar el portal: `manage_team` («gestionar dentistas») y ACC-044.
  ('gerente', 'gestionar_clientes_portal'),
  -- Recepción: fila `recepcion` («gestionar dentistas») y ACC-044.
  ('recepcion', 'gestionar_clientes_portal'),
  -- Recepción y aprobación: D-ACC-4 (decidido por David) y ACC-044.
  ('recepcion_aprobacion', 'gestionar_clientes_portal');
