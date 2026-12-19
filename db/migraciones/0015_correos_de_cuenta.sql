-- 0015: bandeja de correos de cuenta (plan de P5, sección 24.1; D-P5-15, opción A, de David, 2026-12-16; T12b;
-- decisión 3 de David del 2026-12-15). Aditiva y compatible con la versión anterior: una tabla nueva y nada más.
--
-- El pedido de recuperación escribe aquí una fila en una transacción corta (con la cuenta bloqueada) y el correo sale
-- después, sin transacción abierta: «tomar» (bloquea la cuenta con SKIP LOCKED y luego la fila; emite el enlace),
-- «mandar» y «cerrar» (bloquea la cuenta y luego la fila; solo su propia toma).
--
-- - **Sin token, sin destinatario y sin texto**: el enlace se emite al mandar y el token vive solo en la memoria del
--   proceso; el correo se lee de la cuenta al tomar.
-- - Una sola fila viva (`pendiente` o `tomada`) por cuenta y tipo: el índice único parcial; el pedido inserta con
--   `ON CONFLICT DO NOTHING` sobre él.
-- - `creado_en` y `proximo_en` los pone la base al insertar; `labden_auth` solo escribe `cuenta_id` y `tipo` al crear.
-- - Tabla global, sin `laboratorio_id`. Nace con `ENABLE` y `FORCE ROW LEVEL SECURITY`: una política `FOR ALL` para
--   `labden_auth` (cubre también `DELETE`: con `FORCE`, sin ella la purga borraría 0 filas sin error) y la de lectura
--   del respaldo, como en las demás tablas globales.
-- - `labden_app` no recibe nada. Sin funciones nuevas.

CREATE TABLE labden.correos_de_cuenta (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  cuenta_id uuid NOT NULL REFERENCES labden.cuentas (id),
  tipo text NOT NULL CHECK (tipo IN ('recuperacion')),
  estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'tomada', 'enviada', 'fallida')),
  intentos smallint NOT NULL DEFAULT 0 CHECK (intentos >= 0),
  proximo_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  tomada_hasta timestamptz,
  terminada_en timestamptz,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((estado = 'tomada') = (tomada_hasta IS NOT NULL)),
  CHECK ((estado IN ('enviada', 'fallida')) = (terminada_en IS NOT NULL))
);
-- Punto 5 de 24.1: una sola fila viva por cuenta y tipo. También sirve para contar las vivas (tope de 10.000).
CREATE UNIQUE INDEX correos_de_cuenta_una_viva ON labden.correos_de_cuenta (cuenta_id, tipo)
  WHERE estado IN ('pendiente', 'tomada');
-- El vaciado busca las pendientes a las que ya les toca y las tomadas cuyo plazo venció; la purga, las terminadas.
CREATE INDEX correos_de_cuenta_pendientes ON labden.correos_de_cuenta (proximo_en) WHERE estado = 'pendiente';
CREATE INDEX correos_de_cuenta_tomadas ON labden.correos_de_cuenta (tomada_hasta) WHERE estado = 'tomada';
CREATE INDEX correos_de_cuenta_terminadas ON labden.correos_de_cuenta (terminada_en) WHERE terminada_en IS NOT NULL;
-- La llave foránea a `cuentas` con su índice completo (el único parcial no le sirve; revisor-seguridad, ronda 1).
CREATE INDEX correos_de_cuenta_cuenta ON labden.correos_de_cuenta (cuenta_id);

REVOKE ALL ON labden.correos_de_cuenta FROM PUBLIC;
GRANT SELECT, DELETE ON labden.correos_de_cuenta TO labden_auth;
GRANT INSERT (cuenta_id, tipo) ON labden.correos_de_cuenta TO labden_auth;
GRANT UPDATE (estado, intentos, proximo_en, tomada_hasta, terminada_en) ON labden.correos_de_cuenta TO labden_auth;
GRANT SELECT ON labden.correos_de_cuenta TO labden_respaldo;

ALTER TABLE labden.correos_de_cuenta ENABLE ROW LEVEL SECURITY;
ALTER TABLE labden.correos_de_cuenta FORCE ROW LEVEL SECURITY;
CREATE POLICY auth_todo ON labden.correos_de_cuenta FOR ALL TO labden_auth USING (true) WITH CHECK (true);
CREATE POLICY respaldo_lee ON labden.correos_de_cuenta FOR SELECT TO labden_respaldo USING (true);
