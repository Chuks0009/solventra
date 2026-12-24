// Investments and currency conversion at server-side prices.
import { adminClient, corsHeaders, FX_SPREAD, gateTicker, json, requireUser, rpc, usdPerUnit } from "../_shared/common.ts";

type Body =
  | { action: "subscribe"; product_id: string; amount: number; pay_currency?: string }
  | { action: "redeem"; holding_id: string }
  | { action: "convert"; from: string; to: string; amount: number }
  | { action: "rate"; from: string; to: string };

const ASSET = /^[A-Z0-9]{2,10}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const db = adminClient();
  try {
    const user = await requireUser(req, db);
    if (!user) return json({ ok: false, error: "Please sign in." }, 401);
    const body = (await req.json()) as Body;

    if (body.action === "rate") {
      if (!ASSET.test(body.from) || !ASSET.test(body.to)) return json({ ok: false, error: "Invalid currency." });
      const rate = (await usdPerUnit(body.from)) / (await usdPerUnit(body.to));
      return json({ ok: true, rate, spread: FX_SPREAD });
    }

    if (body.action === "convert") {
      if (!ASSET.test(body.from) || !ASSET.test(body.to)) return json({ ok: false, error: "Invalid currency." });
      const amount = Number(body.amount);
      if (!(amount > 0)) return json({ ok: false, error: "Enter an amount greater than zero." });
      const rate = (await usdPerUnit(body.from)) / (await usdPerUnit(body.to));
      return json(await rpc(db, "svc_convert", { _uid: user.id, _from: body.from, _to: body.to, _amount: amount, _rate: rate, _spread: FX_SPREAD }));
    }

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

      // Pay from another currency balance: convert just enough first.
      const pay = body.pay_currency;
      if (pay && pay !== p.currency && ASSET.test(pay)) {
        const have = Number(await rpc(db, "_bal", { _uid: user.id, _account: "user", _asset: p.currency })) || 0;
        const shortfall = amount - have;
        if (shortfall > 0) {
          const rate = (await usdPerUnit(pay)) / (await usdPerUnit(p.currency));
          const fromAmount = Math.ceil((shortfall / rate / (1 - FX_SPREAD)) * 100) / 100 + 0.01;
          const conv = await rpc<{ ok: boolean; error?: string }>(db, "svc_convert", { _uid: user.id, _from: pay, _to: p.currency, _amount: fromAmount, _rate: rate, _spread: FX_SPREAD });
          if (!conv.ok) return json({ ok: false, error: conv.error });
        }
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
