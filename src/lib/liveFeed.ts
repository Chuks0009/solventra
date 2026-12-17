/**
 * Live crypto market data from Gate.io's public API (no key needed).
 *
 * Gate.io is used because Binance, Coinbase, OKX, Bybit and KuCoin are
 * blocked by DNS on some networks (including Nigerian ISPs), while
 * api.gateio.ws resolves and allows browser (CORS) access.
 *
 *  • Quotes: one REST snapshot on start, then the `spot.tickers` WebSocket
 *    channel streams updates. If the socket drops, REST polling keeps prices
 *    fresh while it reconnects with backoff.
 *  • Candles: REST `spot/candlesticks`, cached per instrument and timeframe.
 *
 * Prices are quoted in USDT, which is treated as USD.
 */
import type { Candle, Timeframe } from "./sim";

const REST = "https://api.gateio.ws/api/v4";
const WS = "wss://api.gateio.ws/ws/v4/";

/**
 * Symbols not streamed: USDT is the quote currency (always 1 USD), and Gate.io
 * does not list Toncoin (its "GRAM" is a different token). These stay simulated.
 */
const PEGGED = new Set(["USDT", "TON"]);

export const pairFor = (symbol: string) => `${symbol}_USDT`;
export const isLiveSymbol = (symbol: string) => !PEGGED.has(symbol);

export interface LiveTick {
  symbol: string;
  price: number;
  open24: number;
  high24: number;
  low24: number;
  volume24: number; // quote (USD) volume
}

interface GateTicker {
  currency_pair: string;
  last: string;
  change_percentage: string;
  high_24h: string;
  low_24h: string;
  quote_volume: string;
}

function parseTicker(t: GateTicker): LiveTick | null {
  const price = Number(t.last);
  if (!t.currency_pair?.endsWith("_USDT") || !(price > 0)) return null;
  const chg = Number(t.change_percentage) || 0;
  return {
    symbol: t.currency_pair.slice(0, -5),
    price,
    open24: price / (1 + chg / 100),
    high24: Number(t.high_24h) || price,
    low24: Number(t.low_24h) || price,
    volume24: Number(t.quote_volume) || 0,
  };
}

async function fetchTicker(pair: string): Promise<LiveTick | null> {
  const res = await fetch(`${REST}/spot/tickers?currency_pair=${pair}`);
  if (!res.ok) return null;
  const rows = (await res.json()) as GateTicker[];
  return rows[0] ? parseTicker(rows[0]) : null;
}

export type FeedStatus = "connecting" | "live" | "polling" | "offline";

/**
 * Start streaming the given symbols. Returns a stop function.
 * `onTicks` receives batches; `onStatus` reports connection state.
 */
export function startCryptoFeed(
  symbols: string[],
  onTicks: (ticks: LiveTick[]) => void,
  onStatus: (s: FeedStatus) => void,
): () => void {
  const pairs = symbols.filter(isLiveSymbol).map(pairFor);
  let ws: WebSocket | null = null;
  let stopped = false;
  let retry = 0;
  let pingTimer: ReturnType<typeof setInterval> | undefined;
  let pollTimer: ReturnType<typeof setInterval> | undefined;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

  const snapshot = async () => {
    const results = await Promise.allSettled(pairs.map(fetchTicker));
    const ticks = results.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
    if (ticks.length && !stopped) onTicks(ticks);
    return ticks.length > 0;
  };

  const startPolling = () => {
    if (pollTimer || stopped) return;
    pollTimer = setInterval(() => {
      snapshot().then((ok) => !stopped && ws?.readyState !== WebSocket.OPEN && onStatus(ok ? "polling" : "offline"));
    }, 10_000);
  };
  const stopPolling = () => {
    clearInterval(pollTimer);
    pollTimer = undefined;
  };

  // Gate.io tickers push roughly once a second per pair; batch them per frame.
  let pending: LiveTick[] = [];
  let flushQueued = false;
  const queue = (t: LiveTick) => {
    pending.push(t);
    if (flushQueued) return;
    flushQueued = true;
    setTimeout(() => {
      flushQueued = false;
      const batch = pending;
      pending = [];
      if (!stopped && batch.length) onTicks(batch);
    }, 250);
  };

  const connect = () => {
    if (stopped) return;
    onStatus(retry === 0 ? "connecting" : "polling");
    try {
      ws = new WebSocket(WS);
    } catch {
      scheduleReconnect();
      return;
    }
    ws.onopen = () => {
      retry = 0;
      stopPolling();
      onStatus("live");
      // One subscription per pair: Gate.io rejects a whole batch if any pair is unknown.
      for (const p of pairs) ws!.send(JSON.stringify({ time: Math.floor(Date.now() / 1000), channel: "spot.tickers", event: "subscribe", payload: [p] }));
      pingTimer = setInterval(() => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ time: Math.floor(Date.now() / 1000), channel: "spot.ping" })), 20_000);
    };
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data as string);
        if (msg.channel === "spot.tickers" && msg.event === "update" && msg.result) {
          const t = parseTicker(msg.result as GateTicker);
          if (t) queue(t);
        }
      } catch {
        /* ignore malformed frames */
      }
    };
    ws.onclose = () => {
      clearInterval(pingTimer);
      ws = null;
      scheduleReconnect();
    };
    ws.onerror = () => ws?.close();
  };

  const scheduleReconnect = () => {
    if (stopped) return;
    startPolling();
    onStatus("polling");
    const delay = Math.min(30_000, 1000 * 2 ** retry++);
    reconnectTimer = setTimeout(connect, delay);
  };

  onStatus("connecting");
  snapshot().then((ok) => !ok && !stopped && ws?.readyState !== WebSocket.OPEN && onStatus("offline"));
  connect();

  return () => {
    stopped = true;
    clearInterval(pingTimer);
    clearTimeout(reconnectTimer);
    stopPolling();
    ws?.close();
  };
}

/* ── Candles ─────────────────────────────────────────── */

const INTERVAL: Record<Timeframe, string> = {
  "1m": "1m",
  "5m": "5m",
  "15m": "15m",
  "1H": "1h",
  "4H": "4h",
  "1D": "1d",
  "1W": "7d",
};

/**
 * Gate.io row: [unix seconds, quote volume, close, high, low, open, base volume, closed]
 */
export async function fetchCandles(symbol: string, tf: Timeframe, limit: number): Promise<Candle[]> {
  const url = `${REST}/spot/candlesticks?currency_pair=${pairFor(symbol)}&interval=${INTERVAL[tf]}&limit=${Math.min(limit, 1000)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Candles ${res.status}`);
  const rows = (await res.json()) as string[][];
  return rows.map((r) => ({
    t: Number(r[0]) * 1000,
    v: Number(r[6]) || Number(r[1]) || 0,
    c: Number(r[2]),
    h: Number(r[3]),
    l: Number(r[4]),
    o: Number(r[5]),
  }));
}
