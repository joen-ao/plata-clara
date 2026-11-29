-- F2: lo que el servidor calculó al enviar un caso. No cambia el estado del hold ni del caso: de eso se encarga
-- submit_case (pc_belo_mock). Devuelve las discrepancias guardadas, que son las que lee el agente del caso.
create or replace function public.record_case_submission(p_user uuid, p_case uuid, p_matches jsonb, p_discrepancies jsonb,
  p_checks jsonb, p_user_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.cases; v_disc jsonb; k jsonb;
begin
  if jsonb_typeof(p_matches) is distinct from 'array' or jsonb_typeof(p_discrepancies) is distinct from 'array'
     or jsonb_typeof(p_checks) is distinct from 'array' or jsonb_array_length(p_matches) > 10
     or jsonb_array_length(p_discrepancies) > 10 or jsonb_array_length(p_checks) > 5
     or exists (select 1 from jsonb_array_elements(p_discrepancies) d
                 where jsonb_typeof(d -> 'user_acknowledged') is distinct from 'boolean')
     or coalesce(char_length(p_user_note), 0) > 280 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT');
  end if;
  select * into c from public.cases where id = p_case and user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  for k in select * from jsonb_array_elements(p_checks) loop
    if not exists (select 1 from public.documents
                    where id = (k ->> 'document_id')::uuid and user_id = p_user and linked_hold_id = c.hold_id) then
      return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT');
    end if;
  end loop;

  -- Un reenvío recalcula todo, pero lo que ella ya había visto y enviado igual sigue marcado.
  select coalesce(jsonb_agg(d || jsonb_build_object('user_acknowledged', (d ->> 'user_acknowledged')::boolean
           or exists (select 1 from jsonb_array_elements(c.discrepancies) o
                       where o -> 'code' = d -> 'code' and o -> 'doc_value' = d -> 'doc_value'
                         and o -> 'movement_value' = d -> 'movement_value' and o -> 'user_acknowledged' = 'true'))
           order by n), '[]')
    into v_disc from jsonb_array_elements(p_discrepancies) with ordinality x(d, n);
  update public.cases set matches = p_matches, discrepancies = v_disc, user_note = coalesce(p_user_note, user_note), updated_at = now()
   where id = c.id;
  for k in select * from jsonb_array_elements(p_checks) loop
    insert into public.case_events (case_id, actor_type, actor_id, event_type, payload)
    values (c.id, 'user', p_user::text, 'doc_uploaded', jsonb_build_object('document_id', k -> 'document_id'));
  end loop;
  insert into public.case_events (case_id, actor_type, event_type, payload)
  values (c.id, 'system', 'coherence_checked', jsonb_build_object('documents', p_checks, 'discrepancies', jsonb_array_length(v_disc)));
  return jsonb_build_object('ok', true, 'discrepancies', v_disc, 'user_note', coalesce(p_user_note, c.user_note));
end $$;

-- Resumen para la consola. Sin resumen también queda el evento: la consola dice "no disponible".
create or replace function public.save_case_summary(p_user uuid, p_case uuid, p_summary jsonb, p_model text,
  p_latency_ms integer, p_input_tokens integer, p_output_tokens integer, p_cache_hit boolean, p_payload jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.cases where id = p_case and user_id = p_user) then return false; end if;
  if p_summary is not null and (jsonb_typeof(p_summary) <> 'object'
      or exists (select 1 from jsonb_object_keys(p_summary) s where s not in ('summary', 'checklist', 'noted_injection'))) then
    return false;
  end if;
  if jsonb_typeof(p_payload) is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(p_payload) s where s not in ('origin', 'outcome', 'prompt_version')) then
    return false;
  end if;
  update public.cases set ai_summary = p_summary, updated_at = now() where id = p_case;
  insert into public.case_events (case_id, actor_type, event_type, payload, model, latency_ms, input_tokens, output_tokens, cache_hit)
  values (p_case, 'ai', 'ai_summary', p_payload, p_model, p_latency_ms, p_input_tokens, p_output_tokens, p_cache_hit);
  return true;
end $$;

revoke all on function public.record_case_submission(uuid, uuid, jsonb, jsonb, jsonb, text),
  public.save_case_summary(uuid, uuid, jsonb, text, integer, integer, integer, boolean, jsonb)
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant execute on function public.record_case_submission(uuid, uuid, jsonb, jsonb, jsonb, text),
  public.save_case_summary(uuid, uuid, jsonb, text, integer, integer, integer, boolean, jsonb) to pc_console;
