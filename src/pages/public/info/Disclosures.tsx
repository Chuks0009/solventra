import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Ban, Database, TrendingDown, Scale, Bitcoin, Globe2 } from "lucide-react";
import { PageHero } from "./shared";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "no-advice", icon: Ban, title: "No investment advice", body: ["Solventra does not provide personal investment, tax or legal advice.", "Nothing on this website is a recommendation to buy or sell any financial instrument. Decide whether a product suits you, and seek independent advice if unsure."] },
  { id: "prices-execution", icon: Database, title: "Prices and execution", body: ["Crypto and gold prices are live market prices from public exchange data. Prices for stocks, ETFs, forex, futures and bonds are indicative only, and those markets are not yet open for trading.", "Market orders execute at the live price when you confirm, which can differ from the price shown when you previewed the order."] },
  { id: "investment-risk", icon: TrendingDown, title: "Investment risk", body: ["Investments can fall as well as rise. You may get back less than you invest.", "Past performance, backtests and target returns are not reliable indicators of future results."] },
  { id: "leverage-risk", icon: Scale, title: "Leverage risk", body: ["Forex, futures and options are leveraged and can result in losses exceeding deposits.", "Access to leveraged products would require an appropriateness assessment and eligible investor classification."] },
  { id: "crypto-risk", icon: Bitcoin, title: "Crypto-asset risk", body: ["Crypto-assets are highly volatile, may be unregulated, and are not covered by compensation schemes.", "Staking involves lock-up, slashing and counterparty risk. We will never ask for your seed phrase."] },
  { id: "jurisdiction", icon: Globe2, title: "Jurisdiction", body: ["Product availability will depend on residence, legal entity and investor classification.", "Some products described on this website may not be available in your country."] },
];

export default function Disclosures() {
  const [active, setActive] = useState(SECTIONS[0].id);
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: "-30% 0px -60% 0px" });
    SECTIONS.forEach((s) => { const el = document.getElementById(s.id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);
  return (
    <>
      <PageHero
        eyebrow={<>Regulatory <span className="text-primary">disclosures</span></>}
        title="Important information."
        body="Please read these risks before you deposit, trade or invest."
      />
      <section className="container max-w-6xl pb-28">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-14 flex items-start gap-4 rounded-3xl border border-warning/30 bg-warning/10 p-6">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-warning" />
          <div><div className="font-medium text-warning">Your capital is at risk</div><p className="mt-1 text-sm text-foreground/80">Deposit only through the official Deposit button in your account. Solventra will never ask you to send money to a personal bank account or crypto address, and never asks for your password.</p></div>
        </motion.div>
        <div className="grid gap-14 lg:grid-cols-[240px_1fr]">
          <nav className="hidden lg:block">
            <div className="sticky top-28 space-y-1 border-l border-border">
              {SECTIONS.map((s, i) => (
                <a key={s.id} href={`#${s.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className={cn("-ml-px block border-l-2 py-1.5 pl-4 text-[13px] transition", active === s.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
                  <span className="mr-2 font-mono text-[11px]">{String(i + 1).padStart(2, "0")}</span>{s.title}
                </a>
              ))}
            </div>
          </nav>
          <article className="space-y-16">
            {SECTIONS.map((s, i) => (
              <motion.section key={s.id} id={s.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="scroll-mt-28">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full border border-border bg-surface-2"><s.icon className="h-4 w-4 text-primary" /></span>
                  <span className="font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <h2 className="mt-4 text-2xl font-semibold tracking-tight md:text-3xl">{s.title}</h2>
                <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-muted-foreground">{s.body.map((p) => <p key={p}>{p}</p>)}</div>
              </motion.section>
            ))}
            <p className="border-t border-border pt-8 text-[12px] text-muted-foreground">Last updated {new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" })}. Production disclosures will be issued per legal entity and jurisdiction.</p>
          </article>
        </div>
      </section>
    </>
  );
}
