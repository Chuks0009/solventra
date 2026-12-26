import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock, Copy, Info, Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Segmented, AssetIcon } from "@/components/common";
import { useUI } from "@/store/ui";
import { useAccount, balancesOf } from "@/store/account";
import { useMarket } from "@/store/market";
import { INSTRUMENTS, INSTRUMENT_MAP } from "@/data/instruments";
import { fmtMoney, fmtQty } from "@/lib/format";

const CRYPTO = INSTRUMENTS.filter((i) => i.assetClass === "crypto");
const STABLE = new Set(["USDT", "USDC"]);

/** Live USD price of a coin (stablecoins count as $1). */
function useCoinPrice(asset: string) {
  return useMarket((s) => (STABLE.has(asset) ? 1 : s.quotes[`${asset}-USD`]?.price ?? 0));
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
          </div>
          <DialogDescription className="sr-only">Deposit or withdraw US dollars using crypto</DialogDescription>
          <Segmented
            className="mt-3 w-full [&>button]:flex-1"
            value={mode}
            onChange={setMode}
            options={[
              { value: "deposit", label: "Deposit" },
              { value: "withdraw", label: "Withdraw" },
            ]}
          />
        </DialogHeader>
        <div className="max-h-[70vh] overflow-y-auto p-5">
          {mode === "deposit" && <DepositForm initialAsset={funding.asset} onDone={closeFunding} />}
          {mode === "withdraw" && <WithdrawForm initialAsset={funding.asset} onDone={closeFunding} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CoinSelect({ value, onChange, assets }: { value: string; onChange: (v: string) => void; assets: string[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-11 bg-surface">
        <SelectValue placeholder="Choose a coin" />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {assets.map((a) => (
          <SelectItem key={a} value={a}>
            <span className="flex items-center gap-2">
              <AssetIcon symbol={a} inst={INSTRUMENT_MAP[`${a}-USD`]} size={20} />
              {a} <span className="text-muted-foreground">· {INSTRUMENT_MAP[`${a}-USD`]?.name ?? a}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function NetworkSelect({ value, onChange, networks }: { value: string; onChange: (v: string) => void; networks: string[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-11 bg-surface"><SelectValue placeholder="Choose a network" /></SelectTrigger>
      <SelectContent>{networks.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
    </Select>
  );
}

function copy(text: string, what: string) {
  void navigator.clipboard?.writeText(text).then(
    () => toast.success(`${what} copied`),
    () => toast.error("Copy failed. Select the text and copy it manually."),
  );
}

function DepositForm({ initialAsset, onDone }: { initialAsset?: string; onDone: () => void }) {
  const wallets = useAccount((s) => s.depositWallets);
  const requestDeposit = useAccount((s) => s.requestDeposit);
  const assets = useMemo(() => Array.from(new Set(wallets.map((w) => w.asset))), [wallets]);
  const [asset, setAsset] = useState("");
  const [walletId, setWalletId] = useState("");
  const [amount, setAmount] = useState("");
  const [hash, setHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ amount: number; asset: string } | null>(null);
  const price = useCoinPrice(asset);
  const amt = parseFloat(amount) || 0;

  // Pick a sensible coin and network, and follow live changes an admin makes.
  useEffect(() => {
    if (!assets.length) return;
    if (!assets.includes(asset)) setAsset(initialAsset && assets.includes(initialAsset) ? initialAsset : assets[0]);
  }, [assets, asset, initialAsset]);
  const networks = wallets.filter((w) => w.asset === asset);
  useEffect(() => {
    if (!networks.some((w) => w.id === walletId)) setWalletId(networks[0]?.id ?? "");
  }, [networks, walletId]);
  const wallet = wallets.find((w) => w.id === walletId);

  if (done)
    return (
      <div className="space-y-4 py-2 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-warning-soft"><Clock className="h-6 w-6 text-warning" /></div>
        <div>
          <div className="text-lg font-semibold">Deposit pending approval</div>
          <p className="mt-1 text-sm text-muted-foreground">
            Your deposit of <b className="text-foreground">{fmtMoney(done.amount, "USD")}</b> in {done.asset} has been submitted. It will be credited to your balance as soon as our team confirms the payment. We'll notify you.
          </p>
        </div>
        <Button className="w-full" onClick={onDone}>Done</Button>
      </div>
    );

  if (!wallets.length)
    return (
      <div className="flex gap-3 rounded-lg border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
        Deposits are temporarily unavailable. Please try again later or contact support.
      </div>
    );

  const submit = async () => {
    if (!wallet) return;
    setBusy(true);
    const r = await requestDeposit(wallet.id, amt, hash);
    setBusy(false);
    if (r.ok) setDone({ amount: amt, asset: wallet.asset });
    else toast.error(r.error ?? "Could not submit the deposit.");
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="label-xs">Coin</label>
          <CoinSelect value={asset} onChange={setAsset} assets={assets} />
        </div>
        <div className="space-y-1.5">
          <label className="label-xs">Network</label>
          <Select value={walletId} onValueChange={setWalletId}>
            <SelectTrigger className="h-11 bg-surface"><SelectValue placeholder="Network" /></SelectTrigger>
            <SelectContent>{networks.map((w) => <SelectItem key={w.id} value={w.id}>{w.network}{w.isTest ? " · TEST" : ""}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <AmountInput value={amount} onChange={setAmount} label="Amount (US dollars)" prefix="$" />
      <div className="flex flex-wrap gap-1.5">
        {[50, 100, 500, 1000].map((v) => (
          <button key={v} onClick={() => setAmount(String(v))} className="rounded-md bg-surface-2 px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground">{fmtMoney(v, "USD", { decimals: 0 })}</button>
        ))}
      </div>

      {wallet && (
        <div className="space-y-3 rounded-xl border border-border bg-surface-2 p-4">
          {wallet.isTest && (
            <div className="flex gap-2 rounded-lg border border-danger/40 bg-danger-soft p-3 text-[12.5px] text-danger">
              <TriangleAlert className="mt-px h-4 w-4 shrink-0" />
              <div><span className="font-semibold">Test wallet address. Do not send real funds.</span> This address is a placeholder while deposits are being set up. Coins sent to it cannot be received or credited.</div>
            </div>
          )}
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Send exactly</span>
            <span className="num text-sm font-semibold">{amt > 0 && price > 0 ? `≈ ${fmtQty(amt / price)} ${wallet.asset}` : `— ${wallet.asset}`}</span>
          </div>
          <div>
            <div className="label-xs mb-1.5">To this {wallet.asset} address ({wallet.network}){wallet.isTest && <span className="ml-1.5 rounded bg-danger px-1.5 py-px text-[10px] font-semibold text-white">TEST</span>}</div>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-2.5">
              <span className="num min-w-0 flex-1 break-all text-[13px]">{wallet.address}</span>
              <Button size="sm" variant="secondary" className="h-8 shrink-0" onClick={() => copy(wallet.address, "Address")}><Copy /> Copy</Button>
            </div>
          </div>
          {wallet.memo && (
            <div>
              <div className="label-xs mb-1.5">Memo / tag (required)</div>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-2.5">
                <span className="num flex-1 text-[13px]">{wallet.memo}</span>
                <Button size="sm" variant="secondary" className="h-8" onClick={() => copy(wallet.memo!, "Memo")}><Copy /> Copy</Button>
              </div>
            </div>
          )}
          <div className="flex gap-2 text-[11.5px] text-warning">
            <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" />
            Send only {wallet.asset} on the {wallet.network} network. Coins sent on another network may be lost.
          </div>
          {price > 0 && !STABLE.has(wallet.asset) && <div className="text-[11px] text-muted-foreground">Live price: 1 {wallet.asset} = {fmtMoney(price, "USD")}. You are credited the dollar amount our team confirms.</div>}
        </div>
      )}

      <div className="space-y-1.5">
        <label className="label-xs">Transaction hash (optional)</label>
        <Input value={hash} onChange={(e) => setHash(e.target.value.trim())} placeholder="Paste it to help us confirm faster" className="num h-11 bg-surface" />
      </div>

      <Button className="w-full" size="lg" disabled={!wallet || !(amt >= 1) || busy} onClick={() => void submit()}>
        {busy ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} I've sent {amt ? fmtMoney(amt, "USD") : "the payment"}
      </Button>
      <p className="flex gap-1.5 text-[11px] text-muted-foreground">
        <Info className="mt-px h-3.5 w-3.5 shrink-0" /> Your deposit stays pending until an admin confirms the payment. It is then credited to your US dollar balance, ready to trade and invest.
      </p>
    </div>
  );
}

const WITHDRAW_COINS = ["USDT", "USDC", ...CRYPTO.map((c) => c.symbol).filter((s) => !STABLE.has(s))];
const MEMO_NETWORKS = /XRP|Stellar|TON|Cosmos|EOS|Hedera|BNB Beacon/i;

function WithdrawForm({ initialAsset, onDone }: { initialAsset?: string; onDone: () => void }) {
  const ledger = useAccount((s) => s.ledger);
  const withdraw = useAccount((s) => s.withdraw);
  const kyc = useAccount((s) => s.user?.kycStatus);
  const available = useMemo(() => balancesOf(ledger).USD ?? 0, [ledger]);
  const [asset, setAsset] = useState(initialAsset && WITHDRAW_COINS.includes(initialAsset) ? initialAsset : "USDT");
  const networks = (INSTRUMENT_MAP[`${asset}-USD`]?.networks ?? []).filter((n) => !n.includes("soon"));
  const [network, setNetwork] = useState(networks[0] ?? "");
  const [address, setAddress] = useState("");
  const [memo, setMemo] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const price = useCoinPrice(asset);
  const amt = parseFloat(amount) || 0;
  useEffect(() => {
    if (!networks.includes(network)) setNetwork(networks[0] ?? "");
  }, [asset]); // eslint-disable-line react-hooks/exhaustive-deps

  if (kyc !== "verified")
    return (
      <div className="space-y-3 text-sm">
        <div className="flex gap-2 rounded-lg border border-primary/25 bg-primary-soft p-3 text-primary"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Verify your identity to enable withdrawals.</div>
        <p className="text-muted-foreground">{kyc === "pending" ? "Your documents are being reviewed. You will be notified when it is done." : "It takes a few minutes: upload an ID document in Settings → Verification."}</p>
        {kyc !== "pending" && <Button className="w-full" onClick={() => { onDone(); window.location.assign("/app/settings?tab=verification"); }}>Verify now</Button>}
      </div>
    );

  const addressOk = address.trim().length >= 10;
  const submit = async () => {
    setBusy(true);
    const r = await withdraw(amt, { asset, network, address: address.trim(), memo: memo.trim() || undefined });
    setBusy(false);
    if (r.ok) {
      toast.success("Withdrawal pending approval", { description: "The amount is held. You'll be notified when it is sent." });
      onDone();
    } else toast.error(r.error);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-surface-2 p-3 text-sm">
        <span className="text-muted-foreground">Available balance</span>
        <span className="num float-right font-semibold">{fmtMoney(available, "USD")}</span>
      </div>
      <AmountInput value={amount} onChange={setAmount} label="Amount (US dollars)" prefix="$" max={() => setAmount(String(Math.floor(available * 100) / 100))} />
      {amt > available && <div className="text-xs text-danger">Amount exceeds your available balance.</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><label className="label-xs">Receive in</label><CoinSelect value={asset} onChange={setAsset} assets={WITHDRAW_COINS} /></div>
        <div className="space-y-1.5"><label className="label-xs">Network</label><NetworkSelect value={network} onChange={setNetwork} networks={networks} /></div>
      </div>
      <div className="space-y-1.5">
        <label className="label-xs">Your {asset} wallet address</label>
        <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder={`Paste your ${asset} address on ${network || "the network"}`} className="num h-11 bg-surface" />
      </div>
      {MEMO_NETWORKS.test(network) && (
        <div className="space-y-1.5">
          <label className="label-xs">Memo / tag (if your wallet needs one)</label>
          <Input value={memo} onChange={(e) => setMemo(e.target.value)} className="num h-11 bg-surface" />
        </div>
      )}
      {amt > 0 && price > 0 && !STABLE.has(asset) && <div className="text-xs text-muted-foreground">≈ {fmtQty(amt / price)} {asset} at the live price. The final amount is set when the payout is sent.</div>}
      <div className="flex gap-2 rounded-lg border border-border bg-surface-2 p-3 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> The amount is held immediately. Every withdrawal is approved by an admin before it is sent. Double-check the address and network.
      </div>
      <Button className="w-full" size="lg" disabled={!(amt >= 1) || amt > available || !addressOk || !network || busy} onClick={() => void submit()}>
        {busy ? <Loader2 className="animate-spin" /> : null} Request withdrawal
      </Button>
    </div>
  );
}

function AmountInput({ value, onChange, label = "Amount", prefix, max }: { value: string; onChange: (v: string) => void; label?: string; prefix?: string; max?: () => void }) {
  return (
    <div className="space-y-1.5">
      <label className="label-xs">{label}</label>
      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 focus-within:border-primary/60">
        {prefix && <span className="text-lg text-muted-foreground">{prefix}</span>}
        <Input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.00" className="num h-12 border-0 bg-transparent px-0 text-lg focus-visible:ring-0" />
        {max && <button onClick={max} className="rounded bg-surface-3 px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">MAX</button>}
        <span className="text-sm text-muted-foreground">USD</span>
      </div>
    </div>
  );
}
