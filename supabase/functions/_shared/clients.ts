// Admin client and payment client
import { createClient } from "npm:@supabase/supabase-js@2";
import Stripe from "npm:stripe@17.7.0";

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing env var ${name}`);
  return value;
}

// Service role bypasses RLS: use it only after the caller is verified.
export function getSupabaseAdmin() {
  return createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getStripe(): Stripe {
  return new Stripe(requireEnv("STRIPE_SECRET_KEY"), { httpClient: Stripe.createFetchHttpClient() });
}
