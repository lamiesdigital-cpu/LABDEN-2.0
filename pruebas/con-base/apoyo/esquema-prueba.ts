// Tablas de prueba `labden_prueba.ordenes` y `labden_prueba.pagos` (plan de P3, 5.4): llevan la plantilla de políticas
// de toda tabla con `laboratorio_id` (AGENTS.md §4, ADR-0002), así que la plantilla queda probada sin esperar a los
// módulos reales. Dueño: `labden_dueno`. Las crea el apoyo, nunca una migración.
export const ESQUEMA_PRUEBA_ADMIN = `
  CREATE SCHEMA IF NOT EXISTS labden_prueba AUTHORIZATION labden_dueno;
  REVOKE ALL ON SCHEMA labden_prueba FROM PUBLIC;
  GRANT USAGE ON SCHEMA labden_prueba TO labden_app, labden_respaldo;`;

export const ESQUEMA_PRUEBA_DUENO = `
  CREATE TABLE labden_prueba.ordenes (
    laboratorio_id uuid NOT NULL REFERENCES labden.laboratorios (id),
    id uuid NOT NULL DEFAULT uuidv7(),
    folio text NOT NULL,
    descripcion text NOT NULL,
    PRIMARY KEY (laboratorio_id, id),
    UNIQUE (laboratorio_id, folio)
  );
  CREATE TABLE labden_prueba.pagos (
    laboratorio_id uuid NOT NULL,
    id uuid NOT NULL DEFAULT uuidv7(),
    orden_id uuid NOT NULL,
    importe numeric(12, 2) NOT NULL,
    PRIMARY KEY (laboratorio_id, id),
    FOREIGN KEY (laboratorio_id, orden_id) REFERENCES labden_prueba.ordenes (laboratorio_id, id)
  );
  REVOKE ALL ON labden_prueba.ordenes, labden_prueba.pagos FROM PUBLIC;
  ALTER TABLE labden_prueba.ordenes ENABLE ROW LEVEL SECURITY;
  ALTER TABLE labden_prueba.ordenes FORCE ROW LEVEL SECURITY;
  ALTER TABLE labden_prueba.pagos ENABLE ROW LEVEL SECURITY;
  ALTER TABLE labden_prueba.pagos FORCE ROW LEVEL SECURITY;

  CREATE POLICY app_lee ON labden_prueba.ordenes FOR SELECT TO labden_app
    USING (laboratorio_id = (SELECT labden.laboratorio_actual()));
  CREATE POLICY app_crea ON labden_prueba.ordenes FOR INSERT TO labden_app
    WITH CHECK (laboratorio_id = (SELECT labden.laboratorio_actual()) AND (SELECT labden.modo_actual()) = 'normal');
  CREATE POLICY app_cambia ON labden_prueba.ordenes FOR UPDATE TO labden_app
    USING (laboratorio_id = (SELECT labden.laboratorio_actual()) AND (SELECT labden.modo_actual()) = 'normal')
    WITH CHECK (laboratorio_id = (SELECT labden.laboratorio_actual()));
  CREATE POLICY app_borra ON labden_prueba.ordenes FOR DELETE TO labden_app
    USING (laboratorio_id = (SELECT labden.laboratorio_actual()) AND (SELECT labden.modo_actual()) = 'normal');
  CREATE POLICY respaldo_lee ON labden_prueba.ordenes FOR SELECT TO labden_respaldo USING (true);

  CREATE POLICY app_lee ON labden_prueba.pagos FOR SELECT TO labden_app
    USING (laboratorio_id = (SELECT labden.laboratorio_actual()));
  CREATE POLICY app_crea ON labden_prueba.pagos FOR INSERT TO labden_app
    WITH CHECK (laboratorio_id = (SELECT labden.laboratorio_actual()) AND (SELECT labden.modo_actual()) = 'normal');
  CREATE POLICY respaldo_lee ON labden_prueba.pagos FOR SELECT TO labden_respaldo USING (true);

  GRANT SELECT, INSERT, UPDATE, DELETE ON labden_prueba.ordenes TO labden_app;
  GRANT SELECT, INSERT ON labden_prueba.pagos TO labden_app;
  GRANT SELECT ON labden_prueba.ordenes, labden_prueba.pagos TO labden_respaldo;`;
