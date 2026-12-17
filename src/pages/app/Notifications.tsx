import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, ShieldAlert, ArrowLeftRight, Wallet, LineChart, User, Scale, Coins, CheckCheck, Trash2 } from "lucide-react";
import { PageHeader, EmptyState, Segmented } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useAccount, type Notification } from "@/store/account";
import { INSTRUMENT_MAP } from "@/data/instruments";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const ICON: Record<Notification["category"], typeof Bell> = {
  security: ShieldAlert,
  trade: ArrowLeftRight,
  funding: Wallet,
  alert: LineChart,
  account: User,
  regulatory: Scale,
  income: Coins,
};

export default function Notifications() {
  const notifications = useAccount((s) => s.notifications);
  const alerts = useAccount((s) => s.alerts);
  const markRead = useAccount((s) => s.markRead);
  const removeAlert = useAccount((s) => s.removeAlert);
  const nav = useNavigate();
  const [filter, setFilter] = useState<"all" | "unread" | Notification["category"]>("all");
  const list = notifications.filter((n) => filter === "all" || (filter === "unread" ? !n.read : n.category === filter));

  return (
    <div>
      <PageHeader
        title="Notifications"
        crumbs={[{ label: "Notifications" }]}
        actions={<Button size="sm" variant="secondary" onClick={() => markRead()}><CheckCheck /> Mark all read</Button>}
      >
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "unread", label: `Unread (${notifications.filter((n) => !n.read).length})` },
            { value: "trade", label: "Trading" },
            { value: "funding", label: "Funding" },
            { value: "security", label: "Security" },
            { value: "alert", label: "Price alerts" },
            { value: "regulatory", label: "Regulatory" },
          ]}
        />
      </PageHeader>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="panel overflow-hidden">
          {list.length ? (
            list.map((n) => {
              const I = ICON[n.category];
              return (
                <button key={n.id} onClick={() => { markRead(n.id); n.link && nav(n.link); }} className={cn("flex w-full items-start gap-3 border-b border-border/60 p-4 text-left transition-colors last:border-0 hover:bg-surface-2/50", !n.read && "bg-primary/[0.04]")}>
                  <div className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg", n.category === "security" ? "bg-danger-soft text-danger" : n.category === "regulatory" ? "bg-warning-soft text-warning" : "bg-primary-soft text-primary")}>
                    <I className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[13.5px] font-medium">{n.title}{!n.read && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}</div>
                    <div className="mt-0.5 text-[13px] text-muted-foreground">{n.body}</div>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{timeAgo(n.ts)}</span>
                </button>
              );
            })
          ) : (
            <EmptyState icon={<Bell className="h-5 w-5" />} title="You’re all caught up" />
          )}
        </div>
        <div className="panel p-5">
          <h3 className="font-medium">Price alerts</h3>
          <p className="mt-1 text-xs text-muted-foreground">Create alerts from any instrument page.</p>
          <div className="mt-3 space-y-2">
            {alerts.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-[13px]">
                <span className="font-medium">{INSTRUMENT_MAP[a.instrumentId]?.symbol}</span>
                <span className="text-muted-foreground">{a.condition} {a.price}</span>
                <span className={cn("ml-auto text-[11px]", a.active ? "text-success" : "text-muted-foreground")}>{a.active ? "Active" : "Triggered"}</span>
                <button onClick={() => removeAlert(a.id)} className="text-muted-foreground hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
            {!alerts.length && <div className="py-6 text-center text-sm text-muted-foreground">No alerts yet.</div>}
          </div>
          <div className="mt-4 rounded-lg bg-surface-2 p-3 text-[11px] text-muted-foreground">Security and regulatory notices are mandatory and cannot be disabled.</div>
        </div>
      </div>
    </div>
  );
}
