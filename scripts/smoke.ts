// Smoke test: customer1 signs in (password + phone code), pays for a cart, and the webhook turns it into a paid order with a delivery.
// Usage: deno task smoke   (env: SUPABASE_URL, SUPABASE_ANON_KEY, DEMO_PASSWORD, STRIPE_SECRET_KEY; optional SMOKE_OTP, SMOKE_EMAIL)
import { createClient } from "npm:@supabase/supabase-js@2";

const POLL_TIMEOUT_MS = 20_000;
const POLL_EVERY_MS = 1_000;

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) {
    console.error(`Missing env var ${name}`);
    Deno.exit(1);
  }
  return value;
}

const stripeKey = requireEnv("STRIPE_SECRET_KEY");
if (!stripeKey.startsWith("sk_test_")) {
  console.error("Refusing to run: STRIPE_SECRET_KEY must be a test key (sk_test_...)");
  Deno.exit(1);
}
const url = requireEnv("SUPABASE_URL");
const anonKey = requireEnv("SUPABASE_ANON_KEY");
const password = requireEnv("DEMO_PASSWORD");
const email = Deno.env.get("SMOKE_EMAIL") ?? "customer1@quickdrop.test";
const otpCode = Deno.env.get("SMOKE_OTP") ?? "123456";

const supabase = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

let stepNumber = 0;
const startedAt = performance.now();

async function step<T>(name: string, hint: string, run: () => Promise<T>): Promise<T> {
  const n = ++stepNumber;
  const t0 = performance.now();
  try {
    const result = await run();
    console.log(`[${n}] ${name} ... ok (${Math.round(performance.now() - t0)} ms)`);
    return result;
  } catch (e) {
    console.log(`[${n}] ${name} ... FAILED (${Math.round(performance.now() - t0)} ms)`);
    console.error(`    ${e instanceof Error ? e.message : String(e)}`);
    console.error(`    Hint: ${hint}`);
    Deno.exit(1);
  }
}

function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  if (result.data === null) throw new Error("empty response");
  return result.data;
}

// Method names only (never the token itself), to diagnose how the phone-code session is labelled.
function amrMethods(accessToken: string): string[] {
  const payload = JSON.parse(atob(accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  return (payload.amr ?? []).map((a: { method?: string }) => a.method ?? "?");
}

async function stripePost(path: string, form: Record<string, string>): Promise<Record<string, unknown>> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${stripeKey}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form),
  });
  return await res.json();
}

await step("sign in customer1 with password", "no seed? run `deno task seed:users --allow-remote` first (Invalid login credentials = user missing or wrong DEMO_PASSWORD)", async () => {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
});

const phone = await step("rpc mark_password_step", "migrations missing? run `supabase db push --remote`", async () => {
  const rows = must(await supabase.rpc("mark_password_step")) as { phone: string; masked: string }[];
  if (rows.length === 0) throw new Error("no profile row for this user");
  console.log(`    phone ${rows[0].masked}`);
  return rows[0].phone;
});

await step("signInWithOtp (shouldCreateUser false)", "phone provider: enable Phone under Authentication > Sign In / Providers, with the four test numbers", async () => {
  const { error } = await supabase.auth.signInWithOtp({ phone, options: { shouldCreateUser: false } });
  if (error) throw new Error(error.message);
});

await step("verifyOtp with the test code", "phone provider: this number must be listed under Test Phone Numbers with the same code (digits only, no +), and it must not have expired", async () => {
  const { error } = await supabase.auth.verifyOtp({ phone, token: otpCode, type: "sms" });
  if (error) throw new Error(error.message);
});

await step("is_fully_signed_in is true", "the OTP session must carry an `otp` amr entry and a password step in the last 10 minutes", async () => {
  const signedIn = must(await supabase.rpc("is_fully_signed_in"));
  if (signedIn !== true) {
    const token = (await supabase.auth.getSession()).data.session?.access_token ?? "";
    throw new Error(`false (session amr methods: ${token ? amrMethods(token).join(", ") : "none"})`);
  }
});

const order = await step("create-payment-intent for 2 products", "missing seed: no products? the cloud database needs the six products from supabase/seed.sql", async () => {
  const products = must(await supabase.from("products").select("id, name, price_cents").eq("active", true).order("price_cents").limit(2));
  if (products.length < 2) throw new Error(`only ${products.length} active products visible`);
  const { data: session } = await supabase.auth.getSession();
  const res = await fetch(`${url}/functions/v1/create-payment-intent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${session.session?.access_token}` },
    body: JSON.stringify({ items: [{ productId: products[0].id, quantity: 1 }, { productId: products[1].id, quantity: 2 }] }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${body.error?.code ?? ""} ${body.error?.message ?? ""}`.trim());
  console.log(`    items: ${products[0].name} x1, ${products[1].name} x2; total ${body.totalCents} cents`);
  return { orderId: body.orderId as string, paymentIntentId: String(body.clientSecret).split("_secret_")[0] };
});

await step("confirm the PaymentIntent with pm_card_visa", "STRIPE_SECRET_KEY must belong to the same Stripe account the cloud function uses", async () => {
  const intent = await stripePost(`payment_intents/${order.paymentIntentId}/confirm`, {
    payment_method: "pm_card_visa",
    return_url: "https://example.com",
  });
  if (intent.status !== "succeeded") {
    const message = (intent.error as { message?: string } | undefined)?.message;
    throw new Error(`Stripe status ${String(intent.status)}${message ? `: ${message}` : ""}`);
  }
});

await step("order paid and delivery created (poll up to 20 s)", "webhook not reaching: check the Stripe Dashboard endpoint attempts, the endpoint URL and that STRIPE_WEBHOOK_SECRET on the cloud is that endpoint's signing secret. Order paid but no delivery means no driver profile (run the seed)", async () => {
  const pollStart = performance.now();
  let lastStatus = "unknown";
  while (performance.now() - pollStart < POLL_TIMEOUT_MS) {
    const { data: o, error: orderError } = await supabase.from("orders").select("status").eq("id", order.orderId).maybeSingle();
    if (orderError) throw new Error(orderError.message);
    lastStatus = o?.status ?? "not visible";
    if (o?.status === "paid") {
      const { data: deliveries } = await supabase.from("deliveries").select("id, driver_id, status").eq("order_id", order.orderId);
      if (deliveries && deliveries.length > 0) {
        const seconds = ((performance.now() - pollStart) / 1000).toFixed(1);
        console.log(`    paid after ${seconds} s; driver assigned (id ${String(deliveries[0].driver_id).slice(0, 8)}), delivery ${deliveries[0].status}`);
        return;
      }
    }
    await new Promise((r) => setTimeout(r, POLL_EVERY_MS));
  }
  throw new Error(`still "${lastStatus}" after ${POLL_TIMEOUT_MS / 1000} s`);
});

console.log(`\nAll ${stepNumber} steps passed in ${((performance.now() - startedAt) / 1000).toFixed(1)} s`);
