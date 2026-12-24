// Shared helpers for Solventra edge functions.
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

/** Service-role client: bypasses RLS, so only use it after checking the caller. */
export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Resolves the signed-in caller from the request's bearer token. */
export async function requireUser(req: Request, db: SupabaseClient) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

/** Unwraps an RPC call, turning database errors into client-facing ones. */
export async function rpc<T = Record<string, unknown>>(db: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/* ── Market prices (Gate.io public API, same source as the app) ───────── */

const GATE = "https://api.gateio.ws/api/v4";

export interface Ticker {
  last: number;
  ask: number;
  bid: number;
}

export async function gateTicker(symbol: string): Promise<Ticker | null> {
  if (symbol === "USDT") return { last: 1, ask: 1, bid: 1 };
  const res = await fetch(`${GATE}/spot/tickers?currency_pair=${encodeURIComponent(symbol)}_USDT`);
  if (!res.ok) return null;
  const rows = (await res.json()) as { last: string; lowest_ask: string; highest_bid: string }[];
  const r = rows?.[0];
  const last = Number(r?.last);
  if (!(last > 0)) return null;
  const ask = Number(r.lowest_ask) > 0 ? Number(r.lowest_ask) : last;
  const bid = Number(r.highest_bid) > 0 ? Number(r.highest_bid) : last;
  return { last, ask, bid };
}

/** Fiat rates, as units of each currency per 1 USD. Cached for 10 minutes. */
let fxCache: { at: number; rates: Record<string, number> } | null = null;
export async function usdRates(): Promise<Record<string, number>> {
  if (fxCache && Date.now() - fxCache.at < 600_000) return fxCache.rates;
  const res = await fetch("https://open.er-api.com/v6/latest/USD");
  if (!res.ok) throw new Error("Exchange rates are unavailable. Try again shortly.");
  const body = (await res.json()) as { result: string; rates: Record<string, number> };
  if (body.result !== "success" || !body.rates?.NGN) throw new Error("Exchange rates are unavailable. Try again shortly.");
  fxCache = { at: Date.now(), rates: body.rates };
  return body.rates;
}

const FIAT = new Set(["USD", "NGN", "EUR", "GBP", "GHS", "KES", "ZAR", "AED", "CAD", "SGD", "JPY", "CHF"]);
export const isFiat = (a: string) => FIAT.has(a);

/** USD value of one unit of a fiat currency or crypto asset. */
export async function usdPerUnit(asset: string): Promise<number> {
  if (asset === "USD") return 1;
  if (isFiat(asset)) {
    const r = (await usdRates())[asset];
    if (!(r > 0)) throw new Error(`No exchange rate for ${asset}.`);
    return 1 / r;
  }
  const t = await gateTicker(asset);
  if (!t) throw new Error(`No price for ${asset}.`);
  return t.last;
}

/** Spread charged on currency conversion. */
export const FX_SPREAD = 0.003;

/* ── Tradable instruments ─────────────────────────────────────────────── */

export interface Tradable {
  id: string;
  symbol: string;
  assetKey: string;
  quote: string;
  feeRate: number;
  priceSymbol: string;
}

/**
 * Instruments with a live server-side price. Everything else (stocks, forex,
 * futures) stays closed until a broker or market-data provider is connected.
 */
export function resolveInstrument(id: string): Tradable | null {
  if (id === "XAU.CMD") return { id, symbol: "XAU", assetKey: "XAU.CMD", quote: "USD", feeRate: 0.0015, priceSymbol: "PAXG" };
  const m = /^([A-Z0-9]{2,10})-USD$/.exec(id);
  if (!m || m[1] === "USDT") return null;
  return { id, symbol: m[1], assetKey: m[1], quote: "USD", feeRate: 0.001, priceSymbol: m[1] };
}
