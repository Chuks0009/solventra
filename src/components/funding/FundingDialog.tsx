import { useEffect, useMemo, useState } from "react";
import { ArrowDownUp, CreditCard, Info, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Segmented, AssetIcon } from "@/components/common";
import { useUI } from "@/store/ui";
import { useAccount, balancesOf } from "@/store/account";
import { CURRENCY_META, FIAT_CURRENCIES, INSTRUMENTS, INSTRUMENT_MAP } from "@/data/instruments";
import { DEPOSIT_CURRENCIES, WITHDRAW_CURRENCIES } from "@/config";
import { callFunction } from "@/lib/backend";
import { fmtMoney, fmtQty } from "@/lib/format";

const CRYPTO = INSTRUMENTS.filter((i) => i.assetClass === "crypto");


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

const ALL_ASSETS = ["NGN", "USD", ...FIAT_CURRENCIES.filter((c) => c !== "NGN" && c !== "USD"), ...CRYPTO.filter((c) => c.symbol !== "USDT").map((c) => c.symbol)];

function DepositForm({ onDone }: { initialAsset?: string; onDone: () => void }) {
  const deposit = useAccount((s) => s.deposit);
  const [currency, setCurrency] = useState(DEPOSIT_CURRENCIES[0]);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const amt = parseFloat(amount) || 0;

  const submit = async () => {
    setBusy(true);
    const r = await deposit(currency, amt);
    if (r.ok && r.authorization_url) {
      toast("Redirecting to Paystack…");
      window.location.href = r.authorization_url;
      return;
    }
    setBusy(false);
    toast.error(r.error ?? "Could not start the payment.");
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="label-xs">Currency</label>
        <AssetSelect value={currency} onChange={setCurrency} assets={DEPOSIT_CURRENCIES} />
      </div>
      <div className="flex gap-3 rounded-lg border border-border bg-surface-2 p-3 text-xs text-muted-foreground">
        <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        Pay securely with card, bank transfer or USSD through Paystack. Your balance is credited as soon as the payment is confirmed.
      </div>
      <AmountInput value={amount} onChange={setAmount} suffix={currency} />
      <div className="flex flex-wrap gap-1.5">
        {[5000, 20000, 50000, 100000].map((v) => (
          <button key={v} onClick={() => setAmount(String(v))} className="rounded-md bg-surface-2 px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground">{fmtMoney(v, currency, { decimals: 0 })}</button>
        ))}
      </div>
      <Button className="w-full" size="lg" disabled={!(amt > 0) || busy} onClick={() => void submit()}>
        {busy ? <Loader2 className="animate-spin" /> : null} Pay {amt ? fmtMoney(amt, currency) : ""}
      </Button>
      <p className="flex gap-1.5 text-[11px] text-muted-foreground"><Info className="mt-px h-3.5 w-3.5 shrink-0" /> To fund in another currency, deposit naira and convert at the live rate. Crypto deposits are coming soon.</p>
    </div>
  );
}

function WithdrawForm({ initialAsset, onDone }: { initialAsset?: string; onDone: () => void }) {
  const ledger = useAccount((s) => s.ledger);
  const withdraw = useAccount((s) => s.withdraw);
  const kyc = useAccount((s) => s.user?.kycStatus);
  const bal = useMemo(() => balancesOf(ledger), [ledger]);
  const [currency, setCurrency] = useState(initialAsset && WITHDRAW_CURRENCIES.includes(initialAsset) ? initialAsset : WITHDRAW_CURRENCIES[0]);
  const [bank, setBank] = useState({ bank_name: "", account_number: "", account_name: "" });
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const amt = parseFloat(amount) || 0;
  const available = bal[currency] ?? 0;
  const bankValid = bank.bank_name.trim().length >= 2 && /^[0-9A-Za-z ]{6,34}$/.test(bank.account_number.trim()) && bank.account_name.trim().length >= 3;

  if (kyc !== "verified")
    return (
      <div className="space-y-3 text-sm">
        <div className="flex gap-2 rounded-lg border border-primary/25 bg-primary-soft p-3 text-primary"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Verify your identity to enable withdrawals.</div>
        <p className="text-muted-foreground">{kyc === "pending" ? "Your documents are being reviewed. You will be notified when it is done." : "It takes a few minutes: upload an ID document in Settings → Verification."}</p>
        {kyc !== "pending" && <Button className="w-full" onClick={() => { onDone(); window.location.assign("/app/settings?tab=verification"); }}>Verify now</Button>}
      </div>
    );

  const submit = async () => {
    setBusy(true);
    const r = await withdraw(currency, amt, { bank_name: bank.bank_name.trim(), account_number: bank.account_number.trim(), account_name: bank.account_name.trim() });
    setBusy(false);
    if (r.ok) {
      toast.success("Withdrawal requested", { description: "Our team reviews withdrawals and pays out within one business day." });
      onDone();
    } else toast.error(r.error);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="label-xs">Currency</label>
        <AssetSelect value={currency} onChange={setCurrency} assets={WITHDRAW_CURRENCIES} />
        <div className="text-xs text-muted-foreground">Available: <span className="num text-foreground">{fmtMoney(available, currency)}</span></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><label className="label-xs">Bank name</label><Input value={bank.bank_name} onChange={(e) => setBank({ ...bank, bank_name: e.target.value })} placeholder="e.g. GTBank" className="h-11 bg-surface" /></div>
        <div className="space-y-1.5"><label className="label-xs">Account number</label><Input inputMode="numeric" value={bank.account_number} onChange={(e) => setBank({ ...bank, account_number: e.target.value.replace(/[^0-9A-Za-z ]/g, "") })} placeholder="0123456789" className="num h-11 bg-surface" /></div>
      </div>
      <div className="space-y-1.5"><label className="label-xs">Account name</label><Input value={bank.account_name} onChange={(e) => setBank({ ...bank, account_name: e.target.value })} placeholder="Must match your Solventra account name" className="h-11 bg-surface" /></div>
      <AmountInput value={amount} onChange={setAmount} suffix={currency} max={() => setAmount(String(Math.floor(available * 100) / 100))} />
      {amt > available && <div className="text-xs text-danger">Amount exceeds available balance.</div>}
      <div className="flex gap-2 rounded-lg border border-border bg-surface-2 p-3 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> The amount is held immediately. Operations reviews every withdrawal and sends it to the account above, usually within one business day.
      </div>
      <Button className="w-full" size="lg" disabled={!(amt > 0) || amt > available || !bankValid || busy} onClick={() => void submit()}>{busy ? <Loader2 className="animate-spin" /> : null} Request withdrawal</Button>
    </div>
  );
}

function ConvertForm({ initialAsset, onDone }: { initialAsset?: string; onDone: () => void }) {
  const ledger = useAccount((s) => s.ledger);
  const convert = useAccount((s) => s.convert);
  const bal = useMemo(() => balancesOf(ledger), [ledger]);
  const [from, setFrom] = useState(initialAsset && ALL_ASSETS.includes(initialAsset) ? initialAsset : "NGN");
  const [to, setTo] = useState(from === "USD" ? "NGN" : "USD");
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const amt = parseFloat(amount) || 0;
  const out = rate ? amt * (1 - 0.003) * rate : 0;

  useEffect(() => {
    let live = true;
    setRate(null);
    void callFunction("invest", { action: "rate", from, to }).then((r) => live && r.ok && setRate(Number(r.rate)));
    return () => {
      live = false;
    };
  }, [from, to]);

  const submit = async () => {
    setBusy(true);
    const r = await convert(from, to, amt);
    setBusy(false);
    if (r.ok) {
      toast.success("Converted", { description: `${fmtQty(amt)} ${from} → ${fmtQty(Number(r.received ?? out))} ${to}` });
      onDone();
    } else toast.error(r.error);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label className="label-xs">From</label>
        <AssetSelect value={from} onChange={(v) => { setFrom(v); if (v === to) setTo(from); }} assets={ALL_ASSETS} />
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
        <div className="flex justify-between"><span className="text-muted-foreground">Live rate</span><span className="num">{rate ? `1 ${from} = ${rate.toPrecision(6)} ${to}` : "Loading…"}</span></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Spread fee</span><span className="num">0.30%</span></div>
        <div className="flex justify-between text-sm"><span className="text-muted-foreground">You receive (est.)</span><span className="num font-medium">{fmtQty(out)} {to}</span></div>
      </div>
      <p className="text-[11px] text-muted-foreground">The final rate is fixed when you confirm.</p>
      <Button className="w-full" size="lg" disabled={!(amt > 0) || amt > (bal[from] ?? 0) || !rate || busy} onClick={() => void submit()}>{busy ? <Loader2 className="animate-spin" /> : null} Convert</Button>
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
