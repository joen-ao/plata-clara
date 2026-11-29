-- La usuaria no lee la lectura de la IA sobre sus documentos (injection_suspected, extraction, model...): le diría qué
-- miramos. Comparte el rol `authenticated` con la analista, así que los grants por columna no sirven: se le quita la
-- política de fila sobre la tabla y lee esta vista. La analista sigue con `documents_analyst`.
create view public.document_public_view with (security_barrier = true) as
  select d.id, d.user_id, d.storage_path, d.mime, d.sha256, d.kind, d.extraction_status, d.linked_income_source_id,
         d.linked_hold_id, d.created_at
  from public.documents d where d.user_id = (select auth.uid());
revoke all on public.document_public_view from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant select on public.document_public_view to authenticated;
comment on view public.document_public_view is
  'No es security_invoker a propósito: la usuaria no tiene política sobre documents. Nunca agregar columnas de la lectura.';

-- Lo que las políticas necesitaban leer de `documents`, en dos preguntas de sí o no sobre lo propio.
create or replace function public.owns_document(p_document uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.documents where id = p_document and user_id = auth.uid())
$$;
create or replace function public.document_locked(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.documents where user_id = auth.uid() and storage_path = p_path
                   and (extraction_status <> 'pending' or linked_hold_id is not null))
$$;

-- La lectura completa, solo para el servidor y con el id de la sesión.
create or replace function public.mobile_documents(p_user uuid, p_ids uuid[], p_hold uuid)
returns table (id uuid, storage_path text, mime text, sha256 text, kind text, extraction jsonb, extraction_status text, linked_hold_id uuid)
language sql stable security definer set search_path = '' as $$
  select d.id, d.storage_path, d.mime, d.sha256::text, d.kind, d.extraction, d.extraction_status, d.linked_hold_id
    from public.documents d
   where d.user_id = p_user and (d.id = any (p_ids) or d.linked_hold_id = p_hold)
   order by d.created_at, d.id limit 20
$$;

revoke all on function public.owns_document(uuid), public.document_locked(text), public.mobile_documents(uuid, uuid[], uuid)
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant execute on function public.owns_document(uuid), public.document_locked(text) to authenticated;
grant execute on function public.mobile_documents(uuid, uuid[], uuid) to pc_console;

drop policy documents_own on public.documents;
drop policy sources_insert on public.income_sources;
create policy sources_insert on public.income_sources for insert to authenticated
  with check (user_id = (select auth.uid()) and (source_document_id is null or public.owns_document(source_document_id)));
drop policy documents_bucket_delete on storage.objects;
create policy documents_bucket_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text and not public.document_locked(name));
