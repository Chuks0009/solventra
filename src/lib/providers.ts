/**
 * Provider abstraction layer (Phase 2 contract).
 *
 * Every external capability is accessed through one of these interfaces so
 * Solventra is never locked to a single vendor. Phase 1 uses the simulated
 * implementations in src/store/market.ts and src/store/account.ts.
 *
 * IMPORTANT: real implementations must run server-side (e.g. Supabase edge
 * functions) — never put API keys, private keys or secrets in frontend code.
 */
import type { Candle, Timeframe } from "./sim";

export interface Quote {
  instrumentId: string;
  bid: number;
  ask: number;
  last: number;
  ts: number;
  source: string; // provider id
  delayed: boolean; // must be shown to users when true
}

export interface MarketDataProvider {
  id: string;
  listInstruments(): Promise<{ id: string; symbol: string; assetClass: string; venue: string }[]>;
  getQuote(instrumentId: string): Promise<Quote>;
  getCandles(instrumentId: string, tf: Timeframe, limit: number): Promise<Candle[]>;
  subscribe(instrumentIds: string[], onQuote: (q: Quote) => void): () => void;
}

export interface ExecutionProvider {
  id: string;
  /** Idempotent by clientOrderId */
  submitOrder(o: {
    clientOrderId: string;
    instrumentId: string;
    side: "buy" | "sell";
    type: "market" | "limit" | "stop" | "stop_limit";
    qty: number;
    limitPrice?: number;
    stopPrice?: number;
    tif: "GTC" | "IOC" | "FOK" | "DAY";
  }): Promise<{ venueOrderId: string; status: "accepted" | "rejected"; reason?: string }>;
  cancelOrder(venueOrderId: string): Promise<void>;
  /** Execution reports drive ledger postings via the backend, never the client */
  onExecutionReport(cb: (r: { venueOrderId: string; status: string; filledQty: number; avgPrice: number; fee: number }) => void): () => void;
}

export interface CustodyProvider {
  id: string;
  getDepositAddress(asset: string, network: string): Promise<{ address: string; memo?: string }>;
  requestWithdrawal(w: { asset: string; network: string; address: string; amount: number; idempotencyKey: string }): Promise<{ id: string; status: string }>;
}

export interface PaymentsProvider {
  id: string;
  createDepositInstruction(currency: string, amount: number): Promise<{ reference: string; details: Record<string, string> }>;
  payout(p: { currency: string; amount: number; beneficiaryId: string; idempotencyKey: string }): Promise<{ id: string; status: string }>;
}

export interface IdentityProvider {
  id: string;
  startVerification(userId: string, level: "basic" | "enhanced" | "kyb"): Promise<{ sessionUrl: string }>;
  getResult(userId: string): Promise<{ status: "pending" | "verified" | "rejected"; checks: string[] }>;
}

export interface ScreeningProvider {
  id: string;
  screenPerson(p: { name: string; dob?: string; country?: string }): Promise<{ sanctions: boolean; pep: boolean; adverseMedia: boolean }>;
  scoreTransaction(t: { amountUSD: number; type: string; counterparty?: string }): Promise<{ score: number; flags: string[] }>;
}

/** Registry — swap implementations per environment / jurisdiction. */
export const providers: {
  marketData?: MarketDataProvider;
  execution?: Record<string, ExecutionProvider>; // keyed by asset class
  custody?: CustodyProvider;
  payments?: PaymentsProvider;
  identity?: IdentityProvider;
  screening?: ScreeningProvider;
} = {};
