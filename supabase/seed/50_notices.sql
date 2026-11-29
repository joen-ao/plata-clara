-- Avisos de bienvenida (hace 10 días), idénticos salvo ids y código. `demo.reset()` los borra en cascada y
-- no puede recrearlos: el código se deriva con el secreto del servidor. Los siembra seedWelcomeNotices()
-- (packages/notify), justo después del reset. Única vía que antedata un aviso, y solo para estas dos filas.
create or replace function demo.seed_welcome_notices(p_message_id text, p_code text, p_twin_code text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (id, user_id, message_id, code, channels, sent_at) values
    ('16000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', p_message_id, p_code, array['in_app'], now() - interval '10 days'),
    ('16000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', p_message_id, p_twin_code, array['in_app'], now() - interval '10 days')
  on conflict do nothing
$$;
