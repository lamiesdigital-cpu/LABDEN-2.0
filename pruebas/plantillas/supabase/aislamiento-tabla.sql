-- Tomado de Mi-espacio. Requiere pruebas/plantillas/supabase/00000-ayudantes.sql.
-- Plantilla: copiar a supabase/tests/NNNNN-<tabla>.sql por cada tabla con datos
-- de usuario y cambiar `actividades`, sus columnas y los valores de ejemplo.
begin;
select plan(8);

select tests.crear_usuario('ana');
select tests.crear_usuario('beto');

-- Datos de partida, insertados como postgres (sin RLS).
insert into public.actividades (id, user_id, titulo) values
  ('00000000-0000-0000-0000-00000000000a', tests.id_de('ana'), 'De Ana'),
  ('00000000-0000-0000-0000-00000000000b', tests.id_de('beto'), 'De Beto');

-- Ana ve solo lo suyo.
select tests.autenticar_como('ana');
select results_eq(
  $$ select titulo from public.actividades $$,
  $$ values ('De Ana'::text) $$,
  'Ana solo ve sus actividades'
);

-- Ana no puede modificar ni borrar lo de Beto (RLS filtra: 0 filas afectadas).
select is_empty(
  $$ update public.actividades set titulo = 'x'
     where id = '00000000-0000-0000-0000-00000000000b' returning id $$,
  'Ana no puede editar actividades de Beto'
);
select is_empty(
  $$ delete from public.actividades
     where id = '00000000-0000-0000-0000-00000000000b' returning id $$,
  'Ana no puede borrar actividades de Beto'
);

-- Ana no puede crear filas a nombre de Beto (with check).
select throws_ok(
  format(
    $$ insert into public.actividades (user_id, titulo) values (%L, 'Suplantación') $$,
    tests.id_de('beto')
  ),
  '42501',
  null,
  'Ana no puede insertar con el user_id de Beto'
);

-- Ana no puede pasarse una fila suya a Beto.
select throws_ok(
  format(
    $$ update public.actividades set user_id = %L
       where id = '00000000-0000-0000-0000-00000000000a' $$,
    tests.id_de('beto')
  ),
  '42501',
  null,
  'Ana no puede transferir una actividad a Beto'
);

-- Ana sí puede crear y editar lo suyo.
select lives_ok(
  format(
    $$ insert into public.actividades (user_id, titulo) values (%L, 'Nueva') $$,
    tests.id_de('ana')
  ),
  'Ana puede crear actividades propias'
);
select isnt_empty(
  $$ update public.actividades set titulo = 'Editada'
     where id = '00000000-0000-0000-0000-00000000000a' returning id $$,
  'Ana puede editar sus actividades'
);

-- Sin sesión no hay acceso.
select tests.como_anonimo();
select throws_ok(
  $$ select * from public.actividades $$,
  '42501',
  null,
  'anon no puede leer actividades'
);

select * from finish();
rollback;
