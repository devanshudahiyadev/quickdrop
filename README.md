## Setup

### Firebase config files (push notifications)
Two files come from your Firebase project (app id `com.devanshu.quickdrop` on both platforms).
They are git-ignored and must never be committed:
- Android: `app/android/app/google-services.json`
- iOS: `app/ios/QuickDrop/GoogleService-Info.plist` (already referenced by the Xcode target; if you
  re-create the target, add the file to it)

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

Password for all four: `DEMO_PASSWORD_TO_FILL_IN`

The code must be entered within 10 minutes of the password step, otherwise sign in starts again.

## Test payment cards

Payments run in Stripe test mode, so no real money moves. In the Stripe payment sheet use any future
expiry date (e.g. 12/34), any 3-digit CVC and any postal code.

| Card number | Result |
| --- | --- |
| `4242 4242 4242 4242` | Succeeds. The order is confirmed by the webhook and Order Detail opens. |
| `4000 0000 0000 0002` | Declined. The app shows "Payment didn't go through"; Try Again reopens the sheet on the same order. |
| `4000 0025 0000 3155` | Asks for 3-D Secure. Complete the test authentication, then the app returns via `quickdrop://stripe-redirect`. |

## Trigger a test delivery

## Architecture

## Decisions and trade-offs

## What is not finished

- A road route on the customer's Track Order instead of the straight line: call the Google Routes API from an Edge
  Function (so the key stays on the server) and draw the returned path with a `Polyline`.
- Closing Checkout without paying leaves a `pending_payment` order behind (each time Checkout opens it
  creates one). Orders hides pending ones older than 30 minutes. A follow-up could call `cancel-order` on Close.

## AI usage

