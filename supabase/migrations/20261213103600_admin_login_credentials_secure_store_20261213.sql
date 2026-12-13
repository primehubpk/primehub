begin;
create table if not exists public.admin_login_credentials (
  id text primary key check (id = 'primary'),
  algorithm text not null check (algorithm = 'scrypt-v1'),
  salt text not null check (salt ~ '^[0-9a-f]{32}$'),
  hash text not null check (hash ~ '^[0-9a-f]{128}$'),
  bootstrap_reset_used boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.admin_login_credentials enable row level security;
revoke all on table public.admin_login_credentials from public, anon, authenticated;
grant select, insert, update, delete on table public.admin_login_credentials to service_role;
commit;
