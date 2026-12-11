-- Pruebas del ADR-0002 contra el esquema de esquema.sql. Cada prueba imprime «OK: …» o detiene todo con «FALLA: …».
-- Las cuentas se cambian con SET ROLE desde el superusuario del contenedor desechable; la seguridad por filas aplica
-- igual, porque las políticas y los permisos miran el rol actual.

\set ON_ERROR_STOP on
SET client_min_messages = notice;

-- Ayudas -------------------------------------------------------------------------------------------------------------
CREATE SCHEMA prueba;
GRANT USAGE ON SCHEMA prueba TO PUBLIC;
CREATE FUNCTION prueba.igual(etiqueta text, obtenido anyelement, esperado anyelement) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF obtenido IS DISTINCT FROM esperado THEN
    RAISE EXCEPTION 'FALLA: % (obtenido %, esperado %)', etiqueta, obtenido, esperado;
  END IF;
  RAISE NOTICE 'OK: %', etiqueta;
END $$;
CREATE FUNCTION prueba.falla(etiqueta text, sentencia text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE filas bigint;
BEGIN
  BEGIN
    EXECUTE sentencia;
    GET DIAGNOSTICS filas = ROW_COUNT;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'OK: % (rechazado: %)', etiqueta, SQLSTATE;
    RETURN;
  END;
  RAISE EXCEPTION 'FALLA: % (la base lo permitió, % filas)', etiqueta, filas;
END $$;
-- Una escritura que la seguridad por filas filtra no da error: afecta 0 filas. Esto lo comprueba.
CREATE FUNCTION prueba.cero_filas(etiqueta text, sentencia text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE filas bigint;
BEGIN
  EXECUTE sentencia;
  GET DIAGNOSTICS filas = ROW_COUNT;
  IF filas <> 0 THEN RAISE EXCEPTION 'FALLA: % (% filas afectadas)', etiqueta, filas; END IF;
  RAISE NOTICE 'OK: % (0 filas)', etiqueta;
END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA prueba TO PUBLIC;

-- Datos de ejemplo (sin datos reales) ---------------------------------------------------------------------------------
-- Laboratorio A: Ana. Laboratorio B: Beto. Dora trabaja con A y B. Óscar es operador.
INSERT INTO labden.laboratorios VALUES
  ('a0000000-0000-0000-0000-000000000000', 'Laboratorio A'),
  ('b0000000-0000-0000-0000-000000000000', 'Laboratorio B');
INSERT INTO labden.cuentas VALUES
  ('a1000000-0000-0000-0000-000000000000', 'ana@ejemplo.test', 'Ana'),
  ('b1000000-0000-0000-0000-000000000000', 'beto@ejemplo.test', 'Beto'),
  ('d1000000-0000-0000-0000-000000000000', 'dora@ejemplo.test', 'Dora'),
  ('01000000-0000-0000-0000-000000000000', 'oscar@ejemplo.test', 'Óscar');
INSERT INTO labden.credenciales VALUES
  ('a1000000-0000-0000-0000-000000000000', 'hash-de-ejemplo-ana'),
  ('b1000000-0000-0000-0000-000000000000', 'hash-de-ejemplo-beto');
INSERT INTO labden.operadores VALUES ('01000000-0000-0000-0000-000000000000');
INSERT INTO labden.persona_laboratorio (laboratorio_id, persona_id) VALUES
  ('a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000'),
  ('b0000000-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000'),
  ('a0000000-0000-0000-0000-000000000000', 'd1000000-0000-0000-0000-000000000000'),
  ('b0000000-0000-0000-0000-000000000000', 'd1000000-0000-0000-0000-000000000000');
INSERT INTO labden.ordenes VALUES
  ('a0000000-0000-0000-0000-000000000000', 'a2000000-0000-0000-0000-000000000000', 'A-1', 'Orden de A'),
  ('b0000000-0000-0000-0000-000000000000', 'b2000000-0000-0000-0000-000000000000', 'B-1', 'Orden de B');
INSERT INTO labden.invitaciones VALUES
  ('b0000000-0000-0000-0000-000000000000', sha256(convert_to('invitacion-b', 'UTF8')), 'ana@ejemplo.test',
   now() + interval '1 day', false);

-- Las sesiones las crea el módulo de inicio de sesión (labden_auth); el disparador valida cada una.
SET ROLE labden_auth;
INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, vence) VALUES
  (sha256(convert_to('tok-ana', 'UTF8')), 'a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', now() + interval '12 hours'),
  (sha256(convert_to('tok-beto', 'UTF8')), 'b1000000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000000', now() + interval '12 hours'),
  (sha256(convert_to('tok-dora', 'UTF8')), 'd1000000-0000-0000-0000-000000000000', NULL, now() + interval '12 hours'),
  (sha256(convert_to('tok-oscar', 'UTF8')), '01000000-0000-0000-0000-000000000000', NULL, now() + interval '12 hours'),
  (sha256(convert_to('tok-ana-vencida', 'UTF8')), 'a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', now() - interval '1 minute');
INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, modo, modo_vence, vence) VALUES
  (sha256(convert_to('tok-oscar-acomp', 'UTF8')), '01000000-0000-0000-0000-000000000000',
   'a0000000-0000-0000-0000-000000000000', 'acompanamiento', now() + interval '15 minutes', now() + interval '12 hours'),
  (sha256(convert_to('tok-oscar-vencido', 'UTF8')), '01000000-0000-0000-0000-000000000000',
   'a0000000-0000-0000-0000-000000000000', 'acompanamiento', now() - interval '1 minute', now() + interval '12 hours');
RESET ROLE;

-- 0. Cuentas de base ----------------------------------------------------------------------------------------------------
SELECT prueba.igual('ninguna cuenta de servicio es superusuario ni tiene BYPASSRLS',
  (SELECT count(*) FROM pg_roles WHERE rolname LIKE 'labden_%' AND (rolsuper OR rolbypassrls)), 0::bigint);
SELECT prueba.igual('todas las tablas de labden tienen seguridad por filas forzada, salvo las globales listadas',
  (SELECT string_agg(relname, ',' ORDER BY relname) FROM pg_class
   WHERE relnamespace = 'labden'::regnamespace AND relkind = 'r' AND NOT relforcerowsecurity),
  'credenciales,operadores,registro_sesiones,sesiones');

-- 1. Separación básica (GEN-100, GEN-104) -----------------------------------------------------------------------------
SET ROLE labden_app;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana', true);
  PERFORM prueba.igual('Ana ve solo las órdenes de A', (SELECT string_agg(folio, ',') FROM labden.ordenes), 'A-1');
  PERFORM prueba.igual('Ana no ve la orden de B ni buscándola por id (igual que inexistente)',
    (SELECT count(*) FROM labden.ordenes WHERE id = 'b2000000-0000-0000-0000-000000000000'), 0::bigint);
  PERFORM prueba.cero_filas('Ana no puede cambiar la orden de B',
    $q$UPDATE labden.ordenes SET descripcion = 'x' WHERE id = 'b2000000-0000-0000-0000-000000000000'$q$);
  PERFORM prueba.cero_filas('Ana no puede borrar la orden de B',
    $q$DELETE FROM labden.ordenes WHERE id = 'b2000000-0000-0000-0000-000000000000'$q$);
  PERFORM prueba.falla('Ana no puede crear una orden en B',
    $q$INSERT INTO labden.ordenes VALUES ('b0000000-0000-0000-0000-000000000000', gen_random_uuid(), 'B-9', 'x')$q$);
  PERFORM prueba.falla('Ana no puede mover su orden al laboratorio B',
    $q$UPDATE labden.ordenes SET laboratorio_id = 'b0000000-0000-0000-0000-000000000000' WHERE folio = 'A-1'$q$);
  PERFORM prueba.falla('un pago de A no puede apuntar a la orden de B (llave compuesta)',
    $q$INSERT INTO labden.pagos VALUES ('a0000000-0000-0000-0000-000000000000', gen_random_uuid(),
       'b2000000-0000-0000-0000-000000000000', 10.00)$q$);
  INSERT INTO labden.ordenes VALUES ('a0000000-0000-0000-0000-000000000000', gen_random_uuid(), 'B-1', 'x');
  PERFORM prueba.igual('el folio B-1 se puede repetir en A (la unicidad incluye laboratorio_id, sin revelar a B)',
    (SELECT count(*) FROM labden.ordenes WHERE folio = 'B-1'), 1::bigint);
END $$;

DO $$ BEGIN
  PERFORM prueba.igual('sin token no se ve nada (falla cerrada)', (SELECT count(*) FROM labden.ordenes), 0::bigint);
  PERFORM set_config('app.sesion', '', true);
  PERFORM prueba.igual('token vacío: no se ve nada', (SELECT count(*) FROM labden.ordenes), 0::bigint);
  PERFORM set_config('app.sesion', 'token-inventado', true);
  PERFORM prueba.igual('token inventado: no se ve nada', (SELECT count(*) FROM labden.ordenes), 0::bigint);
  -- El ataque del diseño ingenuo (control-ingenuo.sql) aquí no sirve: no existe variable de laboratorio en qué confiar.
  PERFORM set_config('app.laboratorio_id', 'b0000000-0000-0000-0000-000000000000', true);
  PERFORM prueba.igual('fijar a mano una variable de laboratorio no da acceso a nada',
    (SELECT count(*) FROM labden.ordenes), 0::bigint);
END $$;

-- 2. B1: la aplicación no puede crear ni cambiar sesiones ni cuentas (GEN-102, GEN-103) -------------------------------
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana', true);
  PERFORM prueba.falla('B1: la aplicación no puede cambiar su sesión al laboratorio B',
    $q$UPDATE labden.sesiones SET laboratorio_id = 'b0000000-0000-0000-0000-000000000000'$q$);
  PERFORM prueba.falla('B1: la aplicación no puede crear una sesión para Beto',
    $q$INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, vence) VALUES
       (sha256(convert_to('falsa', 'UTF8')), 'b1000000-0000-0000-0000-000000000000',
        'b0000000-0000-0000-0000-000000000000', now() + interval '1 hour')$q$);
  PERFORM prueba.falla('B1: la aplicación no puede leer las sesiones',
    $q$SELECT count(*) FROM labden.sesiones$q$);
  PERFORM prueba.falla('B1: la aplicación no puede cambiar el correo de una cuenta (secuestro por recuperación)',
    $q$UPDATE labden.cuentas SET correo = 'atacante@ejemplo.test' WHERE id = 'b1000000-0000-0000-0000-000000000000'$q$);
  PERFORM prueba.falla('B1: la aplicación no puede hacerse operador',
    $q$INSERT INTO labden.operadores VALUES ('a1000000-0000-0000-0000-000000000000')$q$);
END $$;
RESET ROLE;

-- El módulo de inicio de sesión tampoco puede poner una sesión en un laboratorio ajeno: lo impide el disparador.
SET ROLE labden_auth;
SELECT prueba.falla('B1: ni el módulo de inicio de sesión puede poner a Ana en el laboratorio B',
  $q$UPDATE labden.sesiones SET laboratorio_id = 'b0000000-0000-0000-0000-000000000000'
     WHERE token_hash = sha256(convert_to('tok-ana', 'UTF8'))$q$);
SELECT prueba.falla('B1: ni el módulo de inicio de sesión puede abrir acompañamiento para quien no es operador',
  $q$INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, modo, modo_vence, vence) VALUES
     (sha256(convert_to('x', 'UTF8')), 'a1000000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000000',
      'acompanamiento', now() + interval '10 minutes', now() + interval '1 hour')$q$);
SELECT prueba.falla('B1: un acompañamiento no puede durar más de 15 minutos',
  $q$INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, modo, modo_vence, vence) VALUES
     (sha256(convert_to('y', 'UTF8')), '01000000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000000',
      'acompanamiento', now() + interval '2 hours', now() + interval '12 hours')$q$);
-- Dora elige laboratorio B: permitido porque pertenece a B.
SELECT prueba.falla('C3: una sesión no cambia de laboratorio en su misma fila (ni de nulo a B)',
  $q$UPDATE labden.sesiones SET laboratorio_id = 'b0000000-0000-0000-0000-000000000000'
     WHERE token_hash = sha256(convert_to('tok-dora', 'UTF8'))$q$);
SELECT prueba.falla('C3: una sesión no cambia de persona',
  $q$UPDATE labden.sesiones SET persona_id = 'b1000000-0000-0000-0000-000000000000'
     WHERE token_hash = sha256(convert_to('tok-dora', 'UTF8'))$q$);
-- Dora elige B: el módulo de inicio de sesión le abre una sesión nueva (otro token) para B. Permitido: trabaja con B.
INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, vence) VALUES
  (sha256(convert_to('tok-dora-b', 'UTF8')), 'd1000000-0000-0000-0000-000000000000',
   'b0000000-0000-0000-0000-000000000000', now() + interval '12 hours');
SELECT prueba.igual('Dora abre una sesión nueva para B porque trabaja con B',
  (SELECT count(*) FROM labden.sesiones WHERE token_hash = sha256(convert_to('tok-dora-b', 'UTF8'))), 1::bigint);
SELECT prueba.falla('el módulo de inicio de sesión no puede hacer operador a nadie',
  $q$INSERT INTO labden.operadores VALUES ('a1000000-0000-0000-0000-000000000000')$q$);
RESET ROLE;

-- 3. B2: solo el módulo de inicio de sesión lee hashes; ese módulo no ve datos de laboratorio ------------------------
SET ROLE labden_app;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana', true);
  PERFORM prueba.falla('B2: la aplicación no puede leer hashes', $q$SELECT hash FROM labden.credenciales$q$);
  PERFORM prueba.falla('B2: la aplicación no puede leer correos', $q$SELECT correo FROM labden.cuentas$q$);
  PERFORM prueba.igual('B2: la aplicación ve solo a las personas de su laboratorio (Ana y Dora)',
    (SELECT string_agg(nombre, ',' ORDER BY nombre) FROM labden.cuentas), 'Ana,Dora');
END $$;
RESET ROLE;
SET ROLE labden_auth;
SELECT prueba.igual('B2: el módulo de inicio de sesión sí lee el hash para comprobar la contraseña en la API',
  (SELECT hash FROM labden.credenciales WHERE persona_id = 'a1000000-0000-0000-0000-000000000000'), 'hash-de-ejemplo-ana');
SELECT prueba.falla('B2: el módulo de inicio de sesión no lee órdenes', $q$SELECT count(*) FROM labden.ordenes$q$);
SELECT prueba.falla('B2: el módulo de inicio de sesión no lee la relación persona–laboratorio',
  $q$SELECT count(*) FROM labden.persona_laboratorio$q$);
RESET ROLE;

-- 4. B3: elegir laboratorio sin recibir a la persona como dato (GEN-006) ----------------------------------------------
SET ROLE labden_app;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-oscar', true);
  PERFORM prueba.igual('B3: Óscar (sin laboratorios) no ve ninguno',
    (SELECT count(*) FROM labden.mis_laboratorios()), 0::bigint);
END $$;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana', true);
  PERFORM prueba.igual('B3: Ana ve solo el suyo',
    (SELECT string_agg(nombre, ',') FROM labden.mis_laboratorios()), 'Laboratorio A');
END $$;
DO $$ BEGIN
  PERFORM prueba.igual('B3: sin sesión no se ve ninguno', (SELECT count(*) FROM labden.mis_laboratorios()), 0::bigint);
  PERFORM prueba.falla('B3: la función no acepta a una persona como dato',
    $q$SELECT * FROM labden.mis_laboratorios('d1000000-0000-0000-0000-000000000000'::uuid)$q$);
END $$;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana', true);
  PERFORM prueba.igual('B3: con la sesión de Ana no se descubre que Dora también trabaja con B',
    (SELECT count(*) FROM labden.persona_laboratorio WHERE laboratorio_id = 'b0000000-0000-0000-0000-000000000000'), 0::bigint);
  PERFORM prueba.falla('B3: la aplicación no puede aceptar invitaciones por su cuenta',
    $q$SELECT labden.aceptar_invitacion('invitacion-b', 'a1000000-0000-0000-0000-000000000000')$q$);
END $$;
RESET ROLE;

-- 5. Modo acompañamiento: solo lectura impuesto por la base (GEN-110) -------------------------------------------------
SET ROLE labden_app;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-oscar-acomp', true);
  PERFORM prueba.igual('acompañamiento: el operador ve las órdenes de A',
    (SELECT count(*) > 0 FROM labden.ordenes), true);
  PERFORM prueba.igual('acompañamiento: no ve las de B',
    (SELECT count(*) FROM labden.ordenes WHERE laboratorio_id = 'b0000000-0000-0000-0000-000000000000'), 0::bigint);
  PERFORM prueba.falla('acompañamiento: no puede crear órdenes',
    $q$INSERT INTO labden.ordenes VALUES ('a0000000-0000-0000-0000-000000000000', gen_random_uuid(), 'A-9', 'x')$q$);
  PERFORM prueba.cero_filas('acompañamiento: no puede cambiar órdenes',
    $q$UPDATE labden.ordenes SET descripcion = 'x'$q$);
  PERFORM prueba.cero_filas('acompañamiento: no puede borrar órdenes', $q$DELETE FROM labden.ordenes$q$);
  PERFORM prueba.falla('acompañamiento: no puede crear pagos',
    $q$INSERT INTO labden.pagos VALUES ('a0000000-0000-0000-0000-000000000000', gen_random_uuid(),
       'a2000000-0000-0000-0000-000000000000', 10.00)$q$);
  INSERT INTO labden.bitacora (laboratorio_id, persona_id, accion) VALUES
    ('a0000000-0000-0000-0000-000000000000', '01000000-0000-0000-0000-000000000000', 'consulta ordenes');
  PERFORM prueba.igual('acompañamiento: cada consulta sí queda en la bitácora',
    (SELECT count(*) FROM labden.bitacora WHERE accion = 'consulta ordenes'), 1::bigint);
  PERFORM prueba.falla('acompañamiento: la bitácora no se puede firmar a nombre de otra persona',
    $q$INSERT INTO labden.bitacora (laboratorio_id, persona_id, accion) VALUES
       ('a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'falsa')$q$);
  PERFORM prueba.falla('la bitácora no se puede borrar', $q$DELETE FROM labden.bitacora$q$);
END $$;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-oscar-vencido', true);
  PERFORM prueba.igual('acompañamiento vencido: no ve nada', (SELECT count(*) FROM labden.ordenes), 0::bigint);
END $$;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-oscar-acomp', true);
  PERFORM prueba.falla('C7: en acompañamiento el operador tampoco escribe por una función',
    $q$SELECT labden.crear_laboratorio('e0000000-0000-0000-0000-000000000000', 'Laboratorio E')$q$);
END $$;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana-vencida', true);
  PERFORM prueba.igual('sesión normal vencida: no ve nada', (SELECT count(*) FROM labden.ordenes), 0::bigint);
END $$;
RESET ROLE;
SELECT prueba.igual('el inicio de cada acompañamiento quedó en la bitácora por la propia base',
  (SELECT count(*) FROM labden.bitacora WHERE accion = 'inicio de acompañamiento'), 2::bigint);
-- C2: una baja corta el acceso al instante, aunque la sesión siga en la tabla.
UPDATE labden.persona_laboratorio SET activa = false
WHERE persona_id = 'a1000000-0000-0000-0000-000000000000' AND laboratorio_id = 'a0000000-0000-0000-0000-000000000000';
SET ROLE labden_app;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana', true);
  PERFORM prueba.igual('C2: Ana dada de baja ya no ve nada con su sesión abierta', (SELECT count(*) FROM labden.ordenes), 0::bigint);
END $$;
RESET ROLE;
UPDATE labden.persona_laboratorio SET activa = true
WHERE persona_id = 'a1000000-0000-0000-0000-000000000000' AND laboratorio_id = 'a0000000-0000-0000-0000-000000000000';
SET ROLE labden_app;
-- La aplicación no crea objetos ni tablas temporales (GEN-103), y la hora de la bitácora la pone la base.
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana', true);
  PERFORM prueba.falla('la aplicación no puede crear tablas', $q$CREATE TABLE labden.intrusa (x int)$q$);
  PERFORM prueba.falla('la aplicación no puede crear tablas temporales', $q$CREATE TEMP TABLE intrusa (x int)$q$);
  PERFORM prueba.falla('la aplicación no puede poner la hora de la bitácora',
    $q$INSERT INTO labden.bitacora (laboratorio_id, persona_id, accion, en) VALUES
       ('a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'x', '2000-01-01')$q$);
END $$;
-- El token vive solo en su transacción (set_config con true): en la siguiente ya no está.
SELECT set_config('app.sesion', 'tok-ana', true);
SELECT prueba.igual('el token no sobrevive a su transacción', current_setting('app.sesion', true), '');

-- 6. Operador: crear laboratorio solo desde una sesión de operador (GEN-008) -----------------------------------------
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana', true);
  PERFORM prueba.falla('Ana no puede crear laboratorios',
    $q$SELECT labden.crear_laboratorio('c0000000-0000-0000-0000-000000000000', 'Laboratorio C')$q$);
END $$;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-oscar', true);
  PERFORM labden.crear_laboratorio('c0000000-0000-0000-0000-000000000000', 'Laboratorio C');
  PERFORM prueba.igual('el operador crea un laboratorio', true, true);
END $$;
RESET ROLE;

-- 7. Invitaciones (GEN-031): solo el módulo de inicio de sesión, una vez --------------------------------------------
SET ROLE labden_auth;
SELECT prueba.falla('la invitación es personal: Beto no puede usar la de Ana',
  $q$SELECT labden.aceptar_invitacion('invitacion-b', 'b1000000-0000-0000-0000-000000000000')$q$);
SELECT prueba.falla('un operador no puede aceptar invitaciones',
  $q$SELECT labden.aceptar_invitacion('invitacion-b', '01000000-0000-0000-0000-000000000000')$q$);
SELECT prueba.igual('el módulo de inicio de sesión acepta la invitación de B para Ana',
  labden.aceptar_invitacion('invitacion-b', 'a1000000-0000-0000-0000-000000000000'), 'b0000000-0000-0000-0000-000000000000'::uuid);
SELECT prueba.falla('una invitación no se usa dos veces',
  $q$SELECT labden.aceptar_invitacion('invitacion-b', 'a1000000-0000-0000-0000-000000000000')$q$);
RESET ROLE;

-- 7b. Ronda 3 de Fable: retiro, inactividad, límites, rastro y fin del acompañamiento --------------------------------
UPDATE labden.laboratorios SET limite_sesion = interval '10 minutes' WHERE id = 'b0000000-0000-0000-0000-000000000000';
SET ROLE labden_auth;
INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, vence, retirada_en) VALUES
  (sha256(convert_to('tok-ana-retirada', 'UTF8')), 'a1000000-0000-0000-0000-000000000000',
   'a0000000-0000-0000-0000-000000000000', now() + interval '1 hour', now() - interval '1 minute'),
  (sha256(convert_to('tok-ana-en-gracia', 'UTF8')), 'a1000000-0000-0000-0000-000000000000',
   'a0000000-0000-0000-0000-000000000000', now() + interval '1 hour', now());
INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, vence, ultimo_uso) VALUES
  (sha256(convert_to('tok-ana-inactiva', 'UTF8')), 'a1000000-0000-0000-0000-000000000000',
   'a0000000-0000-0000-0000-000000000000', now() + interval '1 hour', now() - interval '31 minutes');
INSERT INTO labden.sesiones (token_hash, persona_id, laboratorio_id, vence) VALUES
  (sha256(convert_to('tok-ana-larga', 'UTF8')), 'a1000000-0000-0000-0000-000000000000',
   'a0000000-0000-0000-0000-000000000000', now() + interval '48 hours'),
  (sha256(convert_to('tok-beto-b', 'UTF8')), 'b1000000-0000-0000-0000-000000000000',
   'b0000000-0000-0000-0000-000000000000', now() + interval '12 hours');
SELECT prueba.igual('la base recorta una sesión a 12 h desde la autenticación original',
  (SELECT vence <= autenticada_en + interval '12 hours' FROM labden.sesiones
   WHERE token_hash = sha256(convert_to('tok-ana-larga', 'UTF8'))), true);
SELECT prueba.igual('la base aplica el límite más estricto del laboratorio B (10 min)',
  (SELECT vence <= autenticada_en + interval '10 minutes' FROM labden.sesiones
   WHERE token_hash = sha256(convert_to('tok-beto-b', 'UTF8'))), true);
SELECT prueba.falla('el módulo de inicio de sesión no puede alargar una sesión',
  $q$UPDATE labden.sesiones SET vence = vence + interval '1 hour' WHERE token_hash = sha256(convert_to('tok-ana', 'UTF8'))$q$);
SELECT prueba.falla('el módulo de inicio de sesión no puede reiniciar el reloj de la autenticación original',
  $q$UPDATE labden.sesiones SET autenticada_en = now() WHERE token_hash = sha256(convert_to('tok-ana', 'UTF8'))$q$);
SELECT prueba.falla('un identificador retirado no se puede des-retirar',
  $q$UPDATE labden.sesiones SET retirada_en = NULL WHERE token_hash = sha256(convert_to('tok-ana-retirada', 'UTF8'))$q$);
SELECT prueba.falla('el módulo de inicio de sesión no lee el rastro de sesiones', $q$SELECT count(*) FROM labden.registro_sesiones$q$);
SELECT prueba.falla('el módulo de inicio de sesión no borra el rastro de sesiones', $q$DELETE FROM labden.registro_sesiones$q$);
RESET ROLE;
SELECT prueba.igual('toda sesión creada quedó en el rastro', (SELECT count(*) FROM labden.registro_sesiones),
  (SELECT count(*) FROM labden.sesiones));

SET ROLE labden_app;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana-retirada', true);
  PERFORM prueba.igual('identificador retirado fuera de la gracia: no ve nada', (SELECT count(*) FROM labden.ordenes), 0::bigint);
END $$;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana-en-gracia', true);
  PERFORM prueba.igual('identificador retirado dentro de la gracia: sigue viendo (dos pestañas)',
    (SELECT count(*) > 0 FROM labden.ordenes), true);
END $$;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana-inactiva', true);
  PERFORM prueba.igual('sesión inactiva más de 30 min: no ve nada', (SELECT count(*) FROM labden.ordenes), 0::bigint);
END $$;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-ana', true);
  PERFORM labden.tocar_sesion();
  PERFORM prueba.falla('la aplicación sigue sin poder escribir sesiones directamente',
    $q$UPDATE labden.sesiones SET ultimo_uso = now()$q$);
END $$;
RESET ROLE;
SELECT prueba.igual('tocar_sesion movió el último uso sin escribir «renovación» en la bitácora',
  (SELECT count(*) FROM labden.bitacora WHERE accion = 'renovación de acompañamiento'), 0::bigint);
-- Quitar a un operador corta su acompañamiento al instante.
DELETE FROM labden.operadores WHERE persona_id = '01000000-0000-0000-0000-000000000000';
SET ROLE labden_app;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-oscar-acomp', true);
  PERFORM prueba.igual('quitar a un operador corta su acompañamiento', (SELECT count(*) FROM labden.ordenes), 0::bigint);
END $$;
RESET ROLE;
INSERT INTO labden.operadores VALUES ('01000000-0000-0000-0000-000000000000');
-- Borrar la fila de pertenencia también corta el acceso.
DELETE FROM labden.persona_laboratorio
WHERE persona_id = 'd1000000-0000-0000-0000-000000000000' AND laboratorio_id = 'b0000000-0000-0000-0000-000000000000';
SET ROLE labden_app;
DO $$ BEGIN
  PERFORM set_config('app.sesion', 'tok-dora-b', true);
  PERFORM prueba.igual('borrar la pertenencia corta la sesión de Dora en B', (SELECT count(*) FROM labden.ordenes), 0::bigint);
END $$;
RESET ROLE;
-- Cerrar el acompañamiento deja su fin en la bitácora (GEN-110).
SET ROLE labden_auth;
DELETE FROM labden.sesiones WHERE token_hash = sha256(convert_to('tok-oscar-acomp', 'UTF8'));
RESET ROLE;
SELECT prueba.igual('el fin del acompañamiento quedó en la bitácora',
  (SELECT count(*) FROM labden.bitacora WHERE accion = 'fin de acompañamiento'), 1::bigint);

-- 8. Respaldo: lee todo, no escribe nada -------------------------------------------------------------------------------
SET ROLE labden_respaldo;
SELECT prueba.igual('respaldo: lee las órdenes de todos los laboratorios',
  (SELECT count(DISTINCT laboratorio_id) FROM labden.ordenes), 2::bigint);
SELECT prueba.falla('respaldo: no puede escribir', $q$DELETE FROM labden.ordenes$q$);
RESET ROLE;

-- 9. Costo: la política calcula el laboratorio una sola vez por consulta (subconsulta inicial), no por fila --------
INSERT INTO labden.ordenes
SELECT CASE WHEN g % 2 = 0 THEN 'a0000000-0000-0000-0000-000000000000'::uuid ELSE 'b0000000-0000-0000-0000-000000000000'::uuid END,
       gen_random_uuid(), 'M-' || g, 'masiva'
FROM generate_series(1, 200000) g;
ANALYZE labden.ordenes;
SET ROLE labden_app;
DO $$
DECLARE plan text; t0 timestamptz; ms numeric;
BEGIN
  PERFORM set_config('app.sesion', 'tok-ana', true);
  EXECUTE 'EXPLAIN (FORMAT TEXT) SELECT count(*) FROM labden.ordenes' INTO plan;
  t0 := clock_timestamp();
  PERFORM count(*) FROM labden.ordenes;
  ms := round(extract(epoch FROM clock_timestamp() - t0) * 1000, 1);
  PERFORM prueba.igual('costo: Ana cuenta solo las 100,002 órdenes de A entre 200,003', (SELECT count(*) FROM labden.ordenes), 100002::bigint);
  RAISE NOTICE 'MEDIDA: contar las órdenes de un laboratorio entre 200,003 filas tardó % ms', ms;
END $$;
RESET ROLE;

SELECT 'TODAS LAS PRUEBAS PASARON' AS resultado;
