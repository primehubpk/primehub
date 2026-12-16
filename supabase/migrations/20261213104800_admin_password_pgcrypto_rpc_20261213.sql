begin;
alter table public.admin_login_credentials
  drop constraint admin_login_credentials_algorithm_check,
  drop constraint admin_login_credentials_salt_check,
  drop constraint admin_login_credentials_hash_check,
  drop column salt,
  drop column hash,
  add column password_hash text;
alter table public.admin_login_credentials
  add constraint admin_login_credentials_algorithm_check check (algorithm = 'bcrypt-v1'),
  add constraint admin_login_credentials_password_hash_check
    check (char_length(password_hash) = 60 and substring(password_hash from 1 for 7) in ('$2a$12$', '$2b$12$', '$2y$12$'));

create or replace function public.verify_admin_password(p_password text)
returns boolean
language sql
security definer
set search_path = pg_catalog, public, extensions
as $$
  select case
    when p_password is null or char_length(p_password) < 1 or char_length(p_password) > 72 then false
    else coalesce((
      select extensions.crypt(p_password, c.password_hash) = c.password_hash
      from public.admin_login_credentials c
      where c.id = 'primary' and c.algorithm = 'bcrypt-v1' and c.password_hash is not null
    ), false)
  end;
$$;

create or replace function public.set_admin_password(p_password text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  if p_password is null or char_length(p_password) < 8 or char_length(p_password) > 72 then
    raise exception using errcode = '22023', message = 'Admin password must contain 8 to 72 characters.';
  end if;

  insert into public.admin_login_credentials
    (id, algorithm, password_hash, bootstrap_reset_used, updated_at)
  values
    ('primary', 'bcrypt-v1', extensions.crypt(p_password, extensions.gen_salt('bf', 12)), true, now())
  on conflict (id) do update set
    algorithm = excluded.algorithm,
    password_hash = excluded.password_hash,
    bootstrap_reset_used = true,
    updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.verify_admin_password(text) from public, anon, authenticated;
revoke all on function public.set_admin_password(text) from public, anon, authenticated;
grant execute on function public.verify_admin_password(text) to service_role;
grant execute on function public.set_admin_password(text) to service_role;
commit;
