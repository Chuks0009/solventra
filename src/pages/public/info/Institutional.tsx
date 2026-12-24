import { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Clock, UserCog, ShieldCheck, Landmark, Send, Code2, Webhook, KeyRound, Gauge, Lock, Headphones, FileBarChart, Briefcase } from "lucide-react";
import { fadeUp, SectionHead, Split, Photo, Chip, Cube } from "@/components/visuals";
import { PageHero, HeroCtas, CtaBand } from "./shared";
import { cn } from "@/lib/utils";

function ApprovalChain() {
  const steps = [
    { icon: UserCog, who: "A. Okafor", role: "Trader · initiator", what: "Withdraw $250,000 USD to allowlisted bank", state: "done", t: "09:12" },
    { icon: ShieldCheck, who: "M. Chen", role: "Risk officer", what: "Approved · limits & screening passed", state: "done", t: "09:20" },
    { icon: Landmark, who: "S. Patel", role: "Treasury", what: "Second approval required", state: "pending", t: "—" },
    { icon: Send, who: "System", role: "Execution & audit", what: "Released after quorum · immutable log", state: "locked", t: "—" },
  ];
  return (
    <div className="panel relative rounded-3xl p-6 shadow-[0_40px_80px_-30px_hsl(var(--primary)/0.35)]">
      <div className="flex items-center justify-between">
        <div><div className="text-sm font-medium">Withdrawal request #W-2041</div><div className="text-[11px] text-muted-foreground">Policy: 2 approvals from distinct roles</div></div>
        <span className="rounded-full bg-warning/15 px-2.5 py-1 text-[11px] text-warning">1 of 2 approved</span>
      </div>
      <div className="relative mt-6">
        <div className="absolute bottom-6 left-5 top-6 w-px bg-gradient-to-b from-success via-primary to-border" />
        {steps.map((s, i) => (
          <motion.div key={s.who} initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 + i * 0.15 }} className="relative flex gap-4 pb-6 last:pb-0">
            <span className={cn("relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full border", s.state === "done" ? "border-success/50 bg-success/15 text-success" : s.state === "pending" ? "border-warning/50 bg-warning/15 text-warning" : "border-border bg-surface-2 text-muted-foreground")}>
              {s.state === "pending" && <span className="absolute inset-0 animate-ping rounded-full border border-warning/50" />}
              <s.icon className="h-4 w-4" />
            </span>
            <div className="flex-1">
              <div className="flex items-center gap-2 text-sm"><span className="font-medium">{s.who}</span><span className="text-[11px] text-muted-foreground">{s.role}</span><span className="ml-auto font-mono text-[11px] text-muted-foreground">{s.t}</span></div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">{s.state === "done" ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : s.state === "pending" ? <Clock className="h-3.5 w-3.5 text-warning" /> : <Lock className="h-3.5 w-3.5" />}{s.what}</div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

const CODE = {
  REST: [
    ["c", "# Place a limit order"],
    ["k", "curl"], ["t", " -X POST https://api.solventra.example/v1/orders \\"],
    ["t", '  -H "Authorization: Bearer $SOLVENTRA_API_KEY" \\'],
    ["t", "  -d '{"],
    ["s", '    "instrument": "BTC-USD",'],
    ["s", '    "side": "buy", "type": "limit",'],
    ["s", '    "qty": "0.50", "price": "95000",'],
    ["s", '    "tif": "GTC", "client_id": "desk-7-0912"'],
    ["t", "  }'"],
  ],
  WebSocket: [
    ["c", "// Stream fills and balances"],
    ["k", "const"], ["t", " ws = new WebSocket(\"wss://stream.solventra.example\");"],
    ["t", "ws.send(JSON.stringify({"],
    ["s", '  op: "subscribe",'],
    ["s", '  channels: ["orders", "fills", "balances"],'],
    ["t", "}));"],
    ["t", "ws.onmessage = (e) => book(JSON.parse(e.data));"],
  ],
} as const;

function ApiPanel() {
  const [tab, setTab] = useState<keyof typeof CODE>("REST");
  const lines: string[] = [];
  let cur = "";
  CODE[tab].forEach(([k, t], i, arr) => {
    const span = `<span class="${k === "c" ? "text-muted-foreground" : k === "k" ? "text-primary" : k === "s" ? "text-success" : ""}">${t.replace(/</g, "&lt;")}</span>`;
    cur += span;
    if (k !== "k" || i === arr.length - 1) { lines.push(cur); cur = ""; }
  });
  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-[#0a0b0f] shadow-[0_40px_80px_-30px_hsl(var(--primary)/0.4)]">
      <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-danger/70" /><span className="h-2.5 w-2.5 rounded-full bg-warning/70" /><span className="h-2.5 w-2.5 rounded-full bg-success/70" />
        <div className="ml-4 flex gap-1">{(Object.keys(CODE) as (keyof typeof CODE)[]).map((k) => <button key={k} onClick={() => setTab(k)} className={cn("rounded-md px-2.5 py-1 text-[12px]", tab === k ? "bg-surface-2 text-foreground" : "text-muted-foreground")}>{k}</button>)}</div>
        <span className="ml-auto text-[10px] text-muted-foreground">Illustrative API</span>
      </div>
      <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-6">
        {lines.map((l, i) => <div key={tab + i} className="flex"><span className="mr-4 w-5 select-none text-right text-muted-foreground/50">{i + 1}</span><span dangerouslySetInnerHTML={{ __html: l }} /></div>)}
      </pre>
      <div className="border-t border-border/60 px-5 py-3 font-mono text-[12px]"><span className="text-success">201 Created</span> <span className="text-muted-foreground">· {"{"} "status": "accepted", "id": "ord_8f2c…" {"}"} · 38ms</span></div>
    </div>
  );
}

function TreasuryFlow() {
  const left = [{ t: "USD receipts", y: 50, c: "#a78bfa" }, { t: "EUR receipts", y: 130, c: "#38bdf8" }, { t: "NGN collections", y: 210, c: "#34d399" }];
  const right = [{ t: "Money-market sweep", y: 40 }, { t: "FX conversion", y: 130 }, { t: "Supplier payouts", y: 220 }];
  return (
    <div className="panel rounded-3xl p-6">
      <svg viewBox="0 0 560 260" className="h-auto w-full">
        {left.map((l) => right.map((r, j) => (
          <path key={l.t + j} d={`M140,${l.y} C260,${l.y} 300,${r.y} 420,${r.y}`} fill="none" stroke={l.c} strokeOpacity={0.35} strokeWidth={6 + j * 2} />
        )))}
        {left.map((l) => <path key={l.t} d={`M140,${l.y} C260,${l.y} 300,130 420,130`} fill="none" stroke={l.c} strokeWidth="1.5" strokeDasharray="4 8" className="animate-dash" />)}
        {left.map((l) => (
          <g key={l.t}><rect x="0" y={l.y - 16} width="140" height="32" rx="10" fill="hsl(var(--surface-2))" stroke={l.c} strokeOpacity="0.6" /><text x="70" y={l.y + 4} textAnchor="middle" fontSize="11" fill="hsl(var(--foreground))">{l.t}</text></g>
        ))}
        {right.map((r) => (
          <g key={r.t}><rect x="420" y={r.y - 16} width="140" height="32" rx="10" fill="hsl(var(--surface-2))" stroke="hsl(var(--border))" /><text x="490" y={r.y + 4} textAnchor="middle" fontSize="11" fill="hsl(var(--foreground))">{r.t}</text></g>
        ))}
        <circle cx="280" cy="130" r="30" fill="hsl(var(--primary) / 0.2)" stroke="hsl(var(--primary))" />
        <text x="280" y="134" textAnchor="middle" fontSize="11" fontWeight="600" fill="hsl(var(--foreground))">Treasury</text>
      </svg>
    </div>
  );
}

export default function Institutional() {
  return (
    <>
      <PageHero
        eyebrow={<>Institutional <span className="text-primary">& corporate</span></>}
        title={<>Infrastructure<br /><span className="text-gradient">for institutions.</span></>}
        body="Institutional brokerage, digital-asset custody, treasury management and API access — with multi-user approvals and dedicated relationship managers."
        visual={
          <div className="relative">
            <Photo src="/images/towers.jpg" alt="Glass office towers seen from below" className="aspect-[4/3.4]" />
            <Chip className="-left-6 top-10" delay={0.5}><div className="text-[11px] text-muted-foreground">Approval quorum</div><div className="flex items-center gap-2 font-medium"><span className="flex -space-x-2">{["AO", "MC", "SP"].map((a, i) => <span key={a} className={cn("grid h-7 w-7 place-items-center rounded-full border-2 border-card text-[9px] font-semibold", ["bg-primary", "bg-success text-background", "bg-surface-3"][i])}>{a}</span>)}</span>2 of 3</div></Chip>
            <Chip className="-right-4 bottom-12" delay={0.7}><div className="text-[11px] text-muted-foreground">API latency (demo)</div><div className="text-xl font-semibold">38 ms</div></Chip>
          </div>
        }
      >
        <HeroCtas secondary={{ to: "/contact", label: "Speak to sales" }} />
      </PageHero>

      <Split
        eyebrow={<>Multi-user <span className="text-primary">approvals</span></>}
        title="No single person can move your money."
        body="Granular roles and four-eyes approval for withdrawals, new addresses, limit changes and user management — every step recorded in an immutable audit log."
        points={[
          { icon: UserCog, title: "Granular roles", body: "Trader, approver, viewer, admin." },
          { icon: ShieldCheck, title: "Policy engine", body: "Thresholds per asset and amount." },
        ]}
        visual={<ApprovalChain />}
      />

      <Split
        reverse
        className="border-y border-border/60 bg-surface/30"
        eyebrow={<>API <span className="text-primary">access</span></>}
        title="Programmatic access to everything."
        body="REST and streaming APIs for trading, reporting and account management, with scoped keys, IP allowlists and idempotent requests."
        points={[
          { icon: Code2, title: "REST & WebSocket" },
          { icon: Webhook, title: "Webhooks for events" },
          { icon: KeyRound, title: "Scoped API keys" },
          { icon: Gauge, title: "Rate-limit dashboards" },
        ]}
        visual={<ApiPanel />}
      />

      <Split
        eyebrow={<>Treasury <span className="text-primary">management</span></>}
        title="Put idle balances to work."
        body="Consolidate multi-currency receipts, convert at transparent spreads and sweep surplus cash into money-market products automatically."
        visual={<TreasuryFlow />}
      />

      <section className="container py-24">
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <motion.div {...fadeUp} className="relative flex h-[380px] items-center justify-center">
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"><Cube size={140} icon={Lock} /></div>
            {[{ t: "Fund A", x: "8%", y: "10%" }, { t: "Treasury", x: "72%", y: "16%" }, { t: "Client omnibus", x: "4%", y: "72%" }, { t: "Prop desk", x: "70%", y: "76%" }].map((v, i) => (
              <Chip key={v.t} style={{ left: v.x, top: v.y }} delay={0.2 + i * 0.1}><div className="flex items-center gap-2 text-[13px]"><Lock className="h-3.5 w-3.5 text-success" />{v.t}</div><div className="text-[10px] text-muted-foreground">Segregated vault</div></Chip>
            ))}
          </motion.div>
          <SectionHead
            align="left"
            eyebrow={<>Digital-asset <span className="text-primary">custody</span></>}
            title="Segregated vaults for every entity."
            body="Separate cold-storage vaults per fund, desk or client, with policy-based signing and qualified custodian partners."
          />
        </div>
      </section>

      <section className="container pb-12">
        <Photo src="/images/team.jpg" alt="Relationship team in a meeting" className="aspect-[21/9]">
          <div className="absolute bottom-0 left-0 p-8 md:p-12">
            <div className="label-xs text-primary">Relationship management</div>
            <h3 className="mt-3 max-w-lg text-3xl font-semibold tracking-tight">A dedicated team that knows your book.</h3>
            <div className="mt-6 flex flex-wrap gap-2">
              {[[Headphones, "Priority support"], [FileBarChart, "Custom reporting"], [Briefcase, "Institutional pricing"]].map(([I, t]) => {
                const Icon = I as typeof Headphones;
                return <span key={t as string} className="glass flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px]"><Icon className="h-3.5 w-3.5 text-primary" />{t as string}</span>;
              })}
            </div>
          </div>
        </Photo>
      </section>

      <CtaBand title="Built for how institutions work." body="Talk to our team about brokerage, custody, treasury or API access." primary={{ to: "/contact", label: "Contact sales" }} secondary={{ to: "/login", label: "Explore the demo" }} />
    </>
  );
}
