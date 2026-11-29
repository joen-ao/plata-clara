-- Personas 100 % sintéticas. Los auth.users los crea scripts/demo-reset.ts con estos mismos ids.
create or replace function demo.seed_base() returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, display_name, country_of_origin, id_doc_type, city, demo_alias) values
    ('10000000-0000-4000-8000-000000000001', 'Yorgelis', 'VE', 'PPT', 'Barranquilla', 'yorgelis'),
    ('10000000-0000-4000-8000-000000000002', 'Yorgelis', 'VE', 'PPT', 'Barranquilla', 'yorgelis-gemela'),
    ('10000000-0000-4000-8000-000000000003', 'Daniela', 'VE', 'PPT', 'Bogotá', 'relleno-familiar'),
    ('10000000-0000-4000-8000-000000000004', 'Wilmer', 'VE', 'PPT', 'Medellín', 'relleno-venta'),
    ('10000000-0000-4000-8000-000000000005', 'Rosmary', 'VE', 'PPT', 'Cali', 'relleno-salario');
  insert into public.accounts (id, user_id, currency, balance_available)
  select ('11000000-0000-4000-8000-00000000000' || right(u.id::text, 1))::uuid, u.id, 'USD', 62.30 from public.users u
  union all
  select ('12000000-0000-4000-8000-00000000000' || right(u.id::text, 1))::uuid, u.id, 'COP', 0 from public.users u;
  insert into public.savings_goals (user_id) select id from public.users;
end $$;

-- Retención simulada, idéntica para Yorgelis y su gemela salvo los ids.
create or replace function demo.seed_hold(n integer, p_type text, p_amount numeric, p_payer text, p_country text,
  p_rail text, p_docs jsonb, p_eta integer, p_age interval) returns void
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := ('10000000-0000-4000-8000-00000000000' || n)::uuid;
  a uuid := ('11000000-0000-4000-8000-00000000000' || n)::uuid;
  m uuid := ('13000000-0000-4000-8000-00000000000' || n)::uuid;
  h uuid := ('14000000-0000-4000-8000-00000000000' || n)::uuid;
begin
  insert into public.movements (id, account_id, user_id, direction, amount, currency, counterparty_name,
    counterparty_country, rail, status, scenario_tag, occurred_at)
  values (m, a, u, 'in', p_amount, 'USD', p_payer, p_country, p_rail, 'held', 'demo_start', now() - p_age);
  update public.accounts set balance_held = balance_held + p_amount where id = a;
  insert into public.holds (id, movement_id, user_id, income_type, required_docs, eta_minutes, created_at, updated_at)
  values (h, m, u, p_type, p_docs, p_eta, now() - p_age, now() - p_age);
end $$;

-- Caso ya enviado (relleno y gemela).
create or replace function demo.seed_case(n integer, p_sent interval, p_in_review boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := ('10000000-0000-4000-8000-00000000000' || n)::uuid;
  h uuid := ('14000000-0000-4000-8000-00000000000' || n)::uuid;
  c uuid := ('15000000-0000-4000-8000-00000000000' || n)::uuid;
begin
  insert into public.cases (id, hold_id, user_id, created_at, updated_at) values (c, h, u, now() - p_sent, now() - p_sent);
  insert into public.case_events (case_id, actor_type, actor_id, event_type, payload, created_at)
  values (c, 'user', u::text, 'user_submitted', '{"documents": 1}', now() - p_sent);
  update public.holds set status = case when p_in_review then 'in_review' else 'submitted' end,
    submitted_at = now() - p_sent,
    in_review_at = case when p_in_review then now() - p_sent + interval '10 minutes' end,
    updated_at = now() - p_sent where id = h;
end $$;
