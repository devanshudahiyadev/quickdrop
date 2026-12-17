# QuickDrop

## Overview

QuickDrop is an order-and-delivery app. A customer orders and pays (Stripe test mode), a driver delivers,
and the customer follows the driver live on a map. One React Native app serves two roles:

- **Customer:** browses the shop, pays with the Stripe payment sheet, tracks the order live, can cancel for a refund.
- **Driver:** gets a push for each new delivery, picks it up, shares live location, navigates to the drop-off and
  marks it delivered.

**Android APK:** [GitHub Release v1.0.0](https://github.com/devanshudahiyadev/quickdrop/releases/tag/v1.0.0)
(install with `adb install -r app-release.apk`, or open the file on the phone).

## Tech stack

| Area | Technology |
| --- | --- |
| App | React Native CLI (no Expo), TypeScript (strict) |
| Navigation | React Navigation |
| Server state / client state | TanStack Query / Zustand |
| Maps | react-native-maps |
| Push | Firebase Messaging + Notifee (FCM HTTP v1 from the backend) |
| Location | @react-native-community/geolocation |
| Payments | Stripe PaymentSheet (`@stripe/stripe-react-native`), Stripe test mode |
| Backend | Supabase: Auth, Postgres with RLS, Realtime, Edge Functions (Deno / TypeScript) |
| Push trigger | `pg_net` trigger calls the `notify-driver` Edge Function |
| Native code | Own `BatteryModule` in Swift (iOS) and Kotlin (Android) |
| Testing | Jest (app), pgTAP (database), Deno tests (Edge Function logic) |

## Architecture

```mermaid
flowchart LR
  C[Customer app] -->|items| CPI[create-payment-intent]
  CPI -->|PaymentIntent, order pending_payment| S[Stripe]
  C -->|PaymentSheet| S
  S -->|event| WH[stripe-webhook<br/>signature check, idempotent]
  WH -->|mark_paid_and_assign: one transaction| DB[(Postgres + RLS)]
  DB -->|trigger, pg_net| ND[notify-driver]
  ND -->|FCM HTTP v1| D[Driver app]
  D -->|advance_delivery| DB
  D -->|location every ~5 s| DB
  DB -->|Realtime| T[Customer: Track Order]
```

Main flow:
1. The customer pays: the app asks `create-payment-intent` for a PaymentIntent. Prices come from the `products`
   table and totals are computed on the server in integer cents.
2. Stripe calls `stripe-webhook`. It verifies the signature, ignores events it has already seen (`stripe_events`),
   then marks the order paid and assigns a driver in one transaction.
3. A database trigger on the new delivery calls `notify-driver`, which sends an FCM push to the driver's devices.
4. The driver picks the delivery up and the app uploads its position about every 5 s.
5. Realtime delivers the position to the customer's Track Order screen.

Also:
- **Two-step sign-in:** email and password first, then a code sent to the account's phone. Policies require both steps.
- **RLS on every table.** Clients cannot insert, update or delete orders, order items, deliveries or products.
- **Security-definer functions** (`advance_delivery`, `mark_paid_and_assign`, `cancel_order_tx`, ...) are the only
  way statuses change. The client never decides money, roles or statuses.
- Details: [`docs/architecture.md`](docs/architecture.md).

## Features covered

- [x] Sign in with password, then phone code; role decides the tabs (customer or driver)
- [x] Shop with server-side prices, cart, checkout with Stripe PaymentSheet (incl. 3-D Secure)
- [x] Order list, order detail, cancel with automatic refund
- [x] Driver deliveries (Assigned, Done) and status changes: assigned, picked up, delivered
- [x] Push for new deliveries (Android and iOS), tap opens the delivery
- [x] Live location while a delivery is picked up, live tracking for the customer
- [x] Navigate to the drop-off in Google Maps or Apple Maps
- [x] Native battery module with a low-battery gate

Edge cases handled:
- [x] **Declined card and retry:** the order stays pending, "Payment didn't go through", Try Again reuses the same order
- [x] **Cancel with refund:** only before pickup; the refund is issued through Stripe
- [x] **Late or mismatched payments:** refunded automatically by the webhook
- [x] **Duplicate webhook or retried calls:** idempotent (event id primary key, conditional updates)
- [x] **Stale location:** Track Order shows "Last seen" after 60 s without an update instead of "Updated"
- [x] **Denied location permission:** the driver sees a "location blocked" state on Delivery Detail
- [x] **Low battery or Low Power Mode:** below 20% (or in Low Power Mode) starting a delivery asks Not Now / Start Anyway
- [x] **Push in foreground, background and killed states:** shown in-app, from the tray, or by cold start from the tap
- [x] **Dead push tokens:** removed when FCM reports them unregistered

## Project structure

```
app/                  React Native app
  src/features/       auth, shop, orders, driver, account (container + view per screen)
  src/api/            Supabase and Edge Function calls
  src/native/         Battery.ts (JS side of BatteryModule)
  src/navigation/     stacks, tabs, deep links
  android/ ios/       native projects (BatteryModule.kt / .swift)
supabase/
  migrations/         0001-0008: schema, RLS, functions, realtime, tracking
  functions/          create-payment-intent, cancel-order, stripe-webhook, notify-driver, _shared
  tests/              pgTAP suites
scripts/              seed-users, smoke, simulate-route
docs/                 architecture.md
```

## Setup

Prerequisites: Node, Xcode + CocoaPods (iOS), Android Studio (Android), Deno, Supabase CLI, a Stripe test account,
a Firebase project and a Google Maps key.

### Environment files
Copy each `.env.example` and fill it in. None of them is committed.
- `app/.env` (public keys only): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `STRIPE_PUBLISHABLE_KEY`, `GOOGLE_MAPS_API_KEY`
- `.env` and `supabase/functions/.env` (server side and scripts): see the root `.env.example`
  (service role key, Stripe secret and webhook secret, FCM service account, notify secret, demo password)

### Database and functions
```
supabase link --project-ref <your-ref>
supabase db push                                   # migrations 0001-0008
supabase secrets set STRIPE_SECRET_KEY=... STRIPE_WEBHOOK_SECRET=... NOTIFY_WEBHOOK_SECRET=...
supabase secrets set FCM_SERVICE_ACCOUNT_JSON="$(cat service-account.json)"
supabase functions deploy create-payment-intent
supabase functions deploy cancel-order
supabase functions deploy stripe-webhook --no-verify-jwt
supabase functions deploy notify-driver --no-verify-jwt
```
- In the Stripe dashboard add a webhook endpoint for the `stripe-webhook` URL (payment intent succeeded and failed events).
- Set `notify_driver_url` and `notify_webhook_secret` in `private.settings` so the delivery trigger can reach `notify-driver`.
- In Supabase Auth add the four test phone numbers and codes listed under Test accounts.

### Seed users
```
deno task seed:users            # add --allow-remote for a cloud project
```

### Run the app
```
cd app && npm install
cd ios && bundle exec pod install && cd ..       # iOS only
npm run ios        # or: npm run android   (Metro runs on port 8082)
```

### Firebase config files (push notifications)
Two files come from your Firebase project (app id `com.devanshu.quickdrop` on both platforms).
They are git-ignored and must never be committed:
- Android: `app/android/app/google-services.json`
- iOS: `app/ios/QuickDrop/GoogleService-Info.plist` (already referenced by the Xcode target; if you
  re-create the target, add the file to it)

### Release build (Android)
Signing details live in `~/.gradle/gradle.properties`, never in the repo: `QUICKDROP_STORE_FILE`,
`QUICKDROP_STORE_PASSWORD`, `QUICKDROP_KEY_ALIAS`, `QUICKDROP_KEY_PASSWORD`. Then
`cd app/android && ./gradlew assembleRelease`. Without them the release build is signed with the debug key and
Gradle prints a warning.

### Push notifications on Android
New-delivery pushes reach a driver's phone even when the app is closed. On some Android phones (Xiaomi,
Oppo, Samsung and others) the battery saver stops a closed app from receiving them. If a push does not
arrive after the app was killed, open Settings > Apps > QuickDrop > Battery and set it to **Unrestricted**.

### Live location and tracking
After Mark Picked Up the driver app shares its position so the customer can follow the delivery on Track Order.
Android shows an ongoing "Sharing your location" notification while it runs; it keeps going when the
phone is locked or another app is open. Choose **While using the app** on Android (sharing is started while
the app is open and then runs as a foreground service) or **Always** on iOS. Sharing stops when the driver's last picked-up delivery is delivered.

Things to know when testing:
- **Swiping the app away stops sharing.** The position is uploaded by the app's own code, which ends when the
  app is killed (Android keeps the notification's service, but nothing is left to send positions). Open the app
  again and sharing resumes by itself if a delivery is still picked up.
- **The route on the customer's map is a straight line** between the driver and the drop-off, not a road route.
- **Drivers get directions through the Navigate button** on Delivery Detail, which opens Google Maps (Android) or
  Apple Maps (iOS) to the drop-off. The map on that screen also shows the driver's own dot when location is allowed.
- Android emulator: set the driver's position with `adb emu geo fix <longitude> <latitude>` (for example
  `adb emu geo fix -79.3832 43.6525`). iOS Simulator: Features > Location.
- Demo without a phone: mark a delivery picked up as driver1, then run `deno task simulate:route` (needs
  `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `DEMO_PASSWORD` in the environment; `DRIVER_EMAIL` and `DRIVER_OTP`
  default to driver1). Do not run it while a phone is also sharing as the same driver.

## Trigger a test delivery

1. Sign in as a customer (for example Maya R.) and add items to the cart.
2. Check out and pay with `4242 4242 4242 4242`. The webhook marks the order paid and assigns the driver with the
   fewest active deliveries (Sam T. or Priya N.).
3. That driver's phone gets a "New delivery" push. Sign in as the assigned driver (on a second device or after
   signing out), open the delivery and tap **Mark Picked Up**.
4. As the customer, open the order: Track Order shows the driver's position. Without a second phone, use the
   `simulate:route` demo or set a fixed position (see Live location and tracking).
5. As the driver, mark the delivery delivered.

Quick backend-only check: `deno task smoke` signs in as customer1, pays and checks that the webhook created the delivery.

## Test accounts

Four fixed users exist on the cloud project (created by `scripts/seed-users.ts`). Signing in is two steps:
email and password, then a 6-digit code sent to the account's phone. These are Supabase test phone
numbers, so no SMS is sent and each phone has a fixed code.

| Name | Role | Email | Phone | Code |
| --- | --- | --- | --- | --- |
| Maya R. | customer | customer1@quickdrop.test | +1 555 010 0001 | 123456 |
| Liam C. | customer | customer2@quickdrop.test | +1 555 010 0002 | 234567 |
| Sam T. | driver | driver1@quickdrop.test | +1 555 010 0003 | 345678 |
| Priya N. | driver | driver2@quickdrop.test | +1 555 010 0004 | 456789 |

Password for all four: sent separately.

The code must be entered within 10 minutes of the password step, otherwise sign in starts again.

## Test payment cards

Payments run in Stripe test mode, so no real money moves. In the Stripe payment sheet use any future
expiry date (e.g. 12/34), any 3-digit CVC and any postal code.

| Card number | Result |
| --- | --- |
| `4242 4242 4242 4242` | Succeeds. The order is confirmed by the webhook and Order Detail opens. |
| `4000 0000 0000 0002` | Declined. The app shows "Payment didn't go through"; Try Again reopens the sheet on the same order. |
| `4000 0025 0000 3155` | Asks for 3-D Secure. Complete the test authentication, then the app returns via `quickdrop://stripe-redirect`. |

## Tests

| Suite | Command | Covers |
| --- | --- | --- |
| Jest (app) | `cd app && npm test` | screens' logic, helpers, push and location handling |
| Types and lint | `cd app && npm run typecheck && npm run lint` | strict TypeScript, ESLint |
| pgTAP | `supabase db reset && supabase test db` | RLS for every role, security-definer functions, triggers |
| Deno | `deno test --allow-env supabase/functions/_shared` | pricing, webhook, cancel and push decisions |

Payment logic tests (Deno, `_shared/pricing`, `webhook`, `cancel`):
- totals in integer cents, tax rounded half-up, quantity limits, unknown or inactive products rejected
- a successful payment marks the order paid; duplicate events change nothing
- a declined attempt keeps the order pending, and a later success on the same order marks it paid (no refund)
- a payment that arrives after cancellation, or with a different amount, is refunded
- cancel is refused once the delivery has been picked up

## Decisions and trade-offs

- The server owns money and statuses: prices from `products`, totals in cents in Edge Functions, status changes only
  through security-definer functions.
- Decisions in Edge Functions are pure functions in `_shared` with their own tests; `index.ts` only does I/O.
- A failed push never blocks payment: the notification trigger only warns when it cannot reach `notify-driver`.

## Known limitations / not finished

- The route on Track Order is a straight line. A road route would call the Google Routes API from an Edge
  Function (so the key stays on the server) and draw the returned path with a `Polyline`.
- Swiping the app away stops location sharing until the app is opened again.
- The iOS Simulator reports battery as unknown (-1), so no low-battery banner appears there; test on a device.
  The iOS battery behaviour was build-verified only.
- On some Android phones the battery saver blocks pushes to a closed app (set the app to Unrestricted).
- Closing Checkout without paying leaves a `pending_payment` order behind (each time Checkout opens it
  creates one). Orders hides pending ones older than 30 minutes. A follow-up could call `cancel-order` on Close.
- The driver's Done tab shows only today's deliveries and has no count badge or pull-to-refresh.
- The driver's sharing banner has no "Waiting for GPS" state before the first fix.
- iOS has no release build or distribution in v1.0.0; only the Android APK is published.

## AI usage

Built with Claude Code assistance, working to the project rules in `CLAUDE.md`: small conventional commits,
every change reviewed and tested by the author.
