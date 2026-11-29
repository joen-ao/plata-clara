do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance', t);
  end loop;
end $$;
revoke all on public.hold_public_view from anon, authenticated, service_role;

-- Usuaria: solo lo suyo -------------------------------------------------------
grant select on public.users, public.accounts, public.movements, public.savings_goals,
  public.income_sources, public.trusted_contacts, public.documents, public.hold_public_view to authenticated;
-- Grants por columna: la usuaria no lee ninguna otra columna de holds (ni por Realtime).
grant select (id, user_id, movement_id, public_category, income_type, required_docs, status, missing_item, eta_minutes,
  created_at, submitted_at, in_review_at, more_info_at, released_at, rejected_at) on public.holds to authenticated;

create policy users_own on public.users for select to authenticated using (id = (select auth.uid()));
create policy accounts_own on public.accounts for select to authenticated using (user_id = (select auth.uid()));
create policy movements_own on public.movements for select to authenticated using (user_id = (select auth.uid()));
create policy savings_own on public.savings_goals for select to authenticated using (user_id = (select auth.uid()));
create policy sources_own on public.income_sources for select to authenticated using (user_id = (select auth.uid()));
create policy contacts_own on public.trusted_contacts for select to authenticated using (user_id = (select auth.uid()));
create policy documents_own on public.documents for select to authenticated using (user_id = (select auth.uid()));
create policy holds_own on public.holds for select to authenticated using (user_id = (select auth.uid()));

-- Alta de expediente: columnas cerradas, nunca `status` ni la extracción.
grant insert (id, user_id, type, payer_name, payer_country, relationship, purpose, amount_expected, currency,
  periodicity, valid_from, valid_to, source_document_id, declaration_transcript) on public.income_sources to authenticated;
grant insert (id, user_id, income_source_id, name, name_normalized, country, origin) on public.trusted_contacts to authenticated;
grant insert (id, user_id, storage_path, mime, sha256, kind) on public.documents to authenticated;
create policy sources_insert on public.income_sources for insert to authenticated
  with check (user_id = (select auth.uid()) and (source_document_id is null or exists
    (select 1 from public.documents d where d.id = source_document_id and d.user_id = (select auth.uid()))));
create policy contacts_insert on public.trusted_contacts for insert to authenticated
  with check (user_id = (select auth.uid()) and (income_source_id is null or exists
    (select 1 from public.income_sources s where s.id = income_source_id and s.user_id = (select auth.uid()))));
create policy documents_insert on public.documents for insert to authenticated
  with check (user_id = (select auth.uid()) and storage_path like (select auth.uid())::text || '/%');

-- Analista: lectura ----------------------------------------------------------
grant select on public.cases, public.case_events to authenticated;
create policy cases_analyst on public.cases for select to authenticated using ((select public.is_analyst()));
create policy case_events_analyst on public.case_events for select to authenticated using ((select public.is_analyst()));
do $$
declare t text;
begin
  foreach t in array array['users', 'movements', 'income_sources', 'trusted_contacts', 'documents', 'holds'] loop
    execute format('create policy %I on public.%I for select to authenticated using ((select public.is_analyst()))', t || '_analyst', t);
  end loop;
end $$;

-- Mock de Belo: lee solo a la usuaria que representa -------------------------
grant select on public.accounts, public.movements, public.holds, public.hold_public_view to pc_belo_mock;
create policy accounts_mock on public.accounts for select to pc_belo_mock using (user_id = public.acting_user());
create policy movements_mock on public.movements for select to pc_belo_mock using (user_id = public.acting_user());
create policy holds_mock on public.holds for select to pc_belo_mock using (user_id = public.acting_user());

-- Auditoría: los procesos de servidor insertan ---------------------------------
grant insert on public.audit_log to pc_belo_mock, pc_user_agent, pc_console;
create policy audit_insert on public.audit_log for insert to pc_belo_mock, pc_user_agent, pc_console with check (true);

-- Storage --------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf']),
       ('synthetic-seed', 'synthetic-seed', false, 10485760, null)
on conflict (id) do update set public = false;
create policy documents_bucket_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_analyst())));
create policy documents_bucket_write on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
