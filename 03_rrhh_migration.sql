-- NUBENTA | RR. HH. | Base multiempresa (migración aditiva)
-- Requiere haber ejecutado 01_multiempresa_migration.sql.
-- Ejecutar en Supabase > SQL Editor. No elimina ni modifica datos existentes.
-- Esta migración crea la estructura de datos; la interfaz del módulo se integra
-- en una fase posterior cuando el frontend esté presente en el repositorio.

begin;

create table if not exists public.hr_employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_code text,
  first_name text not null check (length(trim(first_name)) > 0),
  last_name text not null check (length(trim(last_name)) > 0),
  work_email text,
  phone text,
  department text,
  job_title text,
  employment_type text not null default 'unspecified'
    check (employment_type in ('unspecified','full_time','part_time','temporary','contractor')),
  employment_status text not null default 'active'
    check (employment_status in ('active','on_leave','terminated')),
  hire_date date,
  termination_date date,
  notes text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, employee_code),
  check (termination_date is null or hire_date is null or termination_date >= hire_date)
);

create table if not exists public.hr_attendance (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id uuid not null references public.hr_employees(id) on delete cascade,
  attendance_date date not null,
  status text not null
    check (status in ('present','absent','late','remote','half_day','justified_absence')),
  check_in time,
  check_out time,
  minutes_late integer not null default 0 check (minutes_late >= 0),
  notes text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, attendance_date),
  check (check_out is null or check_in is null or check_out >= check_in)
);

create table if not exists public.hr_leave_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id uuid not null references public.hr_employees(id) on delete cascade,
  leave_type text not null
    check (leave_type in ('annual_leave','sick_leave','maternity_paternity','personal','unpaid','other')),
  start_date date not null,
  end_date date not null,
  days_requested numeric(7,2) not null check (days_requested > 0),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','cancelled')),
  employee_comment text,
  reviewer_comment text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- Registro de estimaciones, no reemplaza recibos oficiales ni liquidación profesional.
create table if not exists public.hr_payroll_estimates (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id uuid not null references public.hr_employees(id) on delete cascade,
  period_month date not null,
  currency_code text not null default 'ARS'
    check (currency_code in ('ARS','USD')),
  gross_amount numeric(16,2) not null default 0 check (gross_amount >= 0),
  employee_deductions numeric(16,2) not null default 0 check (employee_deductions >= 0),
  employer_contributions numeric(16,2) not null default 0 check (employer_contributions >= 0),
  other_employer_costs numeric(16,2) not null default 0 check (other_employer_costs >= 0),
  estimated_net_amount numeric(16,2) generated always as (gross_amount - employee_deductions) stored,
  estimated_total_cost numeric(16,2) generated always as (gross_amount + employer_contributions + other_employer_costs) stored,
  assumptions jsonb not null default '{}'::jsonb,
  status text not null default 'draft'
    check (status in ('draft','reviewed','void')),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, period_month, currency_code)
);

create index if not exists hr_employees_company_status_idx
  on public.hr_employees (company_id, employment_status);
create index if not exists hr_attendance_company_date_idx
  on public.hr_attendance (company_id, attendance_date);
create index if not exists hr_leave_company_status_idx
  on public.hr_leave_requests (company_id, status, start_date);
create index if not exists hr_payroll_company_period_idx
  on public.hr_payroll_estimates (company_id, period_month);

-- Verifica que cada registro hijo pertenezca a la misma empresa que su empleado.
create or replace function public.nubenta_hr_validate_employee_company()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.hr_employees e
    where e.id = new.employee_id and e.company_id = new.company_id
  ) then
    raise exception 'El empleado no pertenece a la empresa seleccionada.';
  end if;
  return new;
end;
$$;

drop trigger if exists nubenta_hr_attendance_company_check on public.hr_attendance;
create trigger nubenta_hr_attendance_company_check
before insert or update of employee_id, company_id on public.hr_attendance
for each row execute function public.nubenta_hr_validate_employee_company();

drop trigger if exists nubenta_hr_leave_company_check on public.hr_leave_requests;
create trigger nubenta_hr_leave_company_check
before insert or update of employee_id, company_id on public.hr_leave_requests
for each row execute function public.nubenta_hr_validate_employee_company();

drop trigger if exists nubenta_hr_payroll_company_check on public.hr_payroll_estimates;
create trigger nubenta_hr_payroll_company_check
before insert or update of employee_id, company_id on public.hr_payroll_estimates
for each row execute function public.nubenta_hr_validate_employee_company();

alter table public.hr_employees enable row level security;
alter table public.hr_attendance enable row level security;
alter table public.hr_leave_requests enable row level security;
alter table public.hr_payroll_estimates enable row level security;

grant select, insert, update, delete on public.hr_employees to authenticated;
grant select, insert, update, delete on public.hr_attendance to authenticated;
grant select, insert, update, delete on public.hr_leave_requests to authenticated;
grant select, insert, update, delete on public.hr_payroll_estimates to authenticated;

-- Lectura restringida a miembros de la empresa; escritura para roles operativos.
drop policy if exists "NUBENTA HR members read employees" on public.hr_employees;
create policy "NUBENTA HR members read employees" on public.hr_employees
for select to authenticated using (public.nubenta_is_company_member(company_id));
drop policy if exists "NUBENTA HR operators insert employees" on public.hr_employees;
create policy "NUBENTA HR operators insert employees" on public.hr_employees
for insert to authenticated with check (
  public.nubenta_has_company_role(company_id, array['owner','admin','accountant','operator'])
  and created_by = auth.uid()
);
drop policy if exists "NUBENTA HR operators update employees" on public.hr_employees;
create policy "NUBENTA HR operators update employees" on public.hr_employees
for update to authenticated using (
  public.nubenta_has_company_role(company_id, array['owner','admin','accountant','operator'])
) with check (public.nubenta_has_company_role(company_id, array['owner','admin','accountant','operator']));
drop policy if exists "NUBENTA HR admins delete employees" on public.hr_employees;
create policy "NUBENTA HR admins delete employees" on public.hr_employees
for delete to authenticated using (public.nubenta_has_company_role(company_id, array['owner','admin']));

-- Políticas comunes para asistencia, licencias y estimaciones.
do $$
declare
  t text;
begin
  foreach t in array array['hr_attendance','hr_leave_requests','hr_payroll_estimates'] loop
    execute format('drop policy if exists %I on public.%I', 'NUBENTA ' || t || ' members read', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.nubenta_is_company_member(company_id))',
      'NUBENTA ' || t || ' members read', t
    );
    execute format('drop policy if exists %I on public.%I', 'NUBENTA ' || t || ' operators insert', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.nubenta_has_company_role(company_id, array[''owner'',''admin'',''accountant'',''operator'']) and created_by = auth.uid())',
      'NUBENTA ' || t || ' operators insert', t
    );
    execute format('drop policy if exists %I on public.%I', 'NUBENTA ' || t || ' operators update', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.nubenta_has_company_role(company_id, array[''owner'',''admin'',''accountant'',''operator''])) with check (public.nubenta_has_company_role(company_id, array[''owner'',''admin'',''accountant'',''operator'']))',
      'NUBENTA ' || t || ' operators update', t
    );
    execute format('drop policy if exists %I on public.%I', 'NUBENTA ' || t || ' admins delete', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.nubenta_has_company_role(company_id, array[''owner'',''admin'']))',
      'NUBENTA ' || t || ' admins delete', t
    );
  end loop;
end $$;

commit;

-- Próxima fase de aplicación:
-- 1) Pantallas RR. HH. (resumen, legajos, asistencia, licencias, liquidaciones, informes).
-- 2) Persistencia siempre con company_id de la empresa activa.
-- 3) Exportación Excel y conexión de costos laborales con Finanzas.
-- 4) Reglas laborales/convenios argentinos verificables antes de presentar liquidaciones como definitivas.
