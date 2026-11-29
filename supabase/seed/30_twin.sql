-- La gemela ya envió su factura. El documento, su lectura, las coincidencias y el resumen salen de demo.twin_evidence
-- (scripts/lib/twin-evidence.ts): archivo sintético real y respuestas grabadas de la IA. Sin expediente, igual que
-- Yorgelis al empezar. Si nadie cargó la evidencia, el caso queda como antes: enviado y sin resumen.
create or replace function demo.seed_twin() returns void
language plpgsql security definer set search_path = '' as $$
declare
  u constant uuid := '10000000-0000-4000-8000-000000000002';
  h constant uuid := '14000000-0000-4000-8000-000000000002';
  c constant uuid := '15000000-0000-4000-8000-000000000002';
  e jsonb; d jsonb; s jsonb; v_sent timestamptz := now() - interval '2 hours';
begin
  perform demo.seed_hold(2, 'client', 450, 'Brightline Studio LLC', 'US', 'ach',
    '[{"doc_id":"DOC_INVOICE_PERIOD","fields":{"period":"2026-11","payer_name":"Brightline Studio LLC"}}]',
    240, interval '3 hours 10 minutes');
  perform demo.seed_case(2, interval '2 hours', true);
  insert into compliance.ros_status (case_id, status) values (c, 'none');

  select evidence into e from demo.twin_evidence;
  if e is null then return; end if;
  d := e -> 'document';
  insert into public.documents (id, user_id, storage_path, mime, sha256, kind, extraction, extraction_status,
    injection_suspected, model, prompt_version, linked_hold_id, created_at)
  values ((d ->> 'id')::uuid, u, d ->> 'storage_path', d ->> 'mime', d ->> 'sha256', d ->> 'kind', d -> 'extraction', 'done',
    (d -> 'extraction' ->> 'injection_suspected')::boolean, d ->> 'model', d ->> 'prompt_version', h, v_sent);
  update public.cases set matches = e -> 'matches', discrepancies = e -> 'discrepancies' where id = c;
  insert into public.case_events (case_id, actor_type, actor_id, event_type, payload, created_at) values
    (c, 'user', u::text, 'doc_uploaded', jsonb_build_object('document_id', d -> 'id'), v_sent),
    (c, 'system', null, 'coherence_checked', jsonb_build_object(
      'documents', jsonb_build_array(jsonb_build_object('document_id', d -> 'id', 'result', e -> 'result')),
      'discrepancies', jsonb_array_length(e -> 'discrepancies'), 'extraction_origin', d -> 'origin'), v_sent);
  s := e -> 'summary';
  if jsonb_typeof(s) = 'object' then
    update public.cases set ai_summary = s -> 'output' where id = c;
    insert into public.case_events (case_id, actor_type, event_type, payload, model, latency_ms, input_tokens, output_tokens, cache_hit, created_at)
    values (c, 'ai', 'ai_summary', jsonb_build_object('origin', s -> 'origin', 'outcome', 'ok', 'prompt_version', s -> 'prompt_version'),
      s ->> 'model', 0, 0, 0, true, v_sent);
  end if;
end $$;

-- La llama solo el script, con la conexión de administración.
create or replace function demo.load_twin_evidence(p_evidence jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into demo.twin_evidence (evidence) values (p_evidence)
  on conflict (id) do update set evidence = excluded.evidence, loaded_at = now()
$$;
