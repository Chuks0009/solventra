import { useMemo, useState } from "react";
import { Download, FileText, Search, Scale } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, StatusBadge, SimBadge, Segmented, AssetIcon } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccount, valueUSD } from "@/store/account";
import { INSTRUMENT_MAP } from "@/data/instruments";
import { fmtDateTime, fmtMoney, fmtQty } from "@/lib/format";
import { cn } from "@/lib/utils";

function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = name;
  a.click();
}

export default function Reports() {
  const txs = useAccount((s) => s.transactions);
  const orders = useAccount((s) => s.orders);
  const ledger = useAccount((s) => s.ledger);
  const ledgerRecent = useAccount((s) => s.ledgerRecent);
  const user = useAccount((s) => s.user)!;
  const [tab, setTab] = useState<"tx" | "orders" | "ledger" | "statements">("tx");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");

  const txList = txs.filter((t) => (type === "all" || t.type === type) && (status === "all" || t.status === status) && (!q || (t.id + t.currency + t.source + t.destination).toLowerCase().includes(q.toLowerCase())));
  const orderList = orders.filter((o) => (status === "all" || o.status === status) && (!q || (o.id + INSTRUMENT_MAP[o.instrumentId]?.symbol).toLowerCase().includes(q.toLowerCase())));

  const balanceCheck = useMemo(() => {
    const net: Record<string, number> = {};
    ledger.forEach((e) => (net[e.asset] = (net[e.asset] ?? 0) + e.amount));
    const off = Object.entries(net).filter(([, v]) => Math.abs(v) > 1e-6);
    return { entries: ledger.length, txs: new Set(ledger.map((e) => e.txId)).size, balanced: off.length === 0 };
  }, [ledger]);

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - i - 1);
    return d;
  });

  return (
    <div>
      <PageHeader title="Reports" crumbs={[{ label: "Reports" }]} description="Transactions, orders, ledger entries, statements and tax documents." />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented value={tab} onChange={setTab} options={[{ value: "tx", label: "Transactions" }, { value: "orders", label: "Orders" }, { value: "ledger", label: "Ledger" }, { value: "statements", label: "Statements & tax" }]} />
        {(tab === "tx" || tab === "orders") && (
          <div className="ml-auto flex flex-wrap gap-2">
            {tab === "tx" && (
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="h-9 w-36 bg-surface"><SelectValue /></SelectTrigger>
                <SelectContent>{["all", "deposit", "withdrawal", "conversion", "subscription", "redemption"].map((t) => <SelectItem key={t} value={t} className="capitalize">{t === "all" ? "All types" : t}</SelectItem>)}</SelectContent>
              </Select>
            )}
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-9 w-36 bg-surface"><SelectValue /></SelectTrigger>
              <SelectContent>{["all", "completed", "processing", "under_review", "filled", "accepted", "cancelled", "rejected"].map((t) => <SelectItem key={t} value={t}>{t === "all" ? "All statuses" : t.replace("_", " ")}</SelectItem>)}</SelectContent>
            </Select>
            <div className="relative"><Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ID, asset…" className="h-9 w-52 bg-surface pl-8" /></div>
            <Button size="sm" variant="secondary" className="h-9" onClick={() => tab === "tx"
              ? downloadCsv("solventra-transactions.csv", [["ID", "Timestamp", "Type", "Amount", "Currency", "Source", "Destination", "Fee", "Status", "Provider ref"], ...txList.map((t) => [t.id, new Date(t.ts).toISOString(), t.type, t.amount, t.currency, t.source, t.destination, t.fee, t.status, t.providerRef])])
              : downloadCsv("solventra-orders.csv", [["ID", "Created", "Instrument", "Side", "Type", "Qty", "Fill price", "Fee", "Status"], ...orderList.map((o) => [o.id, new Date(o.createdAt).toISOString(), INSTRUMENT_MAP[o.instrumentId]?.symbol, o.side, o.type, o.qty, o.avgFillPrice, o.fee, o.status])])}>
              <Download /> CSV
            </Button>
          </div>
        )}
      </div>

      {tab === "tx" && (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[1000px] text-[13px]">
            <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-4 py-2.5 font-normal">Timestamp</th><th className="font-normal">Transaction ID</th><th className="font-normal">Type</th><th className="text-right font-normal">Amount</th><th className="px-3 font-normal">Source → Destination</th><th className="text-right font-normal">Fee</th><th className="px-3 font-normal">Provider ref</th><th className="px-4 font-normal">Status</th></tr></thead>
            <tbody>
              {txList.map((t) => (
                <tr key={t.id} className="border-t border-border/60" title={t.checks?.join(" · ")}>
                  <td className="num px-4 py-2.5 text-muted-foreground">{fmtDateTime(t.ts)}</td>
                  <td className="num text-[11px] text-muted-foreground">{t.id}</td>
                  <td className="capitalize">{t.type}</td>
                  <td className="num text-right font-medium">{fmtQty(t.amount)} {t.currency}</td>
                  <td className="max-w-[260px] truncate px-3 text-xs text-muted-foreground">{t.source} → {t.destination}</td>
                  <td className="num text-right text-muted-foreground">{t.fee ? `${fmtQty(t.fee)} ${t.currency}` : "—"}</td>
                  <td className="num px-3 text-[11px] text-muted-foreground">{t.providerRef}</td>
                  <td className="px-4"><StatusBadge status={t.status} /></td>
                </tr>
              ))}
              {!txList.length && <tr><td colSpan={8} className="py-12 text-center text-muted-foreground">No transactions match.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === "orders" && (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[900px] text-[13px]">
            <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-4 py-2.5 font-normal">Created</th><th className="font-normal">Order ID</th><th className="font-normal">Instrument</th><th className="font-normal">Side</th><th className="font-normal">Type</th><th className="text-right font-normal">Qty</th><th className="text-right font-normal">Fill price</th><th className="text-right font-normal">Fee</th><th className="px-4 font-normal">Status</th></tr></thead>
            <tbody>
              {orderList.map((o) => {
                const i = INSTRUMENT_MAP[o.instrumentId];
                return (
                  <tr key={o.id} className="border-t border-border/60">
                    <td className="num px-4 py-2.5 text-muted-foreground">{fmtDateTime(o.createdAt)}</td>
                    <td className="num text-[11px] text-muted-foreground">{o.id}</td>
                    <td><div className="flex items-center gap-2"><AssetIcon inst={i} size={20} />{i?.symbol}</div></td>
                    <td className={o.side === "buy" ? "text-success" : "text-danger"}>{o.side}</td>
                    <td className="text-muted-foreground">{o.type.replace("_", "-")}</td>
                    <td className="num text-right">{fmtQty(o.qty)}</td>
                    <td className="num text-right">{o.avgFillPrice ? o.avgFillPrice.toFixed(i?.decimals ?? 2) : "—"}</td>
                    <td className="num text-right text-muted-foreground">{o.fee ? fmtMoney(o.fee, o.feeCurrency) : "—"}</td>
                    <td className="px-4"><StatusBadge status={o.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === "ledger" && (
        <div className="space-y-4">
          <div className={cn("flex items-center gap-3 rounded-xl border p-4 text-sm", balanceCheck.balanced ? "border-success/30 bg-success-soft text-success" : "border-danger/30 bg-danger-soft text-danger")}>
            <Scale className="h-5 w-5" />
            <div>
              <div className="font-medium">{balanceCheck.balanced ? "Ledger balanced" : "Ledger imbalance detected"}</div>
              <div className="text-xs opacity-80">Every posting set nets to zero per asset (double-entry). Balances are derived from postings, never edited. Showing your latest {Math.min(ledgerRecent.length, 120)} postings.</div>
            </div>
          </div>
          <div className="panel overflow-x-auto">
            <table className="w-full min-w-[820px] text-[12.5px]">
              <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-4 py-2.5 font-normal">Timestamp</th><th className="font-normal">Tx ID</th><th className="font-normal">Account</th><th className="font-normal">Asset</th><th className="text-right font-normal">Debit</th><th className="text-right font-normal">Credit</th><th className="px-4 font-normal">Memo</th></tr></thead>
              <tbody>
                {[...ledgerRecent].reverse().slice(0, 120).map((e) => (
                  <tr key={e.id} className="border-t border-border/60">
                    <td className="num px-4 py-2 text-muted-foreground">{fmtDateTime(e.ts)}</td>
                    <td className="num text-[11px] text-muted-foreground">{e.txId}</td>
                    <td className="num">{e.account}</td>
                    <td>{INSTRUMENT_MAP[e.asset]?.symbol ?? e.asset}</td>
                    <td className="num text-right text-danger">{e.amount < 0 ? fmtQty(-e.amount) : ""}</td>
                    <td className="num text-right text-success">{e.amount > 0 ? fmtQty(e.amount) : ""}</td>
                    <td className="max-w-[260px] truncate px-4 text-muted-foreground">{e.memo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "statements" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="panel p-5">
            <h3 className="font-medium">Monthly statements</h3>
            <div className="mt-3 divide-y divide-border/60">
              {months.map((d) => (
                <div key={d.toISOString()} className="flex items-center gap-3 py-3 text-[13px]">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span>{d.toLocaleDateString("en-GB", { month: "long", year: "numeric" })} statement</span>
                  <Button size="sm" variant="ghost" className="ml-auto h-7" onClick={() => {
                    const from = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
                    const to = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
                    downloadCsv(`solventra-statement-${d.getFullYear()}-${d.getMonth() + 1}.csv`, [["Solventra account statement", user.name, user.email], [], ["ID", "Timestamp", "Type", "Amount", "Currency", "Status"], ...txs.filter((t) => t.ts >= from && t.ts < to).map((t) => [t.id, new Date(t.ts).toISOString(), t.type, t.amount, t.currency, t.status])]);
                  }}><Download /> CSV</Button>
                </div>
              ))}
            </div>
          </div>
          <div className="panel p-5">
            <h3 className="font-medium">Tax documents</h3>
            <p className="mt-1 text-xs text-muted-foreground">Tax residency: {user.country}. Documents are generated per jurisdiction by the reporting service.</p>
            <div className="mt-3 divide-y divide-border/60 text-[13px]">
              {["Annual realised gains & losses", "Dividend & interest income summary", "Crypto-asset disposal report", "Withholding tax certificate"].map((t) => (
                <div key={t} className="flex items-center gap-3 py-3">
                  <FileText className="h-4 w-4 text-muted-foreground" /> {t}
                  <Button size="sm" variant="ghost" className="ml-auto h-7" onClick={() => toast("Tax reporting is generated by the reporting service in Phase 2")}>Request</Button>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-lg bg-surface-2 p-3 text-xs text-muted-foreground">
              Total fees paid (all time): <span className="num text-foreground">{fmtMoney(ledger.filter((e) => e.account === "fees").reduce((a, e) => a + valueUSD(e.asset, e.amount), 0), "USD")}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
