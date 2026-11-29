-- Evidencia del caso gemelo (documento sintético y respuestas de IA grabadas). La carga `pnpm demo:reset`, que sí ve
-- synthetic/ y la caché; `demo.reset()` la lee, así el botón de la consola deja el mismo estado sin esos archivos.
create table if not exists demo.twin_evidence (
  id boolean primary key default true check (id),
  evidence jsonb not null check (jsonb_typeof(evidence) = 'object'),
  loaded_at timestamptz not null default now()
);
alter table demo.twin_evidence enable row level security;
revoke all on demo.twin_evidence
  from public, anon, authenticated, service_role, pc_belo_mock, pc_user_agent, pc_console, pc_compliance;
