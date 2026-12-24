// Card / bank / USSD deposits through Paystack.
//   init   → creates a pending deposit and returns Paystack's checkout URL
//   verify → called when the user returns from checkout; credits on success
// The paystack-webhook function credits the same deposit if the user never returns.
import { adminClient, corsHeaders, json, requireUser, rpc } from "../_shared/common.ts";

const PAYSTACK = "https://api.paystack.co";
const MIN: Record<string, number> = { NGN: 1000, USD: 5, GHS: 20, KES: 200, ZAR: 50 };

export async function verifyAndCredit(db: ReturnType<typeof adminClient>, reference: string) {
  const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secret) throw new Error("Payments are not configured yet.");
  const res = await fetch(`${PAYSTACK}/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret}` } });
  const body = await res.json();
  if (!res.ok || !body.status) return { ok: false, status: "unknown", error: body.message ?? "Could not verify payment." };
  const d = body.data as { status: string; amount: number; currency: string; channel: string; gateway_response?: string };
  if (d.status === "success") {
    const r = await rpc<{ ok: boolean; error?: string }>(db, "svc_credit_deposit", { _reference: reference, _amount: d.amount / 100, _currency: d.currency, _channel: d.channel });
    return { ...r, status: r.ok ? "success" : "review" };
  }
  if (d.status === "failed" || d.status === "abandoned" || d.status === "reversed") {
    await rpc(db, "svc_fail_deposit", { _reference: reference, _reason: d.gateway_response ?? d.status });
    return { ok: false, status: d.status, error: `Payment ${d.status}.` };
  }
  return { ok: false, status: d.status, error: "Payment is still processing." };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const db = adminClient();
  try {
    const user = await requireUser(req, db);
    if (!user) return json({ ok: false, error: "Please sign in." }, 401);
    const body = (await req.json()) as { action: "init"; amount: number; currency?: string; callback_url: string } | { action: "verify"; reference: string };
    const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
    if (!secret) return json({ ok: false, error: "Card payments are not configured yet. Please contact support." });

    if (body.action === "init") {
      const currency = (body.currency ?? "NGN").toUpperCase();
      const allowed = (Deno.env.get("PAYSTACK_CURRENCIES") ?? "NGN").split(",").map((c) => c.trim().toUpperCase());
      if (!allowed.includes(currency)) return json({ ok: false, error: `Deposits in ${currency} are not available yet.` });
      const amount = Math.round(Number(body.amount) * 100) / 100;
      if (!(amount >= (MIN[currency] ?? 1))) return json({ ok: false, error: `The minimum deposit is ${MIN[currency] ?? 1} ${currency}.` });
      if (amount > 50_000_000) return json({ ok: false, error: "Amount is too large for a single deposit." });
      let callback: URL;
      try {
        callback = new URL(body.callback_url);
        if (!/^https?:$/.test(callback.protocol)) throw new Error();
      } catch {
        return json({ ok: false, error: "Invalid return address." });
      }

      const { data: profile } = await db.from("profiles").select("status,email").eq("id", user.id).single();
      if (profile?.status !== "active") return json({ ok: false, error: "Your account is restricted. Contact support." });

      const reference = "NXD" + crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase();
      const { error: insErr } = await db.from("transactions").insert({
        user_id: user.id, type: "deposit", amount, currency, source: "Paystack", destination: `${currency} account`,
        status: "pending", provider: "paystack", provider_ref: reference, checks: ["Awaiting payment"],
      });
      if (insErr) throw new Error(insErr.message);

      const res = await fetch(`${PAYSTACK}/transaction/initialize`, {
        method: "POST",
        headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          email: profile?.email ?? user.email,
          amount: Math.round(amount * 100),
          currency,
          reference,
          callback_url: callback.toString(),
          metadata: { user_id: user.id, purpose: "solventra_deposit" },
        }),
      });
      const init = await res.json();
      if (!res.ok || !init.status) {
        await rpc(db, "svc_fail_deposit", { _reference: reference, _reason: init.message ?? "Initialisation failed" });
        return json({ ok: false, error: init.message ?? "Could not start the payment." });
      }
      return json({ ok: true, reference, authorization_url: init.data.authorization_url });
    }

    if (body.action === "verify") {
      const { data: tx } = await db.from("transactions").select("user_id").eq("provider_ref", body.reference).eq("provider", "paystack").maybeSingle();
      if (!tx || tx.user_id !== user.id) return json({ ok: false, error: "Payment not found." });
      return json(await verifyAndCredit(db, body.reference));
    }

    return json({ ok: false, error: "Unknown action." }, 400);
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : "Unexpected error" }, 500);
  }
});
