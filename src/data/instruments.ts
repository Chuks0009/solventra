/**
 * Instrument catalogue (DEMO).
 *
 * In production this catalogue is discovered dynamically from brokerage,
 * exchange and market-data providers through the provider abstraction layer
 * (see src/lib/providers.ts). Prices here are simulated seeds only.
 */

export type AssetClass =
  | "crypto"
  | "stock"
  | "etf"
  | "forex"
  | "commodity"
  | "bond"
  | "future";

export interface Instrument {
  id: string; // unique instrument id, never just a symbol
  symbol: string;
  name: string;
  assetClass: AssetClass;
  quote: string; // quote currency
  price: number; // simulated seed price
  vol: number; // simulated daily volatility (fraction)
  exchange: string;
  region: "US" | "UK" | "EU" | "Asia" | "Africa" | "Global" | "EM";
  sector?: string;
  category?: string;
  decimals: number;
  color: string;
  networks?: string[];
  meta?: Record<string, string | number>;
}

const c = (
  symbol: string,
  name: string,
  price: number,
  color: string,
  category: string,
  networks: string[],
  vol = 0.035,
): Instrument => ({
  id: `${symbol}-USD`,
  symbol,
  name,
  assetClass: "crypto",
  quote: "USD",
  price,
  vol,
  exchange: "Solventra Crypto (Demo)",
  region: "Global",
  category,
  decimals: price < 1 ? 4 : 2,
  color,
  networks,
});

const s = (
  symbol: string,
  name: string,
  price: number,
  exchange: string,
  region: Instrument["region"],
  sector: string,
  color: string,
  quote = "USD",
  meta?: Instrument["meta"],
): Instrument => ({
  id: `${symbol}.${exchange}`,
  symbol,
  name,
  assetClass: "stock",
  quote,
  price,
  vol: 0.016,
  exchange,
  region,
  sector,
  decimals: 2,
  color,
  meta,
});

const e = (
  symbol: string,
  name: string,
  price: number,
  category: string,
  expense: number,
  benchmark: string,
  color: string,
): Instrument => ({
  id: `${symbol}.ETF`,
  symbol,
  name,
  assetClass: "etf",
  quote: "USD",
  price,
  vol: 0.011,
  exchange: "NYSE Arca",
  region: "US",
  category,
  decimals: 2,
  color,
  meta: { "Expense ratio": `${expense.toFixed(2)}%`, Benchmark: benchmark },
});

const fx = (base: string, quote: string, price: number, kind: string, decimals = 5): Instrument => ({
  id: `${base}${quote}.FX`,
  symbol: `${base}/${quote}`,
  name: `${base} / ${quote}`,
  assetClass: "forex",
  quote,
  price,
  vol: kind === "Exotic" ? 0.009 : 0.005,
  exchange: "OTC FX (Demo LP)",
  region: "Global",
  category: kind,
  decimals,
  color: "#7c8cff",
});

const cm = (
  symbol: string,
  name: string,
  price: number,
  unit: string,
  category: string,
  color: string,
  vol = 0.013,
): Instrument => ({
  id: `${symbol}.CMD`,
  symbol,
  name,
  assetClass: "commodity",
  quote: "USD",
  price,
  vol,
  exchange: "Spot (Demo)",
  region: "Global",
  category,
  decimals: 2,
  color,
  meta: { Unit: unit },
});

const b = (
  symbol: string,
  name: string,
  price: number,
  coupon: number,
  ytm: number,
  maturity: string,
  rating: string,
  issuer: string,
  region: Instrument["region"],
): Instrument => ({
  id: `${symbol}.BOND`,
  symbol,
  name,
  assetClass: "bond",
  quote: "USD",
  price,
  vol: 0.003,
  exchange: "OTC Fixed Income (Demo)",
  region,
  category: issuer,
  decimals: 3,
  color: "#9aa4b8",
  meta: { Coupon: `${coupon.toFixed(3)}%`, "Yield to maturity": `${ytm.toFixed(2)}%`, Maturity: maturity, Rating: rating },
});

const f = (
  symbol: string,
  name: string,
  price: number,
  multiplier: number,
  expiry: string,
  margin: number,
  category: string,
): Instrument => ({
  id: `${symbol}.FUT`,
  symbol,
  name,
  assetClass: "future",
  quote: "USD",
  price,
  vol: 0.012,
  exchange: "CME (Demo)",
  region: "US",
  category,
  decimals: 2,
  color: "#5ac8fa",
  meta: {
    Multiplier: multiplier,
    Expiry: expiry,
    "Initial margin": `$${margin.toLocaleString()}`,
    "Maintenance margin": `$${Math.round(margin * 0.9).toLocaleString()}`,
    Settlement: category === "Index" ? "Cash" : "Physical",
  },
});

export const INSTRUMENTS: Instrument[] = [
  // ── Crypto ────────────────────────────────────────────────
  c("BTC", "Bitcoin", 96420.5, "#f7931a", "Layer 1", ["Bitcoin", "Lightning (soon)"]),
  c("ETH", "Ethereum", 3384.2, "#8c8cff", "Layer 1", ["Ethereum", "Arbitrum", "Optimism", "Base"]),
  c("SOL", "Solana", 187.4, "#14f195", "Layer 1", ["Solana"], 0.05),
  c("XRP", "XRP", 2.31, "#cfd4dc", "Payments", ["XRP Ledger"], 0.05),
  c("BNB", "BNB", 702.6, "#f3ba2f", "Exchange token", ["BNB Smart Chain"]),
  c("ADA", "Cardano", 0.94, "#3468d1", "Layer 1", ["Cardano"], 0.05),
  c("DOGE", "Dogecoin", 0.318, "#c2a633", "Meme", ["Dogecoin"], 0.06),
  c("TRX", "TRON", 0.252, "#ff3b30", "Layer 1", ["TRON"]),
  c("AVAX", "Avalanche", 41.2, "#e84142", "Layer 1", ["Avalanche C-Chain"], 0.055),
  c("LINK", "Chainlink", 23.6, "#2a5ada", "Infrastructure", ["Ethereum", "Arbitrum"], 0.05),
  c("DOT", "Polkadot", 7.82, "#e6007a", "Layer 0", ["Polkadot"], 0.05),
  c("LTC", "Litecoin", 104.3, "#bfbbbb", "Payments", ["Litecoin"]),
  c("BCH", "Bitcoin Cash", 468.9, "#8dc351", "Payments", ["Bitcoin Cash"]),
  c("XLM", "Stellar", 0.41, "#d6d6d6", "Payments", ["Stellar"], 0.05),
  c("TON", "Toncoin", 5.64, "#0098ea", "Layer 1", ["TON"], 0.05),
  c("SUI", "Sui", 4.12, "#4da2ff", "Layer 1", ["Sui"], 0.065),
  c("APT", "Aptos", 9.84, "#e6e6e6", "Layer 1", ["Aptos"], 0.06),
  c("NEAR", "Near Protocol", 5.21, "#9ea3a8", "AI / Layer 1", ["NEAR"], 0.06),
  c("UNI", "Uniswap", 13.4, "#ff007a", "DeFi", ["Ethereum", "Arbitrum", "Optimism", "Base"], 0.055),
  c("AAVE", "Aave", 312.7, "#b6509e", "DeFi", ["Ethereum", "Polygon", "Arbitrum"], 0.055),
  c("ATOM", "Cosmos", 7.06, "#6f7390", "Interoperability", ["Cosmos Hub"], 0.05),
  c("ETC", "Ethereum Classic", 27.9, "#3ab83a", "Layer 1", ["Ethereum Classic"]),
  c("FIL", "Filecoin", 5.38, "#0090ff", "Storage", ["Filecoin"], 0.055),
  c("ARB", "Arbitrum", 0.78, "#28a0f0", "Layer 2", ["Arbitrum"], 0.06),
  c("OP", "Optimism", 1.92, "#ff0420", "Layer 2", ["Optimism"], 0.06),
  c("ICP", "Internet Computer", 10.4, "#29abe2", "Infrastructure", ["ICP"], 0.06),
  c("USDC", "USD Coin", 1.0, "#2775ca", "Stablecoin", ["Ethereum", "Solana", "Base", "Arbitrum", "Polygon"], 0.0004),
  c("USDT", "Tether USD", 1.0, "#26a17b", "Stablecoin", ["Ethereum", "TRON", "Solana", "BNB Smart Chain"], 0.0004),

  // ── Stocks ────────────────────────────────────────────────
  s("AAPL", "Apple Inc.", 248.3, "NASDAQ", "US", "Technology", "#a2aaad", "USD", { "Market cap": "$3.74T", "P/E": 37.8, "Dividend yield": "0.40%" }),
  s("MSFT", "Microsoft Corp.", 447.2, "NASDAQ", "US", "Technology", "#00a4ef", "USD", { "Market cap": "$3.32T", "P/E": 36.9, "Dividend yield": "0.72%" }),
  s("NVDA", "NVIDIA Corp.", 134.7, "NASDAQ", "US", "Semiconductors", "#76b900", "USD", { "Market cap": "$3.30T", "P/E": 53.1, "Dividend yield": "0.03%" }),
  s("AMZN", "Amazon.com Inc.", 226.4, "NASDAQ", "US", "Consumer", "#ff9900", "USD", { "Market cap": "$2.38T", "P/E": 48.2, "Dividend yield": "—" }),
  s("GOOGL", "Alphabet Inc. Class A", 192.1, "NASDAQ", "US", "Communication", "#4285f4", "USD", { "Market cap": "$2.36T", "P/E": 25.4, "Dividend yield": "0.42%" }),
  s("META", "Meta Platforms Inc.", 612.8, "NASDAQ", "US", "Communication", "#0866ff", "USD", { "Market cap": "$1.55T", "P/E": 28.7, "Dividend yield": "0.33%" }),
  s("TSLA", "Tesla Inc.", 421.6, "NASDAQ", "US", "Automotive", "#e31937", "USD", { "Market cap": "$1.35T", "P/E": 112.4, "Dividend yield": "—" }),
  s("JPM", "JPMorgan Chase & Co.", 242.9, "NYSE", "US", "Financials", "#7a6a53", "USD", { "Market cap": "$684B", "P/E": 13.4, "Dividend yield": "2.06%" }),
  s("V", "Visa Inc.", 318.5, "NYSE", "US", "Financials", "#1a1f71", "USD", { "Market cap": "$620B", "P/E": 32.1, "Dividend yield": "0.74%" }),
  s("KO", "Coca-Cola Co.", 62.4, "NYSE", "US", "Consumer Staples", "#f40009", "USD", { "Market cap": "$269B", "P/E": 25.0, "Dividend yield": "3.11%" }),
  s("ASML", "ASML Holding", 712.3, "Euronext", "EU", "Semiconductors", "#10069f", "EUR", { "Market cap": "€281B", "P/E": 34.2, "Dividend yield": "0.88%" }),
  s("SAP", "SAP SE", 236.8, "XETRA", "EU", "Technology", "#0faaff", "EUR", { "Market cap": "€276B", "P/E": 95.1, "Dividend yield": "0.93%" }),
  s("HSBA", "HSBC Holdings", 7.84, "LSE", "UK", "Financials", "#db0011", "GBP", { "Market cap": "£141B", "P/E": 8.1, "Dividend yield": "6.4%" }),
  s("SHEL", "Shell plc", 25.6, "LSE", "UK", "Energy", "#fbce07", "GBP", { "Market cap": "£158B", "P/E": 12.6, "Dividend yield": "4.2%" }),
  s("7203", "Toyota Motor Corp.", 2780, "TSE", "Asia", "Automotive", "#eb0a1e", "JPY", { "Market cap": "¥44.2T", "P/E": 8.9, "Dividend yield": "2.8%" }),
  s("TSM", "Taiwan Semiconductor (ADR)", 204.6, "NYSE", "Asia", "Semiconductors", "#cc0000", "USD", { "Market cap": "$1.06T", "P/E": 30.2, "Dividend yield": "1.2%" }),
  s("MTNN", "MTN Nigeria", 214.5, "NGX", "Africa", "Telecoms", "#ffcb05", "NGN", { "Market cap": "₦4.37T", "P/E": "—", "Dividend yield": "—" }),
  s("DANGCEM", "Dangote Cement", 478.0, "NGX", "Africa", "Materials", "#c8102e", "NGN", { "Market cap": "₦8.14T", "P/E": 21.3, "Dividend yield": "6.3%" }),
  s("NPN", "Naspers Ltd.", 4120, "JSE", "Africa", "Technology", "#0057b8", "ZAR", { "Market cap": "R689B", "P/E": 14.8, "Dividend yield": "0.2%" }),
  s("BABA", "Alibaba Group (ADR)", 86.2, "NYSE", "EM", "Consumer", "#ff6a00", "USD", { "Market cap": "$207B", "P/E": 17.6, "Dividend yield": "1.1%" }),

  // ── ETFs ──────────────────────────────────────────────────
  e("SPY", "SPDR S&P 500 ETF Trust", 604.2, "Index", 0.0945, "S&P 500", "#d0d6e0"),
  e("QQQ", "Invesco QQQ Trust", 527.9, "Technology", 0.2, "Nasdaq-100", "#2ec4b6"),
  e("VTI", "Vanguard Total Stock Market", 301.4, "Equity", 0.03, "CRSP US Total Market", "#96151d"),
  e("SCHD", "Schwab US Dividend Equity", 28.6, "Dividend", 0.06, "DJ US Dividend 100", "#00a0df"),
  e("VWO", "Vanguard FTSE Emerging Markets", 44.9, "Emerging markets", 0.08, "FTSE EM All Cap", "#a4343a"),
  e("EFA", "iShares MSCI EAFE", 79.3, "International", 0.33, "MSCI EAFE", "#555"),
  e("AGG", "iShares Core US Aggregate Bond", 98.1, "Bond", 0.03, "Bloomberg US Agg", "#8e9aaf"),
  e("TLT", "iShares 20+ Year Treasury", 91.7, "Bond", 0.15, "ICE US Treasury 20+", "#6c7a89"),
  e("GLD", "SPDR Gold Shares", 245.6, "Gold", 0.4, "LBMA Gold Price PM", "#d4af37"),
  e("SLV", "iShares Silver Trust", 27.8, "Silver", 0.5, "LBMA Silver Price", "#c0c0c0"),
  e("BOTZ", "Global X Robotics & AI", 33.2, "Artificial intelligence", 0.68, "Indxx Global Robotics & AI", "#7b61ff"),
  e("IBIT", "iShares Bitcoin Trust", 54.6, "Crypto-linked", 0.25, "CF Bitcoin Reference Rate", "#f7931a"),

  // ── Forex ─────────────────────────────────────────────────
  fx("EUR", "USD", 1.0512, "Major"),
  fx("GBP", "USD", 1.2684, "Major"),
  fx("USD", "JPY", 153.42, "Major", 3),
  fx("USD", "CHF", 0.8921, "Major"),
  fx("AUD", "USD", 0.6371, "Major"),
  fx("USD", "CAD", 1.4213, "Major"),
  fx("NZD", "USD", 0.5764, "Major"),
  fx("EUR", "GBP", 0.8288, "Minor"),
  fx("GBP", "JPY", 194.61, "Minor", 3),
  fx("EUR", "JPY", 161.27, "Minor", 3),
  fx("USD", "NGN", 1548.2, "Exotic", 2),
  fx("USD", "ZAR", 18.12, "Exotic", 4),

  // ── Commodities & metals ─────────────────────────────────
  cm("XAU", "Gold", 2652.4, "troy oz", "Precious metals", "#d4af37"),
  cm("XAG", "Silver", 30.62, "troy oz", "Precious metals", "#c0c0c0", 0.018),
  cm("XPT", "Platinum", 948.3, "troy oz", "Precious metals", "#e5e4e2", 0.017),
  cm("XPD", "Palladium", 982.1, "troy oz", "Precious metals", "#b0b7bd", 0.022),
  cm("WTI", "WTI Crude Oil", 70.84, "barrel", "Energy", "#2b2b2b", 0.02),
  cm("BRENT", "Brent Crude Oil", 74.12, "barrel", "Energy", "#3a3a3a", 0.02),
  cm("NG", "Natural Gas", 3.42, "MMBtu", "Energy", "#4fc3f7", 0.035),
  cm("HG", "Copper", 4.18, "lb", "Industrial metals", "#b87333"),
  cm("ZC", "Corn", 4.47, "bushel", "Agriculture", "#f2c14e"),
  cm("ZW", "Wheat", 5.52, "bushel", "Agriculture", "#d9b26f"),

  // ── Fixed income ─────────────────────────────────────────
  b("UST2Y", "US Treasury 2-Year Note", 99.82, 4.25, 4.31, "2028-11-30", "AA+", "Government", "US"),
  b("UST10Y", "US Treasury 10-Year Note", 98.41, 4.25, 4.45, "2036-11-15", "AA+", "Government", "US"),
  b("UST30Y", "US Treasury 30-Year Bond", 96.12, 4.5, 4.66, "2056-11-15", "AA+", "Government", "US"),
  b("GILT10", "UK Gilt 10-Year", 97.3, 4.125, 4.47, "2036-07-22", "AA", "Government", "UK"),
  b("BUND10", "German Bund 10-Year", 100.6, 2.6, 2.53, "2036-08-15", "AAA", "Government", "EU"),
  b("FGN33", "FGN Eurobond 2033", 88.4, 7.375, 9.62, "2033-09-28", "B-", "Sovereign", "Africa"),
  b("AAPL31", "Apple Inc. 2031 Senior Note", 97.9, 3.85, 4.38, "2031-05-04", "AA+", "Corporate", "US"),
  b("TBILL3M", "US Treasury Bill 3-Month", 98.93, 0, 4.29, "2027-03-18", "AA+", "Government", "US"),

  // ── Futures ───────────────────────────────────────────────
  f("ES", "E-mini S&P 500 (Mar 27)", 6058.25, 50, "2027-03-19", 13200, "Index"),
  f("NQ", "E-mini Nasdaq-100 (Mar 27)", 21604.5, 20, "2027-03-19", 19800, "Index"),
  f("YM", "E-mini Dow (Mar 27)", 43812, 5, "2027-03-19", 9900, "Index"),
  f("CL", "Crude Oil (Feb 27)", 70.92, 1000, "2027-01-20", 6100, "Energy"),
  f("GC", "Gold (Feb 27)", 2668.9, 100, "2027-02-24", 11000, "Metals"),
  f("6E", "Euro FX (Mar 27)", 1.0548, 125000, "2027-03-15", 2600, "Currency"),
  f("ZN", "10-Year T-Note (Mar 27)", 109.84, 1000, "2027-03-19", 2200, "Interest rate"),
  f("ZS", "Soybeans (Jan 27)", 9.86, 5000, "2027-01-14", 2100, "Agriculture"),
];

export const INSTRUMENT_MAP: Record<string, Instrument> = Object.fromEntries(
  INSTRUMENTS.map((i) => [i.id, i]),
);

export const ASSET_CLASS_LABEL: Record<AssetClass, string> = {
  crypto: "Crypto",
  stock: "Stocks",
  etf: "ETFs",
  forex: "Forex",
  commodity: "Commodities",
  bond: "Fixed income",
  future: "Futures",
};

export const ASSET_CLASS_COLOR: Record<AssetClass, string> = {
  crypto: "hsl(258 92% 66%)",
  stock: "hsl(155 68% 58%)",
  etf: "hsl(199 89% 60%)",
  forex: "hsl(38 92% 58%)",
  commodity: "hsl(45 75% 55%)",
  bond: "hsl(220 12% 62%)",
  future: "hsl(330 80% 66%)",
};

/** FX reference rates to USD (simulated) for portfolio consolidation. */
export const FX_TO_USD: Record<string, number> = {
  USD: 1,
  EUR: 1.0512,
  GBP: 1.2684,
  NGN: 1 / 1548.2,
  AED: 0.2723,
  CHF: 1 / 0.8921,
  CAD: 1 / 1.4213,
  AUD: 0.6371,
  NZD: 0.5764,
  JPY: 1 / 153.42,
  SGD: 0.7392,
  ZAR: 1 / 18.12,
  KES: 1 / 129.2,
  GHS: 1 / 15.4,
};

export const FIAT_CURRENCIES = Object.keys(FX_TO_USD);

export const CURRENCY_META: Record<string, { name: string; flag: string; symbol: string }> = {
  USD: { name: "US Dollar", flag: "🇺🇸", symbol: "$" },
  EUR: { name: "Euro", flag: "🇪🇺", symbol: "€" },
  GBP: { name: "British Pound", flag: "🇬🇧", symbol: "£" },
  NGN: { name: "Nigerian Naira", flag: "🇳🇬", symbol: "₦" },
  AED: { name: "UAE Dirham", flag: "🇦🇪", symbol: "د.إ" },
  CHF: { name: "Swiss Franc", flag: "🇨🇭", symbol: "Fr" },
  CAD: { name: "Canadian Dollar", flag: "🇨🇦", symbol: "C$" },
  AUD: { name: "Australian Dollar", flag: "🇦🇺", symbol: "A$" },
  NZD: { name: "New Zealand Dollar", flag: "🇳🇿", symbol: "NZ$" },
  JPY: { name: "Japanese Yen", flag: "🇯🇵", symbol: "¥" },
  SGD: { name: "Singapore Dollar", flag: "🇸🇬", symbol: "S$" },
  ZAR: { name: "South African Rand", flag: "🇿🇦", symbol: "R" },
  KES: { name: "Kenyan Shilling", flag: "🇰🇪", symbol: "KSh" },
  GHS: { name: "Ghanaian Cedi", flag: "🇬🇭", symbol: "₵" },
};

export const toUSD = (amount: number, currency: string) => amount * (FX_TO_USD[currency] ?? 1);
