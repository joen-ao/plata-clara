-- El aviso de liberación deja rastro tanto si salió como si falló. Solo el ID del catálogo: ni texto ni código.
alter table public.case_events drop constraint case_events_event_type_check;
alter table public.case_events add constraint case_events_event_type_check
  check (event_type in ('user_submitted', 'doc_uploaded', 'coherence_checked', 'ai_summary', 'analyst_opened',
    'approval_code_issued', 'decision', 'ros_toggled_demo', 'notice_sent', 'notice_failed'));

create or replace function public.log_notice_failed(p_case uuid, p_message_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_message_id is null or p_message_id !~ '^MSG_[A-Z0-9_]{1,60}$'
     or not exists (select 1 from public.cases where id = p_case) then
    return false;
  end if;
  insert into public.case_events (case_id, actor_type, event_type, payload)
  values (p_case, 'system', 'notice_failed', jsonb_build_object('message_id', p_message_id));
  return true;
end $$;
revoke all on function public.log_notice_failed(uuid, text)
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant execute on function public.log_notice_failed(uuid, text) to pc_console;
