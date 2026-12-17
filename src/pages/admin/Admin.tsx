import { Suspense, useMemo, useState } from "react";
import { NavLink, Navigate, Outlet, Link, useOutletContext } from "react-router-dom";
import { LayoutDashboard, Users, ShieldCheck, ArrowLeftRight, Scale, ScrollText, Boxes, ArrowLeft, AlertTriangle, Check, X, Search, Activity } from "lucide-react";
import { toast } from "sonner";
import { Logo, Stat, StatusBadge, SimBadge, AssetIcon } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AreaChartPro } from "@/components/charts/AreaChartPro";
import { useAccount, valueUSD } from "@/store/account";
import { INSTRUMENTS, ASSET_CLASS_LABEL, type AssetClass } from "@/data/instruments";
import { generateSeries, mulberry32 } from "@/lib/sim";
import { fmtDateTime, fmtMoney, fmtQty, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const ROLES = ["Super administrator", "Compliance officer", "Risk officer", "Finance officer", "Trading operations", "Customer support", "Auditor"] as const;
type Role = (typeof ROLES)[number];
type Ctx = { role: Role };

/* Demo customer base (synthetic) */
const FIRST = ["Ada", "Tunde", "Chloe", "Kwame", "Fatima", "Liam", "Aisha", "Mateo", "Zara", "Kenji", "Nia", "Omar", "Sofia", "Ifeanyi", "Grace", "Hamza"];
const LAST = ["Okafor", "Mensah", "Dubois", "Adeyemi", "Khan", "Silva", "Nakamura", "Bello", "Smith", "Mwangi", "Haddad", "Rossi"];
const COUNTRIES = ["Nigeria", "United Kingdom", "Ghana", "Kenya", "UAE", "South Africa", "Germany", "Singapore"];
const DEMO_USERS = (() => {
  const r = mulberry32(42);
  return Array.from({ length: 36 }, (_, i) => {
    const kyc = ["verified", "verified", "verified", "pending", "unverified", "rejected"][Math.floor(r() * 6)];
    return {
      id: "U" + (100245 + i),
      name: `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`,
      country: COUNTRIES[Math.floor(r() * COUNTRIES.length)],
      classification: ["retail", "retail", "retail", "professional", "accredited", "institutional", "corporate"][Math.floor(r() * 7)],
      kyc,
      risk: r() < 0.12 ? "high" : r() < 0.35 ? "medium" : "low",
      aum: Math.round(r() ** 2 * 900_000 + 500),
      created: Date.now() - Math.floor(r() * 400) * 86_400_000,
      restricted: r() < 0.06,
    };
  });
})();

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "Customers", icon: Users },
  { to: "/admin/compliance", label: "Compliance & KYC", icon: ShieldCheck },
  { to: "/admin/transactions", label: "Payments & withdrawals", icon: ArrowLeftRight },
  { to: "/admin/ledger", label: "Ledger & reconciliation", icon: Scale },
  { to: "/admin/products", label: "Products & markets", icon: Boxes },
  { to: "/admin/audit", label: "Audit log", icon: ScrollText },
];

export default function AdminLayout() {
  const user = useAccount((s) => s.user);
  const [role, setRole] = useState<Role>("Compliance officer");
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") return <Navigate to="/app" replace />;
  return (
    <div className="flex min-h-screen bg-sidebar">
      <aside className="fixed inset-y-0 left-0 hidden w-[250px] flex-col border-r border-border/60 lg:flex">
        <div className="px-5 pb-2 pt-6"><Logo /></div>
        <div className="mx-5 mb-4 mt-2 rounded-md bg-danger-soft px-2 py-1 text-center text-[11px] font-semibold uppercase tracking-wider text-danger">Operations console</div>
        <nav className="flex-1 space-y-0.5 px-3">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px]", isActive ? "bg-sidebar-accent text-foreground" : "text-sidebar-foreground hover:text-foreground")}>
              <n.icon className="h-[18px] w-[18px]" strokeWidth={1.7} /> {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3"><Link to="/app" className="flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Back to investor app</Link></div>
      </aside>
      <div className="flex-1 lg:pl-[250px]">
        <div className="min-h-screen bg-background lg:mt-3 lg:rounded-tl-[28px] lg:border-l lg:border-t lg:border-border/70">
          <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border/50 bg-background/80 px-4 backdrop-blur-xl md:px-8 lg:rounded-tl-[28px]">
            <div className="lg:hidden"><Logo compact /></div>
            <SimBadge label="Demo operations data" />
            <div className="ml-auto flex items-center gap-2 text-[13px]">
              <span className="hidden text-muted-foreground sm:inline">Acting as</span>
              <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                <SelectTrigger className="h-9 w-[190px] bg-surface"><SelectValue /></SelectTrigger>
                <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </header>
          <div className="flex gap-1 overflow-x-auto border-b border-border/50 px-4 py-2 lg:hidden">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn("whitespace-nowrap rounded-md px-2.5 py-1 text-xs", isActive ? "bg-surface-3" : "text-muted-foreground")}>{n.label}</NavLink>)}
          </div>
          <main className="px-4 pb-16 pt-6 md:px-8">
            <Suspense fallback={<div className="grid min-h-[50vh] place-items-center"><div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>}>
              <Outlet context={{ role } satisfies Ctx} />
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

export function AdminDashboard() {
  const txs = useAccount((s) => s.transactions);
  const orders = useAccount((s) => s.orders);
  const audit = useAccount((s) => s.audit);
  const review = txs.filter((t) => t.status === "under_review");
  const totalAum = DEMO_USERS.reduce((a, u) => a + u.aum, 0);
  const vol = useMemo(() => generateSeries("admin-vol", 4.2e6, 0.08, 30, 86_400_000).map((d) => ({ t: d.t, v: d.v })), []);
  return (
    <div>
      <H title="Operations dashboard" desc="Platform health, queues and risk at a glance." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Customers" value={DEMO_USERS.length + 1} sub={`${DEMO_USERS.filter((u) => u.kyc === "verified").length} verified`} />
        <Stat label="Assets under administration" value={fmtMoney(totalAum, "USD", { compact: true })} sub="Synthetic demo customers" />
        <Stat label="Withdrawals awaiting approval" value={<span className={review.length ? "text-warning" : ""}>{review.length}</span>} sub="Dual-approval queue" />
        <Stat label="KYC queue" value={DEMO_USERS.filter((u) => u.kyc === "pending").length + (useAccount.getState().user?.kycStatus === "pending" ? 1 : 0)} sub="Pending review" />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="panel p-5">
          <div className="flex items-center justify-between"><h3 className="font-medium">Daily trading volume (USD)</h3><SimBadge /></div>
          <AreaChartPro data={vol} height={260} color="hsl(var(--primary))" formatX={(t) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} />
        </div>
        <div className="panel p-5">
          <h3 className="flex items-center gap-2 font-medium"><Activity className="h-4 w-4 text-muted-foreground" /> Integration health</h3>
          <div className="mt-3 space-y-2 text-[13px]">
            {[
              ["Market data", "Simulated feed", "warning"],
              ["Brokerage (equities)", "Not connected", "muted"],
              ["Crypto exchange", "Not connected", "muted"],
              ["Custody provider", "Not connected", "muted"],
              ["KYC provider", "Not connected", "muted"],
              ["Payments", "Not connected", "muted"],
              ["Ledger service", "Operational (local)", "success"],
            ].map(([k, v, s]) => (
              <div key={k} className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2">
                <span>{k}</span>
                <span className={cn("flex items-center gap-1.5 text-xs", s === "success" ? "text-success" : s === "warning" ? "text-warning" : "text-muted-foreground")}><span className={cn("h-1.5 w-1.5 rounded-full", s === "success" ? "bg-success" : s === "warning" ? "bg-warning" : "bg-muted-foreground")} />{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="panel p-5">
          <h3 className="font-medium">Recent orders</h3>
          <div className="mt-3 divide-y divide-border/60 text-[13px]">
            {orders.slice(0, 6).map((o) => <div key={o.id} className="flex justify-between py-2"><span>{o.side} {fmtQty(o.qty)} {o.instrumentId}</span><StatusBadge status={o.status} /></div>)}
          </div>
        </div>
        <div className="panel p-5">
          <h3 className="font-medium">Latest audit events</h3>
          <div className="mt-3 divide-y divide-border/60 text-[13px]">
            {audit.slice(0, 6).map((a) => <div key={a.id} className="flex justify-between gap-4 py-2"><span className="truncate"><span className="num text-muted-foreground">{a.action}</span> · {a.detail}</span><span className="shrink-0 text-xs text-muted-foreground">{timeAgo(a.ts)}</span></div>)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminUsers() {
  const me = useAccount((s) => s.user)!;
  const log = useAccount((s) => s.log);
  const { role } = useOutletContext<Ctx>();
  const [q, setQ] = useState("");
  const [restricted, setRestricted] = useState<Record<string, boolean>>(() => Object.fromEntries(DEMO_USERS.map((u) => [u.id, u.restricted])));
  const list = DEMO_USERS.filter((u) => (u.name + u.id + u.country).toLowerCase().includes(q.toLowerCase()));
  const canRestrict = ["Super administrator", "Compliance officer", "Risk officer"].includes(role);
  return (
    <div>
      <H title="Customers" desc="Search, review and restrict customer accounts. Support staff cannot alter balances or executed trades.">
        <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, ID, country" className="w-64 bg-surface pl-9" /></div>
      </H>
      <div className="panel overflow-x-auto">
        <table className="w-full min-w-[900px] text-[13px]">
          <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-4 py-2.5 font-normal">Customer</th><th className="font-normal">Country</th><th className="font-normal">Classification</th><th className="font-normal">KYC</th><th className="font-normal">Risk</th><th className="text-right font-normal">AUM</th><th className="px-3 font-normal">Since</th><th className="px-4 text-right font-normal">Restricted</th></tr></thead>
          <tbody>
            <tr className="border-t border-border/60 bg-primary/[0.04]">
              <td className="px-4 py-2.5"><div className="font-medium">{me.name} <span className="text-[10px] text-primary">(you)</span></div><div className="num text-[11px] text-muted-foreground">{me.id}</div></td>
              <td>{me.country}</td><td className="capitalize">{me.classification}</td><td><StatusBadge status={me.kycStatus} /></td><td className="text-success">low</td><td className="text-right">—</td><td className="px-3 text-muted-foreground">{fmtDateTime(me.createdAt)}</td><td className="px-4" />
            </tr>
            {list.map((u) => (
              <tr key={u.id} className="border-t border-border/60">
                <td className="px-4 py-2.5"><div className="font-medium">{u.name}</div><div className="num text-[11px] text-muted-foreground">{u.id}</div></td>
                <td>{u.country}</td>
                <td className="capitalize">{u.classification}</td>
                <td><StatusBadge status={u.kyc} /></td>
                <td className={u.risk === "high" ? "text-danger" : u.risk === "medium" ? "text-warning" : "text-success"}>{u.risk}</td>
                <td className="num text-right">{fmtMoney(u.aum, "USD", { compact: true })}</td>
                <td className="px-3 text-muted-foreground">{new Date(u.created).toLocaleDateString("en-GB")}</td>
                <td className="px-4 text-right">
                  <Switch checked={restricted[u.id]} disabled={!canRestrict} onCheckedChange={(v) => { setRestricted((r) => ({ ...r, [u.id]: v })); log("admin.restriction", `${u.id} ${v ? "restricted" : "unrestricted"} by ${role}`, me.email); toast(`${u.name} ${v ? "restricted" : "unrestricted"}`); }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!canRestrict && <p className="mt-2 text-xs text-muted-foreground">Your role ({role}) cannot change account restrictions.</p>}
    </div>
  );
}

export function AdminCompliance() {
  const me = useAccount((s) => s.user)!;
  const setKyc = useAccount((s) => s.setKyc);
  const log = useAccount((s) => s.log);
  const { role } = useOutletContext<Ctx>();
  const canDecide = ["Super administrator", "Compliance officer"].includes(role);
  const [decided, setDecided] = useState<Record<string, string>>({});
  const queue = [
    ...(me.kycStatus === "pending" ? [{ id: me.id, name: me.name, country: me.country, classification: me.classification, self: true, checks: ["Document: passport (demo)", "Liveness: pass", "Sanctions: clear", "PEP: no match"] }] : []),
    ...DEMO_USERS.filter((u) => u.kyc === "pending" && !decided[u.id]).map((u) => ({ id: u.id, name: u.name, country: u.country, classification: u.classification, self: false, checks: ["Document: national ID", "Liveness: pass", u.risk === "high" ? "Adverse media: possible match" : "Sanctions: clear", "PEP: no match"] })),
  ];
  const decide = (item: (typeof queue)[number], status: "verified" | "rejected") => {
    if (!canDecide) return toast.error(`${role} cannot make KYC decisions`);
    if (item.self) setKyc(status, `${me.email} (${role})`);
    else {
      setDecided((d) => ({ ...d, [item.id]: status }));
      log("kyc.decision", `${item.id} ${status} by ${role}`, me.email);
    }
    toast.success(`${item.name}: ${status}`);
  };
  return (
    <div>
      <H title="Compliance & KYC" desc="Identity verification, sanctions / PEP screening and suitability controls." />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Pending reviews" value={queue.length} />
        <Stat label="High-risk customers" value={DEMO_USERS.filter((u) => u.risk === "high").length} sub="Enhanced due diligence" />
        <Stat label="Screening alerts (24h)" value={3} sub="Sanctions / adverse media (demo)" />
      </div>
      <div className="panel mt-4 overflow-hidden">
        <div className="border-b border-border/60 p-4 font-medium">Verification queue</div>
        {queue.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center gap-4 border-b border-border/60 p-4 last:border-0">
            <div className="min-w-[200px] flex-1">
              <div className="font-medium">{u.name} {u.self && <span className="text-[10px] text-primary">(your demo account)</span>}</div>
              <div className="text-xs text-muted-foreground">{u.id} · {u.country} · <span className="capitalize">{u.classification}</span></div>
            </div>
            <div className="flex flex-wrap gap-1">{u.checks.map((c) => <span key={c} className={cn("rounded px-1.5 py-0.5 text-[11px]", c.includes("possible") ? "bg-warning-soft text-warning" : "bg-surface-2 text-muted-foreground")}>{c}</span>)}</div>
            <div className="flex gap-2">
              <Button size="sm" variant="success" disabled={!canDecide} onClick={() => decide(u, "verified")}><Check /> Approve</Button>
              <Button size="sm" variant="secondary" disabled={!canDecide} onClick={() => decide(u, "rejected")}><X /> Reject</Button>
            </div>
          </div>
        ))}
        {!queue.length && <div className="p-10 text-center text-sm text-muted-foreground">Queue is clear.</div>}
      </div>
      {!canDecide && <p className="mt-2 text-xs text-muted-foreground">Switch to Compliance officer to make decisions.</p>}
    </div>
  );
}

export function AdminTransactions() {
  const me = useAccount((s) => s.user)!;
  const txs = useAccount((s) => s.transactions);
  const approve = useAccount((s) => s.approveWithdrawal);
  const reject = useAccount((s) => s.rejectWithdrawal);
  const { role } = useOutletContext<Ctx>();
  const canApprove = ["Super administrator", "Finance officer", "Compliance officer", "Risk officer"].includes(role);
  const review = txs.filter((t) => t.status === "under_review");
  return (
    <div>
      <H title="Payments & withdrawals" desc="Transaction monitoring and the dual-approval withdrawal queue." />
      <div className="mb-4 flex gap-2 rounded-xl border border-primary/25 bg-primary-soft p-3 text-xs text-primary">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Four-eyes control: withdrawals ≥ $10,000 need approvals from two different roles. Switch the “Acting as” role to add the second approval. Try it: request a large withdrawal in the investor app.
      </div>
      <div className="panel overflow-hidden">
        <div className="border-b border-border/60 p-4 font-medium">Approval queue ({review.length})</div>
        {review.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center gap-4 border-b border-border/60 p-4 last:border-0">
            <div className="flex-1">
              <div className="font-medium">{fmtQty(t.amount)} {t.currency} <span className="text-xs font-normal text-muted-foreground">≈ {fmtMoney(valueUSD(t.currency, t.amount), "USD")}</span></div>
              <div className="num text-xs text-muted-foreground">{t.id} · to {t.destination} · {timeAgo(t.ts)}</div>
              <div className="mt-1 flex flex-wrap gap-1">{t.checks?.map((c) => <span key={c} className="rounded bg-surface-2 px-1.5 py-0.5 text-[11px] text-muted-foreground">{c}</span>)}</div>
            </div>
            <div className="text-xs text-muted-foreground">
              Approvals {t.approvals?.length ?? 0}/2
              {t.approvals?.map((a) => <div key={a.ts}>✓ {a.role}</div>)}
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="success" disabled={!canApprove || !!t.approvals?.some((a) => a.role === role)} onClick={() => { approve(t.id, `${me.email}#${role}`, role); toast.success(`Approved as ${role}`); }}><Check /> Approve</Button>
              <Button size="sm" variant="secondary" disabled={!canApprove} onClick={() => { reject(t.id, `${me.email}#${role}`); toast("Rejected — funds returned"); }}><X /> Reject</Button>
            </div>
          </div>
        ))}
        {!review.length && <div className="p-10 text-center text-sm text-muted-foreground">No withdrawals awaiting approval.</div>}
      </div>
      <div className="panel mt-4 overflow-x-auto">
        <div className="border-b border-border/60 p-4 font-medium">Transaction monitoring</div>
        <table className="w-full min-w-[800px] text-[13px]">
          <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-4 py-2.5 font-normal">Time</th><th className="font-normal">ID</th><th className="font-normal">Type</th><th className="text-right font-normal">Amount</th><th className="px-3 font-normal">Risk score</th><th className="px-4 font-normal">Status</th></tr></thead>
          <tbody>
            {txs.slice(0, 25).map((t) => {
              const usd = valueUSD(t.currency, t.amount);
              const score = Math.min(99, Math.round((usd / 3000) ** 0.6 + (t.type === "withdrawal" ? 15 : 0)));
              return (
                <tr key={t.id} className="border-t border-border/60">
                  <td className="num px-4 py-2.5 text-muted-foreground">{fmtDateTime(t.ts)}</td>
                  <td className="num text-[11px] text-muted-foreground">{t.id}</td>
                  <td className="capitalize">{t.type}</td>
                  <td className="num text-right">{fmtQty(t.amount)} {t.currency}</td>
                  <td className="px-3"><span className={cn("num rounded px-1.5 py-0.5 text-xs", score > 60 ? "bg-danger-soft text-danger" : score > 30 ? "bg-warning-soft text-warning" : "bg-success-soft text-success")}>{score}</span></td>
                  <td className="px-4"><StatusBadge status={t.status} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminLedger() {
  const ledger = useAccount((s) => s.ledger);
  const recon = useMemo(() => {
    const byAcct: Record<string, Record<string, number>> = {};
    ledger.forEach((e) => {
      const acct = e.account.startsWith("user:invest:") ? "user:invest" : e.account;
      byAcct[acct] = byAcct[acct] ?? {};
      byAcct[acct][e.asset] = (byAcct[acct][e.asset] ?? 0) + e.amount;
    });
    const net: Record<string, number> = {};
    ledger.forEach((e) => (net[e.asset] = (net[e.asset] ?? 0) + e.amount));
    return { byAcct, net };
  }, [ledger]);
  const assets = Object.keys(recon.net).slice(0, 14);
  const accts = Object.keys(recon.byAcct).sort();
  return (
    <div>
      <H title="Ledger & reconciliation" desc="Double-entry trial balance. Every asset must net to zero across all accounts." />
      <div className="panel overflow-x-auto">
        <table className="w-full min-w-[900px] text-[12px]">
          <thead><tr className="text-left text-muted-foreground"><th className="px-4 py-2.5 font-normal">Account</th>{assets.map((a) => <th key={a} className="px-2 text-right font-normal">{a.split(".")[0]}</th>)}</tr></thead>
          <tbody>
            {accts.map((acct) => (
              <tr key={acct} className="border-t border-border/60">
                <td className="num px-4 py-2">{acct}</td>
                {assets.map((a) => { const v = recon.byAcct[acct][a] ?? 0; return <td key={a} className={cn("num px-2 text-right", v > 0 ? "text-foreground" : v < 0 ? "text-muted-foreground" : "text-muted-foreground/40")}>{v ? fmtQty(v) : "·"}</td>; })}
              </tr>
            ))}
            <tr className="border-t-2 border-border bg-surface-2/60 font-medium">
              <td className="px-4 py-2">Net (must be 0)</td>
              {assets.map((a) => <td key={a} className={cn("num px-2 text-right", Math.abs(recon.net[a]) < 1e-6 ? "text-success" : "text-danger")}>{Math.abs(recon.net[a]) < 1e-6 ? "0 ✓" : fmtQty(recon.net[a])}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">There is no function to edit balances directly. Corrections are made only through balanced, approved adjustment postings with a full audit trail.</p>
    </div>
  );
}

export function AdminProducts() {
  const me = useAccount((s) => s.user)!;
  const log = useAccount((s) => s.log);
  const { role } = useOutletContext<Ctx>();
  const can = ["Super administrator", "Trading operations"].includes(role);
  const classes = Array.from(new Set(INSTRUMENTS.map((i) => i.assetClass))) as AssetClass[];
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() => Object.fromEntries(classes.map((c) => [c, true])));
  const [jur, setJur] = useState("Nigeria");
  const RULES: Record<string, Partial<Record<AssetClass, string>>> = {
    Nigeria: { future: "Professional only", forex: "1:30 retail cap" },
    "United Kingdom": { crypto: "Crypto derivatives prohibited for retail", forex: "1:30 retail cap", future: "Appropriateness required" },
    "European Union": { forex: "1:30 retail cap", crypto: "MiCA-licensed CASP only" },
    "United States": { crypto: "State-by-state availability", forex: "1:50 cap, NFA member only", bond: "Available" },
  };
  return (
    <div>
      <H title="Products & markets" desc="Market configuration and jurisdiction rules engine.">
        <Select value={jur} onValueChange={setJur}><SelectTrigger className="w-48 bg-surface"><SelectValue /></SelectTrigger><SelectContent>{Object.keys(RULES).map((j) => <SelectItem key={j} value={j}>{j}</SelectItem>)}</SelectContent></Select>
      </H>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {classes.map((c) => (
          <div key={c} className="panel p-5">
            <div className="flex items-center justify-between"><div className="font-medium">{ASSET_CLASS_LABEL[c]}</div>
              <Switch checked={enabled[c]} disabled={!can} onCheckedChange={(v) => { setEnabled((e) => ({ ...e, [c]: v })); log("admin.market", `${c} ${v ? "enabled" : "halted"} by ${role}`, me.email); toast(`${ASSET_CLASS_LABEL[c]} ${v ? "enabled" : "trading halted"} (demo)`); }} />
            </div>
            <div className="mt-1 text-xs text-muted-foreground">{INSTRUMENTS.filter((i) => i.assetClass === c).length} instruments · {enabled[c] ? "Trading enabled" : "Halted"}</div>
            <div className="mt-3 flex -space-x-2">{INSTRUMENTS.filter((i) => i.assetClass === c).slice(0, 7).map((i) => <AssetIcon key={i.id} inst={i} size={26} className="ring-2 ring-card" />)}</div>
            <div className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-xs"><span className="text-muted-foreground">{jur}: </span>{RULES[jur][c] ?? "Standard eligibility"}</div>
          </div>
        ))}
      </div>
      {!can && <p className="mt-2 text-xs text-muted-foreground">Only Super administrator or Trading operations can change market configuration.</p>}
    </div>
  );
}

export function AdminAudit() {
  const audit = useAccount((s) => s.audit);
  const [q, setQ] = useState("");
  const list = audit.filter((a) => (a.action + a.detail + a.actor).toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <H title="Audit log" desc="Append-only record of client and operator actions.">
        <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter events" className="w-64 bg-surface pl-9" /></div>
      </H>
      <div className="panel overflow-x-auto">
        <table className="w-full min-w-[800px] text-[13px]">
          <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-4 py-2.5 font-normal">Timestamp</th><th className="font-normal">Actor</th><th className="font-normal">Action</th><th className="px-4 font-normal">Detail</th></tr></thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.id} className="border-t border-border/60">
                <td className="num px-4 py-2 text-muted-foreground">{fmtDateTime(a.ts)}</td>
                <td className="text-xs">{a.actor}</td>
                <td><span className="num rounded bg-surface-2 px-1.5 py-0.5 text-[11px]">{a.action}</span></td>
                <td className="px-4 text-muted-foreground">{a.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
