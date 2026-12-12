// Create payment intent handler
import { getStripe, getSupabaseAdmin } from "../_shared/clients.ts";
import { corsHeaders, error, HttpError, json, requireUser } from "../_shared/http.ts";
import { computeTotals, CURRENCY, type Product } from "../_shared/pricing.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Only well-formed ids go to Postgres; anything else is simply an unknown product.
function productIds(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  const ids = (items as unknown[]).map((i) =>
    typeof i === "object" && i !== null ? (i as Record<string, unknown>).productId : undefined
  );
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && UUID.test(id)))];
}

async function handle(req: Request): Promise<Response> {
  const { userId, address } = await requireUser(req, "customer");
  if (!address) throw new HttpError(400, "no_address", "Add a delivery address to your profile first");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "invalid_json", "Request body must be JSON");
  }
  const items = typeof body === "object" && body !== null ? (body as Record<string, unknown>).items : undefined;

  // Caller is verified: from here on the service role does the writes.
  const admin = getSupabaseAdmin();
  const ids = productIds(items);
  let products: Product[] = [];
  if (ids.length > 0) {
    const { data, error: productsError } = await admin
      .from("products").select("id, name, unit, price_cents, active").in("id", ids);
    if (productsError) throw new HttpError(500, "internal", "Could not load products");
    products = data as Product[];
  }

  const totals = computeTotals(items, products);
  if (!totals.ok) throw new HttpError(400, totals.error.code, totals.error.message);

  const { data: order, error: orderError } = await admin.from("orders").insert({
    customer_id: userId,
    subtotal_cents: totals.subtotalCents,
    delivery_fee_cents: totals.deliveryFeeCents,
    tax_cents: totals.taxCents,
    total_cents: totals.totalCents,
    currency: CURRENCY,
    delivery_address: address,
  }).select("id").single();
  if (orderError || !order) throw new HttpError(500, "internal", "Could not create the order");
  const orderId = (order as { id: string }).id;

  const { error: itemsError } = await admin.from("order_items").insert(
    totals.lines.map((l) => ({
      order_id: orderId,
      product_id: l.productId,
      name: l.name,
      unit_price_cents: l.unitPriceCents,
      quantity: l.quantity,
    })),
  );
  if (itemsError) {
    await admin.from("orders").delete().eq("id", orderId);
    throw new HttpError(500, "internal", "Could not save the order items");
  }

  let clientSecret: string | null;
  let paymentIntentId: string;
  try {
    const intent = await getStripe().paymentIntents.create({
      amount: totals.totalCents,
      currency: CURRENCY,
      automatic_payment_methods: { enabled: true },
      metadata: { order_id: orderId, customer_id: userId },
    }, { idempotencyKey: orderId });
    clientSecret = intent.client_secret;
    paymentIntentId = intent.id;
  } catch (e) {
    console.error("stripe create failed", orderId, e instanceof Error ? e.message : "unknown");
    clientSecret = null;
    paymentIntentId = "";
  }
  if (!clientSecret) {
    await admin.from("orders").update({ status: "payment_failed" }).eq("id", orderId).eq("status", "pending_payment");
    throw new HttpError(502, "payment_provider_error", "Could not start the payment. Please try again.");
  }

  const { error: linkError } = await admin.from("orders").update({ stripe_payment_intent_id: paymentIntentId }).eq("id", orderId);
  if (linkError) throw new HttpError(500, "internal", "Could not link the payment to the order");

  return json({
    orderId,
    clientSecret,
    subtotalCents: totals.subtotalCents,
    deliveryFeeCents: totals.deliveryFeeCents,
    taxCents: totals.taxCents,
    totalCents: totals.totalCents,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return error(405, "method_not_allowed", "Use POST");
  try {
    return await handle(req);
  } catch (e) {
    if (e instanceof HttpError) return error(e.status, e.code, e.message);
    console.error("create-payment-intent failed", e instanceof Error ? e.message : "unknown");
    return error(500, "internal", "Something went wrong");
  }
});
