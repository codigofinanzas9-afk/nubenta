-- NUBENTA | Aislamiento de funciones de aprovisionamiento automatico
-- Migracion aditiva: mueve los trigger functions internos a private.
-- Mantiene los disparadores y los datos existentes; no crea ni elimina filas.

begin;

-- El esquema private ya existe desde 05_private_authorization_helpers.sql.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
revoke create on schema private from public, anon, authenticated;

-- ALTER FUNCTION SET SCHEMA conserva el OID, por lo que los triggers existentes
-- mantienen su vinculacion sin necesidad de recrear ni reejecutar datos.
alter function public.nubenta_create_profile() set schema private;
alter function private.nubenta_create_profile() set search_path = pg_catalog;
revoke all on function private.nubenta_create_profile() from public, anon, authenticated;
comment on function private.nubenta_create_profile() is
  'Trigger interno: crea el perfil al registrar una identidad Auth. No exponer por Data API.';

alter function public.nubenta_provision_default_company() set schema private;
alter function private.nubenta_provision_default_company() set search_path = pg_catalog;
revoke all on function private.nubenta_provision_default_company() from public, anon, authenticated;
comment on function private.nubenta_provision_default_company() is
  'Trigger interno: aprovisiona la empresa inicial y su membresia owner. No exponer por Data API.';

alter function public.nubenta_add_company_creator_as_owner() set schema private;
alter function private.nubenta_add_company_creator_as_owner() set search_path = pg_catalog;
revoke all on function private.nubenta_add_company_creator_as_owner() from public, anon, authenticated;
comment on function private.nubenta_add_company_creator_as_owner() is
  'Trigger interno: registra como owner al creador de una empresa. No exponer por Data API.';

commit;
