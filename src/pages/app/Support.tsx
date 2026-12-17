import { useState } from "react";
import { LifeBuoy, MessageSquare, Mail, ShieldAlert, Search, Send } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, StatusBadge, EmptyState } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccount } from "@/store/account";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const FAQ = [
  ["Is this platform live?", "No. This is a Phase 1 demo environment. Prices, executions, balances and products are simulated and clearly labelled. No real money moves."],
  ["How are my assets protected?", "In production, securities are held with regulated brokerage custodians and digital assets with qualified custody providers using secure signing infrastructure. Protections differ by product and jurisdiction."],
  ["Why can’t I trade futures or options?", "Leveraged and complex products require a passed appropriateness assessment or eligible investor classification. See Security → Trading permissions."],
  ["How long do withdrawals take?", "Most withdrawals process automatically. Withdrawals of $10,000 or more require approval from two independent operations officers."],
  ["Which networks can I deposit on?", "Each asset lists its supported networks. Only deposit on a listed network — assets sent on the wrong network may be lost."],
  ["Will NEXORA ever ask for my seed phrase?", "Never. No legitimate NEXORA employee or system will ask for your private keys, seed phrase or full password."],
];

export default function Support() {
  const tickets = useAccount((s) => s.tickets);
  const addTicket = useAccount((s) => s.addTicket);
  const replyTicket = useAccount((s) => s.replyTicket);
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ subject: "", category: "General", body: "" });
  const [active, setActive] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const t = tickets.find((x) => x.id === active);

  return (
    <div>
      <PageHeader title="Support" crumbs={[{ label: "Support" }]} description="Help centre, support tickets, complaints and security incident reporting." />
      <div className="grid gap-4 md:grid-cols-4">
        {[
          { i: MessageSquare, t: "Live chat", d: "Avg. reply < 2 min", a: () => toast("Live chat connects to the support platform in production") },
          { i: Mail, t: "Email support", d: "support@nexora.example", a: () => toast("Email support (demo)") },
          { i: ShieldAlert, t: "Report security incident", d: "24/7 priority line", a: () => setForm({ subject: "Security incident", category: "Security", body: "" }) },
          { i: LifeBuoy, t: "File a complaint", d: "Formal complaints procedure", a: () => setForm({ subject: "Complaint", category: "Complaint", body: "" }) },
        ].map((c) => (
          <button key={c.t} onClick={c.a} className="panel flex items-start gap-3 p-4 text-left hover:border-primary/30">
            <c.i className="mt-0.5 h-5 w-5 text-primary" />
            <div><div className="text-[14px] font-medium">{c.t}</div><div className="text-xs text-muted-foreground">{c.d}</div></div>
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_420px]">
        <div className="space-y-4">
          <div className="panel p-5">
            <h3 className="font-medium">Help centre</h3>
            <div className="relative mt-3"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search help articles" className="bg-surface pl-9" /></div>
            <Accordion type="single" collapsible className="mt-2">
              {FAQ.filter(([a, b]) => (a + b).toLowerCase().includes(q.toLowerCase())).map(([a, b]) => (
                <AccordionItem key={a} value={a} className="border-border/60">
                  <AccordionTrigger className="text-[14px]">{a}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{b}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
          <div className="panel overflow-hidden">
            <div className="border-b border-border/60 p-4 font-medium">Your tickets</div>
            {tickets.length ? tickets.map((tk) => (
              <button key={tk.id} onClick={() => setActive(tk.id)} className={cn("flex w-full items-center gap-3 border-b border-border/60 px-4 py-3 text-left text-[13px] last:border-0 hover:bg-surface-2/50", active === tk.id && "bg-surface-2/60")}>
                <div className="flex-1"><div className="font-medium">{tk.subject}</div><div className="text-xs text-muted-foreground">{tk.category} · {fmtDateTime(tk.createdAt)} · {tk.id}</div></div>
                <StatusBadge status={tk.status} />
              </button>
            )) : <EmptyState title="No tickets yet" body="Open a ticket and our team will respond." />}
          </div>
        </div>

        <div className="panel p-5">
          {t ? (
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between"><h3 className="font-medium">{t.subject}</h3><button onClick={() => setActive(null)} className="text-xs text-muted-foreground hover:text-foreground">New ticket</button></div>
              <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
                {t.messages.map((m, i) => (
                  <div key={i} className={cn("max-w-[85%] rounded-xl px-3 py-2 text-[13px]", m.from === "client" ? "ml-auto bg-primary text-white" : "bg-surface-2")}>{m.body}</div>
                ))}
              </div>
              <form onSubmit={(e) => { e.preventDefault(); if (!reply.trim()) return; replyTicket(t.id, reply); setReply(""); }} className="mt-3 flex gap-2">
                <Input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply…" />
                <Button size="icon" className="h-10 w-10" type="submit"><Send /></Button>
              </form>
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="font-medium">Open a ticket</h3>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["General", "Deposits & withdrawals", "Trading", "Verification", "Security", "Complaint", "Transaction dispute"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
              <Input placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
              <Textarea placeholder="Describe the issue. Include transaction IDs where relevant. Never share passwords or seed phrases." rows={6} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
              <Button className="w-full" disabled={!form.subject.trim() || form.body.trim().length < 10} onClick={() => { addTicket(form.subject, form.category, form.body); setForm({ subject: "", category: "General", body: "" }); toast.success("Ticket created"); }}>Submit ticket</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
