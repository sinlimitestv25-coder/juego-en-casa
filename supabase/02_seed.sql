-- Reemplazá v_owner_user_id por el UUID real de tu usuario en Authentication > Users.
do $$
declare
  v_owner_user_id uuid := '00000000-0000-0000-0000-000000000001';
  v_family_id     uuid := '11111111-1111-4111-8111-111111111101';
  v_parent_id     uuid := '22222222-2222-4222-8222-222222222201';
  v_kid_1_id      uuid := '22222222-2222-4222-8222-222222222202';
  v_kid_2_id      uuid := '22222222-2222-4222-8222-222222222203';
  v_kid_3_id      uuid := '22222222-2222-4222-8222-222222222204';
begin
  if not exists (select 1 from auth.users where id = v_owner_user_id) then
    raise exception 'El usuario % no existe en auth.users. Crealo primero o actualizá v_owner_user_id.', v_owner_user_id;
  end if;

  insert into public.families (id, owner_user_id, family_name)
  values (v_family_id, v_owner_user_id, 'Familia Taller de Mundos')
  on conflict (id) do update set family_name = excluded.family_name;

  insert into public.profiles (id, family_id, display_name, role, age_tier, avatar_config, energy_balance, play_minutes_balance, achievement_points, is_active)
  values
    (v_parent_id, v_family_id, 'Administración Familiar', 'parent', null, '{"style":"badge","color":"#f59e0b"}'::jsonb, 0, 0, 0, true),
    (v_kid_1_id, v_family_id, 'Explorador (6-8)', 'kid', '6_8', '{"style":"sprout","color":"#34d399"}'::jsonb, 25, 15, 10, true),
    (v_kid_2_id, v_family_id, 'Constructor (9-11)', 'kid', '9_11', '{"style":"gear","color":"#38bdf8"}'::jsonb, 30, 20, 15, true),
    (v_kid_3_id, v_family_id, 'Arquitecto (12+)', 'kid', '12_plus', '{"style":"compass","color":"#a78bfa"}'::jsonb, 35, 25, 20, true)
  on conflict (id) do nothing;

  insert into public.world_states (family_id, kid_id, current_zone, inventory, grid_data, active_projects, unlocked_items)
  values
    (v_family_id, v_kid_1_id, 'camp', '{"wood":15,"stone":10,"fiber":8}'::jsonb, '{"tiles":[],"chunks":{}}'::jsonb, '[]'::jsonb, '[]'::jsonb),
    (v_family_id, v_kid_2_id, 'camp', '{"wood":15,"stone":12,"fiber":6}'::jsonb, '{"tiles":[],"chunks":{}}'::jsonb, '[]'::jsonb, '[]'::jsonb),
    (v_family_id, v_kid_3_id, 'camp', '{"wood":18,"stone":15,"fiber":8}'::jsonb, '{"tiles":[],"chunks":{}}'::jsonb, '[]'::jsonb, '[]'::jsonb)
  on conflict (kid_id) do nothing;

  insert into public.missions (id, family_id, assigned_kid_id, title, description, category, recurrence, daily_cap, reward_resources, reward_energy, reward_minutes, reward_points, is_active, created_by)
  values
    ('33333333-3333-4333-8333-333333333301', v_family_id, v_kid_1_id, 'Guardar juguetes y dejar el piso despejado', 'Dejar juguetes y piezas en su lugar al terminar de jugar.', 'home', 'daily', 2, '{"wood":8,"stone":0,"fiber":4}'::jsonb, 0, 0, 5, true, v_parent_id),
    ('33333333-3333-4333-8333-333333333302', v_family_id, v_kid_1_id, 'Ayudar a poner o levantar la mesa', 'Llevar platos, vasos o servilletas con cuidado.', 'home', 'daily', 2, '{"wood":10,"stone":4,"fiber":4}'::jsonb, 0, 0, 6, true, v_parent_id),
    ('33333333-3333-4333-8333-333333333303', v_family_id, v_kid_1_id, 'Lectura corta o práctica de letras/números (15 min)', 'Leer en voz alta o practicar sumas/letras sencillas sin distracciones.', 'study', 'daily', 2, '{"wood":0,"stone":0,"fiber":0}'::jsonb, 20, 10, 8, true, v_parent_id),
    ('33333333-3333-4333-8333-333333333304', v_family_id, v_kid_2_id, 'Ordenar habitación y hacer la cama completa', 'Dejar ropa guardada, escritorio limpio y cama armada.', 'home', 'daily', 2, '{"wood":15,"stone":10,"fiber":6}'::jsonb, 0, 0, 12, true, v_parent_id),
    ('33333333-3333-4333-8333-333333333305', v_family_id, v_kid_2_id, 'Sacar residuos o ayudar en la cocina', 'Colaborar en una tarea doméstica completa asignada del día.', 'home', 'daily', 2, '{"wood":12,"stone":12,"fiber":8}'::jsonb, 0, 0, 10, true, v_parent_id),
    ('33333333-3333-4333-8333-333333333306', v_family_id, v_kid_2_id, 'Completar tarea escolar o bloque de estudio (25 min)', 'Resolver actividad escolar o repaso concentrado.', 'study', 'daily', 2, '{"wood":0,"stone":0,"fiber":0}'::jsonb, 35, 15, 14, true, v_parent_id),
    ('33333333-3333-4333-8333-333333333307', v_family_id, v_kid_3_id, 'Mantener espacio personal y colaborar en limpieza general', 'Ordenar su sector y apoyar en una tarea compartida del hogar.', 'home', 'daily', 2, '{"wood":20,"stone":18,"fiber":10}'::jsonb, 0, 0, 16, true, v_parent_id),
    ('33333333-3333-4333-8333-333333333308', v_family_id, v_kid_3_id, 'Estudio profundo o avance de proyecto escolar (35 min)', 'Avanzar en temas, resúmenes, práctica o entrega escolar.', 'study', 'daily', 2, '{"wood":0,"stone":0,"fiber":0}'::jsonb, 45, 20, 18, true, v_parent_id),
    ('33333333-3333-4333-8333-333333333309', v_family_id, null, 'Proyecto extra o ayuda especial de la semana', 'Meta puntual acordada en familia por un esfuerzo adicional.', 'special', 'weekly', 1, '{"wood":20,"stone":20,"fiber":15}'::jsonb, 30, 15, 25, true, v_parent_id)
  on conflict (id) do nothing;

  insert into public.rewards (id, family_id, title, description, reward_type, points_cost, is_active)
  values
    ('44444444-4444-4444-8444-444444444401', v_family_id, 'Farol Dorado para el Campamento', 'Premio en el juego: desbloquea un detalle especial para tu base.', 'in_game', 35, true),
    ('44444444-4444-4444-8444-444444444402', v_family_id, 'Elegir merienda o postre del día', 'Premio real: elegís la merienda o el postre dentro de lo acordado en casa.', 'real_life', 45, true),
    ('44444444-4444-4444-8444-444444444403', v_family_id, 'Elegir película o juego familiar', 'Premio real: elegís la película o el juego grupal de la tarde/noche.', 'real_life', 90, true),
    ('44444444-4444-4444-8444-444444444404', v_family_id, 'Actividad o salida especial acordada', 'Premio real: salida o actividad especial coordinada en familia.', 'real_life', 200, true)
  on conflict (id) do nothing;
end $$;
