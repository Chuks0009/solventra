import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DotWave, Eyebrow } from "@/components/visuals";
import { cn } from "@/lib/utils";

/** Page hero: copy on the left, a visual on the right (or centred when no visual). */
export function PageHero({ eyebrow, title, body, visual, children, className }: { eyebrow: ReactNode; title: ReactNode; body: ReactNode; visual?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={cn("relative overflow-hidden pb-20 pt-32 lg:pt-36", className)}>
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_10%,transparent_65%)]" />
      <div className="pointer-events-none absolute left-1/3 top-10 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-primary/15 blur-[130px]" />
      <div className={cn("container relative", visual ? "grid items-center gap-14 lg:grid-cols-[1fr_1.05fr]" : "max-w-4xl text-center")}>
        <div>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}><Eyebrow>{eyebrow}</Eyebrow></motion.div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06, duration: 0.7 }} className="mt-5 text-[26px] leading-[1.3] sm:text-[34px] md:text-[42px]">
            {title}
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12, duration: 0.7 }} className={cn("mt-5 text-[17px] leading-relaxed text-muted-foreground", visual ? "max-w-xl" : "mx-auto max-w-2xl")}>
            {body}
          </motion.p>
          {children}
        </div>
        {visual && (
          <motion.div initial={{ opacity: 0, y: 30, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.15, duration: 0.9, ease: [0.22, 1, 0.36, 1] }} className="relative">
            {visual}
          </motion.div>
        )}
      </div>
    </section>
  );
}

export function HeroCtas({ secondary }: { secondary?: { to: string; label: string } }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mt-8 flex flex-wrap gap-3">
      <Button size="lg" asChild className="group"><Link to="/register">Open an account <ArrowRight className="transition-transform group-hover:translate-x-0.5" /></Link></Button>
      {secondary && <Button size="lg" variant="glass" asChild><Link to={secondary.to}>{secondary.label}</Link></Button>}
    </motion.div>
  );
}

export function CtaBand({ title, body, primary = { to: "/register", label: "Open an account" }, secondary }: { title: ReactNode; body?: ReactNode; primary?: { to: string; label: string }; secondary?: { to: string; label: string } }) {
  return (
    <section className="container py-24">
      <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7 }} className="border-glow relative overflow-hidden rounded-[32px] bg-card px-8 py-16 md:px-16">
        <div className="pointer-events-none absolute inset-y-0 right-0 w-full opacity-70 md:w-2/3"><DotWave ribbon colors={["#8b5cf6", "#2dd4bf"]} /></div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-card via-card/80 to-transparent" />
        <div className="relative max-w-xl">
          <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">{title}</h2>
          {body && <p className="mt-4 text-muted-foreground">{body}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild><Link to={primary.to}>{primary.label} <ArrowRight /></Link></Button>
            {secondary && <Button size="lg" variant="glass" asChild><Link to={secondary.to}>{secondary.label}</Link></Button>}
          </div>
        </div>
      </motion.div>
    </section>
  );
}

/** Small key/value line used inside diagrams. */
export function KV({ k, v, className }: { k: ReactNode; v: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-4 py-2 text-[13px]", className)}>
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right font-medium">{v}</span>
    </div>
  );
}
