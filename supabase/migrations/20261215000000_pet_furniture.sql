begin;

create table public.pet_furniture (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  item text not null,
  paid integer not null check (paid > 0),
  placed boolean not null default true,
  primary key (user_id, item)
);
alter table public.pet_furniture enable row level security;
revoke all on public.pet_furniture from public, anon, authenticated;

-- Each committed check-in is worth five points, including existing dishes.
create function public.pet_shop() returns jsonb
language sql stable security definer set search_path = ''
as $$
  with earnings as (
    select count(*) as dishes from public.check_ins where user_id = auth.uid()
  ), inventory as (
    select coalesce(sum(paid), 0) as spent,
      coalesce(jsonb_object_agg(item, placed), '{}'::jsonb) as owned
    from public.pet_furniture where user_id = auth.uid()
  )
  select jsonb_build_object(
    'dishes', dishes, 'points', dishes * 5 - spent, 'owned', owned,
    'prices', '{"rug":5,"lamp":5,"table":10,"tree":10,"chair":15,"shelf":15,"bed":20}'::jsonb
  ) from earnings, inventory;
$$;

create function public.furnish_pet(piece text, operation text) returns text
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
    insert into public.pet_furniture(user_id,item,paid) values (player,piece,cost);
    return 'bought';
  elsif operation in ('place','store') then
    update public.pet_furniture set placed = (operation = 'place')
      where user_id = player and item = piece;
    if not found then return 'unowned'; end if;
    return operation;
  end if;
  return 'invalid';
end;
$$;

revoke execute on function public.pet_shop(), public.furnish_pet(text,text) from public, anon, authenticated;
grant execute on function public.pet_shop(), public.furnish_pet(text,text) to authenticated;

commit;
