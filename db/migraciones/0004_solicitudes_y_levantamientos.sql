-- 0004: solicitudes de reinicio del segundo factor y levantamientos de la suspensión del permiso protegido (plan de P3,
-- 6.4; ACC-032, ACC-034, D-ACC-13 b, D-ACC-19; ADR-0008 2.3 y 2.8). Tablas y la guarda que impide reabrir una solicitud; las funciones que las usan llegan en
-- 0005 (`tiene_permiso` lee los levantamientos) y 0008 (`solicitar_reinicio_factor`). Nadie las toca directamente: ni la
-- aplicación ni `labden_auth`. Ningún dato de ejemplo.

CREATE TABLE labden.solicitudes_reinicio_factor (
  laboratorio_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT uuidv7(),
  relacion_id uuid NOT NULL,
  creada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  atendida_en timestamptz,
  cancelada_en timestamptz,
  PRIMARY KEY (laboratorio_id, id),
  FOREIGN KEY (laboratorio_id, relacion_id) REFERENCES labden.persona_laboratorio (laboratorio_id, id),
  CHECK (atendida_en IS NULL OR cancelada_en IS NULL)
);
-- Una abierta por persona y laboratorio. «Abierta» también exige menos de 72 horas y ser posterior al último factor
-- pasado: la función que registra cierra antes las vencidas o superadas, para que este índice no retenga una que ya no cuenta.
CREATE UNIQUE INDEX solicitudes_reinicio_una_abierta ON labden.solicitudes_reinicio_factor (laboratorio_id, relacion_id)
  WHERE atendida_en IS NULL AND cancelada_en IS NULL;

CREATE TABLE labden.levantamientos_suspension (
  laboratorio_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT uuidv7(),
  -- El titular cuyo permiso protegido vuelve a valer en este laboratorio (ACC-034 (3)).
  relacion_id uuid NOT NULL,
  levantado_por_relacion_id uuid NOT NULL,
  levantado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (laboratorio_id, id),
  FOREIGN KEY (laboratorio_id, relacion_id) REFERENCES labden.persona_laboratorio (laboratorio_id, id),
  FOREIGN KEY (laboratorio_id, levantado_por_relacion_id) REFERENCES labden.persona_laboratorio (laboratorio_id, id),
  CHECK (relacion_id <> levantado_por_relacion_id)
);
CREATE INDEX levantamientos_suspension_relacion ON labden.levantamientos_suspension (laboratorio_id, relacion_id, levantado_en);
CREATE INDEX levantamientos_suspension_levantado_por ON labden.levantamientos_suspension (laboratorio_id, levantado_por_relacion_id);

REVOKE ALL ON labden.solicitudes_reinicio_factor, labden.levantamientos_suspension FROM PUBLIC;

ALTER TABLE labden.solicitudes_reinicio_factor ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.solicitudes_reinicio_factor FORCE ROW LEVEL SECURITY;
ALTER TABLE labden.levantamientos_suspension ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.levantamientos_suspension FORCE ROW LEVEL SECURITY;

-- `labden_funciones`: registra, cierra y lee las solicitudes; solo lee los levantamientos (los escribe una función de P6
-- o P8, con reconfirmación).
GRANT SELECT, INSERT ON labden.solicitudes_reinicio_factor TO labden_funciones;
GRANT UPDATE (atendida_en, cancelada_en) ON labden.solicitudes_reinicio_factor TO labden_funciones;
GRANT SELECT ON labden.levantamientos_suspension TO labden_funciones;

CREATE POLICY funciones_lee ON labden.solicitudes_reinicio_factor FOR SELECT TO labden_funciones USING (true);
CREATE POLICY funciones_crea ON labden.solicitudes_reinicio_factor FOR INSERT TO labden_funciones WITH CHECK (true);
CREATE POLICY funciones_cierra ON labden.solicitudes_reinicio_factor FOR UPDATE TO labden_funciones USING (true) WITH CHECK (true);
CREATE POLICY funciones_lee ON labden.levantamientos_suspension FOR SELECT TO labden_funciones USING (true);

-- Una solicitud cerrada no se reabre: `atendida_en` y `cancelada_en` solo pasan de nulo a una fecha (revisor-seguridad,
-- P3b ronda 1, hallazgo 5).
GRANT CREATE ON SCHEMA labden TO labden_funciones;
GRANT TRIGGER ON labden.solicitudes_reinicio_factor TO labden_funciones;
SET LOCAL ROLE labden_funciones;
CREATE FUNCTION labden.solicitudes_reinicio_validar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.laboratorio_id IS DISTINCT FROM OLD.laboratorio_id OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.relacion_id IS DISTINCT FROM OLD.relacion_id OR NEW.creada_en IS DISTINCT FROM OLD.creada_en
     OR (OLD.atendida_en IS NOT NULL AND NEW.atendida_en IS DISTINCT FROM OLD.atendida_en)
     OR (OLD.cancelada_en IS NOT NULL AND NEW.cancelada_en IS DISTINCT FROM OLD.cancelada_en) THEN
    RAISE EXCEPTION 'una solicitud de reinicio solo se cierra, no se cambia ni se reabre' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER solicitudes_reinicio_validar BEFORE UPDATE ON labden.solicitudes_reinicio_factor
  FOR EACH ROW EXECUTE FUNCTION labden.solicitudes_reinicio_validar();
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
REVOKE TRIGGER ON labden.solicitudes_reinicio_factor FROM labden_funciones;

CREATE POLICY respaldo_lee ON labden.solicitudes_reinicio_factor FOR SELECT TO labden_respaldo USING (true);
CREATE POLICY respaldo_lee ON labden.levantamientos_suspension FOR SELECT TO labden_respaldo USING (true);
GRANT SELECT ON labden.solicitudes_reinicio_factor, labden.levantamientos_suspension TO labden_respaldo;
