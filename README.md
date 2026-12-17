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

- Closing Checkout without paying leaves a `pending_payment` order behind (each time Checkout opens it
  creates one). Orders hides pending ones older than 30 minutes. A follow-up could call `cancel-order` on Close.

## AI usage

