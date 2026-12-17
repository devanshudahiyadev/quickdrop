# QuickDrop — Architecture

Source of truth: `supabase/migrations/0001`–`0004`, `supabase/functions/`, `supabase/tests/`.

## Enums
| Enum | Values |
|---|---|
| `user_role` | customer, driver |
| `order_status` | pending_payment, paid, payment_failed, cancelled |
| `delivery_status` | assigned, picked_up, delivered, cancelled |

## Tables (RLS enabled on all, money in integer cents)
| Table | Key constraints |
|---|---|
| `profiles` | PK = `auth.users.id` (cascade); `phone` unique; role not null; optional address, lat, lng |
| `products` | `price_cents > 0`; `active` flag |
| `orders` | `number` identity from 1001, unique; `total_cents = subtotal + fee + tax`; `subtotal_cents > 0`; fee and tax ≥ 0; `stripe_payment_intent_id` unique; currency default `cad`; `paid_at`, `cancelled_at`, `stripe_refund_id` |
| `order_items` | PK (order, product); name and unit price snapshot; quantity 1–10; cascade on order delete |
| `deliveries` | `order_id` unique (one delivery per order); driver FK; index (`driver_id`, `status`) |
| `driver_locations` | PK = `driver_id` (latest point only); lat −90..90, lng −180..180 |
| `device_tokens` | PK = token; platform android or ios; cascade on user delete |
| `login_steps` | PK = `user_id`; `password_verified_at` |
| `stripe_events` | PK = Stripe event id (idempotency) |
| `private.settings` | key/value; schema `private` has no client access |

## RLS (all select policies also require `is_fully_signed_in()`)
| Who | Can read | Can write |
|---|---|---|
| customer | own profile, active products, own orders and their items, own order's delivery, the driver's location only while that delivery is `picked_up` | own device tokens |
| driver | own profile, active products, orders, order items and deliveries assigned to them | own location (only with a `picked_up` delivery), own device tokens; status only via `advance_delivery` |
| anon | nothing | nothing |
| service role | everything | all writes to orders, items, deliveries, products |
- No insert/update/delete policies on `orders`, `order_items`, `deliveries`, `products`.
- `login_steps` and `stripe_events`: all access revoked from anon and authenticated.
- Order items are readable only through an order the caller can read (`order items follow their order`).
- A trigger on `driver_locations` stamps `recorded_at` with the server time on every insert and update, so the customer's "Updated n s ago" does not depend on two phone clocks.
- `driver_has_order()` lets the order policy read deliveries without recursing into their policy.

## SQL functions (all security definer, `search_path` fixed)
| Function | Purpose | Execute |
|---|---|---|
| `is_fully_signed_in()` | OTP step in `amr` + password step ≤ 10 min before it | everyone (returns false for anon) |
| `my_role()` | caller's role | everyone |
| `driver_has_order(order)` | policy helper | everyone |
| `mark_password_step()` | upserts `login_steps`, returns phone and masked phone; needs a password session | authenticated |
| `driver_delivery_drops(delivery?)` | a driver's own deliveries: customer display name ("Maya R."), and drop-off lat/lng only while `assigned` or `picked_up`; cancelled excluded; read-only | authenticated (drivers) |
| `order_driver_name(order)` | the customer's own order's driver as "Sam T." (null when none); read-only | authenticated (customers) |
| `display_name(full_name)` | "Maya Rivera" → "Maya R."; pure helper | authenticated |
| `register_device_token(token, platform)` | a driver claims a push token for the caller; a token that belonged to another user (same phone) moves to the caller; one atomic upsert | authenticated (drivers) |
| `advance_delivery(id, to)` | assigned → picked_up → delivered, own delivery, row lock | authenticated (drivers) |
| `assign_driver(order)` | advisory lock, fewest active deliveries, random tie-break, inserts delivery | none (called inside `mark_paid_and_assign`) |
| `mark_paid_and_assign(order, pi, amount, currency)` | lock order; `noop`, `mismatch` or `paid` + delivery | service role |
| `cancel_order_tx(order, refund_id)` | cancels order and assigned delivery; `cancelled`, `noop` or `refused` | service role |

## Edge Functions
| Function | Auth | Request | Success | Errors |
|---|---|---|---|---|
| `create-payment-intent` | user JWT, customer, fully signed in | `{ items: [{ productId, quantity }] }` | `{ orderId, clientSecret, subtotalCents, deliveryFeeCents, taxCents, totalCents }` | 400 (items, quantity, product, address), 401, 403, 502 |
| `cancel-order` | same | `{ orderId }` | `{ status: 'cancelled', refundId? }` | 400, 401, 403, 404, 409, 502 |
| `stripe-webhook` | Stripe signature, no JWT | raw event | 200 (also for duplicates) | 400 bad signature, 500 retry |
| `notify-driver` | `x-webhook-secret` header, no JWT | `{ record: { id } }` | `{ sent, unregistered, error }` | 400, 401 |
- Errors always have the shape `{ error: { code, message } }`.
- `index.ts` files only do I/O; decisions are pure functions in `_shared`.

## Shared modules (Deno tests next to each)
| Module | Role |
|---|---|
| `pricing.ts` | `computeTotals`: validation, merge, cents, tax half-up |
| `webhook.ts` | `decideWebhookAction`: mark_paid, record_attempt_failed, refund_late_payment, refund_amount_mismatch, ignore |
| `cancel.ts` | `decideCancel`: cancel_intent, refund or reject (409) |
| `fcm.ts` | access token (RS256 JWT, cached 50 min), `sendPush`, `buildNewDeliveryMessage`, `classifyFcmResponse` |
| `http.ts` | `json`, `error`, CORS, `requireUser` (JWT → fully signed in → role) |
| `clients.ts` | service-role client and Stripe client, created on first use |

## Realtime and push trigger
- Publication `supabase_realtime`: `orders`, `deliveries`, `driver_locations` (RLS applies per user).
- `pg_net` extension; trigger `deliveries_notify_driver` (after insert) posts `{ record }` to `notify-driver`.
- URL and secret are read from `private.settings` keys `notify_driver_url` and `notify_webhook_secret`;
  nothing is hardcoded in migrations.
- If a setting is missing or the call fails, the trigger only raises a warning, so payment is never blocked.

## Tests
| Suite | Count | Covers |
|---|---|---|
| Deno `_shared/*.test.ts` | 47 | pricing, webhook decisions, cancel decisions, push message and response handling |
| pgTAP `rls.test.sql` | 31 | cross-user reads and writes, anon, password-only and stale OTP sessions |
| pgTAP `functions.test.sql` | 47 | every allowed and refused transition, idempotency, execute revokes |
| pgTAP `order_items.test.sql` | 9 | items follow their order: owner, other customer, own and other driver, anon, password-only |
| pgTAP `driver_deliveries.test.sql` | 14 | name shapes, position only while active, cancelled excluded, own vs other driver, customer, password-only, stale step and anon refused |
| pgTAP `register_device_token.test.sql` | 13 | new, repeated and taken-over tokens, other tokens untouched, customer, password-only and anon refused |
| pgTAP `order_tracking.test.sql` | 19 | driver name for the own order only, name shapes, refusals, server-set location time, a customer reads only their own driver's position |
| pgTAP `push.test.sql` | 11 | publication, trigger, queued request, private settings access |
- Run: `supabase db reset && supabase test db && deno test --allow-env supabase/functions/_shared`
