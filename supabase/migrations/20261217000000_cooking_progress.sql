begin;

-- Preserve the catalog information used to grant progress even after recipe edits.
alter table public.check_ins
  add column meal_tags text[] not null default '{}',
  add column cuisine_tags text[] not null default '{}',
  add column was_recommended boolean not null default false;

create function public.cooking_cuisines(tags text[], other_name text)
returns text[] language sql immutable set search_path = '' as $$
  select array(select distinct lower(btrim(case when tag='Other' then other_name else tag end))
    from unnest(tags) tag where tag <> 'Other' or nullif(btrim(other_name),'') is not null);
$$;

update public.check_ins c set meal_tags=r.meals,
  cuisine_tags=public.cooking_cuisines(r.cuisines,r.other_cuisine),
  was_recommended=(r.recommended_week is not null)
from public.recipes r where c.recipe_id=r.id;

create function public.snapshot_cooking_tags() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.recipe_id is not null then
    select r.meals, public.cooking_cuisines(r.cuisines,r.other_cuisine), r.recommended_week is not null
      into new.meal_tags, new.cuisine_tags, new.was_recommended
    from public.recipes r where r.id=new.recipe_id;
  end if;
  return new;
end;
$$;
create trigger snapshot_cooking_tags before insert on public.check_ins
  for each row execute function public.snapshot_cooking_tags();

-- The original save functions still own the three-dish expansion and receipt.
alter table public.pets drop constraint pets_room_level_check;
alter table public.pets add constraint pets_room_level_check check (room_level between 1 and 5);

create function public.cooking_rooms() returns table(stage int, needed int, theme text)
language sql immutable set search_path = '' as $$
  values (1,0,'Starter nook'),(2,3,'Cozy cottage'),(3,15,'Expanded cottage'),
    (4,30,'Dream kitchen'),(5,60,'Countryside home');
$$;

-- A lifetime badge or one stamp per Monday. Neither is spendable.
create table public.cooking_awards (
  user_id uuid not null references public.profiles on delete cascade,
  period text not null,
  goal text not null,
  earned_at timestamptz not null default now(),
  primary key (user_id, period, goal)
);
alter table public.cooking_awards enable row level security;
revoke all on public.cooking_awards from public, anon, authenticated;
grant select on public.cooking_awards to authenticated;
create policy own_cooking_awards on public.cooking_awards for select to authenticated
  using (user_id=(select auth.uid()));

create function public.cooking_goals() returns table(id text, metric text, target int, weekly boolean)
language sql immutable set search_path = '' as $$
  values ('first','total',1,false), ('five','different',5,false), ('ten','different',10,false),
    ('breakfast','breakfasts',1,false), ('dinner','dinners',1,false), ('world','cuisines',5,false),
    ('rhythm','days',3,false), ('furnish','pieces',1,false), ('collection','pieces',7,false),
    ('fifty','total',50,false), ('trio','total',3,true), ('explore','new_cuisines',1,true),
    ('morning','breakfasts',1,true), ('pick','recommended',1,true), ('taste','new_ingredients',1,true);
$$;

-- Internal only. Aggregate each player's history once across all weeks.
create function public.cooking_metrics(player uuid)
returns table(period text, scores jsonb)
language sql stable set search_path = '' as $$
  with meals as materialized (
    select date_trunc('week',cooked_on::timestamp)::date monday, cooked_on,
      coalesce(recipe_id::text,'custom:'||lower(btrim(recipe_title))) dish,
      meal_tags, cuisine_tags, was_recommended, ingredients
    from public.check_ins where user_id=player
  ), cuisines as (
    select min(monday) first_week from meals, unnest(cuisine_tags) tag group by tag
  ), ingredients as (
    select min(monday) first_week from meals m, unnest(m.ingredients) ingredient
    where btrim(ingredient) <> '' group by lower(btrim(ingredient))
  ), weeks as (
    select monday, count(*) total, count(distinct cooked_on) days,
      count(*) filter (where 'Breakfast'=any(meal_tags)) breakfasts,
      count(*) filter (where 'Dinner'=any(meal_tags)) dinners,
      count(*) filter (where was_recommended) recommended
    from meals group by monday
  )
  select 'lifetime', jsonb_build_object(
    'total',coalesce(sum(total),0), 'different',(select count(distinct dish) from meals),
    'breakfasts',coalesce(sum(breakfasts),0),'dinners',coalesce(sum(dinners),0),
    'cuisines',(select count(*) from cuisines),'days',coalesce(max(days),0),
    'pieces',(select count(*) from public.pet_furniture where user_id=player))
  from weeks
  union all
  select to_char(w.monday,'YYYY-MM-DD'), jsonb_build_object(
    'total',w.total,'breakfasts',w.breakfasts,'recommended',w.recommended,
    'new_cuisines',coalesce(c.n,0),'new_ingredients',coalesce(i.n,0))
  from weeks w
  left join (select first_week,count(*) n from cuisines group by first_week) c on c.first_week=w.monday
  left join (select first_week,count(*) n from ingredients group by first_week) i on i.first_week=w.monday;
$$;

create function public.grant_cooking_awards(player uuid, for_week text)
returns void language plpgsql set search_path = '' as $$
declare
  entry record;
  new_stage int;
begin
  for entry in select * from public.cooking_metrics(player)
    where for_week is null or period in ('lifetime',for_week)
  loop
    insert into public.cooking_awards(user_id,period,goal)
      select player,entry.period,id from public.cooking_goals()
      where weekly=(entry.period <> 'lifetime') and (entry.scores->>metric)::int >= target
      on conflict do nothing;
    if entry.period='lifetime' then
      select max(stage) into new_stage from public.cooking_rooms()
        where needed <= (entry.scores->>'different')::int;
      if new_stage >= 3 or for_week is null then
        update public.pets set room_level=new_stage where user_id=player and room_level<new_stage;
      end if;
    end if;
  end loop;
end;
$$;

create function public.credit_cooking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name='check_ins' then
    perform public.grant_cooking_awards(new.user_id,to_char(date_trunc('week',new.cooked_on::timestamp),'YYYY-MM-DD'));
  else
    perform public.grant_cooking_awards(new.user_id,'lifetime');
  end if;
  return new;
end;
$$;
create trigger credit_dishes after insert or update of meal_tags,cuisine_tags on public.check_ins
  for each row execute function public.credit_cooking();
create trigger credit_furniture after insert on public.pet_furniture
  for each row execute function public.credit_cooking();

-- Credit all past weeks and purchases without replaying any paid rewards.
do $$
declare player uuid;
begin
  for player in select user_id from public.check_ins union select user_id from public.pet_furniture
  loop
    perform public.grant_cooking_awards(player,null);
  end loop;
end;
$$;

create function public.cooking_progress() returns jsonb
language sql stable security definer set search_path = '' as $$
  with player as (
    select user_id, to_char(date_trunc('week',now() at time zone timezone),'YYYY-MM-DD') monday
    from public.profiles where user_id=(select auth.uid())
  ), metrics as (
    select m.* from player p, lateral public.cooking_metrics(p.user_id) m
    where m.period in ('lifetime',p.monday)
  )
  select jsonb_build_object(
    'week',p.monday,'total',life.scores->'total','different',life.scores->'different',
    'rooms',(select jsonb_agg(r order by stage) from public.cooking_rooms() r),
    'stamps',(select count(*) from public.cooking_awards where user_id=p.user_id and period<>'lifetime'),
    'goals',(select jsonb_object_agg(g.id,jsonb_build_object(
      'target',g.target,'weekly',g.weekly,'earned',a.goal is not null,
      'count',coalesce((case when g.weekly then week.scores else life.scores end ->> g.metric)::int,0)))
      from public.cooking_goals() g left join public.cooking_awards a
      on a.user_id=p.user_id and a.goal=g.id and a.period=case when g.weekly then p.monday else 'lifetime' end))
  from player p join metrics life on life.period='lifetime' left join metrics week on week.period=p.monday;
$$;

-- Keep validation, upload idempotency, access checks and the original reward math
-- in the existing record functions. Serialize the receipt with this player's writes.
create function public.record_cooking(target_recipe uuid, title text, photo text, note text,
  dish_ingredients text[], dish_steps text[], meal text, cuisine text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  previous_stage int;
  current_stage int;
  result text;
  progress jsonb;
begin
  perform 1 from public.profiles where user_id=player for update;
  if not found then raise exception 'Sign-in required'; end if;
  select room_level into previous_stage from public.pets where user_id=player;
  if target_recipe is not null then
    result := public.record_check_in(target_recipe,photo,note);
  else
    if meal not in ('','Breakfast','Lunch','Dinner') or length(cuisine)>60 or cuisine ~ '[[:cntrl:]]'
      then raise exception 'Invalid meal or cuisine'; end if;
    result := public.record_custom_dish(title,photo,note,dish_ingredients,dish_steps);
    if result in ('saved','expanded') and (meal<>'' or btrim(cuisine)<>'') then
      update public.check_ins set
        meal_tags=case when meal<>'' then array[meal] else '{}'::text[] end,
        cuisine_tags=case when btrim(cuisine)<>'' then array[lower(btrim(cuisine))] else '{}'::text[] end
      where user_id=player and photo_path=photo and recipe_id is null;
    end if;
  end if;
  if result not in ('saved','expanded') then return jsonb_build_object('result',result); end if;
  select room_level into current_stage from public.pets where user_id=player;
  progress := public.cooking_progress();
  return jsonb_build_object('result',result,'expanded',current_stage>previous_stage,
    'total',progress->'total','different',progress->'different','rooms',progress->'rooms',
    'earned',(select coalesce(jsonb_agg(goal order by goal),'[]'::jsonb) from public.cooking_awards
      where user_id=player and earned_at=now()));
end;
$$;

revoke execute on function public.cooking_cuisines(text[],text),public.snapshot_cooking_tags(),
  public.cooking_rooms(),public.cooking_goals(),public.cooking_metrics(uuid),
  public.grant_cooking_awards(uuid,text), public.credit_cooking(),
  public.cooking_progress(),public.record_cooking(uuid,text,text,text,text[],text[],text,text)
  from public, anon, authenticated;
grant execute on function public.cooking_progress(),
  public.record_cooking(uuid,text,text,text,text[],text[],text,text) to authenticated;
commit;
