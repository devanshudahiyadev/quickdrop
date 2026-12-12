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
Deno.test("succeeded + payment_failed -> refund_late_payment", () => {
  assertEquals(decideWebhookAction(succeeded(PAID_OBJECT), order("payment_failed")), "refund_late_payment");
});

Deno.test("payment_failed + pending_payment -> mark_failed", () => {
  assertEquals(decideWebhookAction(failed(), order("pending_payment")), "mark_failed");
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
