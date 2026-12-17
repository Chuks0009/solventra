import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowDownUp, Copy, Landmark, CreditCard, Wallet, QrCode, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Segmented, SimBadge, AssetIcon } from "@/components/common";
import { useUI } from "@/store/ui";
import { useAccount, balancesOf, valueUSD } from "@/store/account";
import { CURRENCY_META, FIAT_CURRENCIES, INSTRUMENTS, INSTRUMENT_MAP } from "@/data/instruments";
import { fmtMoney, fmtQty } from "@/lib/format";
import { hashString } from "@/lib/sim";
import { cn } from "@/lib/utils";

const CRYPTO = INSTRUMENTS.filter((i) => i.assetClass === "crypto");
const isFiat = (a: string) => FIAT_CURRENCIES.includes(a);

function demoAddress(asset: string, network: string) {
  const h = hashString(asset + network).toString(16).padStart(8, "0");
  const body = (h + h.split("").reverse().join("") + "7a3c9e1f4b8d2a6c5e0f").slice(0, 32);
  if (network === "Bitcoin") return "bc1q" + body.toLowerCase();
  if (network === "Solana") return body.toUpperCase().replace(/0/g, "8").slice(0, 32) + "Nx";
  if (network === "TRON") return "T" + body.slice(0, 33);
  return "0x" + body + "c0de";
}

export function FundingDialog() {
  const { funding, closeFunding } = useUI();
  const [mode, setMode] = useState(funding.mode);
  useEffect(() => {
    setMode(funding.mode);
  }, [funding.mode, funding.open]);

  return (
    <Dialog open={funding.open} onOpenChange={(o) => !o && closeFunding()}>
      <DialogContent className="max-w-md border-border bg-card p-0 sm:rounded-2xl">
        <DialogHeader className="border-b border-border p-5 pb-4">
          <div className="flex items-center justify-between pr-6">
            <DialogTitle>Move money</DialogTitle>
            <SimBadge />
          </div>
          <DialogDescription className="sr-only">Deposit, withdraw or convert funds</DialogDescription>
          <Segmented
            className="mt-3 w-full [&>button]:flex-1"
            value={mode}
            onChange={setMode}
            options={[
              { value: "deposit", label: "Deposit" },
              { value: "withdraw", label: "Withdraw" },
              { value: "convert", label: "Convert" },
            ]}
          />
        </DialogHeader>
        <div className="max-h-[70vh] overflow-y-auto p-5">
          {mode === "deposit" && <DepositForm initialAsset={funding.asset} onDone={closeFunding} />}
          {mode === "withdraw" && <WithdrawForm initialAsset={funding.asset} onDone={closeFunding} />}
          {mode === "convert" && <ConvertForm initialAsset={funding.asset} onDone={closeFunding} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AssetSelect({ value, onChange, assets }: { value: string; onChange: (v: string) => void; assets: string[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-11 bg-surface">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {assets.map((a) => (
          <SelectItem key={a} value={a}>
            <span className="flex items-center gap-2">
              <AssetIcon symbol={a} inst={INSTRUMENT_MAP[`${a}-USD`]} size={20} />
              {a} <span className="text-muted-foreground">· {CURRENCY_META[a]?.name ?? INSTRUMENT_MAP[`${a}-USD`]?.name}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const ALL_ASSETS = [...FIAT_CURRENCIES, ...CRYPTO.map((c) => c.symbol)];

function DepositForm({ initialAsset, onDone }: { initialAsset?: string; onDone: () => void }) {
  const deposit = useAccount((s) => s.deposit);
  const [asset, setAsset] = useState(initialAsset && ALL_ASSETS.includes(initialAsset) ? initialAsset : "USD");
  const fiat = isFiat(asset);
  const networks = INSTRUMENT_MAP[`${asset}-USD`]?.networks ?? [];
  const [network, setNetwork] = useState(networks[0] ?? "");
  const [method, setMethod] = useState("Bank transfer");
  const [amount, setAmount] = useState("");
  useEffect(() => {
    setNetwork(INSTRUMENT_MAP[`${asset}-USD`]?.networks?.[0] ?? "");
  }, [asset]);
  const addr = useMemo(() => (fiat ? "" : demoAddress(asset, network)), [asset, network, fiat]);
  const amt = parseFloat(amount) || 0;

  const submit = () => {
    const r = deposit(asset, amt, fiat ? method : `On-chain (${network})`, fiat ? undefined : network);
    if (r.ok) {
      toast.success("Deposit initiated (simulated)", { description: `${fmtQty(amt)} ${asset} · ${r.id}. Credits in a few seconds.` });
      onDone();
    } else toast.error(r.error);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="label-xs">Asset</label>
        <AssetSelect value={asset} onChange={setAsset} assets={ALL_ASSETS} />
      </div>
      {fiat ? (
        <>
          <div className="space-y-1.5">
            <label className="label-xs">Method</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { l: "Bank transfer", i: Landmark },
                { l: "Card", i: CreditCard },
                { l: "Local rails", i: Wallet },
              ].map(({ l, i: I }) => (
                <button key={l} onClick={() => setMethod(l)} className={cn("flex flex-col items-center gap-1.5 rounded-lg border p-3 text-xs", method === l ? "border-primary bg-primary-soft text-foreground" : "border-border text-muted-foreground hover:bg-surface-2")}>
                  <I className="h-4 w-4" />
                  {l}
                </button>
              ))}
            </div>
          </div>
          {method === "Bank transfer" && (
            <div className="space-y-1.5 rounded-lg border border-border bg-surface-2 p-3 text-xs">
              <div className="flex justify-between"><span className="text-muted-foreground">Beneficiary</span><span>NEXORA Client Funds (demo)</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Account</span><span className="num">00 0000 0000 (placeholder)</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Reference</span><span className="num">NX-{hashString(asset).toString().slice(0, 8)}</span></div>
              <p className="pt-1 text-[11px] text-warning">Placeholder details. Client-money accounts are provided only by an authorised banking partner.</p>
            </div>
          )}
          <AmountInput value={amount} onChange={setAmount} suffix={asset} />
          <Button className="w-full" size="lg" disabled={!(amt > 0)} onClick={submit}>Simulate {asset} deposit</Button>
        </>
      ) : (
        <>
          <div className="space-y-1.5">
            <label className="label-xs">Network</label>
            <Select value={network} onValueChange={setNetwork}>
              <SelectTrigger className="h-11 bg-surface"><SelectValue /></SelectTrigger>
              <SelectContent>
                {networks.map((n) => <SelectItem key={n} value={n} disabled={n.includes("soon")}>{n}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-4 rounded-xl border border-border bg-surface-2 p-4">
            <div className="grid h-24 w-24 shrink-0 place-items-center rounded-lg bg-white/95 text-black"><QrCode className="h-16 w-16" /></div>
            <div className="min-w-0 space-y-2">
              <div className="label-xs">Demo deposit address</div>
              <div className="num break-all text-xs">{addr}</div>
              <Button size="sm" variant="secondary" onClick={() => { navigator.clipboard?.writeText(addr); toast("Address copied"); }}><Copy /> Copy</Button>
            </div>
          </div>
          <div className="flex gap-2 rounded-lg border border-danger/30 bg-danger-soft p-3 text-xs text-danger">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            Demo address only. Do not send real funds. Only send {asset} on the {network} network — assets sent on the wrong network may be lost.
          </div>
          <AmountInput value={amount} onChange={setAmount} suffix={asset} label="Simulate incoming amount" />
          <Button className="w-full" size="lg" disabled={!(amt > 0)} onClick={submit}>Simulate incoming deposit</Button>
        </>
      )}
    </div>
  );
}

function WithdrawForm({ initialAsset, onDone }: { initialAsset?: string; onDone: () => void }) {
  const ledger = useAccount((s) => s.ledger);
  const allowlist = useAccount((s) => s.allowlist);
  const withdraw = useAccount((s) => s.withdraw);
  const mfa = useAccount((s) => s.user?.mfaEnabled);
  const bal = useMemo(() => balancesOf(ledger), [ledger]);
  const held = ALL_ASSETS.filter((a) => (bal[a] ?? 0) > 0);
  const [asset, setAsset] = useState(initialAsset && held.includes(initialAsset) ? initialAsset : held[0] ?? "USD");
  const fiat = isFiat(asset);
  const networks = INSTRUMENT_MAP[`${asset}-USD`]?.networks?.filter((n) => !n.includes("soon")) ?? [];
  const [network, setNetwork] = useState(networks[0] ?? "");
  const [dest, setDest] = useState("");
  const [amount, setAmount] = useState("");
  const [code, setCode] = useState("");
  useEffect(() => {
    setNetwork(INSTRUMENT_MAP[`${asset}-USD`]?.networks?.[0] ?? "");
    setDest("");
  }, [asset]);
  const amt = parseFloat(amount) || 0;
  const available = bal[asset] ?? 0;
  const usd = valueUSD(asset, amt);
  const saved = allowlist.filter((a) => a.asset === asset && a.network === network);
  const addrValid = fiat ? dest.trim().length >= 6 : /^[a-zA-Z0-9]{20,}$/.test(dest.trim());

  const submit = () => {
    if (mfa && code.length !== 6) return toast.error("Enter the 6-digit authentication code (any 6 digits in demo).");
    const r = withdraw(asset, amt, dest.trim(), fiat ? undefined : network);
    if (r.ok) {
      toast.success("Withdrawal requested (simulated)", { description: usd >= 10_000 ? "Requires dual approval by operations." : "Processing." });
      onDone();
    } else toast.error(r.error);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="label-xs">Asset</label>
        <AssetSelect value={asset} onChange={setAsset} assets={held.length ? held : ["USD"]} />
        <div className="text-xs text-muted-foreground">Available: <span className="num text-foreground">{fmtQty(available)} {asset}</span></div>
      </div>
      {!fiat && (
        <div className="space-y-1.5">
          <label className="label-xs">Network</label>
          <Select value={network} onValueChange={setNetwork}>
            <SelectTrigger className="h-11 bg-surface"><SelectValue /></SelectTrigger>
            <SelectContent>{networks.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}
      <div className="space-y-1.5">
        <label className="label-xs">{fiat ? "Linked bank account / IBAN" : "Destination address"}</label>
        <Input value={dest} onChange={(e) => setDest(e.target.value)} placeholder={fiat ? "e.g. GB29 NWBK 6016 1331 9268 19" : "Paste address"} className="num h-11 bg-surface" />
        {saved.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {saved.map((s) => (
              <button key={s.id} onClick={() => setDest(s.address)} className="rounded-md bg-surface-2 px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground" disabled={s.activeFrom > Date.now()}>
                {s.label}{s.activeFrom > Date.now() ? " (24h hold)" : ""}
              </button>
            ))}
          </div>
        )}
        {dest && !addrValid && <div className="text-xs text-danger">This doesn’t look like a valid {fiat ? "account" : `${network} address`}.</div>}
      </div>
      <AmountInput value={amount} onChange={setAmount} suffix={asset} max={() => setAmount(String(available))} />
      {amt > available && <div className="text-xs text-danger">Amount exceeds available balance.</div>}
      {usd >= 10_000 && (
        <div className="flex gap-2 rounded-lg border border-primary/25 bg-primary-soft p-3 text-xs text-primary">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Withdrawals ≥ $10,000 require approval by two independent operations officers.
        </div>
      )}
      {mfa && (
        <div className="space-y-1.5">
          <label className="label-xs">Authenticator code</label>
          <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="••••••" className="num h-11 bg-surface tracking-[0.5em]" />
        </div>
      )}
      <Button className="w-full" size="lg" disabled={!(amt > 0) || amt > available || !addrValid} onClick={submit}>Request withdrawal</Button>
    </div>
  );
}

function ConvertForm({ initialAsset, onDone }: { initialAsset?: string; onDone: () => void }) {
  const ledger = useAccount((s) => s.ledger);
  const convert = useAccount((s) => s.convert);
  const bal = useMemo(() => balancesOf(ledger), [ledger]);
  const [from, setFrom] = useState(initialAsset && ALL_ASSETS.includes(initialAsset) ? initialAsset : "USD");
  const [to, setTo] = useState(from === "EUR" ? "USD" : "EUR");
  const [amount, setAmount] = useState("");
  const amt = parseFloat(amount) || 0;
  const rate = valueUSD(from, 1) / (valueUSD(to, 1) || 1);
  const out = amt * rate * (1 - 0.003);

  const submit = () => {
    const r = convert(from, to, amt);
    if (r.ok) {
      toast.success("Converted (simulated)", { description: `${fmtQty(amt)} ${from} → ${fmtQty(out)} ${to}` });
      onDone();
    } else toast.error(r.error);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label className="label-xs">From</label>
        <AssetSelect value={from} onChange={setFrom} assets={ALL_ASSETS} />
        <div className="text-xs text-muted-foreground">Available: <span className="num text-foreground">{fmtQty(bal[from] ?? 0)} {from}</span></div>
      </div>
      <AmountInput value={amount} onChange={setAmount} suffix={from} max={() => setAmount(String(bal[from] ?? 0))} />
      <div className="flex justify-center">
        <button onClick={() => { setFrom(to); setTo(from); }} className="grid h-9 w-9 place-items-center rounded-full border border-border bg-surface-2 hover:bg-surface-3" aria-label="Swap">
          <ArrowDownUp className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-1.5">
        <label className="label-xs">To</label>
        <AssetSelect value={to} onChange={setTo} assets={ALL_ASSETS.filter((a) => a !== from)} />
      </div>
      <div className="space-y-1.5 rounded-lg bg-surface-2 p-3 text-xs">
        <div className="flex justify-between"><span className="text-muted-foreground">Rate</span><span className="num">1 {from} = {rate.toPrecision(6)} {to}</span></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Spread fee</span><span className="num">0.30%</span></div>
        <div className="flex justify-between text-sm"><span className="text-muted-foreground">You receive</span><span className="num font-medium">{fmtQty(out)} {to}</span></div>
      </div>
      <p className="text-[11px] text-muted-foreground">Currency conversion is a spot exchange service and is distinct from leveraged forex trading.</p>
      <Button className="w-full" size="lg" disabled={!(amt > 0) || amt > (bal[from] ?? 0)} onClick={submit}>Convert</Button>
    </div>
  );
}

function AmountInput({ value, onChange, suffix, label = "Amount", max }: { value: string; onChange: (v: string) => void; suffix: string; label?: string; max?: () => void }) {
  return (
    <div className="space-y-1.5">
      <label className="label-xs">{label}</label>
      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 focus-within:border-primary/60">
        <Input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.00" className="num h-12 border-0 bg-transparent px-0 text-lg focus-visible:ring-0" />
        {max && <button onClick={max} className="rounded bg-surface-3 px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">MAX</button>}
        <span className="text-sm text-muted-foreground">{suffix}</span>
      </div>
    </div>
  );
}
