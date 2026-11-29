create or replace function demo.seed_fillers() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform demo.seed_hold(3, 'family', 100, 'Andrés Rivas', 'CL', 'wire', '[{"doc_id":"DOC_FAMILY_DECLARATION","fields":{}}]', 360, interval '90 minutes');
  perform demo.seed_case(3, interval '70 minutes', false);
  perform demo.seed_hold(4, 'sale', 80, 'Taller Nube Azul', 'EC', 'p2p', '[{"doc_id":"DOC_SALE_PROOF","fields":{}}]', 360, interval '5 hours');
  perform demo.seed_case(4, interval '4 hours', true);
  perform demo.seed_hold(5, 'salary', 600, 'Faro Digital Inc', 'US', 'ach', '[{"doc_id":"DOC_PAYSLIP_PERIOD","fields":{"period":"2026-11"}}]', 240, interval '40 minutes');
  perform demo.seed_case(5, interval '25 minutes', false);
end $$;
