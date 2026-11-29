-- F5: usar la plata. Todo simulado; nada se mueve sin la confirmación de la usuaria.
create table public.transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('to_savings', 'remittance', 'fx_local')),
  source_movement_id uuid references public.movements (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  currency char(3) not null check (currency in ('USD', 'COP')),
  quote jsonb,
  beneficiary jsonb,
  status text not null check (status in ('previewed', 'completed', 'cancelled')),
  user_approved_at timestamptz,
  simulated boolean not null default true check (simulated),
  created_at timestamptz not null default now(),
  constraint transfers_completed_needs_approval check (status <> 'completed' or user_approved_at is not null),
  constraint transfers_remittance_shape check (kind <> 'remittance' or (quote ? 'preview_id' and quote ? 'expires_at' and beneficiary is not null)),
  constraint transfers_savings_shape check (kind <> 'to_savings' or source_movement_id is not null)
);
create index on public.transfers (user_id, created_at desc);
-- Idempotencia también en el esquema: una cotización o un pago originan un solo movimiento.
create unique index transfers_one_per_preview on public.transfers ((quote ->> 'preview_id')) where kind = 'remittance';
create unique index transfers_one_saving_per_movement on public.transfers (source_movement_id) where kind = 'to_savings';

create table public.save_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  movement_id uuid not null unique references public.movements (id) on delete cascade,
  percent smallint not null default 10 check (percent = 10),
  amount numeric(14, 2) not null check (amount > 0),
  status text not null default 'shown' check (status in ('shown', 'accepted', 'dismissed')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index on public.save_suggestions (user_id);

create table public.fx_cache (
  pair text primary key check (pair in ('USD/COP')),
  value numeric(14, 4) not null check (value > 0),
  as_of date not null,
  -- 'placeholder' es un valor inventado: nunca se muestra como dato público.
  source text not null check (source in ('datos.gov.co', 'placeholder')),
  fetched_at timestamptz not null default now()
);

comment on table public.save_suggestions is 'Propuesta de specs/features/README.md (F5): no repetir la sugerencia de ahorro. No está en el modelo del SPEC.';
comment on table public.fx_cache is 'Propuesta de specs/features/README.md (F5, F7): TRM en caché. source=placeholder es inventado.';
comment on table public.transfers is 'Movimientos 100 % simulados (check simulated).';

alter table public.transfers enable row level security;
alter table public.save_suggestions enable row level security;
alter table public.fx_cache enable row level security;
revoke all on public.transfers, public.save_suggestions, public.fx_cache
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant select on public.transfers, public.save_suggestions, public.fx_cache to authenticated;
create policy transfers_own on public.transfers for select to authenticated using (user_id = (select auth.uid()));
create policy suggestions_own on public.save_suggestions for select to authenticated using (user_id = (select auth.uid()));
create policy fx_read on public.fx_cache for select to authenticated using (true);
grant select, insert, update on public.fx_cache to pc_console;
create policy fx_console on public.fx_cache for all to pc_console using (true) with check (true);

-- Sugerencia perezosa: se calcula al pedirla, sin trigger y sin escribir ni bloquear `holds`.
create or replace function public.pending_save_suggestion()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); v jsonb;
begin
  if u is null then return null; end if;
  insert into public.save_suggestions (user_id, movement_id, amount)
  select u, m.id, round(m.amount * 0.10, 2)
    from public.holds h join public.movements m on m.id = h.movement_id
   where h.user_id = u and m.user_id = u and h.status = 'released' and m.status = 'available'
     and m.direction = 'in' and m.currency = 'USD' and round(m.amount * 0.10, 2) > 0
  on conflict (movement_id) do nothing;
  select jsonb_build_object('id', s.id, 'movement_id', s.movement_id, 'percent', s.percent,
                            'amount', s.amount, 'currency', m.currency)
    into v from public.save_suggestions s join public.movements m on m.id = s.movement_id
   where s.user_id = u and s.status = 'shown' order by s.created_at desc, m.occurred_at desc, s.id limit 1;
  return v;
end $$;

-- Errores como dato. Repetir la misma confirmación devuelve el mismo resultado sin mover plata otra vez.
create or replace function public.apply_savings(p_suggestion uuid, p_accept boolean, p_user_confirmed boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid(); s public.save_suggestions; a public.accounts; v_transfer uuid; v_balance numeric; v_replay boolean := false;
begin
  if u is null then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  if p_user_confirmed is not true then return jsonb_build_object('ok', false, 'error', 'APPROVAL_REQUIRED'); end if;
  if p_accept is null then return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT'); end if;
  select * into s from public.save_suggestions where id = p_suggestion and user_id = u for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;

  if s.status <> 'shown' then
    if s.status <> (case when p_accept then 'accepted' else 'dismissed' end) then
      return jsonb_build_object('ok', false, 'error', 'INVALID_STATE');
    end if;
    v_replay := true;
    select id into v_transfer from public.transfers where source_movement_id = s.movement_id and kind = 'to_savings';
  elsif p_accept then
    select * into a from public.accounts where user_id = u and currency = 'USD' for update;
    if not found then return jsonb_build_object('ok', false, 'error', 'INVALID_STATE'); end if;
    if a.balance_available < s.amount then return jsonb_build_object('ok', false, 'error', 'INSUFFICIENT_FUNDS'); end if;
    insert into public.savings_goals (user_id, balance) values (u, s.amount)
      on conflict (user_id) do update set balance = public.savings_goals.balance + excluded.balance, updated_at = now();
    update public.accounts set balance_available = balance_available - s.amount where id = a.id;
    insert into public.movements (account_id, user_id, direction, amount, currency, counterparty_name, rail, status)
      values (a.id, u, 'out', s.amount, 'USD', 'Alcancía', 'internal', 'completed');
    insert into public.transfers (user_id, kind, source_movement_id, amount, currency, status, user_approved_at)
      values (u, 'to_savings', s.movement_id, s.amount, 'USD', 'completed', clock_timestamp()) returning id into v_transfer;
    update public.save_suggestions set status = 'accepted', decided_at = now() where id = s.id;
    insert into public.audit_log (actor_type, actor_id, action, entity, entity_id)
      values ('user', u::text, 'savings_accepted', 'transfer', v_transfer::text);
  else
    update public.save_suggestions set status = 'dismissed', decided_at = now() where id = s.id;
  end if;

  select balance into v_balance from public.savings_goals where user_id = u;
  return jsonb_build_object('ok', true, 'accepted', p_accept, 'transfer_id', v_transfer,
                            'savings_balance', coalesce(v_balance, 0), 'replay', v_replay);
end $$;

-- La cotización la escribe el servidor (la usuaria no fija su tasa) y no mueve plata.
create or replace function public.create_remittance_preview(p_user uuid, p_preview uuid, p_amount numeric, p_rate numeric,
  p_fee numeric, p_trm numeric, p_trm_date date, p_expires timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_expires timestamptz := least(p_expires, clock_timestamp() + interval '60 seconds');
begin
  if p_preview is null or p_amount is null or p_amount <= 0 or p_amount > 1000 or p_amount <> round(p_amount, 2)
     or p_rate is null or p_rate <= 0 or p_fee is null or p_fee < 0 or p_fee >= p_amount
     or p_expires is null or (p_trm is null) <> (p_trm_date is null) then
    return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT');
  end if;
  insert into public.transfers (user_id, kind, amount, currency, status, beneficiary, quote)
  values (p_user, 'remittance', p_amount, 'USD', 'previewed',
    '{"first_name":"Carmen","country":"VE","city":"Maracaibo"}',
    jsonb_build_object('preview_id', p_preview, 'rate_usd_ves', p_rate, 'fee_usd', p_fee,
                       'trm', p_trm, 'trm_date', p_trm_date, 'expires_at', v_expires))
  returning id into v_id;
  return jsonb_build_object('ok', true, 'transfer_id', v_id, 'expires_at', v_expires);
exception
  when unique_violation then return jsonb_build_object('ok', false, 'error', 'INVALID_STATE');
  when foreign_key_violation then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
end $$;

-- `amount` incluye la comisión: es exactamente lo que sale de la cuenta.
create or replace function public.apply_remittance(p_preview uuid, p_user_confirmed boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); t public.transfers; a public.accounts;
begin
  if u is null then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  if p_user_confirmed is not true then return jsonb_build_object('ok', false, 'error', 'APPROVAL_REQUIRED'); end if;
  select * into t from public.transfers
   where kind = 'remittance' and quote ->> 'preview_id' = p_preview::text and user_id = u for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  if t.status = 'completed' then
    return jsonb_build_object('ok', true, 'transfer_id', t.id, 'status', 'completed', 'replay', true);
  end if;
  if t.status = 'cancelled' then return jsonb_build_object('ok', false, 'error', 'QUOTE_EXPIRED'); end if;

  select * into a from public.accounts where user_id = u and currency = t.currency for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'INVALID_STATE'); end if;
  if (t.quote ->> 'expires_at')::timestamptz <= clock_timestamp() then
    update public.transfers set status = 'cancelled' where id = t.id;
    return jsonb_build_object('ok', false, 'error', 'QUOTE_EXPIRED');
  end if;
  if a.balance_available < t.amount then return jsonb_build_object('ok', false, 'error', 'INSUFFICIENT_FUNDS'); end if;

  update public.accounts set balance_available = balance_available - t.amount where id = a.id;
  insert into public.movements (account_id, user_id, direction, amount, currency, counterparty_name, counterparty_country, rail, status)
    values (a.id, u, 'out', t.amount, t.currency, t.beneficiary ->> 'first_name', t.beneficiary ->> 'country', 'sim_local', 'completed');
  update public.transfers set status = 'completed', user_approved_at = clock_timestamp() where id = t.id;
  insert into public.audit_log (actor_type, actor_id, action, entity, entity_id)
    values ('user', u::text, 'remittance_confirmed', 'transfer', t.id::text);
  return jsonb_build_object('ok', true, 'transfer_id', t.id, 'status', 'completed', 'replay', false);
end $$;

revoke all on function public.pending_save_suggestion(), public.apply_savings(uuid, boolean, boolean),
  public.apply_remittance(uuid, boolean),
  public.create_remittance_preview(uuid, uuid, numeric, numeric, numeric, numeric, date, timestamptz)
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
-- Mover plata: solo el JWT de la usuaria. Ningún rol de servicio ni de IA puede ejecutar esto.
grant execute on function public.pending_save_suggestion(), public.apply_savings(uuid, boolean, boolean),
  public.apply_remittance(uuid, boolean) to authenticated;
grant execute on function public.create_remittance_preview(uuid, uuid, numeric, numeric, numeric, numeric, date, timestamptz) to pc_console;
