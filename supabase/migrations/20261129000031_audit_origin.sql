-- De dónde salió cada respuesta de IA: en vivo, grabada o escrita a mano para la demo.
alter table public.audit_log add column origin text check (origin in ('live', 'recorded', 'fixture', 'none'));
alter table public.audit_log add column outcome text;
