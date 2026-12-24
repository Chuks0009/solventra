/**
 * Marketing visuals: illustrated sections, diagrams and device mockups
 * used across the public website instead of plain text cards.
 * Everything is drawn in code (SVG / CSS 3D / canvas), with no external assets.
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const fadeUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
} as const;

/* ───────────── Headings ───────────── */

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("inline-flex items-center gap-2 rounded-full border border-border bg-surface/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur", className)}>
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
      </span>
      {children}
    </div>
  );
}

export function SectionHead({
  eyebrow, title, body, align = "center", className, children,
}: { eyebrow?: ReactNode; title: ReactNode; body?: ReactNode; align?: "center" | "left"; className?: string; children?: ReactNode }) {
  return (
    <motion.div {...fadeUp} className={cn(align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-xl", className)}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="mt-4 text-[34px] font-semibold leading-[1.08] tracking-[-0.025em] md:text-5xl">{title}</h2>
      {body && <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">{body}</p>}
      {children}
    </motion.div>
  );
}

/** A two-column "story" section: copy on one side, a visual on the other. */
export function Split({
  eyebrow, title, body, points, visual, reverse, className, cta,
}: {
  eyebrow?: ReactNode; title: ReactNode; body?: ReactNode;
  points?: { icon: LucideIcon; title: string; body?: string }[];
  visual: ReactNode; reverse?: boolean; className?: string; cta?: ReactNode;
}) {
  return (
    <section className={cn("py-24", className)}>
      <div className="container grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
      <div className={cn(reverse && "lg:order-2")}>
        <SectionHead align="left" eyebrow={eyebrow} title={title} body={body} />
        {points && (
          <motion.ul {...fadeUp} className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {points.map((p) => (
              <li key={p.title} className="flex gap-3">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-surface-2">
                  <p.icon className="h-4 w-4 text-primary" />
                </span>
                <div>
                  <div className="text-[15px] font-medium">{p.title}</div>
                  {p.body && <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{p.body}</p>}
                </div>
              </li>
            ))}
          </motion.ul>
        )}
        {cta && <motion.div {...fadeUp} className="mt-8">{cta}</motion.div>}
      </div>
      <motion.div {...fadeUp} className={cn("relative", reverse && "lg:order-1")}>{visual}</motion.div>
      </div>
    </section>
  );
}

/* ───────────── Stats band (numbers with dividers) ───────────── */

export function StatsBand({ items, className }: { items: { value: string; label: string }[]; className?: string }) {
  return (
    <motion.div {...fadeUp} className={cn("container grid grid-cols-2 gap-y-10 py-16 md:flex md:items-center md:justify-center", className)}>
      {items.map((s, i) => (
        <div key={s.label} className="flex items-center">
          {i > 0 && <div className="mx-10 hidden h-14 w-px bg-gradient-to-b from-transparent via-border to-transparent md:block xl:mx-16" />}
          <div className="w-full text-center">
            <div className="font-display text-4xl font-light tracking-tight md:text-5xl">{s.value}</div>
            <div className="mt-2 text-[13px] text-muted-foreground">{s.label}</div>
          </div>
        </div>
      ))}
    </motion.div>
  );
}

/* ───────────── Animated dot-wave field (canvas) ───────────── */

function hexRgb(h: string) {
  const v = h.replace("#", "");
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

export function DotWave({
  className, colors = ["#8b5cf6", "#2dd4bf"], amplitude = 1, speed = 1, density = 1, ribbon = false,
}: { className?: string; colors?: [string, string]; amplitude?: number; speed?: number; density?: number; ribbon?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    let w = 0, h = 0, raf = 0, t = 0, visible = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const r = c.getBoundingClientRect();
      w = r.width; h = r.height;
      c.width = Math.max(1, w * dpr); c.height = Math.max(1, h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(c);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(c);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const A = hexRgb(colors[0]), B = hexRgb(colors[1]);
    const cols = Math.round((ribbon ? 120 : 96) * density), rows = Math.round((ribbon ? 22 : 30) * density);
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (let j = 0; j < rows; j++) {
        const z = j / (rows - 1);
        for (let i = 0; i < cols; i++) {
          const u = i / (cols - 1);
          let x: number, y: number, a: number, s: number;
          if (ribbon) {
            // a twisting ribbon that sweeps diagonally up and to the right
            const twist = Math.sin(u * 3.2 + t * 0.6) * (z - 0.5);
            x = u * w * 1.1 - w * 0.05;
            y = h * (0.92 - u * 0.75) + twist * h * 0.5 * amplitude + Math.sin(u * 5 + t + z * 3) * h * 0.04;
            a = Math.min(1, (0.35 + 0.65 * Math.sin(u * Math.PI)) * (0.55 + 0.45 * (1 - Math.abs(z - 0.5) * 2) ** 0.5) * 1.1);
            s = 1.6 + (1 - Math.abs(twist) * 2) * 1.6;
          } else {
            const p = 0.35 + z * 0.9;
            x = (u - 0.5) * w * 1.35 * p + w / 2;
            const wave = Math.sin(u * 6.2 + t * 0.9 + z * 2.4) * 0.5 + Math.sin(u * 2.3 - t * 0.6 + z * 5) * 0.5;
            y = h * 0.22 + z * h * 0.6 + wave * h * 0.15 * amplitude * p;
            a = Math.min(1, (0.25 + z * 0.75) * (0.45 + 0.55 * Math.sin(u * Math.PI)) * 1.15);
            s = 1 + z * 2.4;
          }
          const m = u;
          ctx.fillStyle = `rgba(${A[0] + (B[0] - A[0]) * m | 0},${A[1] + (B[1] - A[1]) * m | 0},${A[2] + (B[2] - A[2]) * m | 0},${a.toFixed(3)})`;
          ctx.fillRect(x, y, s, s);
        }
      }
    };
    const loop = () => { if (visible) { t += 0.016 * speed; draw(); } raf = requestAnimationFrame(loop); };
    if (reduce) draw(); else loop();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [colors, amplitude, speed, density, ribbon]);
  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none block h-full w-full", className)} />;
}

/* ───────────── Device mockups ───────────── */

export function Phone({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      style={style}
      className={cn(
        "relative aspect-[9/19] w-[260px] rounded-[46px] bg-gradient-to-b from-[#3a3e4a] via-[#16181e] to-[#0b0c10] p-[9px]",
        "shadow-[0_50px_100px_-30px_rgba(0,0,0,0.9),inset_0_0_0_1px_rgba(255,255,255,0.08),0_0_0_1px_rgba(0,0,0,0.6)]",
        className,
      )}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[38px] bg-background">
        <div className="absolute left-1/2 top-2.5 z-30 h-[22px] w-[86px] -translate-x-1/2 rounded-full bg-black" />
        <div className="flex items-center justify-between px-6 pt-3 text-[10px] font-semibold text-foreground/80"><span>9:41</span><span>●●●</span></div>
        {children}
      </div>
      <div className="pointer-events-none absolute inset-0 rounded-[46px] bg-gradient-to-tr from-transparent via-white/[0.04] to-white/[0.1]" />
    </div>
  );
}

export function Podium({ className }: { className?: string }) {
  return (
    <div className={cn("relative h-28 w-[420px]", className)}>
      <div className="absolute inset-x-0 top-8 h-20 bg-gradient-to-b from-[#1a1c24] to-[#07080b]" style={{ borderRadius: "0 0 50% 50% / 0 0 45% 45%" }} />
      <div className="absolute inset-x-0 top-0 h-16 rounded-[50%] bg-gradient-to-b from-[#2c2f3b] to-[#15171d] shadow-[inset_0_2px_0_rgba(255,255,255,0.08)]" />
      <div className="absolute -bottom-6 left-1/2 h-12 w-[110%] -translate-x-1/2 rounded-[50%] bg-primary/20 blur-2xl" />
    </div>
  );
}

export function PayCard({ className, style, name = "Demo Investor", last4 = "4821" }: { className?: string; style?: CSSProperties; name?: string; last4?: string }) {
  return (
    <div
      style={style}
      className={cn(
        "relative aspect-[1.586] w-72 overflow-hidden rounded-2xl border border-white/10 p-5 text-white shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)]",
        "bg-[linear-gradient(135deg,#1b1d27_0%,#262a3a_40%,#14161e_100%)]",
        className,
      )}
    >
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[conic-gradient(from_180deg,#8b5cf6,#22d3ee,#34d399,#f472b6,#8b5cf6)] opacity-50 blur-2xl" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,0.12)_45%,transparent_55%)]" />
      <div className="relative flex items-center justify-between">
        <div className="h-7 w-9 rounded-md bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 opacity-90" />
        <span className="text-[11px] font-semibold tracking-[0.2em] opacity-80">SOLVENTRA</span>
      </div>
      <div className="relative mt-6 font-mono text-[15px] tracking-[0.18em]">•••• •••• •••• {last4}</div>
      <div className="relative mt-4 flex items-end justify-between text-[9px] uppercase tracking-wider opacity-70">
        <div><div>Card holder</div><div className="mt-0.5 text-[11px] normal-case tracking-normal opacity-100">{name}</div></div>
        <div className="rounded border border-white/30 px-1.5 py-0.5 text-[8px]">Demo</div>
      </div>
    </div>
  );
}

/* ───────────── CSS-3D isometric cube ───────────── */

export function Cube({ size = 90, className, spin = true, icon: Icon, tone = "primary" }: { size?: number; className?: string; spin?: boolean; icon?: LucideIcon; tone?: "primary" | "success" | "amber" | "pink" }) {
  const T = {
    primary: ["#a78bfa", "#7c3aed", "#4c1d95"],
    success: ["#6ee7b7", "#10b981", "#065f46"],
    amber: ["#fcd34d", "#f59e0b", "#92400e"],
    pink: ["#f9a8d4", "#ec4899", "#831843"],
  }[tone];
  const half = size / 2;
  const face = (transform: string, bg: string, content?: ReactNode) => (
    <div className="absolute inset-0 grid place-items-center rounded-[18%] border border-white/20" style={{ transform, background: bg, backfaceVisibility: "hidden" }}>{content}</div>
  );
  const icon = Icon ? <Icon className="text-white drop-shadow" style={{ width: size * 0.38, height: size * 0.38 }} /> : null;
  return (
    <div className={cn("relative", className)} style={{ width: size, height: size, perspective: size * 9 }}>
      <div
        className="relative h-full w-full"
        style={{ transformStyle: "preserve-3d", transform: "rotateX(-24deg) rotateY(40deg)", animation: spin ? "cube-spin 16s linear infinite" : undefined }}
      >
        {face(`translateZ(${half}px)`, `linear-gradient(145deg, ${T[0]}, ${T[1]})`, icon)}
        {face(`rotateY(180deg) translateZ(${half}px)`, `linear-gradient(145deg, ${T[1]}, ${T[2]})`, icon)}
        {face(`rotateY(90deg) translateZ(${half}px)`, `linear-gradient(145deg, ${T[1]}, ${T[2]})`, icon)}
        {face(`rotateY(-90deg) translateZ(${half}px)`, `linear-gradient(145deg, ${T[0]}, ${T[1]})`, icon)}
        {face(`rotateX(90deg) translateZ(${half}px)`, `linear-gradient(145deg, ${T[0]}, ${T[0]})`)}
        {face(`rotateX(-90deg) translateZ(${half}px)`, T[2])}
      </div>
      <div className="absolute -bottom-[40%] left-1/2 h-[30%] w-[120%] -translate-x-1/2 rounded-[50%] blur-xl" style={{ background: T[1], opacity: 0.35 }} />
    </div>
  );
}

/* ───────────── Hub-and-spoke diagram ───────────── */

export function HubDiagram({
  center, nodes, className, radius = 38,
}: { center: ReactNode; nodes: { icon: LucideIcon; label: string; sub?: string }[]; className?: string; radius?: number }) {
  const pts = nodes.map((_, i) => {
    const a = (i / nodes.length) * Math.PI * 2 - Math.PI / 2;
    return { x: 50 + Math.cos(a) * radius, y: 50 + Math.sin(a) * radius };
  });
  return (
    <div className={cn("relative mx-auto aspect-square w-full max-w-[560px]", className)}>
      <div className="absolute inset-[12%] rounded-full border border-dashed border-border/70" />
      <div className="absolute inset-[30%] rounded-full border border-border/50" />
      <div className="absolute inset-[38%] rounded-full bg-primary/20 blur-3xl" />
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id="hub-line" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="hsl(var(--primary))" />
            <stop offset="1" stopColor="hsl(var(--success))" />
          </linearGradient>
        </defs>
        {pts.map((p, i) => (
          <g key={i}>
            <line x1="50" y1="50" x2={p.x} y2={p.y} stroke="hsl(var(--border))" strokeWidth="0.25" />
            <line x1="50" y1="50" x2={p.x} y2={p.y} stroke="url(#hub-line)" strokeWidth="0.45" strokeDasharray="1.2 3.2" className="animate-dash" style={{ animationDuration: `${5 + i}s` }} />
          </g>
        ))}
      </svg>
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">{center}</div>
      {nodes.map((n, i) => (
        <motion.div
          key={n.label}
          initial={{ opacity: 0, scale: 0.8 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.15 + i * 0.08 }}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${pts[i].x}%`, top: `${pts[i].y}%` }}
        >
          <div className="glass flex items-center gap-2.5 whitespace-nowrap rounded-full py-1.5 pl-1.5 pr-4 shadow-xl">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-primary/30 to-success/20"><n.icon className="h-4 w-4 text-foreground" /></span>
            <div className="leading-tight"><div className="text-[13px] font-medium">{n.label}</div>{n.sub && <div className="text-[10.5px] text-muted-foreground">{n.sub}</div>}</div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

/* ───────────── Process flow with travelling pulse ───────────── */

export function FlowSteps({ steps, className }: { steps: { icon: LucideIcon; title: string; body: string }[]; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <div className="absolute left-[8%] right-[8%] top-7 hidden h-px bg-gradient-to-r from-transparent via-border to-transparent md:block" />
      <div className="absolute left-[8%] right-[8%] top-7 hidden h-px overflow-hidden md:block">
        <div className="h-full w-1/4 bg-gradient-to-r from-transparent via-primary to-transparent" style={{ animation: "slide-x 3.6s linear infinite" }} />
      </div>
      <div className="grid gap-10 md:gap-6" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(170px, 1fr))` }}>
        {steps.map((s, i) => (
          <motion.div key={s.title} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.1 }} className="relative text-center">
            <div className="relative mx-auto grid h-14 w-14 place-items-center rounded-full border border-border bg-background">
              <span className="absolute inset-0 animate-pulse-ring rounded-full border border-primary/50" style={{ animationDelay: `${i * 0.5}s` }} />
              <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-primary to-primary/60 shadow-[0_0_30px_hsl(var(--primary)/0.6)]"><s.icon className="h-[18px] w-[18px] text-white" /></span>
            </div>
            <div className="mt-2 font-mono text-[10px] text-muted-foreground">STEP {String(i + 1).padStart(2, "0")}</div>
            <div className="mt-2 text-[16px] font-medium">{s.title}</div>
            <p className="mx-auto mt-1.5 max-w-[240px] text-[13px] leading-relaxed text-muted-foreground">{s.body}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ───────────── Photo with overlay chips ───────────── */

export function Photo({ src, alt, className, children, overlay = true }: { src: string; alt: string; className?: string; children?: ReactNode; overlay?: boolean }) {
  return (
    <div className={cn("relative overflow-hidden rounded-[28px] border border-border/60 bg-surface", className)}>
      <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" />
      {overlay && <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />}
      {children}
    </div>
  );
}

/** A floating "glass" annotation chip. */
export function Chip({ children, className, style, delay = 0 }: { children: ReactNode; className?: string; style?: CSSProperties; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.6 }}
      style={style}
      className={cn("glass absolute rounded-2xl px-4 py-3 text-sm shadow-2xl", className)}
    >
      {children}
    </motion.div>
  );
}

/** A label pinned to a point with a leader line (Futureswap-style callout). */
export function Pin({ label, icon: Icon, className, style, line = 48, side = "down", delay = 0 }: { label: ReactNode; icon?: LucideIcon; className?: string; style?: CSSProperties; line?: number; side?: "down" | "up"; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: side === "down" ? -10 : 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.6 }}
      style={style}
      className={cn("absolute z-10 flex flex-col items-center", side === "up" && "flex-col-reverse", className)}
    >
      <div className="glass flex items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium shadow-xl">
        {Icon && <Icon className="h-3.5 w-3.5 text-primary" />}{label}
      </div>
      <div className="w-px bg-gradient-to-b from-foreground/50 to-foreground/10" style={{ height: line }} />
      <div className="relative grid h-3 w-3 place-items-center">
        <span className="absolute h-3 w-3 animate-ping rounded-full bg-primary/60" />
        <span className="h-2 w-2 rounded-full border border-foreground/70 bg-background" />
      </div>
    </motion.div>
  );
}

/* ───────────── Orbit diagram ───────────── */

export function Orbit({ center, rings, className }: { center: ReactNode; rings: { items: ReactNode[]; duration: number; reverse?: boolean }[]; className?: string }) {
  return (
    <div className={cn("relative mx-auto aspect-square w-full max-w-[520px]", className)}>
      <div className="absolute inset-[30%] rounded-full bg-primary/25 blur-3xl" />
      {rings.map((r, ri) => {
        const inset = 8 + (rings.length - 1 - ri) * 16;
        return (
          <div key={ri} className="absolute rounded-full border border-border/70" style={{ inset: `${inset}%` }}>
            <div className="absolute inset-0" style={{ animation: `${r.reverse ? "spin-rev" : "spin"} ${r.duration}s linear infinite` }}>
              {r.items.map((it, i) => {
                const a = (i / r.items.length) * 360;
                return (
                  <div key={i} className="absolute left-1/2 top-0 h-1/2 w-0 origin-bottom" style={{ transform: `rotate(${a}deg)` }}>
                    <div className="absolute -left-5 -top-5" style={{ transform: `rotate(${-a}deg)` }}>
                      <div style={{ animation: `${r.reverse ? "spin" : "spin-rev"} ${r.duration}s linear infinite` }}>{it}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">{center}</div>
    </div>
  );
}

/* ───────────── Partner logo marquee (illustrative placeholders) ───────────── */

const MARKS: { name: string; mark: ReactNode; italic?: boolean; caps?: boolean }[] = [
  { name: "logoipsum", mark: <svg viewBox="0 0 24 24" className="h-7 w-7"><circle cx="12" cy="12" r="10" fill="#34d399" /><circle cx="12" cy="12" r="5" fill="#0b0d12" /></svg> },
  { name: "Vertexa", mark: <svg viewBox="0 0 24 24" className="h-7 w-7"><path d="M12 2 22 20H2Z" fill="#a78bfa" /><path d="M12 9l4.5 8h-9Z" fill="#0b0d12" /></svg> },
  { name: "QUBITLY", caps: true, italic: true, mark: <svg viewBox="0 0 24 24" className="h-7 w-7"><rect x="2" y="2" width="20" height="20" rx="5" fill="#22c55e" /><path d="M7 12h10M12 7v10" stroke="#0b0d12" strokeWidth="3" /></svg> },
  { name: "Solvanta", mark: <svg viewBox="0 0 24 24" className="h-7 w-7">{Array.from({ length: 8 }).map((_, i) => <rect key={i} x="11" y="1" width="2" height="7" rx="1" fill="#fb923c" transform={`rotate(${i * 45} 12 12)`} />)}</svg> },
  { name: "Wavecrest", mark: <svg viewBox="0 0 24 24" className="h-7 w-7"><circle cx="12" cy="12" r="10" fill="#6366f1" /><path d="M4 10c3-2 5 2 8 0s5 2 8 0M4 14c3-2 5 2 8 0s5 2 8 0" stroke="#fff" strokeWidth="1.6" fill="none" /></svg> },
  { name: "Hexaledger", mark: <svg viewBox="0 0 24 24" className="h-7 w-7"><path d="M12 2l8.66 5v10L12 22l-8.66-5V7Z" fill="#38bdf8" /><path d="M12 7l4.33 2.5v5L12 17l-4.33-2.5v-5Z" fill="#0b0d12" /></svg> },
  { name: "ORBITRA", caps: true, mark: <svg viewBox="0 0 24 24" className="h-7 w-7"><ellipse cx="12" cy="12" rx="10" ry="4" stroke="#f472b6" strokeWidth="2" fill="none" transform="rotate(-25 12 12)" /><circle cx="12" cy="12" r="4" fill="#f472b6" /></svg> },
  { name: "Northgate", mark: <svg viewBox="0 0 24 24" className="h-7 w-7"><rect x="3" y="10" width="4" height="11" rx="1" fill="#facc15" /><rect x="10" y="5" width="4" height="16" rx="1" fill="#facc15" /><rect x="17" y="2" width="4" height="19" rx="1" fill="#facc15" /></svg> },
];

export function LogoMarquee({ className, direction = "right" }: { className?: string; direction?: "left" | "right" }) {
  const row = [...MARKS, ...MARKS];
  return (
    <div className={cn("mask-fade-x relative overflow-hidden", className)}>
      <div className={cn("flex w-max items-center gap-16 py-2 hover:[animation-play-state:paused]", direction === "right" ? "animate-marquee-rev" : "animate-marquee")}>
        {row.map((m, i) => (
          <div key={i} className="flex shrink-0 items-center gap-2.5 opacity-60 grayscale transition hover:opacity-100 hover:grayscale-0">
            {m.mark}
            <span className={cn("text-[22px] font-semibold tracking-tight text-foreground", m.italic && "italic", m.caps && "font-bold tracking-wide")}>{m.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────────── Glow line chart (decorative) ───────────── */

export function GlowCurve({ className, points = [70, 62, 66, 50, 54, 38, 42, 24, 30, 12] }: { className?: string; points?: number[] }) {
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${(i / (points.length - 1)) * 100},${p}`).join(" ");
  const last = points[points.length - 1];
  return (
    <svg viewBox="0 0 100 80" preserveAspectRatio="none" className={cn("h-full w-full overflow-visible", className)}>
      <defs>
        <linearGradient id="gc-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="hsl(var(--success))" stopOpacity="0.35" /><stop offset="1" stopColor="hsl(var(--success))" stopOpacity="0" /></linearGradient>
        <filter id="gc-glow"><feGaussianBlur stdDeviation="1.4" /></filter>
      </defs>
      <path d={`${d} L100,80 L0,80 Z`} fill="url(#gc-fill)" />
      <path d={d} fill="none" stroke="hsl(var(--success))" strokeWidth="1.6" filter="url(#gc-glow)" vectorEffect="non-scaling-stroke" />
      <path d={d} fill="none" stroke="hsl(var(--success))" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <circle cx="100" cy={last} r="2.2" fill="hsl(var(--success))" />
    </svg>
  );
}
