import { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Repeat, Plus, Info, Landmark } from "lucide-react";
import { PageHeader, TiltCard, Stat, StatusBadge, SimBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { usePortfolio } from "@/hooks/usePortfolio";
import { useAccount } from "@/store/account";
import { useUI } from "@/store/ui";
import { CURRENCY_META, FIAT_CURRENCIES, FX_TO_USD } from "@/data/instruments";
import { fmtDateTime, fmtMoney } from "@/lib/format";
import { hashString } from "@/lib/sim";
import { cn } from "@/lib/utils";

const GRADIENTS = [
  "from-[#2a1f5c] via-[#1a1538] to-[#0e0d18]",
  "from-[#0f3b2e] via-[#0e2621] to-[#0b1210]",
  "from-[#3a2a12] via-[#21180d] to-[#100d08]",
  "from-[#13304a] via-[#10202f] to-[#0b1118]",
  "from-[#3b1530] via-[#22101d] to-[#120a10]",
];

export default function Accounts() {
  const p = usePortfolio();
  const txs = useAccount((s) => s.transactions);
  const openFunding = useUI((s) => s.openFunding);
  const [showAll, setShowAll] = useState(false);
  const held = p.cash;
  const others = FIAT_CURRENCIES.filter((c) => !held.find((h) => h.currency === c));
  const fiatTx = txs.filter((t) => FIAT_CURRENCIES.includes(t.currency));

  return (
    <div>
      <PageHeader
        title="Accounts"
        crumbs={[{ label: "Accounts" }]}
        description="Multi-currency balances, conversions and transfers."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => openFunding("convert", "USD")}><Repeat /> Convert</Button>
            <Button variant="secondary" size="sm" onClick={() => openFunding("withdraw", "USD")}><ArrowUpFromLine /> Withdraw</Button>
            <Button size="sm" onClick={() => openFunding("deposit", "USD")}><ArrowDownToLine /> Add money</Button>
          </>
        }
      />

      <div className="mb-4 flex gap-2 rounded-xl border border-border bg-surface p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        Currency balances shown here are e-money / client-money balances held through partner institutions — they are not bank deposit accounts unless explicitly provided by an authorised banking partner. Demo balances only.
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total cash (USD equiv.)" value={fmtMoney(p.cashUSD, "USD")} sub={`${held.length} currencies`} />
        <Stat label="Margin in use" value={fmtMoney(p.marginUsedUSD, "USD")} sub="Leveraged positions" />
        <Stat label="Available to trade (USD)" value={fmtMoney(p.availableUSD, "USD")} sub="USD cash less margin" />
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {held.map((c, i) => {
          const meta = CURRENCY_META[c.currency];
          const acct = String(hashString(c.currency + "acct")).padStart(10, "0").slice(0, 10);
          return (
            <TiltCard key={c.currency} className="rounded-2xl" intensity={10}>
              <div className={cn("relative aspect-[1.6/1] overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br p-5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)]", GRADIENTS[i % GRADIENTS.length])}>
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/[0.06] blur-2xl" />
                <div className="pointer-events-none absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                <div className="relative flex h-full flex-col text-white" style={{ transform: "translateZ(30px)" }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{meta.flag}</span>
                      <div>
                        <div className="text-sm font-semibold">{c.currency}</div>
                        <div className="text-[11px] text-white/60">{meta.name}</div>
                      </div>
                    </div>
                    <span className="font-display text-xs tracking-[0.2em] text-white/70">Solventra</span>
                  </div>
                  <div className="mt-auto">
                    <div className="text-[11px] text-white/60">Balance</div>
                    <div className="num text-[28px] font-semibold leading-tight">{fmtMoney(c.amount, c.currency)}</div>
                    {c.currency !== "USD" && <div className="num text-xs text-white/60">≈ {fmtMoney(c.usd, "USD")}</div>}
                  </div>
                  <div className="mt-3 flex items-end justify-between">
                    <div className="num text-[11px] tracking-widest text-white/50">•••• {acct.slice(-4)}</div>
                    <div className="flex gap-1">
                      <button onClick={() => openFunding("deposit", c.currency)} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Deposit"><Plus className="h-4 w-4" /></button>
                      <button onClick={() => openFunding("convert", c.currency)} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Convert"><Repeat className="h-4 w-4" /></button>
                      <button onClick={() => openFunding("withdraw", c.currency)} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Withdraw"><ArrowUpFromLine className="h-4 w-4" /></button>
                    </div>
                  </div>
                </div>
              </div>
            </TiltCard>
          );
        })}
        <button onClick={() => setShowAll(true)} className="grid aspect-[1.6/1] place-items-center rounded-2xl border border-dashed border-border text-sm text-muted-foreground hover:border-primary/50 hover:text-foreground">
          <span className="flex flex-col items-center gap-2"><Plus className="h-5 w-5" /> Open another currency</span>
        </button>
      </div>

      {showAll && (
        <div className="panel mt-4 p-4">
          <div className="mb-3 text-sm font-medium">Supported currencies</div>
          <div className="flex flex-wrap gap-2">
            {others.map((c) => (
              <button key={c} onClick={() => openFunding("deposit", c)} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-surface-2">
                <span>{CURRENCY_META[c].flag}</span>{c}<span className="text-xs text-muted-foreground">{CURRENCY_META[c].name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="panel overflow-hidden">
          <div className="border-b border-border/60 p-4 font-medium">Statement</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-5 py-2 font-normal">Date</th><th className="font-normal">Type</th><th className="font-normal">Details</th><th className="text-right font-normal">Amount</th><th className="px-5 text-right font-normal">Status</th></tr></thead>
              <tbody>
                {fiatTx.slice(0, 15).map((t) => (
                  <tr key={t.id} className="border-t border-border/60">
                    <td className="num px-5 py-2.5 text-muted-foreground">{fmtDateTime(t.ts)}</td>
                    <td className="capitalize">{t.type}</td>
                    <td className="text-xs text-muted-foreground">{t.source} → {t.destination}</td>
                    <td className={cn("num text-right", t.type === "withdrawal" || t.type === "subscription" ? "text-danger" : "text-success")}>{t.type === "withdrawal" || t.type === "subscription" ? "-" : "+"}{fmtMoney(t.amount, t.currency)}</td>
                    <td className="px-5 text-right"><StatusBadge status={t.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="panel p-5">
          <div className="flex items-center justify-between"><h3 className="font-medium">FX reference rates</h3><SimBadge /></div>
          <div className="mt-3 divide-y divide-border/60 text-[13px]">
            {["EUR", "GBP", "NGN", "JPY", "ZAR", "AED", "KES", "GHS"].map((c) => (
              <div key={c} className="flex justify-between py-2">
                <span>{CURRENCY_META[c].flag} USD/{c}</span>
                <span className="num">{(1 / FX_TO_USD[c]).toLocaleString("en-US", { maximumFractionDigits: 4 })}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-start gap-2 text-[11px] text-muted-foreground"><Landmark className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Local account details (IBAN, sort code, NUBAN) are issued only via an authorised banking partner in Phase 2.</div>
        </div>
      </div>
    </div>
  );
}
