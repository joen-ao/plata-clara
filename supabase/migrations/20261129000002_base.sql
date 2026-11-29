create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  country_of_origin char(2) not null,
  id_doc_type text not null default 'PPT' check (id_doc_type in ('PPT', 'CC', 'CE')),
  city text not null,
  -- Regla 1: no puede existir una usuaria no sintética.
  is_synthetic boolean not null default true check (is_synthetic),
  demo_alias text not null unique,
  created_at timestamptz not null default now()
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  currency char(3) not null check (currency in ('USD', 'COP')),
  balance_available numeric(14, 2) not null default 0 check (balance_available >= 0),
  balance_held numeric(14, 2) not null default 0 check (balance_held >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, currency)
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_type text not null check (actor_type in ('user', 'ai', 'analyst', 'system', 'mcp')),
  actor_id text,
  action text not null,
  entity text,
  entity_id text,
  model text,
  prompt_version text,
  latency_ms integer,
  input_tokens integer,
  output_tokens integer,
  cache_hit boolean,
  created_at timestamptz not null default now()
);
create trigger audit_log_append_only before update or delete on public.audit_log
  for each row execute function public.forbid_mutation();

create table public.demo_events (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  payload jsonb not null default '{}',
  triggered_by text,
  created_at timestamptz not null default now()
);

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users (id) on delete cascade,
  name text not null default 'Alcancía',
  balance numeric(14, 2) not null default 0 check (balance >= 0),
  currency char(3) not null default 'USD' check (currency = 'USD'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
