-- NUBENTA | Migración incremental: base multiempresa
-- IMPORTANTE:
-- 1) Ejecutar en Supabase > SQL Editor, con el proyecto correcto seleccionado.
-- 2) Esta migración es aditiva: no elimina tablas ni filas existentes.
-- 3) Conserva profiles y workspace_data actuales. Los datos existentes siguen
--    siendo personales hasta que la aplicación se actualice para usar company_workspace_data.
-- 4) Probar primero en un proyecto de desarrollo y revisar las políticas antes de producción.

begin;

create extension if not exists pgcrypto;

-- 1. Empresas
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  legal_name text,
  business_category text,
  business_subcategory text,
  country_code text not null default 'AR',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Usuarios y roles dentro de cada empresa
create table if not exists public.company_members (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer'
    check (role in ('owner','admin','accountant','operator','viewer')),
  status text not null default 'active'
    check (status in ('active','invited','suspended')),
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

-- 3. Empresa predeterminada de cada perfil existente
alter table public.profiles
  add column if not exists default_company_id uuid;

-- Asignar un ID a los perfiles antiguos que todavía no tienen empresa predeterminada.
update public.profiles
set default_company_id = gen_random_uuid()
where default_company_id is null;

-- Crear la empresa inicial de cada perfil existente, sin duplicar registros.
insert into public.companies (id, name, created_by)
select
  p.default_company_id,
  coalesce(nullif(trim(p.company_name), ''), 'Mi empresa'),
  p.id
from public.profiles p
where p.default_company_id is not null
on conflict (id) do nothing;

-- Asignar al usuario existente como propietario de su empresa inicial.
insert into public.company_members (company_id, user_id, role, status)
select p.default_company_id, p.id, 'owner', 'active'
from public.profiles p
where p.default_company_id is not null
on conflict (company_id, user_id) do nothing;

-- Relación del perfil con su empresa predeterminada.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_default_company_id_fkey'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_default_company_id_fkey
      foreign key (default_company_id)
      references public.companies(id)
      on delete set null;
  end if;
end $$;

-- 4. Crear una empresa inicial automáticamente para cada perfil nuevo.
create or replace function public.nubenta_provision_default_company()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
begin
  if new.default_company_id is not null then
    return new;
  end if;

  v_company_id := gen_random_uuid();

  insert into public.companies (id, name, created_by)
  values (
    v_company_id,
    coalesce(nullif(trim(new.company_name), ''), 'Mi empresa'),
    new.id
  );

  insert into public.company_members (company_id, user_id, role, status)
  values (v_company_id, new.id, 'owner', 'active')
  on conflict (company_id, user_id) do nothing;

  update public.profiles
  set default_company_id = v_company_id
  where id = new.id;

  return new;
end;
$$;

drop trigger if exists nubenta_profile_default_company on public.profiles;
create trigger nubenta_profile_default_company
after insert on public.profiles
for each row execute function public.nubenta_provision_default_company();

-- Si un usuario crea otra empresa desde la aplicación, queda como propietario.
create or replace function public.nubenta_add_company_creator_as_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.company_members (company_id, user_id, role, status)
  values (new.id, new.created_by, 'owner', 'active')
  on conflict (company_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists nubenta_company_creator_owner on public.companies;
create trigger nubenta_company_creator_owner
after insert on public.companies
for each row execute function public.nubenta_add_company_creator_as_owner();

-- 5. Funciones de autorización seguras para políticas RLS.
create or replace function public.nubenta_is_company_member(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.company_members cm
    where cm.company_id = p_company_id
      and cm.user_id = auth.uid()
      and cm.status = 'active'
  );
$$;

create or replace function public.nubenta_has_company_role(
  p_company_id uuid,
  p_roles text[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.company_members cm
    where cm.company_id = p_company_id
      and cm.user_id = auth.uid()
      and cm.status = 'active'
      and cm.role = any(p_roles)
  );
$$;

revoke all on function public.nubenta_is_company_member(uuid) from public;
revoke all on function public.nubenta_has_company_role(uuid, text[]) from public;
grant execute on function public.nubenta_is_company_member(uuid) to authenticated;
grant execute on function public.nubenta_has_company_role(uuid, text[]) to authenticated;

-- El vencimiento de la prueba y el estado de suscripción se validan en el servidor.
-- La interfaz también aplica modo de solo lectura, pero RLS no depende de ella.
create or replace function public.nubenta_user_can_write()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and (
        p.subscription_status = 'active'
        or (p.subscription_status = 'trial' and p.trial_ends_at >= now())
      )
  );
$$;

create or replace function public.nubenta_company_can_write(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.nubenta_user_can_write()
    and public.nubenta_has_company_role(
      p_company_id,
      array['owner','admin','accountant','operator']
    );
$$;

create or replace function public.nubenta_company_admin_can_write(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.nubenta_user_can_write()
    and public.nubenta_has_company_role(p_company_id, array['owner','admin']);
$$;

revoke all on function public.nubenta_user_can_write() from public;
revoke all on function public.nubenta_company_can_write(uuid) from public;
revoke all on function public.nubenta_company_admin_can_write(uuid) from public;
grant execute on function public.nubenta_user_can_write() to authenticated;
grant execute on function public.nubenta_company_can_write(uuid) to authenticated;
grant execute on function public.nubenta_company_admin_can_write(uuid) to authenticated;

-- Permitir al propietario/administrador agregar a una persona que YA tenga cuenta.
-- El envío de invitaciones por correo a usuarios nuevos se incorpora en otra fase.
create or replace function public.nubenta_add_existing_member(
  p_company_id uuid,
  p_email text,
  p_role text default 'accountant'
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid;
begin
  if not public.nubenta_company_admin_can_write(p_company_id) then
    raise exception 'No tenés permisos vigentes para administrar usuarios de esta empresa.';
  end if;

  if p_role not in ('admin','accountant','operator','viewer') then
    raise exception 'El rol solicitado no es válido.';
  end if;

  select u.id into v_user_id
  from auth.users u
  where lower(u.email) = lower(trim(p_email))
  limit 1;

  if v_user_id is null then
    raise exception 'Primero debe existir una cuenta registrada con ese correo.';
  end if;

  insert into public.company_members (company_id, user_id, role, status)
  values (p_company_id, v_user_id, p_role, 'active')
  on conflict (company_id, user_id)
  do update set role = excluded.role, status = 'active';

  return v_user_id;
end;
$$;

revoke all on function public.nubenta_add_existing_member(uuid, text, text) from public;
grant execute on function public.nubenta_add_existing_member(uuid, text, text) to authenticated;

-- 6. Almacenamiento compartido por empresa.
-- La aplicación deberá migrar sus guardados a esta tabla y enviar company_id.
-- La tabla workspace_data anterior NO se elimina ni se modifica destructivamente.
create table if not exists public.company_workspace_data (
  company_id uuid not null references public.companies(id) on delete cascade,
  data_key text not null,
  payload jsonb not null default 'null'::jsonb,
  created_by uuid not null default auth.uid() references auth.users(id),
  updated_by uuid not null default auth.uid() references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (company_id, data_key)
);

create index if not exists company_members_user_id_idx
  on public.company_members (user_id);

create index if not exists company_workspace_data_company_id_idx
  on public.company_workspace_data (company_id);

-- 7. RLS: cada usuario solo puede ver empresas de las que es miembro.
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.company_workspace_data enable row level security;

grant select, insert, update on public.companies to authenticated;
grant select on public.company_members to authenticated;
grant select, insert, update, delete on public.company_workspace_data to authenticated;

drop policy if exists "NUBENTA company members can read companies" on public.companies;
create policy "NUBENTA company members can read companies"
on public.companies for select
to authenticated
using (public.nubenta_is_company_member(id));

drop policy if exists "NUBENTA users create own companies" on public.companies;
create policy "NUBENTA users create own companies"
on public.companies for insert
to authenticated
with check (created_by = auth.uid() and public.nubenta_user_can_write());

drop policy if exists "NUBENTA company admins update companies" on public.companies;
create policy "NUBENTA company admins update companies"
on public.companies for update
to authenticated
using (public.nubenta_company_admin_can_write(id))
with check (public.nubenta_company_admin_can_write(id));

drop policy if exists "NUBENTA company members read memberships" on public.company_members;
create policy "NUBENTA company members read memberships"
on public.company_members for select
to authenticated
using (public.nubenta_is_company_member(company_id));

-- Por seguridad, las membresías nuevas se gestionan desde una función administrativa,
-- no mediante inserciones directas desde el navegador. La función se incorpora en la fase
-- de invitaciones; por ahora cada usuario queda como propietario de su empresa inicial.

-- 8. RLS para datos compartidos por empresa.
drop policy if exists "NUBENTA members read company workspace" on public.company_workspace_data;
create policy "NUBENTA members read company workspace"
on public.company_workspace_data for select
to authenticated
using (public.nubenta_is_company_member(company_id));

drop policy if exists "NUBENTA operators write company workspace" on public.company_workspace_data;
create policy "NUBENTA operators write company workspace"
on public.company_workspace_data for insert
to authenticated
with check (
  public.nubenta_company_can_write(company_id)
  and created_by = auth.uid()
  and updated_by = auth.uid()
);

drop policy if exists "NUBENTA operators update company workspace" on public.company_workspace_data;
create policy "NUBENTA operators update company workspace"
on public.company_workspace_data for update
to authenticated
using (public.nubenta_company_can_write(company_id))
with check (
  public.nubenta_company_can_write(company_id)
  and updated_by = auth.uid()
);

drop policy if exists "NUBENTA admins delete company workspace" on public.company_workspace_data;
create policy "NUBENTA admins delete company workspace"
on public.company_workspace_data for delete
to authenticated
using (public.nubenta_company_admin_can_write(company_id));

commit;

-- COMPROBACIÓN POSTERIOR:
-- select id, name, created_by from public.companies;
-- select company_id, user_id, role, status from public.company_members;
-- select id, company_name, default_company_id from public.profiles;
-- No se migra automáticamente workspace_data a company_workspace_data porque cada módulo
-- debe mapear y validar sus claves antes de compartir datos entre miembros de la empresa.
