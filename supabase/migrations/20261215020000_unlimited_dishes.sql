begin;

alter table public.check_ins drop constraint check_ins_user_id_cooked_on_key;

-- Preserve historical repeats and all points earned before this change.
create index check_ins_player_recipe_idx on public.check_ins (user_id, recipe_id)
  where recipe_id is not null;
create index check_ins_journal_idx on public.check_ins (user_id, cooked_on desc, created_at desc, id desc);

create or replace function public.record_check_in(target_recipe uuid, photo text, note text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
  zone text;
  dish_title text;
  recommended boolean;
begin
  if player is null then raise exception 'Sign-in required'; end if;
  -- Serialize saves for this player before checking their full recipe history.
  select timezone into strict zone from public.profiles where user_id = player for update;
  select title, recommended_week is not null into dish_title, recommended
  from public.recipes where id = target_recipe and published for share;
  if not found then return 'recipe_unavailable'; end if;
  if recommended and exists (
    select 1 from public.check_ins where user_id = player and recipe_id = target_recipe
  ) then return 'recipe_already_saved'; end if;
  if split_part(photo,'/',1) is distinct from player::text
    or split_part(photo,'/',2) is distinct from 'dishes' then raise exception 'Invalid photo path'; end if;
  perform 1 from storage.objects where bucket_id = 'player-photos' and name = photo for share;
  if not found then raise exception 'Photo not found'; end if;

  insert into public.check_ins(user_id, recipe_id, recipe_title, photo_path, note, cooked_on)
  values (player, target_recipe, dish_title, photo, left(coalesce(note,''),500), (now() at time zone zone)::date);

  update public.pets set room_level = 2
  where user_id = player and room_level = 1 and public.recipe_progress() = 3;
  if found then return 'expanded'; end if;
  return 'saved';
end;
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
  return 'saved';
end;
$$;

commit;
