-- Eventos disparables de la demo. Solo usuarias sintéticas; ninguno toca casos ni compliance.
create or replace function demo.incoming_payment(p_user uuid, p_scenario text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a public.accounts; v_id uuid; s record;
begin
  select * into s from (values
    ('carla_unexpected', 'Carla Méndez', 'US', 'wire', 120.00),
    ('brightline_monthly', 'Brightline Studio LLC', 'US', 'ach', 450.00),
    ('brother_rent', 'Luis Marín', 'CL', 'wire', 100.00)) as t (scenario, payer, country, rail, amount)
   where t.scenario = p_scenario;
  if not found then return null; end if;
  select ac.* into a from public.accounts ac join public.users u on u.id = ac.user_id
   where ac.user_id = p_user and ac.currency = 'USD' and u.is_synthetic for update of ac;
  if not found then return null; end if;
  insert into public.movements (account_id, user_id, direction, amount, currency, counterparty_name, counterparty_country, rail, status, scenario_tag)
  values (a.id, p_user, 'in', s.amount, 'USD', s.payer, s.country, s.rail, 'available', p_scenario) returning id into v_id;
  update public.accounts set balance_available = balance_available + s.amount where id = a.id;
  return v_id;
end $$;

-- Plan B del guion: solo si no hay una retención en curso.
create or replace function demo.hold_payment(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a public.accounts; v_mov uuid; v_hold uuid;
begin
  select ac.* into a from public.accounts ac join public.users u on u.id = ac.user_id
   where ac.user_id = p_user and ac.currency = 'USD' and u.is_synthetic for update of ac;
  if not found or exists (select 1 from public.holds where user_id = p_user and status not in ('released', 'rejected')) then
    return null;
  end if;
  insert into public.movements (account_id, user_id, direction, amount, currency, counterparty_name, counterparty_country, rail, status, scenario_tag)
  values (a.id, p_user, 'in', 450, 'USD', 'Brightline Studio LLC', 'US', 'ach', 'held', 'brightline_nov') returning id into v_mov;
  update public.accounts set balance_held = balance_held + 450 where id = a.id;
  insert into public.holds (movement_id, user_id, income_type, required_docs, eta_minutes)
  values (v_mov, p_user, 'client', '[{"doc_id":"DOC_INVOICE_PERIOD","fields":{"period":"2026-11","payer_name":"Brightline Studio LLC"}}]', 240)
  returning id into v_hold;
  return v_hold;
end $$;

-- Bandeja de SMS simulados del panel: falsos disparados y respaldos de avisos reales de esa usuaria.
create or replace function demo.sms_inbox(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x ->> 'at' desc), '[]') from (
    select jsonb_build_object('kind', 'fake', 'scenario', payload ->> 'scenario', 'text', null, 'at', created_at) as x
      from public.demo_events where type = 'fake_sms' and payload ->> 'user_id' = p_user::text
    union all
    select jsonb_build_object('kind', 'real', 'scenario', null, 'text', rendered_sms, 'at', sent_at)
      from public.notifications where user_id = p_user and rendered_sms is not null) q
$$;

create or replace function demo.log_event(p_type text, p_triggered_by text, p_payload jsonb) returns uuid
language sql security definer set search_path = '' as $$
  insert into public.demo_events (type, triggered_by, payload) values (p_type, p_triggered_by, p_payload) returning id
$$;
