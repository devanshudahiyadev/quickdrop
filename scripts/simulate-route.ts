// Demo helper: signs in as a test driver and moves them along a route, one point every 3 s, so the customer's
// Track Order screen can be shown without a phone. The driver needs a picked-up delivery (RLS only lets a
// driver write a position then): mark one picked up in the app first.
// Usage: deno task simulate:route [--once]
// Env: SUPABASE_URL, SUPABASE_ANON_KEY, DEMO_PASSWORD; optional DRIVER_EMAIL (default driver1) and DRIVER_OTP (default driver1's test code).
// Do not run it while a phone is also sharing as the same driver: both write the same row.
import { createClient } from "npm:@supabase/supabase-js@2";
import { DEMO_ROUTE, routePoints } from "./route.ts";

const INTERVAL_MS = 3_000;
const STEPS_PER_LEG = 6;

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) {
    console.error(`Missing env var ${name}`);
    Deno.exit(1);
  }
  return value;
}

const url = requireEnv("SUPABASE_URL");
const anonKey = requireEnv("SUPABASE_ANON_KEY");
const password = requireEnv("DEMO_PASSWORD");
const email = Deno.env.get("DRIVER_EMAIL") ?? "driver1@quickdrop.test";
const otpCode = Deno.env.get("DRIVER_OTP") ?? "345678";
const once = Deno.args.includes("--once");

const supabase = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: true } });

function fail(what: string, message: string): never {
  console.error(`${what} failed: ${message}`);
  Deno.exit(1);
}

// The same two steps as the app: password, then the phone code (only then is the session "fully signed in")
const signIn = await supabase.auth.signInWithPassword({ email, password });
if (signIn.error) fail("Password sign in", signIn.error.message);

const marked = await supabase.rpc("mark_password_step");
const phone = (marked.data as { phone: string }[] | null)?.[0]?.phone;
if (marked.error || !phone) fail("mark_password_step", marked.error?.message ?? "no profile for this user");

const sent = await supabase.auth.signInWithOtp({ phone, options: { shouldCreateUser: false } });
if (sent.error) fail("Sending the phone code", sent.error.message);

const verified = await supabase.auth.verifyOtp({ phone, token: otpCode, type: "sms" });
if (verified.error) fail("Phone code", verified.error.message);
const driverId = verified.data.user?.id;
if (!driverId) fail("Phone code", "no user in the session");

const pickedUp = await supabase.from("deliveries").select("id").eq("status", "picked_up").limit(1);
if (pickedUp.error) fail("Reading deliveries", pickedUp.error.message);
if ((pickedUp.data ?? []).length === 0) {
  console.error(`${email} has no picked-up delivery. Mark one picked up in the app first, then run this again.`);
  Deno.exit(1);
}

const points = routePoints(DEMO_ROUTE, STEPS_PER_LEG);
console.log(`Signed in as ${email}. Moving along ${points.length} points, one every ${INTERVAL_MS / 1000} s. Ctrl+C to stop.`);

let index = 0;
for (;;) {
  const point = points[index];
  const { error } = await supabase
    .from("driver_locations")
    .upsert({ driver_id: driverId, lat: point.lat, lng: point.lng, recorded_at: new Date().toISOString() }, { onConflict: "driver_id" });
  console.log(`[${index + 1}/${points.length}] ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)} ${error ? `FAILED: ${error.message}` : "ok"}`);
  index++;
  if (index === points.length) {
    if (once) break;
    index = 0;
  }
  await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
}
