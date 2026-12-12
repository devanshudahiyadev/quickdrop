---
name: supabase-edge
description: Use for any change in supabase/: migrations, RLS policies, SQL functions,
  Edge Functions, seed data, database tests.
---

## Step 1 — Branch and plan
Branch feat/db-<topic> or feat/fn-<name>. Post a plan: tables/policies/functions touched,
who can read/write after the change, and the tests you will add. Wait for my OK.

## Migrations
- New file per change: supabase/migrations/NNNN_<topic>.sql. Never edit an applied migration.
- Every new table: enable row level security in the same migration, then explicit policies.
  No policy = no access. Write policies per role, using auth.uid() and is_fully_signed_in().
- SECURITY DEFINER functions: set search_path = public, check identity and role first,
  lock the row (FOR UPDATE) before a state change, revoke execute from anon.
- Money columns are integer cents with CHECK constraints.

## Edge Functions
- index.ts only does I/O: parse request, requireUser(), call _shared pure logic, talk to
  Stripe/DB, return json(). Business decisions live in _shared/*.ts as pure functions.
- Use the service-role client only after the caller is verified, and only for the rows that
  caller is allowed to affect.
- Stripe: npm:stripe, an idempotency key on every create/refund, amounts from the DB.
- Webhooks: read the raw body with req.text(), verify with constructEventAsync +
  createSubtleCryptoProvider, record the event id first, make every update conditional.
- Never log secrets, card data or full JWTs.

## Tests (required before commit)
- Deno tests for each _shared function: happy path, every rejection, idempotency.
- pgTAP: for each policy, one test that the owner can and one that another user can't.
- Run: supabase db reset && supabase test db && deno test supabase/functions/_shared

## Finish
Update docs/PLAN.md if access or money flow changed. Explain each file. Commit; ask before pushing.
