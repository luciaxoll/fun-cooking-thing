-- Run once in a new Supabase PostgreSQL project.
begin;

create table public.app_owners (
  user_id uuid primary key references auth.users on delete cascade
);
create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  timezone text not null default 'UTC',
  goal text check (goal in ('Weight loss', 'Muscle gain', 'Everyday', 'Comfort food'))
);
create table public.pet_assets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  model_url text check (model_url like 'https://%'),
  idle_clip text
);
insert into public.pet_assets (id, name) values ('00000000-0000-4000-8000-000000000001', 'Mochi');
create table public.pets (
  user_id uuid primary key references public.profiles on delete cascade,
  name text not null default 'Mochi',
  asset_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.pet_assets,
  room_level int not null default 1 check (room_level in (1, 2)),
  portrait_path text
);
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 120),
  summary text not null default '',
  ingredients text[] not null check (cardinality(ingredients) > 0),
  steps text[] not null check (cardinality(steps) > 0),
  servings int not null check (servings between 1 and 100),
  calories int check (calories between 0 and 10000),
  protein numeric check (protein between 0 and 1000),
  meals text[] not null check (cardinality(meals) > 0 and meals <@ array['Breakfast','Lunch','Dinner']),
  cuisines text[] not null check (cardinality(cuisines) > 0 and cuisines <@ array['Chinese','American','French','Korean','Japanese','Thai','Italian','Mexican','Indian','Greek','Other']),
  other_cuisine text not null default '',
  goals text[] not null check (cardinality(goals) > 0 and goals <@ array['Weight loss','Muscle gain','Everyday','Comfort food']),
  source_url text check (source_url like 'https://%'),
  source_credit text not null default '',
  source_notes text not null default '',
  reward text not null check (length(reward) between 1 and 80),
  published boolean not null default false
);
create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  recipe_id uuid not null references public.recipes,
  recipe_title text not null,
  photo_path text not null unique,
  note text not null default '' check (length(note) <= 500),
  cooked_on date not null,
  created_at timestamptz not null default now(),
  unique(user_id, cooked_on)
);
create table public.reward_grants (
  user_id uuid not null references public.profiles on delete cascade,
  recipe_id uuid not null references public.recipes,
  check_in_id uuid not null references public.check_ins on delete cascade,
  label text not null,
  primary key(user_id, recipe_id)
);

alter table public.app_owners enable row level security;
alter table public.profiles enable row level security;
alter table public.pets enable row level security;
alter table public.pet_assets enable row level security;
alter table public.recipes enable row level security;
alter table public.check_ins enable row level security;
alter table public.reward_grants enable row level security;

revoke all on public.app_owners, public.profiles, public.pets, public.pet_assets, public.recipes,
  public.check_ins, public.reward_grants from anon, authenticated;
grant select on public.profiles, public.pets, public.pet_assets, public.check_ins, public.reward_grants to authenticated;
revoke select on public.recipes from anon, authenticated;
grant select (id,title,summary,ingredients,steps,servings,calories,protein,meals,cuisines,other_cuisine,goals,
  source_url,source_credit,published,reward) on public.recipes to anon, authenticated;
grant select (source_notes), insert, update on public.recipes to authenticated;
grant insert on public.pet_assets to authenticated;

create function public.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.app_owners where user_id = auth.uid()); $$;

create policy own_profile on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy own_pet on public.pets for select to authenticated using (user_id = (select auth.uid()));
create policy own_check_ins on public.check_ins for select to authenticated using (user_id = (select auth.uid()));
create policy own_rewards on public.reward_grants for select to authenticated using (user_id = (select auth.uid()));
create policy read_pet_assets on public.pet_assets for select to authenticated using (true);
create policy owner_adds_assets on public.pet_assets for insert to authenticated with check ((select public.is_owner()));
create policy browse_published on public.recipes for select to anon, authenticated using (published);
create policy owner_reads_recipes on public.recipes for select to authenticated using ((select public.is_owner()));
create policy owner_adds_recipes on public.recipes for insert to authenticated with check ((select public.is_owner()));
create policy owner_edits_recipes on public.recipes for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

create function public.start_player() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(user_id) values (new.id);
  insert into public.pets(user_id) values (new.id);
  return new;
end;
$$;
create trigger start_little_kitchen_player after insert on auth.users
for each row execute function public.start_player();
insert into public.profiles(user_id) select id from auth.users on conflict do nothing;
insert into public.pets(user_id) select user_id from public.profiles on conflict do nothing;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('player-photos','player-photos',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy player_reads_photos on storage.objects for select to authenticated
  using (bucket_id = 'player-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy player_adds_photos on storage.objects for insert to authenticated
  with check (bucket_id = 'player-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] in ('dishes', 'portraits') and array_length(storage.foldername(name), 1) = 2);
create policy player_removes_unused_photos on storage.objects for delete to authenticated
  using (bucket_id = 'player-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.check_ins where photo_path = name)
    and not exists (select 1 from public.pets where portrait_path = storage.objects.name));

create function public.save_preferences(zone text, preference text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = zone) then
    raise exception 'Unknown timezone';
  end if;
  update public.profiles set timezone = zone, goal = preference where user_id = auth.uid();
end;
$$;

create function public.save_pet(change text, appearance uuid, portrait text) returns void
language plpgsql security definer set search_path = ''
as $$
declare player uuid := auth.uid();
begin
  if player is null then raise exception 'Sign-in required'; end if;
  if change = 'appearance' then
    update public.pets set asset_id = appearance where user_id = player;
  elsif change = 'reset' then
    update public.pets set portrait_path = null where user_id = player;
  elsif change = 'portrait' and split_part(portrait,'/',1) = player::text
      and split_part(portrait,'/',2) = 'portraits' then
    perform 1 from storage.objects where bucket_id = 'player-photos' and name = portrait for share;
    if not found then raise exception 'Photo not found'; end if;
    update public.pets set portrait_path = portrait where user_id = player;
  else
    raise exception 'Invalid pet change';
  end if;
end;
$$;

create function public.record_check_in(target_recipe uuid, photo text, note text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
  zone text;
  dish public.recipes%rowtype;
  check_id uuid;
  granted uuid;
  updated_room integer;
begin
  if player is null then raise exception 'Sign-in required'; end if;
  select timezone into strict zone from public.profiles where user_id = player for update;
  select * into dish from public.recipes where id = target_recipe and published;
  if not found then return 'recipe_unavailable'; end if;
  if split_part(photo,'/',1) is distinct from player::text
    or split_part(photo,'/',2) is distinct from 'dishes' then raise exception 'Invalid photo path'; end if;
  perform 1 from storage.objects where bucket_id = 'player-photos' and name = photo for share;
  if not found then raise exception 'Photo not found'; end if;

  insert into public.check_ins(user_id, recipe_id, recipe_title, photo_path, note, cooked_on)
  values (player, dish.id, dish.title, photo, left(coalesce(note,''),500), (now() at time zone zone)::date)
  on conflict (user_id, cooked_on) do nothing returning id into check_id;
  if check_id is null then return 'already_checked_in'; end if;
  insert into public.reward_grants(user_id, recipe_id, check_in_id, label)
  values (player, dish.id, check_id, dish.reward)
  on conflict (user_id, recipe_id) do nothing returning recipe_id into granted;
  if granted is null then return 'saved'; end if;
  update public.pets set room_level = 2 where user_id = player and room_level = 1
    and (select count(*) from public.reward_grants where user_id = player) >= 3
  returning room_level into updated_room;
  if updated_room is not null then return 'expanded'; end if;
  return 'reward';
end;
$$;

revoke execute on function public.start_player(), public.is_owner(), public.save_preferences(text,text),
  public.save_pet(text,uuid,text), public.record_check_in(uuid,text,text) from public, anon, authenticated;
grant execute on function public.is_owner(), public.save_preferences(text,text), public.save_pet(text,uuid,text),
  public.record_check_in(uuid,text,text) to authenticated;

insert into public.recipes (id,title,summary,ingredients,steps,servings,meals,cuisines,goals,reward,published)
values
('00000000-0000-4000-8000-000000000101','Tomato and egg stir-fry','Soft eggs and sweet tomatoes with scallions.',
 array['2 eggs','1 large tomato','1 tsp cooking oil','Salt and scallions to taste'],
 array['Scramble the beaten eggs in oil until set, then transfer to a plate.','Cook the chopped tomato until soft. Fold in the eggs and finish with scallions.'],
 1,array['Breakfast','Lunch'],array['Chinese'],array['Everyday'],'Windowsill plant',true),
('00000000-0000-4000-8000-000000000102','Sesame cucumber salad','Crunchy cucumber in a tangy sesame dressing.',
 array['1 cucumber','1 tsp rice vinegar','1 tsp soy sauce','1 tsp sesame oil','Sesame seeds to taste'],
 array['Slice the cucumber and pat it dry.','Toss with vinegar, soy sauce, and sesame oil. Finish with sesame seeds.'],
 1,array['Lunch','Dinner'],array['Chinese'],array['Everyday','Weight loss'],'Teddy bear',true),
('00000000-0000-4000-8000-000000000103','Banana cinnamon oats','A warm bowl of oats with mashed banana.',
 array['½ cup rolled oats','1 cup water','½ banana','Cinnamon to taste'],
 array['Simmer the oats in water until tender, stirring occasionally.','Mash the banana into the oats and finish with cinnamon.'],
 1,array['Breakfast'],array['American'],array['Everyday','Comfort food'],'Picnic basket',true);
commit;
