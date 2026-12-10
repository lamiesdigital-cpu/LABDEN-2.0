-- Evidencia de seguridad de BD para el PR de un cambio grande (AGENTS.md §4). Solo lectura.
-- Correr en el Postgres del CI o en uno local tras migrar; en producción solo lo corre David, pegando resultados sin
-- datos personales. Sustituir los nombres de tablas y funciones en los (...) y el rol de la app.

-- 1. RLS y permisos de las tablas tocadas
select c.relname, c.relrowsecurity, c.relforcerowsecurity, c.relacl,
       has_table_privilege('public', c.oid, 'SELECT,INSERT,UPDATE,DELETE') as public_cualquiera
from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relname in ('tabla_1', 'tabla_2');

-- 2. Políticas
select tablename, policyname, roles, cmd, qual is not null as tiene_using, with_check is not null as tiene_check
from pg_policies
where schemaname = 'public' and tablename in ('tabla_1', 'tabla_2');

-- 3. Funciones nuevas: SECURITY DEFINER y search_path
select proname, prosecdef, proconfig
from pg_proc
where pronamespace = 'public'::regnamespace and proname in ('funcion_1');

-- 4. El rol de la app sigue sin privilegios de más
select rolname, rolsuper, rolbypassrls from pg_roles where rolname = 'rol_de_la_app';

-- 5. Default privileges que podrían ampliar permisos
select * from pg_default_acl;

-- Supabase: además, el asesor de seguridad sin hallazgos nuevos
-- (supabase db advisors --local --type security, o el panel del proyecto).
