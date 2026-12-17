import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Fingerprint, ArrowLeftRight, Vault, Server, Send, KeyRound, Hourglass, Users, Radio, ShieldCheck, Check } from "lucide-react";
import { fadeUp, SectionHead, Split, Photo, Chip, FlowSteps } from "@/components/visuals";
import { PageHero, HeroCtas, CtaBand } from "./shared";
import { cn } from "@/lib/utils";

const RINGS = [
  { key: "ops", icon: Server, name: "Operations", color: "#38bdf8", items: ["Least-privilege staff access", "Penetration testing", "Incident response", "Backups & disaster recovery"] },
  { key: "custody", icon: Vault, name: "Custody", color: "#34d399", items: ["Qualified custodian partners", "Cold storage & policy signing", "Segregated client assets", "We never request seed phrases"] },
  { key: "tx", icon: ArrowLeftRight, name: "Transactions", color: "#f472b6", items: ["Address allowlist + 24h hold", "Four-eyes approval ≥ $10k", "Sanctions & PEP screening", "Real-time risk scoring"] },
  { key: "id", icon: Fingerprint, name: "Identity", color: "#a78bfa", items: ["Passkeys (phishing-resistant)", "Authenticator-app MFA", "Device & session management", "Suspicious-login detection"] },
];

function DefenceRings() {
  const [active, setActive] = useState(3);
  const r = RINGS[active];
  return (
    <div className="grid items-center gap-8 sm:grid-cols-[1fr_0.8fr]">
      <div className="relative mx-auto aspect-square w-full max-w-[380px]">
        {RINGS.map((ring, i) => {
          const inset = i * 12;
          const on = i === active;
          return (
            <button
              key={ring.key}
              onClick={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
              aria-label={ring.name}
              className="absolute rounded-full border-2 transition-all duration-300"
              style={{ inset: `${inset}%`, borderColor: on ? ring.color : "hsl(var(--border))", background: on ? `${ring.color}14` : "transparent", boxShadow: on ? `0 0 40px ${ring.color}55, inset 0 0 30px ${ring.color}22` : "none" }}
            >
              <span className="absolute left-1/2 top-0 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 whitespace-nowrap rounded-full border bg-background px-2 py-0.5 text-[10px]" style={{ borderColor: on ? ring.color : "hsl(var(--border))", color: on ? ring.color : undefined }}>
                <ring.icon className="h-3 w-3" />{ring.name}
              </span>
            </button>
          );
        })}
        <div className="pointer-events-none absolute inset-[40%] grid place-items-center rounded-full bg-gradient-to-br from-primary to-success shadow-[0_0_60px_hsl(var(--primary)/0.6)]">
          <ShieldCheck className="h-8 w-8 text-white" />
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={r.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          <div className="flex items-center gap-2 text-sm font-medium" style={{ color: r.color }}><r.icon className="h-4 w-4" />Layer {4 - active} · {r.name}</div>
          <ul className="mt-4 space-y-3">
            {r.items.map((it) => <li key={it} className="flex items-start gap-2.5 text-[14px]"><Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: r.color }} />{it}</li>)}
          </ul>
          <div className="mt-5 text-[11px] text-muted-foreground">Tap a ring to explore each layer.</div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

const LOG = [
  ["auth.login", "passkey · Lagos, NG · Chrome", "ok"],
  ["order.placed", "BUY 0.25 BTC-USD limit 95,000", "ok"],
  ["allowlist.add", "bc1q…8f2k · hold until +24h", "warn"],
  ["withdrawal.request", "$12,500 USD → bank ••4821", "warn"],
  ["approval.granted", "risk_officer · 1 of 2", "ok"],
  ["approval.granted", "treasury · 2 of 2 · released", "ok"],
  ["ledger.post", "4 entries · balanced Δ=0", "ok"],
  ["session.revoked", "iPhone 15 · by user", "ok"],
  ["auth.blocked", "impossible travel · 2 locations", "bad"],
] as const;

function AuditStream() {
  const [n, setN] = useState(4);
  useEffect(() => {
    const t = window.setInterval(() => setN((v) => (v >= LOG.length + 3 ? 4 : v + 1)), 1600);
    return () => window.clearInterval(t);
  }, []);
  const rows = Array.from({ length: Math.min(n, LOG.length) }, (_, i) => LOG[i]).slice(-6);
  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-[#0a0b0f] shadow-[0_40px_80px_-30px_hsl(var(--primary)/0.35)]">
      <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3 text-[12px]"><span className="relative flex h-2 w-2"><span className="absolute h-2 w-2 animate-ping rounded-full bg-success" /><span className="h-2 w-2 rounded-full bg-success" /></span>audit.log <span className="ml-auto text-muted-foreground">append-only · hash-chained (demo)</span></div>
      <div className="h-[290px] space-y-1 p-4 font-mono text-[12px]">
        <AnimatePresence initial={false}>
          {rows.map(([ev, detail, st], i) => (
            <motion.div key={ev + detail} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex gap-3 rounded-lg px-2 py-1.5 hover:bg-surface/60">
              <span className="text-muted-foreground/60">{String(9 + i).padStart(2, "0")}:{String(12 + i * 3).padStart(2, "0")}:0{i}</span>
              <span className={cn(st === "ok" ? "text-success" : st === "warn" ? "text-warning" : "text-danger")}>{ev}</span>
              <span className="truncate text-muted-foreground">{detail}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

function RiskGauge() {
  const score = 18;
  const a = (score / 100) * Math.PI;
  const x = 120 - Math.cos(a) * 90, y = 120 - Math.sin(a) * 90;
  return (
    <div className="panel rounded-3xl p-6">
      <svg viewBox="0 0 240 140" className="mx-auto w-full max-w-[300px]">
        <defs><linearGradient id="rg" x1="0" x2="1"><stop offset="0" stopColor="hsl(var(--success))" /><stop offset="0.5" stopColor="hsl(var(--warning))" /><stop offset="1" stopColor="hsl(var(--danger))" /></linearGradient></defs>
        <path d="M30,120 A90,90 0 0 1 210,120" fill="none" stroke="url(#rg)" strokeWidth="14" strokeLinecap="round" />
        <line x1="120" y1="120" x2={x} y2={y} stroke="hsl(var(--foreground))" strokeWidth="3" strokeLinecap="round" />
        <circle cx="120" cy="120" r="7" fill="hsl(var(--foreground))" />
        <text x="120" y="100" textAnchor="middle" fontSize="22" fontWeight="600" fill="hsl(var(--foreground))">{score}</text>
      </svg>
      <div className="text-center text-sm">Transaction risk score · <span className="text-success">Low</span></div>
      <div className="mt-5 space-y-2 text-[13px]">
        {[["Known device", true], ["Allowlisted destination", true], ["Velocity within limits", true], ["Sanctions screening", true]].map(([t, ok]) => (
          <div key={t as string} className="flex items-center justify-between"><span className="text-muted-foreground">{t as string}</span><span className={ok ? "text-success" : "text-danger"}>{ok ? "Pass" : "Fail"}</span></div>
        ))}
      </div>
    </div>
  );
}

export default function SecurityPage() {
  return (
    <>
      <PageHero
        eyebrow={<>Security <span className="text-primary">& custody</span></>}
        title={<>Your assets,<br /><span className="text-gradient">protected by design.</span></>}
        body="Layered controls across identity, transactions, custody and operations — with clear separation between platform controls, partner protections and legal investor protections."
        visual={<DefenceRings />}
      >
        <HeroCtas secondary={{ to: "/disclosures", label: "Read disclosures" }} />
      </PageHero>

      <section className="border-y border-border/60 bg-surface/30 py-28">
        <div className="container">
          <SectionHead eyebrow={<>Withdrawal <span className="text-primary">protection</span></>} title="Five checkpoints before money leaves." body="Even with your password, an attacker would still face a passkey, a 24-hour address hold and a second human approver." />
          <FlowSteps
            className="mt-16"
            steps={[
              { icon: Send, title: "Request", body: "Amount and destination entered." },
              { icon: KeyRound, title: "MFA confirm", body: "Passkey or authenticator code." },
              { icon: Hourglass, title: "24h address hold", body: "New addresses wait a full day." },
              { icon: Users, title: "Dual approval", body: "Two distinct roles for ≥ $10k." },
              { icon: Radio, title: "Released", body: "Broadcast and posted to the ledger." },
            ]}
          />
        </div>
      </section>

      <Split
        eyebrow={<>Immutable <span className="text-primary">audit trail</span></>}
        title="Every action leaves a permanent record."
        body="Every client and operator action is recorded in an append-only log that cannot be silently altered — and you can see your own history at any time."
        visual={<AuditStream />}
      />

      <Split
        reverse
        eyebrow={<>Continuous <span className="text-primary">monitoring</span></>}
        title="Risk scored on every transaction."
        body="Transaction risk scoring, fraud detection, sanctions and PEP screening, and behavioural analytics run before money moves, not after."
        visual={<RiskGauge />}
      />

      <section className="container py-16">
        <Photo src="/images/servers.jpg" alt="Server racks in a data centre" className="aspect-[21/9]">
          <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/40 to-transparent" />
          <div className="absolute left-0 top-1/2 max-w-md -translate-y-1/2 p-8 md:p-12">
            <div className="label-xs text-primary">Encryption & resilience</div>
            <h3 className="mt-3 text-3xl font-semibold tracking-tight">Encrypted everywhere. Recoverable always.</h3>
            <p className="mt-3 text-sm text-muted-foreground">Data encrypted at rest and in transit, managed secrets, independent testing and tested recovery plans.</p>
          </div>
          <Chip className="right-8 top-8 hidden md:block" delay={0.3}><div className="text-[11px] text-muted-foreground">At rest</div><div className="font-medium">AES-256</div></Chip>
          <Chip className="bottom-8 right-24 hidden md:block" delay={0.5}><div className="text-[11px] text-muted-foreground">In transit</div><div className="font-medium">TLS 1.3</div></Chip>
        </Photo>
        <motion.p {...fadeUp} className="mt-4 text-center text-[11px] text-muted-foreground">Describes the target production design. This demo does not hold real assets.</motion.p>
      </section>

      <CtaBand title="Security you can see." body="Turn on passkeys, allowlists and session controls in your demo account." secondary={{ to: "/login", label: "Explore the demo" }} />
    </>
  );
}
