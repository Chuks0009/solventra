import { useMemo } from "react";
import { useAccount, balancesOf, holdingValue, isMarginProduct, multiplierOf, marginUsed, type Position } from "@/store/account";
import { useMarket, changePct } from "@/store/market";
import { INSTRUMENT_MAP, FX_TO_USD, toUSD, type Instrument, type AssetClass } from "@/data/instruments";

export interface Holding {
  inst: Instrument;
  qty: number;
  price: number;
  valueUSD: number;
  costUSD: number;
  pnlUSD: number;
  pnlPct: number;
  change24: number;
  dayPnlUSD: number;
  weight: number;
}

export interface MarginHolding {
  inst: Instrument;
  pos: Position;
  price: number;
  unrealizedUSD: number;
  margin: number;
}

export function usePortfolio() {
  const ledger = useAccount((s) => s.ledger);
  const positions = useAccount((s) => s.positions);
  const investments = useAccount((s) => s.holdings);
  const products = useAccount((s) => s.products);
  const quotes = useMarket((s) => s.quotes);

  return useMemo(() => {
    const bal = balancesOf(ledger, "user");
    const pending = balancesOf(ledger, "user:pending");
    const cash: { currency: string; amount: number; usd: number }[] = [];
    const holdings: Holding[] = [];

    for (const [asset, qty] of Object.entries(bal)) {
      if (FX_TO_USD[asset] !== undefined) {
        cash.push({ currency: asset, amount: qty, usd: toUSD(qty, asset) });
        continue;
      }
      const inst = INSTRUMENT_MAP[asset] ?? INSTRUMENT_MAP[`${asset}-USD`];
      if (!inst || qty <= 1e-12) continue;
      const q = quotes[inst.id];
      const price = q?.price ?? inst.price;
      const fx = FX_TO_USD[inst.quote] ?? 1;
      const valueUSD = qty * price * fx;
      const pos = positions[inst.id];
      const costUSD = pos ? qty * pos.avgPrice * fx : valueUSD;
      const ch = changePct(q);
      holdings.push({
        inst, qty, price, valueUSD, costUSD, pnlUSD: valueUSD - costUSD, pnlPct: costUSD ? valueUSD / costUSD - 1 : 0,
        change24: ch, dayPnlUSD: valueUSD - valueUSD / (1 + ch), weight: 0,
      });
    }

    const margin: MarginHolding[] = [];
    for (const [id, pos] of Object.entries(positions)) {
      const inst = INSTRUMENT_MAP[id];
      if (!inst || !isMarginProduct(inst) || !pos.qty) continue;
      const price = quotes[id]?.price ?? inst.price;
      const unrealizedUSD = (price - pos.avgPrice) * pos.qty * multiplierOf(inst) * (FX_TO_USD[inst.quote] ?? 1);
      margin.push({ inst, pos, price, unrealizedUSD, margin: 0 });
    }
    const marginUsedUSD = marginUsed(positions);

    let investedProductsUSD = 0;
    // Investment products at current value (live gold price, accrued interest, published NAV).
    const productMap = Object.fromEntries(products.map((p) => [p.id, p]));
    for (const h of investments) if (h.status === "active") investedProductsUSD += toUSD(holdingValue(h, productMap[h.productId]), h.currency);

    const holdingsUSD = holdings.reduce((a, h) => a + h.valueUSD, 0);
    const cashUSD = cash.reduce((a, c) => a + c.usd, 0);
    const unrealizedMargin = margin.reduce((a, m) => a + m.unrealizedUSD, 0);
    const totalUSD = holdingsUSD + cashUSD + investedProductsUSD + unrealizedMargin;
    holdings.forEach((h) => (h.weight = totalUSD ? h.valueUSD / totalUSD : 0));
    holdings.sort((a, b) => b.valueUSD - a.valueUSD);

    const costUSD = holdings.reduce((a, h) => a + h.costUSD, 0);
    const unrealizedUSD = holdingsUSD - costUSD + unrealizedMargin;
    const realizedUSD = Object.entries(positions).reduce((a, [id, p]) => a + p.realized * (FX_TO_USD[INSTRUMENT_MAP[id]?.quote] ?? 1), 0);
    const dayChangeUSD = holdings.reduce((a, h) => a + h.dayPnlUSD, 0);

    const byClass: Partial<Record<AssetClass | "cash" | "products", number>> = {};
    holdings.forEach((h) => (byClass[h.inst.assetClass] = (byClass[h.inst.assetClass] ?? 0) + h.valueUSD));
    byClass.cash = cashUSD;
    if (investedProductsUSD) byClass.products = investedProductsUSD;

    const byRegion: Record<string, number> = {};
    holdings.forEach((h) => (byRegion[h.inst.region] = (byRegion[h.inst.region] ?? 0) + h.valueUSD));
    const byCurrency: Record<string, number> = {};
    holdings.forEach((h) => (byCurrency[h.inst.quote] = (byCurrency[h.inst.quote] ?? 0) + h.valueUSD));
    cash.forEach((c) => (byCurrency[c.currency] = (byCurrency[c.currency] ?? 0) + c.usd));

    return {
      balances: bal,
      pending,
      cash: cash.sort((a, b) => b.usd - a.usd),
      holdings,
      margin,
      marginUsedUSD,
      totalUSD,
      holdingsUSD,
      cashUSD,
      investedProductsUSD,
      costUSD,
      unrealizedUSD,
      realizedUSD,
      dayChangeUSD,
      dayChangePct: totalUSD ? dayChangeUSD / (totalUSD - dayChangeUSD) : 0,
      byClass,
      byRegion,
      byCurrency,
      availableUSD: (bal.USD ?? 0) - marginUsedUSD,
    };
  }, [ledger, positions, quotes, investments, products]);
}
