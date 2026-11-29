-- Deja rastro en el caso de que el aviso salió. Solo el ID del catálogo: ni texto ni código.
create or replace function public.log_notice_sent(p_case uuid, p_message_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_message_id is null or p_message_id !~ '^MSG_[A-Z0-9_]{1,60}$'
     or not exists (select 1 from public.cases where id = p_case) then
    return false;
  end if;
  insert into public.case_events (case_id, actor_type, event_type, payload)
  values (p_case, 'system', 'notice_sent', jsonb_build_object('message_id', p_message_id));
  return true;
end $$;
revoke all on function public.log_notice_sent(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.log_notice_sent(uuid, text) to pc_console;
