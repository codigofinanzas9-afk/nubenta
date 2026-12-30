-- NUBENTA | Facturas recibidas por CUIT de empresa
-- Migración incremental. Ejecutar en Supabase > SQL Editor, primero en desarrollo.
-- No crea una conexión ARCA: prepara el modelo seguro para una integración posterior.
-- No elimina ni modifica registros existentes.

begin;

-- 1) CUIT fiscal de la empresa activa.
alter table public.companies
  add column if not exists tax_id text;

alter table public.companies
  add column if not exists business_sector text;

comment on column public.companies.business_sector is
  'Actividad principal elegida para adaptar flujos y sugerencias de gestión. No reemplaza la actividad fiscal declarada.';

create or replace function public.nubenta_valid_cuit(p_cuit text)
returns boolean
language plpgsql
immutable
strict
as $$
declare
  v text := regexp_replace(p_cuit, '[^0-9]', '', 'g');
  weights integer[] := array[5,4,3,2,7,6,5,4,3,2];
  total integer := 0;
  check_digit integer;
  remainder integer;
  i integer;
begin
  if length(v) <> 11 then return false; end if;
  for i in 1..10 loop
    total := total + substring(v from i for 1)::integer * weights[i];
  end loop;
  remainder := 11 - (total % 11);
  if remainder = 11 then
    check_digit := 0;
  elsif remainder = 10 then
    check_digit := 9;
  else
    check_digit := remainder;
  end if;
  return substring(v from 11 for 1)::integer = check_digit;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'companies_tax_id_valid_cuit'
      and conrelid = 'public.companies'::regclass
  ) then
    alter table public.companies
      add constraint companies_tax_id_valid_cuit
      check (tax_id is null or public.nubenta_valid_cuit(tax_id));
  end if;
end $$;

comment on column public.companies.tax_id is
  'CUIT de la empresa receptora. Se utiliza como criterio de pertenencia para facturas recibidas.';

-- 2) Registro normalizado de facturas recibidas.
create table if not exists public.supplier_invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  receiver_cuit text not null,
  issuer_cuit text not null,
  issuer_name text not null,
  invoice_type text not null,
  point_of_sale integer not null check (point_of_sale >= 0),
  invoice_number bigint not null check (invoice_number > 0),
  issued_at date not null,
  due_date date,
  currency_code text not null default 'ARS',
  net_amount numeric(20,2) not null default 0,
  vat_amount numeric(20,2) not null default 0,
  other_taxes numeric(20,2) not null default 0,
  total_amount numeric(20,2) not null,
  cae text,
  cae_due_date date,
  source_channel text not null default 'manual'
    check (source_channel in ('arca_portal_export','email','drive','upload','manual','api','spreadsheet_import')),
  source_reference text,
  fingerprint text not null,
  status text not null default 'pending_review'
    check (status in ('pending_review','validated','needs_review','rejected','voided')),
  classification text,
  accounting_period text,
  file_object_path text,
  source_payload jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint supplier_invoices_receiver_cuit_valid
    check (public.nubenta_valid_cuit(receiver_cuit)),
  constraint supplier_invoices_issuer_cuit_valid
    check (public.nubenta_valid_cuit(issuer_cuit)),
  constraint supplier_invoices_fingerprint_unique
    unique (company_id, fingerprint)
);

alter table public.supplier_invoices
  add column if not exists line_description text,
  add column if not exists management_category text,
  add column if not exists classification_score numeric(5,2),
  add column if not exists payment_status text not null default 'pending',
  add column if not exists source_file_name text,
  add column if not exists company_sector_snapshot text;

alter table public.supplier_invoices
  drop constraint if exists supplier_invoices_source_channel_check;

alter table public.supplier_invoices
  add constraint supplier_invoices_source_channel_check
  check (source_channel in (
    'arca_portal_export','email','drive','upload','manual','api','spreadsheet_import'
  ));

create index if not exists supplier_invoices_company_date_idx
  on public.supplier_invoices (company_id, issued_at desc);

create index if not exists supplier_invoices_company_status_idx
  on public.supplier_invoices (company_id, status, issued_at desc);

create index if not exists supplier_invoices_issuer_idx
  on public.supplier_invoices (company_id, issuer_cuit);

alter table public.supplier_invoices enable row level security;

grant select, insert on public.supplier_invoices to authenticated;
-- El navegador solo puede modificar campos de revisión/gestión. La empresa,
-- el CUIT receptor, el emisor y la identidad del comprobante quedan inmutables.
revoke update on public.supplier_invoices from authenticated;
grant update (
  status,
  classification,
  management_category,
  classification_score,
  accounting_period,
  payment_status,
  line_description,
  reviewed_at,
  reviewed_by,
  updated_at
) on public.supplier_invoices to authenticated;

drop policy if exists "NUBENTA invoice members read" on public.supplier_invoices;
create policy "NUBENTA invoice members read"
on public.supplier_invoices for select
to authenticated
using (public.nubenta_is_company_member(company_id));

drop policy if exists "NUBENTA invoice operators insert" on public.supplier_invoices;
create policy "NUBENTA invoice operators insert"
on public.supplier_invoices for insert
to authenticated
with check (
  public.nubenta_has_company_role(company_id, array['owner','admin','accountant','operator'])
  and created_by = auth.uid()
  and exists (
    select 1 from public.companies c
    where c.id = company_id
      and c.tax_id = receiver_cuit
  )
);

drop policy if exists "NUBENTA invoice operators update" on public.supplier_invoices;
create policy "NUBENTA invoice operators update"
on public.supplier_invoices for update
to authenticated
using (
  public.nubenta_has_company_role(company_id, array['owner','admin','accountant','operator'])
)
with check (
  public.nubenta_has_company_role(company_id, array['owner','admin','accountant','operator'])
  and (reviewed_by is null or reviewed_by = auth.uid())
);

-- El CUIT receptor queda como dato histórico del comprobante. Si la empresa
-- cambia su CUIT, las facturas anteriores siguen siendo revisables. Los campos
-- de pertenencia no pueden modificarse con los permisos de navegador otorgados.
comment on column public.supplier_invoices.receiver_cuit is
  'CUIT receptor histórico del comprobante; no cambia cuando la empresa actualiza su CUIT.';

-- 3) Bucket privado para los PDF/XML originales. El archivo no debe quedar público.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'nubenta-company-invoices',
  'nubenta-company-invoices',
  false,
  20971520,
  array['application/pdf','text/xml','application/xml','application/octet-stream']
)
on conflict (id) do update
set public = false,
    file_size_limit = 20971520,
    allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'NUBENTA invoice files members read'
  ) then
    create policy "NUBENTA invoice files members read"
    on storage.objects for select
    to authenticated
    using (
      bucket_id = 'nubenta-company-invoices'
      and public.nubenta_is_company_member((storage.foldername(name))[1]::uuid)
    );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'NUBENTA invoice files operators upload'
  ) then
    create policy "NUBENTA invoice files operators upload"
    on storage.objects for insert
    to authenticated
    with check (
      bucket_id = 'nubenta-company-invoices'
      and public.nubenta_has_company_role(
        (storage.foldername(name))[1]::uuid,
        array['owner','admin','accountant','operator']
      )
    );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'NUBENTA invoice files operators update'
  ) then
    create policy "NUBENTA invoice files operators update"
    on storage.objects for update
    to authenticated
    using (
      bucket_id = 'nubenta-company-invoices'
      and public.nubenta_has_company_role(
        (storage.foldername(name))[1]::uuid,
        array['owner','admin','accountant','operator']
      )
    )
    with check (
      bucket_id = 'nubenta-company-invoices'
      and public.nubenta_has_company_role(
        (storage.foldername(name))[1]::uuid,
        array['owner','admin','accountant','operator']
      )
    );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'NUBENTA invoice files admins delete'
  ) then
    create policy "NUBENTA invoice files admins delete"
    on storage.objects for delete
    to authenticated
    using (
      bucket_id = 'nubenta-company-invoices'
      and public.nubenta_has_company_role(
        (storage.foldername(name))[1]::uuid,
        array['owner','admin']
      )
    );
  end if;
end $$;

commit;

-- Verificación posterior:
-- select id, name, tax_id from public.companies;
-- select company_id, receiver_cuit, issuer_name, invoice_type, issued_at, total_amount, status
-- from public.supplier_invoices order by issued_at desc;
--
-- IMPORTANTE: la integración ARCA/API no se activa con esta migración.
-- Debe desarrollarse en servidor, autorizarse por empresa/CUIT, probarse en homologación,
-- validar duplicados y comprobantes, y recién después habilitar producción.
