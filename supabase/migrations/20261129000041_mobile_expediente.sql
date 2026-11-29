-- F1: fuente + contacto en una sola transacción. `security invoker`: corre con el JWT de la usuaria, así que
-- mandan sus políticas y sus grants por columna. `status` no está entre ellos: queda en pending_review.
create or replace function public.create_income_source(p jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_source uuid := gen_random_uuid(); v_contact uuid := gen_random_uuid(); u uuid := auth.uid();
begin
  insert into public.income_sources (id, user_id, type, payer_name, payer_country, relationship, purpose, amount_expected,
    currency, periodicity, valid_from, valid_to, source_document_id, declaration_transcript)
  values (v_source, u, p ->> 'type', p ->> 'payer_name', p ->> 'payer_country', p ->> 'relationship', p ->> 'purpose',
    (p ->> 'amount_expected')::numeric, p ->> 'currency', p ->> 'periodicity', (p ->> 'valid_from')::date,
    (p ->> 'valid_to')::date, (p ->> 'source_document_id')::uuid, p ->> 'transcript');
  insert into public.trusted_contacts (id, user_id, income_source_id, name, name_normalized, country, origin)
  values (v_contact, u, v_source, p ->> 'payer_name', p ->> 'name_normalized', p ->> 'payer_country', 'file');
  return jsonb_build_object('income_source_id', v_source, 'trusted_contact_id', v_contact);
end $$;

-- Contactos de una usuaria para comparar un pago entrante. Solo nombres.
create or replace function public.trusted_contact_names(p_user uuid)
returns setof text language sql stable security definer set search_path = '' as $$
  select name from public.trusted_contacts where user_id = p_user order by created_at, id limit 500
$$;

-- "¿De cuál de tus fuentes es este pago?". Solo asocia; no libera, no cambia estados y no toca holds.
create or replace function public.link_movement_source(p_user uuid, p_movement uuid, p_source uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.income_sources where id = p_source and user_id = p_user) then return false; end if;
  update public.movements set income_source_id = p_source
   where id = p_movement and user_id = p_user and direction = 'in'
     and (income_source_id is null or income_source_id = p_source);
  return found;
end $$;

revoke all on function public.create_income_source(jsonb), public.trusted_contact_names(uuid),
  public.link_movement_source(uuid, uuid, uuid)
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant execute on function public.create_income_source(jsonb) to authenticated;
grant execute on function public.trusted_contact_names(uuid), public.link_movement_source(uuid, uuid, uuid) to pc_console;
