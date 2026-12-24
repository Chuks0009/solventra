import { useState } from "react";
import { motion } from "framer-motion";
import { User, Building2, Landmark, Vault, ArrowRight, Moon, Sun, Sunrise } from "lucide-react";
import { AssetIcon, ChangeText, FlashPrice, SimBadge } from "@/components/common";
import { Donut } from "@/components/charts/Donut";
import { Slider } from "@/components/ui/slider";
import { fadeUp, SectionHead, Split, Photo, Chip } from "@/components/visuals";
import { WorldMap } from "@/components/visuals/WorldMap";
import { INSTRUMENTS, INSTRUMENT_MAP } from "@/data/instruments";
import { useMarket, changePct } from "@/store/market";
import { PageHero, HeroCtas, CtaBand } from "./shared";
import { cn } from "@/lib/utils";

const EXCHANGES = [
  { lon: -74, lat: 40.7, label: "NYSE · NASDAQ", sub: "New York" },
  { lon: -0.1, lat: 51.5, label: "LSE", sub: "London" },
  { lon: 2.35, lat: 48.85, label: "Euronext", sub: "Paris" },
  { lon: 8.7, lat: 50.1, label: "XETRA", sub: "Frankfurt" },
  { lon: 139.7, lat: 35.7, label: "TSE", sub: "Tokyo" },
  { lon: 3.4, lat: 6.5, label: "NGX", sub: "Lagos", tone: "success" as const },
  { lon: 28, lat: -26.2, label: "JSE", sub: "Johannesburg", tone: "success" as const },
];

function FractionalShare() {
  const q = useMarket((s) => s.quotes["NVDA.NASDAQ"]);
  const [amt, setAmt] = useState(50);
  const shares = amt / q.price;
  const frac = Math.min(shares, 1);
  const a = frac * Math.PI * 2;
  const r = 90, cx = 110, cy = 110;
  const x = cx + Math.sin(a) * r, y = cy - Math.cos(a) * r;
  const slice = frac >= 0.999 ? `M${cx},${cy - r} A${r},${r} 0 1 1 ${cx - 0.01},${cy - r}Z` : `M${cx},${cy} L${cx},${cy - r} A${r},${r} 0 ${frac > 0.5 ? 1 : 0} 1 ${x},${y}Z`;
  return (
    <div className="panel grid items-center gap-8 rounded-3xl p-8 sm:grid-cols-[220px_1fr]">
      <svg viewBox="0 0 220 220" className="mx-auto w-[220px]">
        <circle cx={cx} cy={cy} r={r} fill="hsl(var(--surface-2))" stroke="hsl(var(--border))" />
        <path d={slice} fill="url(#fs)" />
        <defs><linearGradient id="fs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="hsl(var(--primary))" /><stop offset="1" stopColor="hsl(var(--success))" /></linearGradient></defs>
        <circle cx={cx} cy={cy} r="44" fill="hsl(var(--card))" />
        <text x={cx} y={cy - 2} textAnchor="middle" fontSize="18" fontWeight="600" fill="hsl(var(--foreground))">{shares.toFixed(3)}</text>
        <text x={cx} y={cy + 16} textAnchor="middle" fontSize="10" fill="hsl(var(--muted-foreground))">shares</text>
      </svg>
      <div>
        <div className="flex items-center gap-2"><AssetIcon inst={INSTRUMENT_MAP["NVDA.NASDAQ"]} size={30} /><div><div className="text-sm font-medium">NVIDIA</div><FlashPrice value={q.price} prefix="$" className="text-xs text-muted-foreground" /></div><SimBadge className="ml-auto" /></div>
        <div className="mt-6 text-xs text-muted-foreground">Invest by amount</div>
        <div className="mt-1 text-4xl font-semibold">${amt}</div>
        <Slider className="mt-5" min={5} max={300} step={5} value={[amt]} onValueChange={(v) => setAmt(v[0])} />
        <p className="mt-4 text-[13px] text-muted-foreground">You'd own <span className="text-foreground">{(frac * 100).toFixed(1)}%</span> of one share, with dividends paid pro rata.</p>
      </div>
    </div>
  );
}

function SessionBar() {
  const segs = [
    { icon: Sunrise, name: "Pre-market", from: 4, to: 9.5, c: "bg-primary/50" },
    { icon: Sun, name: "Regular session", from: 9.5, to: 16, c: "bg-success/70" },
    { icon: Moon, name: "After-hours", from: 16, to: 20, c: "bg-sky-400/50" },
  ];
  const span = 20 - 4;
  const now = new Date();
  const et = (now.getUTCHours() - 5 + 24) % 24 + now.getUTCMinutes() / 60;
  const pos = Math.min(Math.max((et - 4) / span, 0), 1);
  return (
    <div>
      <div className="relative">
        <div className="flex h-16 overflow-hidden rounded-2xl">
          {segs.map((s) => (
            <div key={s.name} className={cn("flex items-center justify-center gap-2 border-r border-background text-[13px] font-medium", s.c)} style={{ flex: s.to - s.from }}>
              <s.icon className="h-4 w-4" /><span className="hidden sm:inline">{s.name}</span>
            </div>
          ))}
        </div>
        {et >= 4 && et <= 20 && (
          <div className="absolute -top-3 bottom-[-12px] w-0.5 bg-foreground" style={{ left: `${pos * 100}%` }}>
            <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-foreground px-1.5 py-0.5 text-[10px] font-semibold text-background">Now (ET)</span>
          </div>
        )}
      </div>
      <div className="mt-3 flex justify-between font-mono text-[11px] text-muted-foreground"><span>04:00</span><span>09:30</span><span>16:00</span><span>20:00 ET</span></div>
    </div>
  );
}

export default function Securities() {
  const quotes = useMarket((s) => s.quotes);
  const regions = ["US", "UK", "EU", "Asia", "Africa"] as const;
  const [region, setRegion] = useState<(typeof regions)[number]>("US");
  const stocks = INSTRUMENTS.filter((i) => i.assetClass === "stock" && i.region === region).slice(0, 5);
  const etfHoldings = [
    { name: "Technology", value: 31, color: "hsl(var(--primary))" },
    { name: "Financials", value: 13, color: "hsl(var(--success))" },
    { name: "Healthcare", value: 12, color: "#38bdf8" },
    { name: "Consumer", value: 16, color: "#fbbf24" },
    { name: "Industrials", value: 9, color: "#f472b6" },
    { name: "Other", value: 19, color: "#64748b" },
  ];

  return (
    <>
      <PageHero
        eyebrow={<>Securities <span className="text-primary">markets</span></>}
        title={<>Global equities<br /><span className="text-gradient">and ETFs.</span></>}
        body="Stocks from the US, UK, Europe, Asia and Africa, plus a broad ETF universe — with company data, dividends and corporate actions."
        visual={
          <div className="relative">
            <Photo src="/images/street.jpg" alt="City street lined with office towers" className="aspect-[4/3.4]" />
            <Chip className="-left-6 top-12 w-60" delay={0.5}>
              {["NVDA.NASDAQ", "AAPL.NASDAQ"].filter((id) => INSTRUMENT_MAP[id]).map((id) => (
                <div key={id} className="flex items-center gap-2 py-1"><AssetIcon inst={INSTRUMENT_MAP[id]} size={24} /><span className="text-[13px] font-medium">{INSTRUMENT_MAP[id].symbol}</span><ChangeText value={changePct(quotes[id])} className="ml-auto text-xs" /></div>
              ))}
            </Chip>
            <Chip className="-right-4 bottom-12" delay={0.7}><div className="text-[11px] text-muted-foreground">Dividend received</div><div className="font-medium text-success">+$12.40 · AAPL</div></Chip>
          </div>
        }
      >
        <HeroCtas secondary={{ to: "/markets", label: "Browse stocks" }} />
      </PageHero>

      {/* Exchanges map */}
      <section className="container py-24">
        <SectionHead eyebrow={<>Global <span className="text-primary">coverage</span></>} title="Seven exchanges. Five continents." body="Access designed through licensed brokerage partners in each market." />
        <div className="mt-14 grid items-center gap-10 lg:grid-cols-[1.4fr_0.6fr]">
          <motion.div {...fadeUp}><WorldMap pins={EXCHANGES} /></motion.div>
          <motion.div {...fadeUp} className="panel rounded-3xl p-5">
            <div className="flex gap-1 rounded-full bg-surface-2 p-1">
              {regions.map((r) => <button key={r} onClick={() => setRegion(r)} className={cn("flex-1 rounded-full py-1.5 text-[12px] transition", region === r ? "bg-background text-foreground shadow" : "text-muted-foreground")}>{r}</button>)}
            </div>
            <div className="mt-3 divide-y divide-border/60">
              {stocks.map((s) => (
                <div key={s.id} className="flex items-center gap-3 py-2.5">
                  <AssetIcon inst={s} size={28} />
                  <div className="min-w-0"><div className="text-[13px] font-medium">{s.symbol}</div><div className="truncate text-[11px] text-muted-foreground">{s.exchange}</div></div>
                  <div className="ml-auto text-right"><div className="num text-[13px]">{quotes[s.id].price.toFixed(2)} <span className="text-[10px] text-muted-foreground">{s.quote}</span></div><ChangeText value={changePct(quotes[s.id])} className="text-[11px]" /></div>
                </div>
              ))}
              {stocks.length === 0 && <div className="py-6 text-center text-sm text-muted-foreground">Coming soon</div>}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Fractional */}
      <Split
        eyebrow={<>Fractional <span className="text-primary">shares</span></>}
        title="Own a piece of any company, from $5."
        body="Invest by amount instead of share count, where supported. Drag the slider to see what your money buys."
        visual={<FractionalShare />}
      />

      {/* ETF anatomy */}
      <Split
        reverse
        className="border-y border-border/60 bg-surface/30"
        eyebrow={<>ETF <span className="text-primary">analytics</span></>}
        title="See inside every fund before you buy."
        body="Expense ratios, holdings, benchmarks, distributions and tracking information for every ETF, broken down visually."
        visual={
          <div className="panel grid items-center gap-8 rounded-3xl p-8 sm:grid-cols-[auto_1fr]">
            <Donut size={200} data={etfHoldings} center={<div className="text-center"><div className="text-xs text-muted-foreground">S&P 500 tracker</div><div className="text-lg font-semibold">503</div><div className="text-[10px] text-muted-foreground">holdings</div></div>} />
            <div>
              {etfHoldings.map((h) => <div key={h.name} className="flex items-center gap-2 py-1.5 text-[13px]"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: h.color }} />{h.name}<span className="ml-auto font-mono text-muted-foreground">{h.value}%</span></div>)}
              <div className="mt-4 grid grid-cols-2 gap-2 text-center text-[11px]">
                <div className="rounded-xl bg-surface-2 py-2"><div className="text-muted-foreground">Expense ratio</div><div className="font-medium">0.09%</div></div>
                <div className="rounded-xl bg-surface-2 py-2"><div className="text-muted-foreground">Tracking diff.</div><div className="font-medium">−0.02%</div></div>
              </div>
              <div className="mt-2 text-[10px] text-muted-foreground">Illustrative sector weights.</div>
            </div>
          </div>
        }
      />

      {/* Extended hours */}
      <section className="container py-24">
        <SectionHead eyebrow={<>Extended <span className="text-primary">hours</span></>} title="Trade before the bell and after it." body="Pre-market and after-hours trading where the venue and partner support it, with wider spreads clearly flagged." />
        <motion.div {...fadeUp} className="mx-auto mt-16 max-w-4xl"><SessionBar /></motion.div>
      </section>

      {/* Custody chain */}
      <section className="container pb-24">
        <SectionHead eyebrow={<>Regulated <span className="text-primary">custody</span></>} title="Where your shares actually live." body="Securities are designed to be held with regulated brokerage and custody partners, in client-segregated accounts, never on Solventra's balance sheet." />
        <div className="mx-auto mt-16 flex max-w-5xl flex-col items-center gap-4 md:flex-row md:justify-between">
          {[
            { icon: User, t: "You", s: "Beneficial owner" },
            { icon: Building2, t: "Solventra", s: "Introducing platform" },
            { icon: Landmark, t: "Broker partner", s: "Licensed executing broker" },
            { icon: Vault, t: "Custodian / CSD", s: "Segregated client account" },
          ].map((n, i, arr) => (
            <div key={n.t} className="flex flex-col items-center gap-4 md:flex-row">
              <motion.div {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.12 }} className="flex flex-col items-center text-center">
                <div className="grid h-20 w-20 place-items-center rounded-full border border-border bg-gradient-to-br from-surface-3 to-background shadow-[0_0_40px_hsl(var(--primary)/0.2)]"><n.icon className="h-7 w-7 text-primary" /></div>
                <div className="mt-3 font-medium">{n.t}</div>
                <div className="text-[12px] text-muted-foreground">{n.s}</div>
              </motion.div>
              {i < arr.length - 1 && <ArrowRight className="h-5 w-5 rotate-90 text-muted-foreground md:mx-4 md:rotate-0" />}
            </div>
          ))}
        </div>
      </section>

      <CtaBand title="Build a global portfolio." body="From blue chips to African growth stories, in one account." secondary={{ to: "/markets", label: "Browse markets" }} />
    </>
  );
}
