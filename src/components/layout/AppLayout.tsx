import { Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, ChevronDown, LogOut, Menu, Moon, Plus, Search, Sun, User, Shield, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAccount } from "@/store/account";
import { useMarket } from "@/store/market";
import { useUI } from "@/store/ui";
import { NAV, NAV_BOTTOM, ADMIN_NAV, type NavItem } from "./nav";
import { CommandSearch } from "./CommandSearch";
import { TicketDialog } from "@/components/trade/TicketDialog";
import { FundingDialog } from "@/components/funding/FundingDialog";

function useBadges() {
  const unread = useAccount((s) => s.notifications.filter((n) => !n.read).length);
  const open = useAccount((s) => s.orders.filter((o) => o.status === "accepted" || o.status === "triggered").length);
  return { notifications: unread, orders: open };
}

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return <span className="num ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[10.5px] font-semibold text-white">{n > 9 ? "9+" : n}</span>;
}

/** Phone/tablet tab bar: the first six sidebar items (Overview … Wallets). */
const TAB_ITEMS = NAV.slice(0, 6);
const TAB_MATCH: Record<string, string[]> = {
  "/app/markets": ["/app/markets"],
  "/app/trade": ["/app/trade", "/app/options"],
};

function BottomTabBar() {
  const { pathname } = useLocation();
  const badges = useBadges();
  const isActive = (to: string) => (to === "/app" ? pathname === "/app" || pathname === "/app/" : (TAB_MATCH[to] ?? [to]).some((p) => pathname.startsWith(p)));
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/95 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid max-w-xl grid-cols-6">
        {TAB_ITEMS.map((item) => {
          const active = isActive(item.to);
          const Icon = item.icon!;
          const n = item.badge ? badges[item.badge] : 0;
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors", active ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                <span className={cn("grid h-8 w-8 place-items-center rounded-lg transition-colors", active ? "bg-foreground text-background" : "bg-surface-2")}>
                  <Icon className="h-[17px] w-[17px]" strokeWidth={active ? 2.2 : 1.8} />
                </span>
                {item.label}
                {n > 0 && <span className="num absolute right-[calc(50%-22px)] top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[9.5px] font-semibold text-white">{n > 9 ? "9+" : n}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function NavEntry({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const loc = useLocation();
  const badges = useBadges();
  const path = item.to.split("?")[0];
  const active = path === "/app" ? loc.pathname === "/app" : loc.pathname.startsWith(path);
  const [open, setOpen] = useState(active);
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);
  const Icon = item.icon!;
  const count = item.badge ? badges[item.badge] : 0;

  if (!item.children) {
    return (
      <NavLink
        to={item.to}
        end={item.to === "/app"}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            "group flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] transition-colors",
            isActive ? "bg-sidebar-accent text-foreground shadow-[inset_0_1px_0_hsl(0_0%_100%/0.04)]" : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
          )
        }
      >
        <Icon className="h-[18px] w-[18px] shrink-0 opacity-90" strokeWidth={1.7} />
        {item.label}
        <Badge n={count} />
      </NavLink>
    );
  }

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] transition-colors",
          active ? "text-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
        )}
        aria-expanded={open}
      >
        <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.7} />
        {item.label}
        {count > 0 && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-success" />}
        <ChevronDown className={cn("h-4 w-4 transition-transform", count > 0 ? "ml-2" : "ml-auto", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
            <div className="relative ml-[21px] mt-0.5 space-y-0.5 border-l border-border pl-0">
              {item.children.map((c) => {
                const [p, qs] = c.to.split("?");
                const isActive = loc.pathname === p && (qs ? loc.search === "?" + qs : !loc.search || p !== "/app/markets");
                return (
                  <Link
                    key={c.to}
                    to={c.to}
                    onClick={onNavigate}
                    className={cn(
                      "relative flex items-center rounded-md py-1.5 pl-5 pr-3 text-[13px] transition-colors before:absolute before:left-0 before:top-1/2 before:h-px before:w-3 before:bg-border",
                      isActive ? "text-foreground" : "text-sidebar-foreground hover:text-foreground",
                    )}
                  >
                    {isActive && <span className="absolute -left-px top-1/2 h-4 w-0.5 -translate-y-1/2 rounded bg-primary" />}
                    {c.label}
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const setSearch = useUI((s) => s.setSearch);
  const isAdmin = useAccount((s) => s.user?.role === "admin");
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-5 pt-6">
        <Logo />
      </div>
      <div className="px-4">
        <button onClick={() => setSearch(true)} className="flex h-11 w-full items-center gap-2.5 rounded-xl bg-surface-2 px-3.5 text-[13.5px] text-muted-foreground transition-colors hover:bg-surface-3">
          <Search className="h-4 w-4" />
          Search
          <kbd className="ml-auto rounded border border-border px-1.5 text-[10px]">Ctrl K</kbd>
        </button>
      </div>
      <nav className="mt-5 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {NAV.map((n) => (
          <NavEntry key={n.label} item={n} onNavigate={onNavigate} />
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-border/60 px-3 py-3">
        {isAdmin && <NavEntry item={ADMIN_NAV} onNavigate={onNavigate} />}
        {NAV_BOTTOM.map((n) => (
          <NavEntry key={n.label} item={n} onNavigate={onNavigate} />
        ))}
      </div>
    </div>
  );
}

export function useThemeSync() {
  const theme = useAccount((s) => s.settings.theme);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("dark", "light");
    root.classList.add(theme);
  }, [theme]);
}

export function useMarketEngine() {
  const start = useMarket((s) => s.start);
  const match = useAccount((s) => s.matchOrders);
  useEffect(() => {
    start();
    return useMarket.subscribe(() => match());
  }, [start, match]);
}

/** Handles the return from Paystack checkout: /app/accounts?reference=NXD... */
function usePaystackReturn() {
  const [params, setParams] = useSearchParams();
  const verifyDeposit = useAccount((s) => s.verifyDeposit);
  const handled = useRef<string | null>(null);
  const reference = params.get("reference") ?? params.get("trxref");
  useEffect(() => {
    if (!reference || handled.current === reference) return;
    handled.current = reference;
    params.delete("reference");
    params.delete("trxref");
    setParams(params, { replace: true });
    const id = toast.loading("Confirming your payment…");
    void verifyDeposit(reference).then((r) => {
      if (r.ok) toast.success("Deposit received", { id, description: "Your balance has been updated." });
      else if (r.status === "ongoing" || r.status === "pending" || r.status === "processing") toast.message("Payment is processing", { id, description: "We will credit your balance as soon as Paystack confirms it." });
      else toast.error("Payment not completed", { id, description: r.error });
    });
  }, [reference, params, setParams, verifyDeposit]);
}

function FullScreenSpinner() {
  return <div className="grid min-h-screen place-items-center bg-background"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
}

export default function AppLayout() {
  const ready = useAccount((s) => s.ready);
  const session = useAccount((s) => s.session);
  const loadError = useAccount((s) => s.loadError);
  const refresh = useAccount((s) => s.refresh);
  const user = useAccount((s) => s.user);
  const logout = useAccount((s) => s.logout);
  const settings = useAccount((s) => s.settings);
  const updateSettings = useAccount((s) => s.updateSettings);
  const unread = useAccount((s) => s.notifications.filter((n) => !n.read).length);
  const openFunding = useUI((s) => s.openFunding);
  const setSearch = useUI((s) => s.setSearch);
  const [mobile, setMobile] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  usePaystackReturn();

  if (!ready) return <FullScreenSpinner />;
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  if (!user)
    return (
      <div className="grid min-h-screen place-items-center bg-background px-6 text-center">
        <div className="max-w-sm">
          <h1 className="text-lg font-semibold">We couldn’t load your account</h1>
          <p className="mt-2 text-sm text-muted-foreground">{loadError ?? "Please try again."}</p>
          <div className="mt-5 flex justify-center gap-2">
            <Button onClick={() => void refresh()}><RefreshCw /> Try again</Button>
            <Button variant="secondary" onClick={() => void logout().then(() => nav("/"))}>Sign out</Button>
          </div>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-sidebar">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] lg:block">
        <SidebarContent />
      </aside>
      <Sheet open={mobile} onOpenChange={setMobile}>
        <SheetContent side="left" className="w-[280px] border-border bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent onNavigate={() => setMobile(false)} />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-[260px]">
        <div className="min-h-screen bg-background lg:mt-3 lg:min-h-[calc(100vh-12px)] lg:rounded-tl-[28px] lg:border-l lg:border-t lg:border-border/70">
          {/* top bar */}
          <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-border/50 bg-background/80 px-4 backdrop-blur-xl md:px-8 lg:rounded-tl-[28px]">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobile(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
            <div className="lg:hidden"><Logo compact /></div>

            <div className="ml-auto flex items-center gap-1.5">
              <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSearch(true)} aria-label="Search"><Search className="h-[18px] w-[18px]" /></Button>
              <Button size="sm" onClick={() => openFunding("deposit")} className="hidden sm:inline-flex"><Plus /> Deposit</Button>
              <Button variant="ghost" size="icon" onClick={() => updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" })} aria-label="Toggle theme">
                {settings.theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
              </Button>
              <Button variant="ghost" size="icon" className="relative" onClick={() => nav("/app/notifications")} aria-label="Notifications">
                <Bell className="h-[18px] w-[18px]" />
                {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-background" />}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger className="ml-1 flex items-center gap-2 rounded-full p-0.5 pr-2 hover:bg-surface-2">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-primary to-success text-xs font-semibold text-white">
                    {user.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                  </span>
                  <ChevronDown className="hidden h-4 w-4 text-muted-foreground sm:block" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel>
                    <div className="font-medium">{user.name}</div>
                    <div className="text-xs font-normal text-muted-foreground">{user.email}</div>
                    <div className="mt-1 text-[11px] font-normal capitalize text-muted-foreground">{user.classification} investor · KYC {user.kycStatus}</div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => nav("/app/settings")}><User className="mr-2 h-4 w-4" /> Profile & settings</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => nav("/app/security")}><Shield className="mr-2 h-4 w-4" /> Security centre</DropdownMenuItem>
                  {user.role === "admin" && <DropdownMenuItem onClick={() => nav("/admin")}><Shield className="mr-2 h-4 w-4" /> Admin console</DropdownMenuItem>}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => void logout().then(() => nav("/"))}><LogOut className="mr-2 h-4 w-4" /> Sign out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          {user.status !== "active" && (
            <div className="mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-[13px] text-danger md:mx-8">
              <Shield className="h-4 w-4" />
              <span>Your account is {user.status}. Trading, investing and withdrawals are paused. Contact support for help.</span>
              <Button size="sm" variant="secondary" className="ml-auto" onClick={() => nav("/app/support")}>Contact support</Button>
            </div>
          )}
          {user.status === "active" && user.kycStatus !== "verified" && !loc.pathname.startsWith("/app/settings") && (
            <div className="mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary-soft px-4 py-3 text-[13px] md:mx-8">
              <Shield className="h-4 w-4 text-primary" />
              <span>{user.kycStatus === "pending" ? "Your identity verification is under review." : user.kycStatus === "rejected" ? "We couldn’t verify your identity. Please resubmit your documents." : "Verify your identity to enable withdrawals."}</span>
              <Button size="sm" className="ml-auto" onClick={() => nav("/app/settings?tab=verification")}>{user.kycStatus === "pending" ? "View status" : "Verify now"}</Button>
            </div>
          )}
          <main className="px-4 pb-28 pt-6 md:px-8 lg:pb-16">
            <AnimatePresence mode="wait">
              <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
                <Suspense fallback={<div className="grid min-h-[50vh] place-items-center"><div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>}>
                  <Outlet />
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
      <BottomTabBar />
      <CommandSearch />
      <TicketDialog />
      <FundingDialog />
    </div>
  );
}
