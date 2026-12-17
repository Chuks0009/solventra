import { useMemo, useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, AssetIcon, TiltCard, Stat, StatusBadge, SimBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EARN, type EarnProduct } from "@/data/products";
import { useAccount, balancesOf, valueUSD } from "@/store/account";
import { INSTRUMENT_MAP } from "@/data/instruments";
import { fmtDate, fmtMoney, fmtQty } from "@/lib/format";

export default function Earn() {
  const subs = useAccount((s) => s.subscriptions);
  const redeem = useAccount((s) => s.redeem);
  const [open, setOpen] = useState<EarnProduct | null>(null);
  const mine = subs.filter((s) => EARN.find((e) => e.id === s.productId));
  const active = mine.filter((s) => s.status === "active");
  const totalUSD = active.reduce((a, s) => a + valueUSD(s.currency, s.amount), 0);
  const estAnnual = active.reduce((a, s) => a + valueUSD(s.currency, s.amount) * (EARN.find((e) => e.id === s.productId)?.apy ?? 0), 0);

  return (
    <div>
      <PageHeader title="Earn" crumbs={[{ label: "Earn" }]} description="Staking, money-market and savings products with full disclosure of yield type, lock-ups, counterparties and risks." actions={<SimBadge label="Illustrative yields" />} />

      <div className="mb-4 flex gap-2 rounded-xl border border-warning/25 bg-warning-soft p-3 text-xs text-warning">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Yields shown are variable or historical unless marked Fixed, and are never guaranteed. Earn balances are not bank deposits and are not covered by deposit protection.
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Earning balance" value={fmtMoney(totalUSD, "USD")} sub={`${active.length} active positions`} />
        <Stat label="Est. annual income" value={<span className="text-success">{fmtMoney(estAnnual, "USD")}</span>} sub="At current variable rates" />
        <Stat label="Est. monthly income" value={fmtMoney(estAnnual / 12, "USD")} sub="Illustrative" />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {EARN.map((e) => {
          const inst = INSTRUMENT_MAP[`${e.asset}-USD`];
          return (
            <TiltCard key={e.id} className="rounded-xl" intensity={6}>
              <div className="panel flex h-full flex-col p-5">
                <div className="flex items-center gap-3">
                  <AssetIcon inst={inst} symbol={e.asset} size={38} />
                  <div><div className="font-medium">{e.name}</div><div className="text-xs text-muted-foreground">{e.kind}</div></div>
                </div>
                <div className="mt-4 flex items-end gap-2">
                  <span className="num text-3xl font-semibold text-success">{(e.apy * 100).toFixed(2)}%</span>
                  <span className="mb-1 text-xs text-muted-foreground">APY · {e.apyType}</span>
                </div>
                <div className="mt-3 space-y-1 text-[12.5px]">
                  <div className="flex justify-between"><span className="text-muted-foreground">Lock-up</span><span>{e.lockup}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Counterparty</span><span className="text-right">{e.counterparty}</span></div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">{e.risks.map((r) => <span key={r} className="rounded bg-surface-2 px-1.5 py-0.5 text-[10.5px] text-muted-foreground">{r}</span>)}</div>
                <Button className="mt-auto w-full" variant="secondary" onClick={() => setOpen(e)} style={{ marginTop: 16 }}>Subscribe</Button>
              </div>
            </TiltCard>
          );
        })}
      </div>

      <div className="panel mt-6 overflow-hidden">
        <div className="border-b border-border/60 p-4 font-medium">Your earn positions</div>
        {mine.length ? (
          <table className="w-full text-[13px]">
            <tbody>
              {mine.map((s) => {
                const e = EARN.find((x) => x.id === s.productId)!;
                const days = (Date.now() - s.ts) / 86_400_000;
                return (
                  <tr key={s.id} className="border-t border-border/60 first:border-0">
                    <td className="px-5 py-3"><div className="font-medium">{e.name}</div><div className="text-xs text-muted-foreground">since {fmtDate(s.ts)}</div></td>
                    <td className="num text-right">{fmtQty(s.amount)} {s.currency}</td>
                    <td className="num px-3 text-right text-success">+{fmtQty(s.amount * e.apy * (days / 365))} {s.currency}<div className="text-[10px] text-muted-foreground">accrued (est.)</div></td>
                    <td className="px-3 text-right"><StatusBadge status={s.status} /></td>
                    <td className="px-5 text-right">{s.status === "active" && <Button size="sm" variant="secondary" className="h-7" disabled={e.kind === "Fixed term"} onClick={() => { const r = redeem(s.id); r.ok ? toast.success("Redeemed (simulated)") : toast.error(r.error); }}>{e.kind === "Fixed term" ? "Locked" : "Redeem"}</Button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="p-8 text-center text-sm text-muted-foreground">No earn positions yet.</div>
        )}
      </div>

      <EarnDialog product={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function EarnDialog({ product: e, onClose }: { product: EarnProduct | null; onClose: () => void }) {
  const ledger = useAccount((s) => s.ledger);
  const subscribe = useAccount((s) => s.subscribe);
  const bal = useMemo(() => balancesOf(ledger), [ledger]);
  const [amount, setAmount] = useState("");
  const [ack, setAck] = useState(false);
  if (!e) return null;
  const avail = bal[e.asset] ?? 0;
  const amt = parseFloat(amount) || 0;
  return (
    <Dialog open={!!e} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{e.name}</DialogTitle>
          <DialogDescription>{(e.apy * 100).toFixed(2)}% APY ({e.apyType.toLowerCase()}) · {e.lockup}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5 rounded-lg bg-surface-2 p-3 text-xs">
          <div className="flex justify-between"><span className="text-muted-foreground">Counterparty</span><span>{e.counterparty}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Return type</span><span>{e.apyType === "Fixed" ? "Fixed for term" : "Variable — may change daily"}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Principal risk</span><span>{e.kind === "Money market" ? "Low, not guaranteed" : "Yes"}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Key risks</span><span className="text-right">{e.risks.join(", ")}</span></div>
        </div>
        <div className="text-xs text-muted-foreground">Available: <span className="num text-foreground">{fmtQty(avail)} {e.asset}</span></div>
        <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3">
          <Input inputMode="decimal" value={amount} onChange={(ev) => setAmount(ev.target.value.replace(/[^0-9.]/g, ""))} placeholder={`Min ${e.min}`} className="num h-11 border-0 bg-transparent focus-visible:ring-0" />
          <button onClick={() => setAmount(String(avail))} className="rounded bg-surface-3 px-2 py-0.5 text-[11px] text-muted-foreground">MAX</button>
          <span className="text-sm text-muted-foreground">{e.asset}</span>
        </div>
        <div className="text-xs text-muted-foreground">Est. annual reward: <span className="num text-success">{fmtQty(amt * e.apy)} {e.asset}</span> <Info className="inline h-3 w-3" /></div>
        <label className="flex items-start gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={ack} onChange={() => setAck((v) => !v)} className="mt-0.5 accent-[hsl(var(--primary))]" /> I understand returns are not guaranteed and I have read the product risks.
        </label>
        <Button size="lg" disabled={amt < e.min || amt > avail || !ack} onClick={() => { const r = subscribe(e.id, amt, e.asset, e.name); if (r.ok) { toast.success("Subscribed (simulated)"); setAmount(""); setAck(false); onClose(); } else toast.error(r.error); }}>
          Subscribe
        </Button>
      </DialogContent>
    </Dialog>
  );
}
