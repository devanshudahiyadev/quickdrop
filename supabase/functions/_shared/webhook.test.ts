// Tests for webhook.ts
import { assertEquals } from "jsr:@std/assert@1";
import { decideWebhookAction, type WebhookOrder } from "./webhook.ts";

const SUCCEEDED = "payment_intent.succeeded";
const FAILED = "payment_intent.payment_failed";

const order = (status: string, total_cents = 1579, currency = "cad"): WebhookOrder => ({ status, total_cents, currency });
const event = (type: string, object: unknown) => ({ type, data: { object } });
const PAID_OBJECT = { amount: 1579, currency: "cad" };
const succeeded = (object: unknown) => event(SUCCEEDED, object);
const failed = () => event(FAILED, PAID_OBJECT);

Deno.test("succeeded + pending_payment + matching amount and currency -> mark_paid", () => {
  assertEquals(decideWebhookAction(succeeded(PAID_OBJECT), order("pending_payment")), "mark_paid");
});

Deno.test("currency is compared case-insensitively", () => {
  assertEquals(decideWebhookAction(succeeded({ amount: 1579, currency: "CAD" }), order("pending_payment")), "mark_paid");
});

Deno.test("succeeded + pending_payment + wrong amount -> refund_amount_mismatch", () => {
  assertEquals(decideWebhookAction(succeeded({ amount: 1578, currency: "cad" }), order("pending_payment")), "refund_amount_mismatch");
});

Deno.test("succeeded + pending_payment + wrong currency -> refund_amount_mismatch", () => {
  assertEquals(decideWebhookAction(succeeded({ amount: 1579, currency: "usd" }), order("pending_payment")), "refund_amount_mismatch");
});

Deno.test("succeeded + pending_payment + unreadable amount -> refund_amount_mismatch", () => {
  for (const object of [null, undefined, "pi", {}, { amount: "1579", currency: "cad" }, { amount: 1579 }, { amount: 1579, currency: 5 }]) {
    assertEquals(decideWebhookAction(succeeded(object), order("pending_payment")), "refund_amount_mismatch");
  }
});

Deno.test("succeeded + cancelled -> refund_late_payment", () => {
  assertEquals(decideWebhookAction(succeeded(PAID_OBJECT), order("cancelled")), "refund_late_payment");
});

Deno.test("succeeded + cancelled refunds even when the amount differs", () => {
  assertEquals(decideWebhookAction(succeeded({ amount: 1, currency: "usd" }), order("cancelled")), "refund_late_payment");
});

Deno.test("succeeded + paid (duplicate delivery) -> ignore", () => {
  assertEquals(decideWebhookAction(succeeded(PAID_OBJECT), order("paid")), "ignore");
});

// A card can fail, then succeed on retry with the same PaymentIntent: the customer is charged for a failed order.
Deno.test("succeeded + payment_failed -> ignore (a declined attempt never fails the order, so there is no retry to refund)", () => {
  assertEquals(decideWebhookAction(succeeded(PAID_OBJECT), order("payment_failed")), "ignore");
});

Deno.test("payment_failed + pending_payment -> record_attempt_failed (the order stays pending)", () => {
  assertEquals(decideWebhookAction(failed(), order("pending_payment")), "record_attempt_failed");
});

Deno.test("payment_failed on any other status -> ignore", () => {
  for (const status of ["paid", "cancelled", "payment_failed"]) {
    assertEquals(decideWebhookAction(failed(), order(status)), "ignore");
  }
});

Deno.test("no order -> ignore, for every event type", () => {
  for (const type of [SUCCEEDED, FAILED, "charge.refunded"]) {
    assertEquals(decideWebhookAction(event(type, PAID_OBJECT), null), "ignore");
  }
});

Deno.test("unknown event types -> ignore, whatever the order status", () => {
  for (const type of ["charge.refunded", "payment_intent.created", "payment_intent.canceled", "customer.created", ""]) {
    for (const status of ["pending_payment", "paid", "cancelled", "payment_failed"]) {
      assertEquals(decideWebhookAction(event(type, PAID_OBJECT), order(status)), "ignore");
    }
  }
});

Deno.test("a declined attempt followed by a successful retry on the same order -> mark_paid (no refund)", () => {
  // The decline leaves the order pending_payment, so the later success is a normal payment.
  assertEquals(decideWebhookAction(failed(), order("pending_payment")), "record_attempt_failed");
  assertEquals(decideWebhookAction(succeeded(PAID_OBJECT), order("pending_payment")), "mark_paid");
});

Deno.test("only a success changes the status: no event other than succeeded ever returns a status-changing action for pending_payment except mark_paid or mismatch", () => {
  const actions = new Set<string>();
  for (const type of [SUCCEEDED, FAILED, "charge.refunded", "payment_intent.canceled"]) {
    actions.add(decideWebhookAction(event(type, PAID_OBJECT), order("pending_payment")));
  }
  assertEquals([...actions].sort(), ["ignore", "mark_paid", "record_attempt_failed"]);
});
