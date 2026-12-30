-- NUBENTA | Helpers de autorizacion en esquema interno no expuesto
-- Migracion aditiva: mantiene las funciones publicas que consumen las politicas RLS,
-- pero retira SECURITY DEFINER del esquema API y encapsula el privilegio en private.

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
revoke create on schema private from public, anon, authenticated;

-- 1. Logica privilegiada aislada. Todas las referencias a objetos se califican.
create or replace function private.nubenta_is_company_member(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select exists (
    select 1
    from public.company_members cm
    where cm.company_id = p_company_id
      and cm.user_id = (select auth.uid())
      and cm.status = 'active'
  );
$function$;

create or replace function private.nubenta_has_company_role(
  p_company_id uuid,
  p_roles text[]
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select exists (
    select 1
    from public.company_members cm
    where cm.company_id = p_company_id
      and cm.user_id = (select auth.uid())
      and cm.status = 'active'
      and cm.role = any(p_roles)
  );
$function$;

create or replace function private.nubenta_user_can_write()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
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

create or replace function private.nubenta_company_can_write(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select private.nubenta_user_can_write()
    and private.nubenta_has_company_role(
      p_company_id,
      array['owner','admin','accountant','operator']
    );
$function$;

create or replace function private.nubenta_company_admin_can_write(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select private.nubenta_user_can_write()
    and private.nubenta_has_company_role(
      p_company_id,
      array['owner','admin']
    );
$function$;

create or replace function private.nubenta_set_default_company(p_company_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if (select auth.uid()) is null then
    raise exception 'Se requiere una sesion autenticada.';
  end if;

  if not private.nubenta_is_company_member(p_company_id) then
    raise exception 'No tenes acceso a esa empresa.';
  end if;

  update public.profiles
     set default_company_id = p_company_id
   where id = (select auth.uid());

  if not found then
    raise exception 'No se encontro el perfil del usuario.';
  end if;
end;
$function$;

create or replace function private.nubenta_add_existing_member(
  p_company_id uuid,
  p_email text,
  p_role text default 'accountant'
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Se requiere una sesion autenticada.';
  end if;

  if not private.nubenta_company_admin_can_write(p_company_id) then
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

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.nubenta_is_company_member(uuid) to authenticated;
grant execute on function private.nubenta_has_company_role(uuid, text[]) to authenticated;
grant execute on function private.nubenta_user_can_write() to authenticated;
grant execute on function private.nubenta_company_can_write(uuid) to authenticated;
grant execute on function private.nubenta_company_admin_can_write(uuid) to authenticated;
grant execute on function private.nubenta_set_default_company(uuid) to authenticated;
grant execute on function private.nubenta_add_existing_member(uuid, text, text) to authenticated;

-- 2. API publica de minimo privilegio. Estas funciones son SECURITY INVOKER;
-- solo delegan a helpers internos que verifican auth.uid() y el rol del usuario.
create or replace function public.nubenta_is_company_member(p_company_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = pg_catalog
as $function$
  select private.nubenta_is_company_member(p_company_id);
$function$;

create or replace function public.nubenta_has_company_role(
  p_company_id uuid,
  p_roles text[]
)
returns boolean
language sql
stable
security invoker
set search_path = pg_catalog
as $function$
  select private.nubenta_has_company_role(p_company_id, p_roles);
$function$;

create or replace function public.nubenta_user_can_write()
returns boolean
language sql
stable
security invoker
set search_path = pg_catalog
as $function$
  select private.nubenta_user_can_write();
$function$;

create or replace function public.nubenta_company_can_write(p_company_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = pg_catalog
as $function$
  select private.nubenta_company_can_write(p_company_id);
$function$;

create or replace function public.nubenta_company_admin_can_write(p_company_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = pg_catalog
as $function$
  select private.nubenta_company_admin_can_write(p_company_id);
$function$;

create or replace function public.nubenta_set_default_company(p_company_id uuid)
returns void
language sql
security invoker
set search_path = pg_catalog
as $function$
  select private.nubenta_set_default_company(p_company_id);
$function$;

create or replace function public.nubenta_add_existing_member(
  p_company_id uuid,
  p_email text,
  p_role text default 'accountant'
)
returns uuid
language sql
security invoker
set search_path = pg_catalog
as $function$
  select private.nubenta_add_existing_member(p_company_id, p_email, p_role);
$function$;

revoke all on function public.nubenta_is_company_member(uuid) from public, anon;
revoke all on function public.nubenta_has_company_role(uuid, text[]) from public, anon;
revoke all on function public.nubenta_user_can_write() from public, anon;
revoke all on function public.nubenta_company_can_write(uuid) from public, anon;
revoke all on function public.nubenta_company_admin_can_write(uuid) from public, anon;
revoke all on function public.nubenta_set_default_company(uuid) from public, anon;
revoke all on function public.nubenta_add_existing_member(uuid, text, text) from public, anon;

grant execute on function public.nubenta_is_company_member(uuid) to authenticated;
grant execute on function public.nubenta_has_company_role(uuid, text[]) to authenticated;
grant execute on function public.nubenta_user_can_write() to authenticated;
grant execute on function public.nubenta_company_can_write(uuid) to authenticated;
grant execute on function public.nubenta_company_admin_can_write(uuid) to authenticated;
grant execute on function public.nubenta_set_default_company(uuid) to authenticated;
grant execute on function public.nubenta_add_existing_member(uuid, text, text) to authenticated;

commit;
