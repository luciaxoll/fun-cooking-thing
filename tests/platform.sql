-- Minimal Supabase contracts for the disposable PostgreSQL cluster only.
create role anon;
create role authenticated;
create schema auth;
create schema storage;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table storage.buckets(id text primary key, name text, public boolean,
  file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(
  id uuid default gen_random_uuid(), bucket_id text, name text, metadata jsonb, created_at timestamptz default now(),
  unique(bucket_id, name)
);
create function storage.foldername(text) returns text[] language sql immutable as $$
  select (string_to_array($1,'/'))[1:cardinality(string_to_array($1,'/'))-1]
$$;
alter table storage.objects enable row level security;
grant usage on schema public, auth, storage to authenticated, anon;
grant select, insert, delete on storage.objects to authenticated;
