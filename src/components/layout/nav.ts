import {
  LayoutDashboard, LineChart, ArrowLeftRight, Briefcase, PieChart, Wallet, Landmark, Sprout, Newspaper,
  FileText, ShieldCheck, Bell, LifeBuoy, Settings, Shield, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  icon?: LucideIcon;
  children?: NavItem[];
  badge?: "notifications" | "orders";
}

export const NAV: NavItem[] = [
  { label: "Overview", to: "/app", icon: LayoutDashboard },
  {
    label: "Markets",
    to: "/app/markets",
    icon: LineChart,
    children: [
      { label: "All markets", to: "/app/markets" },
      { label: "Crypto", to: "/app/markets?class=crypto" },
      { label: "Stocks", to: "/app/markets?class=stock" },
      { label: "ETFs", to: "/app/markets?class=etf" },
      { label: "Forex", to: "/app/markets?class=forex" },
      { label: "Commodities", to: "/app/markets?class=commodity" },
      { label: "Fixed income", to: "/app/markets?class=bond" },
      { label: "Futures", to: "/app/markets?class=future" },
    ],
  },
  {
    label: "Trade",
    to: "/app/trade",
    icon: ArrowLeftRight,
    badge: "orders",
    children: [
      { label: "Crypto spot", to: "/app/trade?symbol=BTC-USD" },
      { label: "Stocks & ETFs", to: "/app/trade?symbol=NVDA.NASDAQ" },
      { label: "Forex", to: "/app/trade?symbol=EURUSD.FX" },
      { label: "Futures", to: "/app/trade?symbol=ES.FUT" },
      { label: "Options", to: "/app/options" },
    ],
  },
  { label: "Invest", to: "/app/invest", icon: Briefcase },
  { label: "Portfolio", to: "/app/portfolio", icon: PieChart },
  { label: "Wallets", to: "/app/wallets", icon: Wallet },
  { label: "Accounts", to: "/app/accounts", icon: Landmark },
  { label: "Earn", to: "/app/earn", icon: Sprout },
  { label: "Research", to: "/app/research", icon: Newspaper },
  { label: "Reports", to: "/app/reports", icon: FileText },
  { label: "Notifications", to: "/app/notifications", icon: Bell, badge: "notifications" },
  { label: "Security", to: "/app/security", icon: ShieldCheck },
];

export const NAV_BOTTOM: NavItem[] = [
  { label: "Support", to: "/app/support", icon: LifeBuoy },
  { label: "Settings", to: "/app/settings", icon: Settings },
];

export const ADMIN_NAV: NavItem = { label: "Admin console", to: "/admin", icon: Shield };
