-- API móvil (F1/F2): lo que la IA leyó de un documento. La usuaria no escribe la extracción y
-- esta función no toca el estado del expediente, del caso ni de la retención.
create or replace function public.save_document_extraction(p_user uuid, p_document uuid, p_status text,
  p_extraction jsonb, p_model text, p_prompt_version text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d public.documents;
begin
  if p_status is null or p_status not in ('done', 'failed') or ((p_status = 'done') <> (p_extraction is not null))
     or coalesce(char_length(p_model), 0) > 100 or coalesce(char_length(p_prompt_version), 0) > 60 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT');
  end if;
  if p_extraction is not null then
    if jsonb_typeof(p_extraction) <> 'object' or jsonb_typeof(p_extraction -> 'injection_suspected') is distinct from 'boolean'
       or octet_length(p_extraction::text) > 4000 then
      return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT');
    end if;
    if exists (select 1 from jsonb_object_keys(p_extraction) k where k not in ('doc_kind', 'payer_name', 'payer_country',
        'beneficiary_name', 'amount', 'currency', 'periodicity', 'issue_date', 'valid_from', 'valid_to', 'period_label',
        'field_confidence', 'injection_suspected')) then
      return jsonb_build_object('ok', false, 'error', 'INVALID_INPUT');
    end if;
  end if;
  select * into d from public.documents where id = p_document and user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  -- La primera lectura buena queda fija: es la que se audita. Un fallo se puede reintentar.
  if d.extraction_status = 'done' then return jsonb_build_object('ok', false, 'error', 'INVALID_STATE'); end if;
  update public.documents
     set extraction_status = p_status, extraction = p_extraction,
         injection_suspected = coalesce((p_extraction ->> 'injection_suspected')::boolean, false),
         model = p_model, prompt_version = p_prompt_version
   where id = d.id;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.save_document_extraction(uuid, uuid, text, jsonb, text, text)
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant execute on function public.save_document_extraction(uuid, uuid, text, jsonb, text, text) to pc_console;

-- Una subida cuyos bytes no son los del sha256 declarado se puede borrar y repetir. Un documento ya leído
-- o enviado no: nadie cambia la evidencia después. Por eso no hay `update` (ni upsert) sobre el bucket.
create policy documents_bucket_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.documents d
                    where d.user_id = (select auth.uid()) and d.storage_path = objects.name
                      and (d.extraction_status <> 'pending' or d.linked_hold_id is not null)));
