import { motion } from "framer-motion";
import {
  LineChart, PieChart, Wallet, Send, FileBarChart, Gem, Layout, Scale, BookCheck, Plug, Building2, Landmark, ShieldCheck, Banknote,
} from "lucide-react";
import { Logo } from "@/components/common";
import { fadeUp, SectionHead, HubDiagram, Photo, Chip, StatsBand } from "@/components/visuals";
import { WorldMap } from "@/components/visuals/WorldMap";
import { PageHero, HeroCtas, CtaBand } from "./shared";
import { cn } from "@/lib/utils";

/* Architecture layers, top (what you see) to bottom (who we connect to) */
const LAYERS = [
  { icon: Layout, name: "Experience layer", body: "One identity, one navigation system across trading, investing, wallets, payments and reporting.", color: "from-violet-400/80 to-violet-600/60" },
  { icon: Scale, name: "Compliance rules engine", body: "Decides products, custody and disclosures per jurisdiction, legal entity and investor type.", color: "from-fuchsia-400/70 to-violet-600/50" },
  { icon: BookCheck, name: "Double-entry ledger", body: "Immutable, idempotent accounting. Every balance is derived, never edited.", color: "from-sky-400/70 to-indigo-600/50" },
  { icon: Plug, name: "Provider abstraction", body: "Every integration sits behind an interface, so NEXORA is never locked to one vendor.", color: "from-teal-400/70 to-sky-600/50" },
  { icon: Building2, name: "Licensed partners", body: "Brokers, custodians, banks, card issuers and liquidity venues, selected per market.", color: "from-emerald-400/70 to-teal-600/50" },
];

const SPECTRUM = [
  { who: "First-time investor", gets: "Fractional shares, managed portfolios, guided onboarding" },
  { who: "Active trader", gets: "Pro terminal, advanced orders, alerts and watchlists" },
  { who: "Professional", gets: "Leverage, derivatives and options after assessment" },
  { who: "Institution", gets: "Multi-user approvals, custody, API and treasury" },
  { who: "Private wealth", gets: "Alternatives, private markets and dedicated coverage" },
];

export default function About() {
  return (
    <>
      <PageHero
        eyebrow={<>About <span className="text-primary">NEXORA</span></>}
        title={<>A global financial<br /><span className="text-gradient">ecosystem.</span></>}
        body="NEXORA brings traditional markets, digital assets, alternative investments and wealth management into one unified platform — designed to expand across jurisdictions, asset classes and providers."
        visual={
          <div className="relative">
            <Photo src="/images/earth.jpg" alt="Earth at night showing city lights" className="aspect-[4/3.4]" />
            <Chip className="-left-4 top-8" delay={0.5}><div className="text-[11px] text-muted-foreground">Asset classes</div><div className="text-2xl font-semibold">7</div></Chip>
            <Chip className="-right-4 bottom-24" delay={0.7}><div className="text-[11px] text-muted-foreground">Designed for</div><div className="font-medium">Lagos · London · Dubai</div></Chip>
            <Chip className="bottom-6 left-8" delay={0.9}><div className="flex items-center gap-2 text-[13px]"><span className="h-2 w-2 rounded-full bg-success" /> One account, every market</div></Chip>
          </div>
        }
      >
        <HeroCtas secondary={{ to: "/contact", label: "Talk to us" }} />
      </PageHero>

      {/* Ecosystem hub */}
      <section className="container grid items-center gap-16 py-24 lg:grid-cols-[0.9fr_1.1fr]">
        <SectionHead
          align="left"
          eyebrow={<>One account, <span className="text-primary">every market</span></>}
          title="Everything connects to a single core."
          body="Trading, investing, wallets, payments, reporting and wealth all share one identity, one ledger and one portfolio, so nothing you own ever lives in a silo."
        />
        <HubDiagram
          center={
            <div className="relative grid h-32 w-32 place-items-center rounded-[28px] border border-white/10 bg-gradient-to-br from-surface-3 to-background shadow-[0_0_80px_hsl(var(--primary)/0.45)]">
              <Logo compact />
            </div>
          }
          nodes={[
            { icon: LineChart, label: "Trading", sub: "7 asset classes" },
            { icon: PieChart, label: "Investing", sub: "Products & portfolios" },
            { icon: Wallet, label: "Wallets", sub: "10 networks" },
            { icon: Send, label: "Payments", sub: "14 currencies" },
            { icon: FileBarChart, label: "Reporting", sub: "Statements & tax" },
            { icon: Gem, label: "Wealth", sub: "Private markets" },
          ]}
        />
      </section>

      {/* Architecture stack */}
      <section className="relative border-y border-border/60 bg-surface/30 py-28">
        <div className="container">
          <SectionHead
            eyebrow={<>Under <span className="text-primary">the hood</span></>}
            title="Five layers. One trustworthy platform."
            body="Compliance by design, a financial-grade ledger and a provider-agnostic core: the architecture is the product."
          />
          <div className="mx-auto mt-20 grid max-w-5xl items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
            {/* isometric plates */}
            <div className="relative mx-auto h-[420px] w-full max-w-[420px]" style={{ perspective: 1200 }}>
              {LAYERS.map((l, i) => (
                <motion.div
                  key={l.name}
                  initial={{ opacity: 0, y: -40 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.12, duration: 0.7 }}
                  className="absolute left-1/2 h-[220px] w-[220px]"
                  style={{ top: i * 62 - 20, marginLeft: -110, zIndex: 10 - i }}
                >
                  <div className={cn("grid h-full w-full place-items-center rounded-3xl border border-white/20 bg-gradient-to-br shadow-[0_30px_40px_-10px_rgba(0,0,0,0.7)] backdrop-blur", l.color)} style={{ transform: "rotateX(60deg) rotateZ(-45deg)" }}>
                    <l.icon className="h-10 w-10 text-white/90" style={{ transform: "rotateZ(45deg)" }} />
                  </div>
                </motion.div>
              ))}
            </div>
            <ol className="space-y-6">
              {LAYERS.map((l, i) => (
                <motion.li key={l.name} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.08 }} className="flex gap-4">
                  <span className="font-mono text-xs text-primary">0{i + 1}</span>
                  <div className="flex-1 border-b border-border/60 pb-5">
                    <div className="flex items-center gap-2 text-[17px] font-medium"><l.icon className="h-4 w-4 text-muted-foreground" />{l.name}</div>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{l.body}</p>
                  </div>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Investor spectrum */}
      <section className="container py-28">
        <SectionHead
          eyebrow={<>Built for <span className="text-primary">every investor</span></>}
          title="One platform that grows with you."
          body="Access unlocks as your classification, experience and needs change — always behind the right checks."
        />
        <div className="relative mx-auto mt-20 max-w-6xl">
          <div className="absolute left-0 right-0 top-[22px] h-1.5 rounded-full bg-gradient-to-r from-success via-primary to-fuchsia-500 opacity-80" />
          <div className="grid gap-10 md:grid-cols-5 md:gap-4">
            {SPECTRUM.map((s, i) => (
              <motion.div key={s.who} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.1 }} className="relative pt-14 text-center md:text-left">
                <div className="absolute left-1/2 top-2.5 h-6 w-6 -translate-x-1/2 rounded-full border-4 border-background bg-foreground shadow-[0_0_20px_hsl(var(--primary)/0.8)] md:left-0 md:translate-x-0" />
                <div className="font-mono text-[10px] text-muted-foreground">LEVEL {i + 1}</div>
                <div className="mt-1 text-[17px] font-medium">{s.who}</div>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{s.gets}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Global ambition */}
      <section className="container grid items-center gap-14 pb-12 lg:grid-cols-[1.3fr_0.7fr]">
        <motion.div {...fadeUp}>
          <WorldMap
            arcs
            pins={[
              { lon: 3.4, lat: 6.5, label: "Lagos", sub: "Planned hub", tone: "success" },
              { lon: -0.1, lat: 51.5, label: "London", sub: "Planned hub" },
              { lon: 55.3, lat: 25.2, label: "Dubai", sub: "Planned hub" },
              { lon: -74, lat: 40.7, label: "New York", sub: "Market access" },
              { lon: 103.8, lat: 1.35, label: "Singapore", sub: "Market access" },
            ]}
          />
        </motion.div>
        <div>
          <SectionHead
            align="left"
            eyebrow={<>Global <span className="text-primary">ambition</span></>}
            title="Ready for new jurisdictions."
            body="A multi-entity architecture built to add jurisdictions, currencies and banking partners without rebuilding the platform."
          />
          <motion.div {...fadeUp} className="mt-8 grid grid-cols-3 gap-4 text-sm">
            {[[Landmark, "Multi-entity"], [Banknote, "14 currencies"], [ShieldCheck, "Local rules"]].map(([I, t]) => {
              const Icon = I as typeof Landmark;
              return <div key={t as string} className="flex flex-col items-start gap-2"><Icon className="h-5 w-5 text-primary" /><span className="text-muted-foreground">{t as string}</span></div>;
            })}
          </motion.div>
        </div>
      </section>

      <section className="container py-16">
        <Photo src="/images/team.jpg" alt="A team collaborating around a table" className="aspect-[21/9]">
          <div className="absolute bottom-0 left-0 max-w-xl p-8 md:p-12">
            <div className="label-xs text-primary">Our principle</div>
            <p className="mt-3 text-2xl font-medium leading-snug md:text-3xl">"Never claim what isn't true. Show every fee, every risk and every counterparty, before the client commits."</p>
          </div>
        </Photo>
      </section>

      <StatsBand items={[{ value: "7", label: "Asset classes" }, { value: "5", label: "Investor types" }, { value: "14", label: "Currencies" }, { value: "1", label: "Account" }]} />
      <CtaBand title="Join the ecosystem." body="Open an account in minutes, or explore the full demo first." secondary={{ to: "/login", label: "Explore the demo" }} />
    </>
  );
}
