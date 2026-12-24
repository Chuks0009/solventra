// Paystack webhook: credits deposits even when the user never returns from checkout.
// Set this function's URL as the webhook URL in Paystack → Settings → API Keys & Webhooks.
// It must be deployed with JWT verification off (see supabase/config.toml), because
// Paystack does not send a Supabase token; the HMAC signature authenticates it instead.
import { adminClient, json, rpc } from "../_shared/common.ts";

async function hmacSha512Hex(secret: string, body: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secret) return new Response("Not configured", { status: 503 });

  const raw = await req.text();
  const signature = req.headers.get("x-paystack-signature") ?? "";
  if (!safeEqual(await hmacSha512Hex(secret, raw), signature)) return new Response("Invalid signature", { status: 401 });

  const event = JSON.parse(raw) as { event: string; data: { reference: string } };
  if (event.event !== "charge.success" || !event.data?.reference?.startsWith("NXD")) return json({ ok: true, ignored: true });

  const db = adminClient();
  // Re-verify with Paystack rather than trusting the payload's amount.
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(event.data.reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const body = await res.json();
  if (!res.ok || body.data?.status !== "success") return json({ ok: false, error: "Not verified" });
  const d = body.data as { amount: number; currency: string; channel: string };
  const r = await rpc(db, "svc_credit_deposit", { _reference: event.data.reference, _amount: d.amount / 100, _currency: d.currency, _channel: d.channel });
  return json(r);
});
