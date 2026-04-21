-- Run this once against your Postgres database (Vercel Storage → Query tab,
-- or psql with the connection string from `vercel env pull`).

create schema if not exists splitwiser;

create table if not exists splitwiser.users (
  id text primary key,
  name text not null,
  color text not null default '#1cc29f'
);

insert into splitwiser.users (id, name, color) values
  ('matt',  'Matt',  '#1cc29f'),
  ('becky', 'Becky', '#ff652f')
on conflict (id) do nothing;

create table if not exists splitwiser.settings (
  key text primary key,
  value text not null
);

insert into splitwiser.settings (key, value) values
  ('currency', 'USD')
on conflict (key) do nothing;

create table if not exists splitwiser.expenses (
  id uuid primary key default gen_random_uuid(),
  payer_id text not null references splitwiser.users(id),
  amount_cents integer not null check (amount_cents > 0),
  description text not null,
  payer_share_cents integer not null check (payer_share_cents >= 0),
  date date not null default current_date,
  category text,
  source_hash text unique,
  created_at timestamptz not null default now(),
  check (payer_share_cents <= amount_cents)
);

create index if not exists expenses_date_idx on splitwiser.expenses (date desc, created_at desc);

create table if not exists splitwiser.settlements (
  id uuid primary key default gen_random_uuid(),
  from_user text not null references splitwiser.users(id),
  to_user text not null references splitwiser.users(id),
  amount_cents integer not null check (amount_cents > 0),
  date date not null default current_date,
  source_hash text unique,
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);

create index if not exists settlements_date_idx on splitwiser.settlements (date desc, created_at desc);
