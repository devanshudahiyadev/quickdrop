# QuickDrop — Plan

QuickDrop is an order-and-delivery backend. A customer orders and pays (Stripe test mode), a driver
is assigned automatically and notified, and the driver's location is shared while the order is on
the way. The client never decides money, roles or statuses: Postgres (constraints, RLS, functions)
and Edge Functions do. Details of tables and policies are in `architecture.md`.

## MVP scope (what exists)
- Postgres schema, RLS, SQL functions and four Edge Functions, all tested locally.
- Two roles (customer, driver), fixed seed users, two-step login enforced in the database.
- Realtime publication for orders, deliveries and driver locations.
- Not built yet: the mobile app (`app/` holds placeholders only).

## Order and payment flow
1. **create-payment-intent** (customer, fully signed in). Prices come from `products`, never the client.
   Totals in integer cents: items + 399 delivery fee, plus 13% tax on both, rounded half up.
   Per product 1–10 (duplicate lines are merged, the merged quantity must still be 1–10), at most
   50 lines. Delivery address comes from the profile. The order id is the Stripe idempotency key.
   A Stripe error marks the order `payment_failed` and returns 502.
2. **stripe-webhook**. Verifies the signature on the raw body, records the event id in `stripe_events`
   (a duplicate id returns 200 and does nothing), then decides with the pure `decideWebhookAction`.
   `mark_paid_and_assign` locks the order, re-checks amount and currency, marks it `paid` and
   assigns a driver in one transaction. Only this path confirms an order.
3. **cancel-order** (customer, owner only; anyone else gets 404). Unpaid: cancel the PaymentIntent.
   Paid and not picked up: refund in full. Then `cancel_order_tx` cancels the order and its delivery.
   Picked up or delivered, already cancelled, or payment failed: 409.
4. **notify-driver**. Called by a database trigger when a delivery is created. Checks a shared secret
   header, loads order number, item count, street and the driver's tokens from the database, sends
   an FCM push and deletes tokens that come back unregistered.

## Refund rules
| Situation | Result |
|---|---|
| Payment succeeds, amount or currency differs from the order | Refund, order `payment_failed` |
| Payment succeeds after the order was cancelled | Refund, order stays `cancelled` |
| Card declined (`payment_intent.payment_failed`) | Only logged; order stays `pending_payment`, the customer retries on the same PaymentIntent |
| Customer cancels a paid order before pickup | Full refund, order and delivery `cancelled` |

- Refund idempotency key is `refund-<order.id>`, used by both the webhook and cancel-order, so one
  order is refunded at most once.
- `charge.refunded` and other event types are recorded and ignored.

## Decision: webhook errors return 500
If processing throws (database or Stripe error), the function deletes the `stripe_events` row and
returns 500 so Stripe retries. Every step is idempotent (conditional updates, row lock, refund key),
so a retry is safe. Success, ignored and duplicate events return 200.

**Known gaps**
- If the function is killed after the event row is written and before it finishes (timeout, crash,
  restart), the row stays, the retry is answered as a duplicate, and a charged order can stay
  `pending_payment`. There is no reconciliation job.
- cancel-order refunds before calling `cancel_order_tx`. If a driver picks up in between, the refund
  has happened and the call returns 409.

## Two-step login
Password sign-in, then `mark_password_step()` records the time in `login_steps`, then a phone code
sign-in. `is_fully_signed_in()` is true only when the session has an OTP step (from the `amr` claim)
and the password step happened in the 10 minutes before it. Every read policy and the Edge Functions
require it. This is custom code standing in for phone MFA (aal2). Test users use the documented
test phone numbers 15550100001–15550100004.

## Driver assignment
`assign_driver` runs inside the paid transaction under an advisory lock. It picks the driver with the
fewest `assigned` + `picked_up` deliveries, ties broken at random. If there is no driver the order
stays `paid` without a delivery and nothing retries it. Drivers move a delivery only through
`advance_delivery` (assigned → picked_up → delivered).

## Out of scope
- Mobile app, iOS push, driver payouts, partial refunds.
- Self sign-up (accounts come from `scripts/seed-users.ts`), phone MFA (aal2).
- Routing or ETA service, location history (only the latest point is kept).
- Reconciliation of stuck webhooks and retrying driver assignment.
