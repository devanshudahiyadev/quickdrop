// Cancel order handler
import type Stripe from "npm:stripe@17.7.0";
import { getStripe, getSupabaseAdmin } from "../_shared/clients.ts";
import { decideCancel } from "../_shared/cancel.ts";
import { corsHeaders, error, HttpError, json, requireUser } from "../_shared/http.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface OrderRow {
  id: string;
  customer_id: string;
  status: string;
  stripe_payment_intent_id: string | null;
}

const providerError = () => new HttpError(502, "payment_provider_error", "Could not reach the payment provider. Please try again.");
const notFound = () => new HttpError(404, "order_not_found", "Order not found");

// Cancels the intent. If it is already cancelled (an earlier attempt got this far), that counts as done.
async function cancelIntent(stripe: Stripe, paymentIntentId: string): Promise<void> {
  try {
    await stripe.paymentIntents.cancel(paymentIntentId);
  } catch (e) {
    console.error("stripe cancel failed", paymentIntentId, e instanceof Error ? e.message : "unknown");
    let status: string | null = null;
    try {
      status = (await stripe.paymentIntents.retrieve(paymentIntentId)).status;
    } catch {
      // fall through to 502
    }
    if (status !== "canceled") throw providerError();
  }
}

async function handle(req: Request): Promise<Response> {
  const { userId } = await requireUser(req, "customer");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "invalid_json", "Request body must be JSON");
  }
  const orderId = typeof body === "object" && body !== null ? (body as Record<string, unknown>).orderId : undefined;
  if (typeof orderId !== "string" || !UUID.test(orderId)) throw new HttpError(400, "invalid_order_id", "orderId must be a UUID");

  // Caller is verified: the service role reads the order, then we check it is theirs.
  const admin = getSupabaseAdmin();
  const { data: orderData, error: orderError } = await admin
    .from("orders").select("id, customer_id, status, stripe_payment_intent_id").eq("id", orderId).maybeSingle();
  if (orderError) throw new HttpError(500, "internal", "Could not load the order");
  const order = orderData as OrderRow | null;
  if (!order || order.customer_id !== userId) throw notFound(); // 404 for both, so ids can't be probed

  const { data: deliveryData, error: deliveryError } = await admin
    .from("deliveries").select("status").eq("order_id", order.id).maybeSingle();
  if (deliveryError) throw new HttpError(500, "internal", "Could not load the delivery");
  const delivery = deliveryData as { status: string } | null;

  const decision = decideCancel(order, delivery);
  if (decision.kind === "reject") throw new HttpError(409, decision.code, decision.message);

  let refundId: string | null = null;
  if (decision.kind === "cancel_intent") {
    if (order.stripe_payment_intent_id) await cancelIntent(getStripe(), order.stripe_payment_intent_id);
  } else {
    if (!order.stripe_payment_intent_id) throw new HttpError(500, "internal", "This paid order has no payment on record");
    try {
      const refund = await getStripe().refunds.create(
        { payment_intent: order.stripe_payment_intent_id },
        { idempotencyKey: `refund-${order.id}` },
      );
      refundId = refund.id;
    } catch (e) {
      console.error("stripe refund failed", order.id, e instanceof Error ? e.message : "unknown");
      throw providerError();
    }
  }

  const { data: txData, error: txError } = await admin.rpc("cancel_order_tx", { p_order: order.id, p_refund_id: refundId });
  if (txError) {
    console.error("cancel_order_tx failed", order.id, refundId ? "(refund already issued)" : "");
    throw new HttpError(500, "internal", "Could not cancel the order. Please try again.");
  }
  const result = txData as { action: string };
  if (result.action !== "cancelled") {
    // The order moved on between our read and the locked update (paid, picked up, already cancelled).
    if (refundId) console.error("cancel refused after refund was issued", order.id, refundId);
    throw new HttpError(409, "order_changed", "The order changed while cancelling. Check its status and try again.");
  }

  return json(refundId ? { status: "cancelled", refundId } : { status: "cancelled" });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return error(405, "method_not_allowed", "Use POST");
  try {
    return await handle(req);
  } catch (e) {
    if (e instanceof HttpError) return error(e.status, e.code, e.message);
    console.error("cancel-order failed", e instanceof Error ? e.message : "unknown");
    return error(500, "internal", "Something went wrong");
  }
});
