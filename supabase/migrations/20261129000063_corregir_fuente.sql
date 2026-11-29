-- F1: corregir una fuente que la persona que revisa devolvió (`needs_info`). Reemplaza los datos declarados y vuelve a
-- `pending_review`; nunca a `accepted`. No toca dueña, movimientos, casos ni retenciones. Lo que no se vuelve a enviar
-- (documento o dictado) se conserva: corregir un nombre no borra el respaldo.
create or replace function public.replace_income_source(p_source uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); s public.income_sources; v_contact uuid; v_doc uuid := (p ->> 'source_document_id')::uuid;
begin
  select * into s from public.income_sources where id = p_source and user_id = u for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  if s.status <> 'needs_info' then return jsonb_build_object('ok', false, 'error', 'INVALID_STATE'); end if;
  if v_doc is not null and not public.owns_document(v_doc) then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;
  update public.income_sources
     set type = p ->> 'type', payer_name = p ->> 'payer_name', payer_country = p ->> 'payer_country',
         relationship = p ->> 'relationship', purpose = p ->> 'purpose', amount_expected = (p ->> 'amount_expected')::numeric,
         currency = p ->> 'currency', periodicity = p ->> 'periodicity', valid_from = (p ->> 'valid_from')::date,
         valid_to = (p ->> 'valid_to')::date, source_document_id = coalesce(v_doc, source_document_id),
         declaration_transcript = case when p ->> 'type' = 'family' then coalesce(p ->> 'transcript', declaration_transcript) end,
         status = 'pending_review', updated_at = now()
   where id = s.id;
  if v_doc is not null then
    update public.documents set linked_income_source_id = null
     where user_id = u and linked_income_source_id = s.id and id <> v_doc;
    update public.documents set linked_income_source_id = s.id where id = v_doc and user_id = u;
  end if;
  -- El contacto que nació con esta fuente. Los que salieron de un pago llevan el nombre del pago y no cambian.
  select id into v_contact from public.trusted_contacts
   where income_source_id = s.id and user_id = u and origin = 'file' order by created_at, id limit 1;
  if v_contact is null then
    insert into public.trusted_contacts (user_id, income_source_id, name, name_normalized, country, origin)
    values (u, s.id, p ->> 'payer_name', p ->> 'name_normalized', p ->> 'payer_country', 'file') returning id into v_contact;
  else
    update public.trusted_contacts
       set name = p ->> 'payer_name', name_normalized = p ->> 'name_normalized', country = p ->> 'payer_country', status = 'pending_review'
     where id = v_contact;
  end if;
  insert into public.audit_log (actor_type, actor_id, action, entity, entity_id)
  values ('user', u::text, 'income_source_corrected', 'income_sources', s.id::text);
  return jsonb_build_object('ok', true, 'income_source_id', s.id, 'trusted_contact_id', v_contact);
end $$;
revoke all on function public.replace_income_source(uuid, jsonb)
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant execute on function public.replace_income_source(uuid, jsonb) to authenticated;
