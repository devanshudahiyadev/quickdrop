---
name: rn-feature
description: Use when building or changing a React Native screen, feature or component in app/.
  Branch first, confirm the design, container/presentational feature folders.
---

## Step 1 — Branch
Create feat/<feature-name> from an up-to-date main. If there are uncommitted changes, stop and ask.

## Step 2 — Design
Ask me: "What is the Design/UX URL or screenshot for this feature?" Wait for the answer.
If none, use the QuickDrop design system rules below.

## Step 3 — Theme check
Compare the design against src/theme/theme.ts. If it needs a token that doesn't exist or a
different value, list the exact token changes and ASK me before editing theme.ts.
Never hardcode a value that should be a token.

## Step 4 — Plan
Post: files to create/change, the hook's return shape, the View's props, which Supabase
queries / RPCs / Edge Functions / Realtime channels it uses. Wait for my OK.

## Structure rules
### Container / Presentational + custom hook
- <Feature>Screen.tsx = container: navigation, route params, calls the hook, passes plain
  props + callbacks to the View. No styles, no JSX beyond rendering <Feature>View.
- hooks/use<Feature>.ts = data and state: TanStack Query, Realtime subscription, Zustand
  selectors, local useState, derived values, handlers. Returns one typed object. No JSX.
- <Feature>View.tsx = pure UI. Props in, callbacks out. No API calls, no navigation, no store.
- <Feature>.styles.ts = StyleSheet using theme tokens only.
### Feature folder
src/features/<area>/<Feature>/{<Feature>Screen.tsx, <Feature>View.tsx, <Feature>.styles.ts,
  hooks/use<Feature>.ts, components/<Sub>/<Sub>.tsx + .styles.ts}
- A component used by 2+ features moves to src/components/; a hook to src/hooks/.
### utils
- src/utils/helper.ts = pure helpers (money, displayStatus, etaMinutes); src/utils/constant.ts =
  constants. Never declare helpers or constants inside screens, views or components.
### Data access
- Read API data with optional chaining and defaults: const orders = data ?? [];
- No custom "isValid..." checkers for response shapes. Validation that matters lives on the
  server (RLS, constraints, Edge Functions).
- Never compute a price, total or status on the client for anything sent to the server.
### Realtime
- Subscribe in the feature hook, unsubscribe on unmount. On an event, invalidate the query
  (don't hand-merge rows). Refetch on reconnect and on app foreground.
### State, re-renders, performance
- No prop drilling past one level. Cart in Zustand (select single fields). Server state in
  TanStack Query.
- useCallback / React.memo / useMemo only when they feed a FlatList or a memoised child.
### Design system
- QuickDrop design system: https://claude.ai/artifact/5B9zFr19QmoKjbisjKa3JL
  Screens: https://claude.ai/artifact/4A7v4jWtrRj5Pu15ZgrtYy
- Tokens from useTheme(). No hex values or magic numbers in styles.
- Every touchable: accessibilityRole, label where text isn't enough, state, 44 pt hit area.
- Money buttons show the server's amount and use loading to block double taps.
- Dark mode must work.

## Step N — Finish
1. npm run typecheck and npm test in app/ pass.
2. Self-review the diff against every rule above; list any you broke.
3. Explain each new file in 2-3 sentences.
4. Commit with a conventional message; ask before pushing.
