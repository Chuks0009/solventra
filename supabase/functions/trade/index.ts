// Trading: place, cancel and match orders at server-side market prices.
import { adminClient, corsHeaders, FX_SPREAD, gateTicker, json, requireUser, resolveInstrument, rpc, usdPerUnit, isFiat } from "../_shared/common.ts";

type Body =
  | { action: "place"; instrument_id: string; side: "buy" | "sell"; type: "market" | "limit" | "stop" | "stop_limit"; qty: number; limit_price?: number; stop_price?: number; tif?: string; fund_from?: string }
  | { action: "match" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const db = adminClient();
  try {
    const user = await requireUser(req, db);
    if (!user) return json({ ok: false, error: "Please sign in." }, 401);
    const body = (await req.json()) as Body;

    if (body.action === "match") return json(await matchOpenOrders(db));

    if (body.action !== "place") return json({ ok: false, error: "Unknown action." }, 400);
    const inst = resolveInstrument(String(body.instrument_id ?? ""));
    if (!inst) return json({ ok: false, error: "This market is not open for live trading yet. Crypto and gold are available now." });
    const qty = Number(body.qty);
    if (!(qty > 0) || !Number.isFinite(qty)) return json({ ok: false, error: "Enter a quantity greater than zero." });
    if (!["buy", "sell"].includes(body.side)) return json({ ok: false, error: "Invalid side." });
    if (!["market", "limit", "stop", "stop_limit"].includes(body.type)) return json({ ok: false, error: "Invalid order type." });

    let execPrice: number | null = null;
    if (body.type === "market") {
      const t = await gateTicker(inst.priceSymbol);
      if (!t) return json({ ok: false, error: "Live price unavailable. Try again in a moment." });
      execPrice = body.side === "buy" ? t.ask : t.bid;

      // Optionally top up the quote currency (USD) from another balance, e.g. NGN.
      const from = body.fund_from;
      if (body.side === "buy" && from && from !== inst.quote && isFiat(from)) {
        const needed = qty * execPrice * (1 + inst.feeRate) * 1.002;
        const have = Number(await rpc(db, "_bal", { _uid: user.id, _account: "user", _asset: inst.quote })) || 0;
        const shortfall = needed - have;
        if (shortfall > 0) {
          const rate = (await usdPerUnit(from)) / (await usdPerUnit(inst.quote)); // quote per 1 unit of `from`
          const fromAmount = Math.ceil((shortfall / rate / (1 - FX_SPREAD)) * 100) / 100;
          const conv = await rpc<{ ok: boolean; error?: string }>(db, "svc_convert", { _uid: user.id, _from: from, _to: inst.quote, _amount: fromAmount, _rate: rate, _spread: FX_SPREAD });
          if (!conv.ok) return json({ ok: false, error: conv.error });
        }
      }
    }

    const result = await rpc(db, "svc_place_order", {
      _uid: user.id,
      _instrument: inst.id,
      _symbol: inst.symbol,
      _asset_key: inst.assetKey,
      _quote: inst.quote,
      _fee_rate: inst.feeRate,
      _side: body.side,
      _type: body.type,
      _qty: qty,
      _limit: body.limit_price ?? null,
      _stop: body.stop_price ?? null,
      _tif: body.tif ?? "GTC",
      _exec_price: execPrice,
    });
    if (body.type !== "market") await matchOpenOrders(db);
    return json(result);
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : "Unexpected error" }, 500);
  }
});

/** Fills resting limit and stop orders whose conditions are met at current prices. */
async function matchOpenOrders(db: ReturnType<typeof adminClient>) {
  const { data: open } = await db
    .from("orders")
    .select("id,instrument_id,side,type,limit_price,stop_price,status")
    .in("status", ["accepted", "triggered"])
    .order("created_at")
    .limit(500);
  if (!open?.length) return { ok: true, filled: 0 };

  const symbols = new Set<string>();
  for (const o of open) {
    const inst = resolveInstrument(o.instrument_id);
    if (inst) symbols.add(inst.priceSymbol);
  }
  const prices: Record<string, { ask: number; bid: number; last: number }> = {};
  await Promise.all([...symbols].map(async (s) => {
    const t = await gateTicker(s);
    if (t) prices[s] = t;
  }));

  let filled = 0;
  for (const o of open) {
    const inst = resolveInstrument(o.instrument_id);
    const t = inst && prices[inst.priceSymbol];
    if (!t) continue;
    const px = o.side === "buy" ? t.ask : t.bid;
    let triggered = o.status === "triggered";
    if ((o.type === "stop" || o.type === "stop_limit") && !triggered) {
      const hit = o.side === "buy" ? t.last >= Number(o.stop_price) : t.last <= Number(o.stop_price);
      if (!hit) continue;
      triggered = true;
      if (o.type === "stop") {
        const r = await rpc<{ ok: boolean }>(db, "svc_fill_open_order", { _order: o.id, _price: px });
        if (r.ok) filled++;
        continue;
      }
      await rpc(db, "svc_trigger_order", { _order: o.id });
    }
    if (o.type === "limit" || (o.type === "stop_limit" && triggered)) {
      const limit = Number(o.limit_price);
      const fillable = o.side === "buy" ? px <= limit : px >= limit;
      if (fillable) {
        // Limit orders fill at the better of the limit and the market.
        const r = await rpc<{ ok: boolean }>(db, "svc_fill_open_order", { _order: o.id, _price: o.side === "buy" ? Math.min(px, limit) : Math.max(px, limit) });
        if (r.ok) filled++;
      }
    }
  }
  return { ok: true, filled };
}
