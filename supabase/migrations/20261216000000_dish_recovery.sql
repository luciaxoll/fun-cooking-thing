begin;

-- Reserve a path before the Storage API removes the bytes. Only the RPC and
-- the check-in trigger may write/read these markers outside the owner's view.
create table public.dish_discards (
  user_id uuid not null references public.profiles on delete cascade,
  photo_path text primary key
);
alter table public.dish_discards enable row level security;
revoke all on public.dish_discards from public, anon, authenticated;
grant select on public.dish_discards to authenticated;
create policy own_discards on public.dish_discards for select to authenticated
  using (user_id = (select auth.uid()));

-- Seek within a single user's folder. Return 12 pending items plus one lookahead.
-- Storage and journal RLS both apply. The cursor is a filename, never a signed URL.
create function public.pending_dish_photos(after_file text default '')
returns table(photo_path text, discarding boolean, possible_copy boolean)
language sql stable security invoker set search_path = ''
as $$
  -- Old retries sometimes left different object names with identical bytes.
  -- Flag them for confirmation without banning intentional repeat dishes.
  select o.name, d.photo_path is not null,
    nullif(o.metadata->>'eTag', '') is not null and exists (
      select 1 from public.check_ins saved
      join storage.objects original on original.name = saved.photo_path
        and original.bucket_id = 'player-photos'
      where saved.user_id = (select auth.uid())
        and original.metadata->>'eTag' = o.metadata->>'eTag'
    )
  from storage.objects o
  left join public.dish_discards d on d.photo_path = o.name
  where o.bucket_id = 'player-photos'
    and o.name like (select auth.uid())::text || '/dishes/%'
    and o.name > (select auth.uid())::text || '/dishes/' || coalesce(after_file,'')
    and o.name ~ '/dishes/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.](jpg|png|webp)$'
    and not exists (select 1 from public.check_ins c where c.photo_path = o.name)
  order by o.name limit 13;
$$;

create function public.reserve_dish_discard(photo text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
begin
  if player is null or photo is null or photo !~ ('^' || player::text || '/dishes/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.](jpg|png|webp)$')
    then return false; end if;
  -- Both existing record functions take this same lock before inserting.
  perform 1 from public.profiles where user_id = player for update;
  if not found or exists (select 1 from public.check_ins where photo_path = photo)
    or not exists (select 1 from storage.objects where bucket_id = 'player-photos' and name = photo)
    then return false; end if;
  insert into public.dish_discards(user_id, photo_path) values (player, photo)
    on conflict do nothing;
  return true;
end;
$$;

create function public.guard_dish_discard() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.dish_discards where photo_path = new.photo_path) then
    raise exception 'Photo marked for removal';
  end if;
  return new;
end;
$$;
create trigger guard_dish_discard before insert on public.check_ins
for each row execute function public.guard_dish_discard();

revoke execute on function public.pending_dish_photos(text), public.reserve_dish_discard(text),
  public.guard_dish_discard() from public, anon, authenticated;
grant execute on function public.pending_dish_photos(text), public.reserve_dish_discard(text) to authenticated;

commit;
