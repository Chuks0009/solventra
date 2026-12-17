import { Suspense, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Menu, X, ChevronDown } from "lucide-react";
import { Logo } from "@/components/common";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAccount } from "@/store/account";
import { cn } from "@/lib/utils";

type L = { to?: string; label: string; children?: { to: string; label: string }[] };
const LINKS: L[] = [
  { to: "/markets", label: "Markets" },
  {
    label: "Products",
    children: [
      { to: "/trading", label: "Trading services" },
      { to: "/crypto", label: "Cryptocurrency markets" },
      { to: "/securities", label: "Securities markets" },
      { to: "/products", label: "Investment products" },
    ],
  },
  { to: "/institutional", label: "Institutional" },
  { to: "/security", label: "Security" },
  { to: "/fees", label: "Fees" },
  { to: "/about", label: "About" },
];

export default function PublicLayout() {
  const user = useAccount((s) => s.user);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 10);
    on();
    window.addEventListener("scroll", on);
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  return (
    <div className="min-h-screen bg-background">
      <header className={cn("fixed inset-x-0 top-0 z-40 transition-all", scrolled ? "border-b border-border/60 bg-background/75 backdrop-blur-xl" : "bg-transparent")}>
        <div className="container flex h-[72px] items-center gap-8">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex">
            {LINKS.map((l) =>
              l.children ? (
                <DropdownMenu key={l.label}>
                  <DropdownMenuTrigger className="flex items-center gap-1 rounded-lg px-3 py-2 text-[14px] text-muted-foreground hover:text-foreground">{l.label} <ChevronDown className="h-3.5 w-3.5" /></DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56">
                    {l.children.map((c) => <DropdownMenuItem key={c.to} asChild><Link to={c.to}>{c.label}</Link></DropdownMenuItem>)}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <NavLink key={l.to} to={l.to!} className={({ isActive }) => cn("rounded-lg px-3 py-2 text-[14px] transition-colors", isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>{l.label}</NavLink>
              ),
            )}
          </nav>
          <div className="ml-auto hidden items-center gap-2 lg:flex">
            {user ? (
              <Button asChild><Link to="/app">Open dashboard</Link></Button>
            ) : (
              <>
                <Button variant="ghost" asChild><Link to="/login">Sign in</Link></Button>
                <Button asChild><Link to="/register">Open account</Link></Button>
              </>
            )}
          </div>
          <button className="ml-auto lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
        </div>
        {open && (
          <div className="border-t border-border bg-background/95 backdrop-blur-xl lg:hidden">
            <div className="container space-y-1 py-4">
              {LINKS.flatMap((l): L[] => (l.children ? l.children : [l])).map((l) => (
                <Link key={l.to} to={l.to!} className="block rounded-lg px-3 py-2 text-[15px] hover:bg-surface-2">{l.label}</Link>
              ))}
              <div className="grid grid-cols-2 gap-2 pt-3">
                <Button variant="secondary" asChild><Link to="/login">Sign in</Link></Button>
                <Button asChild><Link to="/register">Open account</Link></Button>
              </div>
            </div>
          </div>
        )}
      </header>
      <Suspense fallback={<div className="min-h-screen" />}>
        <Outlet />
      </Suspense>
      <Footer />
    </div>
  );
}

function Footer() {
  const cols = [
    { t: "Markets", l: [["Stocks & ETFs", "/securities"], ["Cryptocurrency", "/crypto"], ["Forex", "/trading"], ["Futures & options", "/trading"], ["Commodities", "/markets"]] },
    { t: "Invest", l: [["Investment products", "/products"], ["Fixed income", "/products"], ["Private markets", "/products"], ["Wealth management", "/products"]] },
    { t: "Company", l: [["About NEXORA", "/about"], ["Institutional", "/institutional"], ["Security & custody", "/security"], ["Contact", "/contact"]] },
    { t: "Legal", l: [["Regulatory disclosures", "/disclosures"], ["Fees", "/fees"], ["Privacy", "/disclosures"], ["Terms", "/disclosures"]] },
  ];
  return (
    <footer className="border-t border-border/60 bg-surface/40">
      <div className="container grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">One Ecosystem. Limitless Investment Opportunities.</p>
        </div>
        {cols.map((c) => (
          <div key={c.t}>
            <div className="text-sm font-medium">{c.t}</div>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {c.l.map(([l, to]) => <li key={l}><Link to={to} className="hover:text-foreground">{l}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border/60">
        <div className="container space-y-3 py-6 text-[11.5px] leading-relaxed text-muted-foreground">
          <p>
            <b className="text-foreground/80">Demonstration environment.</b> NEXORA is presented here as a product prototype. It does not hold regulatory authorisations, does not provide brokerage, banking, custody, investment advice or deposit-taking services, and does not execute real transactions. All prices, balances, products and executions are simulated.
          </p>
          <p>Investing involves risk, including possible loss of principal. Leveraged products such as forex, futures and options can result in losses exceeding deposits. Crypto-assets are highly volatile and may be unregulated in your jurisdiction.</p>
          <p>© {new Date().getFullYear()} NEXORA. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
