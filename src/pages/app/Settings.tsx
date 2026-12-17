import { useState } from "react";
import { BadgeCheck, Upload, Camera, FileText, Building2, AlertTriangle, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAccount, type InvestorClass } from "@/store/account";
import { CURRENCY_META, FIAT_CURRENCIES } from "@/data/instruments";
import { cn } from "@/lib/utils";

const KYC_STEPS = [
  { icon: FileText, t: "Personal details", d: "Legal name, date of birth, nationality, address" },
  { icon: Upload, t: "Identity document", d: "Passport, national ID or driver’s licence" },
  { icon: Building2, t: "Proof of address", d: "Utility bill or bank statement < 3 months" },
  { icon: Camera, t: "Liveness check", d: "Short selfie video to match your document" },
  { icon: BadgeCheck, t: "Source of funds", d: "Employment, business income, savings, investments" },
];

export default function Settings() {
  const user = useAccount((s) => s.user)!;
  const settings = useAccount((s) => s.settings);
  const updateUser = useAccount((s) => s.updateUser);
  const updateSettings = useAccount((s) => s.updateSettings);
  const submitKyc = useAccount((s) => s.submitKyc);
  const resetDemo = useAccount((s) => s.resetDemo);
  const setKyc = useAccount((s) => s.setKyc);
  const [form, setForm] = useState({ name: user.name, phone: user.phone ?? "", country: user.country });
  const [docs, setDocs] = useState<boolean[]>(KYC_STEPS.map((_, i) => i === 0));

  return (
    <div>
      <PageHeader title="Settings" crumbs={[{ label: "Settings" }]} description="Profile, verification, investor classification and preferences." />
      <Tabs defaultValue="profile">
        <TabsList className="mb-4 h-auto flex-wrap justify-start gap-1 bg-surface p-1">
          {["profile", "verification", "investor", "preferences", "privacy"].map((t) => (
            <TabsTrigger key={t} value={t} className="capitalize data-[state=active]:bg-surface-3">{t === "investor" ? "Investor profile" : t}</TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="profile">
          <div className="panel max-w-2xl space-y-4 p-6">
            <div className="flex items-center gap-4">
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-primary to-success text-xl font-semibold text-white">{user.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</div>
              <div><div className="text-lg font-semibold">{user.name}</div><div className="text-sm text-muted-foreground">{user.email}</div><div className="mt-1 flex gap-2"><StatusBadge status={user.kycStatus} /><span className="text-xs capitalize text-muted-foreground">{user.classification}</span></div></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full legal name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Email"><Input value={user.email} disabled /></Field>
              <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+234…" /></Field>
              <Field label="Country of residence / tax residency"><Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></Field>
            </div>
            <Button onClick={() => { if (form.name.trim().length < 3) return toast.error("Enter your full legal name"); updateUser(form); toast.success("Profile updated"); }}>Save changes</Button>
          </div>
        </TabsContent>

        <TabsContent value="verification">
          <div className="panel max-w-3xl p-6">
            <div className="flex items-center justify-between">
              <div><h3 className="font-medium">Identity verification (KYC)</h3><p className="mt-1 text-sm text-muted-foreground">Required to trade, deposit and withdraw. Handled by a regulated verification provider in production.</p></div>
              <StatusBadge status={user.kycStatus} />
            </div>
            <div className="mt-5 space-y-2">
              {KYC_STEPS.map((s, i) => (
                <div key={s.t} className="flex items-center gap-3 rounded-xl border border-border p-3">
                  <div className={cn("grid h-10 w-10 place-items-center rounded-lg", docs[i] || user.kycStatus === "verified" ? "bg-success-soft text-success" : "bg-surface-2 text-muted-foreground")}><s.icon className="h-4 w-4" /></div>
                  <div className="flex-1"><div className="text-[13.5px] font-medium">{s.t}</div><div className="text-xs text-muted-foreground">{s.d}</div></div>
                  {user.kycStatus === "verified" || docs[i] ? <span className="text-xs text-success">Provided</span> : (
                    <Button size="sm" variant="secondary" onClick={() => setDocs((d) => d.map((x, j) => (j === i ? true : x)))}>Provide (demo)</Button>
                  )}
                </div>
              ))}
            </div>
            {user.kycStatus !== "verified" && (
              <Button className="mt-4" disabled={!docs.every(Boolean) || user.kycStatus === "pending"} onClick={() => { submitKyc(); toast.success("Submitted for review", { description: "An admin can approve it in the Admin console (demo)." }); }}>
                {user.kycStatus === "pending" ? "Under review" : "Submit for review"}
              </Button>
            )}
            {user.kycStatus === "pending" && (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface-2 p-3 text-xs">
                <span className="text-muted-foreground">Demo: simulate the verification provider’s decision (or approve it from the Admin console).</span>
                <Button size="sm" variant="success" className="ml-auto" onClick={() => { setKyc("verified", "verification-provider (simulated)"); toast.success("Identity verified (simulated)"); }}>Simulate approval</Button>
              </div>
            )}
            <p className="mt-4 text-xs text-muted-foreground">Screening includes sanctions, politically-exposed-person and adverse-media checks, with ongoing transaction monitoring.</p>
          </div>
        </TabsContent>

        <TabsContent value="investor">
          <div className="panel max-w-3xl p-6">
            <h3 className="font-medium">Investor classification</h3>
            <p className="mt-1 text-sm text-muted-foreground">Determines which products you can access. Classification is subject to evidence and jurisdiction-specific legal definitions.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {([
                ["retail", "Retail investor", "Full protections; leveraged products after assessment"],
                ["professional", "Professional investor", "Meets size, frequency and experience criteria"],
                ["accredited", "Accredited investor", "Income / net-worth thresholds; private markets"],
                ["institutional", "Institutional", "Regulated entity or eligible counterparty"],
                ["corporate", "Corporate client", "Business account with KYB and multi-user controls"],
              ] as [InvestorClass, string, string][]).map(([v, t, d]) => (
                <button key={v} onClick={() => { updateUser({ classification: v }); toast.success(`Classification set to ${t} (demo — would require evidence)`); }} className={cn("rounded-xl border p-4 text-left transition-colors", user.classification === v ? "border-primary bg-primary-soft" : "border-border hover:bg-surface-2")}>
                  <div className="text-[14px] font-medium">{t}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{d}</div>
                </button>
              ))}
            </div>
            <div className="mt-4 flex gap-2 rounded-lg border border-warning/25 bg-warning-soft p-3 text-xs text-warning"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Opting up from retail means losing certain regulatory protections. In production this requires a documented review.</div>
          </div>
        </TabsContent>

        <TabsContent value="preferences">
          <div className="panel max-w-2xl divide-y divide-border/60 p-2">
            <Row t="Theme" d="Professional dark or premium light">
              <Select value={settings.theme} onValueChange={(v) => updateSettings({ theme: v as "dark" | "light" })}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="dark">Dark</SelectItem><SelectItem value="light">Light</SelectItem></SelectContent>
              </Select>
            </Row>
            <Row t="Base currency" d="Used for consolidated valuation">
              <Select value={settings.baseCurrency} onValueChange={(v) => updateSettings({ baseCurrency: v })}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>{FIAT_CURRENCIES.map((c) => <SelectItem key={c} value={c}>{CURRENCY_META[c].flag} {c}</SelectItem>)}</SelectContent>
              </Select>
            </Row>
            <Row t="Language" d="Interface language">
              <Select value={settings.language} onValueChange={(v) => updateSettings({ language: v })}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>{["English", "Français", "Español", "العربية", "Deutsch"].map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </Row>
            <Row t="Email notifications" d="Trade confirmations and statements"><Switch checked={settings.notifyEmail} onCheckedChange={(v) => updateSettings({ notifyEmail: v })} /></Row>
            <Row t="SMS notifications" d="Security alerts by text message"><Switch checked={settings.notifySms} onCheckedChange={(v) => updateSettings({ notifySms: v })} /></Row>
            <Row t="Push notifications" d="Price alerts and order fills"><Switch checked={settings.notifyPush} onCheckedChange={(v) => updateSettings({ notifyPush: v })} /></Row>
            <Row t="Security & regulatory notices" d="Mandatory — cannot be disabled"><Switch checked disabled /></Row>
          </div>
        </TabsContent>

        <TabsContent value="privacy">
          <div className="panel max-w-2xl divide-y divide-border/60 p-2">
            <Row t="Marketing emails" d="Product news and offers"><Switch checked={settings.marketingEmails} onCheckedChange={(v) => updateSettings({ marketingEmails: v })} /></Row>
            <Row t="Download my data" d="Export personal data held about you"><Button size="sm" variant="secondary" onClick={() => toast("Data export request logged (demo)")}>Request</Button></Row>
            <Row t="Reset demo data" d="Clear local simulated data and sign out"><Button size="sm" variant="secondary" onClick={() => { resetDemo(); location.href = "/"; }}><RotateCcw /> Reset</Button></Row>
            <Row t="Close account" d="Positions must be closed and balances withdrawn first"><Button size="sm" variant="destructive" onClick={() => toast("Account closure request requires zero balances (demo)")}>Request closure</Button></Row>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="space-y-1.5"><span className="label-xs">{label}</span>{children}</label>;
}

function Row({ t, d, children }: { t: string; d: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 p-4">
      <div className="flex-1"><div className="text-[14px] font-medium">{t}</div><div className="text-xs text-muted-foreground">{d}</div></div>
      {children}
    </div>
  );
}
