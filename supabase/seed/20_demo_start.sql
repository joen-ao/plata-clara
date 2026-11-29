-- Inicio del guion: expediente vacío y pago de Brightline retenido hace 3 h 10 min (dato preparado, se dice en el pitch).
create or replace function demo.seed_demo_start() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform demo.seed_hold(1, 'client', 450, 'Brightline Studio LLC', 'US', 'ach',
    '[{"doc_id":"DOC_INVOICE_PERIOD","fields":{"period":"2026-11","payer_name":"Brightline Studio LLC"}}]',
    240, interval '3 hours 10 minutes');
end $$;
