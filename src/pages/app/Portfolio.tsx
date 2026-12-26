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
import { fmtMoney, fmtPct, fmtQty } from "@/lib/format";
import { ASSET_CLASS_COLOR, ASSET_CLASS_LABEL, CURRENCY_META, FX_TO_USD, type AssetClass } from "@/data/instruments";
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
  // Real history only: cumulative net deposits (deposits − paid withdrawals); the last point is today's value.
  const transactions = useAccount((s) => s.transactions);
  const flows = useMemo(
    () => transactions
      .filter((x) => x.status === "completed" && (x.type === "deposit" || x.type === "withdrawal"))
      .map((x) => ({ ts: x.ts, usd: (x.type === "deposit" ? 1 : -1) * x.amount * (FX_TO_USD[x.currency] ?? 0) }))
      .sort((a, b) => a.ts - b.ts),
    [transactions],
  );
  const netDeposits = flows.reduce((a, x) => a + x.usd, 0);
  const data = useMemo(() => {
    const now = Date.now();
    const pts = Array.from({ length: points }, (_, i) => {
      const t = now - (points - 1 - i) * 86_400_000;
      return { t, v: flows.filter((x) => x.ts <= t).reduce((a, x) => a + x.usd, 0) };
    });
    if (pts.length) pts[pts.length - 1].v = p.totalUSD;
    return pts;
  }, [flows, points, p.totalUSD]);
  const ret = netDeposits > 0 ? p.totalUSD / netDeposits - 1 : 0;

  const feesUSD = ledger.filter((e) => e.account === "fees").reduce((a, e) => a + valueUSD(e.asset, e.amount), 0);

  const allocData =
    allocBy === "class"
      ? Object.entries(p.byClass).filter(([, v]) => (v ?? 0) > 0).map(([k, v]) => ({ name: k === "cash" ? "Cash" : k === "products" ? "Investment products" : ASSET_CLASS_LABEL[k as AssetClass], value: v!, color: k === "cash" ? "hsl(240 5% 40%)" : k === "products" ? "hsl(280 70% 70%)" : ASSET_CLASS_COLOR[k as AssetClass] }))
      : Object.entries(allocBy === "region" ? { ...p.byRegion, Cash: p.cashUSD } : p.byCurrency).map(([k, v], i) => ({ name: allocBy === "currency" ? `${CURRENCY_META[k]?.flag ?? ""} ${k}` : k, value: v, color: PALETTE[i % PALETTE.length] }));
  allocData.sort((a, b) => b.value - a.value);

  const top = p.holdings[0];
  const holdings = p.holdings.filter((h) => filter === "all" || h.inst.assetClass === filter);
  const classes = Array.from(new Set(p.holdings.map((h) => h.inst.assetClass)));

  const exportCsv = () => {
    const rows = [["Symbol", "Name", "Class", "Quantity", "Price", "Currency", "Value USD", "Cost USD", "P&L USD"], ...p.holdings.map((h) => [h.inst.symbol, h.inst.name, h.inst.assetClass, h.qty, h.price, h.inst.quote, h.valueUSD.toFixed(2), h.costUSD.toFixed(2), h.pnlUSD.toFixed(2)])];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `solventra-holdings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <div>
      <PageHeader
        title="Portfolio"
        crumbs={[{ label: "Portfolio" }]}
        description="Consolidated valuation and allocation across everything you hold."
        actions={<><Button variant="secondary" size="sm" onClick={exportCsv}><Download /> Export CSV</Button></>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="Total valuation" value={fmtMoney(p.totalUSD, "USD")} sub={<span>Priced {new Date().toLocaleTimeString("en-GB")} · live prices</span>} className="xl:col-span-1" />
        <Stat label="Invested capital" value={fmtMoney(p.costUSD, "USD")} sub={`${p.holdings.length} positions`} />
        <Stat label="Unrealised P&L" value={<span className={p.unrealizedUSD >= 0 ? "text-success" : "text-danger"}>{fmtMoney(p.unrealizedUSD, "USD")}</span>} sub={fmtPct(p.unrealizedUSD / (p.costUSD || 1))} />
        <Stat label="Realised P&L" value={<span className={p.realizedUSD >= 0 ? "text-success" : "text-danger"}>{fmtMoney(p.realizedUSD, "USD")}</span>} sub="All-time" />
        <Stat label="Fees & charges" value={fmtMoney(feesUSD, "USD")} sub="All-time, all currencies" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-medium">Account value</h3>
              <div className="mt-1 flex gap-4 text-[13px]">
                <span>vs. net deposits <b className={cn("num", ret >= 0 ? "text-success" : "text-danger")}>{fmtPct(ret)}</b></span>
                <span className="text-muted-foreground">Net deposits <b className="num text-foreground">{fmtMoney(netDeposits, "USD")}</b></span>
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

      {/* Key figures (real data only) */}
      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ["Net deposits", fmtMoney(netDeposits, "USD"), "Deposits minus paid withdrawals"],
          ["Return on deposits", netDeposits > 0 ? fmtPct(ret) : "—", "Current value vs. net deposits"],
          ["Cash", fmtMoney(p.cashUSD, "USD"), p.totalUSD > 0 ? `${((p.cashUSD / p.totalUSD) * 100).toFixed(1)}% of portfolio` : "No balance yet"],
          ["Concentration", top ? `${(top.weight * 100).toFixed(1)}%` : "—", top ? `Largest: ${top.inst.symbol}` : "No holdings yet"],
        ].map(([k, v, sub]) => (
          <TiltCard key={k} className="rounded-xl" intensity={5}>
            <div className="panel h-full p-4">
              <div className="text-[12px] text-muted-foreground">{k}</div>
              <div className="num mt-2 text-xl font-semibold">{v}</div>
              <div className="mt-1 text-[11px] text-muted-foreground">{sub}</div>
            </div>
          </TiltCard>
        ))}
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
