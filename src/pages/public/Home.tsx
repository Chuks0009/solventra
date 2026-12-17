import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight, Bitcoin, LineChart, Landmark, Globe2, Gem, Layers, CandlestickChart, ShieldCheck, Lock, KeyRound, Scale,
  Building2, Sparkles, Wallet, PieChart, Activity, UserPlus, ScanFace, Banknote, Rocket, Radar, BookCheck, TrendingUp, Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Globe3D } from "@/components/three/Scene3D";
import { AssetIcon, ChangeText, FlashPrice, SimBadge, Sparkline, FeedBadge } from "@/components/common";
import { AreaChartPro } from "@/components/charts/AreaChartPro";
import { Donut } from "@/components/charts/Donut";
import { INSTRUMENTS, INSTRUMENT_MAP, type AssetClass, type Instrument } from "@/data/instruments";
import { useCandles } from "@/hooks/useCandles";
import { useMarket, changePct } from "@/store/market";
import { generateSeries } from "@/lib/sim";
import {
  fadeUp, SectionHead, Eyebrow, LogoMarquee, Phone, Podium, PayCard, Cube, HubDiagram, FlowSteps, Pin, StatsBand, DotWave, Photo, Chip,
} from "@/components/visuals";
import { WorldMap } from "@/components/visuals/WorldMap";
import { cn } from "@/lib/utils";

/* Each market gets its own scene: photo, story and the live instruments behind it */
const MARKETS: { key: AssetClass; icon: typeof LineChart; title: string; body: string; image: string; to: string; tags: string[] }[] = [
  { key: "stock", icon: LineChart, title: "Global equities", body: "US, UK, European, Asian and African stocks with fractional shares, company research and corporate actions.", image: "/images/street.jpg", to: "/securities", tags: ["NASDAQ", "NYSE", "LSE", "NGX", "JSE"] },
  { key: "crypto", icon: Bitcoin, title: "Crypto exchange", body: "Spot, margin and perpetuals across 25+ assets and every major network, with real order-book depth.", image: "/images/bitcoin.jpg", to: "/crypto", tags: ["Spot", "Perpetuals", "10 networks"] },
  { key: "etf", icon: Layers, title: "ETFs", body: "Index, sector, thematic, bond, gold and crypto-linked funds with holdings, expense ratios and distributions.", image: "/images/candles.jpg", to: "/securities", tags: ["Index", "Thematic", "Bond"] },
  { key: "forex", icon: Globe2, title: "Forex", body: "Majors, minors and exotics including USD/NGN, with pip calculators, session clocks and professional risk tools.", image: "/images/trading.jpg", to: "/trading", tags: ["Majors", "Exotics", "1:30 retail"] },
  { key: "future", icon: CandlestickChart, title: "Futures & options", body: "Index, energy, metals and rates futures, plus options chains with implied volatility and full Greeks.", image: "/images/towers.jpg", to: "/trading", tags: ["Index", "Energy", "Rates"] },
  { key: "commodity", icon: Gem, title: "Commodities & metals", body: "Gold, silver, platinum, energy and agriculture, available spot or as fully allocated bullion.", image: "/images/gold.jpg", to: "/products", tags: ["Gold", "Energy", "Agri"] },
  { key: "bond", icon: Landmark, title: "Fixed income", body: "Treasuries, gilts, Bunds, Eurobonds and investment-grade corporates, with ladders and yield analytics.", image: "/images/treasury.jpg", to: "/products", tags: ["UST", "Gilts", "Bunds"] },
];

export default function Home() {
  const quotes = useMarket((s) => s.quotes);
  const ticker = INSTRUMENTS.filter((i) => ["crypto", "stock", "forex", "commodity", "etf"].includes(i.assetClass) && i.category !== "Stablecoin").slice(0, 40);
  const pfSeries = useMemo(() => generateSeries("home-pf", 248955, 0.01, 180, 86_400_000, Date.now(), 0.0008), []);
  const { candles: btcCandles } = useCandles(INSTRUMENT_MAP["BTC-USD"], "1H", 120);
  const btcSeries = useMemo(() => btcCandles.map((c) => ({ t: c.t, v: c.c })), [btcCandles]);

  return (
    <div className="overflow-hidden">
      {/* ── HERO ─────────────────────────────────────── */}
      <section className="relative min-h-[100svh] pt-[72px]">
        <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
        <div className="pointer-events-none absolute left-1/2 top-1/3 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-primary/20 blur-[140px]" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-[400px] w-[500px] rounded-full bg-success/10 blur-[120px]" />

        <div className="container relative grid min-h-[calc(100svh-72px)] items-center gap-6 lg:grid-cols-[1.05fr_1fr]">
          <div className="relative z-10 py-12">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-primary" /> Multi-asset investment & trading ecosystem
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, duration: 0.7 }} className="mt-6 text-[24px] leading-[1.3] sm:text-[36px] xl:text-[44px]">
              One Ecosystem.
              <br />
              <span className="text-gradient">Limitless Investment</span>
              <br />
              Opportunities.
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, duration: 0.7 }} className="mt-6 max-w-xl text-[17px] leading-relaxed text-muted-foreground">
              One account for global equities, ETFs, crypto, forex, derivatives, fixed income and private markets — with an institutional-grade terminal, unified portfolio analytics and multi-currency accounts.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" asChild className="group"><Link to="/register">Open an account <ArrowRight className="transition-transform group-hover:translate-x-0.5" /></Link></Button>
              <Button size="lg" variant="glass" asChild><Link to="/login">Explore the live demo</Link></Button>
            </motion.div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-12 grid max-w-lg grid-cols-3 gap-6">
              {[["7", "Asset classes"], ["130+", "Instruments in demo"], ["14", "Currencies"]].map(([v, l]) => (
                <div key={l}><div className="font-display text-3xl font-semibold">{v}</div><div className="mt-1 text-xs text-muted-foreground">{l}</div></div>
              ))}
            </motion.div>
          </div>

          <div className="relative h-[460px] sm:h-[560px] lg:h-[720px]">
            <Globe3D variant="hero" />
            <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 }} className="glass absolute left-0 top-[18%] hidden w-56 animate-float rounded-2xl p-4 shadow-2xl sm:block">
              <div className="flex items-center gap-2"><AssetIcon inst={INSTRUMENT_MAP["BTC-USD"]} size={28} /><div className="text-sm font-medium">Bitcoin</div><ChangeText value={changePct(quotes["BTC-USD"])} className="ml-auto text-xs" /></div>
              <div className="mt-2 text-xl font-semibold"><FlashPrice value={quotes["BTC-USD"].price} decimals={2} prefix="$" /></div>
              <Sparkline data={btcSeries.slice(-40).map((d) => d.v)} width={190} height={40} />
            </motion.div>
            <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.75 }} className="glass absolute bottom-[16%] right-0 hidden w-60 rounded-2xl p-4 shadow-2xl sm:block" style={{ animation: "float 7s ease-in-out infinite 1s" }}>
              <div className="text-xs text-muted-foreground">Total portfolio</div>
              <div className="mt-1 text-2xl font-semibold">$248,955.20</div>
              <div className="mt-1 text-xs text-success">▲ 12.4% this year</div>
              <div className="mt-3 flex h-1.5 overflow-hidden rounded-full">
                <div className="bg-primary" style={{ width: "38%" }} /><div className="bg-success" style={{ width: "27%" }} /><div className="bg-sky-400" style={{ width: "15%" }} /><div className="bg-amber-400" style={{ width: "12%" }} /><div className="bg-slate-400" style={{ width: "8%" }} />
              </div>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="glass absolute right-[8%] top-[8%] hidden rounded-xl px-3 py-2 text-xs shadow-xl md:block">
              <span className="text-muted-foreground">EUR/USD</span> <FlashPrice value={quotes["EURUSD.FX"].price} decimals={5} className="ml-1 font-medium" />
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── TICKER ──────────────────────────────────── */}
      <section className="relative border-y border-border/60 bg-surface/50 py-3">
        <div className="flex w-max animate-marquee gap-8 hover:[animation-play-state:paused]">
          {[...ticker, ...ticker].map((i, k) => (
            <Link key={k} to={`/markets`} className="flex items-center gap-2 whitespace-nowrap text-[13px]">
              <AssetIcon inst={i} size={20} />
              <span className="font-medium">{i.symbol}</span>
              <span className="num text-muted-foreground">{quotes[i.id].price.toLocaleString("en-US", { maximumFractionDigits: i.decimals })}</span>
              <ChangeText value={changePct(quotes[i.id])} className="text-xs" />
            </Link>
          ))}
        </div>
        <FeedBadge className="absolute right-3 top-1/2 -translate-y-1/2 bg-background" />
      </section>

      {/* ── TRUSTED PARTNERS ────────────────────────── */}
      <section className="py-20">
        <motion.p {...fadeUp} className="text-center text-sm text-muted-foreground">
          Trusted by teams across <span className="text-success">banking, custody & payments</span>
        </motion.p>
        <LogoMarquee className="mt-10" direction="right" />
        <p className="mt-6 text-center text-[11px] text-muted-foreground/70">Partner logos are illustrative placeholders in this demo.</p>
      </section>

      <MarketsExplorer />
      <TopMovers />

      {/* ── TERMINAL (annotated diagram) ─────────────── */}
      <section className="relative py-28">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[600px] -translate-y-1/2 bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.16),transparent_65%)]" />
        <div className="container relative">
          <SectionHead
            eyebrow={<>Advanced <span className="text-primary">trading terminal</span></>}
            title={<>Built for professionals.<br />Clear enough for everyone.</>}
            body="Every part of the terminal explains itself: charts, depth, order types and risk are visible before you commit a single dollar."
          />
          <div className="relative mx-auto mt-24 max-w-5xl">
            <Pin label="Pro charting · MA, RSI, MACD, VWAP" icon={CandlestickChart} className="left-[8%] -top-16" line={58} delay={0.3} />
            <Pin label="Live order-book depth" icon={Layers} className="right-[6%] -top-16" line={58} delay={0.45} />
            <Pin label="Fees, margin & slippage previewed" icon={Scale} className="-bottom-20 right-[4%]" side="up" line={52} delay={0.6} />
            <Pin label="Market · limit · stop · stop-limit" icon={Activity} className="-bottom-20 left-[20%]" side="up" line={52} delay={0.75} />
            <motion.div initial={{ opacity: 0, rotateX: 28, y: 80 }} whileInView={{ opacity: 1, rotateX: 10, y: 0 }} viewport={{ once: true, margin: "-100px" }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} style={{ transformPerspective: 1600 }}>
              <div className="border-glow rounded-2xl bg-card p-2 shadow-[0_60px_120px_-40px_hsl(var(--primary)/0.5)]">
                <div className="grid gap-2 rounded-xl bg-background p-3 md:grid-cols-[1fr_220px]">
                  <div className="panel p-4">
                    <div className="flex items-center gap-3">
                      <AssetIcon inst={INSTRUMENT_MAP["BTC-USD"]} size={30} />
                      <div><div className="text-sm font-semibold">BTC/USD</div><div className="text-[11px] text-muted-foreground">Bitcoin · Spot</div></div>
                      <div className="ml-auto text-right"><div className="font-semibold"><FlashPrice value={quotes["BTC-USD"].price} decimals={2} /></div><ChangeText value={changePct(quotes["BTC-USD"])} className="text-xs" /></div>
                    </div>
                    <AreaChartPro data={btcSeries} height={240} showAxes={false} />
                  </div>
                  <div className="panel space-y-1 p-3 text-[11px]">
                    <div className="mb-2 text-xs font-medium">Order book</div>
                    {Array.from({ length: 6 }).map((_, i) => <div key={"a" + i} className="relative flex justify-between"><div className="absolute inset-y-0 right-0 bg-danger/10" style={{ width: `${20 + i * 12}%` }} /><span className="num relative text-danger">{(quotes["BTC-USD"].price + (6 - i) * 12.5).toFixed(2)}</span><span className="num relative text-muted-foreground">{(0.12 + i * 0.07).toFixed(3)}</span></div>)}
                    <div className="my-1 border-y border-border py-1 text-center text-sm font-semibold"><FlashPrice value={quotes["BTC-USD"].price} decimals={2} /></div>
                    {Array.from({ length: 6 }).map((_, i) => <div key={"b" + i} className="relative flex justify-between"><div className="absolute inset-y-0 right-0 bg-success/10" style={{ width: `${80 - i * 11}%` }} /><span className="num relative text-success">{(quotes["BTC-USD"].price - (i + 1) * 12.5).toFixed(2)}</span><span className="num relative text-muted-foreground">{(0.2 + i * 0.05).toFixed(3)}</span></div>)}
                    <div className="grid grid-cols-2 gap-1 pt-2"><div className="rounded bg-success py-1.5 text-center font-semibold text-[#06150e]">Buy</div><div className="rounded bg-danger py-1.5 text-center font-semibold text-white">Sell</div></div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
          <div className="mt-32 text-center"><Button variant="glass" size="lg" asChild><Link to="/trading">Tour the terminal <ArrowRight /></Link></Button></div>
        </div>
      </section>

      {/* ── WEALTH (phone on podium) ─────────────────── */}
      <section className="relative py-24">
        <div className="pointer-events-none absolute right-0 top-1/2 h-[520px] w-[620px] -translate-y-1/2 rounded-full bg-primary/15 blur-[140px]" />
        <div className="container relative grid items-center gap-16 lg:grid-cols-2">
          <div>
            <SectionHead
              align="left"
              eyebrow={<>Portfolio <span className="text-primary">& wealth</span></>}
              title="See everything you own, in one place."
              body="Consolidated valuation across every asset class and currency — with benchmarks, volatility, drawdown, Sharpe ratio and exposure by sector, region and currency."
            />
            <motion.div {...fadeUp} className="mt-10 space-y-5">
              {[
                [PieChart, "Allocation & exposure", "By asset class, sector, region and currency."],
                [Activity, "Risk analytics", "Volatility, drawdown, Sharpe and correlation."],
                [Wallet, "Multi-currency accounts", "Hold, convert and spend in 14 currencies."],
              ].map(([I, t, b], k) => {
                const Icon = I as typeof Activity;
                return (
                  <div key={t as string} className="group flex items-start gap-4">
                    <div className="font-mono text-xs text-muted-foreground/60">0{k + 1}</div>
                    <div className="flex-1 border-b border-border/60 pb-5">
                      <div className="flex items-center gap-2 text-[17px] font-medium"><Icon className="h-4 w-4 text-success" />{t as string}</div>
                      <p className="mt-1 text-sm text-muted-foreground">{b as string}</p>
                    </div>
                  </div>
                );
              })}
            </motion.div>
          </div>

          <motion.div {...fadeUp} className="relative flex min-h-[640px] items-end justify-center">
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2"><Podium /></div>
            <motion.div initial={{ rotate: -18, x: -40, opacity: 0 }} whileInView={{ rotate: -12, x: 0, opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.3, duration: 0.9 }} className="absolute bottom-[150px] left-[2%] z-0 hidden sm:block">
              <PayCard />
            </motion.div>
            <div className="relative z-10 mb-16 animate-float">
              <Phone style={{ transform: "rotate(4deg)" }}>
                <div className="px-4 pt-5">
                  <div className="text-[11px] text-muted-foreground">Welcome back</div>
                  <div className="text-sm font-semibold">Demo Investor</div>
                  <div className="mt-4 rounded-2xl bg-gradient-to-br from-primary/40 via-primary/15 to-success/20 p-4">
                    <div className="text-[10px] text-foreground/70">Total portfolio</div>
                    <div className="mt-1 text-xl font-semibold">$248,955</div>
                    <div className="text-[10px] text-success">▲ 12.4% · 1Y</div>
                  </div>
                  <div className="-mx-2 mt-2"><AreaChartPro data={pfSeries} height={110} showAxes={false} /></div>
                  <div className="mt-1 flex items-center gap-3">
                    <Donut size={74} data={[{ name: "Stocks", value: 38, color: "hsl(var(--primary))" }, { name: "Crypto", value: 27, color: "hsl(var(--success))" }, { name: "Bonds", value: 15, color: "#38bdf8" }, { name: "Gold", value: 12, color: "#fbbf24" }, { name: "Cash", value: 8, color: "#94a3b8" }]} />
                    <div className="space-y-1 text-[10px]">
                      {[["Stocks", "38%", "bg-primary"], ["Crypto", "27%", "bg-success"], ["Bonds", "15%", "bg-sky-400"], ["Gold", "12%", "bg-amber-400"]].map(([n, v, c]) => <div key={n} className="flex items-center gap-1.5"><span className={cn("h-1.5 w-1.5 rounded-full", c)} />{n}<span className="ml-2 text-muted-foreground">{v}</span></div>)}
                    </div>
                  </div>
                  <div className="mt-3 space-y-2">
                    {["NVDA.NASDAQ", "BTC-USD", "XAU.CMD"].map((id) => (
                      <div key={id} className="flex items-center gap-2 rounded-xl bg-surface-2 px-2.5 py-2">
                        <AssetIcon inst={INSTRUMENT_MAP[id]} size={22} />
                        <div className="text-[11px] font-medium">{INSTRUMENT_MAP[id].symbol}</div>
                        <ChangeText value={changePct(quotes[id])} className="ml-auto text-[10px]" />
                      </div>
                    ))}
                  </div>
                </div>
              </Phone>
            </div>
            <Chip className="right-[0%] top-[14%] z-20" delay={0.5}>
              <div className="flex items-center gap-3">
                <div className="relative h-11 w-11">
                  <svg viewBox="0 0 36 36" className="h-11 w-11 -rotate-90"><circle cx="18" cy="18" r="15" fill="none" stroke="hsl(var(--border))" strokeWidth="4" /><circle cx="18" cy="18" r="15" fill="none" stroke="hsl(var(--success))" strokeWidth="4" strokeDasharray="70 100" strokeLinecap="round" /></svg>
                  <span className="absolute inset-0 grid place-items-center text-[10px] font-semibold">1.42</span>
                </div>
                <div><div className="text-[11px] text-muted-foreground">Sharpe ratio</div><div className="text-sm font-medium">Top quartile</div></div>
              </div>
            </Chip>
            <Chip className="left-[4%] top-[8%] z-20 hidden md:block" delay={0.7}>
              <div className="text-[11px] text-muted-foreground">Max drawdown</div>
              <div className="text-lg font-semibold text-danger">−8.6%</div>
            </Chip>
            <p className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-[11px] text-muted-foreground">Illustrative figures.</p>
          </motion.div>
        </div>
      </section>

      {/* ── HOW IT WORKS ───────────────────────────── */}
      <section className="container py-24">
        <SectionHead eyebrow={<>How it <span className="text-primary">works</span></>} title={<>From sign-up to first trade,<br />in four clear steps.</>} />
        <FlowSteps
          className="mt-16"
          steps={[
            { icon: UserPlus, title: "Create your account", body: "Choose your investor type and jurisdiction in a few minutes." },
            { icon: ScanFace, title: "Verify your identity", body: "Secure KYC with document and liveness checks." },
            { icon: Banknote, title: "Fund in 14 currencies", body: "Bank transfer, card or crypto, all reconciled to the ledger." },
            { icon: Rocket, title: "Trade & invest", body: "Every market and product from one account and one portfolio." },
          ]}
        />
      </section>

      {/* ── SECURITY (hub diagram) ─────────────────── */}
      <section className="relative overflow-hidden border-y border-border/60 bg-surface/30 py-28">
        <div className="pointer-events-none absolute inset-0 opacity-60"><DotWave amplitude={0.6} speed={0.5} colors={["#7c3aed", "#10b981"]} /></div>
        <div className="container relative grid items-center gap-16 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <SectionHead
              align="left"
              eyebrow={<>Security & <span className="text-primary">asset protection</span></>}
              title={<>Fully protected.<br />Completely transparent.</>}
              body="Security is foundational, not a feature. Six independent layers sit between your assets and every possible failure — each one visible in your account."
            />
            <motion.ul {...fadeUp} className="mt-8 grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {["Qualified, segregated custody", "Phishing-resistant passkeys", "24-hour allowlist holds", "Four-eyes approval on large moves", "Immutable audit trail", "Sanctions & fraud screening"].map((t) => (
                <li key={t} className="flex items-center gap-3 text-sm"><span className="grid h-6 w-6 place-items-center rounded-full bg-success/15"><Check className="h-3.5 w-3.5 text-success" /></span>{t}</li>
              ))}
            </motion.ul>
            <motion.div {...fadeUp} className="mt-10"><Button variant="glass" asChild><Link to="/security">How we protect you <ArrowRight /></Link></Button></motion.div>
          </div>
          <HubDiagram
            center={<Cube size={110} icon={ShieldCheck} />}
            nodes={[
              { icon: Lock, label: "Qualified custody", sub: "Cold storage & MPC" },
              { icon: KeyRound, label: "Passkeys & MFA", sub: "Phishing-resistant" },
              { icon: Wallet, label: "Withdrawal holds", sub: "24h allowlist" },
              { icon: BookCheck, label: "Double-entry ledger", sub: "Balances derived" },
              { icon: Building2, label: "Rules engine", sub: "Per jurisdiction" },
              { icon: Radar, label: "24/7 monitoring", sub: "AML · fraud" },
            ]}
          />
        </div>
      </section>

      {/* ── GLOBAL REACH ───────────────────────────── */}
      <section className="container py-28">
        <SectionHead
          eyebrow={<>Built for <span className="text-primary">global scale</span></>}
          title="Local access. Global markets."
          body="A multi-entity architecture designed to add jurisdictions, currencies, exchanges and banking partners without rebuilding the platform."
        />
        <motion.div {...fadeUp} className="relative mx-auto mt-16 max-w-5xl">
          <WorldMap
            arcs
            pins={[
              { lon: 3.4, lat: 6.5, label: "Lagos", sub: "NGX · NGN", tone: "success" },
              { lon: -0.1, lat: 51.5, label: "London", sub: "LSE · GBP" },
              { lon: -74, lat: 40.7, label: "New York", sub: "NYSE · NASDAQ" },
              { lon: 55.3, lat: 25.2, label: "Dubai", sub: "AED" },
              { lon: 28, lat: -26.2, label: "Johannesburg", sub: "JSE · ZAR" },
              { lon: 103.8, lat: 1.35, label: "Singapore", sub: "SGD" },
              { lon: 139.7, lat: 35.7, label: "Tokyo", sub: "TSE · JPY" },
              { lon: 8.7, lat: 50.1, label: "Frankfurt", sub: "XETRA · EUR" },
            ]}
          />
        </motion.div>
        <StatsBand items={[{ value: "7", label: "Asset classes" }, { value: "130+", label: "Instruments in demo" }, { value: "14", label: "Currencies" }, { value: "10", label: "Blockchain networks" }]} />
      </section>

      {/* ── CTA ────────────────────────────────────── */}
      <section className="container pb-28">
        <motion.div {...fadeUp} className="border-glow relative overflow-hidden rounded-[32px] bg-card px-8 py-20 text-center md:px-16">
          <div className="pointer-events-none absolute inset-0 opacity-80"><DotWave ribbon colors={["#8b5cf6", "#22d3ee"]} amplitude={0.9} /></div>
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,hsl(var(--card)/0.92)_15%,transparent_55%)]" />
          <div className="relative">
            <Eyebrow>Open in minutes</Eyebrow>
            <h2 className="mt-5 text-4xl font-semibold tracking-tight md:text-6xl">One account.<br />Multiple markets.</h2>
            <p className="mx-auto mt-5 max-w-xl text-muted-foreground">Individuals, professional traders, institutions and wealth clients — all on one platform designed for global scale.</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Button size="lg" asChild><Link to="/register">Open an account</Link></Button>
              <Button size="lg" variant="glass" asChild><Link to="/institutional">Institutional services</Link></Button>
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}

/* ───────── Interactive markets explorer: tabs + photo scene + live instruments ───────── */
function MarketsExplorer() {
  const quotes = useMarket((s) => s.quotes);
  const [idx, setIdx] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto) return;
    const t = window.setInterval(() => setIdx((i) => (i + 1) % MARKETS.length), 6000);
    return () => window.clearInterval(t);
  }, [auto]);
  const m = MARKETS[idx];
  const list = INSTRUMENTS.filter((i) => i.assetClass === m.key && i.category !== "Stablecoin").slice(0, 4);

  return (
    <section className="container py-24">
      <div className="grid gap-12 lg:grid-cols-[380px_1fr] lg:gap-16">
        <div>
          <SectionHead
            align="left"
            eyebrow={<>One account · <span className="text-primary">every market</span></>}
            title="Global markets, unified."
            body="Each market has its own environment, pricing, order types, disclosures and risk controls — all inside one consistent account."
          />
          <div className="mt-8 space-y-1">
            {MARKETS.map((mk, i) => (
              <button
                key={mk.key}
                onClick={() => { setIdx(i); setAuto(false); }}
                className={cn("group relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-4 py-3 text-left transition-colors", i === idx ? "bg-surface-2 text-foreground" : "text-muted-foreground hover:bg-surface/60 hover:text-foreground")}
              >
                <mk.icon className={cn("h-4 w-4", i === idx && "text-primary")} />
                <span className="text-[15px] font-medium">{mk.title}</span>
                <ArrowRight className={cn("ml-auto h-4 w-4 transition-all", i === idx ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0")} />
                {i === idx && auto && <motion.span key={idx} className="absolute bottom-0 left-0 h-[2px] bg-primary" initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 6, ease: "linear" }} />}
              </button>
            ))}
          </div>
        </div>

        <div className="relative min-h-[520px]">
          <AnimatePresence mode="wait">
            <motion.div key={m.key} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.45 }} className="absolute inset-0">
              <Photo src={m.image} alt={m.title} className="h-full">
                <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/40 to-transparent" />
                <div className="absolute left-0 top-0 max-w-md p-8">
                  <div className="flex flex-wrap gap-1.5">{m.tags.map((t) => <span key={t} className="glass rounded-full px-2.5 py-1 text-[11px]">{t}</span>)}</div>
                  <h3 className="mt-5 text-3xl font-semibold tracking-tight">{m.title}</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-foreground/80">{m.body}</p>
                  <Link to={m.to} className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary">Explore {m.title.toLowerCase()} <ArrowRight className="h-4 w-4" /></Link>
                </div>
                <div className="glass absolute bottom-6 right-6 w-[min(330px,calc(100%-3rem))] rounded-2xl p-4 shadow-2xl">
                  <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground"><span>Live in demo</span><SimBadge /></div>
                  <div className="divide-y divide-border/60">
                    {list.map((i) => <InstrumentRow key={i.id} inst={i} price={quotes[i.id].price} chg={changePct(quotes[i.id])} />)}
                  </div>
                </div>
              </Photo>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function InstrumentRow({ inst, price, chg }: { inst: Instrument; price: number; chg: number }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <AssetIcon inst={inst} size={28} />
      <div className="min-w-0"><div className="text-[13px] font-medium">{inst.symbol}</div><div className="truncate text-[11px] text-muted-foreground">{inst.name}</div></div>
      <div className="ml-auto text-right"><div className="num text-[13px]">{price.toLocaleString("en-US", { maximumFractionDigits: inst.decimals, minimumFractionDigits: Math.min(2, inst.decimals) })}</div><ChangeText value={chg} className="text-[11px]" /></div>
    </div>
  );
}

/* ───────── "Top coin updates" row: computed from the live simulated quotes ───────── */
function TopMovers() {
  const quotes = useMarket((s) => s.quotes);
  const crypto = INSTRUMENTS.filter((i) => i.assetClass === "crypto" && i.category !== "Stablecoin");
  const by = (f: (i: Instrument) => number) => [...crypto].sort((a, b) => f(b) - f(a));
  const ch = (i: Instrument) => changePct(quotes[i.id]);
  const vol = (i: Instrument) => quotes[i.id].volume24 * quotes[i.id].price;
  const picks: { label: string; inst: Instrument; icon: typeof TrendingUp }[] = [
    { label: "Highest volume", inst: by(vol)[0], icon: Activity },
    { label: "Top gainer", inst: by(ch)[0], icon: TrendingUp },
    { label: "Runner-up", inst: by(ch)[1], icon: TrendingUp },
    { label: "Most traded", inst: by(vol)[1], icon: Layers },
    { label: "Biggest dip", inst: by((i) => -ch(i))[0], icon: Activity },
    { label: "Trending", inst: by(vol)[2], icon: Sparkles },
  ];
  return (
    <section className="container pb-24">
      <SectionHead eyebrow={<>Featured <span className="text-primary">crypto markets</span></>} title="Top crypto updates" />
      <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {picks.map((p, k) => (
          <motion.div key={p.label} {...fadeUp} transition={{ ...fadeUp.transition, delay: k * 0.05 }}>
            <Link to={`/app/markets/${encodeURIComponent(p.inst.id)}`} className="group block rounded-2xl border border-border/70 bg-gradient-to-b from-surface/80 to-background p-4 transition hover:-translate-y-1 hover:border-primary/40">
              <div className="text-[12px] text-muted-foreground">{p.label}</div>
              <div className="mt-3"><AssetIcon inst={p.inst} size={30} /></div>
              <div className="mt-3 text-sm font-medium">{p.inst.name}</div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <FlashPrice value={quotes[p.inst.id].price} decimals={p.inst.decimals > 2 ? 4 : 2} prefix="$" className="text-[13px]" />
                <ChangeText value={ch(p.inst)} className="text-[11px]" />
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
