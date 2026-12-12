// Tests for pricing.ts
import { assert, assertEquals } from "jsr:@std/assert@1";
import { computeTotals, MAX_LINES, type Product } from "./pricing.ts";

const product = (id: string, name: string, price_cents: number, active = true): Product => ({
  id, name, unit: "1 unit", price_cents, active,
});

const OAT = product("oat", "Oat Milk", 499);
const SOURDOUGH = product("sourdough", "Sourdough Loaf", 650);
const BANANAS = product("bananas", "Bananas", 240);
const CHEAP_51 = product("p51", "51 cent item", 51);
const CHEAP_50 = product("p50", "50 cent item", 50);
const RETIRED = product("retired", "Retired Item", 300, false);
const PRODUCTS = [OAT, SOURDOUGH, BANANAS, CHEAP_51, CHEAP_50, RETIRED];

function ok(items: unknown) {
  const result = computeTotals(items, PRODUCTS);
  if (!result.ok) throw new Error(`expected ok, got ${result.error.code}`);
  return result;
}

function errorCode(items: unknown) {
  const result = computeTotals(items, PRODUCTS);
  if (result.ok) throw new Error("expected an error");
  return result.error.code;
}

Deno.test("totals for a seeded cart", () => {
  // 2 x 499 + 1 x 650 + 3 x 240 = 2368; + 399 fee = 2767; 13% = 359.71 -> 360; total 3127
  const r = ok([
    { productId: "oat", quantity: 2 },
    { productId: "sourdough", quantity: 1 },
    { productId: "bananas", quantity: 3 },
  ]);
  assertEquals(r.subtotalCents, 2368);
  assertEquals(r.deliveryFeeCents, 399);
  assertEquals(r.taxCents, 360);
  assertEquals(r.totalCents, 3127);
  assertEquals(r.lines.map((l) => [l.productId, l.unitPriceCents, l.quantity]), [
    ["oat", 499, 2], ["sourdough", 650, 1], ["bananas", 240, 3],
  ]);
});

Deno.test("all amounts are integers and total is the sum of its parts", () => {
  const r = ok([{ productId: "oat", quantity: 7 }, { productId: "bananas", quantity: 9 }]);
  for (const n of [r.subtotalCents, r.deliveryFeeCents, r.taxCents, r.totalCents]) assert(Number.isInteger(n));
  assertEquals(r.totalCents, r.subtotalCents + r.deliveryFeeCents + r.taxCents);
});

Deno.test("tax rounds half up at .5", () => {
  // 51 + 399 = 450; 450 * 0.13 = 58.5 -> 59
  const half = ok([{ productId: "p51", quantity: 1 }]);
  assertEquals(half.taxCents, 59);
  assertEquals(half.totalCents, 51 + 399 + 59);
  // 50 + 399 = 449; 449 * 0.13 = 58.37 -> 58
  const below = ok([{ productId: "p50", quantity: 1 }]);
  assertEquals(below.taxCents, 58);
});

Deno.test("quantity 0, 11, fractions, strings and NaN are rejected", () => {
  for (const quantity of [0, 11, -1, 1.5, "3", NaN, Infinity, null, undefined]) {
    assertEquals(errorCode([{ productId: "oat", quantity }]), "invalid_quantity");
  }
});

Deno.test("quantity 1 and 10 are accepted", () => {
  assertEquals(ok([{ productId: "oat", quantity: 1 }]).lines[0].quantity, 1);
  assertEquals(ok([{ productId: "oat", quantity: 10 }]).lines[0].quantity, 10);
});

Deno.test("unknown product is rejected", () => {
  assertEquals(errorCode([{ productId: "nope", quantity: 1 }]), "unknown_product");
  assertEquals(errorCode([{ productId: "oat", quantity: 1 }, { productId: "nope", quantity: 1 }]), "unknown_product");
});

Deno.test("inactive product is rejected", () => {
  assertEquals(errorCode([{ productId: "retired", quantity: 1 }]), "inactive_product");
});

Deno.test("duplicate lines are merged", () => {
  const r = ok([{ productId: "oat", quantity: 3 }, { productId: "bananas", quantity: 1 }, { productId: "oat", quantity: 4 }]);
  assertEquals(r.lines.map((l) => [l.productId, l.quantity]), [["oat", 7], ["bananas", 1]]);
  assertEquals(r.subtotalCents, 7 * 499 + 240);
});

Deno.test("duplicate lines that add up past the maximum are rejected", () => {
  assertEquals(errorCode([{ productId: "oat", quantity: 6 }, { productId: "oat", quantity: 5 }]), "invalid_quantity");
});

Deno.test("a client-sent price is ignored", () => {
  const r = ok([{
    productId: "oat", quantity: 1,
    price_cents: 1, priceCents: 1, unitPriceCents: 1, price: 0.01, total: 1, totalCents: 1,
  }]);
  assertEquals(r.lines[0].unitPriceCents, 499);
  assertEquals(r.subtotalCents, 499);
});

Deno.test("empty or malformed items are rejected", () => {
  for (const items of [[], null, undefined, "oat", {}, [null], ["oat"], [{ quantity: 1 }], [{ productId: "", quantity: 1 }], [{ productId: 5, quantity: 1 }]]) {
    assertEquals(errorCode(items), "invalid_items");
  }
});

Deno.test("duplicate product ids merge into one order line", () => {
  const r = ok([{ productId: "oat", quantity: 2 }, { productId: "oat", quantity: 2 }, { productId: "oat", quantity: 1 }]);
  assertEquals(r.lines.length, 1);
  assertEquals(r.lines[0].quantity, 5);
  assertEquals(r.subtotalCents, 5 * 499);
});

Deno.test("up to 50 lines are accepted, 51 are rejected", () => {
  const many: Product[] = Array.from({ length: MAX_LINES + 1 }, (_, i) => product(`p${i}`, `Item ${i}`, 100));
  const cart = (n: number) => many.slice(0, n).map((p) => ({ productId: p.id, quantity: 1 }));
  assertEquals(computeTotals(cart(MAX_LINES), many).ok, true);
  const tooMany = computeTotals(cart(MAX_LINES + 1), many);
  assert(!tooMany.ok);
  assertEquals(tooMany.error.code, "invalid_items");
});

Deno.test("the line cap counts lines as sent, so 51 duplicates are rejected", () => {
  assertEquals(errorCode(Array.from({ length: MAX_LINES + 1 }, () => ({ productId: "oat", quantity: 1 }))), "invalid_items");
});
