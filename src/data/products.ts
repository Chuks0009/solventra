/**
 * Investment marketplace & Earn products (DEMO).
 * Every figure is illustrative. Production products must come from
 * authorised partners with full offering documentation.
 */
import type { InvestorClass } from "@/store/account";

export type ProductCategory =
  | "Precious metals"
  | "Fixed income"
  | "Real estate"
  | "Renewable energy"
  | "Agriculture"
  | "Private markets"
  | "Structured products"
  | "Managed portfolios";

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  summary: string;
  yieldLabel: string;
  yieldType: "Historical" | "Target (not guaranteed)" | "Variable" | "Fixed coupon";
  minInvestment: number;
  currency: string;
  term: string;
  liquidity: string;
  risk: 1 | 2 | 3 | 4 | 5;
  structure: string;
  counterparty: string;
  custody: string;
  fees: string;
  eligibility: InvestorClass[];
  raised?: number;
  target?: number;
  gradient: string;
  documents: string[];
}

const ALL: InvestorClass[] = ["retail", "professional", "accredited", "institutional", "corporate"];
const PRO: InvestorClass[] = ["professional", "accredited", "institutional", "corporate"];

export const PRODUCTS: Product[] = [
  {
    id: "allocated-gold",
    name: "Allocated Gold Vault",
    category: "Precious metals",
    summary: "Fractional ownership of LBMA Good Delivery bars, fully allocated and segregated in an independent vault.",
    yieldLabel: "Tracks spot gold",
    yieldType: "Variable",
    minInvestment: 100,
    currency: "USD",
    term: "Open-ended",
    liquidity: "Daily (T+1)",
    risk: 3,
    structure: "Allocated, bailment — client retains legal title to specific bars",
    counterparty: "Vault operator (partner TBC)",
    custody: "Independent vault, Zurich (demo)",
    fees: "0.12% p.a. storage · 0.25% spread",
    eligibility: ALL,
    gradient: "from-amber-400/30 via-yellow-600/10 to-transparent",
    documents: ["Storage & custody agreement", "Bar list methodology", "Redemption terms"],
  },
  {
    id: "tbill-ladder",
    name: "US Treasury Bill Ladder",
    category: "Fixed income",
    summary: "A rolling ladder of 1–6 month US T-bills held in your name via a regulated custodian.",
    yieldLabel: "4.28% current yield",
    yieldType: "Variable",
    minInvestment: 500,
    currency: "USD",
    term: "Rolling 1–6 months",
    liquidity: "Weekly",
    risk: 1,
    structure: "Direct ownership of government securities",
    counterparty: "US Treasury (issuer)",
    custody: "Regulated securities custodian (partner TBC)",
    fees: "0.15% p.a.",
    eligibility: ALL,
    gradient: "from-sky-400/25 via-blue-600/10 to-transparent",
    documents: ["Product key information", "Custody agreement"],
  },
  {
    id: "global-reit",
    name: "Global Listed REIT Basket",
    category: "Real estate",
    summary: "Diversified listed real-estate investment trusts across logistics, data centres and residential.",
    yieldLabel: "3.9% distribution yield (trailing)",
    yieldType: "Historical",
    minInvestment: 250,
    currency: "USD",
    term: "Open-ended",
    liquidity: "Daily (exchange-traded)",
    risk: 3,
    structure: "Listed REIT securities — not direct property ownership",
    counterparty: "Exchange-listed issuers",
    custody: "Brokerage custodian (partner TBC)",
    fees: "0.35% p.a.",
    eligibility: ALL,
    gradient: "from-emerald-400/25 via-teal-600/10 to-transparent",
    documents: ["Basket methodology", "Distribution policy"],
  },
  {
    id: "lekki-residential",
    name: "Lekki Residential Development",
    category: "Real estate",
    summary: "Private project-level interest in a 48-unit residential development. Illiquid until project exit.",
    yieldLabel: "14–18% target IRR",
    yieldType: "Target (not guaranteed)",
    minInvestment: 10_000,
    currency: "USD",
    term: "36 months (est.)",
    liquidity: "Locked until exit",
    risk: 5,
    structure: "Private SPV interest — not a listed security",
    counterparty: "Project sponsor SPV (demo)",
    custody: "SPV share register",
    fees: "1.5% p.a. + 15% carry over 8% hurdle",
    eligibility: PRO,
    raised: 1_840_000,
    target: 3_000_000,
    gradient: "from-fuchsia-400/25 via-purple-600/10 to-transparent",
    documents: ["Private placement memorandum", "SPV articles", "Valuation report", "Risk factors"],
  },
  {
    id: "solar-yield",
    name: "West Africa Solar Infrastructure",
    category: "Renewable energy",
    summary: "Senior notes financing commercial & industrial solar installations under long-term power purchase agreements.",
    yieldLabel: "11.5% fixed coupon",
    yieldType: "Fixed coupon",
    minInvestment: 5_000,
    currency: "USD",
    term: "48 months",
    liquidity: "Locked · quarterly coupons",
    risk: 4,
    structure: "Senior secured notes",
    counterparty: "Project developer (demo)",
    custody: "Note trustee",
    fees: "1.0% p.a.",
    eligibility: PRO,
    raised: 2_400_000,
    target: 5_000_000,
    gradient: "from-yellow-300/25 via-orange-500/10 to-transparent",
    documents: ["Note terms", "PPA summary", "Credit memo", "Risk factors"],
  },
  {
    id: "farmland-fund",
    name: "Sustainable Farmland Fund",
    category: "Agriculture",
    summary: "Diversified farmland and agribusiness exposure with income from leases and crop sales.",
    yieldLabel: "7–9% target net",
    yieldType: "Target (not guaranteed)",
    minInvestment: 2_500,
    currency: "USD",
    term: "5 years",
    liquidity: "Semi-annual redemption window",
    risk: 4,
    structure: "Closed-ended fund units",
    counterparty: "Fund manager (partner TBC)",
    custody: "Fund administrator",
    fees: "1.25% p.a.",
    eligibility: ALL,
    raised: 6_100_000,
    target: 10_000_000,
    gradient: "from-lime-400/25 via-green-600/10 to-transparent",
    documents: ["Fund prospectus", "Annual report"],
  },
  {
    id: "growth-vc",
    name: "Solventra Growth Ventures I",
    category: "Private markets",
    summary: "Venture capital fund targeting Series A–C fintech and AI companies across emerging markets.",
    yieldLabel: "3.0x target MOIC",
    yieldType: "Target (not guaranteed)",
    minInvestment: 25_000,
    currency: "USD",
    term: "10 years",
    liquidity: "Illiquid",
    risk: 5,
    structure: "Limited partnership interest",
    counterparty: "General partner (demo)",
    custody: "Fund administrator",
    fees: "2% management · 20% carry",
    eligibility: ["accredited", "institutional"],
    raised: 18_000_000,
    target: 40_000_000,
    gradient: "from-violet-400/30 via-indigo-600/10 to-transparent",
    documents: ["LPA", "PPM", "Subscription agreement"],
  },
  {
    id: "cap-protected",
    name: "S&P 500 Capital-Protected Note",
    category: "Structured products",
    summary: "100% principal protection at maturity (subject to issuer credit risk) with 70% participation in S&P 500 upside.",
    yieldLabel: "70% upside participation",
    yieldType: "Variable",
    minInvestment: 1_000,
    currency: "USD",
    term: "3 years",
    liquidity: "Secondary market, may be below par",
    risk: 2,
    structure: "Issuer note — protection depends on issuer solvency",
    counterparty: "Investment-grade bank issuer (demo)",
    custody: "Securities custodian",
    fees: "Embedded ~1.1% p.a.",
    eligibility: PRO,
    gradient: "from-slate-300/20 via-slate-600/10 to-transparent",
    documents: ["Term sheet", "KID", "Issuer prospectus"],
  },
  {
    id: "balanced-portfolio",
    name: "Managed Balanced Portfolio",
    category: "Managed portfolios",
    summary: "A diversified 60/40 multi-asset portfolio, rebalanced quarterly to your risk profile.",
    yieldLabel: "7.2% 5-yr annualised (backtest)",
    yieldType: "Historical",
    minInvestment: 1_000,
    currency: "USD",
    term: "Open-ended",
    liquidity: "Daily",
    risk: 3,
    structure: "Discretionary managed account",
    counterparty: "Portfolio manager (partner TBC)",
    custody: "Brokerage custodian",
    fees: "0.45% p.a.",
    eligibility: ALL,
    gradient: "from-primary/30 via-primary/5 to-transparent",
    documents: ["Investment management agreement", "Model methodology"],
  },
];

export interface EarnProduct {
  id: string;
  asset: string;
  name: string;
  kind: "Staking" | "Money market" | "Flexible savings" | "Fixed term" | "Dividend";
  apy: number;
  apyType: "Variable" | "Fixed" | "Historical";
  lockup: string;
  counterparty: string;
  risks: string[];
  min: number;
}

export const EARN: EarnProduct[] = [
  { id: "eth-stake", asset: "ETH", name: "Ethereum staking", kind: "Staking", apy: 0.031, apyType: "Variable", lockup: "Unbonding up to 9 days", counterparty: "Validator operator (partner TBC)", risks: ["Slashing risk", "Smart contract risk", "Price risk"], min: 0.01 },
  { id: "sol-stake", asset: "SOL", name: "Solana staking", kind: "Staking", apy: 0.067, apyType: "Variable", lockup: "~2–3 day deactivation", counterparty: "Validator operator (partner TBC)", risks: ["Slashing risk", "Price risk"], min: 1 },
  { id: "ada-stake", asset: "ADA", name: "Cardano staking", kind: "Staking", apy: 0.029, apyType: "Variable", lockup: "None", counterparty: "Stake pool (partner TBC)", risks: ["Price risk"], min: 10 },
  { id: "usd-mmf", asset: "USD", name: "USD money market fund", kind: "Money market", apy: 0.0431, apyType: "Variable", lockup: "Same-day liquidity", counterparty: "Government MMF (partner TBC)", risks: ["Interest-rate risk", "Not a bank deposit"], min: 10 },
  { id: "usdc-flex", asset: "USDC", name: "USDC flexible yield", kind: "Flexible savings", apy: 0.038, apyType: "Variable", lockup: "None", counterparty: "Lending partner (partner TBC)", risks: ["Counterparty risk", "Stablecoin de-peg risk", "Not a bank deposit"], min: 10 },
  { id: "gbp-fixed", asset: "GBP", name: "GBP 6-month fixed term", kind: "Fixed term", apy: 0.042, apyType: "Fixed", lockup: "6 months", counterparty: "Authorised bank partner (TBC)", risks: ["Early withdrawal not permitted"], min: 100 },
];

/** Editorial photography for each product (royalty-free, bundled in /public/images). */
export const PRODUCT_IMAGES: Record<string, string> = {
  "allocated-gold": "/images/gold.jpg",
  "tbill-ladder": "/images/treasury.jpg",
  "global-reit": "/images/reit.jpg",
  "lekki-residential": "/images/residential.jpg",
  "solar-yield": "/images/solar.jpg",
  "farmland-fund": "/images/farmland.jpg",
  "growth-vc": "/images/ventures.jpg",
  "cap-protected": "/images/structured.jpg",
  "balanced-portfolio": "/images/managed.jpg",
};
