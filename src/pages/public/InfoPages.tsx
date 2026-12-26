import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Mail, MapPin, Phone, ArrowUpRight, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AssetIcon, ChangePill, FlashPrice, FeedBadge, Segmented } from "@/components/common";
import { INSTRUMENTS, ASSET_CLASS_LABEL, type AssetClass } from "@/data/instruments";
import { useMarket, changePct } from "@/store/market";
import { useState } from "react";
import { WorldMap } from "@/components/visuals/WorldMap";
import { fadeUp } from "@/components/visuals";
import { PageHero } from "./info/shared";
import About from "./info/About";
import Trading from "./info/Trading";
import Crypto from "./info/Crypto";
import Securities from "./info/Securities";
import Products from "./info/Products";
import Institutional from "./info/Institutional";
import SecurityPage from "./info/SecurityPage";
import Fees from "./info/Fees";
import Disclosures from "./info/Disclosures";
import { SUPPORT_EMAIL } from "@/config";

const PAGES: Record<string, () => JSX.Element> = {
  "/about": About,
  "/trading": Trading,
  "/crypto": Crypto,
  "/securities": Securities,
  "/products": Products,
  "/institutional": Institutional,
  "/security": SecurityPage,
  "/fees": Fees,
  "/disclosures": Disclosures,
};

export function InfoPage() {
  const { pathname } = useLocation();
  const Page = PAGES[pathname] ?? About;
  return <Page />;
}

export function PublicMarkets() {
  const quotes = useMarket((s) => s.quotes);
  const [cls, setCls] = useState<AssetClass>("crypto");
  const list = INSTRUMENTS.filter((i) => i.assetClass === cls);
  const heat = [...list].sort((a, b) => b.price * (b.vol || 0.01) - a.price * (a.vol || 0.01)).slice(0, 13);
  return (
    <>
      <PageHero eyebrow={<>Markets <span className="text-primary">overview</span></>} title="Every market. One view." body="Explore instruments across seven asset classes. Sign in to trade, set alerts and build watchlists.">
        <div className="mt-8 flex justify-center"><FeedBadge /></div>
      </PageHero>
      <section className="container pb-24">
        <div className="mb-8 flex justify-center overflow-x-auto">
          <Segmented value={cls} onChange={setCls} options={(Object.keys(ASSET_CLASS_LABEL) as AssetClass[]).map((c) => ({ value: c, label: ASSET_CLASS_LABEL[c] }))} />
        </div>
        {/* Heatmap */}
        <motion.div {...fadeUp} className="mx-auto mb-10 grid max-w-5xl auto-rows-[92px] grid-flow-dense grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
          {heat.map((i, k) => {
            const ch = changePct(quotes[i.id]);
            const a = Math.min(Math.abs(ch) / 0.04, 1) * 0.55 + 0.12;
            return (
              <Link
                key={i.id}
                to={`/app/markets/${encodeURIComponent(i.id)}`}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-xl p-3 transition hover:brightness-125 ${k === 0 ? "col-span-2 row-span-2" : k < 3 ? "row-span-2" : ""}`}
                style={{ background: ch >= 0 ? `hsl(var(--success) / ${a})` : `hsl(var(--danger) / ${a})` }}
              >
                <div className="flex items-center gap-2"><AssetIcon inst={i} size={k === 0 ? 34 : 22} /><span className={k === 0 ? "text-lg font-semibold" : "text-[13px] font-semibold"}>{i.symbol}</span></div>
                <div>
                  <div className={k === 0 ? "text-2xl font-semibold" : "text-sm font-semibold"}>{ch >= 0 ? "+" : ""}{(ch * 100).toFixed(2)}%</div>
                  {k < 3 && <div className="num text-xs text-foreground/70">{quotes[i.id].price.toLocaleString("en-US", { maximumFractionDigits: i.decimals })} {i.quote}</div>}
                </div>
              </Link>
            );
          })}
        </motion.div>
        <div className="panel mx-auto max-w-5xl overflow-x-auto">
          <table className="w-full min-w-[640px] text-[14px]">
            <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-5 py-3 font-normal">Instrument</th><th className="text-right font-normal">Price</th><th className="text-right font-normal">24h</th><th className="px-5 text-right font-normal" /></tr></thead>
            <tbody>
              {list.map((i) => (
                <tr key={i.id} className="border-t border-border/60">
                  <td className="px-5 py-3"><div className="flex items-center gap-3"><AssetIcon inst={i} size={32} /><div><div className="font-medium">{i.symbol}</div><div className="text-xs text-muted-foreground">{i.name}</div></div></div></td>
                  <td className="text-right"><FlashPrice value={quotes[i.id].price} decimals={i.decimals} /> <span className="text-xs text-muted-foreground">{i.quote}</span></td>
                  <td className="text-right"><ChangePill value={changePct(quotes[i.id])} /></td>
                  <td className="px-5 text-right"><Button size="sm" variant="secondary" asChild><Link to={`/app/trade?symbol=${encodeURIComponent(i.id)}`}>Trade</Link></Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

const OFFICES = [
  { lon: -74, lat: 40.7, label: "New York", sub: "Americas (planned)", tone: "success" as const, tz: "America/New_York" },
  { lon: -0.1, lat: 51.5, label: "London", sub: "Europe (planned)", tz: "Europe/London" },
  { lon: 55.3, lat: 25.2, label: "Dubai", sub: "Middle East (planned)", tz: "Asia/Dubai" },
];

export function Contact() {
  const [sent, setSent] = useState(false);
  const time = (tz: string) => new Date().toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
  return (
    <>
      <PageHero eyebrow={<>Get in <span className="text-primary">touch</span></>} title="Talk to us." body="Questions about Solventra, partnerships or institutional services." />
      <section className="container max-w-6xl">
        <motion.div {...fadeUp}><WorldMap pins={OFFICES} arcs /></motion.div>
        <div className="mt-10 grid gap-8 border-y border-border/60 py-8 sm:grid-cols-3">
          {OFFICES.map((o) => (
            <div key={o.label} className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 text-primary" />
              <div><div className="font-medium">{o.label}</div><div className="text-[12px] text-muted-foreground">{o.sub}</div><div className="mt-1 flex items-center gap-1 font-mono text-[12px] text-muted-foreground"><Clock className="h-3 w-3" />{time(o.tz)} local</div></div>
            </div>
          ))}
        </div>
      </section>
      <section className="container grid max-w-6xl items-start gap-14 py-20 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Let's start a conversation.</h2>
          <p className="mt-4 text-muted-foreground">Tell us what you're building or investing in. Our team typically replies within one business day.</p>
          <div className="mt-10 space-y-6">
            {[[Mail, "Email", SUPPORT_EMAIL]].map(([I, k, v]) => {
              const Icon = I as typeof Mail;
              return (
                <div key={k as string} className="group flex items-center gap-4 border-b border-border/60 pb-5">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-surface-2"><Icon className="h-4 w-4 text-primary" /></span>
                  <div><div className="text-[12px] text-muted-foreground">{k as string}</div><div className="font-medium">{v as string}</div></div>
                  <ArrowUpRight className="ml-auto h-4 w-4 text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-[11px] text-muted-foreground">Existing customers get the fastest help from live chat or Support in the app.</p>
        </div>
        <form className="space-y-4 rounded-[28px] border border-border bg-gradient-to-b from-surface/80 to-background p-8" onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          const body = `${d.get("message")}\n\n${d.get("name")} <${d.get("email")}>${d.get("company") ? ` · ${d.get("company")}` : ""}`;
          window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Enquiry from " + String(d.get("name")))}&body=${encodeURIComponent(body)}`;
          setSent(true);
          toast.success("Opening your email app", { description: "Send the message from there and we will reply within one business day." });
        }}>
          <div className="grid gap-4 sm:grid-cols-2"><Input required name="name" placeholder="Name" /><Input required name="email" type="email" placeholder="Email" /></div>
          <Input name="company" placeholder="Company (optional)" />
          <Textarea required name="message" rows={6} placeholder="How can we help?" />
          <Button size="lg" className="w-full" disabled={sent}>{sent ? "Sent" : "Send message"}</Button>
        </form>
      </section>
    </>
  );
}
