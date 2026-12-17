import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Area, ComposedChart } from "recharts";
import { Trash2, Lock, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, AssetIcon, FlashPrice, ChangePill, SimBadge, Segmented } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { INSTRUMENT_MAP } from "@/data/instruments";
import { useMarket, changePct } from "@/store/market";
import { useAccount, type OptionLeg } from "@/store/account";
import { blackScholes } from "@/lib/sim";
import { fmtMoney, fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const UNDERLYINGS = ["NVDA.NASDAQ", "AAPL.NASDAQ", "TSLA.NASDAQ", "SPY.ETF", "QQQ.ETF", "BTC-USD", "ETH-USD"];
const R = 0.042;

function expiries() {
  const out: { label: string; date: Date; T: number }[] = [];
  const d = new Date();
  // next 4 Fridays + 2 monthlies
  const fri = new Date(d);
  fri.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
  for (let i = 0; i < 4; i++) {
    const x = new Date(fri);
    x.setDate(fri.getDate() + i * 7);
    out.push({ label: x.toLocaleDateString("en-US", { month: "short", day: "numeric" }), date: x, T: (x.getTime() - d.getTime()) / (365 * 86_400_000) });
  }
  for (const m of [2, 3, 6]) {
    const x = new Date(d.getFullYear(), d.getMonth() + m, 15);
    out.push({ label: x.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" }), date: x, T: (x.getTime() - d.getTime()) / (365 * 86_400_000) });
  }
  return out;
}

const PRESETS = ["Long call", "Long put", "Covered call", "Protective put", "Bull call spread", "Bear put spread", "Straddle", "Strangle", "Iron condor"] as const;

export default function Options() {
  const [und, setUnd] = useState(UNDERLYINGS[0]);
  const inst = INSTRUMENT_MAP[und];
  const q = useMarket((s) => s.quotes[und]);
  const S = q.price;
  const exps = useMemo(expiries, []);
  const [expIdx, setExpIdx] = useState(1);
  const exp = exps[expIdx];
  const [legs, setLegs] = useState<OptionLeg[]>([]);
  const user = useAccount((s) => s.user)!;
  const placeOptionStrategy = useAccount((s) => s.placeOptionStrategy);
  const strategies = useAccount((s) => s.optionStrategies);
  const [view, setView] = useState<"chain" | "positions">("chain");

  const baseIV = inst.assetClass === "crypto" ? 0.55 : inst.vol * Math.sqrt(252) * 1.05;
  const stepK = S > 2000 ? 500 : S > 500 ? 10 : S > 100 ? 5 : S > 20 ? 1 : 0.5;
  const atm = Math.round(S / stepK) * stepK;
  const strikes = Array.from({ length: 15 }, (_, i) => +(atm + (i - 7) * stepK).toFixed(2));
  const iv = (K: number) => baseIV * (1 + 0.18 * Math.abs(Math.log(K / S)) * 6 + (K < S ? 0.04 : 0));

  const chain = strikes.map((K) => {
    const c = blackScholes("call", S, K, exp.T, R, iv(K));
    const p = blackScholes("put", S, K, exp.T, R, iv(K));
    const spr = (x: number) => Math.max(x * 0.02, 0.01);
    const oi = Math.round(3000 * Math.exp(-Math.abs(K - S) / (S * 0.08)) + 120);
    return { K, iv: iv(K), c, p, cb: Math.max(c.price - spr(c.price), 0.01), ca: c.price + spr(c.price), pb: Math.max(p.price - spr(p.price), 0.01), pa: p.price + spr(p.price), oi, vol: Math.round(oi * 0.3) };
  });

  const addLeg = (type: "call" | "put", side: "buy" | "sell", K: number) => {
    const row = chain.find((r) => r.K === K)!;
    const premium = type === "call" ? (side === "buy" ? row.ca : row.cb) : side === "buy" ? row.pa : row.pb;
    setLegs((l) => [...l, { type, side, strike: K, expiry: exp.label, qty: 1, premium: +premium.toFixed(2) }]);
  };

  const preset = (name: (typeof PRESETS)[number]) => {
    const k = (n: number) => strikes[Math.min(Math.max(7 + n, 0), 14)];
    const L = (type: "call" | "put", side: "buy" | "sell", K: number): OptionLeg => {
      const row = chain.find((r) => r.K === K)!;
      const premium = type === "call" ? (side === "buy" ? row.ca : row.cb) : side === "buy" ? row.pa : row.pb;
      return { type, side, strike: K, expiry: exp.label, qty: 1, premium: +premium.toFixed(2) };
    };
    const map: Record<string, OptionLeg[]> = {
      "Long call": [L("call", "buy", k(1))],
      "Long put": [L("put", "buy", k(-1))],
      "Covered call": [L("call", "sell", k(2))],
      "Protective put": [L("put", "buy", k(-2))],
      "Bull call spread": [L("call", "buy", k(0)), L("call", "sell", k(3))],
      "Bear put spread": [L("put", "buy", k(0)), L("put", "sell", k(-3))],
      Straddle: [L("call", "buy", k(0)), L("put", "buy", k(0))],
      Strangle: [L("call", "buy", k(2)), L("put", "buy", k(-2))],
      "Iron condor": [L("put", "buy", k(-4)), L("put", "sell", k(-2)), L("call", "sell", k(2)), L("call", "buy", k(4))],
    };
    setLegs(map[name]);
  };

  // Payoff
  const payoff = useMemo(() => {
    if (!legs.length) return [];
    const lo = S * 0.75, hi = S * 1.25;
    const pts = 80;
    return Array.from({ length: pts + 1 }, (_, i) => {
      const x = lo + ((hi - lo) * i) / pts;
      let exp0 = 0, now = 0;
      for (const l of legs) {
        const sign = l.side === "buy" ? 1 : -1;
        const intrinsic = l.type === "call" ? Math.max(x - l.strike, 0) : Math.max(l.strike - x, 0);
        exp0 += sign * (intrinsic - l.premium) * 100 * l.qty;
        const bs = blackScholes(l.type, x, l.strike, Math.max(exp.T * 0.5, 1 / 365), R, iv(l.strike)).price;
        now += sign * (bs - l.premium) * 100 * l.qty;
      }
      return { x, exp: exp0, now, pos: Math.max(exp0, 0), neg: Math.min(exp0, 0) };
    });
  }, [legs, S, exp.T]);

  const net = legs.reduce((a, l) => a + (l.side === "buy" ? 1 : -1) * l.premium * l.qty * 100, 0);
  const maxP = payoff.length ? Math.max(...payoff.map((p) => p.exp)) : 0;
  const maxL = payoff.length ? Math.min(...payoff.map((p) => p.exp)) : 0;
  const unboundedUp = legs.length > 0 && payoff.length > 1 && payoff[payoff.length - 1].exp > payoff[payoff.length - 2].exp + 0.01;
  const unboundedDown = legs.length > 0 && payoff.length > 1 && payoff[payoff.length - 1].exp < payoff[payoff.length - 2].exp - 0.01;
  const breakevens = payoff.filter((p, i) => i > 0 && Math.sign(p.exp) !== Math.sign(payoff[i - 1].exp)).map((p) => p.x);
  const greeks = legs.reduce(
    (a, l) => {
      const g = blackScholes(l.type, S, l.strike, exp.T, R, iv(l.strike));
      const m = (l.side === "buy" ? 1 : -1) * l.qty * 100;
      return { delta: a.delta + g.delta * m, gamma: a.gamma + g.gamma * m, theta: a.theta + g.theta * m, vega: a.vega + g.vega * m, rho: a.rho + g.rho * m };
    },
    { delta: 0, gamma: 0, theta: 0, vega: 0, rho: 0 },
  );
  const locked = !user.derivativesApproved && user.classification === "retail";

  const submit = () => {
    const r = placeOptionStrategy(inst.symbol, legs.length === 1 ? `${legs[0].side} ${legs[0].type}` : "Custom strategy", legs);
    if (r.ok) {
      toast.success("Options order filled (simulated)", { description: r.id });
      setLegs([]);
    } else toast.error(r.error);
  };

  return (
    <div>
      <PageHeader
        title="Options"
        crumbs={[{ label: "Trade", to: "/app/trade" }, { label: "Options" }]}
        description="Options chains with implied volatility and Greeks, a multi-leg strategy builder and payoff analysis."
        actions={<><SimBadge label="Black–Scholes model prices" /><Segmented size="sm" value={view} onChange={setView} options={[{ value: "chain", label: "Chain" }, { value: "positions", label: `Positions (${strategies.length})` }]} /></>}
      />

      {locked && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
          <Lock className="h-4 w-4" /> Options trading requires a passed appropriateness assessment. You can explore chains and model strategies.
          <Button size="sm" variant="secondary" className="ml-auto" asChild><Link to="/app/security">Take assessment</Link></Button>
        </div>
      )}

      <div className="panel mb-4 flex flex-wrap items-center gap-6 p-4">
        <Select value={und} onValueChange={(v) => { setUnd(v); setLegs([]); }}>
          <SelectTrigger className="h-12 w-56 bg-surface">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {UNDERLYINGS.map((u) => (
              <SelectItem key={u} value={u}><span className="flex items-center gap-2"><AssetIcon inst={INSTRUMENT_MAP[u]} size={20} />{INSTRUMENT_MAP[u].symbol} · {INSTRUMENT_MAP[u].name}</span></SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div><div className="text-[11px] text-muted-foreground">Underlying</div><div className="text-lg font-semibold"><FlashPrice value={S} decimals={2} /></div></div>
        <ChangePill value={changePct(q)} />
        <div><div className="text-[11px] text-muted-foreground">ATM IV</div><div className="num font-medium">{(iv(atm) * 100).toFixed(1)}%</div></div>
        <div className="ml-auto flex flex-wrap gap-1">
          {exps.map((e, i) => (
            <button key={e.label} onClick={() => setExpIdx(i)} className={cn("rounded-lg px-3 py-1.5 text-xs", expIdx === i ? "bg-surface-3 text-foreground" : "text-muted-foreground hover:bg-surface-2")}>
              {e.label} <span className="text-muted-foreground">· {Math.max(Math.round(e.T * 365), 1)}d</span>
            </button>
          ))}
        </div>
      </div>

      {view === "positions" ? (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[700px] text-[13px]">
            <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-4 py-2.5 font-normal">Time</th><th className="font-normal">ID</th><th className="font-normal">Underlying</th><th className="font-normal">Legs</th><th className="pr-4 text-right font-normal">Net premium</th></tr></thead>
            <tbody>
              {strategies.map((s) => (
                <tr key={s.id} className="border-t border-border/60">
                  <td className="num px-4 py-3 text-muted-foreground">{fmtDateTime(s.ts)}</td>
                  <td className="num text-[11px] text-muted-foreground">{s.id}</td>
                  <td>{s.underlying}</td>
                  <td>{s.legs.map((l, i) => <div key={i} className="text-xs"><span className={l.side === "buy" ? "text-success" : "text-danger"}>{l.side}</span> {l.qty}× {l.strike} {l.type} · {l.expiry}</div>)}</td>
                  <td className={cn("num pr-4 text-right", s.netPremium > 0 ? "text-danger" : "text-success")}>{s.netPremium > 0 ? "Debit " : "Credit "}{fmtMoney(Math.abs(s.netPremium), "USD")}</td>
                </tr>
              ))}
              {!strategies.length && <tr><td colSpan={5} className="py-12 text-center text-muted-foreground">No options positions yet.</td></tr>}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-4 2xl:grid-cols-[1fr_420px]">
          <div className="panel overflow-x-auto">
            <table className="w-full min-w-[900px] text-[12.5px]">
              <thead>
                <tr className="text-[11px] text-muted-foreground">
                  <th colSpan={6} className="border-b border-border/60 py-2 text-center font-medium text-success">CALLS</th>
                  <th className="border-b border-border/60 bg-surface-2 py-2" />
                  <th colSpan={6} className="border-b border-border/60 py-2 text-center font-medium text-danger">PUTS</th>
                </tr>
                <tr className="text-[11px] text-muted-foreground">
                  {["OI", "Vol", "IV", "Δ", "Bid", "Ask"].map((h) => <th key={"c" + h} className="px-2 py-2 text-right font-normal">{h}</th>)}
                  <th className="bg-surface-2 px-3 py-2 text-center font-normal">Strike</th>
                  {["Bid", "Ask", "Δ", "IV", "Vol", "OI"].map((h) => <th key={"p" + h} className="px-2 py-2 text-right font-normal">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {chain.map((r) => {
                  const itmC = r.K < S, itmP = r.K > S;
                  return (
                    <tr key={r.K} className="border-t border-border/40">
                      <td className={cn("num px-2 py-1.5 text-right text-muted-foreground", itmC && "bg-success/[0.04]")}>{r.oi}</td>
                      <td className={cn("num px-2 text-right text-muted-foreground", itmC && "bg-success/[0.04]")}>{r.vol}</td>
                      <td className={cn("num px-2 text-right", itmC && "bg-success/[0.04]")}>{(r.iv * 100).toFixed(1)}%</td>
                      <td className={cn("num px-2 text-right", itmC && "bg-success/[0.04]")}>{r.c.delta.toFixed(2)}</td>
                      <td className={cn("px-1 text-right", itmC && "bg-success/[0.04]")}><PriceBtn v={r.cb} onClick={() => addLeg("call", "sell", r.K)} side="sell" /></td>
                      <td className={cn("px-1 text-right", itmC && "bg-success/[0.04]")}><PriceBtn v={r.ca} onClick={() => addLeg("call", "buy", r.K)} side="buy" /></td>
                      <td className={cn("num bg-surface-2 px-3 text-center font-semibold", Math.abs(r.K - S) < stepK / 2 && "text-primary")}>{r.K.toLocaleString()}</td>
                      <td className={cn("px-1 text-right", itmP && "bg-danger/[0.04]")}><PriceBtn v={r.pb} onClick={() => addLeg("put", "sell", r.K)} side="sell" /></td>
                      <td className={cn("px-1 text-right", itmP && "bg-danger/[0.04]")}><PriceBtn v={r.pa} onClick={() => addLeg("put", "buy", r.K)} side="buy" /></td>
                      <td className={cn("num px-2 text-right", itmP && "bg-danger/[0.04]")}>{r.p.delta.toFixed(2)}</td>
                      <td className={cn("num px-2 text-right", itmP && "bg-danger/[0.04]")}>{(r.iv * 100).toFixed(1)}%</td>
                      <td className={cn("num px-2 text-right text-muted-foreground", itmP && "bg-danger/[0.04]")}>{r.vol}</td>
                      <td className={cn("num px-2 text-right text-muted-foreground", itmP && "bg-danger/[0.04]")}>{r.oi}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="border-t border-border/60 px-4 py-2 text-[11px] text-muted-foreground">Click a bid to sell or an ask to buy. Shaded cells are in-the-money. One contract = 100 units of the underlying.</p>
          </div>

          <div className="space-y-4">
            <div className="panel p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-medium">Strategy builder</h3>
                {legs.length > 0 && <button onClick={() => setLegs([])} className="text-xs text-muted-foreground hover:text-danger">Clear</button>}
              </div>
              <div className="mb-3 flex flex-wrap gap-1">
                {PRESETS.map((p) => (
                  <button key={p} onClick={() => preset(p)} className="rounded-md bg-surface-2 px-2 py-1 text-[11px] text-muted-foreground hover:bg-surface-3 hover:text-foreground">{p}</button>
                ))}
              </div>
              {legs.length ? (
                <div className="space-y-1.5">
                  {legs.map((l, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-[12.5px]">
                      <span className={cn("w-9 font-semibold uppercase", l.side === "buy" ? "text-success" : "text-danger")}>{l.side}</span>
                      <input type="number" min={1} value={l.qty} onChange={(e) => setLegs((ls) => ls.map((x, j) => (j === i ? { ...x, qty: Math.max(1, +e.target.value || 1) } : x)))} className="num w-12 rounded bg-surface-3 px-1.5 py-0.5 text-center" />
                      <span className="num">{l.strike} {l.type.toUpperCase()}</span>
                      <span className="text-muted-foreground">{l.expiry}</span>
                      <span className="num ml-auto">{l.premium.toFixed(2)}</span>
                      <button onClick={() => setLegs((ls) => ls.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">Pick a preset or click prices in the chain.</p>
              )}
            </div>

            {legs.length > 0 && (
              <div className="panel p-4">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <h3 className="font-medium">Payoff at expiry</h3>
                  <span className="flex items-center gap-3 text-[11px] text-muted-foreground"><span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-success" /> Expiry</span><span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-primary" /> T+½</span></span>
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <ComposedChart data={payoff} margin={{ top: 6, right: 6, left: -10, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="hsl(var(--grid-line))" />
                    <XAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(v) => v.toFixed(0)} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + "k" : v.toFixed(0))} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip content={({ active, payload }) => active && payload?.length ? (
                      <div className="rounded-md border border-border bg-popover px-2 py-1 text-xs"><div className="num">At {payload[0].payload.x.toFixed(2)}</div><div className="num">Expiry P&L {fmtMoney(payload[0].payload.exp, "USD")}</div></div>
                    ) : null} />
                    <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" strokeOpacity={0.6} />
                    <ReferenceLine x={S} stroke="hsl(var(--primary))" strokeDasharray="3 3" />
                    <Area dataKey="pos" stroke="none" fill="hsl(var(--success))" fillOpacity={0.15} isAnimationActive={false} />
                    <Area dataKey="neg" stroke="none" fill="hsl(var(--danger))" fillOpacity={0.15} isAnimationActive={false} />
                    <Line dataKey="exp" stroke="hsl(var(--success))" dot={false} strokeWidth={2} isAnimationActive={false} />
                    <Line dataKey="now" stroke="hsl(var(--primary))" dot={false} strokeWidth={1.4} strokeDasharray="4 3" isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[12.5px]">
                  <KV k={net >= 0 ? "Net debit" : "Net credit"} v={fmtMoney(Math.abs(net), "USD")} />
                  <KV k="Breakeven" v={breakevens.length ? breakevens.map((b) => b.toFixed(2)).join(" / ") : "—"} />
                  <KV k="Max profit" v={unboundedUp ? "Unlimited" : fmtMoney(maxP, "USD")} cls="text-success" />
                  <KV k="Max loss" v={unboundedDown ? "Unlimited" : fmtMoney(maxL, "USD")} cls="text-danger" />
                </div>
                <div className="mt-3 grid grid-cols-5 gap-1 rounded-lg bg-surface-2 p-2 text-center text-[11px]">
                  {Object.entries(greeks).map(([k, v]) => (
                    <div key={k}><div className="capitalize text-muted-foreground">{k}</div><div className="num font-medium">{v.toFixed(k === "gamma" ? 3 : 1)}</div></div>
                  ))}
                </div>
                {(unboundedDown || legs.some((l) => l.side === "sell")) && (
                  <div className="mt-3 flex gap-2 rounded-lg border border-warning/25 bg-warning-soft p-2.5 text-[11.5px] text-warning">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Short options can carry assignment and margin risk{unboundedDown ? " and unlimited loss" : ""}.
                  </div>
                )}
                <Button className="mt-3 w-full" disabled={locked} onClick={submit}>{locked ? <><Lock /> Assessment required</> : "Submit strategy (simulated)"}</Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PriceBtn({ v, onClick, side }: { v: number; onClick: () => void; side: "buy" | "sell" }) {
  return (
    <button onClick={onClick} className={cn("num w-full rounded px-1.5 py-0.5 text-right transition-colors", side === "buy" ? "hover:bg-success-soft hover:text-success" : "hover:bg-danger-soft hover:text-danger")}>
      {v.toFixed(2)}
    </button>
  );
}

function KV({ k, v, cls }: { k: string; v: string; cls?: string }) {
  return (
    <div className="rounded-lg bg-surface-2 px-2.5 py-2">
      <div className="text-[11px] text-muted-foreground">{k}</div>
      <div className={cn("num font-medium", cls)}>{v}</div>
    </div>
  );
}
