-- NUBENTA · Autenticación, prueba de 15 días y almacenamiento aislado por usuario
-- Ejecutar una sola vez en Supabase > SQL Editor.
-- La clave service_role/secret nunca debe usarse en el navegador.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  company_name text not null default '',
  trial_started_at timestamptz not null default now(),
  trial_ends_at timestamptz not null default (now() + interval '15 days'),
  subscription_status text not null default 'trial'
    check (subscription_status in ('trial','active','past_due','cancelled','expired')),
  subscription_plan text null
    check (subscription_plan is null or subscription_plan in ('esencial','pro','estudios')),
  created_at timestamptz not null default now()
);

create or replace function public.nubenta_create_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, company_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'company_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists nubenta_after_auth_user_created on auth.users;
create trigger nubenta_after_auth_user_created
after insert on auth.users
for each row execute procedure public.nubenta_create_profile();

create table if not exists public.workspace_data (
  user_id uuid not null references auth.users(id) on delete cascade,
  data_key text not null,
  payload jsonb not null default 'null'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, data_key)
);

alter table public.profiles enable row level security;
alter table public.workspace_data enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;

drop policy if exists "NUBENTA users read own profile" on public.profiles;
create policy "NUBENTA users read own profile"
on public.profiles for select
to authenticated
using ((select auth.uid()) = id);

revoke all on table public.workspace_data from anon, authenticated;
grant select, insert, update, delete on table public.workspace_data to authenticated;

drop policy if exists "NUBENTA users read own workspace" on public.workspace_data;
create policy "NUBENTA users read own workspace"
on public.workspace_data for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "NUBENTA users insert own workspace" on public.workspace_data;
create policy "NUBENTA users insert own workspace"
on public.workspace_data for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "NUBENTA users update own workspace" on public.workspace_data;
create policy "NUBENTA users update own workspace"
on public.workspace_data for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "NUBENTA users delete own workspace" on public.workspace_data;
create policy "NUBENTA users delete own workspace"
on public.workspace_data for delete
to authenticated
using ((select auth.uid()) = user_id);

create index if not exists workspace_data_user_id_idx
on public.workspace_data using btree (user_id);
