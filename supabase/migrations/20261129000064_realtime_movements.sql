-- Un pago que no genera aviso (pagador conocido) también refresca la app. Solo lo mínimo; la PK entra en la lista, que
-- es lo que exige la identidad de réplica por defecto. Escalar o marcar ROS no escribe en movements.
-- OJO: Realtime lee con wal2json y hoy (v2.177) NO respeta la lista de columnas: manda las que la usuaria puede leer por
-- grant (por eso 61 quita scenario_tag). La lista queda por si cambia y para cualquier suscriptor pgoutput.
alter publication supabase_realtime add table public.movements (id, user_id, status);
