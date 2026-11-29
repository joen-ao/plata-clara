-- Todas las columnas de `holds` son aptas para la usuaria. Escalar un caso o
-- marcar ROS NUNCA escribe aquí: un UPDATE emitiría un evento Realtime.
create table public.holds (
  id uuid primary key default gen_random_uuid(),
  movement_id uuid not null unique references public.movements (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  public_category text not null default 'HOLD_CAT_SOURCE_OF_FUNDS'
    check (public_category = 'HOLD_CAT_SOURCE_OF_FUNDS'),
  income_type text not null check (income_type in ('client', 'family', 'sale', 'salary')),
  required_docs jsonb not null check (jsonb_typeof(required_docs) = 'array'),
  status text not null default 'awaiting_docs'
    check (status in ('awaiting_docs', 'submitted', 'in_review', 'more_info', 'released', 'rejected')),
  missing_item jsonb,
  eta_minutes integer not null check (eta_minutes > 0),
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  in_review_at timestamptz,
  more_info_at timestamptz,
  released_at timestamptz,
  rejected_at timestamptz,
  updated_at timestamptz not null default now()
);
create index on public.holds (user_id);
alter table public.documents
  add foreign key (linked_hold_id) references public.holds (id) on delete set null;

create table public.cases (
  id uuid primary key default gen_random_uuid(),
  hold_id uuid not null unique references public.holds (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'waiting_user', 'escalated', 'closed')),
  priority smallint not null default 2 check (priority between 1 and 3),
  ai_summary jsonb,
  matches jsonb not null default '[]',
  discrepancies jsonb not null default '[]',
  user_note text check (char_length(user_note) <= 280),
  declaration_ref uuid references public.income_sources (id) on delete set null,
  decision text check (decision in ('approved', 'more_info', 'escalated', 'rejected')),
  decision_doc jsonb,
  analyst_id uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.case_events (
  id bigint generated always as identity primary key,
  case_id uuid not null references public.cases (id) on delete cascade,
  actor_type text not null check (actor_type in ('user', 'ai', 'analyst', 'system', 'mcp')),
  actor_id text,
  event_type text not null check (event_type in ('user_submitted', 'doc_uploaded', 'coherence_checked',
    'ai_summary', 'analyst_opened', 'approval_code_issued', 'decision', 'ros_toggled_demo', 'notice_sent')),
  payload jsonb not null default '{}',
  model text,
  latency_ms integer,
  input_tokens integer,
  output_tokens integer,
  cache_hit boolean,
  created_at timestamptz not null default now()
);
create index on public.case_events (case_id, id);
create trigger case_events_append_only before update or delete on public.case_events
  for each row execute function public.forbid_mutation();

create table public.approval_codes (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  analyst_id uuid not null,
  action text not null check (action in ('approved', 'more_info', 'escalated', 'rejected')),
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  attempts smallint not null default 0,
  blocked_until timestamptz,
  created_at timestamptz not null default now()
);
create index on public.approval_codes (case_id, analyst_id, created_at desc);

create view public.hold_public_view with (security_invoker = true) as
  select h.id, h.movement_id, m.amount, m.currency, h.public_category, h.required_docs, h.status,
         h.missing_item, h.eta_minutes, h.created_at, h.released_at
  from public.holds h join public.movements m on m.id = h.movement_id;

create or replace function public.is_analyst_id(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u
                 where u.id = p_id and u.raw_app_meta_data ->> 'role' = 'analyst')
$$;

create or replace function public.approval_hash(p_case uuid, p_analyst uuid, p_action text, p_code text)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_case::text || '|' || p_analyst::text || '|' || p_action || '|' || p_code, 'UTF8')), 'hex')
$$;

-- La API de la consola emite el código (pc_console); el mock lo consume (pc_belo_mock).
-- Ningún rol puede hacer las dos cosas.
create or replace function public.issue_approval_code(p_case uuid, p_analyst uuid, p_action text, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_blocked timestamptz;
begin
  if p_code !~ '^[0-9]{6}$' then return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT'); end if;
  if not public.is_analyst_id(p_analyst) then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  if not exists (select 1 from public.cases where id = p_case) then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;
  select max(blocked_until) into v_blocked from public.approval_codes
   where case_id = p_case and analyst_id = p_analyst;
  if v_blocked > now() then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  -- Un código nuevo invalida los anteriores.
  update public.approval_codes set expires_at = now()
   where case_id = p_case and analyst_id = p_analyst and used_at is null and expires_at > now();
  insert into public.approval_codes (case_id, analyst_id, action, code_hash, expires_at, created_at)
  values (p_case, p_analyst, p_action, public.approval_hash(p_case, p_analyst, p_action, p_code),
          clock_timestamp() + interval '120 seconds', clock_timestamp());
  insert into public.case_events (case_id, actor_type, actor_id, event_type, payload)
  values (p_case, 'analyst', p_analyst::text, 'approval_code_issued', jsonb_build_object('action', p_action));
  return jsonb_build_object('ok', true);
end $$;

-- Única operación que cambia el estado de la plata. Devuelve el error como dato
-- (no con raise) para que el contador de intentos quede guardado.
create or replace function public.decide_case(p_case uuid, p_analyst uuid, p_decision text, p_code text, p_doc jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.cases; h public.holds; m public.movements; k public.approval_codes;
begin
  if p_code is null or p_code !~ '^[0-9]{6}$' then
    return jsonb_build_object('ok', false, 'error', 'APPROVAL_REQUIRED');
  end if;
  if p_decision not in ('approved', 'more_info', 'escalated', 'rejected')
     or ((p_decision = 'more_info') <> (p_doc is not null)) then
    return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT');
  end if;
  if not public.is_analyst_id(p_analyst) then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  select * into c from public.cases where id = p_case for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;

  select * into k from public.approval_codes
   where case_id = p_case and analyst_id = p_analyst and action = p_decision
   order by created_at desc limit 1 for update;
  if not found or k.used_at is not null or k.expires_at <= now()
     or coalesce(k.blocked_until > now(), false) then
    return jsonb_build_object('ok', false, 'error', 'APPROVAL_REQUIRED');
  end if;
  if k.code_hash <> public.approval_hash(p_case, p_analyst, p_decision, p_code) then
    update public.approval_codes
       set attempts = attempts + 1,
           blocked_until = case when attempts + 1 >= 5 then now() + interval '60 seconds' end
     where id = k.id;
    return jsonb_build_object('ok', false, 'error', 'APPROVAL_REQUIRED');
  end if;

  select * into h from public.holds where id = c.hold_id for update;
  if c.status = 'closed' or h.status not in ('submitted', 'in_review', 'more_info') then
    return jsonb_build_object('ok', false, 'error', 'INVALID_STATE');
  end if;
  update public.approval_codes set used_at = now() where id = k.id;

  if p_decision = 'approved' then
    select * into m from public.movements where id = h.movement_id for update;
    update public.holds set status = 'released', missing_item = null, released_at = now(), updated_at = now() where id = h.id;
    update public.movements set status = 'available' where id = m.id;
    update public.accounts
       set balance_held = balance_held - m.amount, balance_available = balance_available + m.amount
     where id = m.account_id;
  elsif p_decision = 'more_info' then
    update public.holds set status = 'more_info', missing_item = p_doc, more_info_at = now(), updated_at = now() where id = h.id;
  elsif p_decision = 'rejected' then
    -- POR DEFINIR con Belo: qué pasa con los fondos. El movimiento sigue retenido.
    update public.holds set status = 'rejected', missing_item = null, rejected_at = now(), updated_at = now() where id = h.id;
  end if; -- 'escalated' no toca holds a propósito

  update public.cases
     set status = case p_decision when 'more_info' then 'waiting_user' when 'escalated' then 'escalated' else 'closed' end,
         decision = p_decision, decision_doc = p_doc, analyst_id = p_analyst, decided_at = now(), updated_at = now()
   where id = c.id;
  insert into public.case_events (case_id, actor_type, actor_id, event_type, payload)
  values (c.id, 'analyst', p_analyst::text, 'decision', jsonb_build_object('decision', p_decision));
  return jsonb_build_object('ok', true, 'hold_status', (select status from public.holds where id = h.id));
end $$;

create or replace function public.submit_case(p_user uuid, p_hold uuid, p_docs uuid[], p_declaration uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare h public.holds; v_case uuid; v_n integer;
begin
  select * into h from public.holds where id = p_hold and user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  if h.status not in ('awaiting_docs', 'more_info') then
    return jsonb_build_object('ok', false, 'error', 'INVALID_STATE');
  end if;
  select count(*) into v_n from public.documents
   where id = any (p_docs) and user_id = p_user and extraction_status <> 'pending'
     and (linked_hold_id is null or linked_hold_id = p_hold);
  if v_n = 0 or v_n <> (select count(distinct d) from unnest(p_docs) d) then
    return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT');
  end if;
  if p_declaration is not null and not exists
     (select 1 from public.income_sources where id = p_declaration and user_id = p_user) then
    return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT');
  end if;
  update public.documents set linked_hold_id = p_hold where id = any (p_docs);
  insert into public.cases (hold_id, user_id, declaration_ref) values (p_hold, p_user, p_declaration)
  on conflict (hold_id) do update set status = 'open', updated_at = now(),
    declaration_ref = coalesce(excluded.declaration_ref, public.cases.declaration_ref)
  returning id into v_case;
  update public.holds set status = 'submitted', submitted_at = now(), missing_item = null, updated_at = now() where id = p_hold;
  insert into public.case_events (case_id, actor_type, actor_id, event_type, payload)
  values (v_case, 'user', p_user::text, 'user_submitted', jsonb_build_object('documents', v_n));
  return jsonb_build_object('ok', true, 'case_id', v_case);
end $$;

revoke all on function public.is_analyst_id(uuid) from public;
revoke all on function public.approval_hash(uuid, uuid, text, text) from public;
revoke all on function public.issue_approval_code(uuid, uuid, text, text) from public;
revoke all on function public.decide_case(uuid, uuid, text, text, jsonb) from public;
revoke all on function public.submit_case(uuid, uuid, uuid[], uuid) from public;
grant execute on function public.issue_approval_code(uuid, uuid, text, text) to pc_console;
grant execute on function public.decide_case(uuid, uuid, text, text, jsonb) to pc_belo_mock;
grant execute on function public.submit_case(uuid, uuid, uuid[], uuid) to pc_belo_mock;
