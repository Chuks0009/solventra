import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, Send, CalendarDays, Newspaper, TrendingUp, TrendingDown, Bot, Info } from "lucide-react";
import { PageHeader, AssetIcon, ChangeText, SimBadge, Segmented } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { INSTRUMENTS, INSTRUMENT_MAP, ASSET_CLASS_LABEL } from "@/data/instruments";
import { useMarket, changePct } from "@/store/market";
import { usePortfolio } from "@/hooks/usePortfolio";
import { fmtMoney, fmtPct, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const NEWS = [
  { cat: "Macro", title: "Central banks signal a data-dependent path into 2027", src: "Sample wire", ago: 22, tags: ["EURUSD.FX", "UST10Y.BOND"] },
  { cat: "Crypto", title: "Bitcoin spot ETF flows remain the key driver of weekly price action", src: "Sample wire", ago: 48, tags: ["BTC-USD", "IBIT.ETF"] },
  { cat: "Equities", title: "Semiconductor names extend gains as AI infrastructure spending persists", src: "Sample wire", ago: 95, tags: ["NVDA.NASDAQ", "TSM.NYSE", "ASML.Euronext"] },
  { cat: "Commodities", title: "Gold holds near record territory as real yields ease", src: "Sample wire", ago: 140, tags: ["XAU.CMD", "GLD.ETF"] },
  { cat: "Africa", title: "Nigerian equities: cement and telecoms lead NGX All-Share movers", src: "Sample wire", ago: 210, tags: ["DANGCEM.NGX", "MTNN.NGX"] },
  { cat: "FX", title: "Dollar steadies ahead of US inflation print; yen volatility in focus", src: "Sample wire", ago: 260, tags: ["USDJPY.FX", "EURUSD.FX"] },
  { cat: "Energy", title: "Oil trades in a tight range as supply discipline offsets demand concerns", src: "Sample wire", ago: 330, tags: ["WTI.CMD", "BRENT.CMD", "CL.FUT"] },
  { cat: "Crypto", title: "Ethereum layer-2 activity reaches new highs; fees remain subdued", src: "Sample wire", ago: 420, tags: ["ETH-USD", "ARB-USD", "OP-USD"] },
];

const ECON = [
  { d: 0, time: "13:30", region: "🇺🇸", event: "CPI (YoY)", impact: 3, prior: "2.7%", forecast: "2.6%" },
  { d: 0, time: "15:00", region: "🇪🇺", event: "ECB President speech", impact: 2, prior: "—", forecast: "—" },
  { d: 1, time: "09:30", region: "🇬🇧", event: "Retail sales (MoM)", impact: 2, prior: "0.3%", forecast: "0.2%" },
  { d: 1, time: "19:00", region: "🇺🇸", event: "FOMC rate decision", impact: 3, prior: "3.75%", forecast: "3.75%" },
  { d: 2, time: "10:00", region: "🇳🇬", event: "CBN MPC decision", impact: 3, prior: "27.25%", forecast: "27.00%" },
  { d: 2, time: "00:50", region: "🇯🇵", event: "BoJ policy statement", impact: 3, prior: "0.50%", forecast: "0.50%" },
  { d: 3, time: "13:30", region: "🇺🇸", event: "Non-farm payrolls", impact: 3, prior: "182K", forecast: "165K" },
];

const EARNINGS = [
  { id: "MSFT.NASDAQ", d: 1, est: "$3.12" },
  { id: "AAPL.NASDAQ", d: 2, est: "$2.38" },
  { id: "NVDA.NASDAQ", d: 4, est: "$0.86" },
  { id: "JPM.NYSE", d: 5, est: "$4.11" },
  { id: "ASML.Euronext", d: 6, est: "€6.85" },
];

/* ── Demo research assistant ──────────────────────────────
   Rule-based and grounded in on-page data. In production this routes
   to an LLM through a server function with retrieval over licensed data.
   It can explain and analyse, but never executes trades. */
const GLOSSARY: Record<string, string> = {
  "sharpe": "The Sharpe ratio measures return per unit of risk: (portfolio return − risk-free rate) ÷ volatility. Higher is better; above 1 is generally considered good.",
  "drawdown": "Maximum drawdown is the largest peak-to-trough fall in value over a period. It shows the worst loss an investor would have experienced.",
  "delta": "Delta is how much an option’s price changes for a 1-unit move in the underlying. Calls range 0 to 1, puts −1 to 0.",
  "theta": "Theta measures time decay — how much an option loses in value each day, all else equal.",
  "implied volatility": "Implied volatility is the market’s expectation of future volatility, backed out from option prices. Higher IV means more expensive options.",
  "limit order": "A limit order executes only at your chosen price or better. It controls price but does not guarantee execution.",
  "stop": "A stop order becomes a market order once a trigger price is reached. A stop-limit becomes a limit order instead, which avoids slippage but may not fill.",
  "etf": "An exchange-traded fund holds a basket of assets and trades on an exchange like a stock. Check the expense ratio, benchmark and tracking error.",
  "margin": "Margin is collateral required to open a leveraged position. If losses reduce equity below the maintenance requirement you may face a margin call or liquidation.",
  "yield to maturity": "Yield to maturity is the total annualised return of a bond if held to maturity, including coupons and the gain or loss versus par.",
  "pip": "A pip is the standard unit of FX price movement — usually 0.0001 for most pairs, 0.01 for JPY pairs.",
  "staking": "Staking locks tokens to help secure a proof-of-stake network in return for rewards. Rewards vary and tokens may be subject to slashing or unbonding periods.",
};

function answer(q: string, ctx: { pf: ReturnType<typeof usePortfolio>; quotes: ReturnType<typeof useMarket.getState>["quotes"] }) {
  const s = q.toLowerCase();
  const tags: string[] = [];
  if (/(my )?portfolio|allocation|exposure|diversif|risk/.test(s)) {
    const { pf } = ctx;
    const top = pf.holdings.slice(0, 3).map((h) => `${h.inst.symbol} ${(h.weight * 100).toFixed(1)}%`).join(", ");
    const crypto = (pf.byClass.crypto ?? 0) / pf.totalUSD;
    return {
      kind: "Analysis",
      text: `Your portfolio is valued at ${fmtMoney(pf.totalUSD, "USD")} across ${pf.holdings.length} holdings. Largest positions: ${top}. Crypto is ${(crypto * 100).toFixed(1)}% of the total and cash is ${((pf.cashUSD / pf.totalUSD) * 100).toFixed(1)}%. Unrealised P&L is ${fmtMoney(pf.unrealizedUSD, "USD")} (${fmtPct(pf.unrealizedUSD / (pf.costUSD || 1))}).`,
      note: crypto > 0.3 ? "Observation: crypto exposure above 30% implies high volatility. This is information, not a recommendation." : "Observation: your exposure is spread across several asset classes. This is information, not a recommendation.",
    };
  }
  for (const [k, v] of Object.entries(GLOSSARY)) if (s.includes(k)) return { kind: "Explanation", text: v, note: "Factual definition." };
  const found = INSTRUMENTS.filter((i) => s.includes(i.symbol.toLowerCase()) || s.includes(i.name.toLowerCase().split(" ")[0]));
  if (found.length >= 2 && /compare|vs|versus/.test(s)) {
    const [a, b] = found;
    const qa = ctx.quotes[a.id], qb = ctx.quotes[b.id];
    return {
      kind: "Comparison",
      text: `${a.symbol} (${ASSET_CLASS_LABEL[a.assetClass]}) is ${changePct(qa) >= 0 ? "up" : "down"} ${fmtPct(Math.abs(changePct(qa)), 2, false)} over 24h vs ${b.symbol} ${changePct(qb) >= 0 ? "up" : "down"} ${fmtPct(Math.abs(changePct(qb)), 2, false)}. Simulated daily volatility: ${a.symbol} ${(a.vol * 100).toFixed(1)}% vs ${b.symbol} ${(b.vol * 100).toFixed(1)}%.`,
      note: "Based on simulated demo prices. Past performance is not a reliable indicator of future results.",
    };
  }
  if (found.length) {
    const a = found[0];
    const qa = ctx.quotes[a.id];
    tags.push(a.id);
    return {
      kind: "Market data",
      text: `${a.name} (${a.symbol}) trades at ${qa.price.toFixed(a.decimals)} ${a.quote}, ${changePct(qa) >= 0 ? "up" : "down"} ${fmtPct(Math.abs(changePct(qa)), 2, false)} over 24h, with a range of ${qa.low24.toFixed(a.decimals)}–${qa.high24.toFixed(a.decimals)}. Venue: ${a.exchange}.`,
      note: "Simulated data. Not a forecast or recommendation.",
      link: a.id,
    };
  }
  return { kind: "Help", text: "Try: “analyse my portfolio”, “explain implied volatility”, “compare BTC vs ETH”, or ask about any ticker such as NVDA or EUR/USD.", note: "" };
}

export default function Research() {
  const quotes = useMarket((s) => s.quotes);
  const pf = usePortfolio();
  const [tab, setTab] = useState<"news" | "economic" | "earnings">("news");
  const [msgs, setMsgs] = useState<{ from: "me" | "ai"; text: string; kind?: string; note?: string; link?: string }[]>([
    { from: "ai", kind: "Welcome", text: "I can explain financial terms, analyse your portfolio allocation, and summarise market data. I never place trades or move funds." },
  ]);
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [msgs]);

  const ask = (text: string) => {
    if (!text.trim()) return;
    const a = answer(text, { pf, quotes });
    setMsgs((m) => [...m, { from: "me", text }, { from: "ai", ...a }]);
    setInput("");
  };

  const all = INSTRUMENTS.filter((i) => i.category !== "Stablecoin").map((i) => ({ i, ch: changePct(quotes[i.id]) }));
  const gainers = [...all].sort((a, b) => b.ch - a.ch).slice(0, 5);
  const losers = [...all].sort((a, b) => a.ch - b.ch).slice(0, 5);

  return (
    <div>
      <PageHeader title="Research" crumbs={[{ label: "Research" }]} description="Market news, economic and earnings calendars, movers, and an AI research assistant." actions={<SimBadge label="Sample content" />} />

      <div className="grid gap-4 xl:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          <div className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-border/60 p-3">
              <Segmented size="sm" value={tab} onChange={setTab} options={[{ value: "news", label: "News" }, { value: "economic", label: "Economic calendar" }, { value: "earnings", label: "Earnings" }]} />
            </div>
            {tab === "news" && (
              <div className="divide-y divide-border/60">
                {NEWS.map((n, k) => (
                  <div key={k} className="flex gap-4 p-4 hover:bg-surface-2/40">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-surface-2"><Newspaper className="h-4 w-4 text-muted-foreground" /></div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground"><span className="rounded bg-primary-soft px-1.5 py-0.5 text-primary">{n.cat}</span>{n.src} · {timeAgo(Date.now() - n.ago * 60_000)}</div>
                      <div className="mt-1 text-[14px] font-medium">{n.title}</div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {n.tags.map((t) => INSTRUMENT_MAP[t] && (
                          <Link key={t} to={`/app/markets/${encodeURIComponent(t)}`} className="flex items-center gap-1 rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] hover:bg-surface-3">
                            {INSTRUMENT_MAP[t].symbol} <ChangeText value={changePct(quotes[t])} className="text-[10.5px]" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
                <p className="p-3 text-[11px] text-muted-foreground">Sample headlines for layout. Production integrates licensed financial news providers.</p>
              </div>
            )}
            {tab === "economic" && (
              <table className="w-full text-[13px]">
                <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-4 py-2 font-normal">When</th><th className="font-normal">Event</th><th className="font-normal">Impact</th><th className="text-right font-normal">Prior</th><th className="px-4 text-right font-normal">Forecast</th></tr></thead>
                <tbody>
                  {ECON.map((e, k) => (
                    <tr key={k} className="border-t border-border/60">
                      <td className="num px-4 py-2.5 text-muted-foreground">{e.d === 0 ? "Today" : new Date(Date.now() + e.d * 86_400_000).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })} {e.time}</td>
                      <td>{e.region} {e.event}</td>
                      <td><span className="flex gap-0.5">{[1, 2, 3].map((n) => <span key={n} className={cn("h-2 w-2 rounded-full", n <= e.impact ? (e.impact === 3 ? "bg-danger" : "bg-warning") : "bg-surface-3")} />)}</span></td>
                      <td className="num text-right">{e.prior}</td>
                      <td className="num px-4 text-right">{e.forecast}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {tab === "earnings" && (
              <div className="divide-y divide-border/60">
                {EARNINGS.map((e) => (
                  <Link key={e.id} to={`/app/markets/${encodeURIComponent(e.id)}`} className="flex items-center gap-3 p-4 hover:bg-surface-2/40">
                    <AssetIcon inst={INSTRUMENT_MAP[e.id]} size={32} />
                    <div className="flex-1"><div className="font-medium">{INSTRUMENT_MAP[e.id].name}</div><div className="text-xs text-muted-foreground"><CalendarDays className="mr-1 inline h-3 w-3" />{new Date(Date.now() + e.d * 86_400_000).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}</div></div>
                    <div className="text-right text-[13px]"><div className="text-[11px] text-muted-foreground">EPS est.</div><div className="num">{e.est}</div></div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {[{ t: "Top gainers", icon: TrendingUp, l: gainers }, { t: "Top losers", icon: TrendingDown, l: losers }].map((g) => (
              <div key={g.t} className="panel p-4">
                <div className="mb-3 flex items-center gap-2 text-[13px] font-medium"><g.icon className="h-4 w-4" /> {g.t}</div>
                {g.l.map(({ i, ch }) => (
                  <Link key={i.id} to={`/app/markets/${encodeURIComponent(i.id)}`} className="flex items-center gap-2.5 py-1.5 text-[13px] hover:opacity-80">
                    <AssetIcon inst={i} size={24} /><span className="font-medium">{i.symbol}</span><span className="truncate text-xs text-muted-foreground">{ASSET_CLASS_LABEL[i.assetClass]}</span>
                    <ChangeText value={ch} className="ml-auto text-xs" />
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Assistant */}
        <div className="panel border-glow sticky top-20 flex h-[640px] flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-border/60 p-4">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-success"><Sparkles className="h-4 w-4 text-white" /></div>
            <div><div className="font-medium">Solventra Intelligence</div><div className="text-[11px] text-muted-foreground">Research assistant · demo (rule-based)</div></div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {msgs.map((m, k) => (
              <div key={k} className={cn("flex gap-2", m.from === "me" && "justify-end")}>
                {m.from === "ai" && <Bot className="mt-1 h-4 w-4 shrink-0 text-primary" />}
                <div className={cn("max-w-[85%] rounded-xl px-3 py-2 text-[13px] leading-relaxed", m.from === "me" ? "bg-primary text-white" : "bg-surface-2")}>
                  {m.kind && m.from === "ai" && <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-primary">{m.kind}</div>}
                  {m.text}
                  {m.note && <div className="mt-1.5 flex gap-1 text-[11px] text-muted-foreground"><Info className="mt-0.5 h-3 w-3 shrink-0" />{m.note}</div>}
                  {m.link && <Link to={`/app/markets/${encodeURIComponent(m.link)}`} className="mt-1.5 block text-[12px] text-primary hover:underline">Open {INSTRUMENT_MAP[m.link].symbol} →</Link>}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
          <div className="border-t border-border/60 p-3">
            <div className="mb-2 flex flex-wrap gap-1">
              {["Analyse my portfolio", "Explain implied volatility", "Compare BTC vs ETH", "What is a stop order?"].map((s) => (
                <button key={s} onClick={() => ask(s)} className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground">{s}</button>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="flex gap-2">
              <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about markets, metrics, your portfolio…" className="h-10 bg-surface" />
              <Button size="icon" className="h-10 w-10 shrink-0" type="submit" aria-label="Send"><Send /></Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
