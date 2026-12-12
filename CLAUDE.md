# QuickDrop
Order-and-delivery app. Customer orders and pays (Stripe test mode); a driver delivers;
the customer tracks the driver live. One React Native CLI app, two roles, Supabase backend.
The only product name allowed anywhere is QuickDrop.

## Stack
- supabase/  Postgres migrations (SQL), RLS, SQL functions, Edge Functions (TypeScript, Deno,
             npm:stripe), pgTAP tests, Deno tests for _shared logic
- app/       React Native CLI (no Expo), TypeScript, React Navigation, TanStack Query, Zustand,
             @supabase/supabase-js, @stripe/stripe-react-native, react-native-maps,
             @react-native-firebase/messaging, @notifee/react-native,
             @react-native-community/geolocation, own BatteryModule (Swift + Kotlin)

## Security rules (never break)
- The client never decides money, roles or statuses. Prices come from the products table,
  totals are computed in Edge Functions in integer cents.
- Every table has RLS enabled. Clients get no INSERT/UPDATE/DELETE on orders, order_items,
  deliveries, products. Status changes only via advance_delivery() or Edge Functions.
- Secrets (Stripe secret, webhook secret, service role key, FCM key) only in Supabase
  secrets. The app only has the Supabase URL, anon key, Stripe publishable key, Maps key.
- Verify the caller in every Edge Function (JWT -> user -> role). Webhooks verify signatures.
- Every write that can be retried is idempotent (Stripe idempotency keys, stripe_events PK,
  conditional UPDATE ... WHERE status = ...).

## Always
- TypeScript strict, no any. Errors as { error: { code, message } }.
- Money: integer cents, currency 'cad'. Format only in the UI (utils/helper.ts money()).
- Don't add features, libraries or abstractions the task didn't ask for. Ask first.
- Small conventional commits. After writing code, explain each file briefly.

## Commands
- supabase start | supabase db reset | supabase test db | supabase functions serve
- deno test --allow-env supabase/functions/_shared
- app: npm start | npm run ios | npm run android | npm test | npm run typecheck
       after adding a native library: cd ios && bundle exec pod install

## Skills
- UI/feature work in app/: use the rn-feature skill.
- Migrations, RLS, SQL functions, Edge Functions: use the supabase-edge skill.
- Swift/Kotlin native code: use the native-module skill.
