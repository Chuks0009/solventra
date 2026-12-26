import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Clock, ShieldAlert, Wallet } from "lucide-react";
import { RiskMeter } from "@/components/common";
import { Button } from "@/components/ui/button";
import { INVEST_CATEGORIES, CATEGORY_MAP } from "@/data/investCategories";
import { useAccount, type InvestmentProduct } from "@/store/account";
import { fmtMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export function termLabel(p: InvestmentProduct) {
  if (p.pricing === "live") return "Open-ended";
  if (p.pricing === "nav") return "Open-ended";
  return p.termDays ? `${p.termDays} days` : "Open-ended";
}

export function ProductCard({ p, onInvest }: { p: InvestmentProduct; onInvest: (p: InvestmentProduct) => void }) {
  const cat = CATEGORY_MAP[p.category];
  const Icon = cat?.icon ?? Wallet;
  return (
    <div className="panel relative flex h-full flex-col overflow-hidden p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary-soft"><Icon className="h-5 w-5 text-primary" /></div>
        {p.active ? (
          <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-medium text-success">Open</span>
        ) : (
          <span className="rounded-full bg-surface-3 px-2 py-0.5 text-[11px] text-muted-foreground">Opening soon</span>
        )}
      </div>
      <div className="mt-4 text-[11px] uppercase tracking-wider text-muted-foreground">{cat?.label ?? p.category}</div>
      <div className="mt-1 text-[16px] font-semibold">{p.name}</div>
      <p className="mt-1.5 text-[13px] text-muted-foreground">{p.summary}</p>
      <div className="mt-4 grid grid-cols-2 gap-3 text-[12px]">
        <div><div className="text-muted-foreground">Return</div><div className="font-medium text-success">{p.yieldLabel}</div></div>
        <div><div className="text-muted-foreground">Minimum</div><div className="num font-medium">{fmtMoney(p.minAmount, p.currency, { decimals: 0 })}</div></div>
        <div><div className="text-muted-foreground">Term</div><div className="font-medium">{termLabel(p)}</div></div>
        <div><div className="text-muted-foreground">Risk</div><div className="mt-1"><RiskMeter level={p.risk} /></div></div>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[12px] text-muted-foreground"><Clock className="h-3.5 w-3.5" /> {p.liquidity}</div>
      <Button className="mt-5 w-full" disabled={!p.active} onClick={() => onInvest(p)} style={{ marginTop: "auto" }}>
        {p.active ? <>Invest now <ArrowRight /></> : "Opening soon"}
      </Button>
    </div>
  );
}

export default function InvestCategoryPage() {
  const { category } = useParams();
  const nav = useNavigate();
  const user = useAccount((s) => s.user);
  const products = useAccount((s) => s.products);
  const cat = category ? CATEGORY_MAP[category] : undefined;
  const list = products.filter((p) => !cat || p.category === cat.slug).sort((a, b) => Number(b.active) - Number(a.active) || a.sort - b.sort);

  const invest = (p: InvestmentProduct) => {
    const target = `/app/invest?product=${encodeURIComponent(p.id)}`;
    if (user) nav(target);
    else nav("/register", { state: { from: target } });
  };

  return (
    <div className="pb-20 pt-[72px]">
      <section className="relative overflow-hidden border-b border-border/60">
        {cat && <img src={cat.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background" />
        <div className="container relative py-16 md:py-20">
          <div className="text-[12px] uppercase tracking-wider text-primary">Invest</div>
          <h1 className="mt-2 max-w-2xl text-[32px] leading-tight md:text-[44px]">{cat ? cat.label : "Every way to grow your money"}</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">{cat ? cat.description : "Gold, mutual funds, treasury bills, bonds, fixed deposits, real estate, agriculture and more, all in one account."}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/invest" className={cn("rounded-full border px-3 py-1.5 text-[13px]", !cat ? "border-primary bg-primary-soft text-foreground" : "border-border text-muted-foreground hover:text-foreground")}>All</Link>
            {INVEST_CATEGORIES.map((c) => (
              <Link key={c.slug} to={`/invest/${c.slug}`} className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px]", cat?.slug === c.slug ? "border-primary bg-primary-soft text-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
                <c.icon className="h-3.5 w-3.5" /> {c.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container mt-10">
        {cat?.tradeLink ? (
          <div className="panel flex flex-wrap items-center gap-4 p-6">
            <cat.icon className="h-8 w-8 text-primary" />
            <div className="flex-1">
              <div className="text-lg font-semibold">Trade crypto at live prices</div>
              <p className="text-sm text-muted-foreground">Buy and sell Bitcoin, Ethereum, Solana and 25+ other coins. Everything is priced and settled in US dollars.</p>
            </div>
            <Button size="lg" onClick={() => (user ? nav(cat.tradeLink!) : nav("/register", { state: { from: cat.tradeLink } }))}>Start trading <ArrowRight /></Button>
          </div>
        ) : list.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((p, i) => (
              <motion.div key={p.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <ProductCard p={p} onInvest={invest} />
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="panel p-10 text-center text-muted-foreground">Products in this category are coming soon.</div>
        )}
        <div className="mt-8 flex gap-2 rounded-xl border border-warning/25 bg-warning-soft p-4 text-xs text-warning">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          Capital is at risk. Target returns are not guaranteed, and fixed-term products may not let you withdraw before maturity. Read each product's terms before investing.
        </div>
      </section>
    </div>
  );
}
