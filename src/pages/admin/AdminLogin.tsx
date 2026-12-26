import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft, ArrowLeftRight, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, Moon, Scale, ShieldCheck, Sun, Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, callRpc } from "@/lib/backend";
import { useAccount } from "@/store/account";

const DUTIES = [
  { icon: Wallet, title: "Approve deposits", body: "Credit balances only after the coins arrive." },
  { icon: ArrowLeftRight, title: "Pay withdrawals", body: "Send payouts and mark them paid." },
  { icon: ShieldCheck, title: "Verify customers", body: "Review identity documents." },
  { icon: Scale, title: "Reconcile the ledger", body: "Every posting nets to zero." },
];

/** Admin console sign-in, laid out like the user dashboard. Access is still decided server-side by `is_admin()`. */
export function AdminLogin() {
  const session = useAccount((s) => s.session);
  const user = useAccount((s) => s.user);
  const theme = useAccount((s) => s.settings.theme);
  const updateSettings = useAccount((s) => s.updateSettings);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [caps, setCaps] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !pw) return toast.error("Enter the admin email and password");
    setBusy(true);
    setDenied(false);
    if (session) await supabase.auth.signOut();
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    if (error || !data.user) {
      setBusy(false);
      return toast.error(authErrorMessage(error?.message ?? "Sign-in failed"));
    }
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (!isAdmin) {
      await supabase.auth.signOut();
      setBusy(false);
      setDenied(true);
      return;
    }
    void callRpc("client_log", { _action: "security.admin_signin", _detail: "Admin console sign-in" });
    setBusy(false);
    toast.success("Welcome to the admin console");
  };

  return (
    <div className="min-h-screen bg-background">
      <div>
        <div>
          <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border/50 bg-background/80 px-4 backdrop-blur-xl md:px-8">
            <Logo />
            <span className="hidden h-5 w-px bg-border sm:block" />
            <div className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
              <ShieldCheck className="h-4 w-4 text-primary" /> Admin console
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <span className="hidden items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-[11.5px] font-medium text-success sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-success" /> Secure connection
              </span>
              <Button variant="ghost" size="icon" onClick={() => updateSettings({ theme: theme === "dark" ? "light" : "dark" })} aria-label="Toggle theme">
                {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
              </Button>
              <Button variant="ghost" size="sm" asChild><Link to="/"><ArrowLeft /> Home</Link></Button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1100px] px-4 py-8 md:px-8 md:py-12">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
              <div className="mb-6">
                <div className="label-xs mb-2">Staff only</div>
                <h1 className="text-[20px] leading-snug md:text-[24px]">Admin sign-in</h1>
                <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Use your administrator email and password. Every session and action is recorded in the audit log.</p>
              </div>

              <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
                {/* Sign-in form */}
                <div className="panel p-6 sm:p-8">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-soft text-primary"><KeyRound className="h-5 w-5" /></span>
                    <div>
                      <div className="font-medium">Administrator sign-in</div>
                      <div className="text-xs text-muted-foreground">Admin rights are checked on the server after sign-in.</div>
                    </div>
                  </div>

                  {session && user && user.role !== "admin" && (
                    <p className="mt-6 rounded-xl border border-border bg-surface-2 p-3 text-[13px] text-muted-foreground">
                      You are signed in as {user.email}, which is not an admin account. Signing in here will sign you out of it.
                    </p>
                  )}
                  {denied && (
                    <p role="alert" className="mt-6 rounded-xl border border-danger/30 bg-danger-soft p-3 text-[13px] text-danger">
                      That account does not have admin access.
                    </p>
                  )}

                  <form onSubmit={submit} className="mt-7 space-y-4">
                    <div className="space-y-1.5">
                      <label className="label-xs" htmlFor="adm-email">Admin email</label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input id="adm-email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@solventra.online" className="h-12 bg-surface pl-10" />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between">
                        <label className="label-xs" htmlFor="adm-pw">Password</label>
                        <Link to="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</Link>
                      </div>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="adm-pw" type={show ? "text" : "password"} required autoComplete="current-password" value={pw}
                          onChange={(e) => setPw(e.target.value)} onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
                          placeholder="••••••••" className="h-12 bg-surface pl-10 pr-10"
                        />
                        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={show ? "Hide password" : "Show password"}>
                          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {caps && <p className="text-xs text-warning">Caps Lock is on.</p>}
                    </div>
                    <Button type="submit" size="lg" className="w-full" disabled={busy}>
                      {busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Sign in to console
                    </Button>
                  </form>

                  <p className="mt-6 text-center text-xs text-muted-foreground">
                    Not staff? <Link to="/login" className="text-primary hover:underline">Customer sign-in</Link>
                  </p>
                </div>

                {/* Side panels */}
                <div className="space-y-5">
                  <div className="panel p-5">
                    <div className="font-medium">After you sign in</div>
                    <div className="mt-4 space-y-3.5">
                      {DUTIES.map((d) => (
                        <div key={d.title} className="flex items-start gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface-2"><d.icon className="h-[17px] w-[17px] text-primary" strokeWidth={1.8} /></span>
                          <div>
                            <div className="text-[13.5px] font-medium">{d.title}</div>
                            <div className="text-xs text-muted-foreground">{d.body}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="panel p-5">
                    <div className="font-medium">Security</div>
                    <ul className="mt-3 space-y-2 text-[13px] text-muted-foreground">
                      {["Encrypted connection (TLS)", "Admin role verified by the database", "Every action written to the audit log", "Signs out any customer session first"].map((t) => (
                        <li key={t} className="flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" /> {t}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          </main>
        </div>
      </div>
    </div>
  );
}
