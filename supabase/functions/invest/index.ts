// Investments at server-side prices. All balances are in US dollars.
import { adminClient, corsHeaders, gateTicker, json, requireUser, rpc } from "../_shared/common.ts";

type Body =
  | { action: "subscribe"; product_id: string; amount: number }
  | { action: "redeem"; holding_id: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const db = adminClient();
  try {
    const user = await requireUser(req, db);
    if (!user) return json({ ok: false, error: "Please sign in." }, 401);
    const body = (await req.json()) as Body;

    if (body.action === "subscribe") {
      const { data: p } = await db.from("investment_products").select("id,currency,pricing,price_symbol,active").eq("id", body.product_id).maybeSingle();
      if (!p || !p.active) return json({ ok: false, error: "This product is not open for investment." });
      const amount = Number(body.amount);
      if (!(amount > 0)) return json({ ok: false, error: "Enter an amount greater than zero." });

      let unitPrice: number | null = null;
      if (p.pricing === "live") {
        const t = await gateTicker(p.price_symbol);
        if (!t) return json({ ok: false, error: "Live price unavailable. Try again in a moment." });
        unitPrice = t.ask;
      }
      return json(await rpc(db, "svc_subscribe", { _uid: user.id, _product: p.id, _amount: amount, _unit_price: unitPrice }));
    }

    if (body.action === "redeem") {
      const { data: h } = await db.from("holdings").select("id,user_id,product_id").eq("id", body.holding_id).maybeSingle();
      if (!h || h.user_id !== user.id) return json({ ok: false, error: "Investment not found." });
      const { data: p } = await db.from("investment_products").select("pricing,price_symbol").eq("id", h.product_id).single();
      let unitPrice: number | null = null;
      if (p?.pricing === "live") {
        const t = await gateTicker(p.price_symbol);
        if (!t) return json({ ok: false, error: "Live price unavailable. Try again in a moment." });
        unitPrice = t.bid;
      }
      return json(await rpc(db, "svc_redeem", { _uid: user.id, _holding: h.id, _unit_price: unitPrice }));
    }

    return json({ ok: false, error: "Unknown action." }, 400);
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : "Unexpected error" }, 500);
  }
});
