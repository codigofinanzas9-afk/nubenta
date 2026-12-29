-- NUBENTA | Preferencia de empresa activa por usuario
-- Migración aditiva: no elimina tablas ni modifica datos existentes.
-- Ejecutar una sola vez en Supabase > SQL Editor > New query.

create or replace function public.nubenta_set_default_company(p_company_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Se requiere una sesión autenticada.';
  end if;

  if not public.nubenta_is_company_member(p_company_id) then
    raise exception 'No tenés acceso a esa empresa.';
  end if;

  update public.profiles
     set default_company_id = p_company_id
   where id = auth.uid();

  if not found then
    raise exception 'No se encontró el perfil del usuario.';
  end if;
end;
$$;

revoke all on function public.nubenta_set_default_company(uuid) from public;
grant execute on function public.nubenta_set_default_company(uuid) to authenticated;
