import { useState } from "react";
import { ShieldCheck, Smartphone, KeyRound, LogOut, Trash2, Plus, CheckCircle2, XCircle, Lock, ListChecks, LifeBuoy, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage } from "@/lib/backend";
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
  const session = useAccount((s) => s.session);
  const allowlist = useAccount((s) => s.allowlist);
  const audit = useAccount((s) => s.audit);
  const revokeSession = useAccount((s) => s.revokeSession);
  const addAllowlist = useAccount((s) => s.addAllowlist);
  const removeAllowlist = useAccount((s) => s.removeAllowlist);
  const complete = useAccount((s) => s.completeAppropriateness);
  const log = useAccount((s) => s.log);
  const [quiz, setQuiz] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pw, setPw] = useState({ a: "", b: "" });
  const [pwBusy, setPwBusy] = useState(false);
  const google = session?.user.app_metadata?.provider === "google";
  const emailConfirmed = !!session?.user.email_confirmed_at;
  const [wl, setWl] = useState({ label: "", asset: "BTC", network: "Bitcoin", address: "" });

  const checks: [string, boolean][] = [
    ["Email address confirmed", emailConfirmed],
    ["Identity verified", user.kycStatus === "verified"],
    ["Account in good standing", user.status === "active"],
  ];
  const score = checks.filter(([, ok]) => ok).length;
  const activity = audit.slice(0, 10);
  const strength = [/.{10,}/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pw.a)).length;
  const changePassword = async () => {
    if (strength < 3) return toast.error("Use 10+ characters with upper case, a number and a symbol");
    if (pw.a !== pw.b) return toast.error("Passwords don't match");
    setPwBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw.a });
    setPwBusy(false);
    if (error) return toast.error(authErrorMessage(error.message));
    log("security.password", "Password changed");
    toast.success("Password updated");
    setPwOpen(false);
    setPw({ a: "", b: "" });
  };

  const submitQuiz = () => {
    const correct = QUIZ.filter((x, i) => answers[i] === x.correct).length;
    const passed = correct === QUIZ.length;
    complete(passed);
    setQuiz(false);
    setAnswers([]);
    passed ? toast.success("Assessment passed", { description: "Recorded. Leveraged products will be available once they launch." }) : toast.error(`${correct}/${QUIZ.length} correct`, { description: "Leveraged products remain restricted. You may retake the assessment." });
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
          <div className="mt-3 flex items-end gap-2"><span className="num text-5xl font-semibold">{score}</span><span className="mb-1.5 text-muted-foreground">/ {checks.length}</span></div>
          <div className="mt-4 flex gap-1">{checks.map((_, n) => <div key={n} className={cn("h-1.5 flex-1 rounded-full", n < score ? (score === checks.length ? "bg-success" : "bg-warning") : "bg-surface-3")} />)}</div>
          <ul className="mt-5 space-y-2 text-[13px]">
            {checks.map(([l, ok]) => (
              <li key={l as string} className="flex items-center gap-2">{ok ? <CheckCircle2 className="h-4 w-4 text-success" /> : <XCircle className="h-4 w-4 text-muted-foreground" />}{l}</li>
            ))}
          </ul>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <SettingCard icon={KeyRound} title="Password" body={google ? "You sign in with Google. You can also set a password for email sign-in." : "Change the password you use to sign in."}>
            <Button size="sm" variant="secondary" onClick={() => setPwOpen(true)}>{google ? "Set password" : "Change"}</Button>
          </SettingCard>
          <SettingCard icon={LogOut} title="Other devices" body="Sign out everywhere except this browser, for example after using a shared computer.">
            <Button size="sm" variant="secondary" onClick={() => { revokeSession("others"); log("security.signout_others", "Signed out other devices"); toast.success("Other devices signed out"); }}>Sign out others</Button>
          </SettingCard>
          <SettingCard icon={Smartphone} title="Authenticator app (2FA)" body="Extra sign-in protection with a 6-digit code. Coming soon.">
            <Button size="sm" variant="secondary" disabled>Soon</Button>
          </SettingCard>
          <SettingCard icon={Lock} title="Suspect a problem?" body="If you think someone accessed your account, contact us and we will freeze withdrawals immediately.">
            <Button size="sm" variant="destructive" asChild><Link to="/app/support"><LifeBuoy /> Report</Link></Button>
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
        <div className="panel p-5 xl:col-span-2">
          <h3 className="font-medium">Recent account activity</h3>
          <div className="mt-3 divide-y divide-border/60 text-[13px]">
            {activity.length ? activity.map((l) => (
              <div key={l.id} className="flex justify-between gap-4 py-2"><span><span className="text-muted-foreground">{l.action}</span> {l.detail}</span><span className="num shrink-0 text-xs text-muted-foreground">{fmtDateTime(l.ts)}</span></div>
            )) : <p className="py-4 text-center text-muted-foreground">No activity yet.</p>}
          </div>
        </div>
      </div>

      <Dialog open={pwOpen} onOpenChange={setPwOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{google ? "Set a password" : "Change password"}</DialogTitle><DialogDescription>Use at least 10 characters with upper case, a number and a symbol.</DialogDescription></DialogHeader>
          <Input type="password" autoComplete="new-password" placeholder="New password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} />
          <div className="flex gap-1">{[0, 1, 2, 3].map((n) => <div key={n} className={cn("h-1 flex-1 rounded-full", n < strength ? (strength >= 3 ? "bg-success" : "bg-warning") : "bg-surface-3")} />)}</div>
          <Input type="password" autoComplete="new-password" placeholder="Confirm new password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} />
          <Button disabled={pwBusy} onClick={() => void changePassword()}>{pwBusy ? <Loader2 className="animate-spin" /> : null} Save password</Button>
        </DialogContent>
      </Dialog>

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
