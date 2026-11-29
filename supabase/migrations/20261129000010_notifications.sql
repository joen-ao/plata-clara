-- F4: registro de avisos. El registro decide autenticidad; ninguna fila sale de `compliance`.
create table public.notifications (
  id uuid primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  message_id text not null check (message_id ~ '^MSG_[A-Z0-9_]{1,60}$'),
  fields jsonb not null default '{}' check (jsonb_typeof(fields) = 'object' and fields::text !~* '://|www\.'),
  -- Derivado con HMAC en el servidor (packages/notify). El secreto nunca llega a la base.
  code text not null check (code ~ '^[A-Z]{3,8}-[0-9]{2}$'),
  -- La bandeja es la fuente de verdad. WhatsApp no existe como canal.
  channels text[] not null check (channels <@ array['in_app', 'push', 'sms'] and 'in_app' = any (channels)
    and cardinality(channels) between 1 and 3),
  rendered_sms text check (char_length(rendered_sms) between 1 and 320 and rendered_sms !~* '://|www\.'),
  related_entity jsonb check (coalesce(related_entity ->> 'type' in ('hold', 'movement', 'transfer')
    and related_entity ->> 'id' ~ '^[0-9a-f-]{36}$', related_entity is null)),
  sent_at timestamptz not null default now(),
  read_at timestamptz,
  constraint notifications_user_code unique (user_id, code),
  constraint notifications_id_user unique (id, user_id),
  constraint notifications_sms_text check ((rendered_sms is not null) = ('sms' = any (channels)))
);
create index on public.notifications (user_id, sent_at desc);

-- Propuesta de specs/features/README.md. Guarda el hash, nunca el texto pegado.
create table public.verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  input_sha256 char(64) not null check (input_sha256 ~ '^[0-9a-f]{64}$'),
  input_len integer not null check (input_len between 1 and 2000),
  verdict text not null check (verdict in ('genuine', 'not_belo', 'modified')),
  matched_notification_id uuid,
  -- Solo ids de banderas: el formato impide guardar texto libre.
  flags jsonb not null default '[]' check (flags::text ~ '^\[("FLAG_[A-Z_]+"(, "FLAG_[A-Z_]+"){0,6})?\]$'),
  created_at timestamptz not null default clock_timestamp(),
  check ((verdict = 'not_belo') = (matched_notification_id is null)),
  -- Compuesta: un veredicto nunca apunta al aviso de otra usuaria.
  foreign key (matched_notification_id, user_id) references public.notifications (id, user_id) on delete cascade
);
create index on public.verifications (user_id, created_at desc);

alter table public.notifications enable row level security;
alter table public.verifications enable row level security;
revoke all on public.notifications, public.verifications
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant select on public.notifications, public.verifications to authenticated;
create policy notifications_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy verifications_own on public.verifications for select to authenticated using (user_id = (select auth.uid()));

-- Única forma de escribir un aviso. `sent_at` lo pone la base: nadie antedata un aviso.
create or replace function public.insert_notification(p_id uuid, p_user uuid, p_message_id text, p_fields jsonb,
  p_code text, p_channels text[], p_rendered_sms text, p_related jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_sent timestamptz; v_constraint text;
begin
  insert into public.notifications (id, user_id, message_id, fields, code, channels, rendered_sms, related_entity)
  values (p_id, p_user, p_message_id, coalesce(p_fields, '{}'), p_code, p_channels, p_rendered_sms, p_related)
  returning sent_at into v_sent;
  return jsonb_build_object('ok', true, 'sent_at', v_sent);
exception
  when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    return jsonb_build_object('ok', false, 'error',
      case v_constraint when 'notifications_user_code' then 'CODE_TAKEN' else 'DUPLICATE' end);
  when foreign_key_violation then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
end $$;

-- Búsqueda siempre acotada a una usuaria: el código de otra no existe.
create or replace function public.notices_for(p_user uuid, p_codes text[] default null)
returns setof public.notifications language sql stable security definer set search_path = '' as $$
  select * from public.notifications
   where user_id = p_user and (p_codes is null or code = any (p_codes))
   order by sent_at desc, id limit 100
$$;

-- Límite y registro en la misma transacción: 20 verificaciones / 10 min por usuaria.
create or replace function public.record_verification(p_user uuid, p_sha256 text, p_len integer, p_verdict text, p_matched uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('pc-verify|' || p_user::text, 0));
  if (select count(*) from public.verifications
       where user_id = p_user and created_at > clock_timestamp() - interval '10 minutes') >= 20 then
    return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED');
  end if;
  insert into public.verifications (user_id, input_sha256, input_len, verdict, matched_notification_id)
  values (p_user, p_sha256, p_len, p_verdict, p_matched) returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
exception when foreign_key_violation then
  return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
end $$;

-- `/explain` completa las banderas después; nunca toca el veredicto.
create or replace function public.record_verification_flags(p_user uuid, p_id uuid, p_flags jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.verifications set flags = p_flags where id = p_id and user_id = p_user and verdict <> 'genuine';
  return found;
end $$;

create or replace function public.mark_notice_read(p_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications set read_at = coalesce(read_at, now()) where id = p_id and user_id = auth.uid();
  return found;
end $$;

revoke all on function public.insert_notification(uuid, uuid, text, jsonb, text, text[], text, jsonb),
  public.notices_for(uuid, text[]), public.record_verification(uuid, text, integer, text, uuid),
  public.record_verification_flags(uuid, uuid, jsonb), public.mark_notice_read(uuid)
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
grant execute on function public.insert_notification(uuid, uuid, text, jsonb, text, text[], text, jsonb),
  public.notices_for(uuid, text[]), public.record_verification(uuid, text, integer, text, uuid),
  public.record_verification_flags(uuid, uuid, jsonb) to pc_console;
grant execute on function public.mark_notice_read(uuid) to authenticated;
