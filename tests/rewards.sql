-- Run in an isolated test database with the project migrations installed.
begin;
do $$
declare
  player uuid := gen_random_uuid();
  other_player uuid := gen_random_uuid();
  custom_player uuid := gen_random_uuid();
  recipe uuid := '00000000-0000-4000-8000-000000000101';
  photo text := player::text || '/dishes/';
begin
  insert into auth.users(id) values (player), (other_player), (custom_player);
  perform set_config('request.jwt.claim.sub', player::text, true);
  insert into storage.objects(bucket_id,name)
    select 'player-photos',photo || i from generate_series(1,10) i;
  assert (public.pet_shop()->>'points')::int = 0;
  assert public.furnish_pet('rug','buy') = 'insufficient';
  assert public.furnish_pet('lamp','place') = 'unowned';
  assert public.furnish_pet('invented','buy') = 'invalid';
  assert public.record_custom_dish('Soup',photo || '1','','{}','{}') = 'saved';
  assert public.recipe_progress() = 1;
  assert (public.pet_shop()->>'points')::int = 5;
  assert public.record_check_in(recipe,photo || '2','') = 'saved';
  assert (public.pet_shop()->>'points')::int = 10;
  assert public.record_custom_dish('  SOUP  ',photo || '3','','{}','{}') = 'saved';
  assert public.record_custom_dish('Soup',photo || '3','','{}','{}') = 'photo_already_saved';
  assert (public.pet_shop()->>'points')::int = 15;
  assert public.furnish_pet('rug','buy') = 'bought';
  assert public.furnish_pet('rug','buy') = 'owned';
  assert public.furnish_pet('rug','store') = 'store';
  assert public.pet_shop()->'owned'->>'rug' = 'false';
  assert public.furnish_pet('rug','place') = 'place';
  assert public.pet_shop()->'owned'->>'rug' = 'true';
  assert (public.pet_shop()->>'points')::int = 10;
  assert public.furnish_pet('table','buy') = 'bought';
  assert public.furnish_pet('lamp','buy') = 'insufficient';
  assert (public.pet_shop()->>'points')::int = 0;
  assert public.recipe_progress() = 2;
  assert (select room_level from public.pets where user_id = player) = 1;
  update public.recipes set recommended_week = date '2026-12-14'
  where id = '00000000-0000-4000-8000-000000000102';
  assert public.record_check_in('00000000-0000-4000-8000-000000000102',photo || '4','') = 'expanded';
  assert public.recipe_progress() = 3;
  insert into public.recipes(title,ingredients,steps,servings,meals,cuisines,goals,published,recommended_week)
  values ('Weekly soup','{Water}','{Boil}',1,'{Lunch}','{Other}','{Everyday}',true,date '2026-12-14')
  returning id into recipe;
  assert public.record_check_in(recipe,photo || '5','') = 'saved';
  assert (select count(distinct cooked_on) from public.check_ins where user_id = player) = 1;
  assert public.record_check_in(recipe,photo || '6','') = 'recipe_already_saved';
  update public.check_ins set cooked_on = cooked_on - 7 where photo_path = photo || '5';
  update public.recipes set recommended_week = date '2026-12-21' where id = recipe;
  assert public.record_check_in(recipe,photo || '6','') = 'recipe_already_saved';
  assert public.recipe_progress() = 3;
  assert (select room_level from public.pets where user_id = player) = 2;
  assert (public.pet_shop()->>'points')::int = 10;
  assert public.record_custom_dish('Weekly soup',photo || '7','','{}','{}') = 'saved';
  assert public.record_custom_dish('Weekly soup',photo || '8','','{}','{}') = 'saved';
  assert public.record_check_in('00000000-0000-4000-8000-000000000101',photo || '9','') = 'saved';
  assert (public.pet_shop()->>'points')::int = 25;
  assert not exists (select 1 from public.reward_grants where user_id = player);
  perform set_config('request.jwt.claim.sub', other_player::text, true);
  assert public.recipe_progress() = 0;
  photo := other_player::text || '/dishes/1';
  insert into storage.objects(bucket_id,name) values ('player-photos',photo);
  assert public.record_check_in(recipe,photo,'') = 'saved';
  assert (public.pet_shop()->>'points')::int = 5;
  assert public.pet_shop()->'owned' = '{}'::jsonb;
  assert public.furnish_pet('rug','store') = 'unowned';
  assert public.recipe_progress() = 1;
  assert (select count(*) from public.check_ins where user_id = other_player) = 1;
  assert not has_table_privilege('authenticated','public.check_ins','insert,update,delete');
  assert not has_function_privilege('anon','public.record_check_in(uuid,text,text)','execute');
  assert not has_function_privilege('anon','public.record_custom_dish(text,text,text,text[],text[])','execute');
  perform set_config('request.jwt.claim.sub', custom_player::text, true);
  photo := custom_player::text || '/dishes/';
  insert into storage.objects(bucket_id,name)
    select 'player-photos',photo || i from generate_series(1,4) i;
  assert public.record_custom_dish('Soup',photo || '1','','{}','{}') = 'saved';
  assert public.record_custom_dish('Salad',photo || '2','','{}','{}') = 'saved';
  assert public.recipe_progress() = 2;
  assert public.record_custom_dish('Noodles',photo || '3','','{}','{}') = 'expanded';
  assert (select room_level from public.pets where user_id = custom_player) = 2;
  assert public.record_custom_dish('Cake',photo || '4','','{}','{}') = 'saved';
  assert public.recipe_progress() = 3;
  assert (public.pet_shop()->>'points')::int = 20;
  assert not has_table_privilege('authenticated','public.pet_furniture','insert,update,delete');
  assert not has_function_privilege('anon','public.furnish_pet(text,text)','execute');
end;
$$;
rollback;
