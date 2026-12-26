/* eslint-disable @typescript-eslint/no-explicit-any */
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, Link } from "react-router-dom";
import {
  LayoutDashboard, Users, ShieldCheck, ArrowLeftRight, Scale, ScrollText, Boxes, ArrowLeft, Check, X, Search, Activity,
  LifeBuoy, Lock, Eye, EyeOff, Loader2, LogOut, FileText, Plus, Send, RefreshCw, User, ArrowRight, Wallet, Copy, Trash2, Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { Logo, Stat, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { AreaChartPro } from "@/components/charts/AreaChartPro";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, callRpc } from "@/lib/backend";
import { useAccount, valueUSD } from "@/store/account";
import { useMarket } from "@/store/market";
import { CATEGORY_MAP, INVEST_CATEGORIES } from "@/data/investCategories";
import { fmtDateTime, fmtMoney, fmtQty, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── Data helpers ─────────────────────────────────────────── */

/** Runs `fetcher` now and again whenever any of `tables` changes (Supabase realtime). */
function useLive<T>(tables: string[], fetcher: () => Promise<T>, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const ref = useRef(fetcher);
  ref.current = fetcher;
  const load = useCallback(async () => {
    try {
      setData(await ref.current());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load data");
    } finally {
      setLoading(false);
    }
  }, []);
  const key = tables.join(",");
  useEffect(() => {
    void load();
    let t: ReturnType<typeof setTimeout> | undefined;
    const debounced = () => {
      clearTimeout(t);
      t = setTimeout(() => void load(), 400);
    };
    let ch = supabase.channel(`admin-${key}-${Math.random().toString(36).slice(2)}`);
    for (const table of key.split(",")) ch = ch.on("postgres_changes", { event: "*", schema: "public", table }, debounced);
    ch.subscribe();
    return () => {
      clearTimeout(t);
      void supabase.removeChannel(ch);
    };
  }, [key, load]);
  return { data, loading, reload: load };
}

async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}

interface ProfileRow {
  id: string; email: string; name: string; phone: string | null; country: string; address: string | null; occupation: string | null;
  date_of_birth: string | null; account_type: string; classification: string; kyc_status: string; kyc_note: string | null;
  status: string; created_at: string;
}
interface BalanceRow { user_id: string; account: string; asset: string; balance: number }

const accountClass = (a: string) => (a.startsWith("user:invest:") ? "user:invest" : a);
const t = (s?: string | null) => (s ? Date.parse(s) : 0);

function usdOf(rows: BalanceRow[], pred: (r: BalanceRow) => boolean) {
  return rows.filter(pred).reduce((a, r) => a + valueUSD(r.asset, Number(r.balance)), 0);
}

async function act(p: Promise<{ ok: boolean; error?: string }>, success: string) {
  const r = await p;
  r.ok ? toast.success(success) : toast.error(r.error ?? "Action failed");
  return r.ok;
}

/* ── Layout & access gate ─────────────────────────────────── */

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "Customers", icon: Users },
  { to: "/admin/compliance", label: "KYC review", icon: ShieldCheck },
  { to: "/admin/transactions", label: "Deposits & withdrawals", icon: ArrowLeftRight },
  { to: "/admin/wallets", label: "Deposit wallets", icon: Wallet },
  { to: "/admin/ledger", label: "Ledger & reconciliation", icon: Scale },
  { to: "/admin/products", label: "Investment products", icon: Boxes },
  { to: "/admin/support", label: "Support tickets", icon: LifeBuoy },
  { to: "/admin/audit", label: "Audit log", icon: ScrollText },
];

function AdminLogin() {
  const session = useAccount((s) => s.session);
  const user = useAccount((s) => s.user);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !pw) return toast.error("Enter the admin email and password");
    setBusy(true);
    setDenied(false);
    if (session) await supabase.auth.signOut();
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    if (error || !data.user) {
      setBusy(false);
      return toast.error(authErrorMessage(error?.message ?? "Sign-in failed"));
    }
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (!isAdmin) {
      await supabase.auth.signOut();
      setBusy(false);
      setDenied(true);
      return;
    }
    void callRpc("client_log", { _action: "security.admin_signin", _detail: "Admin console sign-in" });
    setBusy(false);
    toast.success("Welcome to the admin console");
  };

  const field =
    "h-12 w-full rounded-xl border border-slate-300/80 bg-indigo-50/70 pl-11 text-[15px] text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#0b1442] focus:bg-white focus:ring-4 focus:ring-[#0b1442]/10";

  return (
    <div
      className="relative grid min-h-screen place-items-center overflow-hidden px-5 py-10"
      style={{
        backgroundColor: "#060b2b",
        backgroundImage:
          "radial-gradient(900px 500px at 50% -10%, rgba(76,92,255,0.28), transparent 60%), linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
        backgroundSize: "auto, 44px 44px, 44px 44px",
      }}
    >
      <div className="w-full max-w-[440px]">
        <div className="mb-7 flex justify-center text-white"><Logo /></div>

        <div className="rounded-[28px] bg-white p-8 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] sm:p-9">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-orange-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Staff only
          </span>
          <h1 className="mt-4 font-display text-[30px] font-bold normal-case leading-tight tracking-tight text-[#0b1442]">Admin console</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-500">Sign in with the admin email and password issued to you by Solventra. Every action is logged.</p>

          {session && user && user.role !== "admin" && (
            <p className="mt-5 rounded-xl bg-slate-100 p-3 text-xs text-slate-600">You are signed in as {user.email}, which is not an admin account. Signing in here will sign you out of it.</p>
          )}
          {denied && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">That account does not have admin access.</p>}

          <form onSubmit={submit} className="mt-6 space-y-5">
            <div className="space-y-2">
              <label htmlFor="adm-email" className="text-sm font-semibold text-[#0b1442]">Admin email <span className="text-orange-600">*</span></label>
              <div className="relative">
                <User className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
                <input id="adm-email" type="email" required autoComplete="username" placeholder="admin@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="adm-pw" className="text-sm font-semibold text-[#0b1442]">Password <span className="text-orange-600">*</span></label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
                <input id="adm-pw" type={show ? "text" : "password"} required autoComplete="current-password" placeholder="••••••••" value={pw} onChange={(e) => setPw(e.target.value)} className={cn(field, "pr-12")} />
                <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label={show ? "Hide password" : "Show password"}>
                  {show ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#0b1442] text-[16px] font-semibold text-white shadow-[0_12px_30px_-10px_rgba(11,20,66,0.8)] transition hover:bg-[#121d5c] disabled:opacity-70"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Sign in to console <ArrowRight className="h-4 w-4" /></>}
            </button>
          </form>

          <p className="mt-6 text-center text-[13px] text-slate-400">
            Forgot your password? <Link to="/forgot-password" className="font-medium text-slate-600 underline-offset-2 hover:underline">Reset it by email</Link>
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-white/50"><Link to="/" className="hover:text-white">← Back to Solventra</Link></p>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const ready = useAccount((s) => s.ready);
  const user = useAccount((s) => s.user);
  const logout = useAccount((s) => s.logout);

  if (!ready) return <div className="grid min-h-screen place-items-center bg-background"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  if (!user || user.role !== "admin") return <AdminLogin />;

  return (
    <div className="flex min-h-screen bg-sidebar">
      <aside className="fixed inset-y-0 left-0 hidden w-[250px] flex-col border-r border-border/60 lg:flex">
        <div className="px-5 pb-2 pt-6"><Logo /></div>
        <div className="mx-5 mb-4 mt-2 rounded-md bg-danger-soft px-2 py-1 text-center text-[11px] font-semibold uppercase tracking-wider text-danger">Admin console</div>
        <nav className="flex-1 space-y-0.5 px-3">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px]", isActive ? "bg-sidebar-accent text-foreground" : "text-sidebar-foreground hover:text-foreground")}>
              <n.icon className="h-[18px] w-[18px]" strokeWidth={1.7} /> {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-0.5 p-3">
          <Link to="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Back to website</Link>
          <button onClick={() => void logout()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-muted-foreground hover:text-foreground"><LogOut className="h-4 w-4" /> Sign out</button>
        </div>
      </aside>
      <div className="flex-1 lg:pl-[250px]">
        <div className="min-h-screen bg-background lg:mt-3 lg:rounded-tl-[28px] lg:border-l lg:border-t lg:border-border/70">
          <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border/50 bg-background/80 px-4 backdrop-blur-xl md:px-8 lg:rounded-tl-[28px]">
            <div className="lg:hidden"><Logo compact /></div>
            <span className="flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-[11.5px] text-success"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" /> Live data</span>
            <div className="ml-auto flex items-center gap-3 text-[13px]">
              <span className="hidden text-muted-foreground sm:inline">{user.email}</span>
              <Button size="sm" variant="secondary" className="lg:hidden" onClick={() => void logout()}><LogOut /> Sign out</Button>
            </div>
          </header>
          <div className="flex gap-1 overflow-x-auto border-b border-border/50 px-4 py-2 lg:hidden">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn("whitespace-nowrap rounded-md px-2.5 py-1 text-xs", isActive ? "bg-surface-3" : "text-muted-foreground")}>{n.label}</NavLink>)}
          </div>
          <main className="px-4 pb-16 pt-6 md:px-8">
            <Suspense fallback={<div className="grid min-h-[50vh] place-items-center"><div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
    </div>
  );
}

function H({ title, desc, children }: { title: string; desc?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-[20px] leading-snug md:text-[24px]">{title}</h1>{desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}</div>
      {children}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="p-10 text-center text-sm text-muted-foreground">{children}</div>;
}

function Spinner() {
  return <div className="grid min-h-[30vh] place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
}

/* ── Dashboard ────────────────────────────────────────────── */

export function AdminDashboard() {
  const feed = useMarket((s) => s.feedStatus);
  const { data, loading } = useLive(
    ["profiles", "transactions", "orders", "kyc_submissions", "ledger_entries", "audit_log", "tickets"],
    async () => {
      const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
      const [users, kyc, wd, tickets, balances, orders, deposits, audit, pendDep] = await Promise.all([
        supabase.from("profiles").select("id,kyc_status,created_at", { count: "exact" }).limit(5000),
        supabase.from("kyc_submissions").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("transactions").select("amount,currency", { count: "exact" }).eq("type", "withdrawal").eq("status", "under_review"),
        supabase.from("tickets").select("id", { count: "exact", head: true }).neq("status", "resolved"),
        supabase.from("account_balances").select("user_id,account,asset,balance"),
        supabase.from("orders").select("id,user_id,symbol,side,qty,avg_fill_price,quote,status,updated_at").eq("status", "filled").gte("updated_at", since).order("updated_at", { ascending: false }).limit(2000),
        supabase.from("transactions").select("amount,currency,created_at").eq("type", "deposit").eq("status", "completed").gte("created_at", since).limit(5000),
        supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(12),
        supabase.from("transactions").select("id", { count: "exact", head: true }).eq("type", "deposit").eq("status", "pending"),
      ]);
      return {
        users: users.data ?? [], userCount: users.count ?? 0, kycPending: kyc.count ?? 0,
        withdrawals: wd.data ?? [], withdrawalCount: wd.count ?? 0, openTickets: tickets.count ?? 0,
        balances: (balances.data ?? []) as BalanceRow[], orders: orders.data ?? [], deposits: deposits.data ?? [], audit: audit.data ?? [],
        depositCount: pendDep.count ?? 0,
      };
    },
    null as any,
  );
  if (loading || !data) return <Spinner />;

  const clientUSD = usdOf(data.balances, (r) => r.account === "user" || r.account === "user:pending" || r.account.startsWith("user:invest:"));
  const feesUSD = usdOf(data.balances, (r) => r.account === "fees");
  const deposits30 = data.deposits.reduce((a: number, d: any) => a + valueUSD(d.currency, Number(d.amount)), 0);
  const verified = data.users.filter((u: any) => u.kyc_status === "verified").length;
  const new7 = data.users.filter((u: any) => t(u.created_at) > Date.now() - 7 * 86_400_000).length;

  const day = 86_400_000;
  const start = Math.floor(Date.now() / day) * day - 29 * day;
  const vol = Array.from({ length: 30 }, (_, i) => ({ t: start + i * day, v: 0 }));
  for (const o of data.orders) {
    const idx = Math.floor((t(o.updated_at) - start) / day);
    if (idx >= 0 && idx < 30) vol[idx].v += Number(o.qty) * Number(o.avg_fill_price);
  }

  return (
    <div>
      <H title="Operations dashboard" desc="Live view of customers, money movement and trading." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Customers" value={data.userCount} sub={`${verified} verified · ${new7} new this week`} />
        <Stat label="Client assets" value={fmtMoney(clientUSD, "USD", { compact: true })} sub="Cash, crypto and investments at live prices" />
        <Stat label="Withdrawals to pay" value={<span className={data.withdrawalCount ? "text-warning" : ""}>{data.withdrawalCount}</span>} sub={<Link to="/admin/transactions" className="text-primary hover:underline">Open queue →</Link>} />
        <Stat label="KYC to review" value={<span className={data.kycPending ? "text-warning" : ""}>{data.kycPending}</span>} sub={<Link to="/admin/compliance" className="text-primary hover:underline">Review documents →</Link>} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Deposits to approve" value={<span className={data.depositCount ? "text-warning" : ""}>{data.depositCount}</span>} sub={<Link to="/admin/transactions" className="text-primary hover:underline">Review deposits →</Link>} />
        <Stat label="Deposits (30 days)" value={fmtMoney(deposits30, "USD", { compact: true })} sub={`${data.deposits.length} payments`} />
        <Stat label="Fee revenue (all time)" value={fmtMoney(feesUSD, "USD")} sub="Trading and entry fees" />
        <Stat label="Open support tickets" value={data.openTickets} sub={<Link to="/admin/support" className="text-primary hover:underline">Reply →</Link>} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="panel p-5">
          <h3 className="font-medium">Daily trading volume (USD, filled orders)</h3>
          <AreaChartPro data={vol} height={260} color="hsl(var(--primary))" formatX={(x) => new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} />
        </div>
        <div className="panel p-5">
          <h3 className="flex items-center gap-2 font-medium"><Activity className="h-4 w-4 text-muted-foreground" /> System status</h3>
          <div className="mt-3 space-y-2 text-[13px]">
            {[
              ["Database & auth", "Connected", "success"],
              ["Crypto & gold prices (Gate.io)", feed === "live" ? "Streaming" : feed === "polling" ? "Polling" : feed === "offline" ? "Unreachable" : "Connecting", feed === "live" || feed === "polling" ? "success" : "warning"],
              ["FX rates (open.er-api.com)", "Every 10 min", "success"],
              ["Crypto deposits", "Manual approval · Admin → Deposit wallets", "success"],
              ["Stocks / forex broker", "Not connected", "muted"],
            ].map(([k, v, s]) => (
              <div key={k} className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2">
                <span>{k}</span>
                <span className={cn("text-right text-xs", s === "success" ? "text-success" : s === "warning" ? "text-warning" : "text-muted-foreground")}>{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="panel overflow-hidden">
          <div className="border-b border-border/60 p-4 font-medium">Recent trades</div>
          {data.orders.length ? (
            <table className="w-full text-[13px]"><tbody>
              {data.orders.slice(0, 8).map((o: any) => (
                <tr key={o.id} className="border-t border-border/60 first:border-0">
                  <td className="px-4 py-2.5"><span className={o.side === "buy" ? "text-success" : "text-danger"}>{o.side.toUpperCase()}</span> {fmtQty(Number(o.qty))} {o.symbol}</td>
                  <td className="num text-right">{fmtMoney(Number(o.qty) * Number(o.avg_fill_price), o.quote)}</td>
                  <td className="px-4 text-right text-xs text-muted-foreground">{timeAgo(t(o.updated_at))}</td>
                </tr>
              ))}
            </tbody></table>
          ) : <Empty>No trades in the last 30 days.</Empty>}
        </div>
        <div className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/60 p-4"><span className="font-medium">Latest activity</span><Link to="/admin/audit" className="text-xs text-primary hover:underline">Audit log →</Link></div>
          <div className="divide-y divide-border/60 text-[13px]">
            {data.audit.map((a: any) => (
              <div key={a.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0"><div className="truncate"><span className="text-muted-foreground">{a.action}</span> {a.detail}</div><div className="text-[11px] text-muted-foreground">{a.actor}</div></div>
                <span className="shrink-0 text-[11px] text-muted-foreground">{timeAgo(t(a.created_at))}</span>
              </div>
            ))}
            {!data.audit.length && <Empty>No activity yet.</Empty>}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Customers ────────────────────────────────────────────── */

export function AdminUsers() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const { data, loading } = useLive(
    ["profiles", "ledger_entries"],
    async () => {
      const [profiles, balances] = await Promise.all([
        must(supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(2000)),
        must(supabase.from("account_balances").select("user_id,account,asset,balance")),
      ]);
      return { profiles: profiles as ProfileRow[], balances: balances as BalanceRow[] };
    },
    { profiles: [] as ProfileRow[], balances: [] as BalanceRow[] },
  );
  const aum = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of data.balances) if (r.account === "user" || r.account.startsWith("user:")) m[r.user_id] = (m[r.user_id] ?? 0) + valueUSD(r.asset, Number(r.balance));
    return m;
  }, [data.balances]);
  const list = data.profiles.filter((p) => (p.name + p.email + p.id + p.country).toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <H title="Customers" desc={`${data.profiles.length} accounts`}>
        <div className="relative w-72"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or ID" className="bg-surface pl-9" /></div>
      </H>
      <div className="panel overflow-x-auto">
        {loading ? <Spinner /> : list.length ? (
          <table className="w-full min-w-[820px] text-[13px]">
            <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr><th className="px-4 py-3 font-medium">Customer</th><th className="font-medium">Country</th><th className="font-medium">Type</th><th className="font-medium">KYC</th><th className="font-medium">Status</th><th className="text-right font-medium">Assets (USD)</th><th className="px-4 text-right font-medium">Joined</th></tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} onClick={() => setOpen(p.id)} className="cursor-pointer border-t border-border/60 hover:bg-surface-2/50">
                  <td className="px-4 py-2.5"><div className="font-medium">{p.name || "—"}</div><div className="text-xs text-muted-foreground">{p.email}</div></td>
                  <td>{p.country}</td>
                  <td className="capitalize">{p.classification}</td>
                  <td><StatusBadge status={p.kyc_status} /></td>
                  <td><StatusBadge status={p.status === "active" ? "active" : "rejected"} /></td>
                  <td className="num text-right">{fmtMoney(aum[p.id] ?? 0, "USD")}</td>
                  <td className="px-4 text-right text-muted-foreground">{fmtDateTime(t(p.created_at))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No customers yet.</Empty>}
      </div>
      <CustomerSheet userId={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function CustomerSheet({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const [credit, setCredit] = useState({ currency: "USD", amount: "", note: "" });
  const [busy, setBusy] = useState(false);
  const { data, reload } = useLive(
    ["profiles", "ledger_entries", "transactions", "holdings", "orders"],
    async () => {
      if (!userId) return null;
      const [p, b, tx, h, o] = await Promise.all([
        must(supabase.from("profiles").select("*").eq("id", userId).single()),
        must(supabase.from("account_balances").select("account,asset,balance").eq("user_id", userId)),
        must(supabase.from("transactions").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(25)),
        must(supabase.from("holdings").select("*, investment_products(name)").eq("user_id", userId).order("created_at", { ascending: false })),
        must(supabase.from("orders").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(25)),
      ]);
      return { p: p as ProfileRow, b: b as BalanceRow[], tx: tx as any[], h: h as any[], o: o as any[] };
    },
    null as null | { p: ProfileRow; b: BalanceRow[]; tx: any[]; h: any[]; o: any[] },
  );
  useEffect(() => void reload(), [userId, reload]);
  const d = data && data.p.id === userId ? data : null;

  const doCredit = async () => {
    const amount = parseFloat(credit.amount);
    if (!(amount > 0) || credit.note.trim().length < 3) return toast.error("Enter an amount and a reference");
    if (!confirm(`Credit ${fmtMoney(amount, credit.currency)} to ${d?.p.email}? Only do this after the payment has arrived in a company wallet.`)) return;
    setBusy(true);
    const ok = await act(callRpc("admin_manual_credit", { _user: userId, _currency: "USD", _amount: amount, _note: credit.note.trim() }), "Balance credited");
    setBusy(false);
    if (ok) setCredit({ currency: "USD", amount: "", note: "" });
  };

  return (
    <Sheet open={!!userId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {!d ? <Spinner /> : (
          <div className="space-y-5">
            <SheetHeader>
              <SheetTitle>{d.p.name || d.p.email}</SheetTitle>
              <SheetDescription>{d.p.email} · {d.p.id}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-wrap gap-2"><StatusBadge status={d.p.kyc_status} /><StatusBadge status={d.p.status === "active" ? "active" : "rejected"} /><span className="text-xs capitalize text-muted-foreground">{d.p.classification} · {d.p.account_type}</span></div>
            <dl className="divide-y divide-border/60 rounded-lg border border-border text-[13px]">
              {[["Phone", d.p.phone], ["Country", d.p.country], ["Address", d.p.address], ["Date of birth", d.p.date_of_birth], ["Occupation", d.p.occupation], ["Joined", fmtDateTime(t(d.p.created_at))]].map(([k, v]) => (
                <div key={k as string} className="flex justify-between gap-4 px-3 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="text-right">{v || "—"}</dd></div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2">
              {d.p.status === "active" ? (
                <Button size="sm" variant="destructive" onClick={() => { const note = prompt("Reason for restricting this account?"); if (note !== null) void act(callRpc("admin_set_user_status", { _user: d.p.id, _status: "restricted", _note: note }), "Account restricted"); }}>Restrict account</Button>
              ) : (
                <Button size="sm" variant="success" onClick={() => void act(callRpc("admin_set_user_status", { _user: d.p.id, _status: "active", _note: "Reactivated" }), "Account reactivated")}>Reactivate account</Button>
              )}
              {d.p.kyc_status !== "verified" && <Button size="sm" variant="secondary" onClick={() => void act(callRpc("admin_set_kyc", { _user: d.p.id, _status: "verified", _note: "Verified by admin" }), "Identity verified")}>Mark KYC verified</Button>}
              <Select value={d.p.classification} onValueChange={(v) => void act(callRpc("admin_set_classification", { _user: d.p.id, _classification: v, _derivatives: null }), "Classification updated")}>
                <SelectTrigger className="h-9 w-[160px]"><SelectValue /></SelectTrigger>
                <SelectContent>{["retail", "professional", "accredited", "institutional", "corporate"].map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            <div>
              <div className="mb-2 text-sm font-medium">Balances</div>
              <div className="divide-y divide-border/60 rounded-lg border border-border text-[13px]">
                {d.b.filter((r) => r.account.startsWith("user") && Math.abs(Number(r.balance)) > 1e-9).map((r) => (
                  <div key={r.account + r.asset} className="flex justify-between px-3 py-2"><span className="text-muted-foreground">{accountClass(r.account) === "user" ? "Available" : accountClass(r.account) === "user:pending" ? "Pending withdrawal" : "Invested"}</span><span className="num">{fmtQty(Number(r.balance))} {r.asset} <span className="text-muted-foreground">≈ {fmtMoney(valueUSD(r.asset, Number(r.balance)), "USD")}</span></span></div>
                ))}
                {!d.b.some((r) => r.account.startsWith("user") && Math.abs(Number(r.balance)) > 1e-9) && <div className="px-3 py-3 text-muted-foreground">No balance.</div>}
              </div>
            </div>

            <div className="rounded-lg border border-border p-3">
              <div className="text-sm font-medium">Manual credit (USD)</div>
              <p className="mt-0.5 text-xs text-muted-foreground">For a payment that did not come through a deposit request. Logged with your name.</p>
              <div className="mt-2">
                <Input inputMode="decimal" placeholder="Amount in USD" value={credit.amount} onChange={(e) => setCredit({ ...credit, amount: e.target.value.replace(/[^0-9.]/g, "") })} className="h-9" />
              </div>
              <Input placeholder="Transaction hash / note" value={credit.note} onChange={(e) => setCredit({ ...credit, note: e.target.value })} className="mt-2 h-9" />
              <Button size="sm" className="mt-2" disabled={busy} onClick={() => void doCredit()}><Plus /> Credit balance</Button>
            </div>

            <Mini title="Investments" rows={d.h.map((h) => [h.investment_products?.name ?? h.product_id, `${fmtMoney(Number(h.amount), h.currency)}`, h.status])} />
            <Mini title="Recent orders" rows={d.o.map((o) => [`${o.side.toUpperCase()} ${fmtQty(Number(o.qty))} ${o.symbol}`, o.avg_fill_price > 0 ? fmtMoney(Number(o.avg_fill_price), o.quote) : o.type, o.status])} />
            <Mini title="Recent transactions" rows={d.tx.map((x) => [`${x.type} · ${fmtDateTime(t(x.created_at))}`, fmtMoney(Number(x.amount), x.currency), x.status])} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Mini({ title, rows }: { title: string; rows: [string, string, string][] }) {
  return (
    <div>
      <div className="mb-2 text-sm font-medium">{title}</div>
      <div className="divide-y divide-border/60 rounded-lg border border-border text-[13px]">
        {rows.length ? rows.map((r, i) => (
          <div key={i} className="flex items-center justify-between gap-3 px-3 py-2"><span className="min-w-0 truncate">{r[0]}</span><span className="flex shrink-0 items-center gap-2"><span className="num">{r[1]}</span><StatusBadge status={r[2]} /></span></div>
        )) : <div className="px-3 py-3 text-muted-foreground">None.</div>}
      </div>
    </div>
  );
}

/* ── KYC review ───────────────────────────────────────────── */

export function AdminCompliance() {
  const [tab, setTab] = useState<"pending" | "reviewed">("pending");
  const { data, loading } = useLive(
    ["kyc_submissions", "profiles"],
    async () => must(supabase.from("kyc_submissions").select("*, profiles(name,email,country,date_of_birth,address)").order("created_at", { ascending: false }).limit(300)),
    [] as any[],
  );
  const list = data.filter((k) => (tab === "pending" ? k.status === "pending" : k.status !== "pending"));

  const view = async (path?: string | null) => {
    if (!path) return;
    const { data: signed, error } = await supabase.storage.from("kyc-documents").createSignedUrl(path, 300);
    if (error) return toast.error(error.message);
    window.open(signed.signedUrl, "_blank", "noopener");
  };
  const decide = async (k: any, approve: boolean) => {
    const note = approve ? "Documents verified" : prompt("Reason for rejection (shown to the customer):", "The document was unclear. Please upload a sharper photo.");
    if (note === null) return;
    await act(callRpc("admin_set_kyc", { _user: k.user_id, _status: approve ? "verified" : "rejected", _note: note }), approve ? "Customer verified" : "Submission rejected");
  };

  return (
    <div>
      <H title="KYC review" desc="Check each document against the customer's details, then approve or reject.">
        <div className="flex gap-1 rounded-lg bg-surface p-1">
          {(["pending", "reviewed"] as const).map((x) => <button key={x} onClick={() => setTab(x)} className={cn("rounded-md px-3 py-1 text-[13px] capitalize", tab === x ? "bg-surface-3" : "text-muted-foreground")}>{x} {x === "pending" ? `(${data.filter((k) => k.status === "pending").length})` : ""}</button>)}
        </div>
      </H>
      {loading ? <Spinner /> : list.length ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {list.map((k) => (
            <div key={k.id} className="panel p-5">
              <div className="flex items-start justify-between gap-3">
                <div><div className="font-medium">{k.profiles?.name}</div><div className="text-xs text-muted-foreground">{k.profiles?.email} · submitted {timeAgo(t(k.created_at))}</div></div>
                <StatusBadge status={k.status === "approved" ? "verified" : k.status} />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
                {[["ID type", k.id_type], ["ID number", k.id_number], ["Date of birth", k.profiles?.date_of_birth], ["Country", k.profiles?.country], ["Address", k.profiles?.address], ["Source of funds", k.details?.source_of_funds]].map(([a, b]) => (
                  <div key={a}><dt className="text-[11px] text-muted-foreground">{a}</dt><dd>{b || "—"}</dd></div>
                ))}
              </dl>
              <div className="mt-3 flex flex-wrap gap-2">
                {[["ID document", k.document_path], ["Selfie", k.selfie_path], ["Proof of address", k.address_proof_path]].map(([l, p]) => (
                  <Button key={l} size="sm" variant="secondary" disabled={!p} onClick={() => void view(p)}><FileText /> {l}</Button>
                ))}
              </div>
              {k.status === "pending" ? (
                <div className="mt-4 flex gap-2">
                  <Button size="sm" variant="success" onClick={() => void decide(k, true)}><Check /> Approve</Button>
                  <Button size="sm" variant="destructive" onClick={() => void decide(k, false)}><X /> Reject</Button>
                </div>
              ) : k.review_note && <p className="mt-3 text-xs text-muted-foreground">Note: {k.review_note}</p>}
            </div>
          ))}
        </div>
      ) : <div className="panel"><Empty>{tab === "pending" ? "No submissions waiting for review." : "Nothing reviewed yet."}</Empty></div>}
    </div>
  );
}

/* ── Payments & withdrawals ───────────────────────────────── */

export function AdminTransactions() {
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const { data, loading } = useLive(
    ["transactions"],
    async () => must(supabase.from("transactions").select("*, profiles(name,email)").order("created_at", { ascending: false }).limit(500)),
    [] as any[],
  );
  const queue = data.filter((x) => x.type === "withdrawal" && x.status === "under_review");
  const deposits = data.filter((x) => x.type === "deposit" && x.status === "pending").reverse();
  const list = data.filter((x) => (type === "all" || x.type === type) && (status === "all" || x.status === status));

  const review = async (x: any, approve: boolean) => {
    const note = approve
      ? prompt(`Confirm you have sent ${fmtMoney(Number(x.amount), x.currency)} worth of ${x.bank?.asset ?? "crypto"} (${x.bank?.network ?? ""}) to ${x.bank?.address ?? ""}${x.bank?.memo ? ` memo ${x.bank.memo}` : ""}. Transaction hash:`, "")
      : prompt("Reason for declining (shown to the customer). The funds return to their balance:", "");
    if (note === null) return;
    await act(callRpc("admin_review_withdrawal", { _tx: x.id, _approve: approve, _note: note || null }), approve ? "Withdrawal marked as paid" : "Withdrawal declined and funds returned");
  };

  const reviewDeposit = async (x: any, approve: boolean) => {
    if (approve) {
      const v = prompt(`Only approve after you have confirmed the payment arrived in the ${x.source} wallet${x.provider_ref ? ` (tx ${x.provider_ref})` : ""}.\n\nUSD amount to credit:`, String(Number(x.amount)));
      if (v === null) return;
      const amt = parseFloat(v);
      if (!(amt > 0)) return toast.error("Enter a valid amount");
      await act(callRpc("admin_review_deposit", { _tx: x.id, _approve: true, _amount: amt, _note: null }), `Deposit approved · ${fmtMoney(amt, "USD")} credited`);
    } else {
      const note = prompt("Reason for rejecting (shown to the customer):", "Payment not received");
      if (note === null) return;
      await act(callRpc("admin_review_deposit", { _tx: x.id, _approve: false, _amount: null, _note: note || null }), "Deposit rejected");
    }
  };

  return (
    <div>
      <H title="Deposits & withdrawals" desc="Every deposit and withdrawal waits here until you approve it. Approve deposits only after you have confirmed the coins arrived." />
      <div className="panel mb-6 overflow-x-auto">
        <div className="flex items-center justify-between border-b border-border/60 p-4"><span className="font-medium">Deposits to approve ({deposits.length})</span></div>
        {deposits.length ? (
          <table className="w-full min-w-[820px] text-[13px]">
            <tbody>
              {deposits.map((x) => (
                <tr key={x.id} className="border-t border-border/60 first:border-0">
                  <td className="px-4 py-3"><div className="font-medium">{x.profiles?.name}</div><div className="text-xs text-muted-foreground">{x.profiles?.email} · {timeAgo(t(x.created_at))}</div></td>
                  <td className="num text-right font-medium">{fmtMoney(Number(x.amount), "USD")}</td>
                  <td className="px-4">
                    <div>{x.source}</div>
                    <div className="num max-w-[260px] truncate text-xs text-muted-foreground" title={x.address ?? ""}>{x.address ?? ""}</div>
                    <div className="num max-w-[260px] truncate text-xs text-muted-foreground" title={x.provider_ref ?? ""}>{x.provider_ref ? `Tx: ${x.provider_ref}` : "No tx hash given"}</div>
                  </td>
                  <td className="px-4 text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="success" onClick={() => void reviewDeposit(x, true)}><Check /> Approve</Button>
                      <Button size="sm" variant="destructive" onClick={() => void reviewDeposit(x, false)}><X /> Reject</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No deposits waiting.</Empty>}
      </div>
      <div className="panel mb-6 overflow-x-auto">
        <div className="flex items-center justify-between border-b border-border/60 p-4"><span className="font-medium">Withdrawals to pay ({queue.length})</span></div>
        {queue.length ? (
          <table className="w-full min-w-[820px] text-[13px]">
            <tbody>
              {queue.map((x) => (
                <tr key={x.id} className="border-t border-border/60 first:border-0">
                  <td className="px-4 py-3"><div className="font-medium">{x.profiles?.name}</div><div className="text-xs text-muted-foreground">{x.profiles?.email} · {timeAgo(t(x.created_at))}</div></td>
                  <td className="num text-right font-medium">{fmtMoney(Number(x.amount), x.currency)}</td>
                  <td className="px-4"><div>{x.bank?.asset} · {x.bank?.network}</div><div className="num max-w-[280px] truncate text-xs text-muted-foreground" title={x.bank?.address}>{x.bank?.address}{x.bank?.memo ? ` · memo ${x.bank.memo}` : ""}</div></td>
                  <td className="px-4 text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="success" onClick={() => void review(x, true)}><Check /> Mark paid</Button>
                      <Button size="sm" variant="destructive" onClick={() => void review(x, false)}><X /> Decline</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No withdrawals waiting.</Empty>}
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="h-9 w-[170px] bg-surface"><SelectValue /></SelectTrigger>
          <SelectContent>{["all", "deposit", "withdrawal", "subscription", "redemption", "adjustment"].map((x) => <SelectItem key={x} value={x} className="capitalize">{x === "all" ? "All types" : x}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-9 w-[170px] bg-surface"><SelectValue /></SelectTrigger>
          <SelectContent>{["all", "pending", "under_review", "completed", "failed", "rejected"].map((x) => <SelectItem key={x} value={x}>{x === "all" ? "All statuses" : x.replace("_", " ")}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="panel overflow-x-auto">
        {loading ? <Spinner /> : list.length ? (
          <table className="w-full min-w-[900px] text-[13px]">
            <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr><th className="px-4 py-3 font-medium">ID</th><th className="font-medium">Customer</th><th className="font-medium">Type</th><th className="text-right font-medium">Amount</th><th className="px-3 font-medium">Source → destination</th><th className="font-medium">Status</th><th className="px-4 text-right font-medium">Time</th></tr>
            </thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id} className="border-t border-border/60">
                  <td className="num px-4 py-2.5 text-xs text-muted-foreground">{x.provider_ref ?? x.id}</td>
                  <td>{x.profiles?.email}</td>
                  <td className="capitalize">{x.type}</td>
                  <td className="num text-right">{fmtMoney(Number(x.amount), x.currency)}</td>
                  <td className="max-w-[260px] truncate px-3 text-muted-foreground">{x.source} → {x.destination}</td>
                  <td><StatusBadge status={x.status} /></td>
                  <td className="px-4 text-right text-muted-foreground">{fmtDateTime(t(x.created_at))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No transactions match.</Empty>}
      </div>
    </div>
  );
}

/* ── Deposit wallets ──────────────────────────────────────── */

interface WalletForm { id?: string; asset: string; network: string; address: string; memo: string; label: string; active: boolean; sort: string; is_test: boolean }
const blankWallet: WalletForm = { asset: "USDT", network: "TRC20", address: "", memo: "", label: "", active: true, sort: "0", is_test: false };

export function AdminWallets() {
  const { data, loading } = useLive(
    ["deposit_wallets"],
    async () => must(supabase.from("deposit_wallets").select("*").order("sort").order("asset")),
    [] as any[],
  );
  const [edit, setEdit] = useState<WalletForm | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!edit) return;
    const row = {
      asset: edit.asset.trim().toUpperCase(),
      network: edit.network.trim(),
      address: edit.address.trim(),
      memo: edit.memo.trim() || null,
      label: edit.label.trim(),
      active: edit.active,
      is_test: edit.is_test,
      sort: parseInt(edit.sort, 10) || 0,
    };
    if (!/^[A-Z0-9]{2,10}$/.test(row.asset)) return toast.error("Coin symbol must be 2–10 letters or digits, e.g. USDT");
    if (!row.network) return toast.error("Enter the network, e.g. TRC20, ERC20, BEP20, Bitcoin");
    if (row.address.length < 10) return toast.error("Enter the full wallet address");
    setBusy(true);
    const { error } = edit.id
      ? await supabase.from("deposit_wallets").update(row).eq("id", edit.id)
      : await supabase.from("deposit_wallets").insert(row);
    setBusy(false);
    if (error) return toast.error(error.message.includes("duplicate") ? `A ${row.asset} wallet on ${row.network} already exists. Edit that one instead.` : error.message);
    toast.success(edit.id ? "Wallet updated. Customers see the new address now." : "Wallet added. Customers can deposit to it now.");
    setEdit(null);
  };

  const toggle = async (w: any) => {
    const { error } = await supabase.from("deposit_wallets").update({ active: !w.active }).eq("id", w.id);
    if (error) toast.error(error.message);
    else toast.success(w.active ? "Hidden from customers" : "Shown to customers");
  };

  const remove = async (w: any) => {
    if (!confirm(`Delete the ${w.asset} (${w.network}) wallet? Customers will no longer see it. Past deposits keep their record.`)) return;
    const { error } = await supabase.from("deposit_wallets").delete().eq("id", w.id);
    if (error) toast.error(error.message);
    else toast.success("Wallet deleted");
  };

  return (
    <div>
      <H title="Deposit wallets" desc="Customers send crypto to these addresses. Changes appear on every customer's dashboard immediately." />
      {data.some((w) => w.is_test && w.active) && (
        <div className="mb-4 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm text-warning">Test addresses are live. Customers are warned not to send funds to them. Edit each one with your real address and switch off “Test address”.</div>
      )}
      <div className="mb-3 flex justify-end">
        <Button size="sm" onClick={() => setEdit({ ...blankWallet })}><Plus /> Add wallet</Button>
      </div>
      <div className="panel overflow-x-auto">
        {loading ? <Spinner /> : data.length ? (
          <table className="w-full min-w-[820px] text-[13px]">
            <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr><th className="px-4 py-3 font-medium">Coin</th><th className="font-medium">Network</th><th className="font-medium">Address</th><th className="font-medium">Shown</th><th className="px-4 text-right font-medium">Actions</th></tr>
            </thead>
            <tbody>
              {data.map((w) => (
                <tr key={w.id} className="border-t border-border/60">
                  <td className="px-4 py-3"><div className="font-medium">{w.asset}</div>{w.label && <div className="text-xs text-muted-foreground">{w.label}</div>}{w.is_test && <span className="mt-1 inline-block rounded bg-danger px-1.5 py-px text-[10px] font-semibold text-white">TEST</span>}</td>
                  <td>{w.network}</td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <span className="num max-w-[320px] truncate" title={w.address}>{w.address}</span>
                      <button className="text-muted-foreground hover:text-foreground" title="Copy" onClick={() => { void navigator.clipboard.writeText(w.address); toast.success("Address copied"); }}><Copy className="h-3.5 w-3.5" /></button>
                    </div>
                    {w.memo && <div className="num text-xs text-muted-foreground">Memo / tag: {w.memo}</div>}
                  </td>
                  <td><Switch checked={w.active} onCheckedChange={() => void toggle(w)} /></td>
                  <td className="px-4 text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => setEdit({ id: w.id, asset: w.asset, network: w.network, address: w.address, memo: w.memo ?? "", label: w.label ?? "", active: w.active, sort: String(w.sort ?? 0), is_test: !!w.is_test })}><Pencil /> Edit</Button>
                      <Button size="sm" variant="ghost" onClick={() => void remove(w)}><Trash2 /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No wallets yet. Customers cannot deposit until you add at least one.</Empty>}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Double-check every address before saving. Coins sent to a wrong address or network cannot be recovered.</p>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{edit?.id ? "Edit wallet" : "Add wallet"}</DialogTitle>
            <DialogDescription>The address customers will send this coin to.</DialogDescription>
          </DialogHeader>
          {edit && (
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <Fld label="Coin symbol"><Input value={edit.asset} placeholder="USDT" onChange={(e) => setEdit({ ...edit, asset: e.target.value.toUpperCase() })} /></Fld>
                <Fld label="Network"><Input value={edit.network} placeholder="TRC20" onChange={(e) => setEdit({ ...edit, network: e.target.value })} /></Fld>
              </div>
              <Fld label="Wallet address"><Input className="num" value={edit.address} onChange={(e) => setEdit({ ...edit, address: e.target.value })} /></Fld>
              <div className="grid grid-cols-2 gap-3">
                <Fld label="Memo / tag (if required)"><Input value={edit.memo} onChange={(e) => setEdit({ ...edit, memo: e.target.value })} /></Fld>
                <Fld label="Label (optional)"><Input value={edit.label} placeholder="Tether (Tron)" onChange={(e) => setEdit({ ...edit, label: e.target.value })} /></Fld>
              </div>
              <div className="grid grid-cols-2 items-end gap-3">
                <Fld label="Display order"><Input inputMode="numeric" value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: e.target.value.replace(/[^0-9-]/g, "") })} /></Fld>
                <label className="flex h-10 items-center gap-2 text-sm"><Switch checked={edit.active} onCheckedChange={(v) => setEdit({ ...edit, active: v })} /> Show to customers</label>
              </div>
              <label className="flex items-start gap-2 rounded-lg border border-border p-3 text-sm">
                <Switch checked={edit.is_test} onCheckedChange={(v) => setEdit({ ...edit, is_test: v })} />
                <span><span className="font-medium">Test address</span><span className="block text-xs text-muted-foreground">Customers see a “do not send real funds” warning. Switch off once this is your real address.</span></span>
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button>
                <Button disabled={busy} onClick={() => void save()}>{busy && <Loader2 className="animate-spin" />} Save wallet</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── Ledger & reconciliation ──────────────────────────────── */

const ACCOUNT_LABEL: Record<string, string> = {
  user: "Client available balances",
  "user:pending": "Client withdrawals pending",
  "user:invest": "Client investments (principal)",
  fees: "Fee revenue",
  venue: "Trading book (platform counterparty)",
  "venue:invest": "Investment payouts (interest & gains paid)",
  "ext:crypto": "Crypto deposits in / withdrawals out",
  "ext:manual": "Manual credits",
};

export function AdminLedger() {
  const { data, loading } = useLive(
    ["ledger_entries"],
    async () => {
      const [balances, recent] = await Promise.all([
        must(supabase.from("account_balances").select("user_id,account,asset,balance")),
        must(supabase.from("ledger_entries").select("*").order("id", { ascending: false }).limit(100)),
      ]);
      return { balances: balances as BalanceRow[], recent: recent as any[] };
    },
    { balances: [] as BalanceRow[], recent: [] as any[] },
  );
  const { rows, net, assets } = useMemo(() => {
    const m: Record<string, Record<string, number>> = {};
    const n: Record<string, number> = {};
    for (const r of data.balances) {
      const a = accountClass(r.account);
      m[a] ??= {};
      m[a][r.asset] = (m[a][r.asset] ?? 0) + Number(r.balance);
      n[r.asset] = (n[r.asset] ?? 0) + Number(r.balance);
    }
    return { rows: m, net: n, assets: Object.keys(n).sort() };
  }, [data.balances]);
  const unbalanced = assets.filter((a) => Math.abs(net[a]) > 1e-6);

  return (
    <div>
      <H title="Ledger & reconciliation" desc="Every money movement is a balanced double-entry posting. Balances are sums of postings, never edited." />
      <div className={cn("mb-4 rounded-xl border p-4 text-sm", unbalanced.length ? "border-danger/30 bg-danger-soft text-danger" : "border-success/30 bg-success-soft text-success")}>
        {unbalanced.length ? `Out of balance in ${unbalanced.join(", ")}. Investigate immediately.` : `Ledger balanced across ${assets.length} assets. Every posting nets to zero.`}
      </div>
      <div className="panel overflow-x-auto">
        {loading ? <Spinner /> : (
          <table className="w-full min-w-[700px] text-[13px]">
            <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3 font-medium">Account</th>{assets.map((a) => <th key={a} className="px-3 text-right font-medium">{a}</th>)}</tr></thead>
            <tbody>
              {Object.keys(rows).sort().map((acct) => (
                <tr key={acct} className="border-t border-border/60">
                  <td className="px-4 py-2.5"><div>{ACCOUNT_LABEL[acct] ?? acct}</div><div className="text-[11px] text-muted-foreground">{acct}</div></td>
                  {assets.map((a) => <td key={a} className="num px-3 text-right">{rows[acct][a] ? fmtQty(rows[acct][a]) : "—"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Reconcile “Crypto deposits in / withdrawals out” against your company wallets. Client balances are liabilities the company must be able to pay out.</p>
      <div className="panel mt-6 overflow-x-auto">
        <div className="border-b border-border/60 p-4 font-medium">Latest postings</div>
        <table className="w-full min-w-[760px] text-[13px]">
          <tbody>
            {data.recent.map((e) => (
              <tr key={e.id} className="border-t border-border/60 first:border-0">
                <td className="num px-4 py-2 text-xs text-muted-foreground">{e.tx_id}</td>
                <td>{e.account}</td>
                <td className={cn("num text-right", Number(e.amount) >= 0 ? "text-success" : "text-danger")}>{Number(e.amount) >= 0 ? "+" : ""}{fmtQty(Number(e.amount))} {e.asset}</td>
                <td className="max-w-[260px] truncate px-3 text-muted-foreground">{e.memo}</td>
                <td className="px-4 text-right text-muted-foreground">{fmtDateTime(t(e.created_at))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Investment products ──────────────────────────────────── */

type ProductForm = {
  id: string; name: string; category: string; summary: string; currency: string; pricing: "live" | "nav" | "fixed"; price_symbol: string;
  unit_price: string; annual_rate: string; term_days: string; min_amount: string; entry_fee: string; early_exit: string; risk: string;
  liquidity: string; yield_label: string; structure: string; custody: string; fees_label: string; active: boolean; isNew?: boolean;
};

const toForm = (p: any): ProductForm => ({
  id: p.id, name: p.name, category: p.category, summary: p.summary, currency: p.currency, pricing: p.pricing, price_symbol: p.price_symbol ?? "",
  unit_price: p.unit_price?.toString() ?? "", annual_rate: p.annual_rate != null ? String(+(Number(p.annual_rate) * 100).toFixed(4)) : "",
  term_days: p.term_days?.toString() ?? "", min_amount: String(p.min_amount), entry_fee: String(+(Number(p.entry_fee) * 100).toFixed(4)),
  early_exit: p.early_exit, risk: String(p.risk), liquidity: p.liquidity, yield_label: p.yield_label, structure: p.structure, custody: p.custody,
  fees_label: p.fees_label, active: p.active,
});

export function AdminProducts() {
  const [edit, setEdit] = useState<ProductForm | null>(null);
  const [saving, setSaving] = useState(false);
  const { data, loading } = useLive(
    ["investment_products", "holdings"],
    async () => {
      const [products, holdings] = await Promise.all([
        must(supabase.from("investment_products").select("*").order("sort")),
        must(supabase.from("holdings").select("product_id,amount,currency").eq("status", "active")),
      ]);
      return { products: products as any[], holdings: holdings as any[] };
    },
    { products: [] as any[], holdings: [] as any[] },
  );
  const invested = useMemo(() => {
    const m: Record<string, number> = {};
    for (const h of data.holdings) m[h.product_id] = (m[h.product_id] ?? 0) + Number(h.amount);
    return m;
  }, [data.holdings]);

  const toggle = async (p: any) => {
    if (!p.active && !confirm(`Open "${p.name}" to customers at ${p.yield_label}? Check the rate, minimum and term first.`)) return;
    const { error } = await supabase.from("investment_products").update({ active: !p.active, updated_at: new Date().toISOString() }).eq("id", p.id);
    error ? toast.error(error.message) : toast.success(p.active ? "Product closed to new investment" : "Product is now open");
  };

  const save = async () => {
    if (!edit) return;
    const f = edit;
    if (!/^[a-z0-9-]{3,40}$/.test(f.id)) return toast.error("ID must be 3–40 lowercase letters, numbers or dashes");
    if (f.name.trim().length < 3) return toast.error("Enter a name");
    const row: Record<string, unknown> = {
      id: f.id, name: f.name.trim(), category: f.category, summary: f.summary.trim(), currency: f.currency, pricing: f.pricing,
      price_symbol: f.pricing === "live" ? f.price_symbol.trim().toUpperCase() || null : null,
      unit_price: f.pricing === "nav" ? Number(f.unit_price) : null,
      annual_rate: f.pricing === "fixed" ? Number(f.annual_rate) / 100 : null,
      term_days: f.term_days ? Number(f.term_days) : null,
      min_amount: Number(f.min_amount) || 0, entry_fee: (Number(f.entry_fee) || 0) / 100, early_exit: f.early_exit, risk: Number(f.risk),
      liquidity: f.liquidity, yield_label: f.yield_label, structure: f.structure, custody: f.custody, fees_label: f.fees_label,
      active: f.active, updated_at: new Date().toISOString(),
    };
    if (f.pricing === "nav" && !(Number(f.unit_price) > 0)) return toast.error("Enter the unit price (NAV)");
    if (f.pricing === "fixed" && !(Number(f.annual_rate) >= 0)) return toast.error("Enter the annual rate");
    if (f.pricing === "live" && !row.price_symbol) return toast.error("Enter the market symbol, e.g. PAXG");
    setSaving(true);
    const { error } = f.isNew ? await supabase.from("investment_products").insert(row) : await supabase.from("investment_products").update(row).eq("id", f.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Product saved");
    setEdit(null);
  };

  const blank: ProductForm = { id: "", name: "", category: "mutual-funds", summary: "", currency: "USD", pricing: "fixed", price_symbol: "", unit_price: "", annual_rate: "", term_days: "", min_amount: "100", entry_fee: "0", early_exit: "forfeit_interest", risk: "2", liquidity: "", yield_label: "", structure: "", custody: "", fees_label: "", active: false, isNew: true };

  return (
    <div>
      <H title="Investment products" desc="Set rates, prices and terms. Changes apply to new investments; existing holdings keep the rate they were opened at.">
        <Button onClick={() => setEdit(blank)}><Plus /> New product</Button>
      </H>
      <div className="panel overflow-x-auto">
        {loading ? <Spinner /> : (
          <table className="w-full min-w-[900px] text-[13px]">
            <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr><th className="px-4 py-3 font-medium">Product</th><th className="font-medium">Pricing</th><th className="font-medium">Return</th><th className="text-right font-medium">Minimum</th><th className="px-3 text-right font-medium">Invested</th><th className="px-3 font-medium">Open</th><th className="px-4" /></tr>
            </thead>
            <tbody>
              {data.products.map((p) => (
                <tr key={p.id} className="border-t border-border/60">
                  <td className="px-4 py-2.5"><div className="font-medium">{p.name}</div><div className="text-xs text-muted-foreground">{CATEGORY_MAP[p.category]?.label ?? p.category} · {p.id}</div></td>
                  <td className="capitalize">{p.pricing === "nav" ? `NAV ${fmtMoney(Number(p.unit_price), p.currency)}` : p.pricing === "fixed" ? `${(Number(p.annual_rate) * 100).toFixed(2)}% p.a.${p.term_days ? ` · ${p.term_days}d` : ""}` : `Live (${p.price_symbol})`}</td>
                  <td>{p.yield_label}</td>
                  <td className="num text-right">{fmtMoney(Number(p.min_amount), p.currency, { decimals: 0 })}</td>
                  <td className="num px-3 text-right">{fmtMoney(invested[p.id] ?? 0, p.currency, { compact: true })}</td>
                  <td className="px-3"><Switch checked={p.active} onCheckedChange={() => void toggle(p)} /></td>
                  <td className="px-4 text-right"><Button size="sm" variant="secondary" className="h-7" onClick={() => setEdit(toForm(p))}>Edit</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>{edit?.isNew ? "New product" : `Edit ${edit?.name}`}</DialogTitle><DialogDescription>Customers see these terms before investing.</DialogDescription></DialogHeader>
          {edit && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Fld label="ID (permanent)"><Input value={edit.id} disabled={!edit.isNew} onChange={(e) => setEdit({ ...edit, id: e.target.value.toLowerCase() })} placeholder="e.g. tbill-91" /></Fld>
              <Fld label="Name"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Fld>
              <Fld label="Category">
                <Select value={edit.category} onValueChange={(v) => setEdit({ ...edit, category: v })}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{INVEST_CATEGORIES.filter((c) => !c.tradeLink).map((c) => <SelectItem key={c.slug} value={c.slug}>{c.label}</SelectItem>)}</SelectContent></Select>
              </Fld>
              <Fld label="Currency">
                <Select value={edit.currency} onValueChange={(v) => setEdit({ ...edit, currency: v })}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["USD"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
              </Fld>
              <div className="sm:col-span-2"><Fld label="Summary"><Textarea rows={2} value={edit.summary} onChange={(e) => setEdit({ ...edit, summary: e.target.value })} /></Fld></div>
              <Fld label="Pricing model">
                <Select value={edit.pricing} onValueChange={(v) => setEdit({ ...edit, pricing: v as ProductForm["pricing"] })}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="fixed">Fixed rate (interest)</SelectItem><SelectItem value="nav">Unit price you publish (NAV)</SelectItem><SelectItem value="live">Live market price</SelectItem></SelectContent></Select>
              </Fld>
              {edit.pricing === "fixed" && <Fld label="Annual rate (%)"><Input inputMode="decimal" value={edit.annual_rate} onChange={(e) => setEdit({ ...edit, annual_rate: e.target.value })} /></Fld>}
              {edit.pricing === "nav" && <Fld label={`Unit price / NAV (${edit.currency})`}><Input inputMode="decimal" value={edit.unit_price} onChange={(e) => setEdit({ ...edit, unit_price: e.target.value })} /></Fld>}
              {edit.pricing === "live" && <Fld label="Market symbol (Gate.io, vs USDT)"><Input value={edit.price_symbol} onChange={(e) => setEdit({ ...edit, price_symbol: e.target.value })} placeholder="PAXG" /></Fld>}
              <Fld label="Term in days (blank = open-ended)"><Input inputMode="numeric" value={edit.term_days} onChange={(e) => setEdit({ ...edit, term_days: e.target.value.replace(/\D/g, "") })} /></Fld>
              <Fld label="Early redemption">
                <Select value={edit.early_exit} onValueChange={(v) => setEdit({ ...edit, early_exit: v })}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="allowed">Allowed, with value earned so far</SelectItem><SelectItem value="forfeit_interest">Allowed, interest forfeited</SelectItem><SelectItem value="locked">Not allowed until maturity</SelectItem></SelectContent></Select>
              </Fld>
              <Fld label={`Minimum (${edit.currency})`}><Input inputMode="decimal" value={edit.min_amount} onChange={(e) => setEdit({ ...edit, min_amount: e.target.value })} /></Fld>
              <Fld label="Entry fee (%)"><Input inputMode="decimal" value={edit.entry_fee} onChange={(e) => setEdit({ ...edit, entry_fee: e.target.value })} /></Fld>
              <Fld label="Risk (1 low – 5 high)">
                <Select value={edit.risk} onValueChange={(v) => setEdit({ ...edit, risk: v })}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["1", "2", "3", "4", "5"].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent></Select>
              </Fld>
              <Fld label="Return label shown to customers"><Input value={edit.yield_label} onChange={(e) => setEdit({ ...edit, yield_label: e.target.value })} placeholder="e.g. 17.5% p.a." /></Fld>
              <Fld label="Liquidity label"><Input value={edit.liquidity} onChange={(e) => setEdit({ ...edit, liquidity: e.target.value })} placeholder="e.g. At maturity" /></Fld>
              <Fld label="Fees label"><Input value={edit.fees_label} onChange={(e) => setEdit({ ...edit, fees_label: e.target.value })} /></Fld>
              <Fld label="Legal structure"><Input value={edit.structure} onChange={(e) => setEdit({ ...edit, structure: e.target.value })} /></Fld>
              <Fld label="Custodian / registrar"><Input value={edit.custody} onChange={(e) => setEdit({ ...edit, custody: e.target.value })} /></Fld>
              <label className="flex items-center gap-2 text-sm sm:col-span-2"><Switch checked={edit.active} onCheckedChange={(v) => setEdit({ ...edit, active: v })} /> Open for new investment</label>
              <Button className="sm:col-span-2" disabled={saving} onClick={() => void save()}>{saving ? <Loader2 className="animate-spin" /> : null} Save product</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Fld({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1.5"><span className="label-xs">{label}</span>{children}</label>;
}

/* ── Support tickets ──────────────────────────────────────── */

export function AdminSupport() {
  const me = useAccount((s) => s.user);
  const [active, setActive] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, loading } = useLive(
    ["tickets", "ticket_messages"],
    async () => must(supabase.from("tickets").select("*, profiles(name,email), ticket_messages(id,sender,body,created_at)").order("updated_at", { ascending: false }).limit(300)),
    [] as any[],
  );
  const tk = data.find((x) => x.id === active);
  const msgs = (tk?.ticket_messages ?? []).slice().sort((a: any, b: any) => t(a.created_at) - t(b.created_at));

  const send = async () => {
    if (!tk || !reply.trim() || !me) return;
    setBusy(true);
    const m = await supabase.from("ticket_messages").insert({ ticket_id: tk.id, sender: "support", author: me.id, body: reply.trim() });
    if (!m.error) {
      await supabase.from("tickets").update({ status: "in_progress", updated_at: new Date().toISOString() }).eq("id", tk.id);
      await supabase.from("notifications").insert({ user_id: tk.user_id, category: "account", title: "Support replied", body: `New reply on “${tk.subject}”.`, link: "/app/support" });
    }
    setBusy(false);
    if (m.error) return toast.error(m.error.message);
    setReply("");
  };
  const setStatus = async (status: string) => {
    const { error } = await supabase.from("tickets").update({ status, updated_at: new Date().toISOString() }).eq("id", tk.id);
    error ? toast.error(error.message) : toast.success(`Ticket ${status.replace("_", " ")}`);
  };

  return (
    <div>
      <H title="Support tickets" desc="Customers open tickets from the Support page. Live chat is handled in your Smartsupp dashboard." />
      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        <div className="panel overflow-hidden">
          {loading ? <Spinner /> : data.length ? data.map((x) => (
            <button key={x.id} onClick={() => setActive(x.id)} className={cn("flex w-full items-center gap-3 border-b border-border/60 px-4 py-3 text-left text-[13px] last:border-0 hover:bg-surface-2/50", active === x.id && "bg-surface-2/60")}>
              <div className="min-w-0 flex-1"><div className="truncate font-medium">{x.subject}</div><div className="truncate text-xs text-muted-foreground">{x.profiles?.email} · {x.category} · {timeAgo(t(x.updated_at))}</div></div>
              <StatusBadge status={x.status} />
            </button>
          )) : <Empty>No tickets yet.</Empty>}
        </div>
        <div className="panel flex min-h-[420px] flex-col p-5">
          {tk ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><h3 className="font-medium">{tk.subject}</h3><div className="text-xs text-muted-foreground">{tk.profiles?.name} · {tk.profiles?.email} · {tk.id}</div></div>
                <div className="flex gap-2">
                  {tk.status !== "resolved" ? <Button size="sm" variant="secondary" onClick={() => void setStatus("resolved")}><Check /> Resolve</Button> : <Button size="sm" variant="secondary" onClick={() => void setStatus("open")}><RefreshCw /> Reopen</Button>}
                </div>
              </div>
              <div className="mt-4 flex-1 space-y-2 overflow-y-auto">
                {msgs.map((m: any) => (
                  <div key={m.id} className={cn("max-w-[80%] rounded-xl px-3 py-2 text-[13px]", m.sender === "support" ? "ml-auto bg-primary text-white" : "bg-surface-2")}>
                    <div className="whitespace-pre-wrap">{m.body}</div>
                    <div className={cn("mt-1 text-[10px]", m.sender === "support" ? "text-white/70" : "text-muted-foreground")}>{fmtDateTime(t(m.created_at))}</div>
                  </div>
                ))}
              </div>
              <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="mt-3 flex gap-2">
                <Input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply to the customer…" />
                <Button type="submit" size="icon" className="h-10 w-10" disabled={busy || !reply.trim()}><Send /></Button>
              </form>
            </>
          ) : <div className="grid flex-1 place-items-center text-sm text-muted-foreground">Select a ticket.</div>}
        </div>
      </div>
    </div>
  );
}

/* ── Audit log ────────────────────────────────────────────── */

export function AdminAudit() {
  const [q, setQ] = useState("");
  const { data, loading } = useLive(
    ["audit_log"],
    async () => must(supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(500)),
    [] as any[],
  );
  const list = data.filter((a) => (a.actor + a.action + a.detail).toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <H title="Audit log" desc="Append-only record of sign-ups, orders, money movements and admin decisions.">
        <div className="relative w-72"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" className="bg-surface pl-9" /></div>
      </H>
      <div className="panel overflow-x-auto">
        {loading ? <Spinner /> : list.length ? (
          <table className="w-full min-w-[760px] text-[13px]">
            <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3 font-medium">Time</th><th className="font-medium">Actor</th><th className="font-medium">Action</th><th className="px-4 font-medium">Detail</th></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id} className="border-t border-border/60">
                  <td className="num whitespace-nowrap px-4 py-2 text-xs text-muted-foreground">{fmtDateTime(t(a.created_at))}</td>
                  <td>{a.actor}</td>
                  <td><code className="rounded bg-surface-2 px-1.5 py-0.5 text-[11.5px]">{a.action}</code></td>
                  <td className="px-4 text-muted-foreground">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No entries.</Empty>}
      </div>
    </div>
  );
}
