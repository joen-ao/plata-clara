-- Funciones de la demo (las define supabase/seed/*.sql). No expuesto en PostgREST.
create schema if not exists demo;
revoke all on schema demo from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_compliance;
grant usage on schema demo to pc_console;
alter default privileges in schema demo revoke execute on functions from public;
