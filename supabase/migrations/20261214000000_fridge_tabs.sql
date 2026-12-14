begin;

alter table public.recipes add column recommended_week date
  check (extract(isodow from recommended_week) = 1);
grant select (recommended_week) on public.recipes to anon, authenticated;

alter table public.check_ins
  alter column recipe_id drop not null,
  add column ingredients text[] not null default '{}',
  add column steps text[] not null default '{}';

update public.check_ins as entry
set ingredients = recipe.ingredients, steps = recipe.steps
from public.recipes as recipe
where entry.recipe_id = recipe.id;

create function public.snapshot_check_in_recipe() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.recipe_id is not null then
    select ingredients, steps into new.ingredients, new.steps
    from public.recipes where id = new.recipe_id;
  end if;
  return new;
end;
$$;

create trigger snapshot_check_in_recipe
before insert on public.check_ins
for each row execute function public.snapshot_check_in_recipe();

create function public.record_custom_dish(
  title text, photo text, note text, dish_ingredients text[], dish_steps text[]
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
  zone text;
  check_id uuid;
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
  on conflict (user_id, cooked_on) do nothing returning id into check_id;
  if check_id is null then return 'already_checked_in'; end if;
  return 'saved';
end;
$$;

revoke execute on function public.record_custom_dish(text,text,text,text[],text[]) from public, anon, authenticated;
grant execute on function public.record_custom_dish(text,text,text,text[],text[]) to authenticated;

commit;
