// getAccessToken(), sendPush(token, message), buildNewDeliveryMessage()
import { importPKCS8, SignJWT } from "npm:jose@5";

const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const TOKEN_CACHE_MS = 50 * 60 * 1000;

export type PushResult = "sent" | "unregistered" | "error";

export interface PushMessage {
  notification: { title: string; body: string };
  data: Record<string, string>;
  android: { priority: "HIGH" | "NORMAL"; notification: { channel_id: string } };
}

interface ServiceAccount {
  client_email: string;
  private_key: string;
  token_uri: string;
  project_id: string;
}

// "88 Queen St W, Toronto, ON" -> "88 Queen St W"
export function streetOf(address: string): string {
  const street = address.split(",")[0].trim();
  return street === "" ? address.trim() : street;
}

export function buildNewDeliveryMessage(
  input: { orderNumber: number | string; itemCount: number; address: string; deliveryId: string },
): PushMessage {
  const noun = input.itemCount === 1 ? "item" : "items";
  return {
    notification: {
      title: `New delivery · QD-${input.orderNumber}`,
      body: `${input.itemCount} ${noun} to ${streetOf(input.address)}. Tap to open.`,
    },
    data: { type: "new_delivery", deliveryId: input.deliveryId },
    android: { priority: "HIGH", notification: { channel_id: "deliveries" } },
  };
}

// Only a dead token is "unregistered"; every other failure is a plain error and keeps the token.
export function classifyFcmResponse(status: number, bodyText: string): PushResult {
  if (status >= 200 && status < 300) return "sent";
  let errorCode: string | undefined;
  try {
    const details = (JSON.parse(bodyText) as { error?: { details?: { errorCode?: string }[] } }).error?.details;
    errorCode = details?.find((d) => typeof d.errorCode === "string")?.errorCode;
  } catch {
    // not JSON
  }
  return status === 404 || errorCode === "UNREGISTERED" ? "unregistered" : "error";
}

function loadServiceAccount(): ServiceAccount {
  const raw = Deno.env.get("FCM_SERVICE_ACCOUNT_JSON");
  if (!raw) throw new Error("Missing env var FCM_SERVICE_ACCOUNT_JSON");
  const sa = JSON.parse(raw) as Partial<ServiceAccount>;
  if (!sa.client_email || !sa.private_key || !sa.token_uri || !sa.project_id) {
    throw new Error("FCM_SERVICE_ACCOUNT_JSON is missing client_email, private_key, token_uri or project_id");
  }
  return sa as ServiceAccount;
}

let cached: { token: string; expiresAt: number } | null = null;

export async function getAccessToken(): Promise<string> {
  if (cached && Date.now() < cached.expiresAt) return cached.token;
  const sa = loadServiceAccount();
  const key = await importPKCS8(sa.private_key, "RS256");
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email)
    .setAudience(sa.token_uri)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(key);
  const res = await fetch(sa.token_uri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!res.ok) throw new Error(`token exchange failed (${res.status})`);
  const { access_token } = await res.json() as { access_token?: unknown };
  if (typeof access_token !== "string") throw new Error("token exchange returned no access_token");
  cached = { token: access_token, expiresAt: Date.now() + TOKEN_CACHE_MS };
  return access_token;
}

export async function sendPush(token: string, message: PushMessage): Promise<PushResult> {
  try {
    const accessToken = await getAccessToken();
    const { project_id } = loadServiceAccount();
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: { token, ...message } }),
    });
    const text = await res.text();
    if (res.status === 401) cached = null; // expired or revoked: fetch a fresh one next time
    const result = classifyFcmResponse(res.status, text);
    if (result === "error") console.error("fcm send failed", res.status);
    return result;
  } catch (e) {
    console.error("fcm send error", e instanceof Error ? e.message : "unknown"); // never the token or the key
    return "error";
  }
}
