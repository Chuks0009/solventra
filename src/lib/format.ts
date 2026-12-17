import { CURRENCY_META } from "@/data/instruments";

export function fmtMoney(v: number, currency = "USD", opts: { compact?: boolean; decimals?: number } = {}) {
  if (!isFinite(v)) return "—";
  const sym = CURRENCY_META[currency]?.symbol ?? "";
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (opts.compact && abs >= 1000) {
    return sign + sym + Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(abs);
  }
  const decimals = opts.decimals ?? (abs !== 0 && abs < 1 ? 4 : 2);
  return (
    sign +
    (sym || "") +
    abs.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) +
    (sym ? "" : ` ${currency}`)
  );
}

export function fmtNum(v: number, decimals = 2) {
  if (!isFinite(v)) return "—";
  return v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function fmtPrice(v: number, decimals = 2) {
  if (!isFinite(v)) return "—";
  return v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function fmtQty(v: number) {
  if (!isFinite(v)) return "—";
  const abs = Math.abs(v);
  const d = abs >= 1000 ? 2 : abs >= 1 ? 4 : 6;
  return v.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: d });
}

export function fmtPct(v: number, decimals = 2, withSign = true) {
  if (!isFinite(v)) return "—";
  const s = (v * 100).toFixed(decimals);
  return (withSign && v > 0 ? "+" : "") + s + "%";
}

export function fmtCompact(v: number) {
  return Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(v);
}

export function fmtTime(ts: number) {
  return new Date(ts).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function fmtDateTime(ts: number) {
  return new Date(ts).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function fmtDate(ts: number | string) {
  return new Date(ts).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function timeAgo(ts: number) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export const uid = (prefix = "") =>
  prefix + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 8).toUpperCase();
