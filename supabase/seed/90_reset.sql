-- Borra y vuelve a sembrar solo las usuarias sintéticas. Ids fijos: el celular no pierde la sesión.
create or replace function demo.reset() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('plata-clara-demo-reset'));
  perform set_config('pc.demo_reset', 'on', true);
  delete from public.users where is_synthetic;
  delete from public.demo_events where true;
  delete from public.audit_log where true;
  perform demo.seed_base();
  perform demo.seed_demo_start();
  perform demo.seed_twin();
  perform demo.seed_fillers();
  perform demo.seed_fx();
  perform set_config('pc.demo_reset', 'off', true);
end $$;
revoke all on all functions in schema demo from public, anon, authenticated, service_role;
grant execute on function demo.reset() to pc_console;
grant execute on function demo.seed_welcome_notices(text, text, text) to pc_console;
grant execute on function demo.incoming_payment(uuid, text), demo.hold_payment(uuid), demo.sms_inbox(uuid),
  demo.log_event(text, text, jsonb) to pc_console;
