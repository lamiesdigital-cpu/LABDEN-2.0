-- 0002: factores, enlaces y las tablas de P5 y P6 (plan de P3, 6.2; ADR-0008 secciones 2.1, 4 y 11; GEN-036).
-- Globales (sin `laboratorio_id`), sin seguridad por filas y cerradas para la aplicación: ADR-0002 las nombra en su
-- lista cerrada de tablas globales. Las cuatro de P5 y P6 (`intentos`, `retos_webauthn`, `codigos_respaldo`,
-- `concesiones_alta`) nacen **sin ningún privilegio** para `labden_app` ni `labden_auth`: P5 y P6 los abren con su
-- migración y su prueba (T8; ausencia no es permiso).

CREATE TABLE labden.factores_totp (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  cuenta_id uuid NOT NULL REFERENCES labden.cuentas (id),
  secreto_cifrado bytea NOT NULL,
  version_llave smallint NOT NULL,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  confirmado_en timestamptz,
  ultimo_paso bigint
);
CREATE INDEX factores_totp_cuenta ON labden.factores_totp (cuenta_id);

CREATE TABLE labden.llaves_acceso (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  cuenta_id uuid NOT NULL REFERENCES labden.cuentas (id),
  credencial_id bytea NOT NULL UNIQUE,
  llave_publica bytea NOT NULL,
  contador bigint NOT NULL DEFAULT 0 CHECK (contador >= 0),
  transportes text[],
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- ADR-0008 sección 11 no la lista y la sección 2.1 la necesita: «tener factor» es tener uno confirmado (D-P3-2).
  confirmado_en timestamptz
);
CREATE INDEX llaves_acceso_cuenta ON labden.llaves_acceso (cuenta_id);

CREATE TABLE labden.enlaces (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  hash bytea NOT NULL UNIQUE CHECK (length(hash) = 32),
  tipo text NOT NULL CHECK (tipo IN ('recuperacion', 'acc033_primero', 'acc033', 'primera_alta')),
  cuenta_id uuid NOT NULL REFERENCES labden.cuentas (id),
  cadena_id uuid,
  vence timestamptz NOT NULL,
  usado_en timestamptz,
  -- La hora la pone la base: `labden_auth` no la escribe, así que no puede mover el origen del tope de 15 minutos.
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT enlaces_cadena CHECK (tipo IN ('recuperacion', 'acc033_primero') OR cadena_id IS NOT NULL),
  CONSTRAINT enlaces_primero_usado_con_cadena CHECK (tipo <> 'acc033_primero' OR usado_en IS NULL OR cadena_id IS NOT NULL),
  -- GEN-036: vale para todo tipo de enlace de esta tabla (ADR-0008 sección 4). Las invitaciones no van aquí.
  CONSTRAINT enlaces_quince_minutos CHECK (vence <= creado_en + interval '15 minutes')
);
CREATE INDEX enlaces_cuenta_tipo ON labden.enlaces (cuenta_id, tipo);

CREATE TABLE labden.intentos (
  accion text NOT NULL,
  tipo_clave text NOT NULL CHECK (tipo_clave IN ('identificador', 'origen', 'sesion')),
  clave_hash bytea NOT NULL,
  fallos integer NOT NULL DEFAULT 0,
  espera_hasta timestamptz,
  vence timestamptz NOT NULL,
  PRIMARY KEY (accion, tipo_clave, clave_hash)
);
CREATE INDEX intentos_vence ON labden.intentos (vence);

-- `sesion_token_hash` apunta a `sesiones` (ON DELETE CASCADE); la llave foránea se agrega en 0003, cuando nace `sesiones`.
CREATE TABLE labden.retos_webauthn (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  reto_hash bytea NOT NULL UNIQUE,
  sesion_token_hash bytea NOT NULL,
  proposito text NOT NULL,
  vence timestamptz NOT NULL,
  usado_en timestamptz
);

CREATE TABLE labden.codigos_respaldo (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  cuenta_id uuid NOT NULL REFERENCES labden.cuentas (id),
  hash bytea NOT NULL,
  usado_en timestamptz,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX codigos_respaldo_cuenta ON labden.codigos_respaldo (cuenta_id);

CREATE TABLE labden.concesiones_alta (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  cuenta_id uuid NOT NULL REFERENCES labden.cuentas (id),
  cadena_id uuid NOT NULL,
  vence timestamptz NOT NULL,
  usada_en timestamptz,
  creada_en timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX concesiones_alta_cuenta_cadena ON labden.concesiones_alta (cuenta_id, cadena_id);

REVOKE ALL ON labden.factores_totp, labden.llaves_acceso, labden.enlaces, labden.intentos, labden.retos_webauthn,
  labden.codigos_respaldo, labden.concesiones_alta FROM PUBLIC;
GRANT TRIGGER ON labden.llaves_acceso, labden.enlaces TO labden_funciones;

-- Funciones y disparadores --------------------------------------------------------------------------------------------
GRANT CREATE ON SCHEMA labden TO labden_funciones;
GRANT SELECT ON labden.factores_totp, labden.llaves_acceso TO labden_funciones;

SET LOCAL ROLE labden_funciones;

-- «Tener factor» (ADR-0008 sección 2): al menos un TOTP confirmado o una llave de acceso confirmada. Los códigos de
-- respaldo solos no cuentan. Interna: la usan los disparadores de `sesiones` y las funciones de P3b y P6.
CREATE FUNCTION labden.tiene_factor(p_persona uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM labden.factores_totp WHERE cuenta_id = p_persona AND confirmado_en IS NOT NULL)
      OR EXISTS (SELECT 1 FROM labden.llaves_acceso WHERE cuenta_id = p_persona AND confirmado_en IS NOT NULL)
$$;

-- Q23: el contador de una llave nunca baja, y su identidad no cambia jamás.
CREATE FUNCTION labden.llaves_acceso_validar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.credencial_id IS DISTINCT FROM OLD.credencial_id OR NEW.llave_publica IS DISTINCT FROM OLD.llave_publica
     OR NEW.cuenta_id IS DISTINCT FROM OLD.cuenta_id OR NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'la identidad de una llave de acceso no cambia' USING ERRCODE = '23514';
  END IF;
  IF NEW.contador < OLD.contador THEN
    RAISE EXCEPTION 'el contador de una llave de acceso nunca baja' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER llaves_acceso_validar BEFORE UPDATE ON labden.llaves_acceso
  FOR EACH ROW EXECUTE FUNCTION labden.llaves_acceso_validar();

-- Q17: uso único. Una vez puesto, `usado_en` no vuelve a nulo ni cambia, y la cadena, una vez fijada, tampoco.
CREATE FUNCTION labden.enlaces_validar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF OLD.usado_en IS NOT NULL AND NEW.usado_en IS DISTINCT FROM OLD.usado_en THEN
    RAISE EXCEPTION 'un enlace usado no se vuelve a usar ni cambia su hora' USING ERRCODE = '23514';
  END IF;
  IF OLD.cadena_id IS NOT NULL AND NEW.cadena_id IS DISTINCT FROM OLD.cadena_id THEN
    RAISE EXCEPTION 'la cadena de un enlace no cambia una vez fijada' USING ERRCODE = '23514';
  END IF;
  IF NEW.hash IS DISTINCT FROM OLD.hash OR NEW.tipo IS DISTINCT FROM OLD.tipo OR NEW.cuenta_id IS DISTINCT FROM OLD.cuenta_id
     OR NEW.vence IS DISTINCT FROM OLD.vence OR NEW.creado_en IS DISTINCT FROM OLD.creado_en THEN
    RAISE EXCEPTION 'un enlace solo cambia al usarse' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER enlaces_validar BEFORE UPDATE ON labden.enlaces
  FOR EACH ROW EXECUTE FUNCTION labden.enlaces_validar();

-- Explícito en la migración: no depende de los privilegios por defecto que pone `instalar` (AGENTS.md §4).
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
REVOKE TRIGGER ON labden.llaves_acceso, labden.enlaces FROM labden_funciones;

-- Permisos ------------------------------------------------------------------------------------------------------------
-- `labden_auth` no escribe `confirmado_en` (lo escribe una función de P6 que consume la concesión de alta).
GRANT SELECT ON labden.factores_totp TO labden_auth;
GRANT INSERT (cuenta_id, secreto_cifrado, version_llave) ON labden.factores_totp TO labden_auth;
GRANT UPDATE (ultimo_paso) ON labden.factores_totp TO labden_auth;
GRANT DELETE ON labden.factores_totp TO labden_auth;
GRANT UPDATE (confirmado_en) ON labden.factores_totp TO labden_funciones;
GRANT DELETE ON labden.factores_totp TO labden_funciones;

GRANT SELECT ON labden.llaves_acceso TO labden_auth;
GRANT INSERT (cuenta_id, credencial_id, llave_publica, transportes) ON labden.llaves_acceso TO labden_auth;
GRANT UPDATE (contador) ON labden.llaves_acceso TO labden_auth;
GRANT DELETE ON labden.llaves_acceso TO labden_auth;
GRANT UPDATE (confirmado_en) ON labden.llaves_acceso TO labden_funciones;
GRANT DELETE ON labden.llaves_acceso TO labden_funciones;

-- `labden_auth` ya no puede alargar `vence`: solo marca el uso y fija la cadena una vez.
GRANT SELECT ON labden.enlaces TO labden_auth;
GRANT INSERT (hash, tipo, cuenta_id, cadena_id, vence) ON labden.enlaces TO labden_auth;
GRANT UPDATE (usado_en, cadena_id) ON labden.enlaces TO labden_auth;

-- Respaldo: lee todo (ADR-0002 pieza 7); las tablas globales no llevan seguridad por filas.
GRANT SELECT ON labden.factores_totp, labden.llaves_acceso, labden.enlaces, labden.intentos, labden.retos_webauthn,
  labden.codigos_respaldo, labden.concesiones_alta TO labden_respaldo;
