// Creates 2 customers and 2 drivers via the auth admin API, then their profiles.
// Usage: deno task seed:users [--sync-password] [--allow-remote]
import { createClient } from "npm:@supabase/supabase-js@2";

type Role = "customer" | "driver";
interface SeedUser {
  email: string;
  phone: string; // E.164
  role: Role;
  fullName: string;
  address: string;
  lat: number;
  lng: number;
}

const USERS: SeedUser[] = [
  { email: "customer1@quickdrop.test", phone: "+15550100001", role: "customer", fullName: "Maya R.",
    address: "88 Queen St W, Toronto, ON M5H 2N2", lat: 43.6525, lng: -79.3832 },
  { email: "customer2@quickdrop.test", phone: "+15550100002", role: "customer", fullName: "Liam C.",
    address: "320 Bay St, Toronto, ON M5H 4A6", lat: 43.6502, lng: -79.3797 },
  { email: "driver1@quickdrop.test", phone: "+15550100003", role: "driver", fullName: "Sam T.",
    address: "100 King St W, Toronto, ON M5X 1A9", lat: 43.6487, lng: -79.3817 },
  { email: "driver2@quickdrop.test", phone: "+15550100004", role: "driver", fullName: "Priya N.",
    address: "255 Bremner Blvd, Toronto, ON M5V 3M9", lat: 43.6426, lng: -79.3871 },
];

const LOCAL_HOSTS = ["127.0.0.1", "localhost"];

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) {
    console.error(`Missing env var ${name}`);
    Deno.exit(1);
  }
  return value;
}

const syncPassword = Deno.args.includes("--sync-password");
const allowRemote = Deno.args.includes("--allow-remote");

const url = requireEnv("SUPABASE_URL");
const serviceKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
const anonKey = requireEnv("SUPABASE_ANON_KEY");
const password = requireEnv("DEMO_PASSWORD");

if (!LOCAL_HOSTS.includes(new URL(url).hostname) && !allowRemote) {
  console.error(`Refusing to seed ${new URL(url).hostname}: not a local URL. Pass --allow-remote to override.`);
  Deno.exit(1);
}

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, serviceKey, clientOptions);

const digits = (phone: string) => phone.replace(/\D/g, "");

async function findAuthUser(email: string) {
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
}

async function upsertAuthUser(u: SeedUser): Promise<{ id: string; action: string }> {
  const existing = await findAuthUser(u.email);
  if (!existing) {
    const { data, error } = await admin.auth.admin.createUser({
      email: u.email, password, phone: u.phone, email_confirm: true, phone_confirm: true,
    });
    if (error) throw error;
    return { id: data.user.id, action: "created" };
  }
  const inSync = existing.email_confirmed_at && existing.phone_confirmed_at &&
    digits(existing.phone ?? "") === digits(u.phone);
  if (inSync && !syncPassword) return { id: existing.id, action: "unchanged" };
  const { error } = await admin.auth.admin.updateUserById(existing.id, {
    phone: u.phone, email_confirm: true, phone_confirm: true, ...(syncPassword ? { password } : {}),
  });
  if (error) throw error;
  return { id: existing.id, action: "updated" };
}

async function upsertProfile(id: string, u: SeedUser): Promise<string> {
  const row = { id, role: u.role, full_name: u.fullName, phone: u.phone, address: u.address, lat: u.lat, lng: u.lng };
  const { data: current, error: readError } = await admin.from("profiles").select("*").eq("id", id).maybeSingle();
  if (readError) throw readError;
  if (current && (Object.keys(row) as (keyof typeof row)[]).every((k) => current[k] === row[k])) return "unchanged";
  const { error } = await admin.from("profiles").upsert(row, { onConflict: "id" });
  if (error) throw error;
  return current ? "updated" : "created";
}

const ids: Record<string, string> = {};
for (const u of USERS) {
  const auth = await upsertAuthUser(u);
  const profile = await upsertProfile(auth.id, u);
  ids[u.email] = auth.id;
  console.log(`${u.email.padEnd(26)} ${u.role.padEnd(9)} ${auth.id}  auth:${auth.action} profile:${profile}`);
}

// Check: customer1 can sign in with the demo password (anon key, like the app).
const anon = createClient(url, anonKey, clientOptions);
const { data: session, error: signInError } = await anon.auth.signInWithPassword({ email: USERS[0].email, password });
if (signInError || session.user?.id !== ids[USERS[0].email]) {
  console.error(`Sign-in check failed for ${USERS[0].email}: ${signInError?.message ?? "wrong user id"}` +
    (syncPassword ? "" : " (existing password may differ; re-run with --sync-password)"));
  Deno.exit(1);
}
console.log(`Sign-in check ok: ${USERS[0].email}`);
