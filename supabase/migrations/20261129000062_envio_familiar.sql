-- F2: una retención familiar se puede enviar solo con la declaración de su expediente. Con cualquier otro tipo, o con
-- una fuente que no sea familiar, sigue haciendo falta un documento. Lo demás no cambia: el `update` del caso pasa por
-- el trigger cases_keep_escalated, así que reenviar no des-escala.
create or replace function public.submit_case(p_user uuid, p_hold uuid, p_docs uuid[], p_declaration uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare h public.holds; v_case uuid; v_n integer; v_asked integer; v_source_type text;
begin
  select * into h from public.holds where id = p_hold and user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  if h.status not in ('awaiting_docs', 'more_info') then
    return jsonb_build_object('ok', false, 'error', 'INVALID_STATE');
  end if;
  select count(distinct d) into v_asked from unnest(p_docs) d;
  select count(*) into v_n from public.documents
   where id = any (p_docs) and user_id = p_user and extraction_status <> 'pending'
     and (linked_hold_id is null or linked_hold_id = p_hold);
  if v_n <> v_asked then return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT'); end if;
  if p_declaration is not null then
    select type into v_source_type from public.income_sources where id = p_declaration and user_id = p_user;
    if not found then return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT'); end if;
  end if;
  if v_n = 0 and (h.income_type <> 'family' or v_source_type is distinct from 'family') then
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
