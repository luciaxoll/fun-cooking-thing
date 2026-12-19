begin;
set local lock_timeout = '5s';
lock table public.check_ins in share row exclusive mode;
lock table public.pet_accessories in share row exclusive mode;

create or replace function public.accessory_catalog() returns table(item text, dishes int)
language sql immutable set search_path = '' as $$
  values ('bow',1), ('scarf',2), ('chef',3), ('glasses',4), ('bag',5), ('winter',6),
    ('apron',7), ('strawberry',8), ('hearts',9), ('bandana',10), ('mushroom',12),
    ('sweater',15), ('flowers',18), ('mask',20), ('bowtie',25), ('raincoat',30),
    ('beret',40), ('golden',60);
$$;

create function public.accessory_slot(piece text) returns text
language sql immutable strict set search_path = '' as $$
  select case
    when piece in ('bow','chef','winter','strawberry','mushroom','flowers','beret','golden') then 'head'
    when piece in ('glasses','hearts','mask') then 'eyes'
    when piece in ('scarf','bandana','bowtie') then 'neck'
    when piece in ('bag','apron','sweater','raincoat') then 'body'
  end;
$$;

create unique index one_per_accessory_slot on public.pet_accessories
  (user_id, public.accessory_slot(item)) where equipped;
drop index public.one_pet_accessory;

-- A multi-row check-in can cross several thresholds at once. Grant all due items.
create or replace function public.unlock_pet_accessory() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.pet_accessories(user_id,item)
    select new.user_id,a.item from public.accessory_catalog() a
    where a.dishes <= (select count(*) from (
      select 1 from public.check_ins where user_id=new.user_id
      limit (select max(dishes) from public.accessory_catalog())
    ) meals)
    on conflict do nothing;
  return new;
end;
$$;

-- Credit existing dishes without changing equipped rows.
insert into public.pet_accessories(user_id,item)
  select h.user_id, a.item from
    (select user_id,count(*) total from public.check_ins group by user_id) h
    join public.accessory_catalog() a on h.total >= a.dishes
  on conflict do nothing;

create or replace function public.pet_companion() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'latest', (select recipe_title from public.check_ins where user_id = (select auth.uid())
      order by cooked_on desc,created_at desc,id desc limit 1),
    'equipped', coalesce(max(i.item) filter (where i.equipped),''),
    'outfit', coalesce(jsonb_agg(i.item order by a.dishes) filter (where i.equipped),'[]'::jsonb),
    'items',jsonb_agg(jsonb_build_object('id',a.item,'dishes',a.dishes,
      'owned',i.item is not null) order by a.dishes))
  from public.accessory_catalog() a
  left join public.pet_accessories i on i.item=a.item and i.user_id=(select auth.uid());
$$;

create function public.dress_pet(pet_name text, outfit text[]) returns boolean
language plpgsql security definer set search_path = '' as $$
declare player uuid := auth.uid();
begin
  if player is null or pet_name is null or pet_name ~ '[[:cntrl:]]'
    or length(btrim(pet_name)) not between 1 and 32 or outfit is null
    or cardinality(outfit)>4 then return false; end if;
  perform 1 from public.pets where user_id=player for update;
  if not found then return false; end if;
  -- Every requested ID must be owned, recognized, and occupy a different slot.
  if cardinality(outfit) <> (select count(distinct public.accessory_slot(item))
    from public.pet_accessories where user_id=player and item=any(outfit))
    then return false; end if;
  update public.pets set name=btrim(pet_name) where user_id=player;
  update public.pet_accessories set equipped=false where user_id=player and equipped;
  update public.pet_accessories set equipped=true where user_id=player and item=any(outfit);
  return true;
end;
$$;
revoke execute on function public.accessory_slot(text),public.dress_pet(text,text[]) from public,anon,authenticated;
grant execute on function public.dress_pet(text,text[]) to authenticated;
commit;
