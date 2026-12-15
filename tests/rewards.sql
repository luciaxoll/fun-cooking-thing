-- Run in an isolated test database with the project migrations installed.
begin;
do $$
declare
  player uuid := gen_random_uuid();
  other_player uuid := gen_random_uuid();
  recipe uuid := '00000000-0000-4000-8000-000000000101';
  photo text := player::text || '/dishes/';
begin
  insert into auth.users(id) values (player), (other_player);
  perform set_config('request.jwt.claim.sub', player::text, true);
  insert into storage.objects(bucket_id,name)
    select 'player-photos',photo || i from generate_series(1,5) i;
  assert (public.pet_shop()->>'points')::int = 0;
  assert public.furnish_pet('rug','buy') = 'insufficient';
  assert public.furnish_pet('lamp','place') = 'unowned';
  assert public.furnish_pet('invented','buy') = 'invalid';
  assert public.record_custom_dish('Soup',photo || '1','','{}','{}') = 'saved';
  assert (public.pet_shop()->>'points')::int = 5;
  assert public.record_check_in(recipe,photo || '2','') = 'already_checked_in';
  assert (public.pet_shop()->>'points')::int = 5;
  update public.check_ins set cooked_on = cooked_on - 4 where user_id = player;
  assert public.record_check_in(recipe,photo || '2','') = 'saved';
  assert (public.pet_shop()->>'points')::int = 10;
  update public.check_ins set cooked_on = cooked_on - 3 where photo_path = photo || '2';
  assert public.record_check_in(recipe,photo || '3','') = 'saved';
  assert public.record_custom_dish('Repeat',photo || '4','','{}','{}') = 'already_checked_in';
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
  assert public.recipe_progress() = 1;
  update public.check_ins set cooked_on = cooked_on - 2 where photo_path = photo || '3';
  assert public.record_check_in('00000000-0000-4000-8000-000000000102',photo || '4','') = 'saved';
  assert public.recipe_progress() = 2;
  update public.check_ins set cooked_on = cooked_on - 1 where photo_path = photo || '4';
  insert into public.recipes(title,ingredients,steps,servings,meals,cuisines,goals,published,recommended_week)
  values ('Weekly soup','{Water}','{Boil}',1,'{Lunch}','{Other}','{Everyday}',true,date '2026-12-14')
  returning id into recipe;
  assert public.record_check_in(recipe,photo || '5','') = 'expanded';
  assert public.recipe_progress() = 3;
  assert (select room_level from public.pets where user_id = player) = 2;
  assert (public.pet_shop()->>'points')::int = 10;
  assert not exists (select 1 from public.reward_grants where user_id = player);
  perform set_config('request.jwt.claim.sub', other_player::text, true);
  assert public.recipe_progress() = 0;
  assert public.pet_shop()->'owned' = '{}'::jsonb;
  assert public.furnish_pet('rug','store') = 'unowned';
  assert not has_table_privilege('authenticated','public.pet_furniture','insert,update,delete');
  assert not has_function_privilege('anon','public.furnish_pet(text,text)','execute');
end;
$$;
rollback;
