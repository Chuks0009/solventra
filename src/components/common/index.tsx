import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { ArrowDown, ArrowUp, ChevronRight, FlaskConical, Home, Radio } from "lucide-react";
import { useMarket } from "@/store/market";
import { cn } from "@/lib/utils";
import type { Instrument } from "@/data/instruments";
import { CURRENCY_META } from "@/data/instruments";

/* ── Logo ───────────────────────────────────────────── */
export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  // Unique per instance: a shared id breaks the gradient when the first copy is hidden (display: none).
  const gid = `nx-g-${useId().replace(/:/g, "")}`;
  return (
    <Link to="/" className={cn("flex items-center gap-2.5 select-none", className)} aria-label="Solventra home">
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="hsl(258 92% 72%)" />
            <stop offset="1" stopColor="hsl(155 68% 58%)" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="30" height="30" rx="9" fill="hsl(var(--surface-2))" stroke="hsl(var(--border))" />
        <path d="M21 11.2c-.9-1.4-2.6-2.2-4.8-2.2-2.9 0-4.9 1.5-4.9 3.6 0 5 10.4 2.6 10.4 7.6 0 2.2-2.1 3.8-5.3 3.8-2.4 0-4.4-.9-5.5-2.5" fill="none" stroke={`url(#${gid})`} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!compact && <span className="font-display text-[19px] font-semibold tracking-[0.14em]">SOLVENTRA</span>}
    </Link>
  );
}

/* ── Asset icon: real coin logo when we ship one, else a monogram ── */
const COIN_LOGOS: Record<string, string> = {
  BTC: "btc.svg", ETH: "eth.svg", SOL: "sol.svg", XRP: "xrp.svg", BNB: "bnb.svg", ADA: "ada.svg",
  DOGE: "doge.svg", TRX: "trx.svg", AVAX: "avax.svg", LINK: "link.svg", DOT: "dot.svg", LTC: "ltc.svg",
  BCH: "bch.svg", XLM: "xlm.svg", TON: "ton.png", SUI: "sui.png", APT: "apt.png", NEAR: "near.jpg",
  UNI: "uni.svg", AAVE: "aave.svg", ATOM: "atom.svg", ETC: "etc.svg", FIL: "fil.svg", ARB: "arb.jpg",
  OP: "op.png", ICP: "icp.svg", USDC: "usdc.svg", USDT: "usdt.svg", PAXG: "paxg.svg",
};

export function AssetIcon({ inst, symbol, color, size = 36, className }: { inst?: Instrument; symbol?: string; color?: string; size?: number; className?: string }) {
  const sym = inst?.symbol ?? symbol ?? "?";
  const logo = COIN_LOGOS[sym];
  const [broken, setBroken] = useState(false);
  if (logo && !broken) {
    return (
      <img
        src={`/coins/${logo}`}
        alt=""
        aria-hidden
        width={size}
        height={size}
        loading="lazy"
        onError={() => setBroken(true)}
        className={cn("shrink-0 rounded-full object-cover", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  const flag = CURRENCY_META[sym]?.flag;
  const col = inst?.color ?? color ?? "hsl(var(--primary))";
  const label = inst?.assetClass === "forex" ? sym.split("/")[0] : sym.replace(/[^A-Z0-9]/gi, "");
  return (
    <div
      className={cn("relative grid shrink-0 place-items-center rounded-full font-semibold text-white", className)}
      style={{
        width: size,
        height: size,
        fontSize: size * (flag ? 0.5 : label.length > 3 ? 0.26 : 0.32),
        background: flag ? "hsl(var(--surface-3))" : `radial-gradient(120% 120% at 30% 20%, ${col}, color-mix(in oklab, ${col} 35%, #0b0b0f))`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.18), 0 0 0 1px rgba(255,255,255,0.06)`,
      }}
      aria-hidden
    >
      {flag ?? label.slice(0, 4)}
    </div>
  );
}

/* ── Change pill (like the sample "Movement" column) ─── */
export function ChangePill({ value, className, size = "sm" }: { value: number; className?: string; size?: "sm" | "md" }) {
  const up = value >= 0;
  return (
    <span
      className={cn(
        "num inline-flex items-center gap-1 rounded-md border font-medium",
        size === "sm" ? "px-1.5 py-0.5 text-xs" : "px-2 py-1 text-sm",
        up ? "border-success/25 bg-success-soft text-success" : "border-danger/25 bg-danger-soft text-danger",
        className,
      )}
    >
      {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
      {Math.abs(value * 100).toFixed(2)}%
    </span>
  );
}

export function ChangeText({ value, className, suffix }: { value: number; className?: string; suffix?: ReactNode }) {
  const up = value >= 0;
  return (
    <span className={cn("num inline-flex items-center gap-1 font-medium", up ? "text-success" : "text-danger", className)}>
      {up ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
      {Math.abs(value * 100).toFixed(2)}%{suffix}
    </span>
  );
}

/* ── Number with dimmed trailing digits (sample style) ─ */
export function DimDigits({ value, decimals = 4, dim = 3, className }: { value: number; decimals?: number; dim?: number; className?: string }) {
  const s = value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const cut = Math.max(s.length - dim, 0);
  return (
    <span className={cn("num", className)}>
      {s.slice(0, cut)}
      <span className="text-muted-foreground/70">{s.slice(cut)}</span>
    </span>
  );
}

/* ── Price that flashes on change ────────────────────── */
export function FlashPrice({ value, decimals = 2, className, prefix = "" }: { value: number; decimals?: number; className?: string; prefix?: string }) {
  const prev = useRef(value);
  const [flash, setFlash] = useState<"" | "up" | "down">("");
  useEffect(() => {
    if (value > prev.current) setFlash("up");
    else if (value < prev.current) setFlash("down");
    prev.current = value;
    const t = setTimeout(() => setFlash(""), 900);
    return () => clearTimeout(t);
  }, [value]);
  return (
    <span
      className={cn(
        "num rounded px-0.5 transition-colors",
        flash === "up" && "animate-flash-up text-success",
        flash === "down" && "animate-flash-down text-danger",
        className,
      )}
    >
      {prefix}
      {value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
    </span>
  );
}

/* ── Sparkline (SVG) ─────────────────────────────────── */
export function Sparkline({ data, width = 120, height = 36, positive, className, dot = true }: { data: number[]; width?: number; height?: number; positive?: boolean; className?: string; dot?: boolean }) {
  const id = useRef("sp" + Math.random().toString(36).slice(2)).current;
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * (width - 6) + 1, height - 4 - ((v - min) / range) * (height - 8)]);
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const up = positive ?? data[data.length - 1] >= data[0];
  const color = up ? "hsl(var(--success))" : "hsl(var(--danger))";
  const last = pts[pts.length - 1];
  return (
    <svg width={width} height={height} className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L ${last[0]} ${height} L 1 ${height} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      {dot && (
        <>
          <circle cx={last[0]} cy={last[1]} r="4.5" fill={color} opacity="0.2" />
          <circle cx={last[0]} cy={last[1]} r="2.6" fill="hsl(var(--background))" stroke={color} strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
}

/* ── Segmented range tabs (sample: 12 months / 6 months …) ─ */
export function Segmented<T extends string>({ options, value, onChange, className, size = "md" }: { options: { value: NoInfer<T>; label: string }[]; value: T; onChange: (v: NoInfer<T>) => void; className?: string; size?: "sm" | "md" }) {
  return (
    <div className={cn("inline-flex overflow-hidden rounded-lg border border-border bg-surface", className)} role="tablist">
      {options.map((o, i) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "relative whitespace-nowrap font-medium transition-colors",
            size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-[13px]",
            i > 0 && "border-l border-border",
            value === o.value ? "bg-surface-3 text-foreground" : "text-muted-foreground hover:bg-surface-2 hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ── Breadcrumb + page header ────────────────────────── */
export function PageHeader({ title, crumbs = [], actions, description, children }: { title: string; crumbs?: { label: string; to?: string }[]; actions?: ReactNode; description?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 space-y-4">
      <nav className="flex items-center gap-2 text-[13px] text-muted-foreground" aria-label="Breadcrumb">
        <Link to="/app" className="grid h-7 w-7 place-items-center rounded-md hover:bg-surface-2 hover:text-foreground" aria-label="Overview">
          <Home className="h-4 w-4" />
        </Link>
        {crumbs.map((c, i) => (
          <span key={i} className="flex items-center gap-2">
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            {c.to && i < crumbs.length - 1 ? (
              <Link to={c.to} className="hover:text-foreground">{c.label}</Link>
            ) : (
              <span className={cn(i === crumbs.length - 1 && "rounded-md bg-surface-2 px-2 py-1 text-foreground")}>{c.label}</span>
            )}
          </span>
        ))}
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[20px] leading-snug md:text-[24px]">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

/* ── Simulated data badge (always visible on demo data) ─ */
export function SimBadge({ className, label = "Simulated" }: { className?: string; label?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning-soft px-2 py-0.5 text-[10.5px] font-medium uppercase tracking-wider text-warning", className)} title="Demo environment — no real market data, executions or funds">
      <FlaskConical className="h-3 w-3" />
      {label}
    </span>
  );
}

/* ── Live price badge ─────────────────────────────────── */
export function LiveBadge({ className, label = "Live" }: { className?: string; label?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[10.5px] font-medium uppercase tracking-wider text-success", className)} title="Real-time exchange prices (Gate.io)">
      <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" /></span>
      {label}
    </span>
  );
}

/** Live or Simulated, depending on whether this instrument is priced from the live feed. */
export function PriceSourceBadge({ id, className }: { id: string; className?: string }) {
  const live = useMarket((s) => !!s.live[id]);
  return live ? <LiveBadge className={className} /> : <SimBadge className={className} />;
}

/** Overall feed status for pages that mix asset classes. */
export function FeedBadge({ className }: { className?: string }) {
  const status = useMarket((s) => s.feedStatus);
  const anyLive = useMarket((s) => Object.keys(s.live).length > 0);
  if (anyLive && status === "live") return <LiveBadge className={className} label="Live crypto · Simulated stocks & FX" />;
  if (anyLive) return <LiveBadge className={className} label="Crypto updating · reconnecting" />;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning-soft px-2 py-0.5 text-[10.5px] font-medium uppercase tracking-wider text-warning", className)} title="Live feed unreachable — showing simulated prices">
      <Radio className="h-3 w-3" />
      {status === "connecting" ? "Connecting to live prices…" : "Live feed offline · Simulated prices"}
    </span>
  );
}

/* ── 3D tilt card ─────────────────────────────────────── */
export function TiltCard({ children, className, intensity = 8, glare = true }: { children: ReactNode; className?: string; intensity?: number; glare?: boolean }) {
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const rx = useSpring(useTransform(y, [0, 1], [intensity, -intensity]), { stiffness: 180, damping: 18 });
  const ry = useSpring(useTransform(x, [0, 1], [-intensity, intensity]), { stiffness: 180, damping: 18 });
  const gx = useTransform(x, (v) => `${v * 100}%`);
  const gy = useTransform(y, (v) => `${v * 100}%`);
  const bg = useTransform([gx, gy] as never, ([a, b]: string[]) => `radial-gradient(500px circle at ${a} ${b}, hsl(0 0% 100% / 0.07), transparent 45%)`);
  return (
    <motion.div
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 1000, transformStyle: "preserve-3d" }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left) / r.width);
        y.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => {
        x.set(0.5);
        y.set(0.5);
      }}
      className={cn("relative", className)}
    >
      {children}
      {glare && <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: bg }} />}
    </motion.div>
  );
}

/* ── Stat tile ──────────────────────────────────────── */
export function Stat({ label, value, sub, className }: { label: string; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn("panel panel-pad", className)}>
      <div className="text-[13px] text-muted-foreground">{label}</div>
      <div className="num mt-2 text-2xl font-semibold tracking-tight">{value}</div>
      {sub && <div className="mt-1.5 text-[13px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-surface-2 text-muted-foreground">{icon}</div>}
      <div className="font-medium">{title}</div>
      {body && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    completed: "bg-success-soft text-success border-success/25",
    filled: "bg-success-soft text-success border-success/25",
    verified: "bg-success-soft text-success border-success/25",
    active: "bg-success-soft text-success border-success/25",
    resolved: "bg-success-soft text-success border-success/25",
    processing: "bg-primary-soft text-primary border-primary/25",
    accepted: "bg-primary-soft text-primary border-primary/25",
    triggered: "bg-primary-soft text-primary border-primary/25",
    in_progress: "bg-primary-soft text-primary border-primary/25",
    open: "bg-primary-soft text-primary border-primary/25",
    pending: "bg-warning-soft text-warning border-warning/25",
    under_review: "bg-warning-soft text-warning border-warning/25",
    submitted: "bg-warning-soft text-warning border-warning/25",
    unverified: "bg-warning-soft text-warning border-warning/25",
    partially_filled: "bg-warning-soft text-warning border-warning/25",
    failed: "bg-danger-soft text-danger border-danger/25",
    rejected: "bg-danger-soft text-danger border-danger/25",
    cancelled: "bg-surface-3 text-muted-foreground border-border",
    reversed: "bg-surface-3 text-muted-foreground border-border",
    redeemed: "bg-surface-3 text-muted-foreground border-border",
  };
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-medium capitalize", map[status] ?? "border-border bg-surface-3 text-muted-foreground")}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function RiskMeter({ level }: { level: number }) {
  return (
    <div className="flex items-center gap-1" title={`Risk ${level}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={cn("h-1.5 w-4 rounded-full", n <= level ? (level >= 4 ? "bg-danger" : level === 3 ? "bg-warning" : "bg-success") : "bg-surface-3")}
        />
      ))}
    </div>
  );
}
