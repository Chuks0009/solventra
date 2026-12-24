import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Coins, Loader2, ShieldAlert, Wallet } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { PageHeader, RiskMeter, StatusBadge, Stat } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { INVEST_CATEGORIES, CATEGORY_MAP } from "@/data/investCategories";
import { useAccount, balancesOf, holdingValue, valueUSD, type InvestmentProduct } from "@/store/account";
import { ProductCard, termLabel } from "@/pages/public/InvestCategory";
import { FX_TO_USD } from "@/data/instruments";
import { useUI } from "@/store/ui";
import { fmtDate, fmtMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function Invest() {
  const products = useAccount((s) => s.products);
  const holdings = useAccount((s) => s.holdings);
  const redeem = useAccount((s) => s.redeem);
  const [params, setParams] = useSearchParams();
  const [cat, setCat] = useState<string>(params.get("category") ?? "all");
  const [open, setOpen] = useState<InvestmentProduct | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);

  // Deep link from the public pages: /app/invest?product=gold-vault
  useEffect(() => {
    const id = params.get("product");
    if (id && productMap[id]) {
      setOpen(productMap[id]);
      params.delete("product");
      setParams(params, { replace: true });
    }
  }, [params, productMap, setParams]);

  const cats = INVEST_CATEGORIES.filter((c) => !c.tradeLink && products.some((p) => p.category === c.slug));
  const list = products.filter((p) => cat === "all" || p.category === cat).sort((a, b) => Number(b.active) - Number(a.active) || a.sort - b.sort);
  const active = holdings.filter((h) => h.status === "active");
  const totalUSD = active.reduce((a, h) => a + valueUSD(h.currency, holdingValue(h, productMap[h.productId])), 0);
  const costUSD = active.reduce((a, h) => a + valueUSD(h.currency, h.amount), 0);

  const doRedeem = async (id: string, name: string) => {
    setBusy(id);
    const r = await redeem(id);
    setBusy(null);
    r.ok ? toast.success("Redeemed", { description: `${name}: ${fmtMoney(Number(r.payout ?? 0), productMap[holdings.find((h) => h.id === id)!.productId]?.currency ?? "NGN")} credited to your balance.` }) : toast.error(r.error);
  };

  return (
    <div>
      <PageHeader title="Invest" crumbs={[{ label: "Invest" }]} description="Gold, mutual funds, treasury bills, bonds, fixed deposits, real estate, agriculture and more." />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Stat label="Invested value" value={fmtMoney(totalUSD, "USD")} sub={`${active.length} active investment${active.length === 1 ? "" : "s"}`} />
        <Stat label="Total gain" value={<span className={totalUSD - costUSD >= 0 ? "text-success" : "text-danger"}>{fmtMoney(totalUSD - costUSD, "USD")}</span>} sub="Across active investments" />
        <Stat label="Products open" value={products.filter((p) => p.active).length} sub={`of ${products.length} listed`} />
      </div>

      <div className="mb-5 flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1">
        <button onClick={() => setCat("all")} className={cn("rounded-lg px-3 py-1.5 text-[13px]", cat === "all" ? "bg-surface-3 text-foreground" : "text-muted-foreground hover:text-foreground")}>All</button>
        {cats.map((c) => (
          <button key={c.slug} onClick={() => setCat(c.slug)} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px]", cat === c.slug ? "bg-surface-3 text-foreground" : "text-muted-foreground hover:text-foreground")}>
            <c.icon className="h-3.5 w-3.5" /> {c.label}
          </button>
        ))}
      </div>

      {list.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
              <ProductCard p={p} onInvest={setOpen} />
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="panel p-10 text-center text-sm text-muted-foreground">No products are listed yet.</div>
      )}

      <div className="panel mt-6 overflow-hidden">
        <div className="border-b border-border/60 p-4 font-medium">Your investments</div>
        {holdings.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr><th className="px-5 py-2 font-medium">Product</th><th className="text-right font-medium">Invested</th><th className="text-right font-medium">Value</th><th className="px-3 text-right font-medium">Matures</th><th className="px-3 text-right font-medium">Status</th><th className="px-5" /></tr>
              </thead>
              <tbody>
                {holdings.map((h) => {
                  const p = productMap[h.productId];
                  const value = holdingValue(h, p);
                  const gain = value - h.amount;
                  const locked = p?.earlyExit === "locked" && !!h.maturesAt && h.maturesAt > Date.now();
                  const early = !!h.maturesAt && h.maturesAt > Date.now();
                  return (
                    <tr key={h.id} className="border-t border-border/60">
                      <td className="px-5 py-3 font-medium">{p?.name ?? h.productId}<div className="text-xs font-normal text-muted-foreground">{CATEGORY_MAP[p?.category ?? ""]?.label ?? ""} · since {fmtDate(h.ts)}</div></td>
                      <td className="num text-right">{fmtMoney(h.amount, h.currency)}</td>
                      <td className="num text-right">{fmtMoney(value, h.currency)}<div className={cn("text-[11px]", gain >= 0 ? "text-success" : "text-danger")}>{gain >= 0 ? "+" : ""}{fmtMoney(gain, h.currency)}</div></td>
                      <td className="px-3 text-right text-muted-foreground">{h.maturesAt ? fmtDate(h.maturesAt) : "—"}</td>
                      <td className="px-3 text-right"><StatusBadge status={h.status} /></td>
                      <td className="px-5 text-right">
                        {h.status === "active" && (
                          <Button
                            size="sm" variant="secondary" className="h-7" disabled={locked || busy === h.id}
                            title={early && p?.earlyExit === "forfeit_interest" ? "Redeeming before maturity returns your principal without interest" : undefined}
                            onClick={() => {
                              if (early && p?.earlyExit === "forfeit_interest" && !confirm("Redeem before maturity? You will get your principal back but forfeit the interest earned.")) return;
                              void doRedeem(h.id, p?.name ?? "Investment");
                            }}
                          >
                            {busy === h.id ? <Loader2 className="animate-spin" /> : locked ? "Locked" : "Redeem"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-muted-foreground">You haven’t invested yet. Choose a product above to get started.</div>
        )}
      </div>

      <InvestDialog product={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function InvestDialog({ product: p, onClose }: { product: InvestmentProduct | null; onClose: () => void }) {
  const invest = useAccount((s) => s.invest);
  const ledger = useAccount((s) => s.ledger);
  const openFunding = useUI((s) => s.openFunding);
  const bal = useMemo(() => balancesOf(ledger), [ledger]);
  const [amount, setAmount] = useState("");
  const [pay, setPay] = useState<string>("");
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!p) return;
    setAmount("");
    setAck(false);
    // Default to paying in the product's currency, else the largest fiat balance.
    const fiat = Object.keys(FX_TO_USD).filter((c) => (bal[c] ?? 0) > 0).sort((a, b) => valueUSD(b, bal[b]) - valueUSD(a, bal[a]));
    setPay((bal[p.currency] ?? 0) > 0 ? p.currency : fiat[0] ?? p.currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.id]);

  if (!p) return null;
  const amt = parseFloat(amount) || 0;
  const payOptions = Array.from(new Set([p.currency, ...Object.keys(FX_TO_USD).filter((c) => (bal[c] ?? 0) > 0)]));
  const rate = (FX_TO_USD[p.currency] ?? 1) / (FX_TO_USD[pay] ?? 1); // pay-currency units per product-currency unit
  const needFromPay = pay === p.currency ? amt : (Math.max(0, amt - (bal[p.currency] ?? 0)) * rate) / (1 - 0.003);
  const available = bal[pay] ?? 0;
  const insufficient = amt > 0 && needFromPay > available + 1e-9;
  const fee = amt * p.entryFee;

  const submit = async () => {
    setBusy(true);
    const r = await invest(p.id, amt, pay !== p.currency ? pay : undefined);
    setBusy(false);
    if (r.ok) {
      toast.success("Investment confirmed", { description: `${fmtMoney(amt, p.currency)} → ${p.name}` });
      onClose();
    } else toast.error(r.error);
  };

  return (
    <Dialog open={!!p} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{CATEGORY_MAP[p.category]?.label ?? p.category}</div>
          <DialogTitle className="text-xl">{p.name}</DialogTitle>
          <DialogDescription>{p.summary}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-px overflow-hidden rounded-xl bg-border sm:grid-cols-3">
          {[
            ["Return", p.yieldLabel],
            ["Minimum", fmtMoney(p.minAmount, p.currency, { decimals: 0 })],
            ["Term", termLabel(p)],
            ["Liquidity", p.liquidity],
            ["Fees", p.feesLabel || "None"],
            ["Risk", <RiskMeter key="r" level={p.risk} />],
          ].map(([k, v], i) => (
            <div key={i} className="bg-card p-3"><div className="text-[11px] text-muted-foreground">{k as string}</div><div className="mt-1 text-[13px] font-medium">{v}</div></div>
          ))}
        </div>
        {(p.structure || p.custody) && (
          <dl className="divide-y divide-border/60 rounded-lg border border-border text-[13px]">
            {[["Structure", p.structure], ["Custody / registry", p.custody]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 px-3 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="text-right">{v}</dd></div>
            ))}
          </dl>
        )}
        <div className="flex gap-2 rounded-lg border border-warning/25 bg-warning-soft p-3 text-xs text-warning">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          Capital is at risk.{p.pricing === "live" ? " The value follows the market price and can fall." : ""}{p.earlyExit === "locked" ? " Your money is locked until maturity." : p.earlyExit === "forfeit_interest" ? " Withdrawing before maturity forfeits the interest earned." : ""}
        </div>

        {!p.active ? (
          <div className="rounded-lg border border-border bg-surface-2 p-4 text-sm text-muted-foreground">This product is not open for investment yet.</div>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
              <div className="space-y-1.5">
                <label className="label-xs">Amount</label>
                <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3">
                  <Coins className="h-4 w-4 text-muted-foreground" />
                  <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} placeholder={`Min ${p.minAmount.toLocaleString()}`} className="num h-11 border-0 bg-transparent focus-visible:ring-0" />
                  <span className="text-sm text-muted-foreground">{p.currency}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="label-xs">Pay from</label>
                <Select value={pay} onValueChange={setPay}>
                  <SelectTrigger className="h-11 bg-surface"><SelectValue /></SelectTrigger>
                  <SelectContent>{payOptions.map((c) => <SelectItem key={c} value={c}>{c} balance</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1 rounded-lg bg-surface-2 p-3 text-xs">
              <div className="flex justify-between"><span className="text-muted-foreground">Available</span><span className="num">{fmtMoney(available, pay)}</span></div>
              {pay !== p.currency && amt > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Converted at live rate (0.3% spread)</span><span className="num">≈ {fmtMoney(needFromPay, pay)}</span></div>}
              {fee > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Entry fee ({(p.entryFee * 100).toFixed(1)}%)</span><span className="num">{fmtMoney(fee, p.currency)}</span></div>}
              {p.pricing === "fixed" && amt > 0 && p.termDays && <div className="flex justify-between"><span className="text-muted-foreground">Expected at maturity</span><span className="num text-success">{fmtMoney((amt - fee) * (1 + (p.annualRate ?? 0) * (p.termDays / 365)), p.currency)}</span></div>}
            </div>
            {insufficient && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger-soft p-3 text-xs text-danger">
                Not enough {pay} balance.
                <Button size="sm" variant="secondary" className="h-7" onClick={() => { onClose(); openFunding("deposit"); }}><Wallet /> Deposit</Button>
              </div>
            )}
            <label className="flex items-start gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={ack} onChange={() => setAck((v) => !v)} className="mt-0.5 accent-[hsl(var(--primary))]" />
              I have read the product terms and understand that returns are not guaranteed.
            </label>
            <Button className="w-full" size="lg" disabled={amt < p.minAmount || !ack || insufficient || busy} onClick={() => void submit()}>
              {busy ? <Loader2 className="animate-spin" /> : null} Invest {amt ? fmtMoney(amt, p.currency) : ""}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
