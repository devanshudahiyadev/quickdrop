// Payment webhook handler
import Stripe from "npm:stripe@17.7.0";
import { getStripe, getSupabaseAdmin } from "../_shared/clients.ts";
import { error, json } from "../_shared/http.ts";
import { decideWebhookAction, type WebhookOrder } from "../_shared/webhook.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNIQUE_VIOLATION = "23505";

type Admin = ReturnType<typeof getSupabaseAdmin>;
interface OrderRow extends WebhookOrder {
  id: string;
}

async function loadOrder(admin: Admin, intent: Stripe.PaymentIntent): Promise<OrderRow | null> {
  const orderId = intent.metadata?.order_id;
  if (!orderId || !UUID.test(orderId)) return null;
  const { data, error: loadError } = await admin
    .from("orders").select("id, status, total_cents, currency").eq("id", orderId).maybeSingle();
  if (loadError) throw new Error("order lookup failed");
  return data as OrderRow | null;
}

async function refund(stripe: Stripe, admin: Admin, intent: Stripe.PaymentIntent, order: OrderRow, mismatch: boolean) {
  const refundObject = await stripe.refunds.create({ payment_intent: intent.id }, { idempotencyKey: `refund-${order.id}` });
  // Conditional updates: a retry after a partial failure changes nothing twice.
  const query = mismatch
    ? admin.from("orders")
      .update({ status: "payment_failed", stripe_refund_id: refundObject.id, stripe_payment_intent_id: intent.id })
      .eq("id", order.id).eq("status", "pending_payment")
    : admin.from("orders").update({ stripe_refund_id: refundObject.id }).eq("id", order.id).is("stripe_refund_id", null);
  const { error: updateError } = await query;
  if (updateError) throw new Error("order update after refund failed");
}

async function process(event: Stripe.Event, admin: Admin): Promise<string> {
  if (event.type !== "payment_intent.succeeded" && event.type !== "payment_intent.payment_failed") return "ignore";
  const intent = event.data.object as Stripe.PaymentIntent;
  const order = await loadOrder(admin, intent);
  const action = decideWebhookAction(event, order);
  if (!order || action === "ignore") return action;

  if (action === "mark_paid") {
    const { data, error: rpcError } = await admin.rpc("mark_paid_and_assign", {
      p_order: order.id, p_pi: intent.id, p_amount: intent.amount, p_currency: intent.currency,
    });
    if (rpcError) throw new Error("mark_paid_and_assign failed");
    const result = data as { action: string; delivery_id?: string | null };
    // The row changed between our read and the locked check: treat it like the mismatch it is.
    if (result.action === "mismatch") {
      await refund(getStripe(), admin, intent, order, true);
      return "refund_amount_mismatch";
    }
    if (result.action === "paid" && !result.delivery_id) console.warn("order paid, no driver available", order.id);
  } else if (action === "record_attempt_failed") {
    // The order stays pending_payment (the customer may retry on the same intent). Log the reason codes only,
    // never the message or any card detail.
    const failure = intent.last_payment_error;
    console.log("payment attempt failed", order.id, failure?.code ?? "unknown", failure?.decline_code ?? "");
  } else {
    await refund(getStripe(), admin, intent, order, action === "refund_amount_mismatch");
  }
  return action;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return error(405, "method_not_allowed", "Use POST");

  const signature = req.headers.get("stripe-signature");
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!secret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set");
    return error(500, "internal", "Webhook is not configured");
  }
  if (!signature) return error(400, "invalid_signature", "Missing stripe-signature header");

  const body = await req.text(); // raw body: the signature covers exact bytes
  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(body, signature, secret, undefined, Stripe.createSubtleCryptoProvider());
  } catch {
    return error(400, "invalid_signature", "Signature verification failed");
  }

  const admin = getSupabaseAdmin();
  const { error: insertError } = await admin.from("stripe_events").insert({ id: event.id, type: event.type });
  if (insertError) {
    if (insertError.code === UNIQUE_VIOLATION) return json({ received: true, duplicate: true });
    console.error("stripe_events insert failed", event.id);
    return error(500, "internal", "Could not record the event");
  }

  try {
    const action = await process(event, admin);
    console.log("stripe event handled", event.id, event.type, action);
    return json({ received: true });
  } catch (e) {
    // Not handled: free the event id so Stripe's retry can run it again (every step is idempotent).
    console.error("stripe event failed", event.id, event.type, e instanceof Error ? e.message : "unknown");
    await admin.from("stripe_events").delete().eq("id", event.id);
    return error(500, "internal", "Event processing failed, will be retried");
  }
});
