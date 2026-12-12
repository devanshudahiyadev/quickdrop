// computeTotals(items, products) - pure
export const DELIVERY_FEE_CENTS = 399;
export const TAX_RATE = 0.13;
export const MAX_QTY = 10;
export const MAX_LINES = 50;
export const CURRENCY = "cad";

export interface Product {
  id: string;
  name: string;
  unit: string;
  price_cents: number;
  active: boolean;
}

export interface PricedLine {
  productId: string;
  name: string;
  unitPriceCents: number;
  quantity: number;
}

export interface PricingError {
  code: "invalid_items" | "invalid_quantity" | "unknown_product" | "inactive_product";
  message: string;
}

export type PricingResult =
  | {
    ok: true;
    lines: PricedLine[];
    subtotalCents: number;
    deliveryFeeCents: number;
    taxCents: number;
    totalCents: number;
  }
  | { ok: false; error: PricingError };

const fail = (code: PricingError["code"], message: string): PricingResult => ({ ok: false, error: { code, message } });

// Integer math: 13% as 1300 / 10000, rounded half up, so .5 never depends on float error.
const TAX_BASIS = Math.round(TAX_RATE * 10000);
const taxOn = (cents: number) => Math.floor((cents * TAX_BASIS + 5000) / 10000);

// `items` comes from the client: only productId and quantity are read, anything else (a price) is ignored.
export function computeTotals(items: unknown, products: readonly Product[]): PricingResult {
  if (!Array.isArray(items) || items.length === 0) {
    return fail("invalid_items", "items must be a non-empty list");
  }
  // Counts the lines as sent, before duplicates are merged.
  if (items.length > MAX_LINES) return fail("invalid_items", `at most ${MAX_LINES} lines per order`);

  // Duplicate lines for one product are merged, in first-seen order.
  const quantities = new Map<string, number>();
  for (const item of items as unknown[]) {
    if (typeof item !== "object" || item === null) return fail("invalid_items", "each item must be an object");
    const { productId, quantity } = item as Record<string, unknown>;
    if (typeof productId !== "string" || productId === "") return fail("invalid_items", "productId must be a string");
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
      return fail("invalid_quantity", `quantity must be a whole number from 1 to ${MAX_QTY}`);
    }
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }

  const byId = new Map(products.map((p) => [p.id, p]));
  const lines: PricedLine[] = [];
  let subtotalCents = 0;
  for (const [productId, quantity] of quantities) {
    if (quantity > MAX_QTY) return fail("invalid_quantity", `at most ${MAX_QTY} of one product per order`);
    const product = byId.get(productId);
    if (!product) return fail("unknown_product", `unknown product ${productId}`);
    if (!product.active) return fail("inactive_product", `${product.name} is not available`);
    lines.push({ productId, name: product.name, unitPriceCents: product.price_cents, quantity });
    subtotalCents += product.price_cents * quantity;
  }

  const deliveryFeeCents = DELIVERY_FEE_CENTS;
  const taxCents = taxOn(subtotalCents + deliveryFeeCents);
  return {
    ok: true,
    lines,
    subtotalCents,
    deliveryFeeCents,
    taxCents,
    totalCents: subtotalCents + deliveryFeeCents + taxCents,
  };
}
