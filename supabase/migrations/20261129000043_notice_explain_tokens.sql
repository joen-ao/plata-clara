-- F4: entre /verify y /explain el texto pegado vive aquí como mucho 5 minutos (en Vercel no hay memoria compartida
-- entre invocaciones). Minimización:
--   · esquema privado, sin PostgREST, con RLS y sin ningún grant: solo entran estas dos funciones (pc_console);
--   · UNLOGGED: el texto no llega al WAL ni a las réplicas ni a los respaldos que salen de él;
--   · un uso: leerlo lo borra; atado a la usuaria que verificó;
--   · cada emisión y cada lectura barren lo vencido, de cualquier usuaria.
-- El registro duradero (public.verifications) sigue guardando solo hash, largo y banderas.
create schema private_notify;
revoke all on schema private_notify from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
alter default privileges in schema private_notify revoke all on tables from public, anon, authenticated, service_role;

create unlogged table private_notify.explain_tokens (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  verification_id uuid not null unique references public.verifications (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  expires_at timestamptz not null default clock_timestamp() + interval '5 minutes'
);
alter table private_notify.explain_tokens enable row level security;
revoke all on private_notify.explain_tokens
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;

-- Solo para una verificación propia, no genuina y cuyo hash es el de este texto.
create or replace function public.issue_explain_token(p_user uuid, p_verification uuid, p_text text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_token uuid;
begin
  delete from private_notify.explain_tokens where expires_at <= clock_timestamp();
  if not exists (select 1 from public.verifications where id = p_verification and user_id = p_user and verdict <> 'genuine'
                   and input_sha256 = encode(sha256(convert_to(p_text, 'UTF8')), 'hex')) then
    return null;
  end if;
  insert into private_notify.explain_tokens (user_id, verification_id, body) values (p_user, p_verification, p_text)
  on conflict (verification_id) do nothing returning token into v_token;
  return v_token;
end $$;

create or replace function public.consume_explain_token(p_user uuid, p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  delete from private_notify.explain_tokens where expires_at <= clock_timestamp();
  delete from private_notify.explain_tokens where token = p_token and user_id = p_user
  returning jsonb_build_object('verification_id', verification_id, 'text', body) into v;
  return v;
end $$;

revoke all on function public.issue_explain_token(uuid, uuid, text), public.consume_explain_token(uuid, uuid)
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant execute on function public.issue_explain_token(uuid, uuid, text), public.consume_explain_token(uuid, uuid) to pc_console;
