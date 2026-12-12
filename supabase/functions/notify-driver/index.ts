// Notify driver handler
import { getSupabaseAdmin } from "../_shared/clients.ts";
import { buildNewDeliveryMessage, sendPush } from "../_shared/fcm.ts";
import { error, json } from "../_shared/http.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function secretMatches(given: string | null, expected: string): boolean {
  if (given === null) return false;
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return error(405, "method_not_allowed", "Use POST");

  const expected = Deno.env.get("NOTIFY_WEBHOOK_SECRET");
  if (!expected) {
    console.error("NOTIFY_WEBHOOK_SECRET is not set");
    return error(500, "internal", "Webhook is not configured");
  }
  if (!secretMatches(req.headers.get("x-webhook-secret"), expected)) return error(401, "unauthorized", "Invalid webhook secret");

  try {
    const payload = await req.json() as { record?: { id?: unknown } };
    const deliveryId = payload.record?.id;
    if (typeof deliveryId !== "string" || !UUID.test(deliveryId)) return error(400, "invalid_payload", "record.id must be a UUID");

    // Trust only the id from the payload; everything else comes from the database.
    const admin = getSupabaseAdmin();
    const { data: delivery } = await admin.from("deliveries").select("id, order_id, driver_id").eq("id", deliveryId).maybeSingle();
    if (!delivery) return json({ sent: 0, unregistered: 0, error: 0, note: "delivery not found" });
    const { order_id, driver_id } = delivery as { id: string; order_id: string; driver_id: string };

    const [orderRes, itemsRes, tokensRes] = await Promise.all([
      admin.from("orders").select("number, delivery_address").eq("id", order_id).single(),
      admin.from("order_items").select("quantity").eq("order_id", order_id),
      admin.from("device_tokens").select("token").eq("user_id", driver_id),
    ]);
    if (orderRes.error || itemsRes.error || tokensRes.error) throw new Error("could not load the delivery details");
    const order = orderRes.data as { number: number; delivery_address: string };
    const itemCount = (itemsRes.data as { quantity: number }[]).reduce((sum, i) => sum + i.quantity, 0);
    const tokens = (tokensRes.data as { token: string }[]).map((t) => t.token);

    const message = buildNewDeliveryMessage({
      orderNumber: order.number, itemCount, address: order.delivery_address, deliveryId,
    });
    const results = await Promise.all(tokens.map(async (token) => ({ token, result: await sendPush(token, message) })));

    const dead = results.filter((r) => r.result === "unregistered").map((r) => r.token);
    if (dead.length > 0) await admin.from("device_tokens").delete().in("token", dead);

    const count = (kind: string) => results.filter((r) => r.result === kind).length;
    console.log("notify-driver", deliveryId, `tokens=${tokens.length}`, `sent=${count("sent")}`, `unregistered=${dead.length}`);
    return json({ sent: count("sent"), unregistered: dead.length, error: count("error") });
  } catch (e) {
    console.error("notify-driver failed", e instanceof Error ? e.message : "unknown");
    return error(500, "internal", "Could not send the notification");
  }
});
