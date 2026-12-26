-- ─────────────────────────────────────────────────────────────────────────────
-- Solventra: US-dollar accounts funded by crypto deposits that an admin approves.
--
--   • deposit_wallets: the platform's receiving addresses, managed by admins
--     (Admin → Deposit wallets). Users see only active wallets, live.
--   • request_deposit: a user says "I sent $X in BTC"; the deposit stays
--     pending, nothing is credited.
--   • admin_review_deposit: an admin confirms the coins arrived and credits
--     US dollars (or rejects the request).
--   • Withdrawals are in US dollars to the user's own crypto wallet; admins
--     still approve each one.
--   • Every balance and investment product is in US dollars. Paystack is gone.
-- Runs after 20261217120000_solventra_core.sql and is safe to run once more.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Deposit wallets ────────────────────────────────────────────────────
create table if not exists public.deposit_wallets (
  id uuid primary key default gen_random_uuid(),
  asset text not null check (asset ~ '^[A-Z0-9]{2,10}$'),
  network text not null check (length(network) between 2 and 40),
  address text not null check (length(address) between 10 and 200),
  memo text check (memo is null or length(memo) <= 100),
  label text not null default '',
  active boolean not null default true,
  sort int not null default 100,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (asset, network)
);
alter table public.deposit_wallets add column if not exists is_test boolean not null default false;
alter table public.deposit_wallets enable row level security;

drop policy if exists "deposit wallets: users read active" on public.deposit_wallets;
create policy "deposit wallets: users read active" on public.deposit_wallets for select to authenticated
  using (active or public.is_admin());
drop policy if exists "deposit wallets: admin manage" on public.deposit_wallets;
create policy "deposit wallets: admin manage" on public.deposit_wallets for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.deposit_wallets_touch()
returns trigger language plpgsql set search_path = public
as $$
begin
  new.updated_at := now();
  new.asset := upper(trim(new.asset));
  new.network := trim(new.network);
  new.address := trim(new.address);
  return new;
end $$;
drop trigger if exists deposit_wallets_touch on public.deposit_wallets;
create trigger deposit_wallets_touch before insert or update on public.deposit_wallets
  for each row execute function public.deposit_wallets_touch();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'deposit_wallets'
  ) then
    alter publication supabase_realtime add table public.deposit_wallets;
  end if;
end $$;

-- Placeholder wallets so the deposit flow can be tried before real addresses
-- are added. The addresses are deliberately invalid, so no wallet or exchange
-- will send coins to them, and every screen marks them as test addresses.
-- Replace them in Admin → Deposit wallets (edit the address and switch off
-- "Test address"), or delete them.
insert into public.deposit_wallets (asset, network, address, label, sort, is_test) values
  ('USDT', 'TRC20',   'TEST-ADDRESS-USDT-TRC20-DO-NOT-SEND',  'Tether (Tron) · test',     10, true),
  ('USDT', 'ERC20',   'TEST-ADDRESS-USDT-ERC20-DO-NOT-SEND',  'Tether (Ethereum) · test', 20, true),
  ('USDC', 'ERC20',   'TEST-ADDRESS-USDC-ERC20-DO-NOT-SEND',  'USD Coin · test',          30, true),
  ('BTC',  'Bitcoin', 'TEST-ADDRESS-BTC-BITCOIN-DO-NOT-SEND', 'Bitcoin · test',           40, true),
  ('ETH',  'ERC20',   'TEST-ADDRESS-ETH-ERC20-DO-NOT-SEND',   'Ether · test',             50, true)
on conflict (asset, network) do nothing;

-- ── Deposit requests (client) ──────────────────────────────────────────
create or replace function public.request_deposit(_wallet uuid, _amount numeric, _tx_hash text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  pf public.profiles%rowtype;
  w public.deposit_wallets%rowtype;
  hash text := nullif(trim(coalesce(_tx_hash, '')), '');
  txid text;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'Please sign in.'); end if;
  perform public._lock_user(uid);
  select * into pf from public.profiles where id = uid;
  if pf.status <> 'active' then return jsonb_build_object('ok', false, 'error', 'Your account is restricted. Contact support.'); end if;
  if not (_amount >= 1) then return jsonb_build_object('ok', false, 'error', 'The minimum deposit is $1.'); end if;
  if _amount > 10000000 then return jsonb_build_object('ok', false, 'error', 'For deposits above $10,000,000 contact support.'); end if;
  select * into w from public.deposit_wallets where id = _wallet and active;
  if not found then return jsonb_build_object('ok', false, 'error', 'This deposit address is no longer available. Choose another.'); end if;
  if hash is not null and length(hash) > 200 then return jsonb_build_object('ok', false, 'error', 'The transaction hash is too long.'); end if;
  if hash is not null and exists (select 1 from public.transactions where provider = 'crypto' and provider_ref = hash) then
    return jsonb_build_object('ok', false, 'error', 'This transaction hash has already been submitted.');
  end if;
  if (select count(*) from public.transactions where user_id = uid and type = 'deposit' and status = 'pending') >= 5 then
    return jsonb_build_object('ok', false, 'error', 'You have 5 deposits waiting for approval. Please wait for them to be reviewed.');
  end if;

  insert into public.transactions (user_id, type, amount, currency, source, destination, status, provider, provider_ref, network, address, note, checks)
  values (uid, 'deposit', round(_amount, 2), 'USD', format('%s · %s', w.asset, w.network), 'USD balance', 'pending', 'crypto', hash,
          w.network, w.address, format('Sent in %s', w.asset), array['Waiting for an admin to confirm the payment'])
  returning id into txid;

  perform public._notify(uid, 'funding', 'Deposit pending approval',
    format('Your deposit of $%s in %s is pending. It will be credited once our team confirms the payment.', to_char(round(_amount, 2), 'FM999,999,990.00'), w.asset),
    '/app/reports');
  perform public._audit(uid, pf.email, 'funding.deposit.requested', format('%s $%s via %s %s', txid, round(_amount, 2), w.asset, w.network));
  return jsonb_build_object('ok', true, 'id', txid);
end $$;

-- ── Deposit review (admin) ─────────────────────────────────────────────
-- _amount: US dollars to credit; null credits the amount the user entered.
create or replace function public.admin_review_deposit(_tx text, _approve boolean, _amount numeric, _note text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  t public.transactions%rowtype;
  credit numeric;
begin
  perform public._require_admin();
  select * into t from public.transactions where id = _tx and type = 'deposit';
  if not found then raise exception 'Deposit not found'; end if;
  perform public._lock_user(t.user_id);
  select * into t from public.transactions where id = _tx for update;
  if t.status not in ('pending', 'under_review', 'processing') then
    return jsonb_build_object('ok', false, 'error', 'This deposit has already been ' || t.status || '.');
  end if;

  if _approve then
    credit := round(coalesce(_amount, t.amount), 2);
    if not (credit > 0) then return jsonb_build_object('ok', false, 'error', 'Enter an amount greater than zero.'); end if;
    perform public._post(t.user_id, t.id, 'Crypto deposit', jsonb_build_array(
      public._leg('ext:crypto', 'USD', -credit), public._leg('user', 'USD', credit)));
    update public.transactions set
      status = 'completed', amount = credit, updated_at = now(),
      note = concat_ws(' · ', t.note, case when credit <> t.amount then format('Requested $%s, credited $%s', t.amount, credit) end, nullif(trim(coalesce(_note, '')), '')),
      approvals = approvals || jsonb_build_array(jsonb_build_object('by', public._email(auth.uid()), 'role', 'admin', 'ts', extract(epoch from now()) * 1000)),
      checks = array['Payment confirmed by ' || public._email(auth.uid())]
    where id = t.id;
    perform public._notify(t.user_id, 'funding', 'Deposit approved',
      format('$%s has been credited to your account. You can now trade and invest.', to_char(credit, 'FM999,999,990.00')), '/app');
    perform public._audit(t.user_id, public._email(auth.uid()), 'funding.deposit.approved', format('%s $%s%s', t.id, credit, coalesce(': ' || _note, '')));
  else
    update public.transactions set status = 'rejected', note = concat_ws(' · ', t.note, nullif(trim(coalesce(_note, '')), '')), updated_at = now(),
      checks = array['Rejected by ' || public._email(auth.uid())]
    where id = t.id;
    perform public._notify(t.user_id, 'funding', 'Deposit not approved',
      coalesce(nullif(trim(coalesce(_note, '')), ''), 'We could not confirm this payment. Contact support if you believe this is a mistake.'), '/app/reports');
    perform public._audit(t.user_id, public._email(auth.uid()), 'funding.deposit.rejected', t.id || coalesce(': ' || _note, ''));
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ── Withdrawals: US dollars to the user's own crypto wallet ────────────
-- _dest: {"asset": "USDT", "network": "Tron (TRC-20)", "address": "T...", "memo": ""}
create or replace function public.request_withdrawal(_currency text, _amount numeric, _bank jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  pf public.profiles%rowtype;
  v_asset text := upper(trim(coalesce(_bank->>'asset', '')));
  v_network text := trim(coalesce(_bank->>'network', ''));
  v_address text := trim(coalesce(_bank->>'address', ''));
  v_memo text := nullif(trim(coalesce(_bank->>'memo', '')), '');
  txid text;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'Please sign in.'); end if;
  perform public._lock_user(uid);
  select * into pf from public.profiles where id = uid;
  if pf.status <> 'active' then return jsonb_build_object('ok', false, 'error', 'Your account is restricted. Contact support.'); end if;
  if pf.kyc_status <> 'verified' then return jsonb_build_object('ok', false, 'error', 'Verify your identity before withdrawing (Settings → Verification).'); end if;
  if coalesce(_currency, 'USD') <> 'USD' then return jsonb_build_object('ok', false, 'error', 'Withdrawals are paid from your US dollar balance.'); end if;
  if not (_amount >= 1) then return jsonb_build_object('ok', false, 'error', 'The minimum withdrawal is $1.'); end if;
  if v_asset !~ '^[A-Z0-9]{2,10}$' or length(v_network) < 2 or length(v_address) < 10 or length(v_address) > 200 then
    return jsonb_build_object('ok', false, 'error', 'Enter the coin, network and your wallet address.');
  end if;
  if public._bal(uid, 'user', 'USD') < _amount then
    return jsonb_build_object('ok', false, 'error', 'Insufficient balance.');
  end if;

  insert into public.transactions (user_id, type, amount, currency, source, destination, status, network, address, bank, checks)
  values (uid, 'withdrawal', round(_amount, 2), 'USD', 'USD balance',
          format('%s · %s · …%s', v_asset, v_network, right(v_address, 6)), 'under_review', v_network, v_address,
          jsonb_build_object('asset', v_asset, 'network', left(v_network, 40), 'address', left(v_address, 200), 'memo', left(v_memo, 100)),
          array['Waiting for an admin to approve the payout'])
  returning id into txid;
  perform public._post(uid, txid, 'Withdrawal hold USD', jsonb_build_array(
    public._leg('user', 'USD', -round(_amount, 2)), public._leg('user:pending', 'USD', round(_amount, 2))));
  perform public._notify(uid, 'funding', 'Withdrawal pending approval',
    format('Your withdrawal of $%s in %s is pending. You will be notified when it is sent.', to_char(round(_amount, 2), 'FM999,999,990.00'), v_asset), '/app/reports');
  perform public._audit(uid, pf.email, 'funding.withdrawal.requested', format('%s $%s to %s %s', txid, round(_amount, 2), v_asset, v_network));
  return jsonb_build_object('ok', true, 'id', txid);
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
    perform public._post(t.user_id, t.id, 'Withdrawal sent ' || t.currency, jsonb_build_array(
      public._leg('user:pending', t.currency, -t.amount), public._leg('ext:crypto', t.currency, t.amount)));
    update public.transactions set status = 'completed', note = _note, updated_at = now(),
      approvals = approvals || jsonb_build_array(jsonb_build_object('by', public._email(auth.uid()), 'role', 'admin', 'ts', extract(epoch from now()) * 1000)),
      checks = array['Sent by ' || public._email(auth.uid())]
    where id = t.id;
    perform public._notify(t.user_id, 'funding', 'Withdrawal sent',
      format('$%s has been sent to your %s wallet.', to_char(t.amount, 'FM999,999,990.00'), coalesce(t.bank->>'asset', 'crypto')), '/app/reports');
  else
    perform public._post(t.user_id, t.id, 'Withdrawal returned ' || t.currency, jsonb_build_array(
      public._leg('user:pending', t.currency, -t.amount), public._leg('user', t.currency, t.amount)));
    update public.transactions set status = 'rejected', note = _note, updated_at = now() where id = t.id;
    perform public._notify(t.user_id, 'funding', 'Withdrawal declined', coalesce(_note, 'The funds have been returned to your balance.'), '/app/reports');
  end if;
  perform public._audit(t.user_id, public._email(auth.uid()), case when _approve then 'withdrawal.paid' else 'withdrawal.rejected' end, t.id || coalesce(': ' || _note, ''));
  return jsonb_build_object('ok', true);
end $$;

-- Manual credit stays available to admins, in US dollars only.
create or replace function public.admin_manual_credit(_user uuid, _currency text, _amount numeric, _note text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare txid text;
begin
  perform public._require_admin();
  if coalesce(_currency, 'USD') <> 'USD' then raise exception 'Balances are in US dollars'; end if;
  if not (_amount > 0) then raise exception 'Amount must be positive'; end if;
  if coalesce(length(_note), 0) < 3 then raise exception 'A reference note is required'; end if;
  perform public._lock_user(_user);
  insert into public.transactions (user_id, type, amount, currency, source, destination, status, provider, note, checks)
  values (_user, 'deposit', round(_amount, 2), 'USD', 'Manual credit', 'USD balance', 'completed', 'manual', _note,
          array['Credited by ' || public._email(auth.uid())])
  returning id into txid;
  perform public._post(_user, txid, 'Manual credit USD', jsonb_build_array(
    public._leg('ext:manual', 'USD', -round(_amount, 2)), public._leg('user', 'USD', round(_amount, 2))));
  perform public._notify(_user, 'funding', 'Deposit received', format('$%s credited to your account.', to_char(round(_amount, 2), 'FM999,999,990.00')), '/app');
  perform public._audit(_user, public._email(auth.uid()), 'funding.manual_credit', format('%s $%s: %s', txid, round(_amount, 2), _note));
  return jsonb_build_object('ok', true, 'id', txid);
end $$;

-- Paystack is no longer used.
drop function if exists public.svc_credit_deposit(text, numeric, text, text);
drop function if exists public.svc_fail_deposit(text, text);

-- ── Privileges ─────────────────────────────────────────────────────────
revoke execute on function public.request_deposit(uuid, numeric, text), public.admin_review_deposit(text, boolean, numeric, text),
  public.deposit_wallets_touch() from public, anon;
grant execute on function public.request_deposit(uuid, numeric, text) to authenticated;
grant execute on function public.admin_review_deposit(text, boolean, numeric, text) to authenticated;
grant execute on function public.request_withdrawal(text, numeric, jsonb) to authenticated;
grant execute on function public.admin_review_withdrawal(text, boolean, text) to authenticated;
grant execute on function public.admin_manual_credit(uuid, text, numeric, text) to authenticated;

-- ── Investment catalogue in US dollars ─────────────────────────────────
alter table public.investment_products alter column currency set default 'USD';

-- Remove the naira products nobody holds; replace them with dollar products.
delete from public.investment_products p
where p.currency <> 'USD'
  and p.id not in ('agro-cycle', 'solar-notes')
  and not exists (select 1 from public.holdings h where h.product_id = p.id);

update public.investment_products set currency = 'USD', min_amount = 500, annual_rate = 0.12,
  summary = 'Finance six-month crop cycles with partner farms. Returns depend on harvest and sale.', yield_label = '12% p.a. target'
where id = 'agro-cycle' and currency <> 'USD' and not exists (select 1 from public.holdings h where h.product_id = 'agro-cycle');
update public.investment_products set currency = 'USD', min_amount = 500, annual_rate = 0.10,
  summary = 'Fund solar installations for homes and businesses and share in the lease income.', yield_label = '10% p.a. target'
where id = 'solar-notes' and currency <> 'USD' and not exists (select 1 from public.holdings h where h.product_id = 'solar-notes');
update public.investment_products set summary = 'Earn in US dollars from investment-grade bonds and dollar placements.'
where id = 'dollar-fund';
update public.investment_products set summary = 'One-year exposure to a basket of sovereign Eurobonds, paid in US dollars.'
where id = 'eurobond-1y';

-- Every product except gold starts CLOSED: review the rate, minimum, term and
-- wording in Admin → Investment products before opening it.
insert into public.investment_products
  (id, name, category, summary, currency, pricing, price_symbol, unit_price, annual_rate, term_days, min_amount, entry_fee, early_exit, risk, liquidity, yield_label, structure, custody, fees_label, image, sort, active)
values
  ('mmf-usd', 'Solventra USD Money Market Fund', 'mutual-funds', 'Low-risk fund investing in short-term US government debt and bank placements. Interest accrues daily.', 'USD', 'fixed', null, null, 0.045, null, 100, 0, 'allowed', 1, 'Withdraw any time', '4.5% p.a. (variable)', 'Open-ended money market fund', 'Fund custodian (to be appointed)', 'No entry fee', null, 20, false),
  ('balanced-fund-usd', 'Solventra Balanced Fund', 'mutual-funds', 'A mix of global equities and bonds for long-term growth with moderate risk.', 'USD', 'nav', null, 100, null, null, 250, 0.01, 'allowed', 3, 'Daily at published NAV', 'NAV-based', 'Open-ended fund', 'Fund custodian (to be appointed)', '1% entry fee', null, 21, false),
  ('growth-equity-fund', 'Solventra Global Growth Fund', 'mutual-funds', 'Diversified portfolio of large global companies with strong growth.', 'USD', 'nav', null, 100, null, null, 250, 0.015, 'allowed', 4, 'Daily at published NAV', 'NAV-based', 'Open-ended fund', 'Fund custodian (to be appointed)', '1.5% entry fee', null, 22, false),

  ('ust-bill-3m', '3-Month US Treasury Bill', 'treasury-bills', 'Short-term US government debt. Interest is paid at maturity.', 'USD', 'fixed', null, null, 0.043, 91, 100, 0, 'forfeit_interest', 1, 'At maturity (early exit forfeits interest)', '4.3% p.a.', 'US Treasury bill', 'Custodian (to be appointed)', 'No fees', null, 30, false),
  ('ust-bill-6m', '6-Month US Treasury Bill', 'treasury-bills', 'Six-month US government debt.', 'USD', 'fixed', null, null, 0.042, 182, 100, 0, 'forfeit_interest', 1, 'At maturity (early exit forfeits interest)', '4.2% p.a.', 'US Treasury bill', 'Custodian (to be appointed)', 'No fees', null, 31, false),
  ('ust-bill-12m', '12-Month US Treasury Bill', 'treasury-bills', 'One-year US government debt.', 'USD', 'fixed', null, null, 0.04, 364, 100, 0, 'forfeit_interest', 1, 'At maturity (early exit forfeits interest)', '4.0% p.a.', 'US Treasury bill', 'Custodian (to be appointed)', 'No fees', null, 32, false),

  ('ust-note-2y', '2-Year US Treasury Note', 'bonds', 'US government note with a fixed coupon, held to maturity.', 'USD', 'fixed', null, null, 0.039, 730, 500, 0, 'locked', 2, 'Locked until maturity', '3.9% p.a.', 'US Treasury note', 'Custodian (to be appointed)', 'No fees', null, 40, false),
  ('corp-bond-1y', 'Investment-Grade Corporate Bond Note', 'bonds', 'One-year exposure to a basket of investment-grade corporate bonds.', 'USD', 'fixed', null, null, 0.052, 365, 500, 0, 'forfeit_interest', 2, 'At maturity', '5.2% p.a.', 'Corporate bond note', 'Custodian (to be appointed)', 'No fees', null, 41, false),

  ('usd-fd-30', '30-Day Dollar Fixed Deposit', 'fixed-deposits', 'Lock your dollars for 30 days at a fixed rate.', 'USD', 'fixed', null, null, 0.035, 30, 100, 0, 'forfeit_interest', 1, 'At maturity', '3.5% p.a.', 'Term placement with partner bank', 'Partner bank (to be appointed)', 'No fees', null, 50, false),
  ('usd-fd-90', '90-Day Dollar Fixed Deposit', 'fixed-deposits', 'Lock your dollars for 90 days at a fixed rate.', 'USD', 'fixed', null, null, 0.04, 90, 100, 0, 'forfeit_interest', 1, 'At maturity', '4.0% p.a.', 'Term placement with partner bank', 'Partner bank (to be appointed)', 'No fees', null, 51, false),
  ('usd-fd-180', '180-Day Dollar Fixed Deposit', 'fixed-deposits', 'Lock your dollars for six months at a fixed rate.', 'USD', 'fixed', null, null, 0.045, 180, 100, 0, 'forfeit_interest', 1, 'At maturity', '4.5% p.a.', 'Term placement with partner bank', 'Partner bank (to be appointed)', 'No fees', null, 52, false),

  ('real-estate-income', 'Global Rental Income Notes', 'real-estate', 'Fractional exposure to income-producing residential property.', 'USD', 'fixed', null, null, 0.08, 365, 1000, 0.01, 'locked', 4, 'Locked for 12 months', '8% p.a. target', 'Asset-backed note', 'Trustee (to be appointed)', '1% entry fee', '/images/residential.jpg', 60, false)
on conflict (id) do nothing;
