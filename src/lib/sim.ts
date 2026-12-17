/**
 * Deterministic market simulation (DEMO ONLY).
 * Used where no live market-data provider is connected. Every surface that
 * renders this data shows a "Simulated" label.
 */

export function hashString(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal sample via Box–Muller */
function gauss(rand: () => number) {
  const u = Math.max(rand(), 1e-9);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export interface Candle {
  t: number; // ms
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export const TIMEFRAMES = {
  "1m": 60_000,
  "5m": 300_000,
  "15m": 900_000,
  "1H": 3_600_000,
  "4H": 14_400_000,
  "1D": 86_400_000,
  "1W": 604_800_000,
} as const;
export type Timeframe = keyof typeof TIMEFRAMES;

/**
 * Generate candles that END at `lastPrice`. Built backwards so the series
 * always agrees with the current simulated quote.
 */
export function generateCandles(
  id: string,
  lastPrice: number,
  dailyVol: number,
  tf: Timeframe,
  count = 160,
  now = Date.now(),
): Candle[] {
  const step = TIMEFRAMES[tf];
  const rand = mulberry32(hashString(id + tf));
  const stepVol = dailyVol * Math.sqrt(step / 86_400_000);
  const drift = (rand() - 0.45) * stepVol * 0.25;
  const closes: number[] = new Array(count);
  closes[count - 1] = lastPrice;
  for (let i = count - 2; i >= 0; i--) {
    const r = drift + stepVol * gauss(rand);
    closes[i] = Math.max(closes[i + 1] / Math.exp(r), lastPrice * 0.02);
  }
  const end = Math.floor(now / step) * step;
  const candles: Candle[] = [];
  for (let i = 0; i < count; i++) {
    const c = closes[i];
    const o = i === 0 ? c * (1 + stepVol * gauss(rand) * 0.5) : closes[i - 1];
    const wick = Math.abs(gauss(rand)) * stepVol * 0.6;
    const h = Math.max(o, c) * (1 + wick);
    const l = Math.min(o, c) * (1 - Math.abs(gauss(rand)) * stepVol * 0.6);
    const v = (0.6 + rand() * 1.4) * (1 + Math.abs(c - o) / (c * stepVol + 1e-9) * 0.4);
    candles.push({ t: end - (count - 1 - i) * step, o, h, l, c, v });
  }
  return candles;
}

/** Simple series for line/area charts */
export function generateSeries(id: string, lastValue: number, vol: number, points: number, stepMs: number, now = Date.now(), trend = 0) {
  const rand = mulberry32(hashString(id + points + stepMs));
  const out: { t: number; v: number }[] = new Array(points);
  let v = lastValue;
  for (let i = points - 1; i >= 0; i--) {
    out[i] = { t: now - (points - 1 - i) * stepMs, v };
    const r = vol * gauss(rand) + trend;
    v = Math.max(v / Math.exp(r), lastValue * 0.05);
  }
  return out;
}

export function sma(values: number[], period: number) {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    out.push(i >= period - 1 ? sum / period : null);
  }
  return out;
}

export function ema(values: number[], period: number) {
  const k = 2 / (period + 1);
  const out: number[] = [];
  values.forEach((v, i) => out.push(i === 0 ? v : v * k + out[i - 1] * (1 - k)));
  return out;
}

export function bollinger(values: number[], period = 20, mult = 2) {
  const mid = sma(values, period);
  return mid.map((m, i) => {
    if (m == null) return null;
    const slice = values.slice(i - period + 1, i + 1);
    const sd = Math.sqrt(slice.reduce((a, v) => a + (v - m) ** 2, 0) / period);
    return { mid: m, up: m + mult * sd, low: m - mult * sd };
  });
}

export function rsi(values: number[], period = 14) {
  const out: (number | null)[] = [null];
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    const g = Math.max(d, 0);
    const l = Math.max(-d, 0);
    if (i <= period) {
      gain += g / period;
      loss += l / period;
      out.push(i === period ? 100 - 100 / (1 + gain / (loss || 1e-9)) : null);
    } else {
      gain = (gain * (period - 1) + g) / period;
      loss = (loss * (period - 1) + l) / period;
      out.push(100 - 100 / (1 + gain / (loss || 1e-9)));
    }
  }
  return out;
}

export function macd(values: number[]) {
  const e12 = ema(values, 12);
  const e26 = ema(values, 26);
  const line = e12.map((v, i) => v - e26[i]);
  const signal = ema(line, 9);
  return line.map((v, i) => ({ macd: v, signal: signal[i], hist: v - signal[i] }));
}

export function vwap(candles: Candle[]) {
  let pv = 0;
  let vol = 0;
  return candles.map((c) => {
    const tp = (c.h + c.l + c.c) / 3;
    pv += tp * c.v;
    vol += c.v;
    return pv / vol;
  });
}

/** Risk analytics on a value series */
export function seriesStats(values: number[], periodsPerYear = 252) {
  const rets: number[] = [];
  for (let i = 1; i < values.length; i++) rets.push(values[i] / values[i - 1] - 1);
  const mean = rets.reduce((a, b) => a + b, 0) / (rets.length || 1);
  const sd = Math.sqrt(rets.reduce((a, r) => a + (r - mean) ** 2, 0) / (rets.length || 1));
  let peak = values[0];
  let maxDd = 0;
  for (const v of values) {
    peak = Math.max(peak, v);
    maxDd = Math.min(maxDd, v / peak - 1);
  }
  const annVol = sd * Math.sqrt(periodsPerYear);
  const annRet = mean * periodsPerYear;
  const rf = 0.042;
  return { annVol, annRet, sharpe: annVol ? (annRet - rf) / annVol : 0, maxDrawdown: maxDd };
}

/* ── Options pricing (Black–Scholes) ───────────────────────── */
function cnd(x: number) {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + p * ax);
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax);
  return 0.5 * (1 + sign * y);
}
const npdf = (x: number) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);

export function blackScholes(type: "call" | "put", S: number, K: number, T: number, r: number, sigma: number) {
  T = Math.max(T, 1 / 365);
  const d1 = (Math.log(S / K) + (r + (sigma * sigma) / 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  const price = type === "call" ? S * cnd(d1) - K * Math.exp(-r * T) * cnd(d2) : K * Math.exp(-r * T) * cnd(-d2) - S * cnd(-d1);
  const delta = type === "call" ? cnd(d1) : cnd(d1) - 1;
  const gamma = npdf(d1) / (S * sigma * Math.sqrt(T));
  const vega = (S * npdf(d1) * Math.sqrt(T)) / 100;
  const theta =
    (type === "call"
      ? -(S * npdf(d1) * sigma) / (2 * Math.sqrt(T)) - r * K * Math.exp(-r * T) * cnd(d2)
      : -(S * npdf(d1) * sigma) / (2 * Math.sqrt(T)) + r * K * Math.exp(-r * T) * cnd(-d2)) / 365;
  const rho = (type === "call" ? K * T * Math.exp(-r * T) * cnd(d2) : -K * T * Math.exp(-r * T) * cnd(-d2)) / 100;
  return { price, delta, gamma, theta, vega, rho };
}
