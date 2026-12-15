# QuickDrop app
For any feature or UI work, use the rn-feature skill. For Swift/Kotlin, use native-module.

## Stack
React Native CLI (no Expo), TypeScript strict, React Navigation, TanStack Query, Zustand,
@supabase/supabase-js, @stripe/stripe-react-native, react-native-maps,
@react-native-firebase/messaging, @notifee/react-native, @react-native-community/geolocation,
react-native-config, own BatteryModule (Swift + Kotlin).
- `@/` imports map to `src/*` (tsconfig paths and babel module-resolver).
- Public keys only, from `.env` via react-native-config (names in `.env.example`).
  Never put a secret in the app.
- `google-services.json` and `GoogleService-Info.plist` are git-ignored.

## Commands
- npm start | npm run ios | npm run android  (Metro runs on port 8082)
- npm run typecheck | npm test
- after adding a native library: cd ios && bundle exec pod install
