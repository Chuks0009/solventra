import { useState } from "react";
import { ShieldCheck, Smartphone, KeyRound, Fingerprint, Monitor, Trash2, Plus, CheckCircle2, XCircle, Lock, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccount } from "@/store/account";
import { INSTRUMENTS } from "@/data/instruments";
import { fmtDateTime, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const QUIZ = [
  { q: "If you open a leveraged position with 1:10 leverage and the market moves 10% against you, what happens?", a: ["You lose about 10% of your margin", "You could lose approximately 100% of your margin", "Nothing until the position is closed"], correct: 1 },
  { q: "What does a stop-limit order guarantee?", a: ["Execution at the stop price", "Execution, but not price", "A price limit, but not execution"], correct: 2 },
  { q: "Selling a naked call option exposes you to…", a: ["Limited loss equal to the premium", "Potentially unlimited loss", "No loss if held to expiry"], correct: 1 },
  { q: "A futures position is marked to market…", a: ["Daily, with gains and losses settled to your margin", "Only at expiry", "Only when you close it"], correct: 0 },
];

export default function Security() {
  const user = useAccount((s) => s.user)!;
  const sessions = useAccount((s) => s.sessions);
  const allowlist = useAccount((s) => s.allowlist);
  const audit = useAccount((s) => s.audit);
  const updateUser = useAccount((s) => s.updateUser);
  const revokeSession = useAccount((s) => s.revokeSession);
  const addAllowlist = useAccount((s) => s.addAllowlist);
  const removeAllowlist = useAccount((s) => s.removeAllowlist);
  const complete = useAccount((s) => s.completeAppropriateness);
  const log = useAccount((s) => s.log);
  const [quiz, setQuiz] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [passkey, setPasskey] = useState(false);
  const [wl, setWl] = useState({ label: "", asset: "BTC", network: "Bitcoin", address: "" });

  const score = [
    user.mfaEnabled,
    passkey,
    user.kycStatus === "verified",
    allowlist.length > 0,
    sessions.length <= 2,
  ].filter(Boolean).length;
  const logins = audit.filter((a) => a.action.startsWith("auth.")).slice(0, 8);

  const submitQuiz = () => {
    const correct = QUIZ.filter((x, i) => answers[i] === x.correct).length;
    const passed = correct === QUIZ.length;
    complete(passed);
    setQuiz(false);
    setAnswers([]);
    passed ? toast.success("Assessment passed", { description: "Leveraged products, futures and options are now enabled (demo)." }) : toast.error(`${correct}/${QUIZ.length} correct`, { description: "Leveraged products remain restricted. You may retake the assessment." });
  };

  const crypto = INSTRUMENTS.filter((i) => i.assetClass === "crypto");
  const nets = crypto.find((c) => c.symbol === wl.asset)?.networks?.filter((n) => !n.includes("soon")) ?? [];

  return (
    <div>
      <PageHeader title="Security centre" crumbs={[{ label: "Security" }]} description="Authentication, devices, withdrawal protection and trading permissions." />

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="panel relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-success/15 blur-3xl" />
          <div className="text-sm text-muted-foreground">Security score</div>
          <div className="mt-3 flex items-end gap-2"><span className="num text-5xl font-semibold">{score}</span><span className="mb-1.5 text-muted-foreground">/ 5</span></div>
          <div className="mt-4 flex gap-1">{[1, 2, 3, 4, 5].map((n) => <div key={n} className={cn("h-1.5 flex-1 rounded-full", n <= score ? (score >= 4 ? "bg-success" : "bg-warning") : "bg-surface-3")} />)}</div>
          <ul className="mt-5 space-y-2 text-[13px]">
            {[
              ["Two-factor authentication", user.mfaEnabled],
              ["Passkey registered", passkey],
              ["Identity verified", user.kycStatus === "verified"],
              ["Withdrawal allowlist in use", allowlist.length > 0],
              ["No stale sessions", sessions.length <= 2],
            ].map(([l, ok]) => (
              <li key={l as string} className="flex items-center gap-2">{ok ? <CheckCircle2 className="h-4 w-4 text-success" /> : <XCircle className="h-4 w-4 text-muted-foreground" />}{l}</li>
            ))}
          </ul>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <SettingCard icon={Smartphone} title="Authenticator app (TOTP)" body="Require a 6-digit code at sign-in and for withdrawals.">
            <Switch checked={user.mfaEnabled} onCheckedChange={(v) => { if (!v) return toast.error("Disabling 2FA requires identity re-verification (demo restriction)."); updateUser({ mfaEnabled: v }); }} />
          </SettingCard>
          <SettingCard icon={Fingerprint} title="Passkeys" body="Phishing-resistant sign-in using your device biometrics.">
            <Button size="sm" variant={passkey ? "secondary" : "default"} onClick={() => { setPasskey(true); log("security.passkey", "Passkey registered (demo)"); toast.success("Passkey registered (demo)"); }}>{passkey ? "Registered" : "Add passkey"}</Button>
          </SettingCard>
          <SettingCard icon={KeyRound} title="Anti-phishing code" body="A personal code shown in every genuine NEXORA email.">
            <Button size="sm" variant="secondary" onClick={() => toast.success("Anti-phishing code set (demo)")}>Set code</Button>
          </SettingCard>
          <SettingCard icon={Lock} title="Withdrawal lock" body="Freeze all withdrawals instantly if you suspect compromise.">
            <Button size="sm" variant="destructive" onClick={() => { log("security.freeze", "Withdrawals frozen by client"); toast("Withdrawals frozen for 24h (demo)"); }}>Freeze</Button>
          </SettingCard>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-medium"><ListChecks className="h-4 w-4 text-muted-foreground" /> Trading permissions</h3>
            <span className="text-xs capitalize text-muted-foreground">{user.classification} investor</span>
          </div>
          <div className="mt-3 divide-y divide-border/60 text-[13px]">
            {[
              ["Stocks, ETFs, bonds", true],
              ["Crypto spot", true],
              ["Forex (leveraged, 1:30)", user.derivativesApproved || user.classification !== "retail"],
              ["Futures", user.derivativesApproved || user.classification !== "retail"],
              ["Options (multi-leg)", user.derivativesApproved || user.classification !== "retail"],
              ["Private placements", ["accredited", "institutional"].includes(user.classification)],
            ].map(([k, ok]) => (
              <div key={k as string} className="flex items-center justify-between py-2.5">
                <span>{k}</span>
                {ok ? <span className="flex items-center gap-1 text-success"><CheckCircle2 className="h-4 w-4" /> Enabled</span> : <span className="flex items-center gap-1 text-muted-foreground"><Lock className="h-3.5 w-3.5" /> Restricted</span>}
              </div>
            ))}
          </div>
          {!user.derivativesApproved && user.classification === "retail" && (
            <Button className="mt-4 w-full" onClick={() => setQuiz(true)}>Take the appropriateness assessment</Button>
          )}
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-medium">Withdrawal address allowlist</h3>
            <Button size="sm" variant="secondary" onClick={() => setAddOpen(true)}><Plus /> Add address</Button>
          </div>
          <div className="mt-3 space-y-2">
            {allowlist.map((a) => (
              <div key={a.id} className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-2.5 text-[13px]">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{a.label} <span className="text-xs font-normal text-muted-foreground">· {a.asset} on {a.network}</span></div>
                  <div className="num truncate text-[11px] text-muted-foreground">{a.address}</div>
                </div>
                {a.activeFrom > Date.now() ? <StatusBadge status="pending" /> : <StatusBadge status="active" />}
                <button onClick={() => removeAllowlist(a.id)} className="text-muted-foreground hover:text-danger"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            {!allowlist.length && <p className="py-6 text-center text-sm text-muted-foreground">No addresses yet. New addresses have a 24-hour security hold.</p>}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="panel p-5">
          <h3 className="font-medium">Active sessions & devices</h3>
          <div className="mt-3 space-y-2">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-2.5 text-[13px]">
                <Monitor className="h-4 w-4 text-muted-foreground" />
                <div className="flex-1"><div className="font-medium">{s.device} {s.current && <span className="ml-1 rounded bg-success-soft px-1.5 py-0.5 text-[10px] text-success">This device</span>}</div><div className="text-[11px] text-muted-foreground">{s.location} · {s.ip} · {timeAgo(s.lastActive)}</div></div>
                {!s.current && <Button size="sm" variant="ghost" className="h-7 text-danger" onClick={() => { revokeSession(s.id); toast("Session revoked"); }}>Revoke</Button>}
              </div>
            ))}
          </div>
        </div>
        <div className="panel p-5">
          <h3 className="font-medium">Login history</h3>
          <div className="mt-3 divide-y divide-border/60 text-[13px]">
            {logins.map((l) => (
              <div key={l.id} className="flex justify-between py-2"><span>{l.detail}</span><span className="num text-xs text-muted-foreground">{fmtDateTime(l.ts)}</span></div>
            ))}
          </div>
        </div>
      </div>

      {/* Appropriateness quiz */}
      <Dialog open={quiz} onOpenChange={setQuiz}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Appropriateness assessment</DialogTitle>
            <DialogDescription>Required before accessing leveraged and complex products. Answer all questions correctly to pass.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] space-y-4 overflow-y-auto">
            {QUIZ.map((x, i) => (
              <div key={i}>
                <div className="text-[13.5px] font-medium">{i + 1}. {x.q}</div>
                <div className="mt-2 space-y-1.5">
                  {x.a.map((opt, j) => (
                    <label key={j} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[13px]", answers[i] === j ? "border-primary bg-primary-soft" : "border-border hover:bg-surface-2")}>
                      <input type="radio" name={`q${i}`} checked={answers[i] === j} onChange={() => setAnswers((a) => { const n = [...a]; n[i] = j; return n; })} className="accent-[hsl(var(--primary))]" />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Button disabled={answers.filter((a) => a != null).length < QUIZ.length} onClick={submitQuiz}>Submit assessment</Button>
        </DialogContent>
      </Dialog>

      {/* Add allowlist */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add withdrawal address</DialogTitle>
            <DialogDescription>New addresses become usable after a 24-hour security hold.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Label (e.g. My Ledger)" value={wl.label} onChange={(e) => setWl({ ...wl, label: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <Select value={wl.asset} onValueChange={(v) => setWl({ ...wl, asset: v, network: crypto.find((c) => c.symbol === v)?.networks?.[0] ?? "" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-64">{crypto.map((c) => <SelectItem key={c.symbol} value={c.symbol}>{c.symbol}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={wl.network} onValueChange={(v) => setWl({ ...wl, network: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{nets.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Input placeholder="Address" className="num" value={wl.address} onChange={(e) => setWl({ ...wl, address: e.target.value.trim() })} />
            <Button className="w-full" disabled={!wl.label || !/^[a-zA-Z0-9]{20,}$/.test(wl.address)} onClick={() => { addAllowlist(wl); setAddOpen(false); setWl({ label: "", asset: "BTC", network: "Bitcoin", address: "" }); toast.success("Address added — active in 24h"); }}>
              <ShieldCheck /> Add address
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SettingCard({ icon: I, title, body, children }: { icon: typeof Lock; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="panel flex items-start gap-3 p-5">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-2"><I className="h-5 w-5 text-primary" /></div>
      <div className="flex-1"><div className="text-[14px] font-medium">{title}</div><div className="mt-0.5 text-xs text-muted-foreground">{body}</div></div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
