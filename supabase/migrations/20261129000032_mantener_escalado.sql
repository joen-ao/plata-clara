-- Reenviar documentos no des-escala un caso: solo una persona lo hace.
create or replace function public.keep_escalated() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status = 'escalated' and new.status = 'open' then new.status := 'escalated'; end if;
  return new;
end $$;
revoke all on function public.keep_escalated() from public, anon, authenticated, service_role;
create trigger cases_keep_escalated before update of status on public.cases
  for each row execute function public.keep_escalated();
