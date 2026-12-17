import { useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Bell, Star, ArrowLeftRight, Info, ShieldAlert, Network } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, AssetIcon, ChangePill, FlashPrice, Segmented, PriceSourceBadge } from "@/components/common";
import { CandleChart, type ChartType } from "@/components/charts/CandleChart";
import { OrderTicket } from "@/components/trade/OrderTicket";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { INSTRUMENT_MAP, ASSET_CLASS_LABEL, INSTRUMENTS } from "@/data/instruments";
import { useQuote, changePct } from "@/store/market";
import { useAccount, balancesOf, assetKeyFor } from "@/store/account";
import { type Timeframe } from "@/lib/sim";
import { useCandles } from "@/hooks/useCandles";
import { fmtCompact, fmtMoney, fmtQty } from "@/lib/format";
import { cn } from "@/lib/utils";

const DISCLOSURE: Record<string, string> = {
  crypto: "Crypto-assets are highly volatile and largely unregulated in many jurisdictions. You could lose all the money you invest. Crypto-assets are not covered by deposit protection or investor compensation schemes.",
  stock: "Equity prices can fall as well as rise. Past performance is not a reliable indicator of future results. Securities are held with a regulated custody partner.",
  etf: "ETFs track an index or basket and carry market, tracking-error and liquidity risk. Read the fund’s key information document before investing.",
  forex: "Leveraged FX trading carries a high level of risk. Losses can exceed deposits where negative balance protection does not apply. Retail leverage is capped at 1:30.",
  commodity: "Commodity prices are affected by supply shocks, storage costs and macro events. Check whether the product is physically backed and how ownership is held.",
  bond: "Bond prices move inversely to interest rates. You are exposed to issuer credit risk; income and capital are not guaranteed before maturity.",
  future: "Futures are leveraged derivatives. Daily mark-to-market can require additional margin and positions may be liquidated. Available only to eligible clients.",
};

const ABOUT: Record<string, string> = {
  "BTC-USD": "Bitcoin is a decentralised digital currency secured by proof-of-work, with a fixed maximum supply of 21 million coins.",
  "ETH-USD": "Ethereum is a programmable blockchain that supports smart contracts and decentralised applications, secured by proof-of-stake.",
  "NVDA.NASDAQ": "NVIDIA designs GPUs and accelerated computing platforms used in data centres, AI, gaming and automotive.",
  "AAPL.NASDAQ": "Apple designs consumer electronics, software and services including iPhone, Mac, iPad, wearables and the App Store.",
  "XAU.CMD": "Spot gold, quoted per troy ounce. Gold is widely held as a store of value and a hedge against currency debasement.",
};

export default function AssetDetail() {
  const { id = "" } = useParams();
  const inst = INSTRUMENT_MAP[decodeURIComponent(id)];
  const q = useQuote(inst?.id ?? "");
  const watchlist = useAccount((s) => s.watchlist);
  const toggleWatch = useAccount((s) => s.toggleWatch);
  const addAlert = useAccount((s) => s.addAlert);
  const ledger = useAccount((s) => s.ledger);
  const positions = useAccount((s) => s.positions);
  const [tf, setTf] = useState<Timeframe>("1D");
  const [type, setType] = useState<ChartType>("area");
  const [alertPx, setAlertPx] = useState("");

  const { candles } = useCandles(inst, tf, 140);

  if (!inst) return <Navigate to="/app/markets" replace />;
  const bal = balancesOf(ledger);
  const held = bal[assetKeyFor(inst)] ?? 0;
  const pos = positions[inst.id];
  const related = INSTRUMENTS.filter((i) => i.assetClass === inst.assetClass && i.id !== inst.id).slice(0, 5);
  const ch = changePct(q);

  return (
    <div>
      <PageHeader
        title={inst.name}
        crumbs={[{ label: "Markets", to: "/app/markets" }, { label: ASSET_CLASS_LABEL[inst.assetClass], to: `/app/markets?class=${inst.assetClass}` }, { label: inst.symbol }]}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => toggleWatch(inst.id)}>
              <Star className={cn(watchlist.includes(inst.id) && "fill-warning text-warning")} /> {watchlist.includes(inst.id) ? "Watching" : "Watch"}
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="secondary" size="sm"><Bell /> Alert</Button>
              </PopoverTrigger>
              <PopoverContent className="w-64 space-y-3">
                <div className="text-sm font-medium">Price alert</div>
                <Input value={alertPx} onChange={(e) => setAlertPx(e.target.value.replace(/[^0-9.]/g, ""))} placeholder={`e.g. ${(q.price * 1.05).toFixed(inst.decimals)}`} className="num" />
                <div className="grid grid-cols-2 gap-2">
                  {(["above", "below"] as const).map((c) => (
                    <Button key={c} size="sm" variant="secondary" disabled={!(parseFloat(alertPx) > 0)} onClick={() => { addAlert({ instrumentId: inst.id, condition: c, price: parseFloat(alertPx) }); toast.success(`Alert set: ${inst.symbol} ${c} ${alertPx}`); setAlertPx(""); }}>
                      {c === "above" ? "Above" : "Below"}
                    </Button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            <Button size="sm" asChild><Link to={`/app/trade?symbol=${encodeURIComponent(inst.id)}`}><ArrowLeftRight /> Open terminal</Link></Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <div className="panel p-5">
            <div className="flex flex-wrap items-center gap-4">
              <AssetIcon inst={inst} size={46} />
              <div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">{inst.symbol} · {inst.exchange} <PriceSourceBadge id={inst.id} /></div>
                <div className="mt-1 flex items-end gap-3">
                  <span className="text-3xl font-semibold tracking-tight"><FlashPrice value={q.price} decimals={inst.decimals} /></span>
                  <span className="mb-1 text-sm text-muted-foreground">{inst.quote}</span>
                  <ChangePill value={ch} size="md" className="mb-1" />
                </div>
              </div>
              <div className="ml-auto flex flex-wrap gap-2">
                <Segmented size="sm" value={type} onChange={setType} options={[{ value: "area", label: "Area" }, { value: "candles", label: "Candles" }, { value: "line", label: "Line" }]} />
                <Segmented size="sm" value={tf} onChange={setTf} options={(["1H", "4H", "1D", "1W"] as Timeframe[]).map((t) => ({ value: t, label: t }))} />
              </div>
            </div>
            <div className="mt-4">
              <CandleChart candles={candles} decimals={inst.decimals} type={type} height={380} indicators={{ ma20: type === "candles", ma50: false, ema21: false, bb: false, vwap: false, volume: true, rsi: false, macd: false }} />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-border sm:grid-cols-4">
              {[
                ["24h high", fmtMoney(q.high24, inst.quote, { decimals: inst.decimals })],
                ["24h low", fmtMoney(q.low24, inst.quote, { decimals: inst.decimals })],
                ["24h volume", fmtCompact(q.volume24)],
                ["Open (24h)", fmtMoney(q.open24, inst.quote, { decimals: inst.decimals })],
              ].map(([k, v]) => (
                <div key={k} className="bg-card p-3">
                  <div className="text-[11px] text-muted-foreground">{k}</div>
                  <div className="num mt-0.5 text-sm font-medium">{v}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="panel p-5">
              <h3 className="flex items-center gap-2 font-medium"><Info className="h-4 w-4 text-muted-foreground" /> Instrument information</h3>
              <p className="mt-2 text-sm text-muted-foreground">{ABOUT[inst.id] ?? `${inst.name} — ${ASSET_CLASS_LABEL[inst.assetClass].toLowerCase()} instrument listed on ${inst.exchange}.`}</p>
              <dl className="mt-4 divide-y divide-border/60 text-[13px]">
                {[
                  ["Instrument ID", inst.id],
                  ["Asset class", ASSET_CLASS_LABEL[inst.assetClass]],
                  ["Venue", inst.exchange],
                  ["Quote currency", inst.quote],
                  inst.sector ? ["Sector", inst.sector] : null,
                  inst.category ? ["Category", inst.category] : null,
                  ["Region", inst.region],
                  ...Object.entries(inst.meta ?? {}).map(([k, v]) => [k, String(v)]),
                ]
                  .filter(Boolean)
                  .map((r) => (
                    <div key={(r as string[])[0]} className="flex justify-between gap-4 py-2">
                      <dt className="text-muted-foreground">{(r as string[])[0]}</dt>
                      <dd className="num text-right">{(r as string[])[1]}</dd>
                    </div>
                  ))}
              </dl>
            </div>
            <div className="space-y-4">
              {inst.networks && (
                <div className="panel p-5">
                  <h3 className="flex items-center gap-2 font-medium"><Network className="h-4 w-4 text-muted-foreground" /> Supported networks</h3>
                  <div className="mt-3 space-y-2">
                    {inst.networks.map((n) => (
                      <div key={n} className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 text-[13px]">
                        <span>{n}</span>
                        <span className="flex gap-2 text-[11px]">
                          <span className={n.includes("soon") ? "text-muted-foreground" : "text-success"}>Deposit {n.includes("soon") ? "off" : "on"}</span>
                          <span className={n.includes("soon") ? "text-muted-foreground" : "text-success"}>Withdraw {n.includes("soon") ? "off" : "on"}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-[11px] text-muted-foreground">Always verify the network and contract address. Tokens sharing a symbol on different chains are distinct assets.</p>
                </div>
              )}
              <div className="panel border-warning/20 p-5">
                <h3 className="flex items-center gap-2 font-medium"><ShieldAlert className="h-4 w-4 text-warning" /> Risk disclosure</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{DISCLOSURE[inst.assetClass]}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="panel p-5">
            <h3 className="mb-4 font-medium">Trade {inst.symbol}</h3>
            <OrderTicket instrumentId={inst.id} />
          </div>
          {(held > 0 || pos?.qty) && (
            <div className="panel p-5 text-[13px]">
              <h3 className="mb-3 font-medium">Your position</h3>
              <div className="space-y-2">
                <div className="flex justify-between"><span className="text-muted-foreground">Quantity</span><span className="num">{fmtQty(held || pos?.qty || 0)}</span></div>
                {pos && <div className="flex justify-between"><span className="text-muted-foreground">Avg. price</span><span className="num">{fmtMoney(pos.avgPrice, inst.quote, { decimals: inst.decimals })}</span></div>}
                {pos && held > 0 && (
                  <div className="flex justify-between"><span className="text-muted-foreground">Unrealised P&L</span>
                    <span className={cn("num", q.price >= pos.avgPrice ? "text-success" : "text-danger")}>{fmtMoney((q.price - pos.avgPrice) * held, inst.quote)}</span>
                  </div>
                )}
              </div>
            </div>
          )}
          <div className="panel p-5">
            <h3 className="mb-3 font-medium">Related</h3>
            <div className="space-y-2.5">
              {related.map((r) => (
                <Link key={r.id} to={`/app/markets/${encodeURIComponent(r.id)}`} className="flex items-center gap-2.5 text-[13px] hover:opacity-80">
                  <AssetIcon inst={r} size={26} />
                  <span className="font-medium">{r.symbol}</span>
                  <span className="truncate text-xs text-muted-foreground">{r.name}</span>
                  <ChangePill value={0} className="hidden" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
