import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, User, Briefcase, Building, ShieldCheck, Vault, FileText } from "lucide-react";
import { RiskMeter } from "@/components/common";
import { Button } from "@/components/ui/button";
import { fadeUp, SectionHead, Chip } from "@/components/visuals";
import { PRODUCTS, PRODUCT_IMAGES, type Product } from "@/data/products";
import { fmtMoney } from "@/lib/format";
import { PageHero, HeroCtas, CtaBand } from "./shared";
import { cn } from "@/lib/utils";

const P = Object.fromEntries(PRODUCTS.map((p) => [p.id, p])) as Record<string, Product>;
const img = (id: string) => PRODUCT_IMAGES[id];

/** How quickly you can get your money back: 0 = daily, 6 = illiquid */
const LIQ: Record<string, number> = { "balanced-portfolio": 0.4, "global-reit": 0.9, "allocated-gold": 1.4, "tbill-ladder": 2.1, "cap-protected": 3, "farmland-fund": 4, "solar-yield": 4.9, "lekki-residential": 5.4, "growth-vc": 6 };

const CHAPTERS = [
  { key: "real", title: "Real assets", body: "Tangible things with intrinsic value: bullion in a vault, homes, farmland and power plants.", ids: ["allocated-gold", "lekki-residential", "farmland-fund", "solar-yield"] },
  { key: "income", title: "Income & protection", body: "Predictable cash flows and defined outcomes, from government bills to capital-protected notes.", ids: ["tbill-ladder", "global-reit", "cap-protected"] },
  { key: "growth", title: "Growth & managed", body: "Long-horizon capital growth through private markets or a professionally managed mix.", ids: ["growth-vc", "balanced-portfolio"] },
];

function RiskLiquidityMap() {
  const [hover, setHover] = useState<string>("allocated-gold");
  const h = P[hover];
  return (
    <div className="grid items-stretch gap-8 lg:grid-cols-[1.4fr_0.6fr]">
      <div className="panel relative rounded-3xl p-6 pb-14 pl-14 pt-12">
        <div className="relative aspect-[16/10]">
          {/* grid */}
          {[1, 2, 3, 4, 5].map((r) => <div key={r} className="absolute inset-x-0 border-t border-dashed border-border/60" style={{ bottom: `${((r - 0.5) / 5) * 100}%` }}><span className="absolute -left-10 -top-2 text-[10px] text-muted-foreground">Risk {r}</span></div>)}
          <div className="absolute inset-0 rounded-xl bg-[linear-gradient(45deg,hsl(var(--success)/0.08),transparent_50%,hsl(var(--danger)/0.08))]" />
          {PRODUCTS.map((p, i) => (
            <motion.button
              key={p.id}
              initial={{ opacity: 0, scale: 0 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 + i * 0.07, type: "spring", stiffness: 220, damping: 16 }}
              onMouseEnter={() => setHover(p.id)}
              onFocus={() => setHover(p.id)}
              onClick={() => setHover(p.id)}
              className="absolute -translate-x-1/2 translate-y-1/2"
              style={{ left: `${(LIQ[p.id] / 6.4) * 100 + 3}%`, bottom: `${((p.risk - 0.5) / 5) * 100}%` }}
              aria-label={p.name}
            >
              <span className={cn("block overflow-hidden rounded-full border-2 transition-all", hover === p.id ? "h-16 w-16 border-primary shadow-[0_0_30px_hsl(var(--primary)/0.7)]" : "h-11 w-11 border-white/20")}>
                <img src={img(p.id)} alt="" className="h-full w-full object-cover" />
              </span>
            </motion.button>
          ))}
        </div>
        <div className="absolute bottom-5 left-14 right-6 flex justify-between text-[11px] text-muted-foreground"><span>← Daily liquidity</span><span>Locked / illiquid →</span></div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={h.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="panel overflow-hidden rounded-3xl">
          <div className="relative aspect-[16/10]"><img src={img(h.id)} alt={h.name} className="h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" /></div>
          <div className="p-5">
            <div className="label-xs text-primary">{h.category}</div>
            <div className="mt-1 text-lg font-semibold">{h.name}</div>
            <div className="mt-3 text-2xl font-semibold text-success">{h.yieldLabel}</div>
            <div className="text-[11px] text-muted-foreground">{h.yieldType}</div>
            <div className="mt-4 flex items-center justify-between text-[13px]"><span className="text-muted-foreground">Liquidity</span><span>{h.liquidity}</span></div>
            <div className="mt-2 flex items-center justify-between text-[13px]"><span className="text-muted-foreground">Risk</span><RiskMeter level={h.risk} /></div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function FeatureProduct({ p, reverse }: { p: Product; reverse?: boolean }) {
  return (
    <motion.div {...fadeUp} className="grid items-center gap-10 lg:grid-cols-2">
      <div className={cn("relative", reverse && "lg:order-2")}>
        <div className="relative aspect-[5/4] overflow-hidden rounded-[28px] border border-border/60">
          <motion.img src={img(p.id)} alt={p.name} className="h-full w-full object-cover" initial={{ scale: 1.15 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ duration: 1.4 }} />
          <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
        </div>
        <Chip className={cn("bottom-6", reverse ? "-right-4" : "-left-4")} delay={0.4}>
          <div className="text-[11px] text-muted-foreground">{p.yieldType}</div>
          <div className="text-xl font-semibold text-success">{p.yieldLabel}</div>
        </Chip>
      </div>
      <div className={cn(reverse && "lg:order-1")}>
        <div className="label-xs text-primary">{p.category}</div>
        <h3 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">{p.name}</h3>
        <p className="mt-4 leading-relaxed text-muted-foreground">{p.summary}</p>
        <dl className="mt-8 grid grid-cols-2 gap-x-8 border-t border-border/60">
          {[["Minimum", fmtMoney(p.minInvestment, p.currency, { decimals: 0 })], ["Term", p.term], ["Liquidity", p.liquidity], ["Custody", p.custody]].map(([k, v]) => (
            <div key={k} className="border-b border-border/60 py-3"><dt className="text-[11px] text-muted-foreground">{k}</dt><dd className="mt-0.5 text-[14px]">{v}</dd></div>
          ))}
        </dl>
        <div className="mt-5 flex items-center gap-3 text-[13px] text-muted-foreground">Risk <RiskMeter level={p.risk} /></div>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground">{p.documents.map((d) => <span key={d} className="flex items-center gap-1 rounded-full border border-border px-2.5 py-1"><FileText className="h-3 w-3" />{d}</span>)}</div>
        <Button className="mt-8" asChild><Link to="/login">View offering <ArrowRight /></Link></Button>
      </div>
    </motion.div>
  );
}

function PhotoCard({ p, i, wide }: { p: Product; i: number; wide?: boolean }) {
  return (
    <motion.div {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.08 }}>
      <Link to="/login" className={cn("group relative block overflow-hidden", wide ? "aspect-[4/5] md:aspect-[21/8]" : "aspect-[4/5]", " rounded-[26px] border border-border/60")}>
        <img src={img(p.id)} alt={p.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
        <span className="glass absolute left-4 top-4 rounded-full px-2.5 py-1 text-[11px]">{p.category}</span>
        <div className="absolute inset-x-0 bottom-0 p-5">
          <div className="text-lg font-semibold leading-snug">{p.name}</div>
          <div className="mt-2 flex items-end justify-between">
            <div><div className="text-xl font-semibold text-success">{p.yieldLabel}</div><div className="text-[11px] text-muted-foreground">{p.yieldType} · {p.liquidity}</div></div>
            <span className="grid h-10 w-10 place-items-center rounded-full bg-foreground text-background transition-transform group-hover:-rotate-45"><ArrowRight className="h-4 w-4" /></span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function OwnershipDiagram() {
  return (
    <div className="relative mx-auto max-w-4xl">
      <svg viewBox="0 0 800 300" className="absolute inset-0 hidden h-full w-full md:block" preserveAspectRatio="none">
        {[["130", "150", "400", "150"], ["400", "150", "670", "150"], ["400", "150", "400", "40"], ["400", "150", "400", "262"]].map(([a, b, c, d], i) => (
          <g key={i}>
            <line x1={a} y1={b} x2={c} y2={d} stroke="hsl(var(--border))" strokeWidth="1.5" />
            <line x1={a} y1={b} x2={c} y2={d} stroke="hsl(var(--primary))" strokeWidth="2" strokeDasharray="4 10" className="animate-dash" />
          </g>
        ))}
      </svg>
      <div className="relative grid gap-8 md:h-[300px] md:grid-cols-3 md:grid-rows-3 md:gap-0">
        {[
          { icon: User, t: "You", s: "Units / notes held in your name", pos: "md:col-start-1 md:row-start-2" },
          { icon: Briefcase, t: "Fund or SPV", s: "Ring-fenced legal vehicle", pos: "md:col-start-2 md:row-start-2", hl: true },
          { icon: Building, t: "Underlying asset", s: "Bullion · property · solar plant", pos: "md:col-start-3 md:row-start-2" },
          { icon: ShieldCheck, t: "Trustee", s: "Independent oversight", pos: "md:col-start-2 md:row-start-1" },
          { icon: Vault, t: "Custodian", s: "Holds title & assets", pos: "md:col-start-2 md:row-start-3" },
        ].map((n, i) => (
          <motion.div key={n.t} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.1 }} className={cn("flex items-center justify-center", n.pos)}>
            <div className={cn("glass flex items-center gap-3 rounded-2xl px-4 py-3 shadow-xl", n.hl && "border-primary/50 shadow-[0_0_40px_hsl(var(--primary)/0.35)]")}>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-primary/40 to-success/20"><n.icon className="h-5 w-5" /></span>
              <div><div className="text-sm font-medium">{n.t}</div><div className="text-[11px] text-muted-foreground">{n.s}</div></div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export default function Products() {
  return (
    <>
      <PageHero
        eyebrow={<>Investment <span className="text-primary">products</span></>}
        title={<>Beyond trading:<br /><span className="text-gradient">build long-term wealth.</span></>}
        body="Precious metals, fixed income, real estate, renewable energy, agriculture, private markets and managed portfolios — each with clear ownership, liquidity and risk disclosure."
        visual={
          <div className="relative h-[480px]">
            <motion.img initial={{ rotate: -10, opacity: 0 }} animate={{ rotate: -7, opacity: 1 }} transition={{ delay: 0.3 }} src={img("solar-yield")} alt="Solar farm" className="absolute left-0 top-10 h-64 w-52 rounded-3xl border border-white/10 object-cover shadow-2xl" />
            <motion.img initial={{ rotate: 10, opacity: 0 }} animate={{ rotate: 6, opacity: 1 }} transition={{ delay: 0.45 }} src={img("lekki-residential")} alt="Modern residential home" className="absolute right-0 top-0 h-60 w-56 rounded-3xl border border-white/10 object-cover shadow-2xl" />
            <motion.img initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 }} src={img("allocated-gold")} alt="Gold bars" className="absolute bottom-0 left-1/2 h-72 w-64 -translate-x-1/2 rounded-3xl border border-white/10 object-cover shadow-[0_40px_80px_-20px_rgba(0,0,0,0.9)]" />
            <Chip className="left-[30%] top-[38%] z-10" delay={0.9}><div className="text-[11px] text-muted-foreground">Products in demo</div><div className="text-2xl font-semibold">9</div></Chip>
          </div>
        }
      >
        <HeroCtas secondary={{ to: "/login", label: "Browse offerings" }} />
      </PageHero>

      {/* Risk vs liquidity */}
      <section className="container py-24">
        <SectionHead eyebrow={<>Compare <span className="text-primary">at a glance</span></>} title="Every product, mapped by risk and liquidity." body="Hover any product to see its yield basis, liquidity and risk. Further right means your money is tied up for longer; higher means more risk." />
        <motion.div {...fadeUp} className="mt-14"><RiskLiquidityMap /></motion.div>
      </section>

      {/* Chapters */}
      {CHAPTERS.map((c, ci) => {
        const [first, ...rest] = c.ids.map((id) => P[id]);
        return (
          <section key={c.key} className={cn("py-24", ci % 2 === 1 && "border-y border-border/60 bg-surface/30")}>
            <div className="container">
              <motion.div {...fadeUp} className="mb-14 flex flex-wrap items-end justify-between gap-6">
                <div className="max-w-xl">
                  <div className="font-mono text-xs text-primary">CHAPTER 0{ci + 1}</div>
                  <h2 className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">{c.title}</h2>
                  <p className="mt-3 text-muted-foreground">{c.body}</p>
                </div>
                <div className="text-sm text-muted-foreground">{c.ids.length} products</div>
              </motion.div>
              <FeatureProduct p={first} reverse={ci % 2 === 1} />
              {rest.length > 0 && (
                <div className={cn("mt-16 grid gap-5", rest.length === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : rest.length === 2 ? "sm:grid-cols-2" : "")}>
                  {rest.map((p, i) => <PhotoCard key={p.id} p={p} i={i} wide={rest.length === 1} />)}
                </div>
              )}
            </div>
          </section>
        );
      })}

      {/* Ownership structure */}
      <section className="container py-24">
        <SectionHead eyebrow={<>Clear <span className="text-primary">ownership</span></>} title="Know exactly what you own." body="Every product discloses its legal structure, counterparty and custodian, so you can trace your investment all the way to the underlying asset." />
        <div className="mt-16"><OwnershipDiagram /></div>
        <p className="mt-10 text-center text-[12px] text-muted-foreground">All figures are illustrative. Target returns are not guaranteed. Capital is at risk.</p>
      </section>

      <CtaBand title="Start building wealth beyond the markets." body="Explore every offering, document and risk disclosure in the demo." secondary={{ to: "/login", label: "Explore offerings" }} />
    </>
  );
}
