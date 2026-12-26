import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Session } from "@supabase/supabase-js";
import { INSTRUMENT_MAP, FX_TO_USD, toUSD, type Instrument } from "@/data/instruments";
import { getPrice, assetPriceUSD, useMarket } from "@/store/market";
import { supabase } from "@/integrations/supabase/client";
import { callFunction, callRpc, isBackendConfigured, type ActionResult } from "@/lib/backend";
import { uid } from "@/lib/format";

export type { ActionResult } from "@/lib/backend";

/* ══════════════════════════════════════════════════════════════════
   Solventra account store.

   The database (Lovable Cloud) is the source of truth. This store is a
   client cache: it loads the signed-in user's records, refreshes when the
   database reports a change (realtime), and sends every money movement
   to the server. Trades, conversions and live-priced investments are
   priced server-side by edge functions; the browser never sets a price.
   ══════════════════════════════════════════════════════════════════ */

export type InvestorClass = "retail" | "professional" | "accredited" | "institutional" | "corporate";
export type KycStatus = "unverified" | "pending" | "verified" | "rejected";

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  country: string;
  address?: string;
  occupation?: string;
  dob?: string;
  classification: InvestorClass;
  kycStatus: KycStatus;
  kycNote?: string;
  derivativesApproved: boolean;
  mfaEnabled: boolean;
  role: "investor" | "admin";
  status: "active" | "restricted" | "closed";
  createdAt: number;
}

export interface LedgerEntry {
  id: string;
  txId: string;
  ts: number;
  account: string;
  asset: string;
  amount: number;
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
}

export interface Position {
  qty: number;
  avgPrice: number;
  realized: number;
}

export type TxStatus = "pending" | "processing" | "completed" | "failed" | "rejected" | "reversed" | "under_review";
export type TxType = "deposit" | "withdrawal" | "transfer" | "conversion" | "trade" | "subscription" | "redemption" | "income" | "adjustment";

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
}

export interface OptionLeg {
  type: "call" | "put";
  side: OrderSide;
  strike: number;
  expiry: string;
  qty: number;
  premium: number;
}

export interface OptionStrategy {
  id: string;
  underlying: string;
  name: string;
  legs: OptionLeg[];
  netPremium: number;
  ts: number;
  status: "filled" | "closed";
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

export interface InvestmentProduct {
  id: string;
  name: string;
  category: string;
  summary: string;
  description: string;
  currency: string;
  pricing: "live" | "nav" | "fixed";
  priceSymbol?: string;
  unitPrice?: number;
  annualRate?: number;
  termDays?: number;
  minAmount: number;
  entryFee: number;
  earlyExit: "allowed" | "forfeit_interest" | "locked";
  risk: 1 | 2 | 3 | 4 | 5;
  liquidity: string;
  yieldLabel: string;
  structure: string;
  custody: string;
  feesLabel: string;
  image?: string;
  sort: number;
  active: boolean;
}

export interface Holding {
  id: string;
  productId: string;
  currency: string;
  amount: number;
  invested: number;
  units?: number;
  entryPrice?: number;
  annualRate?: number;
  termDays?: number;
  maturesAt?: number;
  status: "active" | "redeemed";
  redeemedAmount?: number;
  ts: number;
  redeemedAt?: number;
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
  activeFrom: number;
}

export interface AuditEvent {
  id: string;
  ts: number;
  actor: string;
  action: string;
  detail: string;
}

export interface DeviceSession {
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

interface AccountState {
  /** Auth has been checked and, if signed in, the account has loaded. */
  ready: boolean;
  loadError: string | null;
  session: Session | null;
  user: User | null;
  /** One synthetic entry per account and asset, holding its balance. */
  ledger: LedgerEntry[];
  /** The most recent real ledger postings, for history views. */
  ledgerRecent: LedgerEntry[];
  positions: Record<string, Position>;
  orders: Order[];
  transactions: Transaction[];
  notifications: Notification[];
  alerts: PriceAlert[];
  watchlist: string[];
  holdings: Holding[];
  products: InvestmentProduct[];
  /** Platform receiving addresses for crypto deposits, managed by admins. */
  depositWallets: DepositWallet[];
  tickets: Ticket[];
  allowlist: AllowlistAddress[];
  audit: AuditEvent[];
  sessions: DeviceSession[];
  settings: Settings;
  optionStrategies: OptionStrategy[];

  setSession: (s: Session | null) => Promise<void>;
  refresh: () => Promise<void>;
  loadProducts: () => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (patch: Partial<Pick<User, "name" | "phone" | "country" | "address" | "occupation">>) => Promise<ActionResult>;
  submitKyc: (input: { idType: string; idNumber: string; document: File; selfie?: File; addressProof?: File; details?: Record<string, string> }) => Promise<ActionResult>;
  completeAppropriateness: (passed: boolean) => void;

  placeOrder: (o: { instrumentId: string; side: OrderSide; type: OrderType; qty: number; limitPrice?: number; stopPrice?: number; tif?: Order["tif"] }) => Promise<ActionResult>;
  cancelOrder: (id: string) => Promise<ActionResult>;
  placeOptionStrategy: (underlying: string, name: string, legs: OptionLeg[]) => Promise<ActionResult>;
  matchOrders: () => void;

  /** Records a crypto deposit (US dollar amount); it stays pending until an admin approves it. */
  requestDeposit: (walletId: string, amountUSD: number, txHash?: string) => Promise<ActionResult>;
  /** US dollar withdrawal to the user's own crypto wallet, approved by an admin. */
  withdraw: (amountUSD: number, dest: { asset: string; network: string; address: string; memo?: string }) => Promise<ActionResult>;
  invest: (productId: string, amount: number) => Promise<ActionResult>;
  redeem: (holdingId: string) => Promise<ActionResult>;

  toggleWatch: (id: string) => void;
  addAlert: (a: Omit<PriceAlert, "id" | "createdAt" | "active">) => void;
  removeAlert: (id: string) => void;
  markRead: (id?: string) => void;
  addTicket: (subject: string, category: string, body: string) => Promise<ActionResult>;
  replyTicket: (id: string, body: string) => Promise<ActionResult>;
  addAllowlist: (a: Omit<AllowlistAddress, "id" | "createdAt" | "activeFrom">) => void;
  removeAllowlist: (id: string) => void;
  revokeSession: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  log: (action: string, detail: string) => void;
}

export interface DepositWallet {
  id: string;
  asset: string;
  network: string;
  address: string;
  memo?: string;
  label: string;
  active: boolean;
  sort: number;
  isTest: boolean;
}

/* ── helpers ─────────────────────────────────────────────── */

export const CASH_SETTLED = new Set(["crypto", "stock", "etf", "commodity", "bond"]);
export const isMarginProduct = (i: Instrument) => i.assetClass === "forex" || i.assetClass === "future";

/** Instruments the server can price and execute right now. */
export const isLiveTradable = (i?: Instrument) => !!i && ((i.assetClass === "crypto" && i.symbol !== "USDT") || i.id === "XAU.CMD");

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
    return notionalUSD / 30;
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

/** Derive balances for an account from the ledger */
export function balancesOf(ledger: LedgerEntry[], account = "user") {
  const out: Record<string, number> = {};
  for (const e of ledger) {
    if (e.account !== account) continue;
    out[e.asset] = (out[e.asset] ?? 0) + e.amount;
  }
  for (const k of Object.keys(out)) if (Math.abs(out[k]) < 1e-10) delete out[k];
  return out;
}

/** Current value of an investment holding, mirroring the database's holding_value(). */
export function holdingValue(h: Holding, p?: InvestmentProduct) {
  if (h.status === "redeemed") return h.redeemedAmount ?? 0;
  if (!p) return h.invested;
  if (p.pricing === "fixed") {
    const end = Math.min(Date.now(), h.maturesAt ?? Date.now());
    const days = Math.max(0, (end - h.ts) / 86_400_000);
    return h.invested * (1 + (h.annualRate ?? 0) * (days / 365));
  }
  if (p.pricing === "nav") return (h.units ?? 0) * (p.unitPrice ?? 0);
  const live = p.priceSymbol === "PAXG" ? getPrice("XAU.CMD") : assetPriceUSD(p.priceSymbol ?? "");
  return (h.units ?? 0) * (live || h.entryPrice || 0);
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

const EMPTY = {
  user: null as User | null,
  ledger: [] as LedgerEntry[],
  ledgerRecent: [] as LedgerEntry[],
  positions: {} as Record<string, Position>,
  orders: [] as Order[],
  transactions: [] as Transaction[],
  notifications: [] as Notification[],
  alerts: [] as PriceAlert[],
  watchlist: [] as string[],
  holdings: [] as Holding[],
  depositWallets: [] as DepositWallet[],
  tickets: [] as Ticket[],
  audit: [] as AuditEvent[],
  sessions: [] as DeviceSession[],
  optionStrategies: [] as OptionStrategy[],
};

const ms = (t?: string | null) => (t ? Date.parse(t) : 0);
const num = (v: unknown) => (v === null || v === undefined ? undefined : Number(v));

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapWallet(r: any): DepositWallet {
  return { id: r.id, asset: r.asset, network: r.network, address: r.address, memo: r.memo ?? undefined, label: r.label ?? "", active: r.active, sort: r.sort, isTest: !!r.is_test };
}

function mapProduct(r: any): InvestmentProduct {
  return {
    id: r.id, name: r.name, category: r.category, summary: r.summary, description: r.description, currency: r.currency,
    pricing: r.pricing, priceSymbol: r.price_symbol ?? undefined, unitPrice: num(r.unit_price), annualRate: num(r.annual_rate),
    termDays: r.term_days ?? undefined, minAmount: Number(r.min_amount), entryFee: Number(r.entry_fee), earlyExit: r.early_exit,
    risk: r.risk, liquidity: r.liquidity, yieldLabel: r.yield_label, structure: r.structure, custody: r.custody,
    feesLabel: r.fees_label, image: r.image ?? undefined, sort: r.sort, active: r.active,
  };
}

async function loadAccount(uid: string) {
  const [profile, roles, balances, recent, positions, orders, txs, notifs, holdings, tickets, audit, products, wallets] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", uid),
    supabase.from("account_balances").select("account,asset,balance").eq("user_id", uid),
    supabase.from("ledger_entries").select("id,tx_id,account,asset,amount,memo,created_at").eq("user_id", uid).order("id", { ascending: false }).limit(300),
    supabase.from("positions").select("*").eq("user_id", uid),
    supabase.from("orders").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(300),
    supabase.from("transactions").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(300),
    supabase.from("notifications").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(100),
    supabase.from("holdings").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
    supabase.from("tickets").select("*, ticket_messages(sender, body, created_at)").eq("user_id", uid).order("created_at", { ascending: false }),
    supabase.from("audit_log").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(100),
    supabase.from("investment_products").select("*").order("sort"),
    supabase.from("deposit_wallets").select("*").eq("active", true).order("sort").order("asset"),
  ]);
  if (profile.error) throw new Error(profile.error.message);
  if (!profile.data) throw new Error("Your profile is still being created. Refresh in a moment.");
  const p = profile.data as any;

  const user: User = {
    id: p.id, name: p.name || p.email.split("@")[0], email: p.email, phone: p.phone ?? undefined, country: p.country,
    address: p.address ?? undefined, occupation: p.occupation ?? undefined, dob: p.date_of_birth ?? undefined,
    classification: p.classification, kycStatus: p.kyc_status, kycNote: p.kyc_note ?? undefined,
    derivativesApproved: p.derivatives_approved, mfaEnabled: false,
    role: (roles.data ?? []).some((r: any) => r.role === "admin") ? "admin" : "investor",
    status: p.status, createdAt: ms(p.created_at),
  };

  const ledger: LedgerEntry[] = (balances.data ?? []).map((b: any, i: number) => ({
    id: `BAL${i}`, txId: "balance", ts: 0, account: b.account, asset: b.asset, amount: Number(b.balance), memo: "Balance",
  }));
  const ledgerRecent: LedgerEntry[] = (recent.data ?? []).reverse().map((e: any) => ({
    id: String(e.id), txId: e.tx_id, ts: ms(e.created_at), account: e.account, asset: e.asset, amount: Number(e.amount), memo: e.memo,
  }));
  const posMap: Record<string, Position> = {};
  for (const r of (positions.data ?? []) as any[]) posMap[r.instrument_id] = { qty: Number(r.qty), avgPrice: Number(r.avg_price), realized: Number(r.realized) };

  return {
    user,
    ledger,
    ledgerRecent,
    positions: posMap,
    orders: ((orders.data ?? []) as any[]).map((o): Order => ({
      id: o.id, instrumentId: o.instrument_id, side: o.side, type: o.type, qty: Number(o.qty), limitPrice: num(o.limit_price),
      stopPrice: num(o.stop_price), tif: o.tif, status: o.status, filledQty: Number(o.filled_qty), avgFillPrice: Number(o.avg_fill_price),
      fee: Number(o.fee), feeCurrency: o.fee_currency, reason: o.reason ?? undefined, createdAt: ms(o.created_at), updatedAt: ms(o.updated_at),
      events: Array.isArray(o.events) ? o.events : [],
    })),
    transactions: ((txs.data ?? []) as any[]).map((t): Transaction => ({
      id: t.id, ts: ms(t.created_at), type: t.type, amount: Number(t.amount), currency: t.currency, source: t.source,
      destination: t.destination, fee: Number(t.fee), status: t.status, providerRef: t.provider_ref ?? t.id, network: t.network ?? undefined,
      address: t.address ?? undefined, note: t.note ?? undefined, approvals: t.approvals ?? [], checks: t.checks ?? [],
    })),
    notifications: ((notifs.data ?? []) as any[]).map((n): Notification => ({
      id: String(n.id), ts: ms(n.created_at), category: n.category, title: n.title, body: n.body, read: n.read, link: n.link ?? undefined,
    })),
    holdings: ((holdings.data ?? []) as any[]).map((h): Holding => ({
      id: h.id, productId: h.product_id, currency: h.currency, amount: Number(h.amount), invested: Number(h.invested),
      units: num(h.units), entryPrice: num(h.entry_price), annualRate: num(h.annual_rate), termDays: h.term_days ?? undefined,
      maturesAt: h.matures_at ? ms(h.matures_at) : undefined, status: h.status, redeemedAmount: num(h.redeemed_amount),
      ts: ms(h.created_at), redeemedAt: h.redeemed_at ? ms(h.redeemed_at) : undefined,
    })),
    tickets: ((tickets.data ?? []) as any[]).map((t): Ticket => ({
      id: t.id, subject: t.subject, category: t.category, status: t.status, createdAt: ms(t.created_at),
      messages: ((t.ticket_messages ?? []) as any[])
        .map((m) => ({ from: m.sender, body: m.body, ts: ms(m.created_at) }))
        .sort((a, b) => a.ts - b.ts),
    })),
    audit: ((audit.data ?? []) as any[]).map((a): AuditEvent => ({ id: String(a.id), ts: ms(a.created_at), actor: a.actor, action: a.action, detail: a.detail })),
    products: ((products.data ?? []) as any[]).map(mapProduct),
    depositWallets: ((wallets.data ?? []) as any[]).map(mapWallet),
    watchlist: (p.watchlist ?? []) as string[],
    alerts: (Array.isArray(p.alerts) ? p.alerts : []) as PriceAlert[],
    profileSettings: (p.settings ?? {}) as Partial<Settings>,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/* ── realtime & background work ─────────────────────────── */

let channel: ReturnType<typeof supabase.channel> | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let matchTimer: ReturnType<typeof setInterval> | undefined;
let loadingFor: string | null = null;

function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => void useAccount.getState().refresh(), 350);
}

function subscribeRealtime(uid: string) {
  if (channel) void supabase.removeChannel(channel);
  const tables = ["orders", "positions", "transactions", "holdings", "notifications", "tickets", "ledger_entries", "audit_log"];
  let c = supabase.channel(`account-${uid}`);
  for (const table of tables) c = c.on("postgres_changes", { event: "*", schema: "public", table, filter: `user_id=eq.${uid}` }, scheduleRefresh);
  c = c.on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: `id=eq.${uid}` }, scheduleRefresh);
  c = c.on("postgres_changes", { event: "*", schema: "public", table: "investment_products" }, () => void useAccount.getState().loadProducts());
  c = c.on("postgres_changes", { event: "*", schema: "public", table: "deposit_wallets" }, scheduleRefresh);
  c = c.on("postgres_changes", { event: "INSERT", schema: "public", table: "ticket_messages" }, scheduleRefresh);
  channel = c.subscribe();

  // Resting limit/stop orders are filled by the server matcher; nudge it while there are open orders.
  clearInterval(matchTimer);
  matchTimer = setInterval(() => {
    const open = useAccount.getState().orders.some((o) => o.status === "accepted" || o.status === "triggered");
    if (open) void callFunction("trade", { action: "match" });
  }, 15_000);
}

function stopRealtime() {
  if (channel) void supabase.removeChannel(channel);
  channel = null;
  clearInterval(matchTimer);
  clearTimeout(refreshTimer);
}

const saveProfile = (patch: Record<string, unknown>) => {
  const id = useAccount.getState().user?.id;
  if (id) void supabase.from("profiles").update(patch).eq("id", id);
};

/* ── store ──────────────────────────────────────────────── */

export const useAccount = create<AccountState>()(
  persist(
    (set, get) => ({
      ready: !isBackendConfigured,
      loadError: isBackendConfigured ? null : "The app is not connected to its backend yet.",
      session: null,
      products: [],
      allowlist: [],
      settings: DEFAULT_SETTINGS,
      ...EMPTY,

      setSession: async (session) => {
        const uidNow = session?.user.id ?? null;
        const prev = get().session?.user.id ?? null;
        set({ session });
        if (!uidNow) {
          stopRealtime();
          loadingFor = null;
          set({ ...EMPTY, ready: true, loadError: null });
          void get().loadProducts();
          return;
        }
        if (uidNow === prev && get().user) return;
        if (loadingFor === uidNow) return;
        loadingFor = uidNow;
        set({ ready: false, loadError: null });
        await get().refresh();
        loadingFor = null;
        if (get().session?.user.id !== uidNow) return;
        subscribeRealtime(uidNow);
        set({ ready: true });
      },

      refresh: async () => {
        const uidNow = get().session?.user.id;
        if (!uidNow) return;
        try {
          const { profileSettings, ...data } = await loadAccount(uidNow);
          if (get().session?.user.id !== uidNow) return; // signed out meanwhile
          set({ ...data, settings: { ...get().settings, ...profileSettings, baseCurrency: "USD" }, loadError: null });
        } catch (e) {
          set({ loadError: e instanceof Error ? e.message : "Could not load your account." });
        }
      },

      loadProducts: async () => {
        if (!isBackendConfigured) return;
        const { data } = await supabase.from("investment_products").select("*").order("sort");
        if (data) set({ products: data.map(mapProduct) });
      },

      logout: async () => {
        await supabase.auth.signOut();
        stopRealtime();
        set({ ...EMPTY, session: null, ready: true });
      },

      updateUser: async (patch) => {
        const u = get().user;
        if (!u) return { ok: false, error: "Please sign in." };
        const { error } = await supabase.from("profiles").update(patch).eq("id", u.id);
        if (error) return { ok: false, error: error.message };
        set({ user: { ...u, ...patch } });
        void callRpc("client_log", { _action: "profile.update", _detail: Object.keys(patch).join(", ") });
        return { ok: true };
      },

      submitKyc: async ({ idType, idNumber, document, selfie, addressProof, details }) => {
        const u = get().user;
        if (!u) return { ok: false, error: "Please sign in." };
        const upload = async (f: File | undefined, label: string) => {
          if (!f) return null;
          if (f.size > 10 * 1024 * 1024) throw new Error(`${label} is larger than 10 MB.`);
          const ext = (f.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
          const path = `${u.id}/${label.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}.${ext}`;
          const { error } = await supabase.storage.from("kyc-documents").upload(path, f, { contentType: f.type, upsert: false });
          if (error) throw new Error(`${label}: ${error.message}`);
          return path;
        };
        try {
          const doc = await upload(document, "Identity document");
          const sel = await upload(selfie, "Selfie");
          const addr = await upload(addressProof, "Proof of address");
          const r = await callRpc("submit_kyc", { _id_type: idType, _id_number: idNumber, _document_path: doc, _selfie_path: sel, _address_proof_path: addr, _details: details ?? {} });
          if (r.ok) await get().refresh();
          return r;
        } catch (e) {
          return { ok: false, error: e instanceof Error ? e.message : "Upload failed." };
        }
      },

      completeAppropriateness: (passed) => {
        void callRpc("client_log", { _action: "security.appropriateness", _detail: passed ? "passed" : "not passed" });
      },

      placeOrder: async (input) => {
        const s = get();
        const inst = INSTRUMENT_MAP[input.instrumentId];
        if (!s.user) return { ok: false, error: "Please sign in." };
        if (!inst) return { ok: false, error: "Unknown instrument." };
        if (!isLiveTradable(inst)) return { ok: false, error: `${inst.symbol} is not open for live trading yet. Crypto and gold are available now.` };
        if (!(input.qty > 0)) return { ok: false, error: "Enter a quantity greater than zero." };
        const r = await callFunction("trade", {
          action: "place", instrument_id: inst.id, side: input.side, type: input.type, qty: input.qty,
          limit_price: input.limitPrice, stop_price: input.stopPrice, tif: input.tif ?? "GTC",
        });
        await get().refresh();
        return r;
      },

      cancelOrder: async (id) => {
        const r = await callRpc("cancel_order", { _order: id });
        await get().refresh();
        return r;
      },

      placeOptionStrategy: async () => ({ ok: false, error: "Options trading is not available yet." }),

      matchOrders: () => {
        // Price alerts are checked against live quotes in the browser.
        const alerts = get().alerts.filter((a) => a.active);
        if (!alerts.length || !get().user) return;
        const quotes = useMarket.getState().quotes;
        const fired: PriceAlert[] = [];
        for (const a of alerts) {
          const px = quotes[a.instrumentId]?.price;
          if (px && ((a.condition === "above" && px >= a.price) || (a.condition === "below" && px <= a.price))) fired.push(a);
        }
        if (!fired.length) return;
        const next = get().alerts.map((x) => (fired.some((f) => f.id === x.id) ? { ...x, active: false } : x));
        set({ alerts: next });
        saveProfile({ alerts: next });
        const uidNow = get().user!.id;
        for (const a of fired) {
          const inst = INSTRUMENT_MAP[a.instrumentId];
          void supabase.from("notifications").insert({
            user_id: uidNow, category: "alert", title: `Price alert: ${inst?.symbol ?? a.instrumentId}`,
            body: `${inst?.symbol ?? a.instrumentId} is ${a.condition} ${a.price}.`, link: `/app/markets/${encodeURIComponent(a.instrumentId)}`,
          });
        }
      },

      requestDeposit: async (walletId, amountUSD, txHash) => {
        const r = await callRpc("request_deposit", { _wallet: walletId, _amount: amountUSD, _tx_hash: txHash?.trim() || null });
        await get().refresh();
        return r;
      },

      withdraw: async (amountUSD, dest) => {
        const r = await callRpc("request_withdrawal", { _currency: "USD", _amount: amountUSD, _bank: dest });
        await get().refresh();
        return r;
      },

      invest: async (productId, amount) => {
        const r = await callFunction("invest", { action: "subscribe", product_id: productId, amount });
        await get().refresh();
        return r;
      },

      redeem: async (holdingId) => {
        const r = await callFunction("invest", { action: "redeem", holding_id: holdingId });
        await get().refresh();
        return r;
      },

      toggleWatch: (id) => {
        const next = get().watchlist.includes(id) ? get().watchlist.filter((x) => x !== id) : [...get().watchlist, id];
        set({ watchlist: next });
        saveProfile({ watchlist: next });
      },
      addAlert: (a) => {
        const next = [{ ...a, id: uid("AL"), createdAt: Date.now(), active: true }, ...get().alerts];
        set({ alerts: next });
        saveProfile({ alerts: next });
      },
      removeAlert: (id) => {
        const next = get().alerts.filter((a) => a.id !== id);
        set({ alerts: next });
        saveProfile({ alerts: next });
      },
      markRead: (id) => {
        set((s) => ({ notifications: s.notifications.map((n) => (!id || n.id === id ? { ...n, read: true } : n)) }));
        const u = get().user;
        if (!u) return;
        const q = supabase.from("notifications").update({ read: true }).eq("user_id", u.id).eq("read", false);
        void (id ? q.eq("id", Number(id)) : q);
      },

      addTicket: async (subject, category, body) => {
        const u = get().user;
        if (!u) return { ok: false, error: "Please sign in." };
        const { data, error } = await supabase.from("tickets").insert({ user_id: u.id, subject, category }).select("id").single();
        if (error) return { ok: false, error: error.message };
        const m = await supabase.from("ticket_messages").insert({ ticket_id: data.id, sender: "client", author: u.id, body });
        if (m.error) return { ok: false, error: m.error.message };
        await get().refresh();
        return { ok: true, id: data.id };
      },
      replyTicket: async (id, body) => {
        const u = get().user;
        if (!u) return { ok: false, error: "Please sign in." };
        const { error } = await supabase.from("ticket_messages").insert({ ticket_id: id, sender: "client", author: u.id, body });
        if (error) return { ok: false, error: error.message };
        await get().refresh();
        return { ok: true };
      },

      addAllowlist: (a) => {
        const now = Date.now();
        set((s) => ({ allowlist: [{ ...a, id: uid("WL"), createdAt: now, activeFrom: now + 24 * 3_600_000 }, ...s.allowlist] }));
      },
      removeAllowlist: (id) => set((s) => ({ allowlist: s.allowlist.filter((a) => a.id !== id) })),
      revokeSession: () => {
        void supabase.auth.signOut({ scope: "others" });
      },
      updateSettings: (patch) => {
        const next = { ...get().settings, ...patch };
        set({ settings: next });
        saveProfile({ settings: next });
      },
      log: (action, detail) => {
        void callRpc("client_log", { _action: action, _detail: detail });
      },
    }),
    {
      name: "solventra-account-v2",
      version: 2,
      // Only device preferences live in the browser; account data always comes from the server.
      partialize: (s) => ({ settings: s.settings, allowlist: s.allowlist }),
    },
  ),
);

/** Wires Supabase auth to the store. Call once at app start. */
export function initAuth() {
  if (!isBackendConfigured) return () => {};
  void supabase.auth.getSession().then(({ data }) => useAccount.getState().setSession(data.session));
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    // Defer: Supabase warns against awaiting other calls inside this callback.
    setTimeout(() => void useAccount.getState().setSession(session), 0);
  });
  void useAccount.getState().loadProducts();
  return () => data.subscription.unsubscribe();
}

export function marginUsed(positions: Record<string, Position>, exclude?: string) {
  let used = 0;
  for (const [id, p] of Object.entries(positions)) {
    if (id === exclude || !p.qty) continue;
    const inst = INSTRUMENT_MAP[id];
    if (inst && isMarginProduct(inst)) used += marginRequirement(inst, p.qty, getPrice(id));
  }
  return used;
}
