-- 0011: identificador retirado (plan de P4, sección 4; GEN-042, condición A2 del plan general; ADR-0008 sección 6 y
-- la enmienda de D-P4-4 (a)). Una función, sin tablas ni datos.
--
-- `sesion_retirada()` responde solo sí o no: si el token de `app.sesion` es el de una sesión retirada **fuera** de la
-- gracia de 30 segundos. La API la pregunta cuando no hay sesión válida, para avisar al servicio de inicio de sesión
-- de que alguien reutilizó un identificador viejo (GEN-042). No devuelve la persona, el laboratorio ni ninguna hora, no
-- recibe argumentos y no escribe. Saber que un token está retirado solo le sirve a quien ya tiene ese token.
--
-- La gracia es la misma de `sesion_resolver` en 0003 (`retirada_en > clock_timestamp() - interval '30 seconds'`):
-- aquí va su complemento exacto, `retirada_en <= clock_timestamp() - interval '30 seconds'`, para que no haya hueco ni
-- solape en el borde. Si la gracia cambia, cambian las dos en la misma migración (plan de P4, sección 11; la prueba 24
-- ancla las dos).

GRANT CREATE ON SCHEMA labden TO labden_funciones;
SET LOCAL ROLE labden_funciones;

CREATE FUNCTION labden.sesion_retirada() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM labden.sesiones s
     WHERE s.token_hash = sha256(convert_to(nullif(current_setting('app.sesion', true), ''), 'UTF8'))
       AND s.retirada_en IS NOT NULL
       AND s.retirada_en <= clock_timestamp() - interval '30 seconds')
$$;

-- Solo la aplicación: `labden_auth` comprueba el hash por su cuenta en P5.
REVOKE EXECUTE ON FUNCTION labden.sesion_retirada() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION labden.sesion_retirada() TO labden_app;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
