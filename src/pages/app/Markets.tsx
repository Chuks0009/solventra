import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowDownUp, Search, Star, TrendingDown, TrendingUp, Flame } from "lucide-react";
import { PageHeader, AssetIcon, ChangePill, FlashPrice, Sparkline, TiltCard, ChangeText, FeedBadge } from "@/components/common";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { INSTRUMENTS, INSTRUMENT_MAP, ASSET_CLASS_LABEL, type AssetClass } from "@/data/instruments";
import { useSparkline } from "@/hooks/useCandles";
import { useMarket, changePct } from "@/store/market";
import { useAccount } from "@/store/account";
import { useUI } from "@/store/ui";
import { generateSeries } from "@/lib/sim";
import { fmtCompact } from "@/lib/format";
import { cn } from "@/lib/utils";

const CLASSES: (AssetClass | "all" | "watch")[] = ["all", "watch", "crypto", "stock", "etf", "forex", "commodity", "bond", "future"];
type SortKey = "name" | "price" | "change" | "volume";

export default function Markets() {
  const [params, setParams] = useSearchParams();
  const cls = (params.get("class") as AssetClass | "all" | "watch") ?? "all";
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("all");
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "volume", dir: -1 });
  const quotes = useMarket((s) => s.quotes);
  const watchlist = useAccount((s) => s.watchlist);
  const toggleWatch = useAccount((s) => s.toggleWatch);
  const openTicket = useUI((s) => s.openTicket);
  const nav = useNavigate();

  const list = useMemo(() => {
    let l = INSTRUMENTS.filter((i) => (cls === "all" ? true : cls === "watch" ? watchlist.includes(i.id) : i.assetClass === cls));
    if (region !== "all") l = l.filter((i) => i.region === region);
    if (q.trim()) {
      const s = q.toLowerCase();
      l = l.filter((i) => i.symbol.toLowerCase().includes(s) || i.name.toLowerCase().includes(s) || i.exchange.toLowerCase().includes(s) || (i.category ?? i.sector ?? "").toLowerCase().includes(s));
    }
    const val = (i: (typeof INSTRUMENTS)[number]) => {
      const qq = quotes[i.id];
      switch (sort.k) {
        case "name": return i.name;
        case "price": return qq.price;
        case "change": return changePct(qq);
        case "volume": return qq.volume24 * (i.assetClass === "forex" ? 0.2 : 1);
      }
    };
    return [...l].sort((a, b) => {
      const va = val(a), vb = val(b);
      return (typeof va === "string" ? va.localeCompare(vb as string) : (va as number) - (vb as number)) * sort.dir;
    });
  }, [cls, q, region, sort, quotes, watchlist]);

  const all = INSTRUMENTS.filter((i) => !["USDC", "USDT"].includes(i.symbol)).map((i) => ({ i, ch: changePct(quotes[i.id]), v: quotes[i.id].volume24 }));
  const gainers = [...all].sort((a, b) => b.ch - a.ch).slice(0, 4);
  const losers = [...all].sort((a, b) => a.ch - b.ch).slice(0, 4);
  const active = [...all].sort((a, b) => Math.abs(b.ch) - Math.abs(a.ch)).slice(0, 4);

  const setSortKey = (k: SortKey) => setSort((s) => ({ k, dir: s.k === k ? ((-s.dir) as 1 | -1) : -1 }));

  return (
    <div>
      <PageHeader
        title="Markets"
        crumbs={[{ label: "Markets" }]}
        description="Discover instruments across crypto, global equities, ETFs, FX, commodities, fixed income and futures."
        actions={<FeedBadge />}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MoverCard title="Top gainers" icon={<TrendingUp className="h-4 w-4 text-success" />} items={gainers} />
        <MoverCard title="Top losers" icon={<TrendingDown className="h-4 w-4 text-danger" />} items={losers} />
        <MoverCard title="Most volatile" icon={<Flame className="h-4 w-4 text-warning" />} items={active} />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1">
          {CLASSES.map((c) => (
            <button
              key={c}
              onClick={() => setParams(c === "all" ? {} : { class: c })}
              className={cn("rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors", cls === c ? "bg-surface-3 text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {c === "all" ? "All" : c === "watch" ? <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5" /> Watchlist</span> : ASSET_CLASS_LABEL[c]}
            </button>
          ))}
        </div>
        <div className="ml-auto flex w-full gap-2 sm:w-auto">
          <Select value={region} onValueChange={setRegion}>
            <SelectTrigger className="h-10 w-[130px] bg-surface"><SelectValue /></SelectTrigger>
            <SelectContent>
              {["all", "US", "UK", "EU", "Asia", "Africa", "EM", "Global"].map((r) => <SelectItem key={r} value={r}>{r === "all" ? "All regions" : r}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="relative flex-1 sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, ticker, exchange…" className="h-10 bg-surface pl-9" />
          </div>
        </div>
      </div>

      <div className="panel mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-[13.5px]">
            <thead>
              <tr className="bg-surface-2/70 text-[12.5px] text-muted-foreground">
                <th className="w-10 px-4 py-3" />
                <Th onClick={() => setSortKey("name")} active={sort.k === "name"} className="text-left">Instrument</Th>
                <Th onClick={() => setSortKey("price")} active={sort.k === "price"} className="text-right">Price</Th>
                <Th onClick={() => setSortKey("change")} active={sort.k === "change"} className="text-right">24h</Th>
                <th className="px-3 py-3 text-right font-normal">24h range</th>
                <Th onClick={() => setSortKey("volume")} active={sort.k === "volume"} className="text-right">Volume</Th>
                <th className="px-3 py-3 text-left font-normal">7d</th>
                <th className="px-4 py-3 text-right font-normal">Trade</th>
              </tr>
            </thead>
            <tbody>
              {list.map((i) => {
                const qq = quotes[i.id];
                const ch = changePct(qq);
                return (
                  <tr key={i.id} onClick={() => nav(`/app/markets/${encodeURIComponent(i.id)}`)} className="cursor-pointer border-t border-border/60 hover:bg-surface-2/50">
                    <td className="px-4">
                      <button onClick={(e) => { e.stopPropagation(); toggleWatch(i.id); }} aria-label="Watch" className="text-muted-foreground hover:text-warning">
                        <Star className={cn("h-4 w-4", watchlist.includes(i.id) && "fill-warning text-warning")} />
                      </button>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        <AssetIcon inst={i} size={32} />
                        <div className="min-w-0">
                          <div className="font-medium">{i.symbol} <span className="ml-1 rounded bg-surface-3 px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">{ASSET_CLASS_LABEL[i.assetClass]}</span></div>
                          <div className="truncate text-xs text-muted-foreground">{i.name} · {i.exchange}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 text-right"><FlashPrice value={qq.price} decimals={i.decimals} /> <span className="text-xs text-muted-foreground">{i.quote}</span></td>
                    <td className="px-3 text-right"><ChangePill value={ch} /></td>
                    <td className="px-3">
                      <div className="ml-auto w-28">
                        <div className="relative h-1 rounded-full bg-surface-3">
                          <div className="absolute top-1/2 h-2.5 w-0.5 -translate-y-1/2 rounded bg-foreground" style={{ left: `${((qq.price - qq.low24) / (qq.high24 - qq.low24 || 1)) * 100}%` }} />
                        </div>
                        <div className="num mt-1 flex justify-between text-[10px] text-muted-foreground"><span>{fmtCompact(qq.low24)}</span><span>{fmtCompact(qq.high24)}</span></div>
                      </div>
                    </td>
                    <td className="num px-3 text-right text-muted-foreground">{fmtCompact(qq.volume24)}</td>
                    <td className="px-3"><Spark id={i.id} price={qq.price} vol={i.vol} /></td>
                    <td className="px-4 text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="success" className="h-7 px-2.5" onClick={(e) => { e.stopPropagation(); openTicket(i.id, "buy"); }}>Buy</Button>
                        <Button size="sm" variant="secondary" className="h-7 px-2.5" onClick={(e) => { e.stopPropagation(); openTicket(i.id, "sell"); }}>Sell</Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!list.length && (
                <tr><td colSpan={8} className="py-14 text-center text-muted-foreground">No instruments match your filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Instrument availability depends on your jurisdiction, investor classification and connected providers. Listing here is not a guarantee of tradability.
      </p>
    </div>
  );
}

function Th({ children, onClick, active, className }: { children: React.ReactNode; onClick: () => void; active: boolean; className?: string }) {
  return (
    <th className={cn("px-3 py-3 font-normal", className)}>
      <button onClick={onClick} className={cn("inline-flex items-center gap-1 hover:text-foreground", active && "text-foreground")}>
        {children} <ArrowDownUp className="h-3 w-3 opacity-60" />
      </button>
    </th>
  );
}

function Spark({ id, price, vol }: { id: string; price: number; vol: number }) {
  const live = useSparkline(INSTRUMENT_MAP[id], "4H", 42);
  const sim = useMemo(() => generateSeries(id + "7d", price, vol * 0.5, 28, 21_600_000).map((x) => x.v), [id, Math.round(price * 1000)]);
  return <Sparkline data={live ?? sim} width={96} height={30} dot={false} />;
}

function MoverCard({ title, icon, items }: { title: string; icon: React.ReactNode; items: { i: (typeof INSTRUMENTS)[number]; ch: number }[] }) {
  return (
    <TiltCard className="rounded-xl" intensity={5}>
      <div className="panel h-full p-4">
        <div className="mb-3 flex items-center gap-2 text-[13px] font-medium">{icon}{title}</div>
        <div className="space-y-2.5">
          {items.map(({ i, ch }) => (
            <Link key={i.id} to={`/app/markets/${encodeURIComponent(i.id)}`} className="flex items-center gap-2.5 text-[13px] hover:opacity-80">
              <AssetIcon inst={i} size={24} />
              <span className="font-medium">{i.symbol}</span>
              <span className="truncate text-xs text-muted-foreground">{i.name}</span>
              <ChangeText value={ch} className="ml-auto text-xs" />
            </Link>
          ))}
        </div>
      </div>
    </TiltCard>
  );
}
