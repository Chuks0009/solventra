import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, Check, ChevronDown, Minus, Plus, Star, ArrowDown, ArrowLeftRight, Download, Upload } from "lucide-react";
import { motion } from "framer-motion";
import { PageHeader, Segmented, AssetIcon, ChangePill, ChangeText, DimDigits, Sparkline, TiltCard, FlashPrice } from "@/components/common";
import { AreaChartPro } from "@/components/charts/AreaChartPro";
import { Donut } from "@/components/charts/Donut";
import { Orb3D } from "@/components/three/Scene3D";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { usePortfolio } from "@/hooks/usePortfolio";
import { useAccount } from "@/store/account";
import { useMarket, changePct } from "@/store/market";
import { useUI } from "@/store/ui";
import { generateSeries } from "@/lib/sim";
import { useSparkline } from "@/hooks/useCandles";
import { fmtMoney, fmtPct, fmtCompact, timeAgo } from "@/lib/format";
import { ASSET_CLASS_COLOR, ASSET_CLASS_LABEL, FX_TO_USD, INSTRUMENT_MAP, CURRENCY_META } from "@/data/instruments";
import { cn } from "@/lib/utils";

type Range = "12m" | "6m" | "30d" | "7d" | "24h";
const RANGES: Record<Range, { points: number; step: number; label: string }> = {
  "12m": { points: 365, step: 86_400_000, label: "vs 12 months ago" },
  "6m": { points: 182, step: 86_400_000, label: "vs 6 months ago" },
  "30d": { points: 120, step: 21_600_000, label: "vs last month" },
  "7d": { points: 168, step: 3_600_000, label: "vs last week" },
  "24h": { points: 96, step: 900_000, label: "vs yesterday" },
};

export default function Overview() {
  const p = usePortfolio();
  const user = useAccount((s) => s.user)!;
  const watchlist = useAccount((s) => s.watchlist);
  const toggleWatch = useAccount((s) => s.toggleWatch);
  const transactions = useAccount((s) => s.transactions);
  const orders = useAccount((s) => s.orders);
  const quotes = useMarket((s) => s.quotes);
  const { openTicket, openFunding } = useUI();
  const nav = useNavigate();

  const [range, setRange] = useState<Range>("6m");
  const [ccy, setCcy] = useState("USD");
  const [featured, setFeatured] = useState("BTC-USD");
  const [selected, setSelected] = useState<string[]>(() => p.holdings.filter((h) => h.inst.assetClass === "crypto").slice(0, 3).map((h) => h.inst.id));

  const r = RANGES[range];
  // Real history: cumulative net deposits (deposits − paid withdrawals) over time; the last point is today's value.
  const flows = useMemo(
    () => transactions
      .filter((x) => x.status === "completed" && (x.type === "deposit" || x.type === "withdrawal"))
      .map((x) => ({ ts: x.ts, usd: (x.type === "deposit" ? 1 : -1) * x.amount * (FX_TO_USD[x.currency] ?? 0) }))
      .sort((a, b) => a.ts - b.ts),
    [transactions],
  );
  const netDeposits = flows.reduce((a, x) => a + x.usd, 0);
  const series = useMemo(() => {
    const now = Date.now();
    const pts = Array.from({ length: r.points }, (_, i) => {
      const ts = now - (r.points - 1 - i) * r.step;
      return { t: ts, v: flows.filter((x) => x.ts <= ts).reduce((a, x) => a + x.usd, 0) };
    });
    if (pts.length) pts[pts.length - 1].v = p.totalUSD;
    return pts;
  }, [flows, r.points, r.step, p.totalUSD]);
  const periodChange = netDeposits > 0 ? p.totalUSD / netDeposits - 1 : 0;

  const fInst = INSTRUMENT_MAP[featured];
  const fq = quotes[featured];
  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 18 ? "Good afternoon" : "Good evening";

  const toggleSel = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const selValue = p.holdings.filter((h) => selected.includes(h.inst.id)).reduce((a, h) => a + h.valueUSD, 0);
  const fx = FX_TO_USD[ccy] ?? 1;

  const alloc = Object.entries(p.byClass)
    .filter(([, v]) => (v ?? 0) > 0)
    .map(([k, v]) => ({ name: k === "cash" ? "Cash" : k === "products" ? "Investment products" : ASSET_CLASS_LABEL[k as keyof typeof ASSET_CLASS_LABEL], value: v!, color: k === "cash" ? "hsl(240 5% 40%)" : k === "products" ? "hsl(280 70% 70%)" : ASSET_CLASS_COLOR[k as keyof typeof ASSET_CLASS_COLOR] }))
    .sort((a, b) => b.value - a.value);

  const openOrders = orders.filter((o) => o.status === "accepted" || o.status === "triggered").length;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        crumbs={[{ label: "Dashboard", to: "/app" }, { label: "Overview" }]}
        description={`${greeting}, ${user.name.split(" ")[0]}. Here’s your consolidated position across every market.`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => openFunding("deposit")}><Download /> Deposit</Button>
            <Button variant="secondary" size="sm" onClick={() => openFunding("withdraw")}><Upload /> Withdraw</Button>
            <Button size="sm" onClick={() => nav("/app/trade")}><ArrowLeftRight /> Trade</Button>
          </>
        }
      >
        <Segmented
          value={range}
          onChange={setRange}
          options={[
            { value: "12m", label: "12 months" },
            { value: "6m", label: "6 months" },
            { value: "30d", label: "30 days" },
            { value: "7d", label: "7 days" },
            { value: "24h", label: "24 hours" },
          ]}
        />
      </PageHeader>

      {/* ── Hero row ───────────────────────────── */}
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="panel relative overflow-hidden">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
          <div className="grid gap-2 p-5 md:grid-cols-[230px_1fr] md:p-6">
            <div className="flex flex-col">
              <div className="flex items-center gap-2 text-[13px] text-muted-foreground">Total Portfolio</div>
              <div className="num mt-5 text-[34px] font-semibold leading-none tracking-tight md:text-[38px]">{fmtMoney(p.totalUSD, "USD")}</div>
              <div className="mt-3 flex items-center gap-2 text-[13px]">
                <ChangeText value={periodChange} />
                <span className="text-muted-foreground">vs. net deposits</span>
              </div>
              <div className="mt-auto hidden grid-cols-2 gap-3 pt-8 md:grid">
                <MiniStat label="Invested" value={fmtMoney(p.holdingsUSD, "USD", { compact: true })} />
                <MiniStat label="Cash" value={fmtMoney(p.cashUSD, "USD", { compact: true })} />
                <MiniStat label="Unrealised P&L" value={<span className={p.unrealizedUSD >= 0 ? "text-success" : "text-danger"}>{fmtMoney(p.unrealizedUSD, "USD", { compact: true })}</span>} />
                <MiniStat label="Today" value={<span className={p.dayChangeUSD >= 0 ? "text-success" : "text-danger"}>{fmtMoney(p.dayChangeUSD, "USD", { compact: true })}</span>} />
              </div>
            </div>
            <div className="-mx-2 md:mx-0">
              <AreaChartPro
                data={series}
                height={270}
                formatX={(t) => new Date(t).toLocaleDateString("en-US", range === "24h" ? { hour: "2-digit" } as any : range === "7d" ? { weekday: "short" } : range === "30d" ? { day: "numeric", month: "short" } : { month: "short" })}
              />
            </div>
          </div>
        </motion.div>

        {/* featured asset card */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="panel flex flex-col p-5 md:p-6">
          <div className="flex items-center gap-2.5 text-[14px]">
            <AssetIcon inst={fInst} size={26} />
            <span className="text-muted-foreground">{fInst.name} <span className="text-foreground/80">({fInst.symbol}-{fInst.quote})</span></span>
          </div>
          <div className="mt-5 flex items-end gap-3">
            <div className="text-[34px] font-semibold leading-none tracking-tight">
              <FlashPrice value={fq?.price ?? fInst.price} decimals={fInst.decimals} prefix={CURRENCY_META[fInst.quote]?.symbol} />
            </div>
            <ChangeText value={changePct(fq)} className="mb-1 text-sm" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => toggleWatch(featured)}>
              {watchlist.includes(featured) ? <><Check /> Watching</> : <><Star /> Add to Watchlist</>}
            </Button>
            <Button onClick={() => openTicket(featured, "buy")}>Track in Portfolio</Button>
          </div>
          <div className="mt-5 space-y-3.5 text-[13px]">
            <RangeRow label="24h Volume" value={fmtMoney(fq?.volume24 ?? 0, "USD", { compact: true })} pct={0.72} />
            <RangeRow label="24h High" value={fmtMoney(fq?.high24 ?? 0, fInst.quote, { decimals: fInst.decimals })} pct={1} />
            <RangeRow label="24h Low" value={fmtMoney(fq?.low24 ?? 0, fInst.quote, { decimals: fInst.decimals })} pct={fq ? (fq.price - fq.low24) / (fq.high24 - fq.low24 || 1) : 0.5} />
          </div>
          <Link to={`/app/markets/${encodeURIComponent(featured)}`} className="mt-auto flex items-center gap-1 pt-5 text-[13px] text-primary hover:underline">
            View full market details <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </motion.div>
      </div>

      {/* ── KPI tilt cards ───────────────────────── */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <TiltCard className="panel overflow-hidden rounded-xl">
          <div className="relative flex h-full items-center gap-3 p-5">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] text-muted-foreground">Portfolio health</div>
              <div className="num mt-2 text-2xl font-semibold">{fmtPct(p.unrealizedUSD / (p.costUSD || 1))}</div>
              <div className="mt-1 text-xs text-muted-foreground">Total return on cost</div>
            </div>
            <div className="-my-6 -mr-6 h-32 w-32 shrink-0"><Orb3D positive={p.unrealizedUSD >= 0} /></div>
          </div>
        </TiltCard>
        <KPI label="Available cash" value={fmtMoney(p.cashUSD, "USD")} sub={`${p.cash.length} currencies`} onClick={() => nav("/app/accounts")} />
        <KPI label="Today’s P&L" value={<span className={p.dayChangeUSD >= 0 ? "text-success" : "text-danger"}>{fmtMoney(p.dayChangeUSD, "USD")}</span>} sub={fmtPct(p.dayChangePct)} onClick={() => nav("/app/portfolio")} />
        <KPI label="Open orders" value={openOrders} sub={`${orders.filter((o) => o.status === "filled").length} filled all-time`} onClick={() => nav("/app/trade")} />
      </div>

      {/* ── Holdings table (sample style) ────────── */}
      <div className="panel mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-[13.5px]">
            <thead>
              <tr className="bg-surface-2/70 text-[12.5px] text-muted-foreground">
                <th className="w-[38%] px-5 py-3 text-left font-normal">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setSelected(selected.length ? [] : p.holdings.map((h) => h.inst.id))}
                      className="grid h-[18px] w-[18px] place-items-center rounded-[5px] bg-surface-3 text-foreground"
                      aria-label="Toggle all"
                    >
                      {selected.length > 0 && <Minus className="h-3 w-3" />}
                    </button>
                    <span>{selected.length} assets selected</span>
                    <ArrowDown className="h-3.5 w-3.5" />
                    {selected.length > 0 && <span className="num text-foreground">· {fmtMoney(selValue / fx, ccy)}</span>}
                  </div>
                </th>
                <th className="px-3 py-3 text-left font-normal">Amount</th>
                <th className="px-3 py-3 text-left font-normal">
                  <div className="flex items-center gap-2">
                    Price
                    <DropdownMenu>
                      <DropdownMenuTrigger className="flex items-center gap-1 rounded-md bg-surface-3 px-2 py-1 text-[11px] font-medium text-foreground">
                        {ccy} <ChevronDown className="h-3 w-3" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        {["USD", "EUR", "GBP", "NGN", "JPY"].map((c) => (
                          <DropdownMenuItem key={c} onClick={() => setCcy(c)}>{CURRENCY_META[c].flag} {c}</DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </th>
                <th className="px-3 py-3 text-left font-normal">Value</th>
                <th className="px-3 py-3 text-left font-normal">Movement</th>
                <th className="px-5 py-3 text-left font-normal">Chart</th>
              </tr>
            </thead>
            <tbody>
              {p.holdings.slice(0, 10).map((h) => {
                const sel = selected.includes(h.inst.id);
                const priceUSD = h.price * (FX_TO_USD[h.inst.quote] ?? 1);
                return (
                  <tr
                    key={h.inst.id}
                    onClick={() => setFeatured(h.inst.id)}
                    className={cn("group cursor-pointer border-t border-border/60 transition-colors hover:bg-surface-2/50", featured === h.inst.id && "bg-surface-2/40")}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={(e) => { e.stopPropagation(); toggleSel(h.inst.id); }}
                          className={cn("grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border transition-colors", sel ? "border-primary bg-primary-soft text-primary" : "border-transparent bg-surface-3")}
                          aria-label={`Select ${h.inst.symbol}`}
                        >
                          {sel && <Check className="h-3 w-3" strokeWidth={3} />}
                        </button>
                        <AssetIcon inst={h.inst} size={34} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{h.inst.name}</div>
                          <div className="text-xs text-muted-foreground">{h.inst.assetClass === "crypto" ? `${h.inst.symbol}/USD` : `${h.inst.symbol} · ${h.inst.exchange}`}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3"><DimDigits value={h.qty} decimals={h.qty >= 100 ? 3 : 5} dim={h.qty >= 100 ? 1 : 3} /></td>
                    <td className="num px-3">
                      {(priceUSD / fx).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: priceUSD / fx < 1 ? 4 : 2 })}
                      <span className="ml-1 text-muted-foreground">{ccy}</span>
                    </td>
                    <td className="num px-3">{fmtMoney(h.valueUSD / fx, ccy)}</td>
                    <td className="px-3"><ChangePill value={h.change24} /></td>
                    <td className="px-5 py-2">
                      <div className="flex items-center gap-3">
                        <SparkFor id={h.inst.id} price={h.price} vol={h.inst.vol} />
                        <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                          <Button size="sm" variant="success" className="h-7 px-2" onClick={(e) => { e.stopPropagation(); openTicket(h.inst.id, "buy"); }}>Buy</Button>
                          <Button size="sm" variant="secondary" className="h-7 px-2" onClick={(e) => { e.stopPropagation(); openTicket(h.inst.id, "sell"); }}>Sell</Button>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border/60 px-5 py-3 text-[13px]">
          <span className="text-muted-foreground">{p.holdings.length} holdings across {Object.keys(p.byClass).length - 1} asset classes</span>
          <Link to="/app/portfolio" className="text-primary hover:underline">View full portfolio →</Link>
        </div>
      </div>

      {/* ── Lower row ───────────────────────────── */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-medium">Allocation</h3>
            <Link to="/app/portfolio" className="text-xs text-primary hover:underline">Details</Link>
          </div>
          <div className="mt-4 flex items-center gap-5">
            <Donut data={alloc} size={150} center={<div><div className="text-[11px] text-muted-foreground">Classes</div><div className="text-lg font-semibold">{alloc.length}</div></div>} />
            <div className="flex-1 space-y-2 text-[13px]">
              {alloc.slice(0, 6).map((a) => (
                <div key={a.name} className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: a.color }} />
                  <span className="truncate text-muted-foreground">{a.name}</span>
                  <span className="num ml-auto">{((a.value / p.totalUSD) * 100).toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-medium">Watchlist</h3>
            <Link to="/app/markets" className="text-xs text-primary hover:underline">Add</Link>
          </div>
          <div className="mt-3 divide-y divide-border/60">
            {watchlist.slice(0, 6).map((id) => {
              const i = INSTRUMENT_MAP[id];
              if (!i) return null;
              const q = quotes[id];
              return (
                <Link key={id} to={`/app/markets/${encodeURIComponent(id)}`} className="flex items-center gap-3 py-2.5 hover:opacity-90">
                  <AssetIcon inst={i} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium">{i.symbol}</div>
                    <div className="truncate text-[11px] text-muted-foreground">{i.name}</div>
                  </div>
                  <div className="text-right text-[13px]">
                    <FlashPrice value={q?.price ?? i.price} decimals={i.decimals} />
                    <div><ChangeText value={changePct(q)} className="text-[11px]" /></div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-medium">Recent activity</h3>
            <Link to="/app/reports" className="text-xs text-primary hover:underline">All</Link>
          </div>
          <div className="mt-3 space-y-3">
            {[...transactions.slice(0, 3).map((t) => ({ id: t.id, ts: t.ts, title: `${t.type[0].toUpperCase() + t.type.slice(1)} · ${t.currency}`, sub: t.status, amt: `${t.type === "withdrawal" ? "-" : "+"}${fmtCompact(t.amount)} ${t.currency}`, pos: t.type !== "withdrawal" })),
              ...orders.slice(0, 3).map((o) => ({ id: o.id, ts: o.createdAt, title: `${o.side === "buy" ? "Buy" : "Sell"} ${INSTRUMENT_MAP[o.instrumentId]?.symbol}`, sub: o.status, amt: `${o.qty} @ ${o.avgFillPrice ? o.avgFillPrice.toFixed(2) : o.limitPrice ?? "mkt"}`, pos: o.side === "buy" }))]
              .sort((a, b) => b.ts - a.ts)
              .slice(0, 5)
              .map((a) => (
                <div key={a.id} className="flex items-center gap-3 text-[13px]">
                  <div className={cn("grid h-8 w-8 place-items-center rounded-lg", a.pos ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
                    {a.pos ? <Plus className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{a.title}</div>
                    <div className="text-[11px] capitalize text-muted-foreground">{a.sub.replace("_", " ")} · {timeAgo(a.ts)}</div>
                  </div>
                  <div className="num text-right text-[12px] text-muted-foreground">{a.amt}</div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SparkFor({ id, price, vol }: { id: string; price: number; vol: number }) {
  const live = useSparkline(INSTRUMENT_MAP[id], "1H", 32);
  const sim = useMemo(() => generateSeries(id + "spark", price, vol * 0.35, 32, 3_600_000).map((d) => d.v), [id, Math.round(price * 100) / 100]);
  return <Sparkline data={live ?? sim} width={110} height={34} />;
}

function MiniStat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="num mt-0.5 text-sm font-medium">{value}</div>
    </div>
  );
}

function RangeRow({ label, value, pct }: { label: string; value: string; pct: number }) {
  return (
    <div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">{label} - <b className="num font-semibold text-foreground">{value}</b></span>
      </div>
      <div className="mt-2 h-[3px] rounded-full bg-surface-3">
        <div className="h-full rounded-full bg-gradient-to-r from-primary/60 to-foreground/70" style={{ width: `${Math.min(Math.max(pct, 0.04), 1) * 100}%` }} />
      </div>
    </div>
  );
}

function KPI({ label, value, sub, onClick }: { label: string; value: React.ReactNode; sub?: string; onClick?: () => void }) {
  return (
    <TiltCard className="rounded-xl" intensity={6}>
      <button onClick={onClick} className="panel h-full w-full p-5 text-left transition-colors hover:border-primary/30">
        <div className="text-[13px] text-muted-foreground">{label}</div>
        <div className="num mt-2 text-2xl font-semibold">{value}</div>
        {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
      </button>
    </TiltCard>
  );
}
