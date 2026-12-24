import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { ChevronDown, Search, Minus, Pencil, Trash2, Clock, X } from "lucide-react";
import { toast } from "sonner";
import { AssetIcon, ChangeText, FlashPrice, Segmented, SimBadge, StatusBadge, EmptyState } from "@/components/common";
import { CandleChart, type ChartType, type Indicators } from "@/components/charts/CandleChart";
import { OrderTicket } from "@/components/trade/OrderTicket";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { INSTRUMENTS, INSTRUMENT_MAP, ASSET_CLASS_LABEL, FX_TO_USD, type AssetClass } from "@/data/instruments";
import { useMarket, changePct } from "@/store/market";
import { useAccount, multiplierOf, isLiveTradable } from "@/store/account";
import { usePortfolio } from "@/hooks/usePortfolio";
import { TIMEFRAMES, type Timeframe, mulberry32, hashString } from "@/lib/sim";
import { useCandles } from "@/hooks/useCandles";
import type { Instrument } from "@/data/instruments";
import { fmtCompact, fmtDateTime, fmtMoney, fmtQty, fmtTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const MARKETS: AssetClass[] = ["crypto", "stock", "etf", "forex", "commodity", "future"];
const DEFAULT_FOR: Record<string, string> = { crypto: "BTC-USD", stock: "NVDA.NASDAQ", etf: "SPY.ETF", forex: "EURUSD.FX", commodity: "XAU.CMD", future: "ES.FUT", bond: "UST10Y.BOND" };

function fxSession() {
  const h = new Date().getUTCHours();
  return [
    { name: "Sydney", open: h >= 21 || h < 6 },
    { name: "Tokyo", open: h >= 0 && h < 9 },
    { name: "London", open: h >= 7 && h < 16 },
    { name: "New York", open: h >= 12 && h < 21 },
  ];
}

export default function Trade() {
  const [params, setParams] = useSearchParams();
  const id = INSTRUMENT_MAP[params.get("symbol") ?? ""] ? params.get("symbol")! : "BTC-USD";
  const inst = INSTRUMENT_MAP[id];
  const q = useMarket((s) => s.quotes[id]);
  const [tf, setTf] = useState<Timeframe>("1H");
  const [type, setType] = useState<ChartType>("candles");
  const [ind, setInd] = useState<Indicators>({ ma20: true, ma50: true, ema21: false, bb: false, vwap: false, volume: true, rsi: false, macd: false });
  const [drawMode, setDrawMode] = useState(false);
  const [drawings, setDrawings] = useState<{ kind: "hline"; price: number }[]>([]);
  const [layout, setLayout] = useState<"single" | "multi">("single");

  useEffect(() => {
    setDrawings([]);
  }, [id]);

  const { candles } = useCandles(inst, tf, 150);

  const select = (newId: string) => setParams({ symbol: newId });

  return (
    <div className="-mx-2 md:-mx-4">
      {/* ── Instrument header ─────────────────── */}
      <div className="mb-3 flex flex-wrap items-center gap-2 px-2">
        <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1">
          {MARKETS.map((m) => (
            <button
              key={m}
              onClick={() => select(DEFAULT_FOR[m])}
              className={cn("rounded-lg px-3 py-1.5 text-[13px] font-medium", inst.assetClass === m ? "bg-surface-3 text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {ASSET_CLASS_LABEL[m]}
            </button>
          ))}
          <Link to="/app/options" className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground">Options</Link>
        </div>
        {!isLiveTradable(inst) && <SimBadge className="ml-auto" label="Indicative prices · live trading soon" />}
      </div>

      <div className="panel mx-2 mb-3 flex flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3">
        <InstrumentPicker inst={inst} onSelect={select} />
        <div>
          <div className="text-xl font-semibold"><FlashPrice value={q.price} decimals={inst.decimals} /></div>
          <div className="text-[11px] text-muted-foreground">{inst.quote}</div>
        </div>
        <HeaderStat label="24h change"><ChangeText value={changePct(q)} /></HeaderStat>
        <HeaderStat label="24h high"><span className="num">{q.high24.toFixed(inst.decimals)}</span></HeaderStat>
        <HeaderStat label="24h low"><span className="num">{q.low24.toFixed(inst.decimals)}</span></HeaderStat>
        <HeaderStat label="24h volume"><span className="num">{fmtCompact(q.volume24)}</span></HeaderStat>
        {inst.assetClass === "forex" && (
          <div className="flex gap-2">
            {fxSession().map((s) => (
              <span key={s.name} className={cn("flex items-center gap-1 rounded-md px-2 py-1 text-[11px]", s.open ? "bg-success-soft text-success" : "bg-surface-2 text-muted-foreground")}>
                <span className={cn("h-1.5 w-1.5 rounded-full", s.open ? "bg-success" : "bg-muted-foreground")} />
                {s.name}
              </span>
            ))}
          </div>
        )}
        {inst.assetClass === "future" && (
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px]">
            {["Expiry", "Multiplier", "Initial margin", "Settlement"].map((k) => (
              <span key={k}><span className="text-muted-foreground">{k}: </span><span className="num">{String(inst.meta?.[k])}</span></span>
            ))}
          </div>
        )}
      </div>

      {/* ── Main grid ─────────────────────────── */}
      <div className="grid gap-3 px-2 xl:grid-cols-[minmax(0,1fr)_270px_320px]">
        <div className="panel min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-border/60 px-3 py-2">
            <Segmented size="sm" value={tf} onChange={setTf} options={(Object.keys(TIMEFRAMES) as Timeframe[]).map((t) => ({ value: t, label: t }))} />
            <Segmented size="sm" value={type} onChange={setType} options={[{ value: "candles", label: "Candles" }, { value: "bars", label: "Bars" }, { value: "line", label: "Line" }, { value: "area", label: "Area" }]} />
            <Popover>
              <PopoverTrigger className="flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground">
                Indicators <ChevronDown className="h-3 w-3" />
              </PopoverTrigger>
              <PopoverContent className="w-56 p-2">
                {(
                  [
                    ["ma20", "Moving average (20)"],
                    ["ma50", "Moving average (50)"],
                    ["ema21", "EMA (21)"],
                    ["bb", "Bollinger Bands"],
                    ["vwap", "VWAP"],
                    ["volume", "Volume"],
                    ["rsi", "RSI (14)"],
                    ["macd", "MACD"],
                  ] as [keyof Indicators, string][]
                ).map(([k, l]) => (
                  <label key={k} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-surface-2">
                    <input type="checkbox" checked={ind[k]} onChange={() => setInd((s) => ({ ...s, [k]: !s[k] }))} className="accent-[hsl(var(--primary))]" />
                    {l}
                  </label>
                ))}
              </PopoverContent>
            </Popover>
            <div className="ml-auto flex items-center gap-1">
              <button
                onClick={() => setDrawMode((d) => !d)}
                className={cn("flex items-center gap-1 rounded-md px-2 py-1 text-xs", drawMode ? "bg-warning-soft text-warning" : "text-muted-foreground hover:text-foreground")}
                title="Horizontal line: click on the chart to place support/resistance"
              >
                <Pencil className="h-3.5 w-3.5" /> {drawMode ? "Click chart to place" : "Draw level"}
              </button>
              {drawings.length > 0 && (
                <button onClick={() => setDrawings([])} className="rounded-md p-1 text-muted-foreground hover:text-danger" title="Clear drawings">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <Segmented size="sm" value={layout} onChange={setLayout} options={[{ value: "single", label: "1 chart" }, { value: "multi", label: "4 charts" }]} />
            </div>
          </div>
          {layout === "single" ? (
            <div className="p-2">
              <CandleChart
                candles={candles}
                decimals={inst.decimals}
                type={type}
                indicators={ind}
                height={ind.rsi || ind.macd ? 560 : 480}
                drawings={drawings}
                onChartClick={(p) => {
                  if (!drawMode) return;
                  setDrawings((d) => [...d, { kind: "hline", price: p }]);
                  setDrawMode(false);
                }}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-px bg-border md:grid-cols-2">
              {(["15m", "1H", "4H", "1D"] as Timeframe[]).map((t) => (
                <div key={t} className="bg-card p-2">
                  <div className="px-1 text-[11px] text-muted-foreground">{inst.symbol} · {t}</div>
                  <MultiChart inst={inst} tf={t} type={type} indicators={{ ...ind, rsi: false, macd: false }} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1 xl:grid-rows-[1fr_auto]">
          <OrderBook instId={inst.id} price={q.price} decimals={inst.decimals} />
          <RecentTrades instId={inst.id} price={q.price} decimals={inst.decimals} />
        </div>

        <div className="panel p-4">
          <OrderTicket instrumentId={inst.id} />
        </div>
      </div>

      <div className="px-2">
        <BottomTabs instId={inst.id} />
      </div>
    </div>
  );
}

function HeaderStat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="text-[13px]">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div>{children}</div>
    </div>
  );
}

function InstrumentPicker({ inst, onSelect }: { inst: (typeof INSTRUMENTS)[number]; onSelect: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const quotes = useMarket((s) => s.quotes);
  const list = INSTRUMENTS.filter((i) => i.assetClass !== "bond" && (q ? (i.symbol + i.name).toLowerCase().includes(q.toLowerCase()) : i.assetClass === inst.assetClass));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-surface-2">
        <AssetIcon inst={inst} size={36} />
        <div className="text-left">
          <div className="flex items-center gap-1 font-semibold">{inst.symbol}{inst.assetClass === "crypto" && "/USD"} <ChevronDown className="h-4 w-4 text-muted-foreground" /></div>
          <div className="text-[11px] text-muted-foreground">{inst.name}</div>
        </div>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <div className="border-b border-border p-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all markets" className="h-9 pl-8" />
          </div>
        </div>
        <div className="max-h-80 overflow-y-auto p-1">
          {list.map((i) => (
            <button key={i.id} onClick={() => { onSelect(i.id); setOpen(false); setQ(""); }} className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-[13px] hover:bg-surface-2">
              <AssetIcon inst={i} size={24} />
              <span className="font-medium">{i.symbol}</span>
              <span className="truncate text-xs text-muted-foreground">{i.name}</span>
              <ChangeText value={changePct(quotes[i.id])} className="ml-auto text-xs" />
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function OrderBook({ instId, price, decimals }: { instId: string; price: number; decimals: number }) {
  const inst = INSTRUMENT_MAP[instId];
  const tick = Math.max(price * (inst.assetClass === "forex" ? 0.00002 : 0.0002), 10 ** -decimals);
  const rows = 9;
  const book = useMemo(() => {
    const r = mulberry32(hashString(instId) + Math.floor(Date.now() / 1600));
    const size = () => (0.2 + r() * 3) * (price > 1000 ? 0.5 : price < 1 ? 5000 : price < 50 ? 120 : 8);
    const asks = Array.from({ length: rows }, (_, i) => ({ p: price + tick * (i + 1) * (1 + r() * 0.4), s: size() })).reverse();
    const bids = Array.from({ length: rows }, (_, i) => ({ p: price - tick * (i + 1) * (1 + r() * 0.4), s: size() }));
    let acc = 0;
    const askCum = [...asks].reverse().map((a) => (acc += a.s)).reverse();
    acc = 0;
    const bidCum = bids.map((b) => (acc += b.s));
    const max = Math.max(askCum[0], bidCum[bidCum.length - 1]);
    return { asks, bids, askCum, bidCum, max };
  }, [instId, price, tick]);
  const spread = book.asks[book.asks.length - 1].p - book.bids[0].p;

  const Row = ({ p, s, cum, side }: { p: number; s: number; cum: number; side: "a" | "b" }) => (
    <div className="relative grid grid-cols-3 px-3 py-[3px] text-[12px]">
      <div className={cn("absolute inset-y-0 right-0", side === "a" ? "bg-danger/10" : "bg-success/10")} style={{ width: `${(cum / book.max) * 100}%` }} />
      <span className={cn("num relative", side === "a" ? "text-danger" : "text-success")}>{p.toFixed(decimals)}</span>
      <span className="num relative text-right">{fmtQty(s)}</span>
      <span className="num relative text-right text-muted-foreground">{fmtQty(cum)}</span>
    </div>
  );

  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-border/60 px-3 py-2.5 text-[13px] font-medium">
        Order book <span className="text-[10px] font-normal text-muted-foreground">Indicative depth</span>
      </div>
      <div className="grid grid-cols-3 px-3 py-1.5 text-[11px] text-muted-foreground">
        <span>Price</span><span className="text-right">Size</span><span className="text-right">Total</span>
      </div>
      {book.asks.map((a, i) => <Row key={"a" + i} p={a.p} s={a.s} cum={book.askCum[i]} side="a" />)}
      <div className="flex items-center justify-between border-y border-border/60 bg-surface-2/60 px-3 py-1.5">
        <span className="text-sm font-semibold"><FlashPrice value={price} decimals={decimals} /></span>
        <span className="num text-[11px] text-muted-foreground">Spread {spread.toFixed(decimals)}</span>
      </div>
      {book.bids.map((b, i) => <Row key={"b" + i} p={b.p} s={b.s} cum={book.bidCum[i]} side="b" />)}
    </div>
  );
}

function RecentTrades({ instId, price, decimals }: { instId: string; price: number; decimals: number }) {
  const [trades, setTrades] = useState<{ p: number; s: number; t: number; side: "b" | "s" }[]>([]);
  const last = useRef(price);
  useEffect(() => {
    setTrades([]);
  }, [instId]);
  useEffect(() => {
    const side = price >= last.current ? "b" : "s";
    last.current = price;
    const n = 1 + Math.floor(Math.random() * 2);
    setTrades((t) => [...Array.from({ length: n }, () => ({ p: price * (1 + (Math.random() - 0.5) * 0.0004), s: Math.random() * (price > 1000 ? 0.8 : price < 1 ? 9000 : 40), t: Date.now(), side: side as "b" | "s" })), ...t].slice(0, 12));
  }, [price]);
  return (
    <div className="panel overflow-hidden">
      <div className="border-b border-border/60 px-3 py-2.5 text-[13px] font-medium">Recent trades</div>
      <div className="grid grid-cols-3 px-3 py-1.5 text-[11px] text-muted-foreground"><span>Price</span><span className="text-right">Size</span><span className="text-right">Time</span></div>
      <div className="h-[190px] overflow-hidden">
        {trades.map((t, i) => (
          <div key={i} className="grid grid-cols-3 px-3 py-[3px] text-[12px]">
            <span className={cn("num", t.side === "b" ? "text-success" : "text-danger")}>{t.p.toFixed(decimals)}</span>
            <span className="num text-right">{fmtQty(t.s)}</span>
            <span className="num text-right text-muted-foreground">{fmtTime(t.t)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function BottomTabs({ instId }: { instId: string }) {
  const orders = useAccount((s) => s.orders);
  const cancel = useAccount((s) => s.cancelOrder);
  const placeOrder = useAccount((s) => s.placeOrder);
  const p = usePortfolio();
  const open = orders.filter((o) => o.status === "accepted" || o.status === "triggered");
  const history = orders.filter((o) => !(o.status === "accepted" || o.status === "triggered"));
  const [expanded, setExpanded] = useState<string | null>(null);

  const closeMargin = async (id: string, qty: number) => {
    const r = await placeOrder({ instrumentId: id, side: qty > 0 ? "sell" : "buy", type: "market", qty: Math.abs(qty) });
    r.ok ? toast.success("Position closed") : toast.error(r.error);
  };

  return (
    <Tabs defaultValue="open" className="panel mt-3 overflow-hidden">
      <TabsList className="h-auto w-full justify-start gap-1 rounded-none border-b border-border/60 bg-transparent p-2">
        <TabsTrigger value="open" className="data-[state=active]:bg-surface-3">Open orders ({open.length})</TabsTrigger>
        <TabsTrigger value="positions" className="data-[state=active]:bg-surface-3">Positions ({p.holdings.length + p.margin.length})</TabsTrigger>
        <TabsTrigger value="history" className="data-[state=active]:bg-surface-3">Order history</TabsTrigger>
      </TabsList>
      <TabsContent value="open" className="m-0">
        {open.length ? (
          <OrdersTable orders={open} action={(o) => <Button size="sm" variant="ghost" className="h-7 text-danger" onClick={() => { cancel(o.id); toast("Order cancelled"); }}><X className="h-3.5 w-3.5" /> Cancel</Button>} />
        ) : (
          <EmptyState icon={<Clock className="h-5 w-5" />} title="No open orders" body="Limit and stop orders waiting to execute appear here." />
        )}
      </TabsContent>
      <TabsContent value="positions" className="m-0 overflow-x-auto">
        <table className="w-full min-w-[760px] text-[13px]">
          <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-4 py-2 font-normal">Instrument</th><th className="px-3 font-normal">Side</th><th className="px-3 text-right font-normal">Qty</th><th className="px-3 text-right font-normal">Avg price</th><th className="px-3 text-right font-normal">Mark</th><th className="px-3 text-right font-normal">Unrealised P&L</th><th className="px-4 text-right font-normal" /></tr></thead>
          <tbody>
            {p.margin.map((m) => (
              <tr key={m.inst.id} className="border-t border-border/60">
                <td className="px-4 py-2.5"><div className="flex items-center gap-2"><AssetIcon inst={m.inst} size={22} />{m.inst.symbol} <span className="text-[10px] text-muted-foreground">×{multiplierOf(m.inst)}</span></div></td>
                <td className={cn("px-3", m.pos.qty > 0 ? "text-success" : "text-danger")}>{m.pos.qty > 0 ? "Long" : "Short"}</td>
                <td className="num px-3 text-right">{fmtQty(Math.abs(m.pos.qty))}</td>
                <td className="num px-3 text-right">{m.pos.avgPrice.toFixed(m.inst.decimals)}</td>
                <td className="num px-3 text-right">{m.price.toFixed(m.inst.decimals)}</td>
                <td className={cn("num px-3 text-right", m.unrealizedUSD >= 0 ? "text-success" : "text-danger")}>{fmtMoney(m.unrealizedUSD, "USD")}</td>
                <td className="px-4 text-right"><Button size="sm" variant="secondary" className="h-7" onClick={() => closeMargin(m.inst.id, m.pos.qty)}>Close</Button></td>
              </tr>
            ))}
            {p.holdings.map((h) => (
              <tr key={h.inst.id} className={cn("border-t border-border/60", h.inst.id === instId && "bg-surface-2/40")}>
                <td className="px-4 py-2.5"><Link to={`/app/trade?symbol=${encodeURIComponent(h.inst.id)}`} className="flex items-center gap-2 hover:underline"><AssetIcon inst={h.inst} size={22} />{h.inst.symbol}</Link></td>
                <td className="px-3 text-success">Long</td>
                <td className="num px-3 text-right">{fmtQty(h.qty)}</td>
                <td className="num px-3 text-right">{(h.costUSD / h.qty / (FX_TO_USD[h.inst.quote] ?? 1)).toFixed(h.inst.decimals)}</td>
                <td className="num px-3 text-right">{h.price.toFixed(h.inst.decimals)}</td>
                <td className={cn("num px-3 text-right", h.pnlUSD >= 0 ? "text-success" : "text-danger")}>{fmtMoney(h.pnlUSD, "USD")}</td>
                <td className="px-4 text-right" />
              </tr>
            ))}
          </tbody>
        </table>
      </TabsContent>
      <TabsContent value="history" className="m-0">
        <OrdersTable
          orders={history.slice(0, 40)}
          expanded={expanded}
          onToggle={(id) => setExpanded((e) => (e === id ? null : id))}
        />
      </TabsContent>
    </Tabs>
  );
}

function OrdersTable({ orders, action, expanded, onToggle }: { orders: ReturnType<typeof useAccount.getState>["orders"]; action?: (o: any) => React.ReactNode; expanded?: string | null; onToggle?: (id: string) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-[13px]">
        <thead>
          <tr className="text-left text-[12px] text-muted-foreground">
            <th className="px-4 py-2 font-normal">Time</th><th className="px-3 font-normal">Order ID</th><th className="px-3 font-normal">Instrument</th><th className="px-3 font-normal">Side / Type</th>
            <th className="px-3 text-right font-normal">Qty</th><th className="px-3 text-right font-normal">Price</th><th className="px-3 text-right font-normal">Fee</th><th className="px-3 font-normal">Status</th><th className="px-4" />
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => {
            const i = INSTRUMENT_MAP[o.instrumentId];
            return (
              <Fragment key={o.id}>
                <tr className="cursor-pointer border-t border-border/60 hover:bg-surface-2/40" onClick={() => onToggle?.(o.id)}>
                  <td className="num px-4 py-2.5 text-muted-foreground">{fmtDateTime(o.createdAt)}</td>
                  <td className="num px-3 text-[11px] text-muted-foreground">{o.id}</td>
                  <td className="px-3"><div className="flex items-center gap-2"><AssetIcon inst={i} size={20} />{i.symbol}</div></td>
                  <td className="px-3"><span className={o.side === "buy" ? "text-success" : "text-danger"}>{o.side.toUpperCase()}</span> <span className="text-muted-foreground">{o.type.replace("_", "-")} · {o.tif}</span></td>
                  <td className="num px-3 text-right">{fmtQty(o.qty)}</td>
                  <td className="num px-3 text-right">{o.avgFillPrice ? o.avgFillPrice.toFixed(i.decimals) : o.limitPrice?.toFixed(i.decimals) ?? (o.stopPrice ? `stop ${o.stopPrice.toFixed(i.decimals)}` : "Market")}</td>
                  <td className="num px-3 text-right text-muted-foreground">{o.fee ? fmtMoney(o.fee, o.feeCurrency) : "—"}</td>
                  <td className="px-3"><StatusBadge status={o.status} /></td>
                  <td className="px-4 text-right">{action?.(o)}</td>
                </tr>
                {expanded === o.id && (
                  <tr className="bg-surface-2/40">
                    <td colSpan={9} className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2 text-[12px]">
                        <span className="text-muted-foreground">Lifecycle:</span>
                        {o.events.map((e, k) => (
                          <span key={k} className="flex items-center gap-2">
                            {k > 0 && <Minus className="h-3 w-3 text-muted-foreground" />}
                            <StatusBadge status={e.status} />
                            <span className="num text-muted-foreground">{fmtTime(e.ts)}</span>
                            {e.note && <span className="text-muted-foreground">({e.note})</span>}
                          </span>
                        ))}
                        {o.reason && <span className="text-danger">Reason: {o.reason}</span>}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
          {!orders.length && <tr><td colSpan={9} className="py-10 text-center text-muted-foreground">No orders yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}


function MultiChart({ inst, tf, type, indicators }: { inst: Instrument; tf: Timeframe; type: ChartType; indicators: Indicators }) {
  const { candles } = useCandles(inst, tf, 90);
  return <CandleChart candles={candles} decimals={inst.decimals} type={type} indicators={indicators} height={240} />;
}
