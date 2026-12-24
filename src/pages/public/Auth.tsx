import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, UserRound, Building2, Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Logo } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Globe3D } from "@/components/three/Scene3D";
import { useAccount, type InvestorClass } from "@/store/account";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, callRpc } from "@/lib/backend";
import { cn } from "@/lib/utils";

function AuthShell({ children, side }: { children: React.ReactNode; side: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,560px)_1fr]">
      <div className="relative flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <Logo />
          <Link to="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Home</Link>
        </div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">{children}</div>
        <p className="text-center text-[11px] text-muted-foreground">Encrypted connection · Capital at risk when investing</p>
      </div>
      <div className="relative hidden overflow-hidden border-l border-border/60 bg-surface/40 lg:block">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute inset-0"><Globe3D variant="auth" /></div>
        <div className="absolute inset-x-0 bottom-0 p-10">{side}</div>
      </div>
    </div>
  );
}

const SideCopy = () => (
  <div className="glass max-w-lg rounded-2xl p-6">
    <div className="text-xl font-semibold">One account. Multiple markets.</div>
    <p className="mt-2 text-sm text-muted-foreground">Crypto, gold, mutual funds, treasury bills, fixed income and more in one account, with live prices.</p>
    <div className="mt-4 flex flex-wrap gap-2 text-xs">
      {["Live market prices", "Double-entry ledger", "Reviewed withdrawals", "Card deposits via Paystack"].map((t) => (
        <span key={t} className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1"><Check className="h-3 w-3 text-success" /> {t}</span>
      ))}
    </div>
  </div>
);

export function GoogleButton({ label = "Continue with Google" }: { label?: string }) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/app` } });
    if (error) {
      setBusy(false);
      toast.error(authErrorMessage(error.message));
    }
  };
  return (
    <Button type="button" size="lg" variant="secondary" className="w-full" onClick={go} disabled={busy}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-1.66 4.1-5.5 4.1-3.31 0-6-2.74-6-6.2s2.69-6.2 6-6.2c1.88 0 3.14.8 3.86 1.49l2.63-2.54C16.84 3.2 14.66 2.2 12 2.2 6.58 2.2 2.2 6.58 2.2 12s4.38 9.8 9.8 9.8c5.66 0 9.41-3.98 9.41-9.58 0-.64-.07-1.13-.16-1.62H12z" /></svg>
      {busy ? "Redirecting…" : label}
    </Button>
  );
}

function OrDivider() {
  return <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><div className="h-px flex-1 bg-border" /> or <div className="h-px flex-1 bg-border" /></div>;
}

export function Login() {
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const user = useAccount((s) => s.user);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={loc.state?.from ?? "/app"} replace />;

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!z.string().email().safeParse(email.trim()).success) return toast.error("Enter a valid email address");
    if (!pw) return toast.error("Enter your password");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    setBusy(false);
    if (error) return toast.error(authErrorMessage(error.message));
    void callRpc("client_log", { _action: "security.signin", _detail: "Signed in with email and password" });
    toast.success("Signed in");
    nav(loc.state?.from ?? "/app", { replace: true });
  };

  return (
    <AuthShell side={<SideCopy />}>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-[22px] leading-snug">Welcome back</h1>
        <p className="mt-2 text-sm text-muted-foreground">Sign in to your Solventra account.</p>
        <div className="mt-8"><GoogleButton /></div>
        <OrDivider />
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><label className="label-xs" htmlFor="login-email">Email</label><Input id="login-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-12 bg-surface" /></div>
          <div className="space-y-1.5">
            <div className="flex justify-between"><label className="label-xs" htmlFor="login-pw">Password</label><Link to="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</Link></div>
            <div className="relative">
              <Input id="login-pw" type={show ? "text" : "password"} autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" className="h-12 bg-surface pr-10" />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
            </div>
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : null} Sign in</Button>
        </form>
        <p className="mt-8 text-center text-sm text-muted-foreground">New to Solventra? <Link to="/register" className="text-primary hover:underline">Open an account</Link></p>
      </motion.div>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!z.string().email().safeParse(email.trim()).success) return toast.error("Enter a valid email address");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (error) return toast.error(authErrorMessage(error.message));
    setSent(true);
  };
  return (
    <AuthShell side={<SideCopy />}>
      {sent ? (
        <div>
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary-soft"><MailCheck className="h-5 w-5 text-primary" /></div>
          <h1 className="mt-5 text-[20px] leading-snug">Check your email</h1>
          <p className="mt-2 text-sm text-muted-foreground">If an account exists for <b className="text-foreground">{email}</b>, we sent a link to reset your password. The link expires in one hour.</p>
          <Button asChild variant="secondary" size="lg" className="mt-6 w-full"><Link to="/login">Back to sign in</Link></Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <h1 className="text-[22px] leading-snug">Reset your password</h1>
          <p className="text-sm text-muted-foreground">Enter the email you signed up with and we will send you a reset link.</p>
          <div className="space-y-1.5"><label className="label-xs" htmlFor="fp-email">Email</label><Input id="fp-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-12 bg-surface" /></div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : null} Send reset link</Button>
          <p className="text-center text-sm text-muted-foreground"><Link to="/login" className="text-primary hover:underline">Back to sign in</Link></p>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPassword() {
  const nav = useNavigate();
  const session = useAccount((s) => s.session);
  const ready = useAccount((s) => s.ready);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const strength = [/.{10,}/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (strength < 3) return toast.error("Use a stronger password (10+ characters with upper case, a number and a symbol)");
    if (pw !== pw2) return toast.error("Passwords don't match");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return toast.error(authErrorMessage(error.message));
    toast.success("Password updated");
    nav("/app", { replace: true });
  };
  return (
    <AuthShell side={<SideCopy />}>
      {!session && ready ? (
        <div>
          <h1 className="text-[20px] leading-snug">This link has expired</h1>
          <p className="mt-2 text-sm text-muted-foreground">Password reset links work once and expire after an hour. Request a new one.</p>
          <Button asChild size="lg" className="mt-6 w-full"><Link to="/forgot-password">Send a new link</Link></Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <h1 className="text-[22px] leading-snug">Choose a new password</h1>
          <F label="New password">
            <Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="h-12 bg-surface" placeholder="At least 10 characters" />
            <div className="mt-2 flex gap-1">{[0, 1, 2, 3].map((n) => <div key={n} className={cn("h-1 flex-1 rounded-full", n < strength ? (strength >= 3 ? "bg-success" : "bg-warning") : "bg-surface-3")} />)}</div>
          </F>
          <F label="Confirm password"><Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} className="h-12 bg-surface" /></F>
          <Button type="submit" size="lg" className="w-full" disabled={busy || !session}>{busy ? <Loader2 className="animate-spin" /> : null} Update password</Button>
        </form>
      )}
    </AuthShell>
  );
}

const STEPS = ["Account", "Personal", "Investor profile", "Review"];

export function Register() {
  const nav = useNavigate();
  const from = (useLocation() as { state?: { from?: string } }).state?.from ?? "/app";
  const user = useAccount((s) => s.user);
  const [busy, setBusy] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);
  const [step, setStep] = useState(0);
  const [type, setType] = useState<"individual" | "business">("individual");
  const [f, setF] = useState({ email: "", phone: "", password: "", name: "", dob: "", country: "Nigeria", address: "", occupation: "", classification: "retail" as InvestorClass, experience: "some", agree: false });
  const set = (k: keyof typeof f, v: any) => setF((s) => ({ ...s, [k]: v }));

  const strength = [/.{10,}/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(f.password)).length;

  const next = async () => {
    if (step === 0) {
      if (!z.string().email().safeParse(f.email).success) return toast.error("Enter a valid email");
      if (strength < 3) return toast.error("Use a stronger password (10+ chars, upper case, number, symbol)");
    }
    if (step === 1) {
      if (f.name.trim().split(" ").length < 2) return toast.error("Enter your full legal name");
      if (!f.dob) return toast.error("Enter your date of birth");
      const age = (Date.now() - new Date(f.dob).getTime()) / (365.25 * 86_400_000);
      if (age < 18) return toast.error("You must be 18 or older");
      if (f.address.trim().length < 6) return toast.error("Enter your residential address");
    }
    if (step === 3) {
      if (!f.agree) return toast.error("Please accept the terms and risk disclosures");
      setBusy(true);
      const { data, error } = await supabase.auth.signUp({
        email: f.email.trim(),
        password: f.password,
        options: {
          emailRedirectTo: `${window.location.origin}${from}`,
          data: {
            name: f.name.trim(), phone: f.phone.trim(), country: f.country, dob: f.dob, address: f.address.trim(),
            occupation: f.occupation.trim(), account_type: type, classification: type === "business" ? "corporate" : f.classification,
          },
        },
      });
      setBusy(false);
      if (error) return toast.error(authErrorMessage(error.message));
      // With email confirmation on, Supabase returns no session and an empty identities list for existing emails.
      if (data.user && data.user.identities?.length === 0) return toast.error("An account with this email already exists. Sign in instead.");
      if (!data.session) return setConfirmSent(true);
      toast.success("Account created", { description: "Fund your account to start investing." });
      return nav(from, { replace: true });
    }
    setStep((s) => s + 1);
  };

  if (user) return <Navigate to={from} replace />;
  if (confirmSent)
    return (
      <AuthShell side={<SideCopy />}>
        <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary-soft"><MailCheck className="h-5 w-5 text-primary" /></div>
        <h1 className="mt-5 text-[20px] leading-snug">Confirm your email</h1>
        <p className="mt-2 text-sm text-muted-foreground">We sent a confirmation link to <b className="text-foreground">{f.email}</b>. Open it to activate your account, then sign in.</p>
        <Button asChild size="lg" className="mt-6 w-full"><Link to="/login">Go to sign in</Link></Button>
      </AuthShell>
    );

  return (
    <AuthShell side={<SideCopy />}>
      <div className="mb-8 flex items-center gap-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex flex-1 flex-col gap-1.5">
            <div className={cn("h-1 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-surface-3")} />
            <span className={cn("text-[11px]", i === step ? "text-foreground" : "text-muted-foreground")}>{s}</span>
          </div>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }} className="space-y-4">
          {step === 0 && (
            <>
              <h1 className="text-[22px] leading-snug">Open your account</h1>
              <GoogleButton label="Sign up with Google" />
              <OrDivider />
              <div className="grid grid-cols-2 gap-2">
                {([["individual", "Individual", UserRound], ["business", "Business / institution", Building2]] as const).map(([v, l, I]) => (
                  <button key={v} onClick={() => setType(v)} className={cn("flex items-center gap-2 rounded-xl border p-3 text-sm", type === v ? "border-primary bg-primary-soft" : "border-border hover:bg-surface-2")}><I className="h-4 w-4" />{l}</button>
                ))}
              </div>
              <F label="Email"><Input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} className="h-12 bg-surface" placeholder="you@example.com" /></F>
              <F label="Phone (optional)"><Input value={f.phone} onChange={(e) => set("phone", e.target.value)} className="h-12 bg-surface" placeholder="+234 800 000 0000" /></F>
              <F label="Password">
                <Input type="password" value={f.password} onChange={(e) => set("password", e.target.value)} className="h-12 bg-surface" placeholder="At least 10 characters" />
                <div className="mt-2 flex gap-1">{[0, 1, 2, 3].map((n) => <div key={n} className={cn("h-1 flex-1 rounded-full", n < strength ? (strength >= 3 ? "bg-success" : "bg-warning") : "bg-surface-3")} />)}</div>
              </F>
            </>
          )}
          {step === 1 && (
            <>
              <h1 className="text-[18px] leading-snug">{type === "business" ? "Authorised representative" : "Personal details"}</h1>
              <p className="text-sm text-muted-foreground">Must match your identity document.</p>
              <F label="Full legal name"><Input value={f.name} onChange={(e) => set("name", e.target.value)} className="h-12 bg-surface" /></F>
              <div className="grid grid-cols-2 gap-3">
                <F label="Date of birth"><Input type="date" value={f.dob} onChange={(e) => set("dob", e.target.value)} className="h-12 bg-surface" /></F>
                <F label="Country of residence">
                  <select value={f.country} onChange={(e) => set("country", e.target.value)} className="h-12 w-full rounded-md border border-input bg-surface px-3 text-sm">
                    {["Nigeria", "Ghana", "Kenya", "South Africa", "United Kingdom", "Germany", "France", "UAE", "Singapore", "United States", "Canada"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </F>
              </div>
              <F label="Residential address"><Input value={f.address} onChange={(e) => set("address", e.target.value)} className="h-12 bg-surface" /></F>
              <F label="Occupation"><Input value={f.occupation} onChange={(e) => set("occupation", e.target.value)} className="h-12 bg-surface" /></F>
            </>
          )}
          {step === 2 && (
            <>
              <h1 className="text-[18px] leading-snug">Investor profile</h1>
              <p className="text-sm text-muted-foreground">Determines which products you can access. Final classification requires evidence.</p>
              {type === "individual" ? (
                <div className="space-y-2">
                  {([["retail", "Retail investor", "Standard protections"], ["professional", "Professional investor", "Experience & portfolio thresholds"], ["accredited", "Accredited investor", "Income / net-worth thresholds"]] as const).map(([v, t, d]) => (
                    <button key={v} onClick={() => set("classification", v)} className={cn("w-full rounded-xl border p-3 text-left", f.classification === v ? "border-primary bg-primary-soft" : "border-border hover:bg-surface-2")}>
                      <div className="text-sm font-medium">{t}</div><div className="text-xs text-muted-foreground">{d}</div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-border bg-surface-2 p-4 text-sm">Business accounts are classified as <b>Corporate clients</b> and require KYB: registration documents, directors and beneficial ownership.</div>
              )}
              <F label="Trading experience">
                <div className="grid grid-cols-3 gap-2">
                  {["none", "some", "extensive"].map((x) => <button key={x} onClick={() => set("experience", x)} className={cn("rounded-lg border py-2 text-sm capitalize", f.experience === x ? "border-primary bg-primary-soft" : "border-border")}>{x}</button>)}
                </div>
              </F>
            </>
          )}
          {step === 3 && (
            <>
              <h1 className="text-[18px] leading-snug">Review</h1>
              <div className="divide-y divide-border rounded-xl border border-border text-sm">
                {[["Account type", type], ["Email", f.email], ["Name", f.name], ["Country", f.country], ["Classification", type === "business" ? "corporate" : f.classification]].map(([k, v]) => (
                  <div key={k} className="flex justify-between px-4 py-2.5"><span className="text-muted-foreground">{k}</span><span className="capitalize">{v}</span></div>
                ))}
              </div>
              <label className="flex items-start gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={f.agree} onChange={() => set("agree", !f.agree)} className="mt-0.5 accent-[hsl(var(--primary))]" />
                I accept the Terms, Privacy Policy and risk disclosures, and understand that investments can lose value.
              </label>
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="mt-8 flex gap-2">
        {step > 0 && <Button variant="secondary" size="lg" onClick={() => setStep((s) => s - 1)}><ArrowLeft /> Back</Button>}
        <Button size="lg" className="flex-1" onClick={() => void next()} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : null}{step === 3 ? "Create account" : "Continue"} {!busy && <ArrowRight />}</Button>
      </div>
      <p className="mt-6 text-center text-sm text-muted-foreground">Already have an account? <Link to="/login" className="text-primary hover:underline">Sign in</Link></p>
    </AuthShell>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><label className="label-xs">{label}</label>{children}</div>;
}
