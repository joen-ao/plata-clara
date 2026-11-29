create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  storage_path text not null,
  mime text not null check (mime in ('image/jpeg', 'image/png', 'application/pdf')),
  sha256 char(64) not null check (sha256 ~ '^[0-9a-f]{64}$'),
  kind text not null check (kind in ('contract', 'invoice', 'payslip', 'sale_receipt', 'chat_capture', 'other')),
  extraction jsonb,
  extraction_status text not null default 'pending' check (extraction_status in ('pending', 'done', 'failed')),
  injection_suspected boolean not null default false,
  model text,
  prompt_version text,
  linked_income_source_id uuid,
  linked_hold_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, sha256)
);

create table public.income_sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  type text not null check (type in ('client', 'family', 'sale', 'salary')),
  payer_name text not null check (char_length(payer_name) between 2 and 80),
  payer_country char(2),
  relationship text check (relationship in ('sibling', 'parent', 'child', 'partner', 'other_family')),
  purpose text check (purpose in ('rent', 'food', 'education', 'health', 'general_support', 'other')),
  amount_expected numeric(14, 2) check (amount_expected > 0),
  currency char(3) not null default 'USD' check (currency in ('USD', 'COP')),
  periodicity text not null check (periodicity in ('one_off', 'weekly', 'biweekly', 'monthly', 'irregular')),
  valid_from date,
  valid_to date,
  status text not null default 'pending_review' check (status in ('pending_review', 'accepted', 'needs_info')),
  source_document_id uuid references public.documents (id) on delete set null,
  declaration_transcript text check (char_length(declaration_transcript) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.documents
  add foreign key (linked_income_source_id) references public.income_sources (id) on delete set null;

create table public.trusted_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  income_source_id uuid references public.income_sources (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  name_normalized text not null,
  country char(2),
  origin text not null check (origin in ('file', 'unexpected_payer')),
  status text not null default 'pending_review' check (status in ('active', 'pending_review')),
  created_at timestamptz not null default now()
);

create table public.movements (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  amount numeric(14, 2) not null check (amount > 0),
  currency char(3) not null check (currency in ('USD', 'COP')),
  counterparty_name text not null,
  counterparty_country char(2),
  rail text not null check (rail in ('ach', 'wire', 'p2p', 'internal', 'sim_local')),
  status text not null check (status in ('available', 'held', 'completed')),
  income_source_id uuid references public.income_sources (id) on delete set null,
  scenario_tag text,
  occurred_at timestamptz not null default now()
);
create index on public.movements (user_id, occurred_at desc);
create index on public.income_sources (user_id);
create index on public.trusted_contacts (user_id);
