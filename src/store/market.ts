import { create } from "zustand";
import { INSTRUMENTS, INSTRUMENT_MAP, FX_TO_USD } from "@/data/instruments";
import { hashString, mulberry32 } from "@/lib/sim";
import { startCryptoFeed, isLiveSymbol, type FeedStatus, type LiveTick } from "@/lib/liveFeed";

/**
 * Market-data store.
 *  • Crypto: live prices from Gate.io (see src/lib/liveFeed.ts).
 *  • Gold (XAU): live from PAX Gold (PAXG), the same source the server prices gold trades with.
 *  • Fiat FX reference rates: refreshed from open.er-api.com every 10 minutes.
 *  • Everything else: indicative (simulated) prices until a stock/FX provider is connected.
 * An instrument stops being simulated as soon as its first live tick arrives,
 * so if the feed is unreachable the app keeps working on simulated prices.
 */
export interface Quote {
  price: number;
  open24: number;
  high24: number;
  low24: number;
  volume24: number;
  dir: 1 | -1 | 0;
  ts: number;
}

interface MarketState {
  quotes: Record<string, Quote>;
  /** Instrument ids currently priced from a live feed */
  live: Record<string, true>;
  feedStatus: FeedStatus;
  running: boolean;
  tick: () => void;
  applyLive: (ticks: LiveTick[]) => void;
  start: () => void;
}

function initialQuotes(): Record<string, Quote> {
  const out: Record<string, Quote> = {};
  for (const i of INSTRUMENTS) {
    const r = mulberry32(hashString(i.id + "q"));
    const change = (r() - 0.42) * i.vol * 2.2;
    const open24 = i.price / (1 + change);
    out[i.id] = {
      price: i.price,
      open24,
      high24: Math.max(i.price, open24) * (1 + i.vol * 0.4 * r()),
      low24: Math.min(i.price, open24) * (1 - i.vol * 0.4 * r()),
      volume24: (0.3 + r()) * (i.assetClass === "crypto" ? 4e8 : i.assetClass === "forex" ? 9e8 : 6e7) * (i.price > 1000 ? 3 : 1),
      dir: 0,
      ts: Date.now(),
    };
  }
  return out;
}

const CRYPTO_SYMBOLS = [...INSTRUMENTS.filter((i) => i.assetClass === "crypto" && isLiveSymbol(i.symbol)).map((i) => i.symbol), "PAXG"];
/** Live feed symbols that price an instrument other than SYMBOL-USD */
const ALIAS: Record<string, string> = { PAXG: "XAU.CMD" };

let fxTimer: ReturnType<typeof setInterval> | null = null;
async function refreshFx() {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    const body = (await res.json()) as { result: string; rates: Record<string, number> };
    if (body.result !== "success") return;
    for (const c of Object.keys(FX_TO_USD)) if (body.rates[c] > 0) FX_TO_USD[c] = 1 / body.rates[c];
    const ngn = useMarket.getState().quotes["USDNGN.FX"];
    if (ngn && body.rates.NGN) useMarket.setState((s) => ({ quotes: { ...s.quotes, "USDNGN.FX": { ...ngn, price: body.rates.NGN, ts: Date.now() } }, live: { ...s.live, "USDNGN.FX": true } }));
  } catch {
    /* keep previous rates */
  }
}

let timer: ReturnType<typeof setInterval> | null = null;
let stopFeed: (() => void) | null = null;

export const useMarket = create<MarketState>((set, get) => ({
  quotes: initialQuotes(),
  live: {},
  feedStatus: "connecting",
  running: false,
  tick: () => {
    const { live } = get();
    const quotes = { ...get().quotes };
    const now = Date.now();
    for (const i of INSTRUMENTS) {
      if (live[i.id] || Math.random() > 0.45) continue;
      const q = quotes[i.id];
      // amplified so movement is visible in the demo
      const step = i.vol * 0.012 * (Math.random() * 2 - 1) * (Math.random() < 0.05 ? 4 : 1);
      // mean-revert toward the seed to avoid drifting away during long sessions
      const revert = (i.price - q.price) / i.price * 0.002;
      const price = Math.max(q.price * (1 + step + revert), i.price * 0.05);
      quotes[i.id] = {
        ...q,
        price,
        high24: Math.max(q.high24, price),
        low24: Math.min(q.low24, price),
        volume24: q.volume24 + Math.random() * q.volume24 * 0.0004,
        dir: price > q.price ? 1 : price < q.price ? -1 : 0,
        ts: now,
      };
    }
    set({ quotes });
  },
  applyLive: (ticks) => {
    const quotes = { ...get().quotes };
    const live = { ...get().live };
    const now = Date.now();
    for (const t of ticks) {
      const id = ALIAS[t.symbol] ?? `${t.symbol}-USD`;
      const prev = quotes[id];
      if (!prev) continue;
      live[id] = true;
      quotes[id] = {
        price: t.price,
        open24: t.open24,
        high24: Math.max(t.high24, t.price),
        low24: Math.min(t.low24, t.price),
        volume24: t.volume24,
        dir: t.price > prev.price ? 1 : t.price < prev.price ? -1 : prev.dir,
        ts: now,
      };
    }
    set({ quotes, live });
  },
  start: () => {
    if (timer) return;
    timer = setInterval(() => get().tick(), 1600);
    stopFeed = startCryptoFeed(CRYPTO_SYMBOLS, (t) => get().applyLive(t), (feedStatus) => set({ feedStatus }));
    void refreshFx();
    fxTimer = setInterval(refreshFx, 600_000);
    set({ running: true });
  },
}));

export const useQuote = (id: string) => useMarket((s) => s.quotes[id]);
export const useIsLive = (id: string) => useMarket((s) => !!s.live[id]);

export const changePct = (q?: Quote) => (q ? q.price / q.open24 - 1 : 0);

export const getPrice = (id: string) => useMarket.getState().quotes[id]?.price ?? INSTRUMENT_MAP[id]?.price ?? 0;

/** Look up the USD price of a crypto/fiat symbol, e.g. BTC → BTC-USD */
export const assetPriceUSD = (asset: string): number => {
  const q = useMarket.getState().quotes[`${asset}-USD`];
  return q ? q.price : 0;
};

/** Stop timers and sockets (used by Vite hot reload) */
export function stopMarket() {
  if (timer) clearInterval(timer);
  timer = null;
  if (fxTimer) clearInterval(fxTimer);
  fxTimer = null;
  stopFeed?.();
  stopFeed = null;
}
if (import.meta.hot) import.meta.hot.dispose(stopMarket);
