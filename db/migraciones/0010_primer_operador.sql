-- 0010: el primer operador de la plataforma (plan de P3, 6.5 y 7.3; A11, Q9; GEN-011, GEN-036, ACC-006, ACC-081,
-- AUD-040; ADR-0008 sección 4). Una función que solo ejecuta `labden_dueno` (la corre `instalar`, paso 3). Sin tablas y
-- sin datos: el correo y el nombre llegan por variables de entorno a `instalar`, nunca escritos en una migración.

GRANT CREATE ON SCHEMA labden TO labden_funciones;
-- Crear la cuenta: solo correo y nombre, como `labden_auth` (0001); `activa` nace en su valor por defecto.
GRANT INSERT (correo, nombre) ON labden.cuentas TO labden_funciones;
CREATE POLICY funciones_crea ON labden.cuentas FOR INSERT TO labden_funciones WITH CHECK (true);
-- Saber si el operador ya activó su cuenta (Q9) y emitir el enlace, o invalidar el anterior marcándolo usado. Solo las
-- columnas que usa: ni los hashes de las contraseñas ni los de los enlaces, y `creado_en` la pone la base (0002), así
-- que nadie mueve el origen del tope de 15 minutos (revisor-seguridad, menor 1).
GRANT SELECT (persona_id) ON labden.credenciales TO labden_funciones;
GRANT SELECT (cuenta_id, tipo, usado_en) ON labden.enlaces TO labden_funciones;
GRANT INSERT (hash, tipo, cuenta_id, vence) ON labden.enlaces TO labden_funciones;
GRANT UPDATE (usado_en) ON labden.enlaces TO labden_funciones;

SET LOCAL ROLE labden_funciones;

-- A11: crea la cuenta sin contraseña y el operador, y un enlace `recuperacion` de 15 minutos (GEN-036) del que recibe
-- solo el `sha256`: el token nunca llega a la base. Repetible:
-- - si el operador ya existe con ese correo y aún sin contraseña, marca usados sus enlaces de recuperación abiertos (un
--   enlace nuevo invalida los anteriores del mismo tipo, ADR-0008 sección 4) y emite uno nuevo;
-- - si ese operador ya tiene contraseña, rechaza y no escribe nada (Q9);
-- - si hay otro operador, rechaza: los demás llegan por ADM, con el OK de David;
-- - si ya existe una cuenta con ese correo que no es operador, rechaza: la instalación no convierte una cuenta en
--   operador (el correo podría no ser de quien instala).
-- Deja en el registro de la cuenta que se emitió un enlace de recuperación (AUD-040). Los mensajes no repiten el correo.
CREATE FUNCTION labden.instalar_primer_operador(p_correo text, p_nombre text, p_enlace_hash bytea) RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_correo text := labden.normalizar_correo(p_correo);
  v_cuenta uuid;
  v_operador uuid;
  v_resultado text;
BEGIN
  IF v_correo IS NULL OR p_nombre IS NULL OR p_enlace_hash IS NULL THEN
    RAISE EXCEPTION 'faltan el correo, el nombre o el hash del enlace' USING ERRCODE = '22004';
  END IF;
  IF length(p_enlace_hash) <> 32 THEN
    RAISE EXCEPTION 'el hash del enlace debe medir 32 bytes' USING ERRCODE = '23514';
  END IF;
  -- Dos instalaciones a la vez no crean dos operadores: se ordenan aquí.
  PERFORM pg_advisory_xact_lock(hashtextextended('labden.instalar_primer_operador', 0));

  SELECT c.id INTO v_cuenta FROM labden.cuentas c WHERE c.correo = v_correo FOR UPDATE;
  SELECT o.persona_id INTO v_operador FROM labden.operadores o ORDER BY o.creado_en, o.persona_id LIMIT 1;

  IF v_operador IS NOT NULL AND v_operador IS DISTINCT FROM v_cuenta THEN
    RAISE EXCEPTION 'ya hay un operador; los demás se agregan por ADM' USING ERRCODE = '42501';
  END IF;
  IF v_operador IS NULL AND v_cuenta IS NOT NULL THEN
    RAISE EXCEPTION 'ya existe una cuenta con ese correo y no es operador' USING ERRCODE = '42501';
  END IF;

  IF v_operador IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM labden.credenciales cr WHERE cr.persona_id = v_operador) THEN
      RAISE EXCEPTION 'el operador ya activó su cuenta; el enlace de instalación ya no se emite' USING ERRCODE = '42501';
    END IF;
    UPDATE labden.enlaces SET usado_en = clock_timestamp()
     WHERE cuenta_id = v_operador AND tipo = 'recuperacion' AND usado_en IS NULL;
    v_resultado := 'reemitido';
  ELSE
    INSERT INTO labden.cuentas (correo, nombre) VALUES (v_correo, normalize(btrim(p_nombre), NFC)) RETURNING id INTO v_cuenta;
    INSERT INTO labden.operadores (persona_id) VALUES (v_cuenta);
    v_operador := v_cuenta;
    v_resultado := 'creado';
  END IF;

  -- `creado_en` toma su valor por defecto al insertar, después de calcular `vence`: el CHECK de 15 minutos se cumple.
  INSERT INTO labden.enlaces (hash, tipo, cuenta_id, vence)
  VALUES (p_enlace_hash, 'recuperacion', v_operador, clock_timestamp() + interval '15 minutes');
  PERFORM labden.escribir_registro_cuenta(v_operador, 'recuperacion_pedida');
  RETURN v_resultado;
END $$;

GRANT EXECUTE ON FUNCTION labden.instalar_primer_operador(text, text, bytea) TO labden_dueno;
-- Explícito en la migración: no depende de los privilegios por defecto que pone `instalar` (AGENTS.md §4).
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
