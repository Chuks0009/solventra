import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { PageHeader, Segmented, Stat, AssetIcon, ChangePill, SimBadge, TiltCard } from "@/components/common";
import { AreaChartPro } from "@/components/charts/AreaChartPro";
import { Donut } from "@/components/charts/Donut";
import { Button } from "@/components/ui/button";
import { usePortfolio } from "@/hooks/usePortfolio";
import { useAccount, valueUSD } from "@/store/account";
import { useUI } from "@/store/ui";
import { generateSeries, seriesStats } from "@/lib/sim";
import { fmtMoney, fmtPct, fmtQty } from "@/lib/format";
import { ASSET_CLASS_COLOR, ASSET_CLASS_LABEL, CURRENCY_META, type AssetClass } from "@/data/instruments";
import { cn } from "@/lib/utils";

const PALETTE = ["hsl(258 92% 66%)", "hsl(155 68% 58%)", "hsl(199 89% 60%)", "hsl(38 92% 58%)", "hsl(330 80% 66%)", "hsl(220 12% 62%)", "hsl(45 75% 55%)", "hsl(280 70% 70%)"];

export default function Portfolio() {
  const p = usePortfolio();
  const ledger = useAccount((s) => s.ledger);
  const openTicket = useUI((s) => s.openTicket);
  const [range, setRange] = useState<"1m" | "3m" | "ytd" | "1y" | "all">("1y");
  const [allocBy, setAllocBy] = useState<"class" | "region" | "currency">("class");
  const [filter, setFilter] = useState<AssetClass | "all">("all");

  const points = { "1m": 30, "3m": 90, ytd: Math.max(Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 1).getTime()) / 86_400_000), 2), "1y": 365, all: 730 }[range];
  const base = useMemo(() => generateSeries("pf-" + range, 1, 0.011, points, 86_400_000, Date.now(), 0.0012), [range, points]);
  const bench = useMemo(() => generateSeries("spx-" + range, 1, 0.009, points, 86_400_000, Date.now(), 0.0007), [range, points]);
  const data = base.map((d, i) => ({ t: d.t, v: d.v * p.totalUSD, b: (bench[i].v / bench[0].v) * base[0].v * p.totalUSD }));
  const stats = seriesStats(base.map((d) => d.v), 365);
  const ret = data.length ? data[data.length - 1].v / data[0].v - 1 : 0;
  const bret = data.length ? data[data.length - 1].b! / data[0].b! - 1 : 0;

  const feesUSD = ledger.filter((e) => e.account === "fees").reduce((a, e) => a + valueUSD(e.asset, e.amount), 0);

  const allocData =
    allocBy === "class"
      ? Object.entries(p.byClass).filter(([, v]) => (v ?? 0) > 0).map(([k, v]) => ({ name: k === "cash" ? "Cash" : k === "products" ? "Investment products" : ASSET_CLASS_LABEL[k as AssetClass], value: v!, color: k === "cash" ? "hsl(240 5% 40%)" : k === "products" ? "hsl(280 70% 70%)" : ASSET_CLASS_COLOR[k as AssetClass] }))
      : Object.entries(allocBy === "region" ? { ...p.byRegion, Cash: p.cashUSD } : p.byCurrency).map(([k, v], i) => ({ name: allocBy === "currency" ? `${CURRENCY_META[k]?.flag ?? ""} ${k}` : k, value: v, color: PALETTE[i % PALETTE.length] }));
  allocData.sort((a, b) => b.value - a.value);

  const top = p.holdings[0];
  const holdings = p.holdings.filter((h) => filter === "all" || h.inst.assetClass === filter);
  const classes = Array.from(new Set(p.holdings.map((h) => h.inst.assetClass)));

  // simple correlation matrix of top 5 holdings (simulated return series)
  const corr = useMemo(() => {
    const top5 = p.holdings.slice(0, 5);
    const rets = top5.map((h) => {
      const s = generateSeries(h.inst.id + "corr", h.price, h.inst.vol, 90, 86_400_000).map((d) => d.v);
      return s.slice(1).map((v, i) => v / s[i] - 1);
    });
    const c = (a: number[], b: number[]) => {
      const ma = a.reduce((x, y) => x + y, 0) / a.length, mb = b.reduce((x, y) => x + y, 0) / b.length;
      let n = 0, da = 0, db = 0;
      a.forEach((v, i) => { n += (v - ma) * (b[i] - mb); da += (v - ma) ** 2; db += (b[i] - mb) ** 2; });
      return n / Math.sqrt(da * db);
    };
    // add a common market factor so the matrix looks realistic
    const mkt = generateSeries("market-factor", 1, 0.01, 90, 86_400_000).map((d) => d.v);
    const mr = mkt.slice(1).map((v, i) => v / mkt[i] - 1);
    const adj = rets.map((r, k) => r.map((v, i) => v + mr[i] * (top5[k].inst.assetClass === "crypto" ? 2.2 : top5[k].inst.assetClass === "bond" ? -0.3 : 1)));
    return { labels: top5.map((h) => h.inst.symbol), m: adj.map((a) => adj.map((b) => c(a, b))) };
  }, [p.holdings.length]);

  const exportCsv = () => {
    const rows = [["Symbol", "Name", "Class", "Quantity", "Price", "Currency", "Value USD", "Cost USD", "P&L USD"], ...p.holdings.map((h) => [h.inst.symbol, h.inst.name, h.inst.assetClass, h.qty, h.price, h.inst.quote, h.valueUSD.toFixed(2), h.costUSD.toFixed(2), h.pnlUSD.toFixed(2)])];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `nexora-holdings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <div>
      <PageHeader
        title="Portfolio"
        crumbs={[{ label: "Portfolio" }]}
        description="Consolidated valuation, performance and risk across every asset class you hold."
        actions={<><SimBadge label="Simulated valuations" /><Button variant="secondary" size="sm" onClick={exportCsv}><Download /> Export CSV</Button></>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="Total valuation" value={fmtMoney(p.totalUSD, "USD")} sub={<span>Priced {new Date().toLocaleTimeString("en-GB")} · demo feed</span>} className="xl:col-span-1" />
        <Stat label="Invested capital" value={fmtMoney(p.costUSD, "USD")} sub={`${p.holdings.length} positions`} />
        <Stat label="Unrealised P&L" value={<span className={p.unrealizedUSD >= 0 ? "text-success" : "text-danger"}>{fmtMoney(p.unrealizedUSD, "USD")}</span>} sub={fmtPct(p.unrealizedUSD / (p.costUSD || 1))} />
        <Stat label="Realised P&L" value={<span className={p.realizedUSD >= 0 ? "text-success" : "text-danger"}>{fmtMoney(p.realizedUSD, "USD")}</span>} sub="All-time" />
        <Stat label="Fees & charges" value={fmtMoney(feesUSD, "USD")} sub="All-time, all currencies" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-medium">Performance vs. benchmark</h3>
              <div className="mt-1 flex gap-4 text-[13px]">
                <span>Portfolio <b className={cn("num", ret >= 0 ? "text-success" : "text-danger")}>{fmtPct(ret)}</b></span>
                <span className="text-muted-foreground">Global equity index <b className="num text-primary">{fmtPct(bret)}</b></span>
              </div>
            </div>
            <Segmented size="sm" value={range} onChange={setRange} options={[{ value: "1m", label: "1M" }, { value: "3m", label: "3M" }, { value: "ytd", label: "YTD" }, { value: "1y", label: "1Y" }, { value: "all", label: "All" }]} />
          </div>
          <div className="mt-3"><AreaChartPro data={data} height={290} formatX={(t) => new Date(t).toLocaleDateString("en-US", { month: "short", day: range === "1m" ? "numeric" : undefined })} /></div>
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-medium">Allocation</h3>
            <Segmented size="sm" value={allocBy} onChange={setAllocBy} options={[{ value: "class", label: "Class" }, { value: "region", label: "Region" }, { value: "currency", label: "FX" }]} />
          </div>
          <div className="mt-4 flex justify-center">
            <Donut data={allocData} size={200} center={<div><div className="text-[11px] text-muted-foreground">Total</div><div className="num text-lg font-semibold">{fmtMoney(p.totalUSD, "USD", { compact: true })}</div></div>} />
          </div>
          <div className="mt-4 space-y-2 text-[13px]">
            {allocData.map((a) => (
              <div key={a.name} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: a.color }} />
                <span className="truncate text-muted-foreground">{a.name}</span>
                <span className="num ml-auto">{fmtMoney(a.value, "USD", { compact: true })}</span>
                <span className="num w-12 text-right text-muted-foreground">{((a.value / p.totalUSD) * 100).toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Risk analytics */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="grid grid-cols-2 gap-4">
          {[
            ["Annualised volatility", fmtPct(stats.annVol, 1, false), "Std. dev. of daily returns × √365"],
            ["Sharpe ratio", stats.sharpe.toFixed(2), "Risk-free 4.2%"],
            ["Max drawdown", fmtPct(stats.maxDrawdown, 1), `Over selected ${range.toUpperCase()} window`],
            ["Concentration", top ? `${(top.weight * 100).toFixed(1)}%` : "—", top ? `Largest: ${top.inst.symbol}` : ""],
          ].map(([k, v, s]) => (
            <TiltCard key={k} className="rounded-xl" intensity={5}>
              <div className="panel h-full p-4">
                <div className="text-[12px] text-muted-foreground">{k}</div>
                <div className="num mt-2 text-xl font-semibold">{v}</div>
                <div className="mt-1 text-[11px] text-muted-foreground">{s}</div>
              </div>
            </TiltCard>
          ))}
        </div>
        <div className="panel p-5">
          <h3 className="font-medium">Correlation (top holdings, 90d)</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="text-[12px]">
              <thead><tr><th />{corr.labels.map((l) => <th key={l} className="px-2 py-1 font-normal text-muted-foreground">{l}</th>)}</tr></thead>
              <tbody>
                {corr.m.map((row, i) => (
                  <tr key={i}>
                    <td className="pr-2 text-muted-foreground">{corr.labels[i]}</td>
                    {row.map((v, j) => (
                      <td key={j} className="p-0.5">
                        <div className="num grid h-9 w-14 place-items-center rounded" style={{ background: v >= 0 ? `hsl(258 92% 66% / ${Math.abs(v) * 0.7})` : `hsl(0 80% 63% / ${Math.abs(v) * 0.7})` }}>
                          {v.toFixed(2)}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">Correlations are computed on simulated return series for illustration.</p>
        </div>
      </div>

      {/* holdings */}
      <div className="panel mt-4 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border/60 p-4">
          <h3 className="mr-auto font-medium">Holdings</h3>
          <div className="flex flex-wrap gap-1">
            {(["all", ...classes] as const).map((c) => (
              <button key={c} onClick={() => setFilter(c)} className={cn("rounded-md px-2.5 py-1 text-xs", filter === c ? "bg-surface-3 text-foreground" : "text-muted-foreground hover:text-foreground")}>
                {c === "all" ? "All" : ASSET_CLASS_LABEL[c]}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-[13px]">
            <thead>
              <tr className="text-left text-[12px] text-muted-foreground">
                <th className="px-5 py-2.5 font-normal">Asset</th><th className="px-3 text-right font-normal">Quantity</th><th className="px-3 text-right font-normal">Price</th><th className="px-3 text-right font-normal">Value (USD)</th>
                <th className="px-3 text-right font-normal">Cost (USD)</th><th className="px-3 text-right font-normal">P&L</th><th className="px-3 text-right font-normal">24h</th><th className="px-3 text-right font-normal">Weight</th><th className="px-5" />
              </tr>
            </thead>
            <tbody>
              {holdings.map((h) => (
                <tr key={h.inst.id} className="border-t border-border/60 hover:bg-surface-2/40">
                  <td className="px-5 py-3">
                    <Link to={`/app/markets/${encodeURIComponent(h.inst.id)}`} className="flex items-center gap-3">
                      <AssetIcon inst={h.inst} size={30} />
                      <div><div className="font-medium">{h.inst.symbol}</div><div className="text-xs text-muted-foreground">{h.inst.name}</div></div>
                    </Link>
                  </td>
                  <td className="num px-3 text-right">{fmtQty(h.qty)}</td>
                  <td className="num px-3 text-right">{h.price.toLocaleString("en-US", { maximumFractionDigits: h.inst.decimals, minimumFractionDigits: 2 })} <span className="text-xs text-muted-foreground">{h.inst.quote}</span></td>
                  <td className="num px-3 text-right font-medium">{fmtMoney(h.valueUSD, "USD")}</td>
                  <td className="num px-3 text-right text-muted-foreground">{fmtMoney(h.costUSD, "USD")}</td>
                  <td className={cn("num px-3 text-right", h.pnlUSD >= 0 ? "text-success" : "text-danger")}>{fmtMoney(h.pnlUSD, "USD")}<div className="text-[11px]">{fmtPct(h.pnlPct)}</div></td>
                  <td className="px-3 text-right"><ChangePill value={h.change24} /></td>
                  <td className="px-3">
                    <div className="ml-auto flex w-20 items-center gap-2">
                      <div className="h-1 flex-1 rounded bg-surface-3"><div className="h-full rounded bg-primary" style={{ width: `${Math.min(h.weight * 100 * 3, 100)}%` }} /></div>
                      <span className="num w-9 text-right text-[11px] text-muted-foreground">{(h.weight * 100).toFixed(1)}%</span>
                    </div>
                  </td>
                  <td className="px-5 text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="secondary" className="h-7" onClick={() => openTicket(h.inst.id, "buy")}>Buy</Button>
                      <Button size="sm" variant="ghost" className="h-7" onClick={() => openTicket(h.inst.id, "sell")}>Sell</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
