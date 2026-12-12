// Tests for cancel.ts
import { assertEquals } from "jsr:@std/assert@1";
import { decideCancel } from "./cancel.ts";

const order = (status: string) => ({ status });
const delivery = (status: string) => ({ status });

Deno.test("pending_payment -> cancel_intent", () => {
  assertEquals(decideCancel(order("pending_payment"), null), { kind: "cancel_intent" });
});

Deno.test("paid with no delivery yet -> refund", () => {
  assertEquals(decideCancel(order("paid"), null), { kind: "refund" });
});

Deno.test("paid with an assigned delivery -> refund", () => {
  assertEquals(decideCancel(order("paid"), delivery("assigned")), { kind: "refund" });
});

Deno.test("paid and picked_up -> reject already on the way", () => {
  assertEquals(decideCancel(order("paid"), delivery("picked_up")), {
    kind: "reject", code: "already_on_the_way", message: "Your order is already on the way.",
  });
});

Deno.test("paid and delivered -> reject already on the way", () => {
  assertEquals(decideCancel(order("paid"), delivery("delivered")), {
    kind: "reject", code: "already_on_the_way", message: "Your order is already on the way.",
  });
});

Deno.test("paid with a cancelled delivery (inconsistent) -> reject", () => {
  assertEquals(decideCancel(order("paid"), delivery("cancelled")).kind, "reject");
});

Deno.test("cancelled -> reject already cancelled, whatever the delivery", () => {
  for (const d of [null, delivery("cancelled"), delivery("assigned")]) {
    assertEquals(decideCancel(order("cancelled"), d), {
      kind: "reject", code: "already_cancelled", message: "This order is already cancelled.",
    });
  }
});

Deno.test("payment_failed -> reject", () => {
  const result = decideCancel(order("payment_failed"), null);
  assertEquals(result.kind, "reject");
  assertEquals(result.kind === "reject" && result.code, "payment_failed");
});

Deno.test("an unknown order status -> reject", () => {
  assertEquals(decideCancel(order("refunded"), null).kind, "reject");
  assertEquals(decideCancel(order(""), null).kind, "reject");
});

Deno.test("pending_payment ignores a stray delivery", () => {
  assertEquals(decideCancel(order("pending_payment"), delivery("picked_up")), { kind: "cancel_intent" });
});
