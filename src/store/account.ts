import { create } from "zustand";
import { persist } from "zustand/middleware";
import { INSTRUMENT_MAP, FX_TO_USD, toUSD, type Instrument } from "@/data/instruments";
import { getPrice, assetPriceUSD, useMarket } from "@/store/market";
import { uid } from "@/lib/format";

/* ══════════════════════════════════════════════════════════════════
   NEXORA demo account store.

   • Balances are NEVER stored as editable numbers. They are derived from an
     append-only, double-entry ledger (every posting set sums to zero per asset).
   • All executions are SIMULATED and flagged `simulated: true`.
   • In production these operations move to server-side services (Supabase
     edge functions / backend) with authorisation, idempotency and audit.
   ══════════════════════════════════════════════════════════════════ */

export type InvestorClass = "retail" | "professional" | "accredited" | "institutional" | "corporate";
export type KycStatus = "unverified" | "pending" | "verified" | "rejected";

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  country: string;
  classification: InvestorClass;
  kycStatus: KycStatus;
  derivativesApproved: boolean;
  mfaEnabled: boolean;
  role: "investor" | "admin";
  createdAt: number;
}

export interface LedgerEntry {
  id: string;
  txId: string;
  ts: number;
  account: string; // e.g. user, user:pending, user:invest:<pid>, ext:bank, venue, fees
  asset: string; // currency, crypto symbol or instrument id
  amount: number; // signed
  memo: string;
}

export type OrderSide = "buy" | "sell";
export type OrderType = "market" | "limit" | "stop" | "stop_limit";
export type OrderStatus = "submitted" | "accepted" | "triggered" | "partially_filled" | "filled" | "cancelled" | "rejected";

export interface Order {
  id: string;
  instrumentId: string;
  side: OrderSide;
  type: OrderType;
  qty: number;
  limitPrice?: number;
  stopPrice?: number;
  tif: "GTC" | "IOC" | "FOK" | "DAY";
  status: OrderStatus;
  filledQty: number;
  avgFillPrice: number;
  fee: number;
  feeCurrency: string;
  reason?: string;
  createdAt: number;
  updatedAt: number;
  events: { status: OrderStatus; ts: number; note?: string }[];
  simulated: true;
}

export interface Position {
  qty: number; // signed for margin products
  avgPrice: number;
  realized: number; // in quote currency
}

export type TxStatus = "pending" | "processing" | "completed" | "failed" | "rejected" | "reversed" | "under_review";
export type TxType = "deposit" | "withdrawal" | "transfer" | "conversion" | "trade" | "subscription" | "redemption" | "income";

export interface Transaction {
  id: string;
  ts: number;
  type: TxType;
  amount: number;
  currency: string;
  source: string;
  destination: string;
  fee: number;
  status: TxStatus;
  providerRef: string;
  network?: string;
  address?: string;
  note?: string;
  approvals?: { by: string; role: string; ts: number }[];
  checks?: string[];
  simulated: true;
}

export interface OptionLeg {
  type: "call" | "put";
  side: OrderSide;
  strike: number;
  expiry: string;
  qty: number; // contracts (x100)
  premium: number; // per share
}

export interface OptionStrategy {
  id: string;
  underlying: string;
  name: string;
  legs: OptionLeg[];
  netPremium: number; // + debit paid, - credit received (USD, total)
  ts: number;
  status: "filled" | "closed";
  simulated: true;
}

export interface Notification {
  id: string;
  ts: number;
  category: "security" | "trade" | "funding" | "alert" | "account" | "regulatory" | "income";
  title: string;
  body: string;
  read: boolean;
  link?: string;
}

export interface PriceAlert {
  id: string;
  instrumentId: string;
  condition: "above" | "below";
  price: number;
  active: boolean;
  createdAt: number;
}

export interface Subscription {
  id: string;
  productId: string;
  amount: number;
  currency: string;
  ts: number;
  status: "active" | "redeemed" | "pending";
}

export interface Ticket {
  id: string;
  subject: string;
  category: string;
  status: "open" | "in_progress" | "resolved";
  messages: { from: "client" | "support"; body: string; ts: number }[];
  createdAt: number;
}

export interface AllowlistAddress {
  id: string;
  label: string;
  asset: string;
  network: string;
  address: string;
  createdAt: number;
  activeFrom: number; // 24h cooling-off
}

export interface AuditEvent {
  id: string;
  ts: number;
  actor: string;
  action: string;
  detail: string;
}

export interface Session {
  id: string;
  device: string;
  location: string;
  ip: string;
  lastActive: number;
  current: boolean;
}

interface Settings {
  theme: "dark" | "light";
  baseCurrency: string;
  language: string;
  notifyEmail: boolean;
  notifySms: boolean;
  notifyPush: boolean;
  marketingEmails: boolean;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

interface AccountState {
  user: User | null;
  ledger: LedgerEntry[];
  positions: Record<string, Position>;
  orders: Order[];
  transactions: Transaction[];
  notifications: Notification[];
  alerts: PriceAlert[];
  watchlist: string[];
  subscriptions: Subscription[];
  tickets: Ticket[];
  allowlist: AllowlistAddress[];
  audit: AuditEvent[];
  sessions: Session[];
  settings: Settings;
  optionStrategies: OptionStrategy[];

  register: (u: Omit<User, "id" | "createdAt" | "kycStatus" | "derivativesApproved" | "mfaEnabled" | "role">) => void;
  login: (email: string, asAdmin?: boolean) => ActionResult;
  logout: () => void;
  updateUser: (patch: Partial<User>) => void;
  submitKyc: () => void;
  setKyc: (status: KycStatus, actor: string) => void;
  completeAppropriateness: (passed: boolean) => void;

  placeOrder: (o: { instrumentId: string; side: OrderSide; type: OrderType; qty: number; limitPrice?: number; stopPrice?: number; tif?: Order["tif"] }) => ActionResult;
  cancelOrder: (id: string) => void;
  placeOptionStrategy: (underlying: string, name: string, legs: OptionLeg[]) => ActionResult;
  matchOrders: () => void;

  deposit: (currency: string, amount: number, method: string, network?: string) => ActionResult;
  withdraw: (currency: string, amount: number, destination: string, network?: string) => ActionResult;
  approveWithdrawal: (txId: string, by: string, role: string) => void;
  rejectWithdrawal: (txId: string, by: string) => void;
  convert: (from: string, to: string, amount: number) => ActionResult;
  subscribe: (productId: string, amount: number, currency: string, productName: string) => ActionResult;
  redeem: (subId: string) => ActionResult;

  toggleWatch: (id: string) => void;
  addAlert: (a: Omit<PriceAlert, "id" | "createdAt" | "active">) => void;
  removeAlert: (id: string) => void;
  markRead: (id?: string) => void;
  addTicket: (subject: string, category: string, body: string) => void;
  replyTicket: (id: string, body: string) => void;
  addAllowlist: (a: Omit<AllowlistAddress, "id" | "createdAt" | "activeFrom">) => void;
  removeAllowlist: (id: string) => void;
  revokeSession: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  log: (action: string, detail: string, actor?: string) => void;
  resetDemo: () => void;
}

/* ── helpers ─────────────────────────────────────────────── */

export const CASH_SETTLED = new Set(["crypto", "stock", "etf", "commodity", "bond"]);
export const isMarginProduct = (i: Instrument) => i.assetClass === "forex" || i.assetClass === "future";

/** Ledger asset key for a cash-settled instrument */
export const assetKeyFor = (i: Instrument) => (i.assetClass === "crypto" ? i.symbol : i.id);

export function feeFor(i: Instrument, notional: number, qty: number) {
  switch (i.assetClass) {
    case "crypto":
      return notional * 0.001;
    case "stock":
    case "etf":
      return Math.max(notional * 0.0005, 1);
    case "bond":
      return notional * 0.001;
    case "commodity":
      return notional * 0.0015;
    case "forex":
      return notional * 0.00002;
    case "future":
      return Math.abs(qty) * 2.25;
  }
}

export const multiplierOf = (i: Instrument) => Number(i.meta?.Multiplier ?? 1);

export function marginRequirement(i: Instrument, qty: number, price: number) {
  if (i.assetClass === "future") {
    const im = Number(String(i.meta?.["Initial margin"] ?? "0").replace(/[^0-9.]/g, ""));
    return Math.abs(qty) * im;
  }
  if (i.assetClass === "forex") {
    const notionalUSD = Math.abs(qty) * price * (FX_TO_USD[i.quote] ?? 1);
    return notionalUSD / 30; // retail leverage cap 1:30
  }
  return 0;
}

/** USD value of a ledger asset quantity */
export function valueUSD(asset: string, qty: number) {
  if (FX_TO_USD[asset] !== undefined) return toUSD(qty, asset);
  const inst = INSTRUMENT_MAP[asset];
  if (inst) return qty * getPrice(inst.id) * (FX_TO_USD[inst.quote] ?? 1);
  return qty * assetPriceUSD(asset);
}

function post(txId: string, memo: string, legs: [string, string, number][]): LedgerEntry[] {
  // Double-entry guard: per-asset postings must net to zero.
  const net: Record<string, number> = {};
  legs.forEach(([, asset, amt]) => (net[asset] = (net[asset] ?? 0) + amt));
  for (const [asset, sum] of Object.entries(net)) {
    if (Math.abs(sum) > 1e-8) throw new Error(`Unbalanced ledger posting for ${asset}: ${sum}`);
  }
  const ts = Date.now();
  return legs.map(([account, asset, amount]) => ({ id: uid("LE"), txId, ts, account, asset, amount, memo }));
}

/** Derive balances for an account prefix from the ledger */
export function balancesOf(ledger: LedgerEntry[], account = "user") {
  const out: Record<string, number> = {};
  for (const e of ledger) {
    if (e.account !== account) continue;
    out[e.asset] = (out[e.asset] ?? 0) + e.amount;
  }
  for (const k of Object.keys(out)) if (Math.abs(out[k]) < 1e-10) delete out[k];
  return out;
}

const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  baseCurrency: "USD",
  language: "English",
  notifyEmail: true,
  notifySms: false,
  notifyPush: true,
  marketingEmails: false,
};

const fresh = () => ({
  user: null as User | null,
  ledger: [] as LedgerEntry[],
  positions: {} as Record<string, Position>,
  orders: [] as Order[],
  transactions: [] as Transaction[],
  notifications: [] as Notification[],
  alerts: [] as PriceAlert[],
  watchlist: ["BTC-USD", "ETH-USD", "NVDA.NASDAQ", "EURUSD.FX", "XAU.CMD"],
  subscriptions: [] as Subscription[],
  tickets: [] as Ticket[],
  allowlist: [] as AllowlistAddress[],
  audit: [] as AuditEvent[],
  sessions: [] as Session[],
  settings: DEFAULT_SETTINGS,
  optionStrategies: [] as OptionStrategy[],
});

/** Seed a demo portfolio so every screen has realistic (simulated) data */
function seedPortfolio(): Pick<AccountState, "ledger" | "positions" | "transactions" | "notifications" | "orders" | "subscriptions"> {
  const ledger: LedgerEntry[] = [];
  const transactions: Transaction[] = [];
  const positions: Record<string, Position> = {};
  const orders: Order[] = [];
  const day = 86_400_000;
  const now = Date.now();

  const deposits: [string, number][] = [
    ["USD", 185_000],
    ["EUR", 12_000],
    ["GBP", 8_500],
    ["NGN", 4_500_000],
  ];
  deposits.forEach(([ccy, amt], k) => {
    const txId = uid("TX");
    const ts = now - (180 - k) * day;
    post(txId, `Deposit ${ccy}`, [["ext:bank", ccy, -amt], ["user", ccy, amt]]).forEach((e) => ledger.push({ ...e, ts }));
    transactions.push({
      id: txId, ts, type: "deposit", amount: amt, currency: ccy, source: "Bank transfer (demo)", destination: `${ccy} account`,
      fee: 0, status: "completed", providerRef: uid("PRV"), simulated: true, checks: ["AML screening: clear", "Name match: passed"],
    });
  });

  const buys: [string, number, number, number][] = [
    // instrumentId, qty, entry price multiplier, days ago
    ["BTC-USD", 0.42, 0.78, 160],
    ["ETH-USD", 3.14326, 0.86, 150],
    ["SOL-USD", 52.236, 0.74, 120],
    ["ADA-USD", 5752.452, 1.06, 110],
    ["LTC-USD", 42.6734, 0.92, 95],
    ["USDC-USD", 2500, 1, 80],
    ["NVDA.NASDAQ", 60, 0.71, 170],
    ["AAPL.NASDAQ", 25, 0.9, 140],
    ["MSFT.NASDAQ", 12, 0.94, 130],
    ["SPY.ETF", 18, 0.91, 175],
    ["GLD.ETF", 20, 0.88, 100],
    ["XAU.CMD", 2, 0.86, 90],
    ["UST10Y.BOND", 150, 1.01, 60],
    ["ASML.Euronext", 4, 1.04, 70],
    ["DANGCEM.NGX", 1200, 0.82, 65],
  ];
  for (const [id, qty, mult, ago] of buys) {
    const inst = INSTRUMENT_MAP[id];
    const px = inst.price * mult;
    const notional = qty * px;
    const fee = feeFor(inst, notional, qty);
    const ccy = inst.quote;
    const txId = uid("OR");
    const ts = now - ago * day;
    const key = assetKeyFor(inst);
    post(txId, `Buy ${qty} ${inst.symbol}`, [
      ["user", ccy, -notional],
      ["venue", ccy, notional],
      ["venue", key, -qty],
      ["user", key, qty],
      ["user", ccy, -fee],
      ["fees", ccy, fee],
    ]).forEach((e) => ledger.push({ ...e, ts }));
    positions[id] = { qty, avgPrice: px, realized: 0 };
    orders.push({
      id: txId, instrumentId: id, side: "buy", type: "market", qty, tif: "GTC", status: "filled", filledQty: qty, avgFillPrice: px,
      fee, feeCurrency: ccy, createdAt: ts, updatedAt: ts, simulated: true,
      events: [{ status: "submitted", ts }, { status: "accepted", ts: ts + 40 }, { status: "filled", ts: ts + 120 }],
    });
  }

  const notifications: Notification[] = [
    { id: uid("N"), ts: now - 3 * 60_000, category: "security", title: "New sign-in", body: "Signed in from Chrome on Windows · Lagos, NG.", read: false, link: "/app/security" },
    { id: uid("N"), ts: now - 2 * 3_600_000, category: "trade", title: "Order filled", body: "Buy 60 NVDA filled (simulated).", read: false, link: "/app/reports" },
    { id: uid("N"), ts: now - 9 * 3_600_000, category: "income", title: "Dividend received", body: "AAPL dividend $6.25 credited (simulated).", read: false, link: "/app/portfolio" },
    { id: uid("N"), ts: now - 26 * 3_600_000, category: "regulatory", title: "Updated risk disclosure", body: "Please review the updated derivatives risk disclosure.", read: true, link: "/disclosures" },
    { id: uid("N"), ts: now - 50 * 3_600_000, category: "funding", title: "Deposit completed", body: "USD 185,000.00 credited to your USD account.", read: true, link: "/app/accounts" },
  ];

  return { ledger, positions, transactions, notifications, orders, subscriptions: [] };
}

function defaultSessions(): Session[] {
  const now = Date.now();
  return [
    { id: uid("S"), device: "Chrome · Windows 11", location: "Lagos, NG", ip: "102.89.xx.xx", lastActive: now, current: true },
    { id: uid("S"), device: "NEXORA iOS · iPhone 16", location: "Lagos, NG", ip: "105.112.xx.xx", lastActive: now - 5 * 3_600_000, current: false },
    { id: uid("S"), device: "Safari · macOS", location: "London, UK", ip: "81.2.xx.xx", lastActive: now - 6 * 86_400_000, current: false },
  ];
}

function notify(n: Omit<Notification, "id" | "ts" | "read">): Notification {
  return { ...n, id: uid("N"), ts: Date.now(), read: false };
}

const REVIEW_THRESHOLD_USD = 10_000;

/* ── store ──────────────────────────────────────────────── */

export const useAccount = create<AccountState>()(
  persist(
    (set, get) => {
      const audit = (action: string, detail: string, actor?: string) =>
        set((s) => ({ audit: [{ id: uid("AU"), ts: Date.now(), actor: actor ?? s.user?.email ?? "system", action, detail }, ...s.audit].slice(0, 500) }));

      /** Execute a fill: ledger postings + position update */
      const executeFill = (o: Order, price: number): ActionResult => {
        const s = get();
        const inst = INSTRUMENT_MAP[o.instrumentId];
        const ccy = inst.quote;
        const qty = o.qty;
        const notional = qty * price * (isMarginProduct(inst) ? multiplierOf(inst) : 1);
        const fee = feeFor(inst, notional, qty);
        const bal = balancesOf(s.ledger);
        const pos = s.positions[o.instrumentId] ?? { qty: 0, avgPrice: 0, realized: 0 };
        let legs: [string, string, number][] = [];
        let newPos: Position;

        if (!isMarginProduct(inst)) {
          const key = assetKeyFor(inst);
          if (o.side === "buy") {
            if ((bal[ccy] ?? 0) < notional + fee) return { ok: false, error: `Insufficient ${ccy} balance. Convert or deposit ${ccy} first.` };
            legs = [["user", ccy, -notional], ["venue", ccy, notional], ["venue", key, -qty], ["user", key, qty]];
            const nq = pos.qty + qty;
            newPos = { qty: nq, avgPrice: (pos.qty * pos.avgPrice + qty * price) / nq, realized: pos.realized };
          } else {
            if ((bal[key] ?? 0) < qty - 1e-9) return { ok: false, error: `Insufficient ${inst.symbol} holdings.` };
            legs = [["user", key, -qty], ["venue", key, qty], ["venue", ccy, -notional], ["user", ccy, notional]];
            newPos = { qty: pos.qty - qty, avgPrice: pos.avgPrice, realized: pos.realized + (price - pos.avgPrice) * qty };
          }
          if ((bal[ccy] ?? 0) + (o.side === "sell" ? notional : 0) < fee) return { ok: false, error: `Insufficient ${ccy} to cover fees.` };
          legs.push(["user", ccy, -fee], ["fees", ccy, fee]);
        } else {
          // Margin product: no notional exchange. Realised P&L settles to USD cash.
          const signed = o.side === "buy" ? qty : -qty;
          const mult = multiplierOf(inst);
          const fx = FX_TO_USD[ccy] ?? 1;
          const feeUSD = fee * fx;
          let realizedQuote = 0;
          let nq = pos.qty + signed;
          let avg = pos.avgPrice;
          if (pos.qty !== 0 && Math.sign(pos.qty) !== Math.sign(signed)) {
            const closing = Math.min(Math.abs(signed), Math.abs(pos.qty));
            realizedQuote = (price - pos.avgPrice) * closing * Math.sign(pos.qty) * mult;
            if (Math.abs(signed) > Math.abs(pos.qty)) avg = price;
          } else {
            avg = nq === 0 ? 0 : (Math.abs(pos.qty) * pos.avgPrice + Math.abs(signed) * price) / Math.abs(nq);
          }
          if (Math.abs(nq) < 1e-9) nq = 0;
          // Margin check for increased exposure
          const used = marginUsed(s.positions, o.instrumentId);
          const need = marginRequirement(inst, nq, price);
          if (Math.abs(nq) > Math.abs(pos.qty) && (bal.USD ?? 0) - used < need + feeUSD)
            return { ok: false, error: `Insufficient margin. Requires ${need.toFixed(2)} USD available.` };
          const pnlUSD = realizedQuote * fx;
          if (Math.abs(pnlUSD) > 1e-9) legs.push(["venue:pnl", "USD", -pnlUSD], ["user", "USD", pnlUSD]);
          legs.push(["user", "USD", -feeUSD], ["fees", "USD", feeUSD]);
          newPos = { qty: nq, avgPrice: nq === 0 ? 0 : avg, realized: pos.realized + realizedQuote };
        }

        const entries = post(o.id, `${o.side.toUpperCase()} ${qty} ${inst.symbol} @ ${price}`, legs);
        const now = Date.now();
        set((st) => ({
          ledger: [...st.ledger, ...entries],
          positions: { ...st.positions, [o.instrumentId]: newPos },
          orders: st.orders.map((x) =>
            x.id === o.id
              ? { ...x, status: "filled", filledQty: qty, avgFillPrice: price, fee, feeCurrency: isMarginProduct(inst) ? ccy : ccy, updatedAt: now, events: [...x.events, { status: "filled", ts: now, note: "Simulated execution" }] }
              : x,
          ),
          notifications: [
            notify({ category: "trade", title: "Order filled (simulated)", body: `${o.side === "buy" ? "Bought" : "Sold"} ${qty} ${inst.symbol} at ${price.toFixed(inst.decimals)} ${ccy}.`, link: "/app/reports" }),
            ...st.notifications,
          ],
        }));
        audit("order.filled", `${o.id} ${o.side} ${qty} ${inst.symbol} @ ${price}`);
        return { ok: true, id: o.id };
      };

      return {
        ...fresh(),

        register: (u) => {
          const seed = seedPortfolio();
          const user: User = { ...u, id: uid("U"), createdAt: Date.now(), kycStatus: "unverified", derivativesApproved: false, mfaEnabled: false, role: "investor" };
          set({ ...fresh(), ...seed, user, sessions: defaultSessions(), settings: get().settings });
          audit("auth.register", `Account created for ${u.email}`, u.email);
        },

        login: (email, asAdmin) => {
          const existing = get().user;
          if (existing && existing.email.toLowerCase() === email.toLowerCase()) {
            set({ user: { ...existing, role: asAdmin ? "admin" : existing.role } });
            audit("auth.login", "Signed in", email);
            return { ok: true };
          }
          const seed = seedPortfolio();
          const name = email.split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
          const user: User = {
            id: uid("U"), name: asAdmin ? "Operations Admin" : name || "Demo Investor", email, country: "Nigeria",
            classification: "retail", kycStatus: "verified", derivativesApproved: false, mfaEnabled: true,
            role: asAdmin ? "admin" : "investor", createdAt: Date.now() - 200 * 86_400_000,
          };
          set({ ...fresh(), ...seed, user, sessions: defaultSessions(), settings: get().settings });
          audit("auth.login", "Signed in (new demo session)", email);
          return { ok: true };
        },

        logout: () => {
          audit("auth.logout", "Signed out");
          set({ user: null });
        },

        updateUser: (patch) => {
          set((s) => ({ user: s.user ? { ...s.user, ...patch } : s.user }));
          audit("profile.update", Object.keys(patch).join(", "));
        },

        submitKyc: () => {
          set((s) => ({
            user: s.user ? { ...s.user, kycStatus: "pending" } : s.user,
            notifications: [notify({ category: "account", title: "Verification submitted", body: "Your documents are under review (demo).", link: "/app/settings" }), ...s.notifications],
          }));
          audit("kyc.submitted", "Identity documents submitted for review");
        },

        setKyc: (status, actor) => {
          set((s) => ({
            user: s.user ? { ...s.user, kycStatus: status } : s.user,
            notifications: [notify({ category: "account", title: `Verification ${status}`, body: `Your KYC status changed to ${status}.`, link: "/app/settings" }), ...s.notifications],
          }));
          audit("kyc.decision", `KYC set to ${status}`, actor);
        },

        completeAppropriateness: (passed) => {
          set((s) => ({ user: s.user ? { ...s.user, derivativesApproved: passed } : s.user }));
          audit("compliance.appropriateness", passed ? "Derivatives appropriateness: passed" : "Derivatives appropriateness: not passed");
        },

        placeOrder: (input) => {
          const s = get();
          const inst = INSTRUMENT_MAP[input.instrumentId];
          if (!s.user) return { ok: false, error: "Please sign in." };
          if (!inst) return { ok: false, error: "Unknown instrument." };
          if (!(input.qty > 0)) return { ok: false, error: "Enter a quantity greater than zero." };
          if (s.user.kycStatus !== "verified") return { ok: false, error: "Complete identity verification before trading." };
          if (isMarginProduct(inst) && !s.user.derivativesApproved && s.user.classification === "retail")
            return { ok: false, error: "Leveraged products require a passed appropriateness assessment (Security → Trading permissions)." };
          if ((input.type === "limit" || input.type === "stop_limit") && !(input.limitPrice! > 0)) return { ok: false, error: "Enter a valid limit price." };
          if ((input.type === "stop" || input.type === "stop_limit") && !(input.stopPrice! > 0)) return { ok: false, error: "Enter a valid stop price." };

          const now = Date.now();
          const order: Order = {
            id: uid("OR"), instrumentId: inst.id, side: input.side, type: input.type, qty: input.qty, limitPrice: input.limitPrice,
            stopPrice: input.stopPrice, tif: input.tif ?? "GTC", status: "accepted", filledQty: 0, avgFillPrice: 0, fee: 0,
            feeCurrency: inst.quote, createdAt: now, updatedAt: now, simulated: true,
            events: [{ status: "submitted", ts: now }, { status: "accepted", ts: now + 1, note: "Risk checks passed" }],
          };
          set((st) => ({ orders: [order, ...st.orders] }));
          audit("order.submitted", `${order.id} ${order.side} ${order.qty} ${inst.symbol} ${order.type}`);

          if (input.type === "market") {
            const px = getPrice(inst.id);
            const slip = 1 + (input.side === "buy" ? 1 : -1) * 0.0002;
            const r = executeFill(order, px * slip);
            if (!r.ok) {
              set((st) => ({
                orders: st.orders.map((x) => (x.id === order.id ? { ...x, status: "rejected", reason: r.error, updatedAt: Date.now(), events: [...x.events, { status: "rejected", ts: Date.now(), note: r.error }] } : x)),
                notifications: [notify({ category: "trade", title: "Order rejected", body: r.error!, link: "/app/reports" }), ...st.notifications],
              }));
              return r;
            }
            return { ok: true, id: order.id };
          }
          get().matchOrders();
          return { ok: true, id: order.id };
        },

        placeOptionStrategy: (underlying, name, legs) => {
          const s = get();
          if (!s.user) return { ok: false, error: "Please sign in." };
          if (s.user.kycStatus !== "verified") return { ok: false, error: "Complete identity verification first." };
          if (!s.user.derivativesApproved && s.user.classification === "retail")
            return { ok: false, error: "Options require a passed appropriateness assessment (Security → Trading permissions)." };
          if (!legs.length) return { ok: false, error: "Add at least one leg." };
          const net = legs.reduce((a, l) => a + (l.side === "buy" ? 1 : -1) * l.premium * l.qty * 100, 0);
          const contracts = legs.reduce((a, l) => a + l.qty, 0);
          const fee = contracts * 0.65;
          const bal = balancesOf(s.ledger);
          if ((bal.USD ?? 0) < Math.max(net, 0) + fee) return { ok: false, error: "Insufficient USD for premium and fees." };
          const id = uid("OP");
          const legsPost: [string, string, number][] = [["user", "USD", -net], ["venue:options", "USD", net], ["user", "USD", -fee], ["fees", "USD", fee]];
          const entries = post(id, `Options ${name} on ${underlying}`, legsPost);
          set((st) => ({
            ledger: [...st.ledger, ...entries],
            optionStrategies: [{ id, underlying, name, legs, netPremium: net, ts: Date.now(), status: "filled", simulated: true }, ...st.optionStrategies],
            notifications: [notify({ category: "trade", title: "Options order filled (simulated)", body: `${name} on ${underlying}: ${net >= 0 ? "debit" : "credit"} ${Math.abs(net).toFixed(2)} USD.`, link: "/app/options" }), ...st.notifications],
          }));
          audit("options.strategy", `${id} ${name} ${underlying} legs=${legs.length}`);
          return { ok: true, id };
        },

        cancelOrder: (id) => {
          set((s) => ({
            orders: s.orders.map((o) =>
              o.id === id && (o.status === "accepted" || o.status === "triggered")
                ? { ...o, status: "cancelled", updatedAt: Date.now(), events: [...o.events, { status: "cancelled", ts: Date.now(), note: "Cancelled by client" }] }
                : o,
            ),
          }));
          audit("order.cancelled", id);
        },

        matchOrders: () => {
          const open = get().orders.filter((o) => o.status === "accepted" || o.status === "triggered");
          if (!open.length) return;
          const quotes = useMarket.getState().quotes;
          for (const o of open) {
            const px = quotes[o.instrumentId]?.price;
            if (!px) continue;
            let trigger = o.status === "triggered";
            if ((o.type === "stop" || o.type === "stop_limit") && !trigger) {
              const hit = o.side === "buy" ? px >= o.stopPrice! : px <= o.stopPrice!;
              if (!hit) continue;
              trigger = true;
              set((s) => ({ orders: s.orders.map((x) => (x.id === o.id ? { ...x, status: "triggered", events: [...x.events, { status: "triggered", ts: Date.now() }] } : x)) }));
              if (o.type === "stop") {
                const r = executeFill(o, px);
                if (!r.ok) set((s) => ({ orders: s.orders.map((x) => (x.id === o.id ? { ...x, status: "rejected", reason: r.error, events: [...x.events, { status: "rejected", ts: Date.now(), note: r.error }] } : x)) }));
                continue;
              }
            }
            if (o.type === "limit" || (o.type === "stop_limit" && trigger)) {
              const fillable = o.side === "buy" ? px <= o.limitPrice! : px >= o.limitPrice!;
              if (fillable) {
                const r = executeFill(o, o.limitPrice!);
                if (!r.ok) set((s) => ({ orders: s.orders.map((x) => (x.id === o.id ? { ...x, status: "rejected", reason: r.error, events: [...x.events, { status: "rejected", ts: Date.now(), note: r.error }] } : x)) }));
              }
            }
          }
          // price alerts
          const alerts = get().alerts.filter((a) => a.active);
          for (const a of alerts) {
            const px = quotes[a.instrumentId]?.price;
            if (!px) continue;
            if ((a.condition === "above" && px >= a.price) || (a.condition === "below" && px <= a.price)) {
              const inst = INSTRUMENT_MAP[a.instrumentId];
              set((s) => ({
                alerts: s.alerts.map((x) => (x.id === a.id ? { ...x, active: false } : x)),
                notifications: [notify({ category: "alert", title: `Price alert: ${inst.symbol}`, body: `${inst.symbol} is ${a.condition} ${a.price}.`, link: `/app/markets/${encodeURIComponent(inst.id)}` }), ...s.notifications],
              }));
            }
          }
        },

        deposit: (currency, amount, method, network) => {
          if (!(amount > 0)) return { ok: false, error: "Enter an amount greater than zero." };
          if (get().user?.kycStatus !== "verified") return { ok: false, error: "Complete verification before funding." };
          const txId = uid("TX");
          const tx: Transaction = {
            id: txId, ts: Date.now(), type: "deposit", amount, currency, source: method, destination: `${currency} ${network ? "wallet" : "account"}`,
            fee: 0, status: "processing", providerRef: uid("PRV"), network, simulated: true, checks: ["AML screening: queued"],
          };
          set((s) => ({ transactions: [tx, ...s.transactions] }));
          audit("funding.deposit.initiated", `${amount} ${currency} via ${method}`);
          setTimeout(() => {
            const ext = network ? "ext:chain" : "ext:bank";
            const entries = post(txId, `Deposit ${currency}`, [[ext, currency, -amount], ["user", currency, amount]]);
            set((s) => ({
              ledger: [...s.ledger, ...entries],
              transactions: s.transactions.map((t) => (t.id === txId ? { ...t, status: "completed", checks: ["AML screening: clear", network ? "Chain confirmations: 12/12" : "Name match: passed"] } : t)),
              notifications: [notify({ category: "funding", title: "Deposit received (simulated)", body: `${amount.toLocaleString()} ${currency} credited.`, link: network ? `/app/wallets/${currency}` : "/app/accounts" }), ...s.notifications],
            }));
          }, 3500);
          return { ok: true, id: txId };
        },

        withdraw: (currency, amount, destination, network) => {
          const s = get();
          if (!(amount > 0)) return { ok: false, error: "Enter an amount greater than zero." };
          if (!destination.trim()) return { ok: false, error: "Choose a destination." };
          const bal = balancesOf(s.ledger);
          const fee = network ? (currency === "BTC" ? 0.0001 : currency === "ETH" ? 0.0012 : 0) : currency === "USD" ? 15 : 0;
          if ((bal[currency] ?? 0) < amount + fee) return { ok: false, error: `Insufficient ${currency} balance (incl. ${fee} fee).` };
          const usd = valueUSD(currency, amount);
          const review = usd >= REVIEW_THRESHOLD_USD;
          const txId = uid("TX");
          const legs: [string, string, number][] = [["user", currency, -amount], ["user:pending", currency, amount]];
          if (fee) legs.push(["user", currency, -fee], ["fees", currency, fee]);
          const entries = post(txId, `Withdrawal hold ${currency}`, legs);
          const tx: Transaction = {
            id: txId, ts: Date.now(), type: "withdrawal", amount, currency, source: `${currency} ${network ? "wallet" : "account"}`, destination,
            fee, status: review ? "under_review" : "processing", providerRef: uid("PRV"), network, address: network ? destination : undefined,
            simulated: true, approvals: [], checks: ["Allowlist check: passed", "Sanctions screening: clear", review ? "Dual approval required (≥ $10,000)" : "Auto-approved"],
          };
          set((st) => ({
            ledger: [...st.ledger, ...entries],
            transactions: [tx, ...st.transactions],
            notifications: [notify({ category: "funding", title: "Withdrawal initiated", body: `${amount} ${currency} to ${destination.slice(0, 18)}… ${review ? "is under review" : "is processing"}.`, link: "/app/reports" }), ...st.notifications],
          }));
          audit("funding.withdrawal.initiated", `${txId} ${amount} ${currency} → ${destination}`);
          if (!review) setTimeout(() => get().approveWithdrawal(txId, "auto", "system"), 4000);
          return { ok: true, id: txId };
        },

        approveWithdrawal: (txId, by, role) => {
          const tx = get().transactions.find((t) => t.id === txId);
          if (!tx || (tx.status !== "under_review" && tx.status !== "processing")) return;
          const approvals = [...(tx.approvals ?? [])];
          if (role !== "system") {
            if (approvals.some((a) => a.role === role || a.by === by)) return; // four-eyes: distinct approvers
            approvals.push({ by, role, ts: Date.now() });
          }
          const done = role === "system" || approvals.length >= 2;
          if (!done) {
            set((s) => ({ transactions: s.transactions.map((t) => (t.id === txId ? { ...t, approvals } : t)) }));
            audit("withdrawal.approval", `${txId} approved by ${by} (${role}) — awaiting second approver`, by);
            return;
          }
          const ext = tx.network ? "ext:chain" : "ext:bank";
          const entries = post(txId, `Withdrawal settle ${tx.currency}`, [["user:pending", tx.currency, -tx.amount], [ext, tx.currency, tx.amount]]);
          set((s) => ({
            ledger: [...s.ledger, ...entries],
            transactions: s.transactions.map((t) => (t.id === txId ? { ...t, approvals, status: "completed" } : t)),
            notifications: [notify({ category: "funding", title: "Withdrawal completed (simulated)", body: `${tx.amount} ${tx.currency} sent.`, link: "/app/reports" }), ...s.notifications],
          }));
          audit("withdrawal.completed", txId, by);
        },

        rejectWithdrawal: (txId, by) => {
          const tx = get().transactions.find((t) => t.id === txId);
          if (!tx || tx.status !== "under_review") return;
          const legs: [string, string, number][] = [["user:pending", tx.currency, -tx.amount], ["user", tx.currency, tx.amount]];
          if (tx.fee) legs.push(["fees", tx.currency, -tx.fee], ["user", tx.currency, tx.fee]);
          const entries = post(txId, `Withdrawal reversal ${tx.currency}`, legs);
          set((s) => ({
            ledger: [...s.ledger, ...entries],
            transactions: s.transactions.map((t) => (t.id === txId ? { ...t, status: "rejected" } : t)),
            notifications: [notify({ category: "funding", title: "Withdrawal rejected", body: `${tx.amount} ${tx.currency} returned to your balance.`, link: "/app/reports" }), ...s.notifications],
          }));
          audit("withdrawal.rejected", txId, by);
        },

        convert: (from, to, amount) => {
          if (from === to) return { ok: false, error: "Choose two different currencies." };
          if (!(amount > 0)) return { ok: false, error: "Enter an amount greater than zero." };
          const bal = balancesOf(get().ledger);
          if ((bal[from] ?? 0) < amount) return { ok: false, error: `Insufficient ${from} balance.` };
          const usd = valueUSD(from, amount);
          const spread = 0.003;
          const fee = amount * spread;
          const unitUSDTo = valueUSD(to, 1);
          if (!unitUSDTo) return { ok: false, error: "Rate unavailable." };
          const out = (usd * (1 - spread)) / unitUSDTo;
          const txId = uid("CV");
          const entries = post(txId, `Convert ${from}→${to}`, [
            ["user", from, -(amount - fee)], ["venue:fx", from, amount - fee],
            ["user", from, -fee], ["fees", from, fee],
            ["venue:fx", to, -out], ["user", to, out],
          ]);
          set((s) => ({
            ledger: [...s.ledger, ...entries],
            transactions: [{ id: txId, ts: Date.now(), type: "conversion", amount, currency: from, source: `${from} balance`, destination: `${out.toFixed(6)} ${to}`, fee, status: "completed", providerRef: uid("PRV"), simulated: true }, ...s.transactions],
          }));
          audit("fx.conversion", `${amount} ${from} → ${out} ${to}`);
          return { ok: true, id: txId };
        },

        subscribe: (productId, amount, currency, productName) => {
          if (!(amount > 0)) return { ok: false, error: "Enter an amount greater than zero." };
          if (get().user?.kycStatus !== "verified") return { ok: false, error: "Complete verification first." };
          const bal = balancesOf(get().ledger);
          if ((bal[currency] ?? 0) < amount) return { ok: false, error: `Insufficient ${currency} balance.` };
          const id = uid("SB");
          const entries = post(id, `Subscribe ${productName}`, [["user", currency, -amount], [`user:invest:${productId}`, currency, amount]]);
          set((s) => ({
            ledger: [...s.ledger, ...entries],
            subscriptions: [{ id, productId, amount, currency, ts: Date.now(), status: "active" }, ...s.subscriptions],
            transactions: [{ id, ts: Date.now(), type: "subscription", amount, currency, source: `${currency} balance`, destination: productName, fee: 0, status: "completed", providerRef: uid("PRV"), simulated: true }, ...s.transactions],
            notifications: [notify({ category: "account", title: "Subscription confirmed (simulated)", body: `${amount.toLocaleString()} ${currency} allocated to ${productName}.`, link: "/app/invest" }), ...s.notifications],
          }));
          audit("invest.subscribe", `${productName} ${amount} ${currency}`);
          return { ok: true, id };
        },

        redeem: (subId) => {
          const sub = get().subscriptions.find((x) => x.id === subId);
          if (!sub || sub.status !== "active") return { ok: false, error: "Not redeemable." };
          const entries = post(subId + "-R", "Redemption", [[`user:invest:${sub.productId}`, sub.currency, -sub.amount], ["user", sub.currency, sub.amount]]);
          set((s) => ({
            ledger: [...s.ledger, ...entries],
            subscriptions: s.subscriptions.map((x) => (x.id === subId ? { ...x, status: "redeemed" } : x)),
            transactions: [{ id: subId + "-R", ts: Date.now(), type: "redemption", amount: sub.amount, currency: sub.currency, source: sub.productId, destination: `${sub.currency} balance`, fee: 0, status: "completed", providerRef: uid("PRV"), simulated: true }, ...s.transactions],
          }));
          audit("invest.redeem", subId);
          return { ok: true };
        },

        toggleWatch: (id) => set((s) => ({ watchlist: s.watchlist.includes(id) ? s.watchlist.filter((x) => x !== id) : [...s.watchlist, id] })),
        addAlert: (a) => set((s) => ({ alerts: [{ ...a, id: uid("AL"), createdAt: Date.now(), active: true }, ...s.alerts] })),
        removeAlert: (id) => set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) })),
        markRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (!id || n.id === id ? { ...n, read: true } : n)) })),

        addTicket: (subject, category, body) => {
          const now = Date.now();
          set((s) => ({
            tickets: [
              { id: uid("TK"), subject, category, status: "open", createdAt: now, messages: [{ from: "client", body, ts: now }, { from: "support", body: "Thanks for reaching out. A NEXORA support specialist will reply shortly. (Demo auto-reply)", ts: now + 1000 }] },
              ...s.tickets,
            ],
          }));
          audit("support.ticket", subject);
        },
        replyTicket: (id, body) =>
          set((s) => ({ tickets: s.tickets.map((t) => (t.id === id ? { ...t, status: "in_progress", messages: [...t.messages, { from: "client", body, ts: Date.now() }] } : t)) })),

        addAllowlist: (a) => {
          const now = Date.now();
          set((s) => ({
            allowlist: [{ ...a, id: uid("WL"), createdAt: now, activeFrom: now + 24 * 3_600_000 }, ...s.allowlist],
            notifications: [notify({ category: "security", title: "Withdrawal address added", body: `${a.label} (${a.network}) becomes usable after a 24h security hold.`, link: "/app/security" }), ...s.notifications],
          }));
          audit("security.allowlist.add", `${a.asset} ${a.network} ${a.address}`);
        },
        removeAllowlist: (id) => {
          set((s) => ({ allowlist: s.allowlist.filter((a) => a.id !== id) }));
          audit("security.allowlist.remove", id);
        },
        revokeSession: (id) => {
          set((s) => ({ sessions: s.sessions.filter((x) => x.id !== id) }));
          audit("security.session.revoke", id);
        },
        updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
        log: (action, detail, actor) => audit(action, detail, actor),
        resetDemo: () => set({ ...fresh(), settings: get().settings }),
      };
    },
    { name: "nexora-demo-v1", version: 1 },
  ),
);

export function marginUsed(positions: Record<string, Position>, exclude?: string) {
  let used = 0;
  for (const [id, p] of Object.entries(positions)) {
    if (id === exclude || !p.qty) continue;
    const inst = INSTRUMENT_MAP[id];
    if (inst && isMarginProduct(inst)) used += marginRequirement(inst, p.qty, getPrice(id));
  }
  return used;
}
