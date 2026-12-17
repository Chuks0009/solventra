import { useState } from "react";
import { Lock, FileText, ShieldAlert, Building2, Coins, Sun, Wheat, Rocket, Landmark, Layers, Gem, BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { PageHeader, TiltCard, RiskMeter, SimBadge, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PRODUCTS, type Product, type ProductCategory } from "@/data/products";
import { useAccount } from "@/store/account";
import { fmtDate, fmtMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const ICONS: Record<ProductCategory, typeof Gem> = {
  "Precious metals": Gem,
  "Fixed income": Landmark,
  "Real estate": Building2,
  "Renewable energy": Sun,
  Agriculture: Wheat,
  "Private markets": Rocket,
  "Structured products": Layers,
  "Managed portfolios": BarChart3,
};

export default function Invest() {
  const user = useAccount((s) => s.user)!;
  const subs = useAccount((s) => s.subscriptions);
  const redeem = useAccount((s) => s.redeem);
  const [cat, setCat] = useState<ProductCategory | "all">("all");
  const [open, setOpen] = useState<Product | null>(null);
  const cats = Array.from(new Set(PRODUCTS.map((p) => p.category)));
  const list = PRODUCTS.filter((p) => cat === "all" || p.category === cat);
  const mySubs = subs.filter((s) => PRODUCTS.find((p) => p.id === s.productId));

  return (
    <div>
      <PageHeader
        title="Invest"
        crumbs={[{ label: "Invest" }]}
        description="Precious metals, fixed income, real estate, renewable energy, agriculture, private markets and managed portfolios."
        actions={<SimBadge label="Illustrative products" />}
      />

      <div className="mb-5 flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1">
        <button onClick={() => setCat("all")} className={cn("rounded-lg px-3 py-1.5 text-[13px]", cat === "all" ? "bg-surface-3 text-foreground" : "text-muted-foreground hover:text-foreground")}>All</button>
        {cats.map((c) => (
          <button key={c} onClick={() => setCat(c)} className={cn("rounded-lg px-3 py-1.5 text-[13px]", cat === c ? "bg-surface-3 text-foreground" : "text-muted-foreground hover:text-foreground")}>{c}</button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((p, i) => {
          const Icon = ICONS[p.category];
          const eligible = p.eligibility.includes(user.classification);
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <TiltCard className="h-full rounded-xl" intensity={6}>
                <button onClick={() => setOpen(p)} className="panel relative flex h-full w-full flex-col overflow-hidden p-5 text-left transition-colors hover:border-primary/30">
                  <div className={cn("pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b", p.gradient)} />
                  <div className="relative flex items-start justify-between">
                    <div className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-surface-2/80 backdrop-blur"><Icon className="h-5 w-5 text-foreground" /></div>
                    {!eligible && <span className="flex items-center gap-1 rounded-full bg-surface-3 px-2 py-0.5 text-[10.5px] text-muted-foreground"><Lock className="h-3 w-3" /> Eligible investors</span>}
                  </div>
                  <div className="relative mt-4 text-[11px] uppercase tracking-wider text-muted-foreground">{p.category}</div>
                  <div className="relative mt-1 text-[16px] font-semibold">{p.name}</div>
                  <p className="relative mt-1.5 line-clamp-2 text-[13px] text-muted-foreground">{p.summary}</p>
                  <div className="relative mt-4 grid grid-cols-2 gap-3 text-[12px]">
                    <div><div className="text-muted-foreground">{p.yieldType}</div><div className="font-medium text-success">{p.yieldLabel}</div></div>
                    <div><div className="text-muted-foreground">Minimum</div><div className="num font-medium">{fmtMoney(p.minInvestment, p.currency, { decimals: 0 })}</div></div>
                    <div><div className="text-muted-foreground">Liquidity</div><div className="font-medium">{p.liquidity}</div></div>
                    <div><div className="text-muted-foreground">Risk</div><div className="mt-1"><RiskMeter level={p.risk} /></div></div>
                  </div>
                  {p.target && (
                    <div className="relative mt-4">
                      <div className="flex justify-between text-[11px] text-muted-foreground"><span>{fmtMoney(p.raised!, "USD", { compact: true })} raised</span><span>{Math.round((p.raised! / p.target) * 100)}% of {fmtMoney(p.target, "USD", { compact: true })}</span></div>
                      <div className="mt-1 h-1.5 rounded-full bg-surface-3"><div className="h-full rounded-full bg-gradient-to-r from-primary to-success" style={{ width: `${(p.raised! / p.target) * 100}%` }} /></div>
                    </div>
                  )}
                </button>
              </TiltCard>
            </motion.div>
          );
        })}
      </div>

      <div className="panel mt-6 overflow-hidden">
        <div className="border-b border-border/60 p-4 font-medium">Your investments</div>
        {mySubs.length ? (
          <table className="w-full text-[13px]">
            <tbody>
              {mySubs.map((s) => {
                const p = PRODUCTS.find((x) => x.id === s.productId)!;
                return (
                  <tr key={s.id} className="border-t border-border/60 first:border-0">
                    <td className="px-5 py-3 font-medium">{p.name}<div className="text-xs font-normal text-muted-foreground">{p.category} · since {fmtDate(s.ts)}</div></td>
                    <td className="num text-right">{fmtMoney(s.amount, s.currency)}</td>
                    <td className="px-3 text-right"><StatusBadge status={s.status} /></td>
                    <td className="px-5 text-right">
                      {s.status === "active" && (
                        <Button size="sm" variant="secondary" className="h-7" disabled={p.liquidity.toLowerCase().includes("lock") || p.liquidity.toLowerCase().includes("illiquid")} onClick={() => { const r = redeem(s.id); r.ok ? toast.success("Redemption processed (simulated)") : toast.error(r.error); }}>
                          {p.liquidity.toLowerCase().includes("lock") || p.liquidity.toLowerCase().includes("illiquid") ? "Locked" : "Redeem"}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="p-8 text-center text-sm text-muted-foreground">You haven’t invested in any products yet.</div>
        )}
      </div>

      <ProductDialog product={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function ProductDialog({ product: p, onClose }: { product: Product | null; onClose: () => void }) {
  const user = useAccount((s) => s.user)!;
  const subscribe = useAccount((s) => s.subscribe);
  const [amount, setAmount] = useState("");
  const [ack, setAck] = useState(false);
  if (!p) return null;
  const eligible = p.eligibility.includes(user.classification);
  const amt = parseFloat(amount) || 0;
  const submit = () => {
    const r = subscribe(p.id, amt, p.currency, p.name);
    if (r.ok) {
      toast.success("Subscription confirmed (simulated)", { description: `${fmtMoney(amt, p.currency)} → ${p.name}` });
      setAmount("");
      setAck(false);
      onClose();
    } else toast.error(r.error);
  };
  return (
    <Dialog open={!!p} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{p.category}</div>
          <DialogTitle className="text-xl">{p.name}</DialogTitle>
          <DialogDescription>{p.summary}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-px overflow-hidden rounded-xl bg-border sm:grid-cols-3">
          {[
            [p.yieldType, p.yieldLabel],
            ["Minimum", fmtMoney(p.minInvestment, p.currency, { decimals: 0 })],
            ["Term", p.term],
            ["Liquidity", p.liquidity],
            ["Fees", p.fees],
            ["Risk", <RiskMeter level={p.risk} />],
          ].map(([k, v], i) => (
            <div key={i} className="bg-card p-3"><div className="text-[11px] text-muted-foreground">{k as string}</div><div className="mt-1 text-[13px] font-medium">{v}</div></div>
          ))}
        </div>
        <div className="space-y-2 text-[13px]">
          <div className="font-medium">Legal structure & ownership</div>
          <dl className="divide-y divide-border/60 rounded-lg border border-border">
            {[["Structure", p.structure], ["Counterparty", p.counterparty], ["Custody / registry", p.custody], ["Eligible investors", p.eligibility.join(", ")]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 px-3 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="text-right capitalize">{v}</dd></div>
            ))}
          </dl>
        </div>
        <div className="space-y-2">
          <div className="text-[13px] font-medium">Offering documents</div>
          <div className="flex flex-wrap gap-2">
            {p.documents.map((d) => (
              <button key={d} onClick={() => toast("Document available from the product partner in production")} className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs hover:bg-surface-2"><FileText className="h-3.5 w-3.5" /> {d}</button>
            ))}
          </div>
        </div>
        <div className="flex gap-2 rounded-lg border border-warning/25 bg-warning-soft p-3 text-xs text-warning">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {p.yieldType === "Target (not guaranteed)" ? "Target returns are not guaranteed. " : ""}Capital is at risk. {p.liquidity.toLowerCase().includes("lock") || p.liquidity.toLowerCase().includes("illiquid") ? "This investment is illiquid — you may not be able to access your money until the end of the term. " : ""}Illustrative product in a demo environment.
        </div>
        {eligible ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3">
              <Coins className="h-4 w-4 text-muted-foreground" />
              <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} placeholder={`Min ${p.minInvestment.toLocaleString()}`} className="num h-11 border-0 bg-transparent focus-visible:ring-0" />
              <span className="text-sm text-muted-foreground">{p.currency}</span>
            </div>
            <label className="flex items-start gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={ack} onChange={() => setAck((v) => !v)} className="mt-0.5 accent-[hsl(var(--primary))]" />
              I have read the offering documents and risk disclosures and understand that returns are not guaranteed.
            </label>
            <Button className="w-full" size="lg" disabled={amt < p.minInvestment || !ack} onClick={submit}>Invest {amt ? fmtMoney(amt, p.currency) : ""}</Button>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-surface-2 p-4 text-sm">
            <div className="flex items-center gap-2 font-medium"><Lock className="h-4 w-4" /> Not available for {user.classification} investors</div>
            <p className="mt-1 text-xs text-muted-foreground">This product is restricted to {p.eligibility.join(", ")} investors. You can request reclassification in Settings → Investor profile, subject to verification.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
