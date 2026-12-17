import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { ArrowDownToLine, ArrowUpFromLine, Repeat, Link2, ShieldCheck, Lock, KeyRound, Network, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, AssetIcon, ChangePill, Stat, SimBadge, StatusBadge, TiltCard, EmptyState, FlashPrice } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePortfolio } from "@/hooks/usePortfolio";
import { useAccount, balancesOf } from "@/store/account";
import { useMarket, changePct } from "@/store/market";
import { useUI } from "@/store/ui";
import { INSTRUMENTS, INSTRUMENT_MAP } from "@/data/instruments";
import { fmtDateTime, fmtMoney, fmtQty } from "@/lib/format";
import { hashString } from "@/lib/sim";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  { id: "trading", label: "Trading wallet", desc: "Spot balances available for trading", icon: Repeat },
  { id: "funding", label: "Funding wallet", desc: "Deposits & withdrawals in transit", icon: ArrowDownToLine },
  { id: "earn", label: "Earn wallet", desc: "Staked and yield-bearing balances", icon: ShieldCheck },
  { id: "custody", label: "Institutional custody", desc: "Segregated cold storage (eligible clients)", icon: Lock },
  { id: "self", label: "Self-custody", desc: "Connect an external wallet (read-only)", icon: KeyRound },
];

export default function Wallets() {
  const p = usePortfolio();
  const ledger = useAccount((s) => s.ledger);
  const user = useAccount((s) => s.user)!;
  const quotes = useMarket((s) => s.quotes);
  const openFunding = useUI((s) => s.openFunding);
  const nav = useNavigate();
  const [connect, setConnect] = useState(false);
  const [hideZero, setHideZero] = useState(true);

  const cryptoHoldings = p.holdings.filter((h) => h.inst.assetClass === "crypto");
  const cryptoUSD = cryptoHoldings.reduce((a, h) => a + h.valueUSD, 0);
  const stableUSD = cryptoHoldings.filter((h) => h.inst.category === "Stablecoin").reduce((a, h) => a + h.valueUSD, 0);
  const pendingCount = Object.keys(balancesOf(ledger, "user:pending")).length;
  const earnUSD = ledger.filter((e) => e.account.startsWith("user:invest:") && INSTRUMENT_MAP[`${e.asset}-USD`]).reduce((a, e) => a + e.amount * (quotes[`${e.asset}-USD`]?.price ?? 0), 0);
  const networks = new Set(cryptoHoldings.flatMap((h) => h.inst.networks ?? []));

  const all = INSTRUMENTS.filter((i) => i.assetClass === "crypto");
  const rows = all
    .map((i) => ({ i, h: cryptoHoldings.find((h) => h.inst.id === i.id) }))
    .filter((r) => !hideZero || r.h)
    .sort((a, b) => (b.h?.valueUSD ?? 0) - (a.h?.valueUSD ?? 0));

  return (
    <div>
      <PageHeader
        title="Wallets"
        crumbs={[{ label: "Wallets" }]}
        description="Digital-asset balances across supported blockchain networks and wallet types."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setConnect(true)}><Link2 /> Connect wallet</Button>
            <Button variant="secondary" size="sm" onClick={() => openFunding("convert", "USDC")}><Repeat /> Convert</Button>
            <Button variant="secondary" size="sm" onClick={() => openFunding("withdraw", "BTC")}><ArrowUpFromLine /> Withdraw</Button>
            <Button size="sm" onClick={() => openFunding("deposit", "BTC")}><ArrowDownToLine /> Deposit</Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Digital assets" value={fmtMoney(cryptoUSD, "USD")} sub={`${cryptoHoldings.length} assets`} />
        <Stat label="Stablecoins" value={fmtMoney(stableUSD, "USD")} sub="USDC, USDT" />
        <Stat label="Networks in use" value={networks.size} sub={Array.from(networks).slice(0, 3).join(", ")} />
        <Stat label="In transit" value={pendingCount} sub="Pending withdrawals" />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {CATEGORIES.map((c) => {
          const locked = c.id === "custody" && !["institutional", "corporate"].includes(user.classification);
          const val = c.id === "trading" ? cryptoUSD : c.id === "earn" ? earnUSD : c.id === "funding" ? 0 : null;
          return (
            <TiltCard key={c.id} className="rounded-xl" intensity={6}>
              <button
                onClick={() => (c.id === "self" ? setConnect(true) : c.id === "earn" ? nav("/app/earn") : c.id === "funding" ? nav("/app/reports") : c.id === "custody" ? toast(locked ? "Institutional custody is available to institutional and corporate clients." : "Custody dashboard (demo)") : undefined)}
                className={cn("panel h-full w-full p-4 text-left transition-colors hover:border-primary/30", c.id === "trading" && "border-primary/40 bg-primary/[0.04]")}
              >
                <div className="flex items-center justify-between">
                  <c.icon className="h-5 w-5 text-primary" />
                  {locked && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}
                </div>
                <div className="mt-3 text-[13.5px] font-medium">{c.label}</div>
                <div className="mt-0.5 text-[11.5px] text-muted-foreground">{c.desc}</div>
                {val != null && <div className="num mt-2 text-sm font-semibold">{fmtMoney(val, "USD")}</div>}
              </button>
            </TiltCard>
          );
        })}
      </div>

      <div className="panel mt-4 overflow-hidden">
        <div className="flex items-center justify-between border-b border-border/60 p-4">
          <h3 className="font-medium">Trading wallet</h3>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={hideZero} onChange={() => setHideZero((v) => !v)} className="accent-[hsl(var(--primary))]" /> Hide zero balances
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13.5px]">
            <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="px-5 py-2.5 font-normal">Asset</th><th className="px-3 text-right font-normal">Balance</th><th className="px-3 text-right font-normal">Price</th><th className="px-3 text-right font-normal">Value</th><th className="px-3 font-normal">24h</th><th className="px-3 font-normal">Networks</th><th className="px-5" /></tr></thead>
            <tbody>
              {rows.map(({ i, h }) => (
                <tr key={i.id} onClick={() => nav(`/app/wallets/${i.symbol}`)} className="cursor-pointer border-t border-border/60 hover:bg-surface-2/40">
                  <td className="px-5 py-3"><div className="flex items-center gap-3"><AssetIcon inst={i} size={30} /><div><div className="font-medium">{i.symbol}</div><div className="text-xs text-muted-foreground">{i.name}</div></div></div></td>
                  <td className="num px-3 text-right">{fmtQty(h?.qty ?? 0)}</td>
                  <td className="px-3 text-right"><FlashPrice value={quotes[i.id].price} decimals={i.decimals} /></td>
                  <td className="num px-3 text-right font-medium">{fmtMoney(h?.valueUSD ?? 0, "USD")}</td>
                  <td className="px-3"><ChangePill value={changePct(quotes[i.id])} /></td>
                  <td className="px-3 text-xs text-muted-foreground">{i.networks?.filter((n) => !n.includes("soon")).length} network{(i.networks?.length ?? 0) > 1 ? "s" : ""}</td>
                  <td className="px-5 text-right">
                    <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button size="sm" variant="secondary" className="h-7" onClick={() => openFunding("deposit", i.symbol)}>Deposit</Button>
                      <Button size="sm" variant="ghost" className="h-7" disabled={!h} onClick={() => openFunding("withdraw", i.symbol)}>Withdraw</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <SecurityNote />

      <Dialog open={connect} onOpenChange={setConnect}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Connect an external wallet</DialogTitle>
            <DialogDescription>Read-only connection to view balances held in your own self-custody wallet.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {["WalletConnect", "Browser extension wallet", "Hardware wallet (via WalletConnect)"].map((w) => (
              <button key={w} onClick={() => toast("Wallet connectivity provider not yet integrated", { description: "This requires a wallet-connectivity SDK in Phase 2." })} className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left text-sm hover:bg-surface-2">
                <KeyRound className="h-4 w-4 text-primary" /> {w}
                <ExternalLink className="ml-auto h-3.5 w-3.5 text-muted-foreground" />
              </button>
            ))}
          </div>
          <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-xs text-danger">
            NEXORA will never ask for your seed phrase or private keys. Anyone requesting them is attempting fraud.
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SecurityNote() {
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-3">
      {[
        ["Never share your seed phrase", "NEXORA staff and systems will never ask for private keys or recovery phrases."],
        ["Withdrawal allowlisting", "New addresses are subject to a 24-hour security hold. Manage them in the Security centre."],
        ["Verify the network", "Tokens with the same symbol on different chains are different assets. Always confirm the network."],
      ].map(([t, b]) => (
        <div key={t} className="panel flex gap-3 p-4">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
          <div><div className="text-[13px] font-medium">{t}</div><div className="mt-0.5 text-xs text-muted-foreground">{b}</div></div>
        </div>
      ))}
    </div>
  );
}

export function WalletDetail() {
  const { asset = "" } = useParams();
  const inst = INSTRUMENT_MAP[`${asset}-USD`];
  const ledger = useAccount((s) => s.ledger);
  const txs = useAccount((s) => s.transactions);
  const orders = useAccount((s) => s.orders);
  const allowlist = useAccount((s) => s.allowlist);
  const q = useMarket((s) => s.quotes[`${asset}-USD`]);
  const openFunding = useUI((s) => s.openFunding);
  const openTicket = useUI((s) => s.openTicket);
  const bal = useMemo(() => balancesOf(ledger), [ledger]);
  if (!inst) return <Navigate to="/app/wallets" replace />;
  const qty = bal[asset] ?? 0;
  const history = [
    ...txs.filter((t) => t.currency === asset).map((t) => ({ id: t.id, ts: t.ts, kind: t.type, amount: t.type === "withdrawal" ? -t.amount : t.amount, status: t.status, ref: t.network ?? t.source })),
    ...orders.filter((o) => o.instrumentId === inst.id && o.status === "filled").map((o) => ({ id: o.id, ts: o.updatedAt, kind: `trade · ${o.side}`, amount: o.side === "buy" ? o.qty : -o.qty, status: "completed", ref: `@ ${o.avgFillPrice.toFixed(inst.decimals)}` })),
  ].sort((a, b) => b.ts - a.ts);

  return (
    <div>
      <PageHeader
        title={`${inst.name} wallet`}
        crumbs={[{ label: "Wallets", to: "/app/wallets" }, { label: inst.symbol }]}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => openTicket(inst.id, "buy")}>Trade</Button>
            <Button variant="secondary" size="sm" onClick={() => openFunding("convert", asset)}><Repeat /> Convert</Button>
            <Button variant="secondary" size="sm" disabled={!qty} onClick={() => openFunding("withdraw", asset)}><ArrowUpFromLine /> Withdraw</Button>
            <Button size="sm" onClick={() => openFunding("deposit", asset)}><ArrowDownToLine /> Deposit</Button>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="panel relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full blur-3xl" style={{ background: inst.color, opacity: 0.18 }} />
          <div className="flex items-center gap-4">
            <AssetIcon inst={inst} size={52} />
            <div>
              <div className="text-sm text-muted-foreground">Balance</div>
              <div className="num text-3xl font-semibold">{fmtQty(qty)} <span className="text-lg text-muted-foreground">{asset}</span></div>
              <div className="num text-sm text-muted-foreground">≈ {fmtMoney(qty * q.price, "USD")} · <ChangePill value={changePct(q)} /></div>
            </div>
          </div>
        </div>
        <div className="panel p-5">
          <h3 className="flex items-center gap-2 font-medium"><Network className="h-4 w-4 text-muted-foreground" /> Networks</h3>
          <div className="mt-3 space-y-2">
            {inst.networks?.map((n) => {
              const addr = "0x" + (hashString(asset + n).toString(16) + hashString(n + asset).toString(16)).padEnd(40, "a").slice(0, 40);
              return (
                <div key={n} className="rounded-lg bg-surface-2 p-3 text-[12.5px]">
                  <div className="flex items-center justify-between"><span className="font-medium">{n}</span><SimBadge label="Demo address" /></div>
                  <div className="mt-1.5 flex items-center gap-2"><span className="num truncate text-muted-foreground">{addr}</span>
                    <button onClick={() => { navigator.clipboard?.writeText(addr); toast("Copied"); }} className="text-muted-foreground hover:text-foreground"><Copy className="h-3.5 w-3.5" /></button></div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="panel mt-4 overflow-hidden">
        <div className="border-b border-border/60 p-4 font-medium">Transaction history</div>
        {history.length ? (
          <table className="w-full text-[13px]">
            <tbody>
              {history.map((h) => (
                <tr key={h.id} className="border-t border-border/60 first:border-0">
                  <td className="num px-5 py-3 text-muted-foreground">{fmtDateTime(h.ts)}</td>
                  <td className="capitalize">{h.kind}</td>
                  <td className="text-xs text-muted-foreground">{h.ref}</td>
                  <td className={cn("num text-right", h.amount >= 0 ? "text-success" : "text-danger")}>{h.amount >= 0 ? "+" : ""}{fmtQty(h.amount)} {asset}</td>
                  <td className="px-5 text-right"><StatusBadge status={h.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState title="No transactions yet" body={`Deposits, withdrawals and trades for ${asset} appear here.`} />
        )}
      </div>
      {allowlist.filter((a) => a.asset === asset).length > 0 && (
        <div className="panel mt-4 p-5">
          <h3 className="font-medium">Allowlisted addresses</h3>
          {allowlist.filter((a) => a.asset === asset).map((a) => (
            <div key={a.id} className="mt-2 flex justify-between text-[13px]"><span>{a.label} · {a.network}</span><span className="num text-muted-foreground">{a.address.slice(0, 10)}…{a.address.slice(-6)}</span></div>
          ))}
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        <Link to="/app/security" className="text-primary hover:underline">Manage withdrawal allowlist →</Link>
      </p>
    </div>
  );
}
