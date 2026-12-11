-- Control: el diseño ingenuo (opción 1 sin la variante reforzada) SÍ se puede atacar. Estas pruebas deben ver el
-- ataque funcionar; así se demuestra que pruebas.sql mide algo real y no pasa por casualidad.
-- Corre en su propia base desechable, antes del esquema reforzado.

\set ON_ERROR_STOP on
CREATE ROLE ingenuo_app LOGIN;
CREATE SCHEMA ingenuo;
GRANT USAGE ON SCHEMA ingenuo TO ingenuo_app;
CREATE TABLE ingenuo.ordenes (laboratorio_id uuid NOT NULL, folio text NOT NULL);
CREATE TABLE ingenuo.sesiones (token text PRIMARY KEY, laboratorio_id uuid NOT NULL);
ALTER TABLE ingenuo.ordenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingenuo.ordenes FORCE ROW LEVEL SECURITY;
-- La política confía en una variable que la propia aplicación fija.
CREATE POLICY por_laboratorio ON ingenuo.ordenes TO ingenuo_app
  USING (laboratorio_id = nullif(current_setting('app.laboratorio_id', true), '')::uuid);
GRANT SELECT ON ingenuo.ordenes TO ingenuo_app;
-- Y la aplicación escribe sus propias sesiones.
GRANT SELECT, INSERT, UPDATE ON ingenuo.sesiones TO ingenuo_app;
INSERT INTO ingenuo.ordenes VALUES ('a0000000-0000-0000-0000-000000000000', 'A-1'),
                                   ('b0000000-0000-0000-0000-000000000000', 'B-1');
INSERT INTO ingenuo.sesiones VALUES ('tok-ana', 'a0000000-0000-0000-0000-000000000000');

SET ROLE ingenuo_app;
DO $$ BEGIN
  PERFORM set_config('app.laboratorio_id', 'a0000000-0000-0000-0000-000000000000', true);
  IF (SELECT string_agg(folio, ',') FROM ingenuo.ordenes) <> 'A-1' THEN RAISE EXCEPTION 'control mal armado'; END IF;
  -- Ataque: con SQL de la aplicación, cambiar la variable.
  PERFORM set_config('app.laboratorio_id', 'b0000000-0000-0000-0000-000000000000', true);
  IF (SELECT string_agg(folio, ',') FROM ingenuo.ordenes) = 'B-1' THEN
    RAISE NOTICE 'CONTROL: en el diseño ingenuo, fijar la variable da acceso al laboratorio B (ataque funciona)';
  ELSE
    RAISE EXCEPTION 'CONTROL FALLIDO: se esperaba que el ataque funcionara en el diseño ingenuo';
  END IF;
  -- B1: la aplicación mueve su sesión al laboratorio B.
  UPDATE ingenuo.sesiones SET laboratorio_id = 'b0000000-0000-0000-0000-000000000000' WHERE token = 'tok-ana';
  RAISE NOTICE 'CONTROL: en el diseño ingenuo, la aplicación puede mover su sesión al laboratorio B (ataque B1 funciona)';
END $$;
RESET ROLE;
