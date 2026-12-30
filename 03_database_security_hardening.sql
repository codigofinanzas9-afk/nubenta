-- NUBENTA | Endurecimiento de seguridad y control de suscripciones
-- Migracion aditiva. No elimina tablas ni registros existentes.
-- Aplicar despues de 01_multiempresa_migration.sql y 02_default_company_function.sql.

begin;

-- 1. Control centralizado de escritura: prueba vigente o suscripcion activa.
create or replace function public.nubenta_user_can_write()
returns boolean
language sql
stable
security definer
set search_path = public
as $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and (
        p.subscription_status = 'active'
        or (p.subscription_status = 'trial' and p.trial_ends_at >= now())
      )
  );
$function$;

create or replace function public.nubenta_company_can_write(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $function$
  select public.nubenta_user_can_write()
    and public.nubenta_has_company_role(
      p_company_id,
      array['owner','admin','accountant','operator']
    );
$function$;

create or replace function public.nubenta_company_admin_can_write(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $function$
  select public.nubenta_user_can_write()
    and public.nubenta_has_company_role(
      p_company_id,
      array['owner','admin']
    );
$function$;

-- 2. RPC administrativa: solo propietario/administrador con prueba vigente
-- o suscripcion activa puede incorporar a un usuario ya registrado.
create or replace function public.nubenta_add_existing_member(
  p_company_id uuid,
  p_email text,
  p_role text default 'accountant'
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $function$
declare
  v_user_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Se requiere una sesion autenticada.';
  end if;

  if not public.nubenta_company_admin_can_write(p_company_id) then
    raise exception 'No tenes permisos vigentes para administrar usuarios de esta empresa.';
  end if;

  if coalesce(p_role, '') not in ('admin','accountant','operator','viewer') then
    raise exception 'El rol solicitado no es valido.';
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
$function$;

-- 3. Las politicas de escritura deben validar rol Y estado de suscripcion.
drop policy if exists "NUBENTA users create own companies" on public.companies;
create policy "NUBENTA users create own companies"
on public.companies for insert
to authenticated
with check (
  created_by = (select auth.uid())
  and public.nubenta_user_can_write()
);

drop policy if exists "NUBENTA company admins update companies" on public.companies;
create policy "NUBENTA company admins update companies"
on public.companies for update
to authenticated
using (public.nubenta_company_admin_can_write(id))
with check (public.nubenta_company_admin_can_write(id));

drop policy if exists "NUBENTA operators write company workspace" on public.company_workspace_data;
create policy "NUBENTA operators write company workspace"
on public.company_workspace_data for insert
to authenticated
with check (
  public.nubenta_company_can_write(company_id)
  and created_by = (select auth.uid())
  and updated_by = (select auth.uid())
);

drop policy if exists "NUBENTA operators update company workspace" on public.company_workspace_data;
create policy "NUBENTA operators update company workspace"
on public.company_workspace_data for update
to authenticated
using (public.nubenta_company_can_write(company_id))
with check (
  public.nubenta_company_can_write(company_id)
  and updated_by = (select auth.uid())
);

drop policy if exists "NUBENTA admins delete company workspace" on public.company_workspace_data;
create policy "NUBENTA admins delete company workspace"
on public.company_workspace_data for delete
to authenticated
using (public.nubenta_company_admin_can_write(company_id));

-- 4. Mantener los permisos minimos sobre los objetos multiempresa.
grant select, insert, update on public.companies to authenticated;
grant select on public.company_members to authenticated;
grant select, insert, update, delete on public.company_workspace_data to authenticated;

-- 5. Ningun procedimiento SECURITY DEFINER queda invocable por anon/PUBLIC.
-- Los helpers de RLS y RPC se reservan a usuarios autenticados.
revoke all on function public.nubenta_create_profile() from public, anon, authenticated;
revoke all on function public.nubenta_provision_default_company() from public, anon, authenticated;
revoke all on function public.nubenta_add_company_creator_as_owner() from public, anon, authenticated;
revoke all on function public.rls_auto_enable() from public, anon, authenticated;

revoke all on function public.nubenta_is_company_member(uuid) from public, anon;
revoke all on function public.nubenta_has_company_role(uuid, text[]) from public, anon;
revoke all on function public.nubenta_set_default_company(uuid) from public, anon;
revoke all on function public.nubenta_add_existing_member(uuid, text, text) from public, anon;
revoke all on function public.nubenta_user_can_write() from public, anon;
revoke all on function public.nubenta_company_can_write(uuid) from public, anon;
revoke all on function public.nubenta_company_admin_can_write(uuid) from public, anon;

grant execute on function public.nubenta_is_company_member(uuid) to authenticated;
grant execute on function public.nubenta_has_company_role(uuid, text[]) to authenticated;
grant execute on function public.nubenta_set_default_company(uuid) to authenticated;
grant execute on function public.nubenta_add_existing_member(uuid, text, text) to authenticated;
grant execute on function public.nubenta_user_can_write() to authenticated;
grant execute on function public.nubenta_company_can_write(uuid) to authenticated;
grant execute on function public.nubenta_company_admin_can_write(uuid) to authenticated;

commit;
