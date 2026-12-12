// json(), error(), cors, requireUser()
import { createClient } from "npm:@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function error(status: number, code: string, message: string): Response {
  return json({ error: { code, message } }, status);
}

interface ProfileRow {
  role: "customer" | "driver";
  address: string | null;
}

// JWT -> user -> fully signed in (password + phone code) -> role. Throws HttpError.
export async function requireUser(req: Request, role: ProfileRow["role"]): Promise<{ userId: string; address: string | null }> {
  const authorization = req.headers.get("Authorization");
  if (!authorization) throw new HttpError(401, "unauthorized", "Missing Authorization header");

  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) throw new HttpError(401, "unauthorized", "Invalid or expired session");

  const { data: signedIn, error: rpcError } = await client.rpc("is_fully_signed_in");
  if (rpcError) throw new HttpError(500, "internal", "Could not check the session");
  if (signedIn !== true) throw new HttpError(403, "not_fully_signed_in", "Finish the phone verification step");

  const { data: profile, error: profileError } = await client
    .from("profiles").select("role, address").eq("id", userData.user.id).maybeSingle();
  if (profileError) throw new HttpError(500, "internal", "Could not load the profile");
  const row = profile as ProfileRow | null;
  if (!row || row.role !== role) throw new HttpError(403, "forbidden", `This action is for ${role}s only`);

  return { userId: userData.user.id, address: row.address };
}
