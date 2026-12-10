-- Tomado de Mi-espacio (supabase/tests/00000-ayudantes.sql). Copiar a supabase/tests/00000-ayudantes.sql.
-- Ayudantes para las pruebas de RLS. Este archivo no hace rollback: deja el
-- esquema `tests` en la base local para que los demás archivos lo usen.
create extension if not exists pgtap with schema extensions;
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

-- Crea un usuario en auth.users identificado por un alias ('ana', 'beto').
create or replace function tests.crear_usuario(alias text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevo uuid := gen_random_uuid();
begin
  -- Si el proyecto limita qué correos pueden registrarse, agrégalo aquí antes de crear el usuario.
  insert into auth.users (
    id, instance_id, aud, role, email,
    raw_user_meta_data, raw_app_meta_data, created_at, updated_at
  ) values (
    nuevo, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    alias || '@pruebas.local',
    jsonb_build_object('alias_prueba', alias), '{}'::jsonb, now(), now()
  );
  return nuevo;
end;
$$;

create or replace function tests.id_de(alias text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users where raw_user_meta_data ->> 'alias_prueba' = alias
$$;

-- Simula una petición de la API con la sesión del usuario: rol `authenticated`
-- y claims del JWT, que es lo que lee auth.uid(). Vale hasta el fin de la transacción.
create or replace function tests.autenticar_como(alias text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := tests.id_de(alias);
begin
  if uid is null then
    raise exception 'No existe el usuario de prueba %', alias;
  end if;
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text,
    true
  );
end;
$$;

-- Simula una petición sin sesión (clave anon).
create or replace function tests.como_anonimo()
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
end;
$$;

begin;
select plan(1);
select has_function('tests', 'autenticar_como', array['text'], 'Ayudantes de prueba instalados');
select * from finish();
commit;
