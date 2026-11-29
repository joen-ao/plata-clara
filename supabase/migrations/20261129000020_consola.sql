-- Funciones de la consola (F3). Todas las llama solo `pc_console`, con el id de analista
-- que el servidor verificó en la sesión; aquí se vuelve a validar contra auth.users.
-- Ninguna mueve plata: liberar sigue siendo exclusivo de decide_case (pc_belo_mock).

-- Primera apertura: submitted → in_review. Un caso escalado o cerrado no escribe nada
-- en holds (un UPDATE emitiría Realtime). Si la usuaria reenvía tras "pedir más",
-- el hold vuelve a submitted y la siguiente apertura lo pasa a in_review otra vez.
create or replace function public.open_case(p_case uuid, p_analyst uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.cases; v_moved boolean := false;
begin
  if not public.is_analyst_id(p_analyst) then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  select * into c from public.cases where id = p_case for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  if c.status <> 'open' then return jsonb_build_object('ok', true, 'opened', false); end if;
  update public.holds set status = 'in_review', in_review_at = now(), updated_at = now()
   where id = c.hold_id and status = 'submitted';
  v_moved := found;
  if v_moved or not exists (select 1 from public.case_events where case_id = c.id and event_type = 'analyst_opened') then
    insert into public.case_events (case_id, actor_type, actor_id, event_type)
    values (c.id, 'analyst', p_analyst::text, 'analyst_opened');
  end if;
  return jsonb_build_object('ok', true, 'opened', v_moved);
end $$;

-- Expedientes: los acepta o devuelve una persona (SPEC F1/F3). Una sola vez por revisión.
create or replace function public.review_income_source(p_source uuid, p_analyst uuid, p_status text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.income_sources;
begin
  if p_status is null or p_status not in ('accepted', 'needs_info') then
    return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT');
  end if;
  if not public.is_analyst_id(p_analyst) then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  select * into s from public.income_sources where id = p_source for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  if s.status <> 'pending_review' then return jsonb_build_object('ok', false, 'error', 'INVALID_STATE'); end if;
  update public.income_sources set status = p_status, updated_at = now() where id = s.id;
  if p_status = 'accepted' then
    update public.trusted_contacts set status = 'active'
     where income_source_id = s.id and user_id = s.user_id and status = 'pending_review';
  end if;
  insert into public.audit_log (actor_type, actor_id, action, entity, entity_id)
  values ('analyst', p_analyst::text, 'income_source_' || p_status, 'income_sources', s.id::text);
  return jsonb_build_object('ok', true, 'status', p_status);
end $$;

-- Panel de demo: rastro de eventos y contador de IA. Sin datos de usuarias.
create or replace function public.log_demo_event(p_type text, p_triggered_by text)
returns uuid language sql security definer set search_path = '' as $$
  insert into public.demo_events (type, triggered_by) values (p_type, p_triggered_by) returning id
$$;

create or replace function public.demo_ai_stats()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ai_calls', count(*),
    'cache_hits', count(*) filter (where cache_hit),
    'cache_misses', count(*) filter (where cache_hit is false))
  from public.audit_log where actor_type = 'ai'
$$;

revoke all on function public.open_case(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.review_income_source(uuid, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.log_demo_event(text, text) from public, anon, authenticated, service_role;
revoke all on function public.demo_ai_stats() from public, anon, authenticated, service_role;
grant execute on function public.open_case(uuid, uuid) to pc_console;
grant execute on function public.review_income_source(uuid, uuid, text) to pc_console;
grant execute on function public.log_demo_event(text, text) to pc_console;
grant execute on function public.demo_ai_stats() to pc_console;
