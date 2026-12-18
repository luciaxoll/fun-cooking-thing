begin;

alter table public.pet_furniture add column variant text not null default 'original';

-- Keep the existing price and balance calculation in one place.
alter function public.pet_shop() rename to base_pet_shop;
revoke execute on function public.base_pet_shop() from public, anon, authenticated;

create function public.pet_shop() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select public.base_pet_shop() || jsonb_build_object('variants',
    coalesce(jsonb_object_agg(item, variant), '{}'::jsonb))
  from public.pet_furniture where user_id = auth.uid();
$$;

create function public.style_furniture(piece text, operation text, finish text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
  result text;
begin
  if player is null then raise exception 'Sign in required'; end if;
  if finish is null or not coalesce(finish = any(case
    when piece in ('rug','table') then array['original','rose','sage','blue']
    when piece in ('tree','chair') then array['original','cream','rose','blue']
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

revoke execute on function public.pet_shop(), public.style_furniture(text,text,text) from public, anon, authenticated;
grant execute on function public.pet_shop(), public.style_furniture(text,text,text) to authenticated;
commit;
