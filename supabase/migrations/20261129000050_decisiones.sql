-- Auditoría de F3: escalar no puede convertirse en un canal lateral, los intentos no se reinician pidiendo
-- otro código y un código ya usado responde INVALID_STATE (409).

-- Intentos fallidos por caso y analista, sin importar cuántos códigos se hayan emitido.
create table public.approval_guard (
  case_id uuid not null references public.cases (id) on delete cascade,
  analyst_id uuid not null,
  failed_at timestamptz[] not null default '{}',
  blocked_until timestamptz,
  primary key (case_id, analyst_id)
);
alter table public.approval_guard enable row level security;
revoke all on public.approval_guard
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;

-- Cinco fallos en 10 minutos (desde el último código usado o el último bloqueo) bloquean 60 segundos.
create or replace function public.approval_failed(p_case uuid, p_analyst uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare g public.approval_guard; v timestamptz[];
begin
  insert into public.approval_guard (case_id, analyst_id) values (p_case, p_analyst) on conflict do nothing;
  select * into g from public.approval_guard where case_id = p_case and analyst_id = p_analyst for update;
  select coalesce(array_agg(t order by t), '{}') into v
    from unnest(g.failed_at) t where t > clock_timestamp() - interval '10 minutes';
  v := v || clock_timestamp();
  if cardinality(v) >= 5 then
    update public.approval_guard set failed_at = '{}', blocked_until = clock_timestamp() + interval '60 seconds'
     where case_id = p_case and analyst_id = p_analyst;
  else
    update public.approval_guard set failed_at = v where case_id = p_case and analyst_id = p_analyst;
  end if;
end $$;

create or replace function public.approval_blocked(p_case uuid, p_analyst uuid)
returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from public.approval_guard
                  where case_id = p_case and analyst_id = p_analyst and blocked_until > clock_timestamp())
$$;

create or replace function public.issue_approval_code(p_case uuid, p_analyst uuid, p_action text, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_code !~ '^[0-9]{6}$' then return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT'); end if;
  if not public.is_analyst_id(p_analyst) then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  -- El caso se bloquea: no se emite un código mientras se cuenta un intento.
  perform 1 from public.cases where id = p_case for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  if public.approval_blocked(p_case, p_analyst) then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  -- Un código nuevo invalida los anteriores.
  update public.approval_codes set expires_at = clock_timestamp()
   where case_id = p_case and analyst_id = p_analyst and used_at is null and expires_at > clock_timestamp();
  insert into public.approval_codes (case_id, analyst_id, action, code_hash, expires_at, created_at)
  values (p_case, p_analyst, p_action, public.approval_hash(p_case, p_analyst, p_action, p_code),
          clock_timestamp() + interval '120 seconds', clock_timestamp());
  insert into public.case_events (case_id, actor_type, actor_id, event_type, payload)
  values (p_case, 'analyst', p_analyst::text, 'approval_code_issued', jsonb_build_object('action', p_action));
  return jsonb_build_object('ok', true);
end $$;

-- Única operación que cambia el estado de la plata. Devuelve el error como dato
-- (no con raise) para que el contador de intentos quede guardado.
-- Orden de bloqueo: hold y luego caso, igual que submit_case.
create or replace function public.decide_case(p_case uuid, p_analyst uuid, p_decision text, p_code text, p_doc jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.cases; h public.holds; m public.movements; k public.approval_codes; v_hash text;
begin
  if p_code is null or p_code !~ '^[0-9]{6}$' then
    return jsonb_build_object('ok', false, 'error', 'APPROVAL_REQUIRED');
  end if;
  if p_decision is null or p_decision not in ('approved', 'more_info', 'escalated', 'rejected')
     or ((p_decision = 'more_info') <> (p_doc is not null)) then
    return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT');
  end if;
  if not public.is_analyst_id(p_analyst) then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  select x.* into h from public.holds x join public.cases y on y.hold_id = x.id where y.id = p_case for update of x;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  select * into c from public.cases where id = p_case for update;

  if public.approval_blocked(p_case, p_analyst) then
    return jsonb_build_object('ok', false, 'error', 'APPROVAL_REQUIRED');
  end if;
  v_hash := public.approval_hash(p_case, p_analyst, p_decision, p_code);
  select * into k from public.approval_codes
   where case_id = p_case and analyst_id = p_analyst and action = p_decision and code_hash = v_hash
   order by created_at desc limit 1;
  if found and k.used_at is not null then return jsonb_build_object('ok', false, 'error', 'INVALID_STATE'); end if;

  select * into k from public.approval_codes
   where case_id = p_case and analyst_id = p_analyst and action = p_decision
   order by created_at desc limit 1 for update;
  -- Sin código emitido para esta acción no hay nada que adivinar: no cuenta como intento.
  if not found then return jsonb_build_object('ok', false, 'error', 'APPROVAL_REQUIRED'); end if;
  if k.used_at is not null or k.expires_at <= clock_timestamp() or k.code_hash <> v_hash then
    update public.approval_codes set attempts = attempts + 1 where id = k.id and attempts < 32767;
    perform public.approval_failed(p_case, p_analyst);
    return jsonb_build_object('ok', false, 'error', 'APPROVAL_REQUIRED');
  end if;

  -- Con un estado que no corresponde el código NO se gasta.
  if c.status = 'closed' or h.status not in ('submitted', 'in_review', 'more_info') then
    return jsonb_build_object('ok', false, 'error', 'INVALID_STATE');
  end if;
  -- Escalar exige caso abierto y retención en revisión. Si se escalara en `submitted` o `more_info`, la usuaria
  -- se quedaría en un estado del que su gemela sí sale: eso la delataría.
  if p_decision = 'escalated' and (c.status <> 'open' or h.status <> 'in_review') then
    return jsonb_build_object('ok', false, 'error', 'INVALID_STATE');
  end if;
  update public.approval_codes set used_at = clock_timestamp() where id = k.id;
  delete from public.approval_guard where case_id = p_case and analyst_id = p_analyst;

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

-- Abrir: submitted → in_review, también en un caso escalado. Escalar ya exige in_review, así que esto solo cura
-- datos anteriores a esta migración: con el mismo gesto del analista, la usuaria ve lo mismo que su gemela.
create or replace function public.open_case(p_case uuid, p_analyst uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.cases; v_moved boolean := false;
begin
  if not public.is_analyst_id(p_analyst) then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  perform 1 from public.holds x join public.cases y on y.hold_id = x.id where y.id = p_case for update of x;
  select * into c from public.cases where id = p_case for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  if c.status not in ('open', 'escalated') then return jsonb_build_object('ok', true, 'opened', false); end if;
  update public.holds set status = 'in_review', in_review_at = now(), updated_at = now()
   where id = c.hold_id and status = 'submitted';
  v_moved := found;
  if v_moved or not exists (select 1 from public.case_events where case_id = c.id and event_type = 'analyst_opened') then
    insert into public.case_events (case_id, actor_type, actor_id, event_type)
    values (c.id, 'analyst', p_analyst::text, 'analyst_opened');
  end if;
  return jsonb_build_object('ok', true, 'opened', v_moved);
end $$;

revoke all on function public.approval_failed(uuid, uuid), public.approval_blocked(uuid, uuid)
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
