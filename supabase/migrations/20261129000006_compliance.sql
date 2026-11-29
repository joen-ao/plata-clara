-- Esquema segregado. No está expuesto en PostgREST (supabase/config.jsonc → api.schemas).
create schema compliance;
revoke all on schema compliance from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console;
alter default privileges in schema compliance revoke all on tables from public, anon, authenticated, service_role;

create table compliance.risk_flags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  movement_id uuid references public.movements (id) on delete cascade,
  flag_code text not null,
  score numeric(5, 2),
  created_at timestamptz not null default now()
);
create table compliance.ros_status (
  case_id uuid primary key references public.cases (id) on delete cascade,
  status text not null default 'none' check (status in ('none', 'filed')),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table compliance.risk_flags enable row level security;
alter table compliance.ros_status enable row level security;
revoke all on all tables in schema compliance from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console;

grant usage on schema compliance to pc_compliance;
grant select, insert, update on compliance.ros_status to pc_compliance;
grant select on compliance.risk_flags to pc_compliance;
create policy ros_compliance on compliance.ros_status for all to pc_compliance using (true) with check (true);
create policy flags_compliance on compliance.risk_flags for select to pc_compliance using (true);
