-- Solo tablas cuya fila completa es apta para la usuaria. La app usa el evento como aviso y vuelve a leer por la API.
-- Nunca agregar cases, case_events ni compliance: cualquier evento extra delataría una revisión.
alter publication supabase_realtime add table public.holds, public.notifications;
