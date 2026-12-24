-- ═══════════════════════════════════════════════════════════════════════
-- Solventra core schema: accounts, double-entry ledger, trading, investments,
-- funding, support, KYC and audit.
--
-- Money rules
--   • Balances are never stored. They are the sum of ledger_entries for an
--     account and asset, and every posting set nets to zero per asset.
--   • Only SECURITY DEFINER functions write to the ledger. Functions that
--     need a trusted market price (trades, conversions, live-priced
--     investments, card deposits) are callable by the service role only,
--     that is, by the edge functions, which fetch prices server-side.
--   • Every money function takes a per-user advisory lock, so two requests
--     from one user cannot spend the same balance twice.
-- ═══════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ── Roles ──────────────────────────────────────────────────────────────
create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select public.has_role(auth.uid(), 'admin') $$;

-- Email addresses that receive the admin role once their account exists
-- and the address is confirmed. Not readable by clients.
create table public.admin_emails (email text primary key);
alter table public.admin_emails enable row level security;
insert into public.admin_emails (email) values ('contact@solventra.online');

-- ── Profiles ───────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  phone text,
  country text not null default 'Nigeria',
  date_of_birth date,
  address text,
  occupation text,
  account_type text not null default 'individual' check (account_type in ('individual', 'business')),
  classification text not null default 'retail' check (classification in ('retail', 'professional', 'accredited', 'institutional', 'corporate')),
  kyc_status text not null default 'unverified' check (kyc_status in ('unverified', 'pending', 'verified', 'rejected')),
  kyc_note text,
  derivatives_approved boolean not null default false,
  status text not null default 'active' check (status in ('active', 'restricted', 'closed')),
  settings jsonb not null default '{}'::jsonb,
  watchlist text[] not null default array['BTC-USD', 'ETH-USD', 'SOL-USD', 'XAU.CMD'],
  alerts jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- Clients may edit their own name, phone, address, settings, watchlist and
-- alerts. Verification, classification and account status change only
-- through admin functions.
create or replace function public.profiles_guard()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if current_user = 'authenticated' and not public.has_role(auth.uid(), 'admin') then
    new.id := old.id;
    new.email := old.email;
    new.kyc_status := old.kyc_status;
    new.kyc_note := old.kyc_note;
    new.classification := old.classification;
    new.derivatives_approved := old.derivatives_approved;
    new.status := old.status;
    new.account_type := old.account_type;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
for each row execute function public.profiles_guard();

-- ── Ledger ─────────────────────────────────────────────────────────────
-- account examples: user, user:pending, user:invest:<holding>, venue,
-- venue:fx, venue:invest, fees, ext:paystack, ext:bank
create table public.ledger_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete restrict,
  tx_id text not null,
  account text not null,
  asset text not null,
  amount numeric not null,
  memo text not null default '',
  created_at timestamptz not null default now()
);
create index ledger_user_account_asset on public.ledger_entries (user_id, account, asset);
create index ledger_tx on public.ledger_entries (tx_id);
alter table public.ledger_entries enable row level security;

create or replace function public.ledger_immutable()
returns trigger language plpgsql as $$
begin
  raise exception 'Ledger entries are append-only';
end $$;
create trigger ledger_no_update before update or delete on public.ledger_entries
for each row execute function public.ledger_immutable();

-- ── Trading ────────────────────────────────────────────────────────────
create table public.orders (
  id text primary key default ('OR' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  user_id uuid not null references public.profiles(id) on delete restrict,
  instrument_id text not null,
  symbol text not null,
  asset_key text not null,
  quote text not null,
  fee_rate numeric not null,
  side text not null check (side in ('buy', 'sell')),
  type text not null check (type in ('market', 'limit', 'stop', 'stop_limit')),
  qty numeric not null check (qty > 0),
  limit_price numeric,
  stop_price numeric,
  tif text not null default 'GTC',
  status text not null default 'accepted' check (status in ('submitted', 'accepted', 'triggered', 'partially_filled', 'filled', 'cancelled', 'rejected')),
  filled_qty numeric not null default 0,
  avg_fill_price numeric not null default 0,
  fee numeric not null default 0,
  fee_currency text not null default 'USD',
  reason text,
  events jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user on public.orders (user_id, created_at desc);
create index orders_open on public.orders (status) where status in ('accepted', 'triggered');
alter table public.orders enable row level security;

create table public.positions (
  user_id uuid not null references public.profiles(id) on delete restrict,
  instrument_id text not null,
  qty numeric not null default 0,
  avg_price numeric not null default 0,
  realized numeric not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, instrument_id)
);
alter table public.positions enable row level security;

-- ── Money movements ────────────────────────────────────────────────────
create table public.transactions (
  id text primary key default ('TX' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  user_id uuid not null references public.profiles(id) on delete restrict,
  type text not null check (type in ('deposit', 'withdrawal', 'transfer', 'conversion', 'trade', 'subscription', 'redemption', 'income', 'adjustment')),
  amount numeric not null,
  currency text not null,
  source text not null default '',
  destination text not null default '',
  fee numeric not null default 0,
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed', 'rejected', 'reversed', 'under_review')),
  provider text,
  provider_ref text unique,
  network text,
  address text,
  bank jsonb,
  note text,
  approvals jsonb not null default '[]'::jsonb,
  checks text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index transactions_user on public.transactions (user_id, created_at desc);
create index transactions_status on public.transactions (status);
alter table public.transactions enable row level security;

-- ── Investment products ────────────────────────────────────────────────
-- pricing:
--   live  : unit price follows a market (price_symbol on Gate.io, e.g. PAXG for gold)
--   nav   : unit price (net asset value) published by an admin
--   fixed : principal earns annual_rate; term_days null means open-ended
create table public.investment_products (
  id text primary key,
  name text not null,
  category text not null,
  summary text not null default '',
  description text not null default '',
  currency text not null default 'NGN',
  pricing text not null check (pricing in ('live', 'nav', 'fixed')),
  price_symbol text,
  unit_price numeric,
  annual_rate numeric,
  term_days int,
  min_amount numeric not null default 0,
  entry_fee numeric not null default 0 check (entry_fee >= 0 and entry_fee < 0.2),
  early_exit text not null default 'forfeit_interest' check (early_exit in ('allowed', 'forfeit_interest', 'locked')),
  risk int not null default 3 check (risk between 1 and 5),
  liquidity text not null default '',
  yield_label text not null default '',
  structure text not null default '',
  custody text not null default '',
  fees_label text not null default '',
  image text,
  sort int not null default 100,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (pricing <> 'live' or price_symbol is not null),
  check (pricing <> 'nav' or unit_price > 0),
  check (pricing <> 'fixed' or annual_rate >= 0)
);
alter table public.investment_products enable row level security;

create table public.holdings (
  id text primary key default ('IV' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  user_id uuid not null references public.profiles(id) on delete restrict,
  product_id text not null references public.investment_products(id),
  currency text not null,
  amount numeric not null,          -- cash paid, including entry fee
  invested numeric not null,        -- principal after entry fee
  units numeric,                    -- live and nav products
  entry_price numeric,
  annual_rate numeric,              -- fixed products, locked at subscription
  term_days int,
  matures_at timestamptz,
  status text not null default 'active' check (status in ('active', 'redeemed')),
  redeemed_amount numeric,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz
);
create index holdings_user on public.holdings (user_id, created_at desc);
alter table public.holdings enable row level security;

-- ── Notifications, support, KYC, audit ─────────────────────────────────
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null default 'account',
  title text not null,
  body text not null default '',
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;

create table public.tickets (
  id text primary key default ('TK' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null check (length(subject) between 1 and 200),
  category text not null default 'General',
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tickets enable row level security;

create table public.ticket_messages (
  id bigint generated always as identity primary key,
  ticket_id text not null references public.tickets(id) on delete cascade,
  sender text not null check (sender in ('client', 'support')),
  author uuid references auth.users(id) on delete set null,
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
alter table public.ticket_messages enable row level security;

create table public.kyc_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  id_type text not null,
  id_number text not null,
  document_path text not null,
  selfie_path text,
  address_proof_path text,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewer uuid references auth.users(id) on delete set null,
  review_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.kyc_submissions enable row level security;

create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  actor text not null,
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index audit_created on public.audit_log (created_at desc);
alter table public.audit_log enable row level security;

-- ── New account bootstrap ──────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  cls text := coalesce(meta->>'classification', 'retail');
  acct text := coalesce(meta->>'account_type', 'individual');
  dob date := null;
begin
  if cls not in ('retail', 'professional', 'accredited', 'institutional', 'corporate') then cls := 'retail'; end if;
  if acct not in ('individual', 'business') then acct := 'individual'; end if;
  if coalesce(meta->>'dob', '') ~ '^\d{4}-\d{2}-\d{2}$' then
    begin dob := (meta->>'dob')::date; exception when others then dob := null; end;
  end if;

  insert into public.profiles (id, email, name, phone, country, date_of_birth, address, occupation, account_type, classification)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(nullif(meta->>'name', ''), nullif(meta->>'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)), 120),
    left(nullif(meta->>'phone', ''), 40),
    left(coalesce(nullif(meta->>'country', ''), 'Nigeria'), 80),
    dob,
    left(nullif(meta->>'address', ''), 300),
    left(nullif(meta->>'occupation', ''), 120),
    acct,
    cls
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;

  insert into public.notifications (user_id, category, title, body, link)
  values (new.id, 'account', 'Welcome to Solventra', 'Fund your account to start trading and investing. Verify your identity to enable withdrawals.', '/app/settings');

  insert into public.audit_log (user_id, actor, action, detail)
  values (new.id, coalesce(new.email, 'system'), 'auth.register', 'Account created');

  perform public.grant_admin_if_listed(new.id, new.email, new.email_confirmed_at);
  return new;
end $$;

create or replace function public.grant_admin_if_listed(_uid uuid, _email text, _confirmed timestamptz)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if _confirmed is not null and exists (select 1 from public.admin_emails where lower(email) = lower(_email)) then
    insert into public.user_roles (user_id, role) values (_uid, 'admin') on conflict do nothing;
  end if;
end $$;

create or replace function public.handle_user_confirmed()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform public.grant_admin_if_listed(new.id, new.email, new.email_confirmed_at);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
for each row when (new.email_confirmed_at is not null and old.email_confirmed_at is null)
execute function public.handle_user_confirmed();

-- Accounts that already exist (for example the admin, if created first).
insert into public.profiles (id, email, name)
select u.id, coalesce(u.email, ''), split_part(coalesce(u.email, ''), '@', 1) from auth.users u
on conflict (id) do nothing;
insert into public.user_roles (user_id, role) select id, 'user' from auth.users on conflict do nothing;
insert into public.user_roles (user_id, role)
select u.id, 'admin' from auth.users u join public.admin_emails a on lower(a.email) = lower(u.email)
where u.email_confirmed_at is not null
on conflict do nothing;

-- ── Internal helpers (not callable by clients) ─────────────────────────
create or replace function public._lock_user(_uid uuid)
returns void language sql security definer set search_path = public
as $$ select pg_advisory_xact_lock(hashtextextended(_uid::text, 0)) $$;

create or replace function public._bal(_uid uuid, _account text, _asset text)
returns numeric language sql stable security definer set search_path = public
as $$
  select coalesce(sum(amount), 0) from public.ledger_entries
  where user_id = _uid and account = _account and asset = _asset
$$;

-- legs: [{"account": "...", "asset": "...", "amount": 1.23}, ...]
create or replace function public._post(_uid uuid, _tx text, _memo text, _legs jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  unbalanced text;
begin
  select l->>'asset' into unbalanced
  from jsonb_array_elements(_legs) l
  group by l->>'asset'
  having sum((l->>'amount')::numeric) <> 0
  limit 1;
  if unbalanced is not null then
    raise exception 'Unbalanced ledger posting for %', unbalanced;
  end if;

  insert into public.ledger_entries (user_id, tx_id, account, asset, amount, memo)
  select _uid, _tx, l->>'account', l->>'asset', (l->>'amount')::numeric, _memo
  from jsonb_array_elements(_legs) l
  where (l->>'amount')::numeric <> 0;
end $$;

create or replace function public._leg(_account text, _asset text, _amount numeric)
returns jsonb language sql immutable
as $$ select jsonb_build_object('account', _account, 'asset', _asset, 'amount', _amount) $$;

create or replace function public._notify(_uid uuid, _category text, _title text, _body text, _link text)
returns void language sql security definer set search_path = public
as $$ insert into public.notifications (user_id, category, title, body, link) values (_uid, _category, _title, _body, _link) $$;

create or replace function public._audit(_uid uuid, _actor text, _action text, _detail text)
returns void language sql security definer set search_path = public
as $$ insert into public.audit_log (user_id, actor, action, detail) values (_uid, coalesce(_actor, 'system'), _action, coalesce(_detail, '')) $$;

create or replace function public._email(_uid uuid)
returns text language sql stable security definer set search_path = public
as $$ select email from public.profiles where id = _uid $$;

create or replace function public._require_active(_uid uuid)
returns void language plpgsql stable security definer set search_path = public
as $$
declare st text;
begin
  select status into st from public.profiles where id = _uid;
  if st is null then raise exception 'Account not found'; end if;
  if st <> 'active' then raise exception 'Your account is %. Contact support.', st; end if;
end $$;

-- ── Trading (service role only) ────────────────────────────────────────
-- Executes a fill for an open order at a server-determined price.
-- Returns null on success, or a client-facing error message.
create or replace function public._fill_order(_order text, _price numeric)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  o public.orders%rowtype;
  p public.positions%rowtype;
  v_notional numeric;
  v_fee numeric;
  legs jsonb;
  nq numeric;
  navg numeric;
  nreal numeric;
begin
  select * into o from public.orders where id = _order for update;
  if not found then return 'Order not found'; end if;
  if o.status not in ('accepted', 'triggered') then return 'Order is no longer open'; end if;
  if not (_price > 0) then return 'Price unavailable'; end if;

  v_notional := round(o.qty * _price, 8);
  v_fee := round(v_notional * o.fee_rate, 8);
  select * into p from public.positions where user_id = o.user_id and instrument_id = o.instrument_id;
  if not found then p.qty := 0; p.avg_price := 0; p.realized := 0; end if;

  if o.side = 'buy' then
    if public._bal(o.user_id, 'user', o.quote) < v_notional + v_fee then
      return format('Insufficient %s balance. You need %s %s including fees.', o.quote, round(v_notional + v_fee, 2), o.quote);
    end if;
    legs := jsonb_build_array(
      public._leg('user', o.quote, -v_notional), public._leg('venue', o.quote, v_notional),
      public._leg('venue', o.asset_key, -o.qty), public._leg('user', o.asset_key, o.qty),
      public._leg('user', o.quote, -v_fee), public._leg('fees', o.quote, v_fee));
    nq := p.qty + o.qty;
    navg := case when nq > 0 then (p.qty * p.avg_price + o.qty * _price) / nq else 0 end;
    nreal := p.realized;
  else
    if public._bal(o.user_id, 'user', o.asset_key) < o.qty then
      return format('Insufficient %s holdings.', o.symbol);
    end if;
    legs := jsonb_build_array(
      public._leg('user', o.asset_key, -o.qty), public._leg('venue', o.asset_key, o.qty),
      public._leg('venue', o.quote, -v_notional), public._leg('user', o.quote, v_notional),
      public._leg('user', o.quote, -v_fee), public._leg('fees', o.quote, v_fee));
    nq := p.qty - o.qty;
    navg := case when nq > 0 then p.avg_price else 0 end;
    nreal := p.realized + (_price - p.avg_price) * o.qty;
  end if;

  perform public._post(o.user_id, o.id, format('%s %s %s @ %s', upper(o.side), o.qty, o.symbol, _price), legs);

  insert into public.positions (user_id, instrument_id, qty, avg_price, realized, updated_at)
  values (o.user_id, o.instrument_id, nq, navg, nreal, now())
  on conflict (user_id, instrument_id) do update set qty = excluded.qty, avg_price = excluded.avg_price, realized = excluded.realized, updated_at = now();

  update public.orders set
    status = 'filled', filled_qty = o.qty, avg_fill_price = _price, fee = v_fee, fee_currency = o.quote, updated_at = now(),
    events = events || jsonb_build_array(jsonb_build_object('status', 'filled', 'ts', extract(epoch from now()) * 1000, 'note', format('Filled at %s', _price)))
  where id = o.id;

  perform public._notify(o.user_id, 'trade', 'Order filled',
    format('%s %s %s at %s %s.', case when o.side = 'buy' then 'Bought' else 'Sold' end, o.qty, o.symbol, round(_price, 6), o.quote), '/app/reports');
  perform public._audit(o.user_id, public._email(o.user_id), 'order.filled', format('%s %s %s %s @ %s', o.id, o.side, o.qty, o.symbol, _price));
  return null;
end $$;

create or replace function public.svc_place_order(
  _uid uuid, _instrument text, _symbol text, _asset_key text, _quote text, _fee_rate numeric,
  _side text, _type text, _qty numeric, _limit numeric, _stop numeric, _tif text, _exec_price numeric)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_id text;
  err text;
  now_ms numeric := extract(epoch from now()) * 1000;
begin
  perform public._lock_user(_uid);
  perform public._require_active(_uid);
  if not (_qty > 0) then return jsonb_build_object('ok', false, 'error', 'Enter a quantity greater than zero.'); end if;
  if _side not in ('buy', 'sell') then return jsonb_build_object('ok', false, 'error', 'Invalid side.'); end if;
  if _type in ('limit', 'stop_limit') and not (_limit > 0) then return jsonb_build_object('ok', false, 'error', 'Enter a valid limit price.'); end if;
  if _type in ('stop', 'stop_limit') and not (_stop > 0) then return jsonb_build_object('ok', false, 'error', 'Enter a valid stop price.'); end if;

  insert into public.orders (user_id, instrument_id, symbol, asset_key, quote, fee_rate, side, type, qty, limit_price, stop_price, tif, status, fee_currency, events)
  values (_uid, _instrument, _symbol, _asset_key, _quote, _fee_rate, _side, _type, _qty,
          case when _type in ('limit', 'stop_limit') then _limit end,
          case when _type in ('stop', 'stop_limit') then _stop end,
          coalesce(_tif, 'GTC'), 'accepted', _quote,
          jsonb_build_array(jsonb_build_object('status', 'submitted', 'ts', now_ms), jsonb_build_object('status', 'accepted', 'ts', now_ms + 1, 'note', 'Risk checks passed')))
  returning id into v_id;
  perform public._audit(_uid, public._email(_uid), 'order.submitted', format('%s %s %s %s %s', v_id, _side, _qty, _symbol, _type));

  if _type = 'market' then
    err := public._fill_order(v_id, _exec_price);
    if err is not null then
      update public.orders set status = 'rejected', reason = err, updated_at = now(),
        events = events || jsonb_build_array(jsonb_build_object('status', 'rejected', 'ts', extract(epoch from now()) * 1000, 'note', err))
      where id = v_id;
      return jsonb_build_object('ok', false, 'error', err, 'id', v_id);
    end if;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- Used by the matcher for resting limit and stop orders.
create or replace function public.svc_fill_open_order(_order text, _price numeric)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid;
  err text;
begin
  select user_id into uid from public.orders where id = _order;
  if uid is null then return jsonb_build_object('ok', false, 'error', 'Order not found'); end if;
  perform public._lock_user(uid);
  err := public._fill_order(_order, _price);
  if err is not null then
    update public.orders set status = 'rejected', reason = err, updated_at = now(),
      events = events || jsonb_build_array(jsonb_build_object('status', 'rejected', 'ts', extract(epoch from now()) * 1000, 'note', err))
    where id = _order and status in ('accepted', 'triggered');
    perform public._notify(uid, 'trade', 'Order rejected', err, '/app/reports');
    return jsonb_build_object('ok', false, 'error', err);
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.svc_trigger_order(_order text)
returns void
language sql security definer set search_path = public
as $$
  update public.orders set status = 'triggered', updated_at = now(),
    events = events || jsonb_build_array(jsonb_build_object('status', 'triggered', 'ts', extract(epoch from now()) * 1000))
  where id = _order and status = 'accepted'
$$;

-- Clients cancel their own resting orders directly.
create or replace function public.cancel_order(_order text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  update public.orders set status = 'cancelled', updated_at = now(),
    events = events || jsonb_build_array(jsonb_build_object('status', 'cancelled', 'ts', extract(epoch from now()) * 1000, 'note', 'Cancelled by client'))
  where id = _order and user_id = auth.uid() and status in ('accepted', 'triggered');
  if not found then return jsonb_build_object('ok', false, 'error', 'Order is not open.'); end if;
  perform public._audit(auth.uid(), public._email(auth.uid()), 'order.cancelled', _order);
  return jsonb_build_object('ok', true);
end $$;

-- ── Currency conversion (service role only) ────────────────────────────
-- _rate: units of _to received per unit of _from, before the spread.
create or replace function public.svc_convert(_uid uuid, _from text, _to text, _amount numeric, _rate numeric, _spread numeric)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_fee numeric;
  out_amt numeric;
  txid text;
begin
  perform public._lock_user(_uid);
  perform public._require_active(_uid);
  if _from = _to then return jsonb_build_object('ok', false, 'error', 'Choose two different currencies.'); end if;
  if not (_amount > 0) then return jsonb_build_object('ok', false, 'error', 'Enter an amount greater than zero.'); end if;
  if not (_rate > 0) then return jsonb_build_object('ok', false, 'error', 'Rate unavailable. Try again shortly.'); end if;
  if public._bal(_uid, 'user', _from) < _amount then
    return jsonb_build_object('ok', false, 'error', format('Insufficient %s balance.', _from));
  end if;

  v_fee := round(_amount * _spread, 8);
  out_amt := round((_amount - v_fee) * _rate, 8);
  insert into public.transactions (user_id, type, amount, currency, source, destination, fee, status, note)
  values (_uid, 'conversion', _amount, _from, _from || ' balance', out_amt || ' ' || _to, v_fee, 'completed', format('Rate %s', _rate))
  returning id into txid;

  perform public._post(_uid, txid, format('Convert %s -> %s', _from, _to), jsonb_build_array(
    public._leg('user', _from, -(_amount - v_fee)), public._leg('venue:fx', _from, _amount - v_fee),
    public._leg('user', _from, -v_fee), public._leg('fees', _from, v_fee),
    public._leg('venue:fx', _to, -out_amt), public._leg('user', _to, out_amt)));
  perform public._audit(_uid, public._email(_uid), 'fx.conversion', format('%s %s -> %s %s', _amount, _from, out_amt, _to));
  return jsonb_build_object('ok', true, 'id', txid, 'received', out_amt);
end $$;

-- ── Investments (service role only) ────────────────────────────────────
-- _unit_price is required for live-priced products and ignored otherwise.
create or replace function public.svc_subscribe(_uid uuid, _product text, _amount numeric, _unit_price numeric)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  pr public.investment_products%rowtype;
  v_fee numeric;
  v_inv numeric;
  v_px numeric;
  hid text;
begin
  perform public._lock_user(_uid);
  perform public._require_active(_uid);
  select * into pr from public.investment_products where id = _product;
  if not found or not pr.active then return jsonb_build_object('ok', false, 'error', 'This product is not open for investment.'); end if;
  if not (_amount > 0) then return jsonb_build_object('ok', false, 'error', 'Enter an amount greater than zero.'); end if;
  if _amount < pr.min_amount then
    return jsonb_build_object('ok', false, 'error', format('The minimum investment is %s %s.', pr.min_amount, pr.currency));
  end if;
  if public._bal(_uid, 'user', pr.currency) < _amount then
    return jsonb_build_object('ok', false, 'error', format('Insufficient %s balance. Deposit or convert funds first.', pr.currency));
  end if;

  v_fee := round(_amount * pr.entry_fee, 8);
  v_inv := _amount - v_fee;
  v_px := case pr.pricing when 'live' then _unit_price when 'nav' then pr.unit_price else null end;
  if pr.pricing in ('live', 'nav') and not (v_px > 0) then
    return jsonb_build_object('ok', false, 'error', 'Price unavailable. Try again shortly.');
  end if;

  insert into public.holdings (user_id, product_id, currency, amount, invested, units, entry_price, annual_rate, term_days, matures_at)
  values (_uid, pr.id, pr.currency, _amount, v_inv,
          case when v_px is not null then round(v_inv / v_px, 10) end, v_px,
          case when pr.pricing = 'fixed' then pr.annual_rate end,
          pr.term_days,
          case when pr.term_days is not null then now() + make_interval(days => pr.term_days) end)
  returning id into hid;

  perform public._post(_uid, hid, 'Invest ' || pr.name, jsonb_build_array(
    public._leg('user', pr.currency, -v_inv), public._leg('user:invest:' || hid, pr.currency, v_inv),
    public._leg('user', pr.currency, -v_fee), public._leg('fees', pr.currency, v_fee)));

  insert into public.transactions (id, user_id, type, amount, currency, source, destination, fee, status)
  values (hid, _uid, 'subscription', _amount, pr.currency, pr.currency || ' balance', pr.name, v_fee, 'completed');

  perform public._notify(_uid, 'account', 'Investment confirmed', format('%s %s invested in %s.', _amount, pr.currency, pr.name), '/app/invest');
  perform public._audit(_uid, public._email(_uid), 'invest.subscribe', format('%s %s %s', pr.id, _amount, pr.currency));
  return jsonb_build_object('ok', true, 'id', hid);
end $$;

-- Current redemption value of a holding (fixed products accrue simple interest).
create or replace function public.holding_value(_h public.holdings, _unit_price numeric)
returns numeric
language plpgsql stable security definer set search_path = public
as $$
declare
  pr public.investment_products%rowtype;
  days numeric;
begin
  select * into pr from public.investment_products where id = _h.product_id;
  if pr.pricing = 'fixed' then
    days := extract(epoch from (least(now(), coalesce(_h.matures_at, now())) - _h.created_at)) / 86400;
    return round(_h.invested * (1 + coalesce(_h.annual_rate, 0) * days / 365), 8);
  elsif pr.pricing = 'nav' then
    return round(_h.units * pr.unit_price, 8);
  else
    return round(_h.units * _unit_price, 8);
  end if;
end $$;

create or replace function public.svc_redeem(_uid uuid, _holding text, _unit_price numeric)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  h public.holdings%rowtype;
  pr public.investment_products%rowtype;
  payout numeric;
  early boolean;
  rid text;
begin
  perform public._lock_user(_uid);
  select * into h from public.holdings where id = _holding and user_id = _uid for update;
  if not found or h.status <> 'active' then return jsonb_build_object('ok', false, 'error', 'This investment cannot be redeemed.'); end if;
  select * into pr from public.investment_products where id = h.product_id;

  early := h.matures_at is not null and now() < h.matures_at;
  if early and pr.early_exit = 'locked' then
    return jsonb_build_object('ok', false, 'error', format('This investment is locked until %s.', to_char(h.matures_at, 'DD Mon YYYY')));
  end if;
  if pr.pricing = 'live' and not (_unit_price > 0) then
    return jsonb_build_object('ok', false, 'error', 'Price unavailable. Try again shortly.');
  end if;

  payout := public.holding_value(h, _unit_price);
  if early and pr.pricing = 'fixed' and pr.early_exit = 'forfeit_interest' then payout := h.invested; end if;

  rid := h.id || '-R';
  perform public._post(_uid, rid, 'Redeem ' || pr.name, jsonb_build_array(
    public._leg('user:invest:' || h.id, h.currency, -h.invested),
    public._leg('venue:invest', h.currency, h.invested - payout),
    public._leg('user', h.currency, payout)));

  update public.holdings set status = 'redeemed', redeemed_amount = payout, redeemed_at = now() where id = h.id;
  insert into public.transactions (id, user_id, type, amount, currency, source, destination, status, note)
  values (rid, _uid, 'redemption', payout, h.currency, pr.name, h.currency || ' balance', 'completed',
          case when early and pr.pricing = 'fixed' and pr.early_exit = 'forfeit_interest' then 'Early redemption: accrued interest forfeited' end);

  perform public._notify(_uid, 'account', 'Investment redeemed', format('%s %s credited from %s.', round(payout, 2), h.currency, pr.name), '/app/invest');
  perform public._audit(_uid, public._email(_uid), 'invest.redeem', format('%s payout %s %s', h.id, payout, h.currency));
  return jsonb_build_object('ok', true, 'id', rid, 'payout', payout);
end $$;

-- ── Card deposits via Paystack (service role only) ─────────────────────
create or replace function public.svc_credit_deposit(_reference text, _amount numeric, _currency text, _channel text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  t public.transactions%rowtype;
begin
  select * into t from public.transactions where provider_ref = _reference and provider = 'paystack';
  if not found then return jsonb_build_object('ok', false, 'error', 'Unknown reference'); end if;
  perform public._lock_user(t.user_id);
  select * into t from public.transactions where id = t.id for update;
  if t.status = 'completed' then return jsonb_build_object('ok', true, 'already', true, 'id', t.id); end if;
  if t.currency <> _currency or t.amount <> _amount then
    update public.transactions set status = 'under_review', note = format('Amount mismatch: paid %s %s', _amount, _currency), updated_at = now() where id = t.id;
    perform public._audit(t.user_id, 'paystack', 'funding.deposit.mismatch', format('%s expected %s %s, got %s %s', t.id, t.amount, t.currency, _amount, _currency));
    return jsonb_build_object('ok', false, 'error', 'Amount mismatch; sent for review');
  end if;

  perform public._post(t.user_id, t.id, 'Deposit ' || _currency, jsonb_build_array(
    public._leg('ext:paystack', _currency, -_amount), public._leg('user', _currency, _amount)));
  update public.transactions set status = 'completed', source = 'Paystack · ' || coalesce(_channel, 'card'),
    checks = array['Payment verified with Paystack'], updated_at = now() where id = t.id;
  perform public._notify(t.user_id, 'funding', 'Deposit received', format('%s %s credited to your account.', _amount, _currency), '/app/accounts');
  perform public._audit(t.user_id, 'paystack', 'funding.deposit.completed', format('%s %s %s', t.id, _amount, _currency));
  return jsonb_build_object('ok', true, 'id', t.id);
end $$;

create or replace function public.svc_fail_deposit(_reference text, _reason text)
returns void
language sql security definer set search_path = public
as $$
  update public.transactions set status = 'failed', note = _reason, updated_at = now()
  where provider_ref = _reference and provider = 'paystack' and status in ('pending', 'processing')
$$;

-- ── Withdrawals (client request, admin payout) ─────────────────────────
create or replace function public.request_withdrawal(_currency text, _amount numeric, _bank jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  pf public.profiles%rowtype;
  txid text;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'Please sign in.'); end if;
  perform public._lock_user(uid);
  select * into pf from public.profiles where id = uid;
  if pf.status <> 'active' then return jsonb_build_object('ok', false, 'error', 'Your account is restricted. Contact support.'); end if;
  if pf.kyc_status <> 'verified' then return jsonb_build_object('ok', false, 'error', 'Verify your identity before withdrawing (Settings → Verification).'); end if;
  if _currency not in ('NGN', 'USD') then return jsonb_build_object('ok', false, 'error', 'Withdrawals are available in NGN and USD.'); end if;
  if not (_amount > 0) then return jsonb_build_object('ok', false, 'error', 'Enter an amount greater than zero.'); end if;
  if coalesce(length(_bank->>'account_number'), 0) < 6 or coalesce(length(_bank->>'bank_name'), 0) < 2 or coalesce(length(_bank->>'account_name'), 0) < 3 then
    return jsonb_build_object('ok', false, 'error', 'Enter the bank name, account number and account name.');
  end if;
  if public._bal(uid, 'user', _currency) < _amount then
    return jsonb_build_object('ok', false, 'error', format('Insufficient %s balance.', _currency));
  end if;

  insert into public.transactions (user_id, type, amount, currency, source, destination, status, bank, checks)
  values (uid, 'withdrawal', _amount, _currency, _currency || ' balance',
          format('%s · %s', _bank->>'bank_name', right(_bank->>'account_number', 4)), 'under_review',
          jsonb_build_object('bank_name', left(_bank->>'bank_name', 80), 'account_number', left(_bank->>'account_number', 34), 'account_name', left(_bank->>'account_name', 120)),
          array['Awaiting review by operations'])
  returning id into txid;
  perform public._post(uid, txid, 'Withdrawal hold ' || _currency, jsonb_build_array(
    public._leg('user', _currency, -_amount), public._leg('user:pending', _currency, _amount)));
  perform public._notify(uid, 'funding', 'Withdrawal requested', format('%s %s is being reviewed. You will be notified when it is paid.', _amount, _currency), '/app/reports');
  perform public._audit(uid, pf.email, 'funding.withdrawal.requested', format('%s %s %s', txid, _amount, _currency));
  return jsonb_build_object('ok', true, 'id', txid);
end $$;

-- ── Client helpers ─────────────────────────────────────────────────────
create or replace function public.submit_kyc(_id_type text, _id_number text, _document_path text, _selfie_path text, _address_proof_path text, _details jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'Please sign in.'); end if;
  if coalesce(length(_id_number), 0) < 4 then return jsonb_build_object('ok', false, 'error', 'Enter your ID number.'); end if;
  if _document_path is null or split_part(_document_path, '/', 1) <> uid::text then
    return jsonb_build_object('ok', false, 'error', 'Upload your identity document.');
  end if;
  if (select kyc_status from public.profiles where id = uid) in ('pending', 'verified') then
    return jsonb_build_object('ok', false, 'error', 'Your verification is already submitted.');
  end if;
  insert into public.kyc_submissions (user_id, id_type, id_number, document_path, selfie_path, address_proof_path, details)
  values (uid, left(_id_type, 40), left(_id_number, 60), _document_path, _selfie_path, _address_proof_path, coalesce(_details, '{}'::jsonb));
  update public.profiles set kyc_status = 'pending', kyc_note = null where id = uid;
  perform public._notify(uid, 'account', 'Verification submitted', 'Our team is reviewing your documents. This usually takes less than one business day.', '/app/settings');
  perform public._audit(uid, public._email(uid), 'kyc.submitted', _id_type);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.client_log(_action text, _detail text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;
  if _action !~ '^(security|profile|support|settings)\.' then return; end if;
  perform public._audit(auth.uid(), public._email(auth.uid()), left(_action, 60), left(_detail, 500));
end $$;

-- ── Admin functions ────────────────────────────────────────────────────
create or replace function public._require_admin()
returns void language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Admin access required'; end if;
end $$;

create or replace function public.admin_set_kyc(_user uuid, _status text, _note text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  perform public._require_admin();
  if _status not in ('verified', 'rejected', 'unverified') then raise exception 'Invalid status'; end if;
  update public.profiles set kyc_status = _status, kyc_note = _note where id = _user;
  update public.kyc_submissions set status = case when _status = 'verified' then 'approved' else 'rejected' end,
    reviewer = auth.uid(), review_note = _note, reviewed_at = now()
  where user_id = _user and status = 'pending';
  perform public._notify(_user, 'account',
    case when _status = 'verified' then 'Identity verified' else 'Verification needs attention' end,
    case when _status = 'verified' then 'Your identity is verified. Withdrawals are now enabled.' else coalesce(_note, 'Please resubmit your documents.') end,
    '/app/settings');
  perform public._audit(_user, public._email(auth.uid()), 'kyc.decision', _status || coalesce(': ' || _note, ''));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_set_user_status(_user uuid, _status text, _note text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  perform public._require_admin();
  if _status not in ('active', 'restricted', 'closed') then raise exception 'Invalid status'; end if;
  update public.profiles set status = _status where id = _user;
  perform public._audit(_user, public._email(auth.uid()), 'account.status', _status || coalesce(': ' || _note, ''));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_set_classification(_user uuid, _classification text, _derivatives boolean)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  perform public._require_admin();
  update public.profiles set classification = _classification, derivatives_approved = coalesce(_derivatives, derivatives_approved) where id = _user;
  perform public._audit(_user, public._email(auth.uid()), 'account.classification', _classification);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_review_withdrawal(_tx text, _approve boolean, _note text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare t public.transactions%rowtype;
begin
  perform public._require_admin();
  select * into t from public.transactions where id = _tx and type = 'withdrawal';
  if not found then raise exception 'Withdrawal not found'; end if;
  perform public._lock_user(t.user_id);
  select * into t from public.transactions where id = _tx for update;
  if t.status not in ('under_review', 'processing', 'pending') then
    return jsonb_build_object('ok', false, 'error', 'This withdrawal has already been ' || t.status || '.');
  end if;

  if _approve then
    perform public._post(t.user_id, t.id, 'Withdrawal paid ' || t.currency, jsonb_build_array(
      public._leg('user:pending', t.currency, -t.amount), public._leg('ext:bank', t.currency, t.amount)));
    update public.transactions set status = 'completed', note = _note, updated_at = now(),
      approvals = approvals || jsonb_build_array(jsonb_build_object('by', public._email(auth.uid()), 'role', 'admin', 'ts', extract(epoch from now()) * 1000)),
      checks = array['Paid out by operations']
    where id = t.id;
    perform public._notify(t.user_id, 'funding', 'Withdrawal paid', format('%s %s has been sent to your bank account.', t.amount, t.currency), '/app/reports');
  else
    perform public._post(t.user_id, t.id, 'Withdrawal returned ' || t.currency, jsonb_build_array(
      public._leg('user:pending', t.currency, -t.amount), public._leg('user', t.currency, t.amount)));
    update public.transactions set status = 'rejected', note = _note, updated_at = now() where id = t.id;
    perform public._notify(t.user_id, 'funding', 'Withdrawal declined', coalesce(_note, 'Funds have been returned to your balance.'), '/app/reports');
  end if;
  perform public._audit(t.user_id, public._email(auth.uid()), case when _approve then 'withdrawal.paid' else 'withdrawal.rejected' end, t.id || coalesce(': ' || _note, ''));
  return jsonb_build_object('ok', true);
end $$;

-- Credits a deposit received outside Paystack, for example a bank transfer.
create or replace function public.admin_manual_credit(_user uuid, _currency text, _amount numeric, _note text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare txid text;
begin
  perform public._require_admin();
  if not (_amount > 0) then raise exception 'Amount must be positive'; end if;
  if coalesce(length(_note), 0) < 3 then raise exception 'A reference note is required'; end if;
  perform public._lock_user(_user);
  insert into public.transactions (user_id, type, amount, currency, source, destination, status, provider, note, checks)
  values (_user, 'deposit', _amount, _currency, 'Bank transfer (manual)', _currency || ' account', 'completed', 'manual', _note,
          array['Credited by ' || public._email(auth.uid())])
  returning id into txid;
  perform public._post(_user, txid, 'Manual deposit ' || _currency, jsonb_build_array(
    public._leg('ext:bank', _currency, -_amount), public._leg('user', _currency, _amount)));
  perform public._notify(_user, 'funding', 'Deposit received', format('%s %s credited to your account.', _amount, _currency), '/app/accounts');
  perform public._audit(_user, public._email(auth.uid()), 'funding.manual_credit', format('%s %s %s: %s', txid, _amount, _currency, _note));
  return jsonb_build_object('ok', true, 'id', txid);
end $$;

-- Per-user, per-account balances. security_invoker makes RLS apply, so
-- clients see their own rows and admins see everyone's.
create view public.account_balances with (security_invoker = true) as
  select user_id, account, asset, sum(amount) as balance
  from public.ledger_entries
  group by user_id, account, asset;

-- ── Function privileges ────────────────────────────────────────────────
revoke execute on all functions in schema public from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.cancel_order(text) to authenticated;
grant execute on function public.request_withdrawal(text, numeric, jsonb) to authenticated;
grant execute on function public.submit_kyc(text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.client_log(text, text) to authenticated;
grant execute on function public.admin_set_kyc(uuid, text, text) to authenticated;
grant execute on function public.admin_set_user_status(uuid, text, text) to authenticated;
grant execute on function public.admin_set_classification(uuid, text, boolean) to authenticated;
grant execute on function public.admin_review_withdrawal(text, boolean, text) to authenticated;
grant execute on function public.admin_manual_credit(uuid, text, numeric, text) to authenticated;

revoke execute on function public._lock_user(uuid), public._bal(uuid, text, text), public._post(uuid, text, text, jsonb),
  public._notify(uuid, text, text, text, text), public._audit(uuid, text, text, text), public._email(uuid),
  public._require_active(uuid), public._fill_order(text, numeric), public.grant_admin_if_listed(uuid, text, timestamptz),
  public.svc_place_order(uuid, text, text, text, text, numeric, text, text, numeric, numeric, numeric, text, numeric),
  public.svc_fill_open_order(text, numeric), public.svc_trigger_order(text),
  public.svc_convert(uuid, text, text, numeric, numeric, numeric),
  public.svc_subscribe(uuid, text, numeric, numeric), public.svc_redeem(uuid, text, numeric),
  public.holding_value(public.holdings, numeric),
  public.svc_credit_deposit(text, numeric, text, text), public.svc_fail_deposit(text, text)
from authenticated;
grant execute on function
  public.svc_place_order(uuid, text, text, text, text, numeric, text, text, numeric, numeric, numeric, text, numeric),
  public.svc_fill_open_order(text, numeric), public.svc_trigger_order(text),
  public.svc_convert(uuid, text, text, numeric, numeric, numeric),
  public.svc_subscribe(uuid, text, numeric, numeric), public.svc_redeem(uuid, text, numeric),
  public.svc_credit_deposit(text, numeric, text, text), public.svc_fail_deposit(text, text),
  public._bal(uuid, text, text)
to service_role;

-- ── Row level security ─────────────────────────────────────────────────
create policy "roles: read own or admin" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "roles: admin manage" on public.user_roles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "profiles: read own or admin" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy "profiles: update own or admin" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

create policy "ledger: read own or admin" on public.ledger_entries for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "orders: read own or admin" on public.orders for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "positions: read own or admin" on public.positions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "transactions: read own or admin" on public.transactions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "holdings: read own or admin" on public.holdings for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "products: anyone reads" on public.investment_products for select to anon, authenticated using (true);
create policy "products: admin manage" on public.investment_products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "notifications: read own" on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy "notifications: mark own read" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications: own price alerts" on public.notifications for insert to authenticated
  with check (user_id = auth.uid() and category = 'alert');
create policy "notifications: admin" on public.notifications for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke update on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated;

create policy "tickets: read own or admin" on public.tickets for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "tickets: open own" on public.tickets for insert to authenticated
  with check (user_id = auth.uid() and status = 'open');
create policy "tickets: admin update" on public.tickets for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "ticket messages: read own or admin" on public.ticket_messages for select to authenticated
  using (public.is_admin() or exists (select 1 from public.tickets t where t.id = ticket_id and t.user_id = auth.uid()));
create policy "ticket messages: client writes own" on public.ticket_messages for insert to authenticated
  with check (sender = 'client' and author = auth.uid() and exists (select 1 from public.tickets t where t.id = ticket_id and t.user_id = auth.uid()));
create policy "ticket messages: support writes" on public.ticket_messages for insert to authenticated
  with check (sender = 'support' and author = auth.uid() and public.is_admin());

create policy "kyc: read own or admin" on public.kyc_submissions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "audit: read own or admin" on public.audit_log for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ── KYC document storage (private) ─────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kyc-documents', 'kyc-documents', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "kyc docs: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'kyc-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "kyc docs: read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'kyc-documents' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ── Realtime ───────────────────────────────────────────────────────────
alter publication supabase_realtime add table
  public.profiles, public.orders, public.positions, public.transactions, public.holdings,
  public.notifications, public.tickets, public.ticket_messages, public.kyc_submissions,
  public.ledger_entries, public.investment_products, public.audit_log;

-- ── Investment catalogue ───────────────────────────────────────────────
-- Gold opens immediately because its price follows the market. Every
-- product with a promised rate or a published NAV starts CLOSED: review
-- the rate, minimum, term and wording in Admin → Products, then open it.
insert into public.investment_products
  (id, name, category, summary, currency, pricing, price_symbol, unit_price, annual_rate, term_days, min_amount, entry_fee, early_exit, risk, liquidity, yield_label, structure, custody, fees_label, image, sort, active)
values
  ('gold-vault', 'Solventra Gold', 'gold', 'Own gold by the gram. Price follows spot gold through PAX Gold (PAXG), each token backed by one fine troy ounce held in London vaults.', 'USD', 'live', 'PAXG', null, null, null, 10, 0.005, 'allowed', 3, 'Sell any time', 'Tracks spot gold', 'Gold-backed token exposure', 'Paxos Trust, LBMA vaults', '0.5% buy fee', '/images/gold.jpg', 10, true),

  ('mmf-ngn', 'Solventra Money Market Fund', 'mutual-funds', 'Low-risk fund investing in treasury bills, commercial papers and bank placements. Interest accrues daily.', 'NGN', 'fixed', null, null, 0.175, null, 5000, 0, 'allowed', 1, 'Withdraw any time', '17.5% p.a. (variable)', 'Open-ended collective investment scheme', 'Fund custodian (to be appointed)', 'No entry fee', null, 20, false),
  ('balanced-fund', 'Solventra Balanced Fund', 'mutual-funds', 'A mix of Nigerian equities and fixed income for long-term growth with moderate risk.', 'NGN', 'nav', null, 100, null, null, 10000, 0.01, 'allowed', 3, 'Daily at published NAV', 'NAV-based', 'Open-ended collective investment scheme', 'Fund custodian (to be appointed)', '1% entry fee', null, 21, false),
  ('equity-fund', 'Solventra Equity Fund', 'mutual-funds', 'Diversified portfolio of large Nigerian listed companies.', 'NGN', 'nav', null, 100, null, null, 10000, 0.015, 'allowed', 4, 'Daily at published NAV', 'NAV-based', 'Open-ended collective investment scheme', 'Fund custodian (to be appointed)', '1.5% entry fee', null, 22, false),
  ('dollar-fund', 'Solventra Dollar Fund', 'mutual-funds', 'Earn in US dollars from Eurobonds and dollar placements.', 'USD', 'fixed', null, null, 0.07, null, 100, 0, 'allowed', 2, 'Withdraw any time', '7% p.a. (variable)', 'Open-ended collective investment scheme', 'Fund custodian (to be appointed)', 'No entry fee', null, 23, false),

  ('tbill-91', '91-Day Treasury Bill', 'treasury-bills', 'Short-term Federal Government of Nigeria debt. Interest is paid at maturity.', 'NGN', 'fixed', null, null, 0.165, 91, 10000, 0, 'forfeit_interest', 1, 'At maturity (early exit forfeits interest)', '16.5% p.a.', 'FGN treasury bill', 'CBN registrar', 'No fees', null, 30, false),
  ('tbill-182', '182-Day Treasury Bill', 'treasury-bills', 'Six-month Federal Government of Nigeria debt.', 'NGN', 'fixed', null, null, 0.175, 182, 10000, 0, 'forfeit_interest', 1, 'At maturity (early exit forfeits interest)', '17.5% p.a.', 'FGN treasury bill', 'CBN registrar', 'No fees', null, 31, false),
  ('tbill-364', '364-Day Treasury Bill', 'treasury-bills', 'One-year Federal Government of Nigeria debt with the highest bill yield.', 'NGN', 'fixed', null, null, 0.19, 364, 10000, 0, 'forfeit_interest', 1, 'At maturity (early exit forfeits interest)', '19% p.a.', 'FGN treasury bill', 'CBN registrar', 'No fees', null, 32, false),

  ('fgn-savings-2y', 'FGN Savings Bond (2-year)', 'bonds', 'Federal Government savings bond with a fixed coupon.', 'NGN', 'fixed', null, null, 0.16, 730, 5000, 0, 'locked', 2, 'Locked until maturity', '16% p.a.', 'FGN savings bond', 'DMO registrar', 'No fees', null, 40, false),
  ('eurobond-1y', 'Dollar Eurobond Note', 'bonds', 'One-year exposure to Nigerian sovereign Eurobonds, paid in US dollars.', 'USD', 'fixed', null, null, 0.085, 365, 500, 0, 'forfeit_interest', 2, 'At maturity', '8.5% p.a.', 'Sovereign Eurobond note', 'Custodian (to be appointed)', 'No fees', null, 41, false),

  ('fd-30', '30-Day Fixed Deposit', 'fixed-deposits', 'Lock your naira for 30 days at a fixed rate.', 'NGN', 'fixed', null, null, 0.12, 30, 5000, 0, 'forfeit_interest', 1, 'At maturity', '12% p.a.', 'Term placement with partner bank', 'Partner bank (to be appointed)', 'No fees', null, 50, false),
  ('fd-90', '90-Day Fixed Deposit', 'fixed-deposits', 'Lock your naira for 90 days at a fixed rate.', 'NGN', 'fixed', null, null, 0.145, 90, 5000, 0, 'forfeit_interest', 1, 'At maturity', '14.5% p.a.', 'Term placement with partner bank', 'Partner bank (to be appointed)', 'No fees', null, 51, false),
  ('fd-180', '180-Day Fixed Deposit', 'fixed-deposits', 'Lock your naira for six months at a fixed rate.', 'NGN', 'fixed', null, null, 0.16, 180, 5000, 0, 'forfeit_interest', 1, 'At maturity', '16% p.a.', 'Term placement with partner bank', 'Partner bank (to be appointed)', 'No fees', null, 52, false),

  ('real-estate-lagos', 'Lagos Rental Income Notes', 'real-estate', 'Fractional exposure to income-producing residential property in Lagos.', 'NGN', 'fixed', null, null, 0.2, 365, 50000, 0.01, 'locked', 4, 'Locked for 12 months', '20% p.a. target', 'Asset-backed note', 'Trustee (to be appointed)', '1% entry fee', '/images/residential.jpg', 60, false),

  ('agro-cycle', 'Farm Cycle Notes', 'agriculture', 'Finance a six-month crop cycle with partner farms. Returns depend on harvest and sale.', 'NGN', 'fixed', null, null, 0.22, 180, 20000, 0, 'locked', 4, 'Locked for 6 months', '22% p.a. target', 'Agricultural financing note', 'Trustee (to be appointed)', 'No fees', null, 70, false),

  ('solar-notes', 'Solar Yield Notes', 'renewable-energy', 'Fund solar installations for homes and businesses and share in the lease income.', 'NGN', 'fixed', null, null, 0.19, 365, 20000, 0, 'locked', 3, 'Locked for 12 months', '19% p.a. target', 'Project finance note', 'Trustee (to be appointed)', 'No fees', '/images/solar.jpg', 80, false),

  ('global-index', 'Global Equity Index Fund', 'index-funds', 'Broad exposure to the world''s largest listed companies through a tracker fund, priced in US dollars.', 'USD', 'nav', null, 100, null, null, 50, 0.005, 'allowed', 4, 'Daily at published NAV', 'NAV-based', 'Tracker fund', 'Fund custodian (to be appointed)', '0.5% entry fee', null, 90, false)
on conflict (id) do nothing;
