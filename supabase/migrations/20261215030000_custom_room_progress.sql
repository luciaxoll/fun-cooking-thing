begin;

-- Keep catalog IDs stable across renames. Custom dishes use their saved names.
create or replace function public.recipe_progress() returns integer
language sql stable security invoker set search_path = ''
as $$
  select least(3, count(distinct coalesce(recipe_id::text, 'custom:' || lower(btrim(recipe_title)))))::integer
  from public.check_ins where user_id = auth.uid();
$$;

create or replace function public.record_custom_dish(
  title text, photo text, note text, dish_ingredients text[], dish_steps text[]
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
  zone text;
begin
  if player is null then raise exception 'Sign-in required'; end if;
  if title is null or length(btrim(title)) not between 1 and 120 then
    raise exception 'Invalid dish title';
  end if;
  if length(array_to_string(dish_ingredients, E'\n')) > 5000
    or length(array_to_string(dish_steps, E'\n')) > 5000 then
    raise exception 'Recipe is too long';
  end if;
  select timezone into strict zone from public.profiles where user_id = player for update;
  if split_part(photo,'/',1) is distinct from player::text
    or split_part(photo,'/',2) is distinct from 'dishes' then raise exception 'Invalid photo path'; end if;
  perform 1 from storage.objects where bucket_id = 'player-photos' and name = photo for share;
  if not found then raise exception 'Photo not found'; end if;

  insert into public.check_ins(user_id, recipe_title, photo_path, note, cooked_on, ingredients, steps)
  values (player, btrim(title), photo, left(coalesce(note,''),500), (now() at time zone zone)::date,
    coalesce(dish_ingredients, '{}'), coalesce(dish_steps, '{}'))
  on conflict (photo_path) do nothing;
  if not found then return 'photo_already_saved'; end if;
  update public.pets set room_level = 2
  where user_id = player and room_level = 1 and public.recipe_progress() = 3;
  if found then return 'expanded'; end if;
  return 'saved';
end;
$$;

-- Credit existing dishes immediately without touching the journal or points.
update public.pets set room_level = 2
where room_level = 1 and user_id in (
  select user_id from public.check_ins
  group by user_id
  having count(distinct coalesce(recipe_id::text, 'custom:' || lower(btrim(recipe_title)))) >= 3
);

commit;
