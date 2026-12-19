begin;

-- Existing pieces each occupy their own namesake slot. The partial unique
-- index also enforces one displayed piece per slot for concurrent requests.
create function public.furniture_slot(piece text) returns text
language sql immutable strict set search_path = '' as $$
  select case piece
    when 'cushion' then 'bed'
    when 'sunflowers' then 'tree'
    when 'record' then 'lamp'
    when 'rocker' then 'chair'
    when 'baking' then 'table'
    when 'painting' then 'shelf'
    when 'fireplace' then 'shelf'
    when 'aquarium' then 'shelf'
    else piece end;
$$;

create unique index one_placed_per_slot
  on public.pet_furniture(user_id,public.furniture_slot(item)) where placed;

-- Keep the previous balance calculation and extend only its price map.
create or replace function public.pet_shop() returns jsonb
language sql stable security definer set search_path = ''
as $$
  with base as (select public.base_pet_shop() as shop)
  select shop || jsonb_build_object(
    'prices',(shop->'prices') || '{"cushion":5,"sunflowers":10,"painting":10,"record":15,
      "rocker":15,"baking":20,"fireplace":25,"aquarium":30}'::jsonb,
    'variants', (select coalesce(jsonb_object_agg(item,variant),'{}'::jsonb)
      from public.pet_furniture where user_id=auth.uid())
  ) from base;
$$;

create or replace function public.furnish_pet(piece text, operation text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
  shop jsonb;
  cost integer;
begin
  if player is null then raise exception 'Sign in required'; end if;
  -- Serialize purchases on the same profile lock used by dish submissions.
  perform 1 from public.profiles where user_id = player for update;
  if not found then raise exception 'Player missing'; end if;
  shop := public.pet_shop();
  cost := (shop->'prices'->>piece)::integer;
  if cost is null then return 'invalid'; end if;
  if operation = 'buy' then
    if (shop->'owned') ? piece then return 'owned'; end if;
    if (shop->>'points')::bigint < cost then return 'insufficient'; end if;
  elsif operation in ('place','store') then
    if not ((shop->'owned') ? piece) then return 'unowned'; end if;
  else
    return 'invalid';
  end if;

  -- Only clear the previous piece once all checks pass. Never change its
  -- purchase price or saved appearance. The profile lock covers both writes.
  if operation in ('buy','place') then
    update public.pet_furniture set placed=false
      where user_id=player and placed and item<>piece
        and public.furniture_slot(item)=public.furniture_slot(piece);
  end if;
  if operation='buy' then
    insert into public.pet_furniture(user_id,item,paid) values (player,piece,cost);
    return 'bought';
  end if;
  update public.pet_furniture set placed=(operation='place') where user_id=player and item=piece;
  return operation;
end;
$$;

create or replace function public.style_furniture(piece text, operation text, finish text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
  result text;
begin
  if player is null then raise exception 'Sign in required'; end if;
  if finish is null or not coalesce(finish = any(case
    when piece in ('rug','table') then array['original','rose','sage','blue']
    when piece in ('tree','chair','cushion','sunflowers','painting','record','rocker','baking','fireplace','aquarium') then array['original','cream','rose','blue']
    when piece in ('lamp','shelf','bed') then array['original','cream','sage','blue']
  end),false) then return 'invalid'; end if;

  if operation = 'buy' then
    -- furnish_pet holds the profile lock to transaction end, including the update below.
    result := public.furnish_pet(piece,'buy');
    if result <> 'bought' then return result; end if;
  elsif operation = 'style' then
    perform 1 from public.profiles where user_id = player for update;
    if not found then raise exception 'Player missing'; end if;
    result := 'styled';
  else
    return 'invalid';
  end if;

  update public.pet_furniture set variant = finish where user_id = player and item = piece;
  if not found then
    if operation = 'buy' then raise exception 'Missing purchase'; end if;
    return 'unowned';
  end if;
  return result;
end;
$$;

-- First furnishing counts the whole inventory. Home sweet home counts the
-- original set only. Existing awards remain untouched.
create or replace function public.cooking_goals() returns table(id text, metric text, target int, weekly boolean)
language sql immutable set search_path = '' as $$
  values ('first','total',1,false), ('five','different',5,false), ('ten','different',10,false),
    ('breakfast','breakfasts',1,false), ('dinner','dinners',1,false), ('world','cuisines',5,false),
    ('rhythm','days',3,false), ('furnish','pieces',1,false), ('collection','originals',7,false),
    ('fifty','total',50,false), ('trio','total',3,true), ('explore','new_cuisines',1,true),
    ('morning','breakfasts',1,true), ('pick','recommended',1,true), ('taste','new_ingredients',1,true);
$$;

alter function public.cooking_metrics(uuid) rename to base_cooking_metrics;
create function public.cooking_metrics(player uuid)
returns table(period text, scores jsonb)
language sql stable set search_path = '' as $$
  select m.period, case when m.period='lifetime' then m.scores || jsonb_build_object(
    'originals',(select count(*) from public.pet_furniture where user_id=player
      and item in ('rug','lamp','tree','shelf','table','chair','bed')))
    else m.scores end
  from public.base_cooking_metrics(player) m;
$$;

revoke execute on function public.cooking_metrics(uuid), public.base_cooking_metrics(uuid),
  public.furniture_slot(text) from public, anon, authenticated;
commit;
