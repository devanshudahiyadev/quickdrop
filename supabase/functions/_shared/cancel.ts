// decideCancel(order, delivery) - pure
export interface CancelOrder {
  status: string;
}

export interface CancelDelivery {
  status: string;
}

export type CancelDecision =
  | { kind: "cancel_intent" }
  | { kind: "refund" }
  | { kind: "reject"; code: string; message: string };

const reject = (code: string, message: string): CancelDecision => ({ kind: "reject", code, message });

export function decideCancel(order: CancelOrder, delivery: CancelDelivery | null): CancelDecision {
  switch (order.status) {
    case "pending_payment":
      return { kind: "cancel_intent" };
    case "paid":
      if (delivery === null || delivery.status === "assigned") return { kind: "refund" };
      if (delivery.status === "picked_up" || delivery.status === "delivered") {
        return reject("already_on_the_way", "Your order is already on the way.");
      }
      return reject("cannot_cancel", "This order can't be cancelled.");
    case "cancelled":
      return reject("already_cancelled", "This order is already cancelled.");
    case "payment_failed":
      return reject("payment_failed", "The payment for this order failed, so there is nothing to cancel.");
    default:
      return reject("cannot_cancel", "This order can't be cancelled.");
  }
}
