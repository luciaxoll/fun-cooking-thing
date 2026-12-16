begin;

-- Cosmetic unlocks use saved meals, independent of the furniture balance.
create function public.accessory_catalog() returns table(item text, dishes int)
language sql immutable set search_path = ''
as $$
  values ('bow',1), ('scarf',2), ('chef',3), ('glasses',4), ('bag',5), ('winter',6);
$$;

create table public.pet_accessories (
  user_id uuid not null references public.pets on delete cascade,
  item text not null,
  equipped boolean not null default false,
  primary key (user_id,item)
);
create unique index one_pet_accessory on public.pet_accessories(user_id) where equipped;
alter table public.pet_accessories enable row level security;
revoke all on public.pet_accessories from public, anon, authenticated;
grant select on public.pet_accessories to authenticated;
create policy own_accessories on public.pet_accessories for select to authenticated
  using (user_id = (select auth.uid()));

-- Both check-in functions already serialize on the player's profile.
create function public.unlock_pet_accessory() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.pet_accessories(user_id, item)
    select new.user_id, a.item from public.accessory_catalog() a
    where a.dishes = (select count(*) from (
      select 1 from public.check_ins where user_id = new.user_id
      limit (select max(dishes) + 1 from public.accessory_catalog())
    ) meals)
    on conflict do nothing;
  return new;
end;
$$;
create trigger unlock_pet_accessory after insert on public.check_ins
for each row execute function public.unlock_pet_accessory();

-- Install the trigger before backfill so no concurrent meal falls between them.
insert into public.pet_accessories(user_id,item)
  select history.user_id, a.item from
    (select user_id, count(*) as total from public.check_ins group by user_id) history
    join public.accessory_catalog() a on history.total >= a.dishes
  on conflict do nothing;

create function public.pet_companion() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'latest', (select recipe_title from public.check_ins where user_id = (select auth.uid())
      order by cooked_on desc, created_at desc, id desc limit 1),
    'equipped', coalesce(max(i.item) filter (where i.equipped), ''),
    'items', jsonb_agg(jsonb_build_object('id',a.item,'dishes',a.dishes,
      'owned',i.item is not null) order by a.dishes)
  )
  from public.accessory_catalog() a
  left join public.pet_accessories i on i.item = a.item and i.user_id = (select auth.uid());
$$;

create function public.style_pet(pet_name text, accessory text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
begin
  if player is null or accessory is null or pet_name is null or pet_name ~ '[[:cntrl:]]'
    or length(btrim(pet_name)) not between 1 and 32 then return false; end if;
  perform 1 from public.pets where user_id = player for update;
  if not found or (accessory <> '' and not exists (
    select 1 from public.pet_accessories where user_id = player and item = accessory
  )) then return false; end if;
  update public.pets set name = btrim(pet_name) where user_id = player;
  update public.pet_accessories set equipped = false where user_id = player and equipped;
  update public.pet_accessories set equipped = true where user_id = player and item = accessory;
  return true;
end;
$$;

revoke execute on function public.accessory_catalog(), public.unlock_pet_accessory(),
  public.pet_companion(), public.style_pet(text,text) from public, anon, authenticated;
grant execute on function public.accessory_catalog(), public.pet_companion(),
  public.style_pet(text,text) to authenticated;

commit;
