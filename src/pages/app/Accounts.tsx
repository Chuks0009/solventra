import { useMemo } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Plus, Clock, CheckCircle2, LineChart } from "lucide-react";
import { PageHeader, TiltCard, Stat, StatusBadge, EmptyState } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useAccount, balancesOf } from "@/store/account";
import { useUI } from "@/store/ui";
import { fmtDateTime, fmtMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const OUTFLOW = new Set(["withdrawal", "subscription"]);

export default function Accounts() {
  const ledger = useAccount((s) => s.ledger);
  const txs = useAccount((s) => s.transactions);
  const openFunding = useUI((s) => s.openFunding);
  const cash = useMemo(() => balancesOf(ledger).USD ?? 0, [ledger]);
  const held = useMemo(() => balancesOf(ledger, "user:pending").USD ?? 0, [ledger]);
  const usdTx = txs.filter((t) => t.currency === "USD");
  const pendingDeposits = usdTx.filter((t) => t.type === "deposit" && t.status === "pending");
  const pendingUSD = pendingDeposits.reduce((a, t) => a + t.amount, 0);

  return (
    <div>
      <PageHeader
        title="Accounts"
        crumbs={[{ label: "Accounts" }]}
        description="Your US dollar balance, deposits and withdrawals."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => openFunding("withdraw")}><ArrowUpFromLine /> Withdraw</Button>
            <Button size="sm" onClick={() => openFunding("deposit")}><ArrowDownToLine /> Deposit</Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Available balance" value={fmtMoney(cash, "USD")} sub="Ready to trade, invest or withdraw" />
        <Stat label="Deposits pending approval" value={fmtMoney(pendingUSD, "USD")} sub={`${pendingDeposits.length} waiting for confirmation`} />
        <Stat label="Held for withdrawals" value={fmtMoney(held, "USD")} sub="Released when the payout is sent" />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
        <TiltCard className="rounded-2xl" intensity={10}>
          <div className="relative aspect-[1.6/1] overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#2a1f5c] via-[#1a1538] to-[#0e0d18] p-5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)]">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/[0.06] blur-2xl" />
            <div className="pointer-events-none absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-transparent via-white/20 to-transparent" />
            <div className="relative flex h-full flex-col text-white" style={{ transform: "translateZ(30px)" }}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">🇺🇸</span>
                  <div><div className="text-sm font-semibold">USD</div><div className="text-[11px] text-white/60">US dollar account</div></div>
                </div>
                <span className="font-display text-xs tracking-[0.2em] text-white/70">SOLVENTRA</span>
              </div>
              <div className="mt-auto">
                <div className="text-[11px] text-white/60">Balance</div>
                <div className="num text-[30px] font-semibold leading-tight">{fmtMoney(cash, "USD")}</div>
              </div>
              <div className="mt-3 flex justify-end gap-1">
                <button onClick={() => openFunding("deposit")} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Deposit"><Plus className="h-4 w-4" /></button>
                <button onClick={() => openFunding("withdraw")} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Withdraw"><ArrowUpFromLine className="h-4 w-4" /></button>
              </div>
            </div>
          </div>
        </TiltCard>

        <div className="panel p-5">
          <h3 className="font-medium">How funding works</h3>
          <ol className="mt-4 space-y-4 text-[13px]">
            {[
              [ArrowDownToLine, "Send crypto", "Choose a coin, enter the dollar amount and send it to the address shown in Deposit."],
              [Clock, "Pending approval", "Your deposit shows as pending while our team confirms the payment."],
              [CheckCircle2, "Credited in dollars", "Once approved, the amount is added to your US dollar balance. You are notified."],
              [LineChart, "Trade and invest", "Buy and sell crypto and gold at live prices, or invest in products."],
            ].map(([I, t, b], i) => {
              const Icon = I as typeof Clock;
              return (
                <li key={i} className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-2"><Icon className="h-4 w-4 text-primary" /></span>
                  <div><div className="font-medium">{t as string}</div><div className="text-xs text-muted-foreground">{b as string}</div></div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <div className="panel mt-4 overflow-hidden">
        <div className="border-b border-border/60 p-4 font-medium">Statement</div>
        {usdTx.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-5 py-2 font-normal">Date</th><th className="font-normal">Type</th><th className="font-normal">Details</th><th className="text-right font-normal">Amount</th><th className="px-5 text-right font-normal">Status</th></tr></thead>
              <tbody>
                {usdTx.slice(0, 25).map((t) => (
                  <tr key={t.id} className="border-t border-border/60">
                    <td className="num px-5 py-2.5 text-muted-foreground">{fmtDateTime(t.ts)}</td>
                    <td className="capitalize">{t.type}</td>
                    <td className="text-xs text-muted-foreground">{t.source} → {t.destination}</td>
                    <td className={cn("num text-right", OUTFLOW.has(t.type) ? "text-danger" : "text-success")}>{OUTFLOW.has(t.type) ? "-" : "+"}{fmtMoney(t.amount, "USD")}</td>
                    <td className="px-5 text-right"><StatusBadge status={t.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No transactions yet" body="Your deposits, withdrawals and investments will appear here." />
        )}
      </div>
    </div>
  );
}
