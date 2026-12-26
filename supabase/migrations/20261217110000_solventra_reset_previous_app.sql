-- ─────────────────────────────────────────────────────────────────────────────
-- Solventra: clear the previous app's database objects before the core schema.
--
-- This Lovable Cloud project used to run an older app (tables such as
-- user_profiles, investments, transactions, user_roles). Its data was test data
-- only, and several of its names clash with the Solventra schema, so this
-- removes every table, view, function and type in the public schema, the
-- sign-up triggers it put on auth.users, its storage policies and any
-- scheduled (pg_cron) jobs.
--
-- It does not delete sign-in accounts (auth.users), storage files or buckets.
-- On an empty project it does nothing. Objects that belong to extensions are
-- left alone.
-- ─────────────────────────────────────────────────────────────────────────────

do $$
declare
  r record;
begin
  -- Scheduled jobs from the previous app (pg_cron), which would call removed functions.
  if to_regclass('cron.job') is not null then
    for r in execute 'select jobid from cron.job' loop
      execute 'select cron.unschedule($1)' using r.jobid;
    end loop;
  end if;

  -- Triggers on auth.users that call functions in public (e.g. on_auth_user_created).
  for r in
    select t.tgname
    from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    join pg_namespace n on n.oid = p.pronamespace
    where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal and n.nspname = 'public'
  loop
    execute format('drop trigger if exists %I on auth.users', r.tgname);
  end loop;

  -- Storage policies written by the previous app.
  for r in select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects'
  loop
    execute format('drop policy if exists %I on storage.objects', r.policyname);
  end loop;

  -- Views and materialized views.
  for r in
    select c.relname, c.relkind
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('v', 'm')
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    if r.relkind = 'm' then
      execute format('drop materialized view if exists public.%I cascade', r.relname);
    else
      execute format('drop view if exists public.%I cascade', r.relname);
    end if;
  end loop;

  -- Tables (this also removes their policies, triggers and realtime membership).
  for r in
    select c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relispartition
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    execute format('drop table if exists public.%I cascade', r.relname);
  end loop;

  -- Functions, procedures and aggregates.
  for r in
    select p.oid::regprocedure as sig, p.prokind
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format(
      'drop %s if exists %s cascade',
      case r.prokind when 'p' then 'procedure' when 'a' then 'aggregate' else 'function' end,
      r.sig
    );
  end loop;

  -- Enums, domains and standalone composite types.
  for r in
    select t.typname, t.typtype
    from pg_type t join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typtype in ('e', 'd', 'c')
      and (t.typtype <> 'c' or exists (select 1 from pg_class c where c.oid = t.typrelid and c.relkind = 'c'))
      and not exists (select 1 from pg_depend d where d.objid = t.oid and d.deptype = 'e')
  loop
    execute format('drop %s if exists public.%I cascade', case r.typtype when 'd' then 'domain' else 'type' end, r.typname);
  end loop;

  -- Leftover sequences.
  for r in
    select c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'S'
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    execute format('drop sequence if exists public.%I cascade', r.relname);
  end loop;
end $$;
