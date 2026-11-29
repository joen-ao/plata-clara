-- Un contacto suelto, o agregado a una fuente ya aceptada, no lo revisa review_income_source: lo acepta una
-- persona aquí. Los de una fuente sin aceptar se revisan con ella. No mueve plata ni toca retenciones.
create or replace function public.review_trusted_contact(p_contact uuid, p_analyst uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.trusted_contacts;
begin
  if not public.is_analyst_id(p_analyst) then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  select * into t from public.trusted_contacts where id = p_contact for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  if t.status <> 'pending_review' or (t.income_source_id is not null and not exists
      (select 1 from public.income_sources s where s.id = t.income_source_id and s.user_id = t.user_id and s.status = 'accepted')) then
    return jsonb_build_object('ok', false, 'error', 'INVALID_STATE');
  end if;
  update public.trusted_contacts set status = 'active' where id = t.id;
  insert into public.audit_log (actor_type, actor_id, action, entity, entity_id)
  values ('analyst', p_analyst::text, 'trusted_contact_accepted', 'trusted_contacts', t.id::text);
  return jsonb_build_object('ok', true, 'status', 'active');
end $$;
revoke all on function public.review_trusted_contact(uuid, uuid)
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant execute on function public.review_trusted_contact(uuid, uuid) to pc_console;
