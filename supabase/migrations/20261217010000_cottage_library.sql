begin;

-- Artwork is a local illustration, never a private check-in photo or remote URL.
alter table public.recipes
  add column illustration text not null default 'pot' check (illustration in ('pot','tomato','salad','oats')),
  add column prep_minutes int check (prep_minutes between 0 and 1440),
  add column cook_minutes int check (cook_minutes between 0 and 1440),
  add column difficulty text check (difficulty in ('Easy','Intermediate','Advanced'));
grant select (illustration,prep_minutes,cook_minutes,difficulty) on public.recipes to anon, authenticated;

-- Only supply estimates for the original starter titles.
update public.recipes r set illustration=s.art, prep_minutes=s.prep, cook_minutes=s.cook, difficulty='Easy'
from (values
  ('00000000-0000-4000-8000-000000000101'::uuid,'Tomato and egg stir-fry','tomato',5,8),
  ('00000000-0000-4000-8000-000000000102'::uuid,'Sesame cucumber salad','salad',10,0),
  ('00000000-0000-4000-8000-000000000103'::uuid,'Banana cinnamon oats','oats',3,7)
) s(id,title,art,prep,cook) where r.id=s.id and r.title=s.title;

create index published_recipe_order on public.recipes(title,id) where published;

create table public.recipe_favorites (
  user_id uuid not null references public.profiles on delete cascade,
  recipe_id uuid not null references public.recipes on delete cascade,
  primary key(user_id,recipe_id)
);
create table public.magnet_visibility (
  user_id uuid not null references public.profiles on delete cascade,
  entry_id uuid not null references public.check_ins on delete cascade,
  hidden boolean not null,
  primary key(user_id,entry_id)
);
alter table public.recipe_favorites enable row level security;
alter table public.magnet_visibility enable row level security;
revoke all on public.recipe_favorites,public.magnet_visibility from public,anon,authenticated;
grant select on public.recipe_favorites,public.magnet_visibility to authenticated;
create policy own_favorites on public.recipe_favorites for select to authenticated using (user_id=(select auth.uid()));
create policy own_visibility on public.magnet_visibility for select to authenticated using (user_id=(select auth.uid()));

create function public.favorite_recipe(recipe uuid, liked boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare player uuid := auth.uid();
begin
  if player is null or liked is null then return false; end if;
  if liked then
    insert into public.recipe_favorites(user_id,recipe_id)
      select player,id from public.recipes where id=recipe and published
      on conflict do nothing;
    return exists(select 1 from public.recipe_favorites where user_id=player and recipe_id=recipe);
  end if;
  delete from public.recipe_favorites where user_id=player and recipe_id=recipe;
  return true;
end;
$$;

-- Restored rows stay explicit so an old browser cannot undo a newer restore.
create function public.set_magnets(entries uuid[], mode text) returns boolean
language plpgsql security definer set search_path='' as $$
declare player uuid := auth.uid();
begin
  if player is null or entries is null or cardinality(entries) not between 1 and 200 then return false; end if;
  if mode='import' then
    insert into public.magnet_visibility(user_id,entry_id,hidden)
      select player,id,true from public.check_ins where user_id=player and id=any(entries)
      on conflict do nothing;
    return true;
  end if;
  if mode in ('hide','restore') and cardinality(entries)=1 then
    insert into public.magnet_visibility(user_id,entry_id,hidden)
      select player,id,mode='hide' from public.check_ins where user_id=player and id=entries[1]
      on conflict(user_id,entry_id) do update set hidden=excluded.hidden;
    return found;
  end if;
  return false;
end;
$$;

-- Limit before serializing notes and steps. Only return paths for this page.
create function public.fridge_page(term text, day_filter date, cuisine text, hidden_only boolean, page_number int)
returns jsonb language sql stable security invoker set search_path='' as $$
  with mine as (
    select c.id,c.cooked_on,c.created_at,c.recipe_title,c.cuisine_tags,coalesce(m.hidden,false) hidden
    from public.check_ins c left join public.magnet_visibility m
      on m.user_id=c.user_id and m.entry_id=c.id
    where c.user_id=(select auth.uid())
  ), hits as (
    select id,cooked_on,created_at from mine where hidden=hidden_only
      and (day_filter is null or cooked_on=day_filter)
      and (cuisine='' or cuisine=any(cuisine_tags))
      and strpos(lower(recipe_title),lower(term))>0
  ), bounds as (
    select count(*) total, greatest(1,least(page_number,(count(*)+11)/12)) page from hits
  ), slice as (
    select id from hits order by cooked_on desc,created_at desc,id desc
    limit 12 offset (select (page-1)*12 from bounds)
  )
  select jsonb_build_object('page',page,'total',total,
    'hiddenCount',(select count(*) from mine where hidden),
    'cuisines',array(select distinct tag from mine,unnest(cuisine_tags) tag order by tag),
    'items',coalesce((select jsonb_agg(jsonb_build_object(
      'id',c.id,'recipe_title',c.recipe_title,'cooked_on',c.cooked_on,'photo_path',c.photo_path,
      'ingredients',c.ingredients,'steps',c.steps,'note',c.note,'cuisine_tags',c.cuisine_tags)
      order by c.cooked_on desc,c.created_at desc,c.id desc)
      from slice join public.check_ins c using(id)),'[]'::jsonb))
  from bounds;
$$;

revoke execute on function public.favorite_recipe(uuid,boolean), public.set_magnets(uuid[],text),
  public.fridge_page(text,date,text,boolean,int) from public,anon,authenticated;
grant execute on function public.favorite_recipe(uuid,boolean), public.set_magnets(uuid[],text),
  public.fridge_page(text,date,text,boolean,int) to authenticated;
commit;
