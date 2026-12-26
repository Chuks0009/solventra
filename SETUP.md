# Going live: backend setup

Solventra runs on Lovable Cloud (Supabase). The code is ready. These one-time
steps connect it to your accounts. Do them in order.

## 1. Enable Lovable Cloud and apply the database

1. Open the project in Lovable and turn on **Cloud**. Lovable then provides
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the app.
2. Apply the three database migrations, in this order:
   1. `supabase/migrations/20261217110000_solventra_reset_previous_app.sql`
      removes the previous app's tables, functions, sign-up trigger, storage
      policies and scheduled jobs. It deletes that app's data (sign-in
      accounts, storage files and buckets are kept). On an empty project it
      does nothing.
   2. `supabase/migrations/20261217120000_solventra_core.sql` creates the
      tables, security rules, money functions, the private `kyc-documents`
      storage bucket and the investment catalogue.
   3. `supabase/migrations/20261226120000_solventra_usd_crypto_deposits.sql`
      switches everything to US dollars, adds admin-managed crypto deposit
      wallets, deposits that wait for admin approval, and withdrawals to
      crypto wallets.
3. Lovable deploys the edge functions in `supabase/functions/` (`trade` and
   `invest`) automatically. If the old `paystack` and `paystack-webhook`
   functions are still deployed, delete them.

## 2. Create the admin account

1. Cloud → **Users** → **Add user**: email `contact@solventra.online`, your chosen
   password, with **auto-confirm** on.
2. The database grants the admin role automatically once that email is
   confirmed. Sign in at **/admin**.
3. Do this right after step 1, so nobody else can register that email first.

To add more admins later, insert their email into the `admin_emails` table.
They receive the role when their address is confirmed.

## 3. Sign-in settings

Cloud → Users → **Auth settings**:

- **Site URL**: your live domain, for example `https://solventra.online`.
- **Redirect URLs**: add `https://<your-domain>/app` and
  `https://<your-domain>/reset-password` (plus the Lovable preview URL if you
  test there). Password reset and email confirmation links use these.
- **Google**: enable the Google provider. Lovable can manage the Google
  credentials, or you can paste your own Google OAuth client ID and secret.
- **Email confirmation**: recommended on.

## 4. Deposit wallets

In **/admin → Deposit wallets**, add a wallet address for each coin and
network you accept (for example USDT on TRC20, BTC on Bitcoin). Customers
cannot deposit until at least one wallet is switched on. Edits show on every
customer's dashboard immediately.

## 5. Smartsupp live chat

Copy your key from Smartsupp → Settings → Chat box → Chat code (the
`_smartsupp.key` value). Then either set `VITE_SMARTSUPP_KEY`, or paste it
into `SMARTSUPP_KEY` in `src/config.ts`. The key is public and safe to
commit. Update `SUPPORT_EMAIL` in the same file.

## 6. Open the investment products

Gold opens immediately, because its price follows the market. Every product
with a promised rate or a published unit price starts **closed**. In
**/admin → Investment products**, check each rate, minimum, term and wording,
then switch it on.

## How money works

- Every account is in US dollars.
- To deposit, a customer picks a coin, enters a USD amount and sends the
  coins to your wallet address. The deposit stays **pending** until an admin
  confirms the coins arrived and approves it in **/admin → Deposits &
  withdrawals**. You can correct the amount before approving, or reject it.
- Crypto and gold trade at live Gate.io prices fetched by the server, never
  by the browser, using the customer's USD balance.
- Withdrawals hold the funds immediately. An admin sends the coins to the
  customer's wallet, then clicks **Mark paid**; or clicks **Decline** to
  return the funds.
- A payment that did not come through a deposit request: open the customer
  in **/admin → Customers** and use **Manual credit (USD)**.
- Every movement is a balanced double-entry ledger posting.
  **/admin → Ledger** shows the reconciliation.

## Not live yet

- Stocks, ETFs, forex, futures and options: prices are indicative and trading
  is closed until a broker is connected.
- Automatic on-chain deposit detection: deposits are confirmed by an admin.
- Authenticator-app 2FA.
