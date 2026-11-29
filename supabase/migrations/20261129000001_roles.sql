-- Roles de servicio de Plata Clara. Se crean SIN login: la contraseña la pone
-- `pnpm db:roles` desde variables de entorno (nunca en el repo).
do $$
declare r text;
begin
  foreach r in array array['pc_belo_mock', 'pc_user_agent', 'pc_console', 'pc_compliance'] loop
    if not exists (select 1 from pg_roles where rolname = r) then
      execute format('create role %I nologin noinherit', r);
    end if;
    execute format('grant %I to postgres', r);
    execute format('grant usage on schema public to %I', r);
  end loop;
end $$;

comment on role pc_belo_mock is 'Mock de Belo (belo-mcp). Sin acceso a compliance.';
comment on role pc_user_agent is 'Procesos de IA. Sin acceso a compliance ni escritura de estados.';
comment on role pc_console is 'Servidor de la consola. Sin acceso a compliance.';
comment on role pc_compliance is 'Solo la ruta de demo del interruptor ROS.';

-- Nada queda accesible por defecto: cada migración concede lo mínimo.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated, service_role;

create or replace function public.is_analyst() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'analyst'
$$;
revoke all on function public.is_analyst() from public;
grant execute on function public.is_analyst() to authenticated;

-- El mock fija a quién representa antes de cada lectura (defensa en profundidad).
create or replace function public.acting_user() returns uuid
language sql stable set search_path = '' as $$
  select nullif(current_setting('pc.user_ref', true), '')::uuid
$$;
revoke all on function public.acting_user() from public;
grant execute on function public.acting_user() to pc_belo_mock, pc_user_agent;

-- Auditoría de solo inserción. El único que puede borrar es el reset de la demo.
create or replace function public.forbid_mutation() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and current_user = 'postgres'
     and current_setting('pc.demo_reset', true) = 'on' then
    return old;
  end if;
  raise exception '% es de solo insercion', tg_table_name using errcode = '42501';
end $$;
revoke all on function public.forbid_mutation() from public;
