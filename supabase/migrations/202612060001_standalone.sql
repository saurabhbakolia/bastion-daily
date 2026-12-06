-- Private game state. Browsers authenticate with Supabase Auth, but all game
-- writes go through the Vercel server after combat and identity verification.
create table if not exists public.bastion_state (
  key text primary key,
  value jsonb not null,
  version bigint not null default 1 check (version > 0),
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists bastion_state_expiry on public.bastion_state (expires_at) where expires_at is not null;
alter table public.bastion_state enable row level security;
revoke all on public.bastion_state from public, anon, authenticated;
grant select, insert, update, delete on public.bastion_state to service_role;

-- Compare every read version, then commit all writes in one transaction.
-- Advisory locks also protect keys which do not exist yet. Lock in sorted order
-- so requests touching overlapping keys cannot deadlock on acquisition.
create or replace function public.bastion_commit(p_expected jsonb, p_writes jsonb)
returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  item record;
  actual bigint;
begin
  if jsonb_typeof(p_expected) <> 'object' or jsonb_typeof(p_writes) <> 'object' then
    raise exception 'Expected objects';
  end if;
  for item in select key from jsonb_object_keys(p_expected) as x(key) order by key loop
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(item.key, 0));
  end loop;
  for item in select key, value from jsonb_each(p_expected) loop
    select version into actual from public.bastion_state where key = item.key;
    if coalesce(actual, 0) <> (item.value #>> '{}')::bigint then
      return false;
    end if;
  end loop;
  for item in select key, value from jsonb_each(p_writes) loop
    if not p_expected ? item.key then raise exception 'Unwatched write'; end if;
    insert into public.bastion_state(key, value, version, expires_at)
      values (item.key, item.value -> 'value', 1, (item.value ->> 'expiresAt')::timestamptz)
    on conflict (key) do update set
      value = excluded.value, version = public.bastion_state.version + 1,
      expires_at = excluded.expires_at, updated_at = now();
  end loop;
  return true;
end;
$$;
revoke all on function public.bastion_commit(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.bastion_commit(jsonb, jsonb) to service_role;

-- Call daily from Vercel Cron; expired rows are ignored immediately by readers.
create or replace function public.bastion_prune()
returns void language sql security invoker set search_path = '' as $$
  delete from public.bastion_state where expires_at < now();
$$;
revoke all on function public.bastion_prune() from public, anon, authenticated;
grant execute on function public.bastion_prune() to service_role;

create table if not exists public.bastion_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null,
  category text not null check (category in ('bug', 'safety', 'data')),
  message text not null check (length(message) between 10 and 3000),
  report_date date not null default (now() at time zone 'utc')::date,
  created_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'resolved')),
  unique (reporter_id, category, report_date)
);
alter table public.bastion_reports enable row level security;
revoke all on public.bastion_reports from public, anon, authenticated;
grant select, insert, update, delete on public.bastion_reports to service_role;
