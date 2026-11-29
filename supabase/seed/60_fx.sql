-- VALOR INVENTADO (source = 'placeholder'): la TRM real todavía no se ha traído de datos.gov.co.
-- La fecha imposible evita que alguien lo muestre como dato público. No pisa un valor real ya guardado.
create or replace function demo.seed_fx() returns void
language sql security definer set search_path = '' as $$
  insert into public.fx_cache (pair, value, as_of, source)
  values ('USD/COP', 4000, '2000-01-01', 'placeholder')
  on conflict (pair) do nothing
$$;
