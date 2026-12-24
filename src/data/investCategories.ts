import { Gem, PieChart, Landmark, ScrollText, PiggyBank, Building2, Wheat, Sun, BarChart3, Bitcoin, type LucideIcon } from "lucide-react";

export interface InvestCategory {
  slug: string;
  label: string;
  short: string;
  description: string;
  icon: LucideIcon;
  image: string;
  /** Categories traded on the exchange rather than through investment products. */
  tradeLink?: string;
}

/** Slugs match investment_products.category in the database. */
export const INVEST_CATEGORIES: InvestCategory[] = [
  { slug: "gold", label: "Gold", short: "Own gold from $10", description: "Buy and sell gold at the live market price, backed by vaulted bullion.", icon: Gem, image: "/images/gold.jpg" },
  { slug: "mutual-funds", label: "Mutual funds", short: "Money market, balanced, equity", description: "Professionally managed funds, from low-risk money market to growth-focused equity funds.", icon: PieChart, image: "/images/managed.jpg" },
  { slug: "treasury-bills", label: "Treasury bills", short: "91, 182 and 364 days", description: "Short-term Federal Government of Nigeria debt with a fixed return at maturity.", icon: Landmark, image: "/images/treasury.jpg" },
  { slug: "bonds", label: "Bonds", short: "FGN savings bonds, Eurobonds", description: "Government and dollar bonds that pay a fixed rate over a longer term.", icon: ScrollText, image: "/images/towers.jpg" },
  { slug: "fixed-deposits", label: "Fixed deposits", short: "Lock funds for a fixed rate", description: "Lock your naira for 30 to 180 days and earn a guaranteed rate from a partner bank.", icon: PiggyBank, image: "/images/street.jpg" },
  { slug: "real-estate", label: "Real estate", short: "Rental income from property", description: "Fractional exposure to income-producing property without buying a whole building.", icon: Building2, image: "/images/residential.jpg" },
  { slug: "agriculture", label: "Agriculture", short: "Finance crop cycles", description: "Fund farm production cycles and share in the harvest proceeds.", icon: Wheat, image: "/images/farmland.jpg" },
  { slug: "renewable-energy", label: "Renewable energy", short: "Solar lease income", description: "Finance solar installations and earn from the lease payments.", icon: Sun, image: "/images/solar.jpg" },
  { slug: "index-funds", label: "Index funds", short: "Global stock market trackers", description: "Track the world's largest companies through a single low-cost fund.", icon: BarChart3, image: "/images/candles.jpg" },
  { slug: "crypto", label: "Crypto", short: "Bitcoin, Ethereum and 25+ coins", description: "Trade the leading cryptocurrencies at live exchange prices.", icon: Bitcoin, image: "/images/bitcoin.jpg", tradeLink: "/app/trade?symbol=BTC-USD" },
];

export const CATEGORY_MAP = Object.fromEntries(INVEST_CATEGORIES.map((c) => [c.slug, c]));
