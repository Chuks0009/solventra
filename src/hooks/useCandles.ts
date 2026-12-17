import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Instrument } from "@/data/instruments";
import { fetchCandles, isLiveSymbol } from "@/lib/liveFeed";
import { generateCandles, TIMEFRAMES, type Candle, type Timeframe } from "@/lib/sim";
import { useIsLive, useQuote } from "@/store/market";

const hasLiveHistory = (inst?: Instrument) => !!inst && inst.assetClass === "crypto" && isLiveSymbol(inst.symbol);

/** Raw live history for a crypto instrument (undefined while loading or when unavailable). */
function useLiveHistory(inst: Instrument | undefined, tf: Timeframe, count: number) {
  const enabled = hasLiveHistory(inst);
  return useQuery({
    queryKey: ["candles", inst?.symbol, tf, count],
    queryFn: () => fetchCandles(inst!.symbol, tf, count),
    enabled,
    staleTime: Math.min(TIMEFRAMES[tf], 300_000),
    refetchInterval: Math.max(Math.min(TIMEFRAMES[tf], 300_000), 60_000),
    retry: 2,
  }).data;
}

/**
 * Candles for charts. Crypto uses real exchange history with the last candle
 * kept in step with the live price; other instruments (or crypto while the
 * feed is unreachable) use simulated candles ending at the current price.
 */
export function useCandles(inst: Instrument | undefined, tf: Timeframe, count: number): { candles: Candle[]; live: boolean } {
  const q = useQuote(inst?.id ?? "");
  const isLive = useIsLive(inst?.id ?? "");
  const history = useLiveHistory(inst, tf, count);
  const price = q?.price ?? inst?.price ?? 0;
  const priceKey = Math.round(price * 10 ** (inst?.decimals ?? 2));

  return useMemo(() => {
    if (!inst) return { candles: [], live: false };
    if (history?.length && isLive) {
      const step = TIMEFRAMES[tf];
      const out = history.slice();
      const last = out[out.length - 1];
      const bucket = Math.floor(Date.now() / step) * step;
      if (tf !== "1W" && bucket > last.t) {
        out.push({ t: bucket, o: last.c, h: Math.max(last.c, price), l: Math.min(last.c, price), c: price, v: 0 });
        if (out.length > count) out.shift();
      } else {
        out[out.length - 1] = { ...last, c: price, h: Math.max(last.h, price), l: Math.min(last.l, price) };
      }
      return { candles: out, live: true };
    }
    return { candles: generateCandles(inst.id, price, inst.vol, tf, count), live: false };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inst?.id, tf, count, history, isLive, priceKey]);
}

/** Close prices for sparklines from live history, or null when not available (use a fallback). */
export function useSparkline(inst: Instrument | undefined, tf: Timeframe, points: number): number[] | null {
  const { candles, live } = useCandles(hasLiveHistory(inst) ? inst : undefined, tf, points);
  return live ? candles.map((c) => c.c) : null;
}
