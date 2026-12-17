import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CandlestickChart, Activity, Globe2, Clock, Layers, UserCheck, ClipboardCheck, BadgeCheck, Unlock, Ruler, Calculator, CalendarClock, Sigma,
} from "lucide-react";
import { CandleChart } from "@/components/charts/CandleChart";
import { AssetIcon, ChangeText, FlashPrice, SimBadge } from "@/components/common";
import { fadeUp, SectionHead, Split, Photo, Chip, Pin } from "@/components/visuals";
import { INSTRUMENT_MAP } from "@/data/instruments";
import { useMarket, changePct } from "@/store/market";
import { generateCandles } from "@/lib/sim";
import { PageHero, HeroCtas, CtaBand } from "./shared";
import { cn } from "@/lib/utils";

/* ───────── Order-type diagram: one price path, different trigger rules ───────── */
const PATH = [100, 99, 97.5, 96, 95.2, 94, 93.1, 92.4, 92, 92.6, 93.8, 95, 96.4, 97.2, 98.8, 100.4, 101.6, 103, 104.1, 105.6, 106.8, 108, 109.2, 110.5, 111.4, 112, 111.2, 110.1, 108.9, 107.6, 106.9, 106.2];
type Level = { price: number; label: string; tone: "success" | "danger" | "primary" | "muted"; dashed?: boolean };
const TYPES: Record<string, { title: string; body: string; levels: Level[]; fill: (p: number[]) => number; trailing?: boolean }> = {
  Market: { title: "Market order", body: "Executes immediately at the best available price. Fast, but the price isn't guaranteed — the preview shows estimated slippage.", levels: [], fill: () => 0 },
  Limit: { title: "Limit order", body: "Buy only at your price or better. The order rests on the book until the market comes to you.", levels: [{ price: 94, label: "Buy limit 94.00", tone: "success" }], fill: (p) => p.findIndex((v) => v <= 94) },
  Stop: { title: "Stop order", body: "Becomes a market order once the price crosses your trigger — used to enter breakouts or cap losses.", levels: [{ price: 104, label: "Buy stop 104.00", tone: "primary" }], fill: (p) => p.findIndex((v, i) => i > 10 && v >= 104) },
  "Stop-limit": { title: "Stop-limit order", body: "When the stop triggers, a limit order is placed — giving price control after the trigger, at the risk of not filling.", levels: [{ price: 104, label: "Stop 104.00", tone: "primary" }, { price: 105.5, label: "Limit 105.50", tone: "success", dashed: true }], fill: (p) => p.findIndex((v, i) => i > 10 && v >= 104) + 1 },
  Trailing: { title: "Trailing stop", body: "The stop follows the price up at a fixed distance and only triggers on a reversal, locking in gains.", levels: [], fill: (p) => { let peak = -Infinity; return p.findIndex((v, i) => { peak = Math.max(peak, v); return i > 20 && v <= peak - 4; }); }, trailing: true },
  OCO: { title: "One-cancels-other", body: "A take-profit and a stop-loss together. When one fills, the other is cancelled automatically.", levels: [{ price: 111, label: "Take profit 111.00", tone: "success" }, { price: 90, label: "Stop loss 90.00", tone: "danger" }], fill: (p) => p.findIndex((v) => v >= 111) },
};

function OrderTypeDiagram() {
  const [t, setT] = useState<keyof typeof TYPES>("Limit");
  const cfg = TYPES[t];
  const W = 560, H = 260, min = 88, max = 114;
  const x = (i: number) => (i / (PATH.length - 1)) * (W - 20) + 10;
  const y = (v: number) => H - ((v - min) / (max - min)) * (H - 30) - 15;
  const d = PATH.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
  const fi = t === "Market" ? PATH.length - 1 : cfg.fill(PATH);
  const trail = useMemo(() => { let pk = -Infinity; return PATH.map((v) => { pk = Math.max(pk, v); return pk - 4; }); }, []);
  const tone = (k: Level["tone"]) => ({ success: "hsl(var(--success))", danger: "hsl(var(--danger))", primary: "hsl(var(--primary))", muted: "hsl(var(--muted-foreground))" })[k];
  return (
    <div className="panel overflow-hidden rounded-3xl p-2">
      <div className="flex flex-wrap gap-1 p-2">
        {Object.keys(TYPES).map((k) => (
          <button key={k} onClick={() => setT(k)} className={cn("rounded-full px-3.5 py-1.5 text-[13px] transition", t === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-surface-2 hover:text-foreground")}>{k}</button>
        ))}
      </div>
      <div className="relative rounded-2xl bg-background p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full">
          {[0, 1, 2, 3, 4].map((g) => <line key={g} x1="0" x2={W} y1={15 + g * ((H - 30) / 4)} y2={15 + g * ((H - 30) / 4)} stroke="hsl(var(--border))" strokeWidth="0.6" strokeDasharray="2 4" />)}
          {cfg.levels.map((l) => (
            <g key={l.label}>
              <line x1="0" x2={W} y1={y(l.price)} y2={y(l.price)} stroke={tone(l.tone)} strokeWidth="1.4" strokeDasharray={l.dashed ? "6 4" : "0"} opacity="0.9" />
              <rect x={W - 136} y={y(l.price) - 20} width="130" height="16" rx="4" fill="hsl(var(--card))" stroke={tone(l.tone)} strokeWidth="0.6" />
              <text x={W - 71} y={y(l.price) - 9} textAnchor="middle" fontSize="10" fill={tone(l.tone)}>{l.label}</text>
            </g>
          ))}
          {cfg.trailing && <path d={trail.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ")} fill="none" stroke="hsl(var(--danger))" strokeWidth="1.4" strokeDasharray="5 4" />}
          <motion.path key={t} d={d} fill="none" stroke="hsl(var(--foreground))" strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: "easeInOut" }} />
          {fi >= 0 && (
            <motion.g key={t + "f"} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.2 }} style={{ transformOrigin: `${x(fi)}px ${y(PATH[fi])}px` }}>
              <circle cx={x(fi)} cy={y(PATH[fi])} r="12" fill="hsl(var(--success) / 0.2)" />
              <circle cx={x(fi)} cy={y(PATH[fi])} r="5" fill="hsl(var(--success))" stroke="hsl(var(--background))" strokeWidth="2" />
              <text x={x(fi)} y={y(PATH[fi]) + 26} textAnchor="middle" fontSize="11" fontWeight="600" fill="hsl(var(--success))">{t === "OCO" ? "TP filled · SL cancelled" : "Filled"}</text>
            </motion.g>
          )}
        </svg>
        <AnimatePresence mode="wait">
          <motion.div key={t} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="px-2 pb-2 pt-1">
            <div className="font-medium">{cfg.title}</div>
            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{cfg.body}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ───────── Forex session clock ───────── */
function SessionClock() {
  const sessions = [
    { name: "Sydney", from: 22, to: 7, r: 118, c: "#38bdf8" },
    { name: "Tokyo", from: 0, to: 9, r: 100, c: "#f472b6" },
    { name: "London", from: 8, to: 17, r: 82, c: "hsl(var(--primary))" },
    { name: "New York", from: 13, to: 22, r: 64, c: "hsl(var(--success))" },
  ];
  const now = new Date();
  const h = now.getUTCHours() + now.getUTCMinutes() / 60;
  const pt = (hr: number, r: number) => { const a = (hr / 24) * Math.PI * 2 - Math.PI / 2; return [140 + Math.cos(a) * r, 140 + Math.sin(a) * r]; };
  const arc = (from: number, to: number, r: number) => {
    const span = (to - from + 24) % 24;
    const [x1, y1] = pt(from, r), [x2, y2] = pt(from + span, r);
    return `M${x1},${y1} A${r},${r} 0 ${span > 12 ? 1 : 0} 1 ${x2},${y2}`;
  };
  const [hx, hy] = pt(h, 128);
  return (
    <div className="relative mx-auto w-full max-w-[420px]">
      <svg viewBox="0 0 280 280" className="h-auto w-full">
        <circle cx="140" cy="140" r="134" fill="hsl(var(--card))" stroke="hsl(var(--border))" />
        {Array.from({ length: 24 }).map((_, i) => { const [a, b] = pt(i, 128), [c2, d2] = pt(i, i % 6 === 0 ? 120 : 124); return <line key={i} x1={a} y1={b} x2={c2} y2={d2} stroke="hsl(var(--muted-foreground))" strokeWidth={i % 6 === 0 ? 1.5 : 0.6} />; })}
        {[0, 6, 12, 18].map((i) => { const [a, b] = pt(i, 110); return <text key={i} x={a} y={b + 3} fontSize="8" textAnchor="middle" fill="hsl(var(--muted-foreground))">{String(i).padStart(2, "0")}:00</text>; })}
        {sessions.map((s) => <path key={s.name} d={arc(s.from, s.to, s.r - 14)} fill="none" stroke={s.c} strokeWidth="9" strokeLinecap="round" opacity="0.85" />)}
        <line x1="140" y1="140" x2={hx} y2={hy} stroke="hsl(var(--foreground))" strokeWidth="1.5" />
        <circle cx="140" cy="140" r="4" fill="hsl(var(--foreground))" />
        <text x="140" y="160" fontSize="8" textAnchor="middle" fill="hsl(var(--muted-foreground))">UTC now</text>
      </svg>
      <div className="mt-4 flex flex-wrap justify-center gap-4 text-xs">
        {sessions.map((s) => { const open = ((h - s.from + 24) % 24) < ((s.to - s.from + 24) % 24); return <span key={s.name} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: s.c }} />{s.name}<span className={open ? "text-success" : "text-muted-foreground"}>{open ? "open" : "closed"}</span></span>; })}
      </div>
    </div>
  );
}

/* ───────── Futures term structure ───────── */
function TermStructure() {
  const base = useMarket((s) => s.quotes["ES.FUT"]?.price ?? 6000);
  const exp = ["Mar", "Jun", "Sep", "Dec", "Mar+1", "Jun+1"];
  const vals = exp.map((_, i) => base * (1 + i * 0.0085 - (i > 3 ? (i - 3) * 0.002 : 0)));
  const min = Math.min(...vals) * 0.998, max = Math.max(...vals) * 1.002;
  const x = (i: number) => 40 + i * 92, y = (v: number) => 210 - ((v - min) / (max - min)) * 170;
  return (
    <div className="panel rounded-3xl p-6">
      <div className="flex items-center justify-between"><div><div className="text-sm font-medium">E-mini S&P 500 · futures curve</div><div className="text-xs text-muted-foreground">Contango: later expiries priced higher</div></div><SimBadge /></div>
      <svg viewBox="0 0 540 240" className="mt-4 h-auto w-full">
        <defs><linearGradient id="ts" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="hsl(var(--primary))" stopOpacity="0.35" /><stop offset="1" stopColor="hsl(var(--primary))" stopOpacity="0" /></linearGradient></defs>
        <path d={`M${x(0)},${y(vals[0])} ${vals.map((v, i) => `L${x(i)},${y(v)}`).join(" ")} L${x(5)},230 L${x(0)},230Z`} fill="url(#ts)" />
        <motion.path d={vals.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ")} fill="none" stroke="hsl(var(--primary))" strokeWidth="2.5" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.4 }} />
        {vals.map((v, i) => (
          <g key={i}>
            <line x1={x(i)} x2={x(i)} y1={y(v)} y2="230" stroke="hsl(var(--border))" strokeDasharray="2 3" />
            <circle cx={x(i)} cy={y(v)} r="5" fill="hsl(var(--background))" stroke="hsl(var(--primary))" strokeWidth="2" />
            <text x={x(i)} y={y(v) - 12} fontSize="10" textAnchor="middle" fill="hsl(var(--foreground))">{v.toFixed(0)}</text>
            <text x={x(i)} y="238" fontSize="10" textAnchor="middle" fill="hsl(var(--muted-foreground))">{exp[i]}</text>
          </g>
        ))}
      </svg>
      <div className="mt-2 grid grid-cols-3 gap-3 text-center text-xs">
        {[["Initial margin", "~5%"], ["Fee", "$2.25 / side"], ["Rollover", "Auto-alert"]].map(([k, v]) => <div key={k} className="rounded-xl bg-surface-2 py-2.5"><div className="text-muted-foreground">{k}</div><div className="mt-0.5 font-medium">{v}</div></div>)}
      </div>
    </div>
  );
}

/* ───────── Options payoff (long call) ───────── */
function PayoffDiagram() {
  const K = 135, prem = 5.2;
  const xs = Array.from({ length: 41 }, (_, i) => 105 + i * 1.5);
  const pnl = (s: number) => Math.max(s - K, 0) - prem;
  const W = 540, H = 240, x = (s: number) => ((s - 105) / 60) * (W - 40) + 20, y = (v: number) => H / 2 - v * 4.2;
  const d = xs.map((s, i) => `${i ? "L" : "M"}${x(s)},${y(pnl(s))}`).join(" ");
  return (
    <div className="panel rounded-3xl p-6">
      <div className="flex items-center justify-between"><div><div className="text-sm font-medium">Long call · NVDA 135C</div><div className="text-xs text-muted-foreground">Max loss is the premium. Upside is open-ended.</div></div><SimBadge label="Model" /></div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 h-auto w-full">
        <defs>
          <clipPath id="above"><rect x="0" y="0" width={W} height={H / 2} /></clipPath>
          <clipPath id="below"><rect x="0" y={H / 2} width={W} height={H / 2} /></clipPath>
        </defs>
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="hsl(var(--border))" />
        <path d={`${d} L${x(165)},${H / 2} L${x(105)},${H / 2}Z`} fill="hsl(var(--success) / 0.18)" clipPath="url(#above)" />
        <path d={`${d} L${x(165)},${H / 2} L${x(105)},${H / 2}Z`} fill="hsl(var(--danger) / 0.18)" clipPath="url(#below)" />
        <motion.path d={d} fill="none" stroke="hsl(var(--foreground))" strokeWidth="2.5" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.3 }} />
        <line x1={x(K)} x2={x(K)} y1="10" y2={H - 10} stroke="hsl(var(--primary))" strokeDasharray="4 4" />
        <text x={x(K)} y={H - 2} fontSize="10" textAnchor="middle" fill="hsl(var(--primary))">Strike 135</text>
        <circle cx={x(K + prem)} cy={H / 2} r="5" fill="hsl(var(--background))" stroke="hsl(var(--success))" strokeWidth="2" />
        <text x={x(K + prem) + 8} y={H / 2 - 8} fontSize="10" fill="hsl(var(--success))">Breakeven {(K + prem).toFixed(1)}</text>
        <text x="24" y={y(-prem) + 16} fontSize="10" fill="hsl(var(--danger))">Max loss −${prem.toFixed(2)}</text>
      </svg>
      <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
        {[["Δ Delta", "0.49"], ["Γ Gamma", "0.031"], ["Θ Theta", "−0.18"], ["ν Vega", "0.21"]].map(([k, v]) => <div key={k} className="rounded-xl bg-surface-2 py-2.5"><div className="text-muted-foreground">{k}</div><div className="num mt-0.5 font-medium">{v}</div></div>)}
      </div>
    </div>
  );
}

/* ───────── Eligibility gates ───────── */
function EligibilityGates() {
  const gates = [
    { icon: UserCheck, t: "Identity verified", s: "KYC & screening" },
    { icon: ClipboardCheck, t: "Appropriateness", s: "Knowledge & experience" },
    { icon: BadgeCheck, t: "Investor class", s: "Retail · professional" },
    { icon: Unlock, t: "Product unlocked", s: "Leverage within limits" },
  ];
  return (
    <div className="relative">
      <div className="absolute left-[12%] right-[12%] top-10 hidden h-0.5 bg-gradient-to-r from-border via-primary to-success md:block" />
      <div className="grid gap-8 md:grid-cols-4">
        {gates.map((g, i) => (
          <motion.div key={g.t} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.12 }} className="relative text-center">
            <div className={cn("relative mx-auto grid h-20 w-20 place-items-center rounded-[22px] border bg-background", i === gates.length - 1 ? "border-success/50 shadow-[0_0_40px_hsl(var(--success)/0.35)]" : "border-border")}>
              <g.icon className={cn("h-7 w-7", i === gates.length - 1 ? "text-success" : "text-primary")} />
              <span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-surface-3 font-mono text-[10px]">{i + 1}</span>
            </div>
            <div className="mt-4 font-medium">{g.t}</div>
            <div className="mt-1 text-[13px] text-muted-foreground">{g.s}</div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export default function Trading() {
  const q = useMarket((s) => s.quotes["BTC-USD"]);
  const candles = useMemo(() => generateCandles("pub-trading", q.price, 0.03, "1H", 90), [Math.round(q.price / 40)]);
  return (
    <>
      <PageHero
        eyebrow={<>Trading <span className="text-primary">services</span></>}
        title={<>A professional terminal<br />for <span className="text-gradient">every market.</span></>}
        body="Dedicated environments for equities, crypto, forex, futures and options — with pro charting, deep order types and transparent pre-trade risk."
        visual={
          <div className="relative">
            <Photo src="/images/trading.jpg" alt="Laptop and phone showing trading charts" className="aspect-[4/3.3]" />
            <Chip className="-left-6 top-10 w-56" delay={0.5}>
              <div className="flex items-center gap-2"><AssetIcon inst={INSTRUMENT_MAP["BTC-USD"]} size={26} /><span className="text-sm font-medium">BTC/USD</span><ChangeText value={changePct(q)} className="ml-auto text-xs" /></div>
              <FlashPrice value={q.price} decimals={2} prefix="$" className="mt-2 block text-xl font-semibold" />
            </Chip>
            <Chip className="-right-4 bottom-10" delay={0.7}>
              <div className="text-[11px] text-muted-foreground">Order preview</div>
              <div className="mt-1 grid grid-cols-2 gap-x-6 text-[12px]"><span className="text-muted-foreground">Fee</span><span className="text-right">$4.82</span><span className="text-muted-foreground">Slippage</span><span className="text-right">~0.02%</span></div>
            </Chip>
          </div>
        }
      >
        <HeroCtas secondary={{ to: "/login", label: "Try the terminal" }} />
      </PageHero>

      {/* Charting */}
      <Split
        eyebrow={<>Advanced <span className="text-primary">charting</span></>}
        title="Read the market the way professionals do."
        body="Candles, bars, line and area charts with the indicators traders rely on, overlaid and synced across timeframes."
        points={[
          { icon: CandlestickChart, title: "Four chart types", body: "Candles, bars, line and area." },
          { icon: Sigma, title: "Indicators", body: "MA, EMA, Bollinger, VWAP, RSI, MACD." },
          { icon: Ruler, title: "Drawing tools", body: "Horizontal levels straight on the chart." },
          { icon: Clock, title: "7 timeframes", body: "From 1-minute to weekly candles." },
        ]}
        visual={
          <div className="relative">
            <div className="panel overflow-hidden rounded-3xl p-3 shadow-[0_40px_80px_-30px_hsl(var(--primary)/0.4)]">
              <div className="flex items-center gap-2 px-2 pb-2 text-xs"><AssetIcon inst={INSTRUMENT_MAP["BTC-USD"]} size={22} /><span className="font-medium">BTC/USD · 1H</span><span className="ml-auto flex gap-1.5">{["MA20", "EMA21", "BB", "VOL"].map((t) => <span key={t} className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] text-muted-foreground">{t}</span>)}</span></div>
              <CandleChart candles={candles} decimals={2} type="candles" height={330} indicators={{ ma20: true, ma50: false, ema21: true, bb: true, vwap: false, volume: true, rsi: false, macd: false }} />
            </div>
            <Pin label="Bollinger bands" className="-top-14 right-[22%]" line={40} delay={0.4} />
          </div>
        }
      />

      {/* Order types */}
      <section className="border-y border-border/60 bg-surface/30 py-28">
        <div className="container grid items-center gap-16 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHead
            align="left"
            eyebrow={<>Every <span className="text-primary">order type</span></>}
            title="See exactly how your order behaves."
            body="Pick an order type to watch it play out on the same price path. Time-in-force controls (GTC, IOC, FOK, Day) apply to every type."
          />
          <motion.div {...fadeUp}><OrderTypeDiagram /></motion.div>
        </div>
      </section>

      {/* Forex */}
      <Split
        eyebrow={<><Globe2 className="h-3 w-3" /> Forex</>}
        title="Trade the market that never sleeps."
        body="Majors, minors and exotics including USD/NGN. Session clocks show which centres are active, with pip and position-size calculators built into every ticket."
        points={[
          { icon: Calculator, title: "Pip & size calculators" },
          { icon: Activity, title: "1:30 retail leverage cap" },
        ]}
        visual={<SessionClock />}
      />

      {/* Futures */}
      <Split
        reverse
        eyebrow={<><CalendarClock className="h-3 w-3" /> Futures</>}
        title="Know every expiry before you commit."
        body="Index, energy, metals, currency and rates contracts with margin, expiry and rollover information on every contract."
        visual={<TermStructure />}
      />

      {/* Options */}
      <Split
        eyebrow={<><Layers className="h-3 w-3" /> Options</>}
        title="Visualise risk before it's real."
        body="Full chains with implied volatility and Greeks, a multi-leg strategy builder and payoff charts that update as you build."
        visual={<PayoffDiagram />}
      />

      {/* Eligibility */}
      <section className="container py-24">
        <SectionHead
          eyebrow={<>Eligibility <span className="text-primary">controls</span></>}
          title="Complex products, unlocked responsibly."
          body="Leveraged and complex products are only available after each gate is passed — and limits follow your classification."
        />
        <div className="mt-16"><EligibilityGates /></div>
      </section>

      <CtaBand title="Put the terminal to work." body="Explore every market and order type in the demo — no real funds required." secondary={{ to: "/login", label: "Explore the demo" }} />
    </>
  );
}
