import { useState, type CSSProperties, type FormEvent, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { ArrowRight, Eye, EyeOff, Fingerprint, KeyRound, Loader2, Lock, Mail, ScrollText, Scale, ShieldCheck, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/common";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, callRpc } from "@/lib/backend";
import { useAccount } from "@/store/account";
import { cn } from "@/lib/utils";

const VIOLET = "hsl(258 92% 72%)";
const EMERALD = "hsl(155 68% 58%)";

const CAPABILITIES = [
  { icon: Wallet, title: "Deposit approvals", body: "Confirm on-chain payments before any balance is credited." },
  { icon: Scale, title: "Ledger reconciliation", body: "Double-entry postings that must always net to zero." },
  { icon: ScrollText, title: "Full audit trail", body: "Every admin action is recorded with name and time." },
];

/** Admin console sign-in: a 3D, glass-panel layout. Access is still decided server-side by `is_admin()`. */
export function AdminLogin() {
  const session = useAccount((s) => s.session);
  const user = useAccount((s) => s.user);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [caps, setCaps] = useState(false);
  const reduce = useReducedMotion();

  // Card tilt that follows the pointer, plus a moving light reflection.
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rotX = useSpring(useTransform(my, [0, 1], [7, -7]), { stiffness: 150, damping: 18 });
  const rotY = useSpring(useTransform(mx, [0, 1], [-9, 9]), { stiffness: 150, damping: 18 });
  const glareX = useTransform(mx, (v) => `${v * 100}%`);
  const glareY = useTransform(my, (v) => `${v * 100}%`);
  const glare = useMotionTemplate`radial-gradient(420px circle at ${glareX} ${glareY}, rgba(255,255,255,0.10), transparent 45%)`;

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width);
    my.set((e.clientY - r.top) / r.height);
  };
  const onLeave = () => {
    mx.set(0.5);
    my.set(0.5);
  };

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

  const field =
    "peer h-[52px] w-full rounded-xl border border-white/10 bg-white/[0.04] pl-12 text-[15px] text-white placeholder:text-white/30 outline-none transition " +
    "shadow-[inset_0_2px_6px_rgba(0,0,0,0.45),inset_0_-1px_0_rgba(255,255,255,0.04)] " +
    "hover:border-white/20 focus:border-[hsl(258_92%_72%/0.7)] focus:bg-white/[0.07] focus:shadow-[inset_0_2px_6px_rgba(0,0,0,0.45),0_0_0_4px_hsl(258_92%_72%/0.15)]";
  const icon = "pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/35 transition peer-focus:text-[hsl(258_92%_78%)]";

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#04061a] text-white">
      {/* Background: glows, perspective grid floor, vignette */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 -top-40 h-[620px] w-[620px] rounded-full opacity-40 blur-[120px]" style={{ background: VIOLET }} />
        <div className="absolute -bottom-52 -right-40 h-[560px] w-[560px] rounded-full opacity-25 blur-[130px]" style={{ background: EMERALD }} />
        <div className="absolute inset-x-0 bottom-0 h-[58%] [perspective:900px]">
          <motion.div
            className="absolute inset-x-[-50%] bottom-[-10%] top-0 origin-bottom"
            style={{
              transform: "rotateX(62deg)",
              backgroundImage:
                "linear-gradient(hsl(258 92% 72% / 0.22) 1px, transparent 1px), linear-gradient(90deg, hsl(258 92% 72% / 0.22) 1px, transparent 1px)",
              backgroundSize: "64px 64px",
              maskImage: "linear-gradient(to top, black 10%, transparent 85%)",
              WebkitMaskImage: "linear-gradient(to top, black 10%, transparent 85%)",
            }}
            animate={reduce ? undefined : { backgroundPositionY: ["0px", "64px"] }}
            transition={{ duration: 3.2, ease: "linear", repeat: Infinity }}
          />
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,#04061a_100%)]" />
      </div>

      <div className="relative z-10 mx-auto flex max-w-[1200px] justify-center px-5 pt-8 text-white lg:justify-start lg:px-10 lg:pt-10"><Logo /></div>
      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-96px)] max-w-[1200px] items-center gap-12 px-5 pb-10 pt-6 lg:grid-cols-[1.05fr_1fr] lg:px-10">
        {/* Left: brand + 3D emblem (desktop) */}
        <div className="hidden lg:block">
          <h2 className="font-display text-[44px] font-semibold leading-[1.08] tracking-tight">
            Operations
            <span className="block bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(90deg, ${VIOLET}, ${EMERALD})` }}>
              control centre
            </span>
          </h2>
          <p className="mt-4 max-w-[440px] text-[15px] leading-relaxed text-white/55">
            Review deposits, pay withdrawals, verify customers and reconcile the ledger from one secured console.
          </p>

          <Emblem reduce={!!reduce} />

          <div className="mt-2 grid max-w-[480px] gap-3">
            {CAPABILITIES.map((c, i) => (
              <motion.div
                key={c.title}
                initial={reduce ? false : { opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 + i * 0.1, duration: 0.5 }}
                className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5 backdrop-blur-sm"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-gradient-to-br from-white/10 to-white/[0.02] shadow-[0_6px_16px_-6px_rgba(0,0,0,0.7)]">
                  <c.icon className="h-[18px] w-[18px] text-[hsl(258_92%_80%)]" />
                </span>
                <div>
                  <div className="text-sm font-medium">{c.title}</div>
                  <div className="text-[13px] text-white/45">{c.body}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Right: 3D sign-in card */}
        <div className="mx-auto w-full max-w-[460px] [perspective:1400px]">

          <motion.div
            onMouseMove={onMove}
            onMouseLeave={onLeave}
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
            style={reduce ? undefined : { rotateX: rotX, rotateY: rotY, transformStyle: "preserve-3d" }}
            className="relative"
          >
            {/* Depth layers behind the card */}
            <div aria-hidden className="absolute inset-0 rounded-[30px] bg-white/[0.03] blur-[1px]" style={{ transform: "translateZ(-60px) translateY(22px) scale(0.94)" }} />
            <div aria-hidden className="absolute inset-0 rounded-[30px] border border-white/[0.05] bg-white/[0.04]" style={{ transform: "translateZ(-30px) translateY(11px) scale(0.97)" }} />

            {/* Gradient rim */}
            <div className="relative rounded-[30px] p-px shadow-[0_50px_120px_-30px_rgba(0,0,0,0.9),0_30px_60px_-30px_hsl(258_92%_50%/0.55)]"
              style={{ background: `linear-gradient(140deg, ${VIOLET} 0%, rgba(255,255,255,0.12) 35%, rgba(255,255,255,0.04) 65%, ${EMERALD} 100%)` }}>
              <div className="relative overflow-hidden rounded-[29px] bg-[linear-gradient(160deg,#121638_0%,#0a0d27_60%,#080a1f_100%)] p-8 sm:p-10">
                {!reduce && <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: glare }} />}
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />

                <div style={{ transform: "translateZ(40px)" }} className="relative">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[hsl(155_68%_58%/0.35)] bg-[hsl(155_68%_58%/0.1)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[hsl(155_68%_68%)]">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[hsl(155_68%_58%)] opacity-70" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[hsl(155_68%_58%)]" />
                      </span>
                      Secure staff access
                    </span>
                    <ShieldCheck className="h-5 w-5 text-white/30" />
                  </div>

                  <h1 className="mt-6 font-display text-[32px] font-semibold normal-case leading-tight tracking-tight">Admin console</h1>
                  <p className="mt-2 text-[15px] leading-relaxed text-white/55">Sign in with your administrator credentials. Every session and action is logged.</p>

                  {session && user && user.role !== "admin" && (
                    <p className="mt-5 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs text-white/65">
                      You are signed in as {user.email}, which is not an admin account. Signing in here will sign you out of it.
                    </p>
                  )}
                  {denied && (
                    <p role="alert" className="mt-5 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">
                      That account does not have admin access.
                    </p>
                  )}

                  <form onSubmit={submit} className="mt-7 space-y-5">
                    <div className="space-y-2">
                      <label htmlFor="adm-email" className="text-[13px] font-medium text-white/75">Admin email</label>
                      <div className="relative">
                        <input id="adm-email" type="email" required autoComplete="username" placeholder="name@solventra.online" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
                        <Mail className={icon} />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label htmlFor="adm-pw" className="text-[13px] font-medium text-white/75">Password</label>
                        <Link to="/forgot-password" className="text-[12.5px] font-medium text-[hsl(258_92%_80%)] hover:text-white">Forgot password?</Link>
                      </div>
                      <div className="relative">
                        <input
                          id="adm-pw" type={show ? "text" : "password"} required autoComplete="current-password" placeholder="Enter your password"
                          value={pw} onChange={(e) => setPw(e.target.value)}
                          onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
                          className={cn(field, "pr-12")}
                        />
                        <Lock className={icon} />
                        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-white/40 transition hover:bg-white/5 hover:text-white/80" aria-label={show ? "Hide password" : "Show password"}>
                          {show ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                        </button>
                      </div>
                      {caps && <p className="text-[12px] text-amber-300/90">Caps Lock is on.</p>}
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="group relative flex h-[54px] w-full items-center justify-center gap-2 overflow-hidden rounded-xl text-[15.5px] font-semibold text-white transition active:translate-y-[2px] disabled:opacity-70"
                      style={{
                        background: `linear-gradient(135deg, hsl(258 85% 62%), hsl(250 80% 52%))`,
                        boxShadow: "0 4px 0 hsl(252 70% 34%), 0 18px 36px -12px hsl(258 90% 55% / 0.75), inset 0 1px 0 rgba(255,255,255,0.28)",
                      } as CSSProperties}
                    >
                      <span aria-hidden className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <><KeyRound className="h-4 w-4" /> Sign in to console <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></>}
                    </button>
                  </form>

                  <div className="mt-7 grid grid-cols-3 gap-2 border-t border-white/[0.07] pt-5 text-center text-[11px] text-white/40">
                    <div className="flex flex-col items-center gap-1"><Lock className="h-3.5 w-3.5" /> Encrypted (TLS)</div>
                    <div className="flex flex-col items-center gap-1"><Fingerprint className="h-3.5 w-3.5" /> Role-checked</div>
                    <div className="flex flex-col items-center gap-1"><ScrollText className="h-3.5 w-3.5" /> Audited</div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          <p className="mt-8 text-center text-xs text-white/40">
            Authorised personnel only. <Link to="/" className="text-white/60 hover:text-white">← Back to Solventra</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

/** Floating 3D shield emblem with orbit rings. */
function Emblem({ reduce }: { reduce: boolean }) {
  return (
    <div className="relative my-10 h-[190px] w-[300px] [perspective:800px]">
      <div aria-hidden className="absolute left-[60px] top-[150px] h-[34px] w-[200px] rounded-[50%] blur-2xl" style={{ background: "hsl(258 92% 60% / 0.45)" }} />
      <motion.div
        className="absolute left-[70px] top-0 h-[180px] w-[180px] [transform-style:preserve-3d]"
        animate={reduce ? undefined : { rotateY: [-18, 18, -18], y: [0, -8, 0] }}
        transition={{ duration: 9, ease: "easeInOut", repeat: Infinity }}
        style={{ rotateX: 14 }}
      >
        {/* Extruded tile: stacked layers give it thickness */}
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            aria-hidden
            className="absolute left-[40px] top-[40px] h-[100px] w-[100px] rounded-[28px]"
            style={{
              transform: `translateZ(${i * 2}px)`,
              background: i === 7 ? "linear-gradient(145deg, #1d2255, #0d1033)" : "#090b24",
              border: i === 7 ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(255,255,255,0.04)",
              boxShadow: i === 0 ? "0 30px 50px -10px rgba(0,0,0,0.8)" : undefined,
            }}
          />
        ))}
        <div className="absolute left-[40px] top-[40px] grid h-[100px] w-[100px] place-items-center" style={{ transform: "translateZ(18px)" }}>
          <ShieldCheck className="h-12 w-12" style={{ color: VIOLET, filter: "drop-shadow(0 0 18px hsl(258 92% 72% / 0.7))" }} />
        </div>
      </motion.div>
    </div>
  );
}
