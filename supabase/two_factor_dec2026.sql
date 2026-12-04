-- Two-factor, enforced in the database too (Dec 4, 2026).
--
-- The app treats an account with two-factor on as signed out until the code is
-- entered (lib/mfa.ts). This is the same rule for the database: one restrictive
-- policy on every table with row security, and on stored files. An account with
-- a verified factor gets rows only from a session that has passed the code
-- ("aal2"). Accounts without two-factor see no change, and the service role is
-- not affected.
--
-- Safe to run again, and worth running again after adding a table. It is one
-- transaction: if a self-test fails, nothing changes.

begin;

create or replace function public.second_factor_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      or not exists (
           select 1 from auth.mfa_factors f
           where f.user_id = auth.uid() and f.status = 'verified'
         );
$$;

revoke all on function public.second_factor_ok() from public, anon;
grant execute on function public.second_factor_ok() to authenticated, service_role;

do $$
declare
  t record;
begin
  for t in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity
  loop
    execute format('drop policy if exists "Two-factor code entered" on public.%I', t.relname);
    execute format(
      'create policy "Two-factor code entered" on public.%I as restrictive for all to authenticated '
      || 'using ((select public.second_factor_ok())) with check ((select public.second_factor_ok()))',
      t.relname);
  end loop;
end $$;

-- Stored files. If this project's SQL editor may not change storage policies,
-- the tables above still apply and the last line reports 0 for files.
do $$
begin
  execute 'drop policy if exists "Two-factor code entered" on storage.objects';
  execute 'create policy "Two-factor code entered" on storage.objects as restrictive for all to authenticated '
       || 'using ((select public.second_factor_ok())) with check ((select public.second_factor_ok()))';
exception when insufficient_privilege then
  raise notice 'storage.objects policy skipped: %', sqlerrm;
end $$;

-- Self-test: a made-up account without two-factor passes; a real two-factor
-- account (if there is one) is refused before the code and passes after it.
do $$
declare
  with_factor uuid;
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal1')::text, true);
  if not public.second_factor_ok() then
    raise exception 'self-test failed: an account without two-factor was refused';
  end if;

  select user_id into with_factor from auth.mfa_factors where status = 'verified' limit 1;
  if with_factor is not null then
    perform set_config('request.jwt.claims',
      json_build_object('sub', with_factor, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    if public.second_factor_ok() then
      raise exception 'self-test failed: a two-factor account passed before the code';
    end if;
    perform set_config('request.jwt.claims',
      json_build_object('sub', with_factor, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    if not public.second_factor_ok() then
      raise exception 'self-test failed: a two-factor account was refused after the code';
    end if;
  end if;

  perform set_config('request.jwt.claims', '', true);
end $$;

commit;

select
  count(*) filter (where schemaname = 'public')  as tables_covered,
  count(*) filter (where schemaname = 'storage') as files_covered,
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity) as public_tables_without_row_security
from pg_policies
where policyname = 'Two-factor code entered';
