-- 0001: cuentas, credenciales y operadores (plan de P3, 6.1; GEN-006, GEN-011, GEN-023, GEN-036, ACC-006, ACC-007;
-- ADR-0002, ADR-0005, ADR-0008 secciones 1 y 11). Se corre como `labden_dueno`; las funciones nacen con
-- `SET LOCAL ROLE labden_funciones` (T3). Ningún dato de ejemplo: los ejemplos viven en db/semillas/.
--
-- Cuentas de procesos automáticos (respaldo, plataforma, instalación) son roles de base de datos, nunca filas de
-- `cuentas`: no tienen correo, credencial ni sesión posibles (GEN-023, ACC-007). Por eso `cuentas` no lleva `clase`.

-- Tablas --------------------------------------------------------------------------------------------------------------
CREATE TABLE labden.cuentas (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  -- Intercalación explícita: ni el CHECK ni la unicidad dependen del LC_CTYPE de la base (Q19). La unicidad compara
  -- bytes ("C"); el CHECK baja a minúsculas con `pg_unicode_fast`, incorporada en PostgreSQL 18 y sin depender del
  -- sistema, que da lo mismo que `toLowerCase()` de `normalizarCorreo` (@labden/contratos): ningún camino guarda
  -- `ÑANDÚ@…` junto a `ñandú@…` (ADR-0008 sección 1; revisor-spec, hallazgo 3).
  correo text COLLATE "C" NOT NULL,
  nombre text NOT NULL,
  -- GEN-036: el enlace de recuperación solo sirve a cuentas activas. ADR-0008 sección 11 no la lista (D-P3-2).
  activa boolean NOT NULL DEFAULT true,
  creada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  factor_reiniciado_en timestamptz,
  protegido_suspendido_en timestamptz,
  ultimo_factor_pasado_en timestamptz,
  CONSTRAINT cuentas_correo_normalizado
    CHECK (correo = normalize(lower(normalize(btrim(correo), NFC) COLLATE pg_unicode_fast), NFC)
           AND position('@' IN correo) > 1),
  CONSTRAINT cuentas_correo_unico UNIQUE (correo),
  CONSTRAINT cuentas_nombre_con_texto CHECK (btrim(nombre) <> '')
);

CREATE TABLE labden.credenciales (
  persona_id uuid PRIMARY KEY REFERENCES labden.cuentas (id),
  hash text NOT NULL CHECK (hash LIKE '$argon2id$%'),
  origen text NOT NULL CHECK (origen IN ('nueva', 'wl_envuelta')),
  actualizada_en timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE labden.operadores (
  persona_id uuid PRIMARY KEY REFERENCES labden.cuentas (id),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp()
);

REVOKE ALL ON labden.cuentas, labden.credenciales, labden.operadores FROM PUBLIC;
-- Para crear sus disparadores, `labden_funciones` necesita TRIGGER en la tabla; se le quita al terminar la migración.
GRANT TRIGGER ON labden.operadores TO labden_funciones;
ALTER TABLE labden.cuentas ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.cuentas FORCE ROW LEVEL SECURITY;

-- Funciones y disparadores (dueña: labden_funciones) -------------------------------------------------------------------
GRANT CREATE ON SCHEMA labden TO labden_funciones;
-- Bloquear la fila de la cuenta pide UPDATE sobre alguna columna y una política de UPDATE (T14).
GRANT SELECT ON labden.cuentas TO labden_funciones;
GRANT UPDATE (factor_reiniciado_en, protegido_suspendido_en) ON labden.cuentas TO labden_funciones;
GRANT SELECT, INSERT ON labden.operadores TO labden_funciones;

CREATE POLICY funciones_lee ON labden.cuentas FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_marca ON labden.cuentas FOR UPDATE TO labden_funciones USING (true) WITH CHECK (true);

SET LOCAL ROLE labden_funciones;

-- ACC-006: una cuenta con relación en algún laboratorio no puede ser operador. Bloquea primero la fila de la cuenta
-- (SELECT … FOR UPDATE, literal como ADR-0008 2.1) para que dos transacciones cruzadas (una la hace operador, otra le
-- da relación) no dejen a una persona con las dos condiciones (Q20).
-- Nota (Q25): el cuerpo lee `persona_laboratorio`, que nace en 0003. PL/pgSQL no lo comprueba al crear la función y
-- nadie inserta en `operadores` antes de 0003; su prueba corre desde 0003.
CREATE FUNCTION labden.operadores_validar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  PERFORM 1 FROM labden.cuentas WHERE id = NEW.persona_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM labden.persona_laboratorio WHERE persona_id = NEW.persona_id) THEN
    RAISE EXCEPTION 'una persona con relación en un laboratorio no puede ser operador' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER operadores_validar BEFORE INSERT ON labden.operadores
  FOR EACH ROW EXECUTE FUNCTION labden.operadores_validar();

-- Explícito en la migración: no depende de los privilegios por defecto que pone `instalar` (AGENTS.md §4).
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
REVOKE TRIGGER ON labden.operadores FROM labden_funciones;

-- Políticas -----------------------------------------------------------------------------------------------------------
-- Cuentas: el servicio de inicio de sesión ve y crea; no borra. Ninguna política para la aplicación (T5): no lee cuentas.
CREATE POLICY auth_lee ON labden.cuentas FOR SELECT TO labden_auth USING (true);
CREATE POLICY auth_crea ON labden.cuentas FOR INSERT TO labden_auth WITH CHECK (true);
CREATE POLICY auth_cambia ON labden.cuentas FOR UPDATE TO labden_auth USING (true) WITH CHECK (true);
CREATE POLICY respaldo_lee ON labden.cuentas FOR SELECT TO labden_respaldo USING (true);

-- Permisos ------------------------------------------------------------------------------------------------------------
-- `labden_auth` no escribe `factor_reiniciado_en` ni `protegido_suspendido_en` (las marcas las pone el reinicio de P6)
-- ni `activa`; `labden_app` no tiene nada (T5).
GRANT SELECT ON labden.cuentas TO labden_auth;
GRANT INSERT (correo, nombre) ON labden.cuentas TO labden_auth;
GRANT UPDATE (nombre, ultimo_factor_pasado_en) ON labden.cuentas TO labden_auth;
GRANT SELECT ON labden.cuentas TO labden_respaldo;

GRANT SELECT, INSERT ON labden.credenciales TO labden_auth;
GRANT UPDATE (hash, origen, actualizada_en) ON labden.credenciales TO labden_auth;
GRANT SELECT ON labden.credenciales TO labden_respaldo;

-- `labden_auth` no ve quién es operador (ADR-0002); el respaldo lee todo.
GRANT SELECT ON labden.operadores TO labden_respaldo;
