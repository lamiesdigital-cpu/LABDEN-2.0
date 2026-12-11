-- Evidencia de seguridad de BD para el PR de un cambio grande (AGENTS.md §4; plan de P3, sección 9). Solo lectura y sin
-- nombres de tablas fijos: recorre el catálogo del esquema `labden`, de modo que cada PR pega su salida tal cual.
-- Se corre con psql (usa \echo). Cuenta que lea el catálogo (basta `labden_respaldo`) en una base nueva ya migrada: el CI, el arnés o una
-- local. En producción solo la corre David y pega el resultado sin datos personales. Esta consulta no lee datos de
-- laboratorios: solo el catálogo y `labden.migraciones_aplicadas`.
-- Cómo leerla: cada bloque dice qué debe salir. Lo que se espera «vacío» y no lo está es un hallazgo del PR; lo demás se
-- compara con `pruebas/con-base/apoyo/matriz-esperada.json` y con la sección 5.3 y 7 del plan de P3.

\echo '== 1. Cuentas: ninguna es superusuario ni salta la seguridad por filas (esperado: las cinco de labden_*, ninguna superusuario ni con BYPASSRLS)'
SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolreplication, rolcanlogin
  FROM pg_roles WHERE rolname LIKE 'labden\_%' ORDER BY rolname;

\echo '== 2. Todos los roles del servidor con rolsuper o rolbypassrls (esperado: solo los del propio servidor, ninguno labden_*)'
SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolsuper OR rolbypassrls ORDER BY rolname;

\echo '== 3. Pertenencias entre roles (esperado: solo labden_dueno -> labden_funciones, SET sí, INHERIT no, ADMIN no; T3)'
SELECT pg_get_userbyid(m.roleid) AS rol, pg_get_userbyid(m.member) AS miembro, m.inherit_option, m.set_option, m.admin_option
  FROM pg_auth_members m
 WHERE pg_get_userbyid(m.roleid) LIKE 'labden\_%' OR pg_get_userbyid(m.member) LIKE 'labden\_%'
 ORDER BY 1, 2;

\echo '== 4. Tablas de labden: dueña, seguridad por filas y si llevan laboratorio_id'
SELECT c.relname AS tabla, pg_get_userbyid(c.relowner) AS duena, c.relrowsecurity AS rls, c.relforcerowsecurity AS forzada,
       EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'laboratorio_id' AND NOT a.attisdropped) AS con_laboratorio_id
  FROM pg_class c WHERE c.relnamespace = 'labden'::regnamespace AND c.relkind = 'r' ORDER BY 1;

\echo '== 5. Tablas SIN FORCE ROW LEVEL SECURITY (esperado: exactamente la lista tablasGlobales de matriz-esperada.json)'
SELECT c.relname AS tabla_sin_force
  FROM pg_class c WHERE c.relnamespace = 'labden'::regnamespace AND c.relkind = 'r' AND NOT c.relforcerowsecurity ORDER BY 1;

\echo '== 6. Tablas con laboratorio_id y sin seguridad por filas (esperado: solo la lista cerrada de excepciones de apoyo/fabricas.ts)'
SELECT c.relname AS tabla
  FROM pg_class c
 WHERE c.relnamespace = 'labden'::regnamespace AND c.relkind = 'r' AND NOT (c.relrowsecurity AND c.relforcerowsecurity)
   AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'laboratorio_id' AND NOT a.attisdropped)
 ORDER BY 1;

\echo '== 7. Políticas: una fila por política (USING y WITH CHECK presentes o no)'
SELECT tablename, policyname, roles, cmd, qual IS NOT NULL AS tiene_using, with_check IS NOT NULL AS tiene_check
  FROM pg_policies WHERE schemaname = 'labden' ORDER BY tablename, policyname;

\echo '== 8. Tablas con seguridad por filas SIN política de lectura para labden_respaldo (esperado: vacío; C4)'
SELECT c.relname AS tabla_sin_respaldo_lee
  FROM pg_class c
 WHERE c.relnamespace = 'labden'::regnamespace AND c.relkind = 'r' AND c.relrowsecurity
   AND NOT EXISTS (SELECT 1 FROM pg_policies p WHERE p.schemaname = 'labden' AND p.tablename = c.relname
                      AND p.policyname = 'respaldo_lee' AND 'labden_respaldo' = ANY (p.roles::text[]) AND p.cmd = 'SELECT')
 ORDER BY 1;

\echo '== 9. Privilegios de tabla por cuenta, sin contar a la dueña (esperado: la matriz; nada para PUBLIC)'
SELECT c.relname AS tabla, CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS cuenta,
       string_agg(a.privilege_type, ', ' ORDER BY a.privilege_type) AS privilegios
  FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
 WHERE c.relnamespace = 'labden'::regnamespace AND c.relkind = 'r' AND a.grantee <> c.relowner
 GROUP BY 1, 2 ORDER BY 1, 2;

\echo '== 10. Permisos por columna (esperado: la matriz; labden_app nada en las tablas globales)'
SELECT c.relname AS tabla, CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS cuenta,
       a.privilege_type AS privilegio, string_agg(t.attname, ', ' ORDER BY t.attnum) AS columnas
  FROM pg_class c JOIN pg_attribute t ON t.attrelid = c.oid AND t.attnum > 0 AND NOT t.attisdropped, aclexplode(t.attacl) a
 WHERE c.relnamespace = 'labden'::regnamespace AND c.relkind = 'r' AND a.grantee <> c.relowner
 GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;

\echo '== 11. Funciones: dueña, SECURITY DEFINER, search_path y quién la ejecuta (esperado: la lista cerrada de 5.3 y 7)'
\echo '   «sin_sesion_ni_fila» = verdadero cuando el cuerpo no usa la sesión ni la fila del disparador: revisar a mano si cruza laboratorios'
SELECT format('%s(%s)', p.proname, pg_get_function_identity_arguments(p.oid)) AS funcion,
       pg_get_userbyid(p.proowner) AS duena, p.prosecdef AS definer,
       (SELECT cfg FROM unnest(coalesce(p.proconfig, '{}')) cfg WHERE cfg LIKE 'search_path=%') AS search_path,
       coalesce((SELECT string_agg(DISTINCT CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END, ', ')
                   FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  WHERE a.privilege_type = 'EXECUTE' AND a.grantee <> p.proowner), '(nadie)') AS ejecutan,
       p.prosrc !~* '(sesion_vigente|sesion_resolver|laboratorio_actual|app\.sesion|\mNEW\M|\mOLD\M)' AS sin_sesion_ni_fila
  FROM pg_proc p WHERE p.pronamespace = 'labden'::regnamespace AND p.prokind = 'f' ORDER BY 1;

\echo '== 12. Funciones SIN SECURITY DEFINER, sin search_path fijo o con dueña distinta de labden_funciones (esperado: vacío)'
SELECT p.proname FROM pg_proc p
 WHERE p.pronamespace = 'labden'::regnamespace AND p.prokind = 'f'
   AND (NOT p.prosecdef OR pg_get_userbyid(p.proowner) <> 'labden_funciones'
        OR NOT EXISTS (SELECT 1 FROM unnest(coalesce(p.proconfig, '{}')) cfg WHERE cfg LIKE 'search_path=%'))
 ORDER BY 1;

\echo '== 13. Funciones ejecutables por PUBLIC (esperado: vacío)'
SELECT p.proname FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
 WHERE p.pronamespace = 'labden'::regnamespace AND p.prokind = 'f' AND a.privilege_type = 'EXECUTE' AND a.grantee = 0
 ORDER BY 1;

\echo '== 14. Privilegios por defecto (pg_default_acl): ninguno concede a PUBLIC (esperado: solo la entrada de labden_funciones que quita EXECUTE a PUBLIC)'
SELECT pg_get_userbyid(d.defaclrole) AS rol, d.defaclnamespace::regnamespace::text AS esquema, d.defaclobjtype AS tipo, d.defaclacl
  FROM pg_default_acl d ORDER BY 1, 2, 3;

\echo '== 15. Ajustes por cuenta (esperado: labden_app con sus límites de tiempo)'
SELECT rolname, rolconfig FROM pg_roles WHERE rolname LIKE 'labden\_%' AND rolconfig IS NOT NULL ORDER BY 1;

\echo '== 16. Conexión y esquema: PUBLIC sin privilegios en la base ni en public (esperado: sin filas PUBLIC con CREATE o TEMP)'
SELECT datname, datacl FROM pg_database WHERE datname = current_database();
SELECT nspname, nspacl FROM pg_namespace WHERE nspname IN ('public', 'labden') ORDER BY 1;

\echo '== 17. Migraciones aplicadas'
SELECT numero, nombre, left(suma_sha256, 12) AS suma FROM labden.migraciones_aplicadas ORDER BY numero;
