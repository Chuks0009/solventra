import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { COUNTRIES } from "@/data/countries";
import { BadgeCheck, Upload, Camera, Building2, AlertTriangle, Loader2, CheckCircle2, Clock } from "lucide-react";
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

const ID_TYPES = ["National ID (NIN slip or card)", "International passport", "Driver's licence", "Voter's card"];
const FUNDS = ["Salary / employment", "Business income", "Savings", "Investments", "Inheritance / gift", "Other"];

export default function Settings() {
  const user = useAccount((s) => s.user)!;
  const settings = useAccount((s) => s.settings);
  const updateUser = useAccount((s) => s.updateUser);
  const updateSettings = useAccount((s) => s.updateSettings);
  const logout = useAccount((s) => s.logout);
  const [params, setParams] = useSearchParams();
  const TABS = ["profile", "verification", "investor", "preferences", "privacy"];
  const tab = TABS.includes(params.get("tab") ?? "") ? (params.get("tab") as string) : "profile";
  const [form, setForm] = useState({ name: user.name, phone: user.phone ?? "", country: user.country, address: user.address ?? "" });
  const [saving, setSaving] = useState(false);

  return (
    <div>
      <PageHeader title="Settings" crumbs={[{ label: "Settings" }]} description="Profile, verification, investor classification and preferences." />
      <Tabs value={tab} onValueChange={(v) => setParams(v === "profile" ? {} : { tab: v }, { replace: true })}>
        <TabsList className="mb-4 h-auto flex-wrap justify-start gap-1 bg-surface p-1">
          {TABS.map((t) => (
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
              <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+1 555 000 0000" /></Field>
              <Field label="Country of residence / tax residency">
                <select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="" disabled>Select your country</option>
                  {form.country && !COUNTRIES.includes(form.country) && <option value={form.country}>{form.country}</option>}
                  {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <div className="sm:col-span-2"><Field label="Residential address"><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field></div>
            </div>
            {user.kycStatus === "verified" && <p className="text-xs text-muted-foreground">Your name is verified. To change it, contact support.</p>}
            <Button disabled={saving} onClick={async () => {
              if (form.name.trim().length < 3) return toast.error("Enter your full legal name");
              setSaving(true);
              const patch = user.kycStatus === "verified" ? { phone: form.phone, country: form.country, address: form.address } : { ...form, name: form.name.trim() };
              const r = await updateUser(patch);
              setSaving(false);
              r.ok ? toast.success("Profile updated") : toast.error(r.error);
            }}>{saving ? <Loader2 className="animate-spin" /> : null} Save changes</Button>
          </div>
        </TabsContent>

        <TabsContent value="verification">
          <KycPanel />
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
                <button key={v} onClick={() => user.classification !== v && toast("To change your classification, open a support ticket with supporting evidence.")} className={cn("rounded-xl border p-4 text-left transition-colors", user.classification === v ? "border-primary bg-primary-soft" : "border-border hover:bg-surface-2")}>
                  <div className="text-[14px] font-medium">{t}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{d}</div>
                </button>
              ))}
            </div>
            <div className="mt-4 flex gap-2 rounded-lg border border-warning/25 bg-warning-soft p-3 text-xs text-warning"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Opting up from retail means losing certain regulatory protections. Changes are reviewed by our compliance team.</div>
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
            <Row t="Download my data" d="Request a copy of the personal data we hold about you"><Button size="sm" variant="secondary" asChild><a href="/app/support">Request</a></Button></Row>
            <Row t="Close account" d="Positions must be closed and balances withdrawn first"><Button size="sm" variant="destructive" asChild><a href="/app/support">Request closure</a></Button></Row>
            <Row t="Sign out" d="Sign out of Solventra on this device"><Button size="sm" variant="secondary" onClick={() => void logout().then(() => location.assign("/"))}>Sign out</Button></Row>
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

function KycPanel() {
  const user = useAccount((s) => s.user)!;
  const submitKyc = useAccount((s) => s.submitKyc);
  const [idType, setIdType] = useState(ID_TYPES[0]);
  const [idNumber, setIdNumber] = useState("");
  const [funds, setFunds] = useState(FUNDS[0]);
  const [doc, setDoc] = useState<File | undefined>();
  const [selfie, setSelfie] = useState<File | undefined>();
  const [addr, setAddr] = useState<File | undefined>();
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (idNumber.trim().length < 4) return toast.error("Enter your ID number");
    if (!doc) return toast.error("Upload a photo or scan of your ID document");
    setBusy(true);
    const r = await submitKyc({ idType, idNumber: idNumber.trim(), document: doc, selfie, addressProof: addr, details: { source_of_funds: funds } });
    setBusy(false);
    r.ok ? toast.success("Submitted for review", { description: "We usually review documents within one business day." }) : toast.error(r.error);
  };

  return (
    <div className="panel max-w-3xl p-6">
      <div className="flex items-center justify-between gap-3">
        <div><h3 className="font-medium">Identity verification (KYC)</h3><p className="mt-1 text-sm text-muted-foreground">Required before you can withdraw. Your documents are stored privately and only our compliance team can see them.</p></div>
        <StatusBadge status={user.kycStatus} />
      </div>

      {user.kycStatus === "verified" && (
        <div className="mt-5 flex items-center gap-3 rounded-xl border border-success/30 bg-success-soft p-4 text-sm text-success"><CheckCircle2 className="h-5 w-5" /> Your identity is verified. Withdrawals are enabled.</div>
      )}
      {user.kycStatus === "pending" && (
        <div className="mt-5 flex items-center gap-3 rounded-xl border border-primary/30 bg-primary-soft p-4 text-sm text-primary"><Clock className="h-5 w-5" /> Your documents are under review. We will notify you when it is done.</div>
      )}
      {(user.kycStatus === "unverified" || user.kycStatus === "rejected") && (
        <div className="mt-5 space-y-4">
          {user.kycStatus === "rejected" && (
            <div className="flex gap-2 rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {user.kycNote || "We could not verify your documents. Please submit them again."}</div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ID type">
              <Select value={idType} onValueChange={setIdType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{ID_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="ID number"><Input value={idNumber} onChange={(e) => setIdNumber(e.target.value)} placeholder="As shown on the document" /></Field>
            <Field label="Source of funds">
              <Select value={funds} onValueChange={setFunds}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{FUNDS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
          <FileRow icon={Upload} title="Identity document" desc="Clear photo or scan of the front (and back, for cards). JPG, PNG or PDF, up to 10 MB." required file={doc} onFile={setDoc} />
          <FileRow icon={Camera} title="Selfie holding your ID" desc="Helps us confirm the document belongs to you." file={selfie} onFile={setSelfie} />
          <FileRow icon={Building2} title="Proof of address" desc="Utility bill or bank statement from the last 3 months." file={addr} onFile={setAddr} />
          <Button disabled={busy} onClick={() => void submit()}>{busy ? <Loader2 className="animate-spin" /> : <BadgeCheck />} Submit for review</Button>
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">We screen against sanctions and politically-exposed-person lists and monitor transactions for fraud.</p>
    </div>
  );
}

function FileRow({ icon: Icon, title, desc, required, file, onFile }: { icon: typeof Upload; title: string; desc: string; required?: boolean; file?: File; onFile: (f?: File) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border p-3 hover:bg-surface-2">
      <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-lg", file ? "bg-success-soft text-success" : "bg-surface-2 text-muted-foreground")}><Icon className="h-4 w-4" /></div>
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-medium">{title}{required ? "" : <span className="font-normal text-muted-foreground"> (optional)</span>}</div>
        <div className="truncate text-xs text-muted-foreground">{file ? file.name : desc}</div>
      </div>
      <span className="text-xs text-primary">{file ? "Change" : "Upload"}</span>
      <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
    </label>
  );
}
