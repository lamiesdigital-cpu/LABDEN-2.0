-- Prueba de concepto del ADR-0002 (variante reforzada). NO es una migración: es un esquema mínimo, desechable, que
-- corre solo dentro de un contenedor local de PostgreSQL 18 creado y borrado por correr.sh. Sin datos reales.
--
-- Idea central: la base no confía en ningún valor que fije la cuenta de la aplicación. El único dato que la aplicación
-- entrega por transacción es el token opaco de la sesión (el que viaja en la cookie). La base guarda solo su hash, en
-- una tabla que la aplicación no puede leer ni escribir, y de ahí deriva persona, laboratorio y modo.

\set ON_ERROR_STOP on

-- Roles ---------------------------------------------------------------------------------------------------------------
CREATE ROLE labden_dueno NOLOGIN;                 -- dueño de las tablas; solo migraciones
CREATE ROLE labden_funciones NOLOGIN;             -- dueño de las funciones SECURITY DEFINER (cada una auditada)
CREATE ROLE labden_app LOGIN;                     -- la aplicación: sin hashes, sin escribir sesiones ni cuentas
CREATE ROLE labden_auth LOGIN;                    -- módulo de inicio de sesión: cuentas, credenciales, sesiones
CREATE ROLE labden_respaldo LOGIN;                -- respaldo lógico: lee todo, no escribe nada

CREATE SCHEMA labden AUTHORIZATION labden_dueno;
REVOKE ALL ON SCHEMA labden FROM PUBLIC;
GRANT USAGE ON SCHEMA labden TO labden_app, labden_auth, labden_respaldo, labden_funciones;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

SET ROLE labden_dueno;

-- Tablas globales (sin laboratorio_id) --------------------------------------------------------------------------------
CREATE TABLE labden.cuentas (
  id uuid PRIMARY KEY,
  correo text NOT NULL UNIQUE,
  nombre text NOT NULL
);
CREATE TABLE labden.credenciales (
  persona_id uuid PRIMARY KEY REFERENCES labden.cuentas(id),
  hash text NOT NULL                              -- Argon2id calculado en la API (ADR-0005); aquí, texto de ejemplo
);
CREATE TABLE labden.operadores (                  -- quién es operador de la plataforma; solo lo cambia el dueño
  persona_id uuid PRIMARY KEY REFERENCES labden.cuentas(id)
);
CREATE TABLE labden.laboratorios (
  id uuid PRIMARY KEY,
  nombre text NOT NULL,
  limite_sesion interval                          -- GEN-037: el laboratorio puede endurecer el límite; nulo = no
);
CREATE TABLE labden.sesiones (
  token_hash bytea PRIMARY KEY,                   -- sha256 del token; el token nunca se guarda
  persona_id uuid NOT NULL REFERENCES labden.cuentas(id),
  laboratorio_id uuid REFERENCES labden.laboratorios(id),   -- nulo hasta elegir laboratorio
  modo text NOT NULL DEFAULT 'normal' CHECK (modo IN ('normal', 'acompanamiento')),
  modo_vence timestamptz,                         -- solo en acompañamiento (15 min, GEN-110)
  autenticada_en timestamptz NOT NULL DEFAULT now(),  -- autenticación original; el límite absoluto cuenta desde aquí
  ultimo_uso timestamptz NOT NULL DEFAULT now(),  -- inactividad (30 min, ADR-0005); lo mueve tocar_sesion()
  retirada_en timestamptz,                        -- identificador retirado al renovarse (GEN-042)
  vence timestamptz NOT NULL                      -- límite absoluto; la base lo recorta (12 h o el del laboratorio)
);
-- Rastro de solo agregar de toda sesión creada: la única detección si se compromete labden_auth, que no lo puede
-- leer, cambiar ni borrar.
CREATE TABLE labden.registro_sesiones (
  persona_id uuid NOT NULL,
  laboratorio_id uuid,
  modo text NOT NULL,
  creada_en timestamptz NOT NULL DEFAULT statement_timestamp()
);

-- Tablas de laboratorio -----------------------------------------------------------------------------------------------
CREATE TABLE labden.persona_laboratorio (
  laboratorio_id uuid NOT NULL REFERENCES labden.laboratorios(id),
  persona_id uuid NOT NULL REFERENCES labden.cuentas(id),
  activa boolean NOT NULL DEFAULT true,
  PRIMARY KEY (laboratorio_id, persona_id)
);
CREATE TABLE labden.invitaciones (
  laboratorio_id uuid NOT NULL REFERENCES labden.laboratorios(id),
  token_hash bytea PRIMARY KEY,
  correo text NOT NULL,                           -- la invitación es personal (GEN-031)
  vence timestamptz NOT NULL,
  usada boolean NOT NULL DEFAULT false
);
CREATE TABLE labden.ordenes (
  laboratorio_id uuid NOT NULL REFERENCES labden.laboratorios(id),
  id uuid NOT NULL,
  folio text NOT NULL,
  descripcion text NOT NULL,
  PRIMARY KEY (laboratorio_id, id),
  UNIQUE (laboratorio_id, folio)                  -- toda unicidad incluye laboratorio_id
);
CREATE TABLE labden.pagos (
  laboratorio_id uuid NOT NULL,
  id uuid NOT NULL,
  orden_id uuid NOT NULL,
  importe numeric(12, 2) NOT NULL,
  PRIMARY KEY (laboratorio_id, id),
  FOREIGN KEY (laboratorio_id, orden_id) REFERENCES labden.ordenes(laboratorio_id, id)  -- llave compuesta
);
CREATE TABLE labden.bitacora (
  laboratorio_id uuid NOT NULL REFERENCES labden.laboratorios(id),
  persona_id uuid NOT NULL,
  accion text NOT NULL,
  en timestamptz NOT NULL DEFAULT now()
);

-- Funciones (dueño: labden_funciones) ---------------------------------------------------------------------------------
RESET ROLE;
GRANT SELECT ON labden.sesiones, labden.operadores, labden.cuentas, labden.laboratorios,
  labden.persona_laboratorio, labden.invitaciones TO labden_funciones;
GRANT INSERT ON labden.laboratorios, labden.persona_laboratorio, labden.bitacora TO labden_funciones;
GRANT UPDATE (usada) ON labden.invitaciones TO labden_funciones;
GRANT UPDATE (ultimo_uso) ON labden.sesiones TO labden_funciones;
GRANT INSERT ON labden.registro_sesiones TO labden_funciones;
GRANT CREATE ON SCHEMA labden TO labden_funciones;   -- solo mientras se crean las funciones
SET ROLE labden_funciones;

-- Ventana de gracia de un identificador retirado (ADR-0005). *Propuesta:* 30 segundos; se ajusta al implementar.
CREATE FUNCTION labden.gracia_retiro() RETURNS interval
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp AS $$ SELECT interval '30 seconds' $$;

-- Lee la sesión de la transacción a partir del token. Sin token, token falso o sesión vencida: no devuelve nada.
CREATE FUNCTION labden.sesion_actual()
RETURNS TABLE (persona_id uuid, laboratorio_id uuid, modo text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT s.persona_id, s.laboratorio_id, s.modo
  FROM labden.sesiones s
  WHERE s.token_hash = sha256(convert_to(nullif(current_setting('app.sesion', true), ''), 'UTF8'))
    AND s.vence > statement_timestamp()              -- hora de cada sentencia, no del inicio de la transacción
    AND s.ultimo_uso > statement_timestamp() - interval '30 minutes'                       -- inactividad
    AND (s.retirada_en IS NULL OR s.retirada_en > statement_timestamp() - labden.gracia_retiro())  -- retiro
    AND (
      -- C2: la pertenencia se vuelve a comprobar en cada consulta; una baja corta el acceso al instante.
      (s.modo = 'normal' AND (s.laboratorio_id IS NULL OR EXISTS (
         SELECT 1 FROM labden.persona_laboratorio pl
         WHERE pl.persona_id = s.persona_id AND pl.laboratorio_id = s.laboratorio_id AND pl.activa)))
      OR (s.modo = 'acompanamiento' AND s.modo_vence > statement_timestamp()
          AND EXISTS (SELECT 1 FROM labden.operadores o WHERE o.persona_id = s.persona_id))
    )
$$;

CREATE FUNCTION labden.laboratorio_actual() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT laboratorio_id FROM labden.sesion_actual()
$$;

CREATE FUNCTION labden.modo_actual() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT modo FROM labden.sesion_actual()
$$;

-- Marca el uso de la sesión de la transacción (inactividad). La llama la aplicación en cada petición, así que
-- labden_auth no está en el camino de cada petición. Solo mueve ultimo_uso de la propia sesión válida.
CREATE FUNCTION labden.tocar_sesion() RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  UPDATE labden.sesiones SET ultimo_uso = statement_timestamp()
  WHERE token_hash = sha256(convert_to(nullif(current_setting('app.sesion', true), ''), 'UTF8'))
    AND EXISTS (SELECT 1 FROM labden.sesion_actual())
$$;

-- B3: lista los laboratorios de la persona de la sesión. No recibe a la persona como dato.
CREATE FUNCTION labden.mis_laboratorios()
RETURNS TABLE (laboratorio_id uuid, nombre text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT l.id, l.nombre
  FROM labden.sesion_actual() s
  JOIN labden.persona_laboratorio pl ON pl.persona_id = s.persona_id AND pl.activa
  JOIN labden.laboratorios l ON l.id = pl.laboratorio_id
$$;

-- Operación del operador (GEN-008): solo si la sesión es de un operador en modo normal (C7: ninguna función escribe
-- en acompañamiento); deja bitácora.
CREATE FUNCTION labden.crear_laboratorio(p_id uuid, p_nombre text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_persona uuid;
BEGIN
  SELECT s.persona_id INTO v_persona FROM labden.sesion_actual() s
  WHERE s.modo = 'normal' AND s.persona_id IN (SELECT o.persona_id FROM labden.operadores o);
  IF v_persona IS NULL THEN
    RAISE EXCEPTION 'operación reservada al operador' USING ERRCODE = '42501';
  END IF;
  INSERT INTO labden.laboratorios (id, nombre) VALUES (p_id, p_nombre);
  INSERT INTO labden.bitacora (laboratorio_id, persona_id, accion) VALUES (p_id, v_persona, 'crear_laboratorio');
END $$;

-- GEN-031: aceptar una invitación. La ejecuta solo el módulo de inicio de sesión. Es personal (el correo debe ser el de
-- la persona) y un operador no la puede aceptar (GEN-011: el operador no pertenece a ningún laboratorio).
CREATE FUNCTION labden.aceptar_invitacion(p_token text, p_persona uuid) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_lab uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM labden.operadores WHERE persona_id = p_persona) THEN
    RAISE EXCEPTION 'invitación inválida' USING ERRCODE = '42501';
  END IF;
  UPDATE labden.invitaciones i SET usada = true
  WHERE i.token_hash = sha256(convert_to(p_token, 'UTF8')) AND NOT i.usada AND i.vence > statement_timestamp()
    AND lower(i.correo) = (SELECT lower(c.correo) FROM labden.cuentas c WHERE c.id = p_persona)
  RETURNING i.laboratorio_id INTO v_lab;
  IF v_lab IS NULL THEN
    RAISE EXCEPTION 'invitación inválida' USING ERRCODE = '42501';
  END IF;
  INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id) VALUES (v_lab, p_persona);
  RETURN v_lab;
END $$;

-- Disparador de sesiones: la base exige que el laboratorio de una sesión sea uno de la persona (modo normal) o que la
-- persona sea operador (acompañamiento, un solo laboratorio, con vencimiento). Protege incluso de un error del
-- módulo de inicio de sesión.
CREATE FUNCTION labden.validar_sesion() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  -- C3 y GEN-006: una sesión nunca cambia de persona, de modo ni de laboratorio; elegir laboratorio abre una sesión
  -- nueva (otro token). Solo se pueden mover sus vencimientos (renovar).
  IF TG_OP = 'UPDATE' AND (NEW.token_hash <> OLD.token_hash OR NEW.persona_id <> OLD.persona_id
       OR NEW.modo <> OLD.modo OR NEW.laboratorio_id IS DISTINCT FROM OLD.laboratorio_id
       OR NEW.autenticada_en <> OLD.autenticada_en
       OR (OLD.retirada_en IS NOT NULL AND NEW.retirada_en IS DISTINCT FROM OLD.retirada_en)
       OR NEW.vence > OLD.vence) THEN
    RAISE EXCEPTION 'una sesión no cambia de persona, modo, laboratorio ni origen, no se des-retira ni se alarga'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.autenticada_en > statement_timestamp() THEN
    RAISE EXCEPTION 'autenticación en el futuro' USING ERRCODE = '42501';
  END IF;
  -- GEN-037: la base recorta el límite absoluto a 12 h desde la autenticación original, o al del laboratorio si lo
  -- endureció.
  NEW.vence := least(NEW.vence, NEW.autenticada_en + interval '12 hours',
                     NEW.autenticada_en + (SELECT l.limite_sesion FROM labden.laboratorios l WHERE l.id = NEW.laboratorio_id));
  IF NEW.laboratorio_id IS NULL THEN
    IF NEW.modo <> 'normal' THEN RAISE EXCEPTION 'acompañamiento sin laboratorio' USING ERRCODE = '42501'; END IF;
    RETURN NEW;
  END IF;
  IF NEW.modo = 'normal' THEN
    IF NOT EXISTS (SELECT 1 FROM labden.persona_laboratorio
                   WHERE persona_id = NEW.persona_id AND laboratorio_id = NEW.laboratorio_id AND activa) THEN
      RAISE EXCEPTION 'la persona no pertenece a ese laboratorio' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM labden.operadores WHERE persona_id = NEW.persona_id)
       OR NEW.modo_vence IS NULL OR NEW.modo_vence > statement_timestamp() + interval '15 minutes'
       OR NEW.modo_vence > NEW.vence THEN
      RAISE EXCEPTION 'acompañamiento no permitido' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- El inicio y cada renovación del acompañamiento quedan en la bitácora del laboratorio por la propia base (GEN-110);
-- si no se puede escribir, la sesión no se crea.
CREATE FUNCTION labden.registrar_acompanamiento() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_accion text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO labden.registro_sesiones (persona_id, laboratorio_id, modo)
    VALUES (NEW.persona_id, NEW.laboratorio_id, NEW.modo);
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.modo = 'acompanamiento' AND OLD.retirada_en IS NULL THEN v_accion := 'fin de acompañamiento'; END IF;
  ELSIF NEW.modo = 'acompanamiento' THEN
    v_accion := CASE
      WHEN TG_OP = 'INSERT' THEN 'inicio de acompañamiento'
      WHEN NEW.retirada_en IS NOT NULL AND OLD.retirada_en IS NULL THEN 'fin de acompañamiento'
      WHEN NEW.modo_vence IS DISTINCT FROM OLD.modo_vence THEN 'renovación de acompañamiento'
    END;                                          -- mover ultimo_uso o recortar vence no escribe nada
  END IF;
  IF v_accion IS NOT NULL THEN
    INSERT INTO labden.bitacora (laboratorio_id, persona_id, accion)
    VALUES (coalesce(NEW.laboratorio_id, OLD.laboratorio_id), coalesce(NEW.persona_id, OLD.persona_id), v_accion);
  END IF;
  RETURN NULL;
END $$;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
GRANT EXECUTE ON FUNCTION labden.sesion_actual(), labden.laboratorio_actual(), labden.modo_actual(),
  labden.mis_laboratorios(), labden.crear_laboratorio(uuid, text), labden.tocar_sesion() TO labden_app;
GRANT EXECUTE ON FUNCTION labden.aceptar_invitacion(text, uuid) TO labden_auth;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;

CREATE TRIGGER sesiones_validar BEFORE INSERT OR UPDATE ON labden.sesiones
  FOR EACH ROW EXECUTE FUNCTION labden.validar_sesion();
CREATE TRIGGER sesiones_bitacora AFTER INSERT OR UPDATE OR DELETE ON labden.sesiones
  FOR EACH ROW EXECUTE FUNCTION labden.registrar_acompanamiento();
-- Las funciones nuevas de labden_funciones no nacen ejecutables por todos.
ALTER DEFAULT PRIVILEGES FOR ROLE labden_funciones REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- Seguridad por filas -------------------------------------------------------------------------------------------------
SET ROLE labden_dueno;
ALTER TABLE labden.cuentas ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.cuentas FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.laboratorios ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.laboratorios FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.persona_laboratorio ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.persona_laboratorio FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.invitaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.invitaciones FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.ordenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.ordenes FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.pagos ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.pagos FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.bitacora ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.bitacora FORCE ROW LEVEL SECURITY;

-- Lectura de la aplicación: solo su laboratorio, en cualquier modo. Escritura: solo su laboratorio y en modo normal
-- (el acompañamiento es de solo lectura por la base, GEN-110).
CREATE POLICY app_lee ON labden.ordenes FOR SELECT TO labden_app
  USING (laboratorio_id = (SELECT labden.laboratorio_actual()));
CREATE POLICY app_crea ON labden.ordenes FOR INSERT TO labden_app
  WITH CHECK (laboratorio_id = (SELECT labden.laboratorio_actual()) AND (SELECT labden.modo_actual()) = 'normal');
CREATE POLICY app_cambia ON labden.ordenes FOR UPDATE TO labden_app
  USING (laboratorio_id = (SELECT labden.laboratorio_actual()) AND (SELECT labden.modo_actual()) = 'normal')
  WITH CHECK (laboratorio_id = (SELECT labden.laboratorio_actual()));
CREATE POLICY app_borra ON labden.ordenes FOR DELETE TO labden_app
  USING (laboratorio_id = (SELECT labden.laboratorio_actual()) AND (SELECT labden.modo_actual()) = 'normal');

CREATE POLICY app_lee ON labden.pagos FOR SELECT TO labden_app
  USING (laboratorio_id = (SELECT labden.laboratorio_actual()));
CREATE POLICY app_crea ON labden.pagos FOR INSERT TO labden_app
  WITH CHECK (laboratorio_id = (SELECT labden.laboratorio_actual()) AND (SELECT labden.modo_actual()) = 'normal');

-- La bitácora acepta registros también en acompañamiento (cada consulta del operador queda escrita). Nunca se cambia
-- ni se borra: no hay permiso de UPDATE ni DELETE.
CREATE POLICY app_lee ON labden.bitacora FOR SELECT TO labden_app
  USING (laboratorio_id = (SELECT labden.laboratorio_actual()));
CREATE POLICY app_registra ON labden.bitacora FOR INSERT TO labden_app
  WITH CHECK (laboratorio_id = (SELECT labden.laboratorio_actual())
              AND persona_id = (SELECT persona_id FROM labden.sesion_actual()));

CREATE POLICY app_lee ON labden.persona_laboratorio FOR SELECT TO labden_app
  USING (laboratorio_id = (SELECT labden.laboratorio_actual()));
CREATE POLICY app_lee ON labden.laboratorios FOR SELECT TO labden_app
  USING (id = (SELECT labden.laboratorio_actual()));
-- Cuentas: la aplicación solo ve a las personas de su laboratorio (y solo id y nombre, por GRANT de columnas).
CREATE POLICY app_lee ON labden.cuentas FOR SELECT TO labden_app
  USING (id IN (SELECT persona_id FROM labden.persona_laboratorio));
-- El módulo de inicio de sesión ve y escribe todas las cuentas (busca por correo antes de tener laboratorio).
CREATE POLICY auth_todo ON labden.cuentas TO labden_auth USING (true) WITH CHECK (true);

-- Dueño de las funciones: solo lo que cada función necesita.
CREATE POLICY funciones_lee ON labden.persona_laboratorio FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_crea ON labden.persona_laboratorio FOR INSERT TO labden_funciones WITH CHECK (true);
CREATE POLICY funciones_lee ON labden.laboratorios FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_crea ON labden.laboratorios FOR INSERT TO labden_funciones WITH CHECK (true);
CREATE POLICY funciones_lee ON labden.cuentas FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_lee ON labden.invitaciones FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_usa ON labden.invitaciones FOR UPDATE TO labden_funciones USING (true) WITH CHECK (true);
CREATE POLICY funciones_registra ON labden.bitacora FOR INSERT TO labden_funciones WITH CHECK (true);

-- Respaldo: lee todo, explícito tabla por tabla (no BYPASSRLS). No tiene permisos de escritura.
CREATE POLICY respaldo_lee ON labden.cuentas FOR SELECT TO labden_respaldo USING (true);
CREATE POLICY respaldo_lee ON labden.laboratorios FOR SELECT TO labden_respaldo USING (true);
CREATE POLICY respaldo_lee ON labden.persona_laboratorio FOR SELECT TO labden_respaldo USING (true);
CREATE POLICY respaldo_lee ON labden.invitaciones FOR SELECT TO labden_respaldo USING (true);
CREATE POLICY respaldo_lee ON labden.ordenes FOR SELECT TO labden_respaldo USING (true);
CREATE POLICY respaldo_lee ON labden.pagos FOR SELECT TO labden_respaldo USING (true);
CREATE POLICY respaldo_lee ON labden.bitacora FOR SELECT TO labden_respaldo USING (true);
RESET ROLE;

-- Permisos ------------------------------------------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA labden FROM PUBLIC;
-- Aplicación: datos de laboratorio, y de cuentas solo id y nombre. Nada de credenciales, sesiones ni operadores.
GRANT SELECT, INSERT, UPDATE, DELETE ON labden.ordenes TO labden_app;
GRANT SELECT, INSERT ON labden.pagos TO labden_app;
GRANT SELECT, INSERT (laboratorio_id, persona_id, accion) ON labden.bitacora TO labden_app;   -- la hora la pone la base
GRANT SELECT ON labden.persona_laboratorio, labden.laboratorios TO labden_app;
GRANT SELECT (id, nombre) ON labden.cuentas TO labden_app;
-- Módulo de inicio de sesión (B2): cuentas, credenciales y sesiones. Nada de datos de laboratorio.
GRANT SELECT, INSERT, UPDATE ON labden.cuentas, labden.credenciales TO labden_auth;
GRANT SELECT, INSERT, UPDATE, DELETE ON labden.sesiones TO labden_auth;
-- Respaldo: solo lectura de todo.
GRANT SELECT ON ALL TABLES IN SCHEMA labden TO labden_respaldo;
-- Nadie crea objetos ni tablas temporales con las cuentas de servicio (GEN-103).
REVOKE TEMPORARY ON DATABASE reforzado FROM PUBLIC;
-- C6: una transacción no puede quedarse abierta para estirar una sesión o un acompañamiento.
ALTER ROLE labden_app SET transaction_timeout = '30s';
ALTER ROLE labden_app SET idle_in_transaction_session_timeout = '10s';
