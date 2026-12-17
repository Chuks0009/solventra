import { useMemo } from "react";
import { motion } from "framer-motion";
import { Network, ScanLine, ShieldAlert, CheckCircle2, Coins, Lock, Snowflake, Flame, Thermometer, KeyRound, AlertTriangle, Copy, Ban } from "lucide-react";
import { AssetIcon, ChangeText, FlashPrice, SimBadge } from "@/components/common";
import { fadeUp, SectionHead, Split, Orbit, Cube, FlowSteps } from "@/components/visuals";
import { INSTRUMENTS, INSTRUMENT_MAP } from "@/data/instruments";
import { EARN } from "@/data/products";
import { useMarket, changePct } from "@/store/market";
import { fmtPct } from "@/lib/format";
import { PageHero, HeroCtas, CtaBand } from "./shared";
import { cn } from "@/lib/utils";

const NETWORKS = [
  { s: "ETH", c: "#8c8cff" }, { s: "SOL", c: "#14f195" }, { s: "BNB", c: "#f3ba2f" }, { s: "TRX", c: "#ff3b30" },
  { s: "POL", c: "#8247e5" }, { s: "ARB", c: "#28a0f0" }, { s: "OP", c: "#ff0420" }, { s: "AVAX", c: "#e84142" }, { s: "BASE", c: "#0052ff" },
];

function DepthChart() {
  const p = useMarket((s) => s.quotes["BTC-USD"].price);
  const W = 560, H = 240, levels = 30;
  const bids = Array.from({ length: levels }, (_, i) => ({ px: p - (i + 1) * 18, cum: 0 }));
  const asks = Array.from({ length: levels }, (_, i) => ({ px: p + (i + 1) * 18, cum: 0 }));
  let cb = 0, ca = 0;
  bids.forEach((b, i) => { cb += 0.4 + Math.abs(Math.sin(i * 1.7)) * 1.6; b.cum = cb; });
  asks.forEach((a, i) => { ca += 0.4 + Math.abs(Math.cos(i * 1.3)) * 1.5; a.cum = ca; });
  const maxC = Math.max(cb, ca);
  const x = (px: number) => ((px - (p - levels * 18)) / (levels * 36)) * W;
  const y = (c: number) => H - (c / maxC) * (H - 20);
  const bidPath = `M${x(p)},${H} ` + bids.map((b) => `L${x(b.px)},${y(b.cum)}`).join(" ") + ` L0,${H}Z`;
  const askPath = `M${x(p)},${H} ` + asks.map((a) => `L${x(a.px)},${y(a.cum)}`).join(" ") + ` L${W},${H}Z`;
  return (
    <div className="panel rounded-3xl p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2"><AssetIcon inst={INSTRUMENT_MAP["BTC-USD"]} size={26} /><div><div className="text-sm font-medium">BTC/USD depth</div><div className="text-[11px] text-muted-foreground">Cumulative bids & asks</div></div></div>
        <SimBadge />
      </div>
      <svg viewBox={`0 0 ${W} ${H + 20}`} className="mt-4 h-auto w-full">
        <path d={bidPath} fill="hsl(var(--success) / 0.2)" stroke="hsl(var(--success))" strokeWidth="1.5" />
        <path d={askPath} fill="hsl(var(--danger) / 0.2)" stroke="hsl(var(--danger))" strokeWidth="1.5" />
        <line x1={x(p)} x2={x(p)} y1="0" y2={H} stroke="hsl(var(--foreground))" strokeDasharray="3 3" opacity="0.6" />
        <text x={x(p)} y={H + 16} fontSize="11" textAnchor="middle" fill="hsl(var(--foreground))">{p.toFixed(2)}</text>
        <text x="8" y="16" fontSize="11" fill="hsl(var(--success))">Bids</text>
        <text x={W - 8} y="16" fontSize="11" textAnchor="end" fill="hsl(var(--danger))">Asks</text>
      </svg>
      <div className="mt-3 grid grid-cols-3 gap-3 text-center text-xs">
        {[["Spread", "$18.00"], ["Funding (perp)", "+0.010%"], ["Liq. price shown", "Always"]].map(([k, v]) => <div key={k} className="rounded-xl bg-surface-2 py-2.5"><div className="text-muted-foreground">{k}</div><div className="mt-0.5 font-medium">{v}</div></div>)}
      </div>
    </div>
  );
}

function DepositMock() {
  return (
    <div className="relative mx-auto max-w-md">
      <div className="panel rounded-3xl p-6 shadow-[0_40px_80px_-30px_hsl(var(--primary)/0.4)]">
        <div className="flex items-center justify-between"><div className="font-medium">Deposit USDC</div><SimBadge label="Demo" /></div>
        <div className="mt-5 text-xs text-muted-foreground">Network</div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {["Ethereum", "Solana", "Base", "Arbitrum", "Polygon", "TRON"].map((n, i) => (
            <div key={n} className={cn("rounded-xl border px-2 py-2 text-center text-[12px]", i === 1 ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground", i === 5 && "opacity-40 line-through")}>{n}</div>
          ))}
        </div>
        <div className="mt-5 text-xs text-muted-foreground">Your Solana deposit address</div>
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-3 font-mono text-[12px]">
          <span className="truncate">DEMO7xQ…k9Lp2vNexoraDemoAddr</span><Copy className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </div>
        <div className="mt-4 flex gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-[12px] text-warning">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Only send USDC on Solana. Other assets or networks may be lost. Demo address — do not send real funds.
        </div>
        <div className="mt-4 flex items-center justify-between text-[12px]"><span className="text-muted-foreground">Confirmations</span><span>32 slots · ~15s</span></div>
      </div>
      <div className="glass absolute -right-6 -top-5 flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] shadow-xl"><Ban className="h-3.5 w-3.5 text-danger" /> TRON deposits paused</div>
    </div>
  );
}

export default function Crypto() {
  const quotes = useMarket((s) => s.quotes);
  const coins = useMemo(() => INSTRUMENTS.filter((i) => i.assetClass === "crypto" && i.category !== "Stablecoin"), []);
  const cats = Array.from(new Set(coins.map((c) => c.category ?? "Other")));
  const staking = EARN.filter((e) => e.kind === "Staking");

  return (
    <>
      <PageHero
        eyebrow={<>Cryptocurrency <span className="text-primary">markets</span></>}
        title={<>A complete<br /><span className="text-gradient">digital-asset exchange.</span></>}
        body="Spot, margin and perpetuals where permitted, multi-network wallets, and a dynamically discovered asset catalogue — not a hand-maintained coin list."
        visual={
          <Orbit
            center={<div className="relative"><div className="absolute inset-0 animate-pulse rounded-full bg-[#f7931a]/40 blur-2xl" /><AssetIcon inst={INSTRUMENT_MAP["BTC-USD"]} size={110} className="relative" /></div>}
            rings={[
              { duration: 50, items: NETWORKS.slice(0, 4).map((n) => <AssetIcon key={n.s} symbol={n.s} color={n.c} size={40} />) },
              { duration: 70, reverse: true, items: NETWORKS.slice(4).map((n) => <AssetIcon key={n.s} symbol={n.s} color={n.c} size={40} />) },
            ]}
          />
        }
      >
        <HeroCtas secondary={{ to: "/markets", label: "View crypto prices" }} />
        <div className="mt-10 flex items-center gap-6 text-sm">
          {["BTC-USD", "ETH-USD", "SOL-USD"].map((id) => (
            <div key={id}><div className="text-xs text-muted-foreground">{INSTRUMENT_MAP[id].symbol}</div><FlashPrice value={quotes[id].price} decimals={2} prefix="$" className="font-medium" /> <ChangeText value={changePct(quotes[id])} className="text-xs" /></div>
          ))}
        </div>
      </PageHero>

      {/* Coin cloud */}
      <section className="container py-24">
        <SectionHead eyebrow={<>{coins.length}+ assets <span className="text-primary">at launch</span></>} title="Every sector of the digital economy." body="Layer 1s, Layer 2s, DeFi, AI, payments and infrastructure, organised by sector with live simulated prices." />
        <div className="mx-auto mt-14 flex max-w-5xl flex-wrap items-center justify-center gap-x-5 gap-y-6">
          {coins.map((c, i) => {
            const size = i < 3 ? 76 : i < 8 ? 60 : i < 16 ? 50 : 42;
            return (
              <motion.div key={c.id} initial={{ opacity: 0, scale: 0.5 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.025, type: "spring", stiffness: 200, damping: 18 }} className="flex flex-col items-center" style={{ animation: `float ${5 + (i % 4)}s ease-in-out ${i * 0.2}s infinite` }}>
                <AssetIcon inst={c} size={size} />
                <div className="mt-1.5 text-[11px] font-medium">{c.symbol}</div>
                <ChangeText value={changePct(quotes[c.id])} className="text-[10px]" />
              </motion.div>
            );
          })}
        </div>
        <div className="mt-10 flex flex-wrap justify-center gap-2">{cats.map((c) => <span key={c} className="rounded-full border border-border px-3 py-1 text-[12px] text-muted-foreground">{c}</span>)}</div>
      </section>

      {/* Network-aware transfers */}
      <section className="border-y border-border/60 bg-surface/30 py-28">
        <div className="container">
          <SectionHead eyebrow={<>Network-aware <span className="text-primary">transfers</span></>} title="Every transfer checked before it moves." body="Each asset shows its supported networks, contract addresses and deposit or withdrawal status — so funds never go to the wrong chain." />
          <FlowSteps
            className="mt-16"
            steps={[
              { icon: Coins, title: "Choose asset", body: "Supported networks listed per asset." },
              { icon: Network, title: "Pick network", body: "Fees, timing and status shown live." },
              { icon: ScanLine, title: "Address check", body: "Format, allowlist and screening checks." },
              { icon: ShieldAlert, title: "Confirmations", body: "Credited after network finality." },
              { icon: CheckCircle2, title: "Ledger posted", body: "Balanced entries, visible in history." },
            ]}
          />
          <div className="mt-20"><DepositMock /></div>
        </div>
      </section>

      {/* Custody */}
      <Split
        eyebrow={<>Qualified <span className="text-primary">custody</span></>}
        title="Most assets never touch the internet."
        body="Digital assets are designed to be held with institutional custodians using secure, policy-based signing. Hot wallets keep only what's needed for daily withdrawals."
        points={[
          { icon: KeyRound, title: "We never ask for seed phrases", body: "Not by email, chat or phone. Ever." },
          { icon: Lock, title: "Segregated client assets", body: "Separated from operating funds." },
        ]}
        visual={
          <div className="relative grid items-center gap-10 sm:grid-cols-[auto_1fr]">
            <div className="mx-auto py-8"><Cube size={130} icon={Lock} tone="success" /></div>
            <div className="space-y-5">
              {[
                { icon: Snowflake, name: "Cold storage", pct: 95, c: "bg-sky-400", note: "Offline, multi-party approval" },
                { icon: Thermometer, name: "Warm wallets", pct: 4, c: "bg-primary", note: "Policy engine, time-locked" },
                { icon: Flame, name: "Hot wallets", pct: 1, c: "bg-amber-400", note: "Daily withdrawal float" },
              ].map((t, i) => (
                <div key={t.name}>
                  <div className="flex items-center gap-2 text-sm"><t.icon className="h-4 w-4 text-muted-foreground" />{t.name}<span className="ml-auto font-mono">{t.pct}%</span></div>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-2"><motion.div className={cn("h-full rounded-full", t.c)} initial={{ width: 0 }} whileInView={{ width: `${Math.max(t.pct, 3)}%` }} viewport={{ once: true }} transition={{ duration: 1.2, delay: i * 0.2 }} /></div>
                  <div className="mt-1 text-[11px] text-muted-foreground">{t.note}</div>
                </div>
              ))}
              <div className="text-[11px] text-muted-foreground">Illustrative allocation policy.</div>
            </div>
          </div>
        }
      />

      {/* Staking timeline */}
      <section className="container py-24">
        <SectionHead eyebrow={<>Staking <span className="text-primary">& earn</span></>} title="Know the full lifecycle of every reward." body="Eligible staking programmes disclose lock-ups, unbonding periods, slashing and counterparty risk up front." />
        <motion.div {...fadeUp} className="mx-auto mt-14 max-w-4xl">
          <div className="flex h-14 overflow-hidden rounded-2xl text-[12px] font-medium">
            {[["Stake", "bg-primary/80", 1], ["Warm-up", "bg-primary/50", 1], ["Earning rewards", "bg-success/70", 4], ["Unbonding", "bg-amber-400/60", 1.5], ["Available", "bg-surface-3", 1]].map(([t, c, f]) => (
              <div key={t as string} className={cn("grid place-items-center border-r border-background px-2 text-center", c as string)} style={{ flex: f as number }}>{t as string}</div>
            ))}
          </div>
          <div className="mt-10 grid gap-x-10 gap-y-5 sm:grid-cols-3">
            {staking.map((s) => (
              <div key={s.id} className="flex items-center gap-3 border-b border-border/60 pb-4">
                <AssetIcon inst={INSTRUMENT_MAP[`${s.asset}-USD`]} symbol={s.asset} size={34} />
                <div><div className="text-sm font-medium">{s.name}</div><div className="text-[11px] text-muted-foreground">{s.lockup}</div></div>
                <div className="ml-auto text-right"><div className="font-semibold text-success">{fmtPct(s.apy, 1, false)}</div><div className="text-[10px] text-muted-foreground">{s.apyType} APY</div></div>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* Depth */}
      <Split
        reverse
        eyebrow={<>Order-book <span className="text-primary">depth</span></>}
        title="See the liquidity behind every price."
        body="A real-time book, recent trades, funding rates on perpetuals and liquidation price wherever leverage applies."
        visual={<DepthChart />}
      />

      <CtaBand title="Trade crypto with clarity." body="Every fee, network and risk shown before you confirm." secondary={{ to: "/login", label: "Explore the demo" }} />
    </>
  );
}
