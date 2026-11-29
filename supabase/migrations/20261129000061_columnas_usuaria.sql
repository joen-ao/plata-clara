-- Otras columnas internas que la usuaria alcanzaba por PostgREST.
-- `scenario_tag` es del guion de la demo; la consola tampoco la usa. Con esto tampoco viaja por Realtime.
revoke select on public.movements from authenticated;
grant select (id, account_id, user_id, direction, amount, currency, counterparty_name, counterparty_country, rail, status,
  income_source_id, occurred_at) on public.movements to authenticated;

-- La TRM inventada no sale ni leyendo la tabla.
drop policy fx_read on public.fx_cache;
create policy fx_read on public.fx_cache for select to authenticated using (source = 'datos.gov.co');
