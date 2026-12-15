begin;

-- Retain old labels and grants for history. New recipes need no reward.
alter table public.recipes alter column reward drop not null;

create function public.recipe_progress() returns integer
language sql stable security invoker set search_path = ''
as $$
  select least(3, count(distinct recipe_id))::integer
  from public.check_ins where user_id = auth.uid();
$$;
revoke execute on function public.recipe_progress() from public, anon;
grant execute on function public.recipe_progress() to authenticated;

create or replace function public.record_check_in(target_recipe uuid, photo text, note text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
  zone text;
  dish_title text;
begin
  if player is null then raise exception 'Sign-in required'; end if;
  select timezone into strict zone from public.profiles where user_id = player for update;
  select title into dish_title from public.recipes where id = target_recipe and published;
  if not found then return 'recipe_unavailable'; end if;
  if split_part(photo,'/',1) is distinct from player::text
    or split_part(photo,'/',2) is distinct from 'dishes' then raise exception 'Invalid photo path'; end if;
  perform 1 from storage.objects where bucket_id = 'player-photos' and name = photo for share;
  if not found then raise exception 'Photo not found'; end if;

  insert into public.check_ins(user_id, recipe_id, recipe_title, photo_path, note, cooked_on)
  values (player, target_recipe, dish_title, photo, left(coalesce(note,''),500), (now() at time zone zone)::date)
  on conflict (user_id, cooked_on) do nothing;
  if not found then return 'already_checked_in'; end if;

  update public.pets set room_level = 2
  where user_id = player and room_level = 1 and public.recipe_progress() = 3;
  if found then return 'expanded'; end if;
  return 'saved';
end;
$$;

commit;
