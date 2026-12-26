import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import AppLayout, { useMarketEngine, useThemeSync } from "@/components/layout/AppLayout";
import PublicLayout from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/button";
import { initAuth } from "@/store/account";
import { SmartsuppChat } from "@/components/support/SmartsuppChat";

const Home = lazy(() => import("@/pages/public/Home"));
const Login = lazy(() => import("@/pages/public/Auth").then((m) => ({ default: m.Login })));
const Register = lazy(() => import("@/pages/public/Auth").then((m) => ({ default: m.Register })));
const ForgotPassword = lazy(() => import("@/pages/public/Auth").then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import("@/pages/public/Auth").then((m) => ({ default: m.ResetPassword })));
const InvestCategoryPage = lazy(() => import("@/pages/public/InvestCategory"));
const InfoPage = lazy(() => import("@/pages/public/InfoPages").then((m) => ({ default: m.InfoPage })));
const PublicMarkets = lazy(() => import("@/pages/public/InfoPages").then((m) => ({ default: m.PublicMarkets })));
const Contact = lazy(() => import("@/pages/public/InfoPages").then((m) => ({ default: m.Contact })));

const Overview = lazy(() => import("@/pages/app/Overview"));
const Markets = lazy(() => import("@/pages/app/Markets"));
const AssetDetail = lazy(() => import("@/pages/app/AssetDetail"));
const Trade = lazy(() => import("@/pages/app/Trade"));
const Options = lazy(() => import("@/pages/app/Options"));
const Invest = lazy(() => import("@/pages/app/Invest"));
const Portfolio = lazy(() => import("@/pages/app/Portfolio"));
const Wallets = lazy(() => import("@/pages/app/Wallets"));
const WalletDetail = lazy(() => import("@/pages/app/Wallets").then((m) => ({ default: m.WalletDetail })));
const Accounts = lazy(() => import("@/pages/app/Accounts"));
const Reports = lazy(() => import("@/pages/app/Reports"));
const Notifications = lazy(() => import("@/pages/app/Notifications"));
const Security = lazy(() => import("@/pages/app/Security"));
const Settings = lazy(() => import("@/pages/app/Settings"));
const Support = lazy(() => import("@/pages/app/Support"));

const AdminLayout = lazy(() => import("@/pages/admin/Admin"));
const AdminDashboard = lazy(() => import("@/pages/admin/Admin").then((m) => ({ default: m.AdminDashboard })));
const AdminUsers = lazy(() => import("@/pages/admin/Admin").then((m) => ({ default: m.AdminUsers })));
const AdminCompliance = lazy(() => import("@/pages/admin/Admin").then((m) => ({ default: m.AdminCompliance })));
const AdminTransactions = lazy(() => import("@/pages/admin/Admin").then((m) => ({ default: m.AdminTransactions })));
const AdminLedger = lazy(() => import("@/pages/admin/Admin").then((m) => ({ default: m.AdminLedger })));
const AdminProducts = lazy(() => import("@/pages/admin/Admin").then((m) => ({ default: m.AdminProducts })));
const AdminAudit = lazy(() => import("@/pages/admin/Admin").then((m) => ({ default: m.AdminAudit })));
const AdminWallets = lazy(() => import("@/pages/admin/Admin").then((m) => ({ default: m.AdminWallets })));
const AdminSupport = lazy(() => import("@/pages/admin/Admin").then((m) => ({ default: m.AdminSupport })));

const queryClient = new QueryClient();

function Loader() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}

function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <div className="font-display text-7xl font-semibold text-gradient">404</div>
        <p className="mt-3 text-muted-foreground">This page doesn’t exist.</p>
        <Button className="mt-6" asChild><Link to="/">Back home</Link></Button>
      </div>
    </div>
  );
}

function Engine() {
  useThemeSync();
  useMarketEngine();
  useEffect(() => initAuth(), []);
  return null;
}

const INFO = ["/about", "/trading", "/crypto", "/securities", "/products", "/institutional", "/security", "/fees", "/disclosures"];

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <BrowserRouter>
          <Engine />
          <SmartsuppChat />
          <Suspense fallback={<Loader />}>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route index element={<Home />} />
                <Route path="/markets" element={<PublicMarkets />} />
                <Route path="/contact" element={<Contact />} />
                {INFO.map((p) => <Route key={p} path={p} element={<InfoPage />} />)}
                <Route path="/invest" element={<InvestCategoryPage />} />
                <Route path="/invest/:category" element={<InvestCategoryPage />} />
              </Route>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              <Route path="/app" element={<AppLayout />}>
                <Route index element={<Overview />} />
                <Route path="markets" element={<Markets />} />
                <Route path="markets/:id" element={<AssetDetail />} />
                <Route path="trade" element={<Trade />} />
                <Route path="options" element={<Options />} />
                <Route path="invest" element={<Invest />} />
                <Route path="portfolio" element={<Portfolio />} />
                <Route path="wallets" element={<Wallets />} />
                <Route path="wallets/:asset" element={<WalletDetail />} />
                <Route path="accounts" element={<Accounts />} />
                <Route path="earn" element={<Navigate to="/app/invest" replace />} />
                <Route path="research" element={<Navigate to="/app/markets" replace />} />
                <Route path="reports" element={<Reports />} />
                <Route path="notifications" element={<Notifications />} />
                <Route path="security" element={<Security />} />
                <Route path="settings" element={<Settings />} />
                <Route path="support" element={<Support />} />
              </Route>

              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="compliance" element={<AdminCompliance />} />
                <Route path="transactions" element={<AdminTransactions />} />
                <Route path="wallets" element={<AdminWallets />} />
                <Route path="ledger" element={<AdminLedger />} />
                <Route path="products" element={<AdminProducts />} />
                <Route path="audit" element={<AdminAudit />} />
                <Route path="support" element={<AdminSupport />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster position="bottom-right" richColors closeButton />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
