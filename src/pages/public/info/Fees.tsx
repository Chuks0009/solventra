import { useState } from "react";
import { motion } from "framer-motion";
import { Bitcoin, LineChart, Globe2, CandlestickChart, Layers, ArrowLeftRight, Gem, Landmark, Receipt, Scale, Gauge } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { fadeUp, SectionHead } from "@/components/visuals";
import { fmtMoney } from "@/lib/format";
import { PageHero, CtaBand } from "./shared";
import { cn } from "@/lib/utils";

/* Mirrors feeFor() in the account store so the calculator matches the app */
const MARKETS = [
  { key: "crypto", icon: Bitcoin, name: "Crypto spot", rule: "0.10% per trade", calc: (n: number) => n * 0.001, spread: 0.0005 },
  { key: "stock", icon: LineChart, name: "Stocks & ETFs", rule: "0.05%, min $1", calc: (n: number) => Math.max(n * 0.0005, 1), spread: 0.0002 },
  { key: "forex", icon: Globe2, name: "Forex", rule: "Spread + 0.002%", calc: (n: number) => n * 0.00002, spread: 0.00008 },
  { key: "commodity", icon: Gem, name: "Commodities", rule: "0.15% per trade", calc: (n: number) => n * 0.0015, spread: 0.0004 },
  { key: "bond", icon: Landmark, name: "Bonds", rule: "0.10% per trade", calc: (n: number) => n * 0.001, spread: 0.0006 },
  { key: "future", icon: CandlestickChart, name: "Futures", rule: "$2.25 / contract / side", calc: (n: number) => Math.max(1, Math.round(n / 50000)) * 2.25, spread: 0.00005 },
  { key: "option", icon: Layers, name: "Options", rule: "$0.65 / contract", calc: (n: number) => Math.max(1, Math.round(n / 500)) * 0.65, spread: 0.01 },
  { key: "fx", icon: ArrowLeftRight, name: "FX conversion", rule: "0.30% spread", calc: () => 0, spread: 0.003 },
] as const;

function Calculator() {
  const [m, setM] = useState(0);
  const [amt, setAmt] = useState(10000);
  const mk = MARKETS[m];
  const fee = mk.calc(amt);
  const spread = amt * mk.spread;
  const total = fee + spread;
  const max = Math.max(total, 1);
  return (
    <div className="panel grid overflow-hidden rounded-[28px] lg:grid-cols-[260px_1fr]">
      <div className="border-b border-border/60 p-3 lg:border-b-0 lg:border-r">
        {MARKETS.map((x, i) => (
          <button key={x.key} onClick={() => setM(i)} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition", i === m ? "bg-surface-2 text-foreground" : "text-muted-foreground hover:text-foreground")}>
            <x.icon className={cn("h-4 w-4", i === m && "text-primary")} />{x.name}
          </button>
        ))}
      </div>
      <div className="p-8">
        <div className="flex items-baseline justify-between"><div className="text-sm text-muted-foreground">Trade size</div><div className="text-[12px] text-muted-foreground">{mk.rule}</div></div>
        <div className="mt-1 text-5xl font-semibold tracking-tight">{fmtMoney(amt, "USD", { decimals: 0 })}</div>
        <Slider className="mt-6" min={100} max={250000} step={100} value={[amt]} onValueChange={(v) => setAmt(v[0])} />
        <div className="mt-10 space-y-4">
          {[["Commission", fee, "bg-primary"], ["Est. spread cost", spread, "bg-sky-400"]].map(([k, v, c]) => (
            <div key={k as string}>
              <div className="flex justify-between text-[13px]"><span className="text-muted-foreground">{k as string}</span><span className="num">{fmtMoney(v as number)}</span></div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2"><motion.div className={cn("h-full rounded-full", c as string)} animate={{ width: `${((v as number) / max) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} /></div>
            </div>
          ))}
        </div>
        <div className="mt-8 flex items-end justify-between border-t border-border/60 pt-5">
          <div><div className="text-sm text-muted-foreground">Estimated total cost</div><div className="text-[11px] text-muted-foreground">{((total / amt) * 100).toFixed(3)}% of trade</div></div>
          <div className="text-3xl font-semibold">{fmtMoney(total)}</div>
        </div>
      </div>
    </div>
  );
}

export default function Fees() {
  return (
    <>
      <PageHero
        eyebrow={<>Transparent <span className="text-primary">pricing</span></>}
        title={<>Know the cost<br /><span className="text-gradient">before you trade.</span></>}
        body="Every order preview shows fees, spread and estimated slippage before you submit. Illustrative schedule for the demo environment."
      />

      <section className="container pb-24">
        <motion.div {...fadeUp}><Calculator /></motion.div>
      </section>

      {/* Full schedule as a clean table */}
      <section className="border-y border-border/60 bg-surface/30 py-24">
        <div className="container max-w-5xl">
          <SectionHead eyebrow={<>Full <span className="text-primary">schedule</span></>} title="Every fee, in one table." />
          <motion.div {...fadeUp} className="mt-12 overflow-x-auto">
            <table className="w-full min-w-[560px] text-[14px]">
              <thead><tr className="border-b border-border text-left text-[12px] text-muted-foreground"><th className="py-3 font-normal">Service</th><th className="py-3 font-normal">Fee</th><th className="py-3 font-normal">Notes</th></tr></thead>
              <tbody>
                {[
                  ["Crypto spot", "0.10%", "Maker/taker tiers in production"],
                  ["Stocks & ETFs", "0.05% (min $1)", "Extended hours may widen spreads"],
                  ["Forex", "Spread + 0.002%", "Overnight financing shown per position"],
                  ["Futures", "$2.25 / contract / side", "Exchange fees included"],
                  ["Options", "$0.65 / contract", "No exercise or assignment fee"],
                  ["Commodities & bonds", "0.15% / 0.10%", "Allocated gold storage 0.12% p.a."],
                  ["FX conversion", "0.30% spread", "Shown as a rate before you confirm"],
                  ["Deposits", "Free", "Card fees may apply via issuer"],
                  ["USD bank withdrawal", "$15", "Crypto withdrawals: network fee only"],
                ].map(([a, b, c]) => (
                  <tr key={a} className="border-b border-border/60"><td className="py-4 font-medium">{a}</td><td className="num py-4 text-primary">{b}</td><td className="py-4 text-muted-foreground">{c}</td></tr>
                ))}
              </tbody>
            </table>
          </motion.div>
        </div>
      </section>

      {/* Annotated order preview */}
      <section className="container py-28">
        <SectionHead eyebrow={<>No <span className="text-primary">surprises</span></>} title="What you see before every order." body="The preview step itemises every cost and risk. Nothing is charged that wasn't shown first." />
        <div className="relative mx-auto mt-28 max-w-md">
          {[
            { t: "Commission itemised", icon: Receipt, side: "left", top: "44%" },
            { t: "Margin impact", icon: Scale, side: "right", top: "53%" },
            { t: "Slippage estimate", icon: Gauge, side: "left", top: "62%" },
          ].map((c, i) => (
            <motion.div key={c.t} initial={{ opacity: 0, x: c.side === "left" ? -16 : 16 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.3 + i * 0.15 }} className={cn("absolute z-10 hidden items-center lg:flex", c.side === "left" ? "right-[calc(100%-12px)] flex-row" : "left-[calc(100%-12px)] flex-row-reverse")} style={{ top: c.top }}>
              <div className="glass flex items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium shadow-xl"><c.icon className="h-3.5 w-3.5 text-primary" />{c.t}</div>
              <div className={cn("h-px w-20", c.side === "left" ? "bg-gradient-to-r" : "bg-gradient-to-l", "from-foreground/10 to-primary")} />
              <span className="h-2.5 w-2.5 rounded-full border-2 border-primary bg-background" />
            </motion.div>
          ))}
          <motion.div {...fadeUp} className="panel rounded-3xl p-6 shadow-[0_40px_80px_-30px_hsl(var(--primary)/0.4)]">
            <div className="flex items-center justify-between"><div className="font-medium">Review order</div><span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] text-success">Buy</span></div>
            <div className="mt-4 text-3xl font-semibold">0.10 BTC</div>
            <div className="text-sm text-muted-foreground">Limit @ $95,000.00 · GTC</div>
            <div className="mt-5 divide-y divide-border/60 text-[13px]">
              {[["Notional", "$9,500.00"], ["Commission (0.10%)", "$9.50"], ["Margin used", "$0.00 · cash trade"], ["Est. slippage", "≤ 0.02%"], ["Total", "$9,509.50"]].map(([k, v], i, arr) => (
                <div key={k} className={cn("flex justify-between py-2.5", i === arr.length - 1 && "font-semibold")}><span className={i === arr.length - 1 ? "" : "text-muted-foreground"}>{k}</span><span>{v}</span></div>
              ))}
            </div>
            <div className="mt-5 rounded-xl bg-primary py-3 text-center text-sm font-semibold text-primary-foreground">Confirm order</div>
          </motion.div>
        </div>
      </section>

      <CtaBand title="Simple, visible pricing." body="Try every order type in the demo and see the full cost breakdown." secondary={{ to: "/login", label: "Explore the demo" }} />
    </>
  );
}
