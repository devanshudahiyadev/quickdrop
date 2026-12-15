// decideWebhookAction(event, order) - pure
export type WebhookAction =
  | "mark_paid"
  | "record_attempt_failed"
  | "refund_late_payment"
  | "refund_amount_mismatch"
  | "ignore";

export interface WebhookOrder {
  status: string;
  total_cents: number;
  currency: string;
}

// Structural, so a Stripe.Event can be passed straight in.
export interface WebhookEvent {
  type: string;
  data: { object: unknown };
}

function paidAmountMatches(event: WebhookEvent, order: WebhookOrder): boolean {
  const intent = event.data.object;
  if (typeof intent !== "object" || intent === null) return false;
  const { amount, currency } = intent as Record<string, unknown>;
  return typeof amount === "number" && typeof currency === "string" &&
    amount === order.total_cents && currency.toLowerCase() === order.currency.toLowerCase();
}

export function decideWebhookAction(event: WebhookEvent, order: WebhookOrder | null): WebhookAction {
  if (!order) return "ignore";
  if (event.type === "payment_intent.succeeded") {
    if (order.status === "pending_payment") {
      return paidAmountMatches(event, order) ? "mark_paid" : "refund_amount_mismatch";
    }
    // The customer was charged for an order that was cancelled in the meantime.
    if (order.status === "cancelled") return "refund_late_payment";
    return "ignore";
  }
  // A declined card is only a failed attempt: the order stays pending_payment so the customer can retry on the
  // same PaymentIntent. Only a success changes the status.
  if (event.type === "payment_intent.payment_failed" && order.status === "pending_payment") return "record_attempt_failed";
  return "ignore";
}
