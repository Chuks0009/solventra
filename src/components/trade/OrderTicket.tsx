import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Info, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { INSTRUMENT_MAP, FX_TO_USD } from "@/data/instruments";
import { useQuote } from "@/store/market";
import { useAccount, balancesOf, feeFor, isMarginProduct, isLiveTradable, marginRequirement, multiplierOf, assetKeyFor, type OrderSide, type OrderType, marginUsed } from "@/store/account";
import { fmtMoney, fmtQty } from "@/lib/format";

const TYPES: { v: OrderType; l: string }[] = [
  { v: "market", l: "Market" },
  { v: "limit", l: "Limit" },
  { v: "stop", l: "Stop" },
  { v: "stop_limit", l: "Stop-limit" },
];

export function OrderTicket({ instrumentId, initialSide = "buy", onDone, compact }: { instrumentId: string; initialSide?: OrderSide; onDone?: () => void; compact?: boolean }) {
  const inst = INSTRUMENT_MAP[instrumentId];
  const q = useQuote(instrumentId);
  const user = useAccount((s) => s.user);
  const ledger = useAccount((s) => s.ledger);
  const positions = useAccount((s) => s.positions);
  const placeOrder = useAccount((s) => s.placeOrder);

  const [side, setSide] = useState<OrderSide>(initialSide);
  const [type, setType] = useState<OrderType>("market");
  const [qty, setQty] = useState("");
  const [limit, setLimit] = useState("");
  const [stop, setStop] = useState("");
  const [tif, setTif] = useState<"GTC" | "IOC" | "FOK" | "DAY">("GTC");
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fundFromNgn, setFundFromNgn] = useState(true);

  useEffect(() => {
    setSide(initialSide);
  }, [initialSide]);
  useEffect(() => {
    setQty("");
    setLimit("");
    setStop("");
    setPreview(false);
  }, [instrumentId]);

  const price = q?.price ?? inst.price;
  const margin = isMarginProduct(inst);
  const bal = useMemo(() => balancesOf(ledger), [ledger]);
  const ccy = inst.quote;
  const key = assetKeyFor(inst);
  // Buying in USD can draw on the naira balance, converted at the live rate (0.3% spread).
  const ngnAsQuote = ccy === "USD" ? (bal.NGN ?? 0) * (FX_TO_USD.NGN ?? 0) * (1 - 0.003) : 0;
  const canTopUp = !margin && side === "buy" && ngnAsQuote > 0.01;
  const useTopUp = canTopUp && fundFromNgn;
  const available = margin ? (bal.USD ?? 0) - marginUsed(positions) : side === "buy" ? (bal[ccy] ?? 0) + (useTopUp ? ngnAsQuote : 0) : bal[key] ?? 0;
  const position = positions[instrumentId]?.qty ?? 0;

  const qn = parseFloat(qty) || 0;
  const execPx = type === "limit" || type === "stop_limit" ? parseFloat(limit) || price : type === "stop" ? parseFloat(stop) || price : price;
  const mult = margin ? multiplierOf(inst) : 1;
  const notional = qn * execPx * mult;
  const fee = qn ? feeFor(inst, notional, qn) : 0;
  const reqMargin = margin ? marginRequirement(inst, qn, execPx) : 0;
  const total = side === "buy" && !margin ? notional + fee : notional - fee;

  const unitLabel = inst.assetClass === "future" ? "Contracts" : inst.assetClass === "forex" ? `Units (${inst.symbol.split("/")[0]})` : inst.assetClass === "bond" ? "Units" : inst.symbol;

  const setPct = (p: number) => {
    if (margin) {
      const perUnit = marginRequirement(inst, 1, price) || 1;
      const n = (available * p) / perUnit;
      setQty(String(inst.assetClass === "future" ? Math.floor(n) : Math.floor(n)));
      return;
    }
    if (side === "buy") {
      const n = (available * p) / (execPx * 1.002);
      setQty(n > 0 ? (inst.assetClass === "crypto" ? n.toFixed(6) : Math.floor(n).toString()) : "0");
    } else {
      setQty(String(+(available * p).toFixed(8)));
    }
  };

  const blocked = !user
    ? "Sign in to trade"
    : !isLiveTradable(inst)
      ? "Live trading opens soon for this market"
      : user.status !== "active"
        ? "Account restricted. Contact support"
        : null;

  const submit = async () => {
    setBusy(true);
    const r = await placeOrder({
      instrumentId,
      side,
      type,
      qty: qn,
      limitPrice: type === "limit" || type === "stop_limit" ? parseFloat(limit) : undefined,
      stopPrice: type === "stop" || type === "stop_limit" ? parseFloat(stop) : undefined,
      tif,
      fundFrom: useTopUp && type === "market" ? "NGN" : undefined,
    });
    setBusy(false);
    if (r.ok) {
      toast.success(type === "market" ? "Order filled" : "Order placed", {
        description: `${side === "buy" ? "Buy" : "Sell"} ${fmtQty(qn)} ${inst.symbol} · ${r.id}`,
      });
      setQty("");
      setPreview(false);
      onDone?.();
    } else {
      toast.error("Order rejected", { description: r.error });
      setPreview(false);
    }
  };

  const valid = qn > 0 && (type === "market" || type === "stop" ? true : parseFloat(limit) > 0) && (type === "stop" || type === "stop_limit" ? parseFloat(stop) > 0 : true);

  if (preview) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="font-medium">Review order</div>
        </div>
        <div className="divide-y divide-border rounded-lg border border-border bg-surface-2 text-sm">
          {[
            ["Instrument", `${inst.symbol} · ${inst.name}`],
            ["Side", <span className={side === "buy" ? "text-success" : "text-danger"}>{side.toUpperCase()}</span>],
            ["Order type", `${TYPES.find((t) => t.v === type)!.l} · ${tif}`],
            ["Quantity", `${fmtQty(qn)} ${unitLabel}`],
            type !== "market" && type !== "stop" ? ["Limit price", fmtMoney(parseFloat(limit), ccy, { decimals: inst.decimals })] : null,
            type === "stop" || type === "stop_limit" ? ["Stop price", fmtMoney(parseFloat(stop), ccy, { decimals: inst.decimals })] : null,
            ["Est. execution price", fmtMoney(execPx, ccy, { decimals: inst.decimals })],
            [margin ? "Notional exposure" : "Order value", fmtMoney(notional, ccy)],
            ["Est. fees", fmtMoney(fee, ccy)],
            margin ? ["Initial margin", fmtMoney(reqMargin, "USD")] : null,
            ["Execution", type === "market" ? "Best available live price" : "When the market reaches your price"],
            useTopUp && type === "market" && side === "buy" && notional + fee > (bal[ccy] ?? 0) ? ["Funded from", "NGN balance at live rate"] : null,
            !margin ? [side === "buy" ? "Total cost" : "Net proceeds", <b>{fmtMoney(total, ccy)}</b>] : null,
          ]
            .filter(Boolean)
            .map((row, i) => (
              <div key={i} className="flex items-center justify-between gap-4 px-3 py-2">
                <span className="text-muted-foreground">{(row as any)[0]}</span>
                <span className="num text-right">{(row as any)[1]}</span>
              </div>
            ))}
        </div>
        <div className="flex gap-2 rounded-lg border border-warning/25 bg-warning-soft p-3 text-xs text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {margin
              ? "Leveraged products can result in losses exceeding your initial margin. Positions may be closed out if margin falls below maintenance requirements."
              : "The value of investments can fall as well as rise. "}
            {" "}Market orders fill at the live price when you confirm, which may differ slightly from the estimate.
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setPreview(false)}>Back</Button>
          <Button variant={side === "buy" ? "success" : "destructive"} onClick={() => void submit()} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Check />} Confirm {side}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1">
        {(["buy", "sell"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSide(s)}
            className={cn(
              "rounded-md py-2 text-sm font-semibold capitalize transition-all",
              side === s ? (s === "buy" ? "bg-success text-[#06150e] shadow" : "bg-danger text-white shadow") : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1">
        {TYPES.map((t) => (
          <button
            key={t.v}
            onClick={() => setType(t.v)}
            className={cn("rounded-md px-2.5 py-1 text-xs font-medium", type === t.v ? "bg-surface-3 text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {t.l}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Available</span>
        <span className="num text-foreground">
          {margin ? `${fmtMoney(available, "USD")} margin` : side === "buy" ? fmtMoney(available, ccy) : `${fmtQty(available)} ${inst.symbol}`}
        </span>
      </div>
      {canTopUp && (
        <label className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>Include naira balance (≈ {fmtMoney(ngnAsQuote, ccy)})</span>
          <input type="checkbox" checked={fundFromNgn} onChange={() => setFundFromNgn((v) => !v)} className="accent-[hsl(var(--primary))]" />
        </label>
      )}
      {margin && position !== 0 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Open position</span>
          <span className={cn("num", position > 0 ? "text-success" : "text-danger")}>{position > 0 ? "Long" : "Short"} {fmtQty(Math.abs(position))}</span>
        </div>
      )}

      {(type === "stop" || type === "stop_limit") && (
        <Field label="Stop price" suffix={ccy}>
          <Input inputMode="decimal" value={stop} onChange={(e) => setStop(e.target.value.replace(/[^0-9.]/g, ""))} placeholder={price.toFixed(inst.decimals)} className="num border-0 bg-transparent px-0 text-right focus-visible:ring-0" />
        </Field>
      )}
      {(type === "limit" || type === "stop_limit") && (
        <Field label="Limit price" suffix={ccy}>
          <Input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value.replace(/[^0-9.]/g, ""))} placeholder={price.toFixed(inst.decimals)} className="num border-0 bg-transparent px-0 text-right focus-visible:ring-0" />
        </Field>
      )}
      {type === "market" && (
        <Field label="Price" suffix={ccy}>
          <div className="num w-full py-2 text-right text-muted-foreground">Market ≈ {price.toLocaleString("en-US", { minimumFractionDigits: inst.decimals, maximumFractionDigits: inst.decimals })}</div>
        </Field>
      )}
      <Field label="Quantity" suffix={inst.assetClass === "forex" ? "units" : inst.assetClass === "future" ? "ct" : inst.symbol}>
        <Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0" className="num border-0 bg-transparent px-0 text-right focus-visible:ring-0" />
      </Field>
      {inst.assetClass === "forex" && (
        <div className="flex gap-1">
          {[1000, 10000, 100000].map((u) => (
            <button key={u} onClick={() => setQty(String(u))} className="flex-1 rounded-md bg-surface-2 py-1 text-[11px] text-muted-foreground hover:text-foreground">
              {u === 1000 ? "Micro 0.01" : u === 10000 ? "Mini 0.1" : "Std 1.0"}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-4 gap-1">
        {[0.25, 0.5, 0.75, 1].map((p) => (
          <button key={p} onClick={() => setPct(p)} className="rounded-md bg-surface-2 py-1 text-[11px] text-muted-foreground hover:bg-surface-3 hover:text-foreground">
            {p * 100}%
          </button>
        ))}
      </div>

      {!compact && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">Time in force</span>
          <div className="flex gap-1">
            {(["GTC", "DAY", "IOC", "FOK"] as const).map((t) => (
              <button key={t} onClick={() => setTif(t)} className={cn("rounded px-1.5 py-0.5", tif === t ? "bg-surface-3 text-foreground" : "text-muted-foreground")}>
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5 rounded-lg bg-surface-2 p-3 text-xs">
        <Row k={margin ? "Notional" : "Order value"} v={fmtMoney(notional, ccy)} />
        <Row k="Est. fee" v={fmtMoney(fee, ccy)} />
        {margin && <Row k="Initial margin" v={fmtMoney(reqMargin, "USD")} />}
        {!margin && ccy !== "USD" && <Row k="≈ USD" v={fmtMoney(total * (FX_TO_USD[ccy] ?? 1), "USD")} />}
      </div>

      {blocked ? (
        <div className="space-y-2">
          <Button className="w-full" disabled>
            <Lock /> {blocked}
          </Button>
          {user && !isLiveTradable(inst) && (
            <Link to="/app/trade?symbol=BTC-USD" className="block text-center text-xs text-primary hover:underline">Trade crypto or gold now →</Link>
          )}
        </div>
      ) : (
        <Button className="w-full" size="lg" variant={side === "buy" ? "success" : "destructive"} disabled={!valid} onClick={() => setPreview(true)}>
          Preview {side} {inst.symbol}
        </Button>
      )}
      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-3 w-3 shrink-0" /> {isLiveTradable(inst) ? "Executes at live exchange prices. Limit and stop orders fill automatically when the price is reached." : "Prices shown for this market are indicative. Live trading opens soon."}
      </p>
    </div>
  );
}

function Field({ label, suffix, children }: { label: string; suffix?: string; children: React.ReactNode }) {
  return (
    <label className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 focus-within:border-primary/60">
      <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
      <div className="flex-1">{children}</div>
      {suffix && <span className="shrink-0 text-xs text-muted-foreground">{suffix}</span>}
    </label>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{k}</span>
      <span className="num">{v}</span>
    </div>
  );
}
