// Tests for fcm.ts (pure parts)
import { assertEquals } from "jsr:@std/assert@1";
import { buildNewDeliveryMessage, classifyFcmResponse, streetOf } from "./fcm.ts";

const input = { orderNumber: 1019, itemCount: 3, address: "88 Queen St W, Toronto, ON M5H 2N2", deliveryId: "dl-1" };

Deno.test("title carries the order number", () => {
  assertEquals(buildNewDeliveryMessage(input).notification.title, "New delivery · QD-1019");
});

Deno.test("body has the item count and only the street", () => {
  assertEquals(buildNewDeliveryMessage(input).notification.body, "3 items to 88 Queen St W. Tap to open.");
});

Deno.test("one item is singular", () => {
  assertEquals(buildNewDeliveryMessage({ ...input, itemCount: 1 }).notification.body, "1 item to 88 Queen St W. Tap to open.");
});

Deno.test("data tells the app what to open", () => {
  assertEquals(buildNewDeliveryMessage(input).data, { type: "new_delivery", deliveryId: "dl-1" });
});

Deno.test("android is high priority on the deliveries channel", () => {
  assertEquals(buildNewDeliveryMessage(input).android, { priority: "HIGH", notification: { channel_id: "deliveries" } });
});

Deno.test("data values are all strings (FCM requires it)", () => {
  for (const v of Object.values(buildNewDeliveryMessage({ ...input, orderNumber: "1019" }).data)) assertEquals(typeof v, "string");
});

Deno.test("streetOf handles missing commas and blanks", () => {
  assertEquals(streetOf("88 Queen St W, Toronto"), "88 Queen St W");
  assertEquals(streetOf("88 Queen St W"), "88 Queen St W");
  assertEquals(streetOf("  88 Queen St W  "), "88 Queen St W");
  assertEquals(streetOf(", Toronto"), ", Toronto");
});

Deno.test("classifyFcmResponse: 2xx is sent", () => {
  assertEquals(classifyFcmResponse(200, '{"name":"projects/p/messages/1"}'), "sent");
});

Deno.test("classifyFcmResponse: UNREGISTERED and 404 are unregistered", () => {
  const body = JSON.stringify({ error: { code: 404, status: "NOT_FOUND", details: [{ errorCode: "UNREGISTERED" }] } });
  assertEquals(classifyFcmResponse(404, body), "unregistered");
  assertEquals(classifyFcmResponse(404, "not json"), "unregistered");
  assertEquals(classifyFcmResponse(400, body), "unregistered");
});

Deno.test("classifyFcmResponse: everything else is an error and keeps the token", () => {
  assertEquals(classifyFcmResponse(401, '{"error":{"status":"UNAUTHENTICATED"}}'), "error");
  assertEquals(classifyFcmResponse(429, '{"error":{"details":[{"errorCode":"QUOTA_EXCEEDED"}]}}'), "error");
  assertEquals(classifyFcmResponse(500, ""), "error");
  assertEquals(classifyFcmResponse(400, '{"error":{"details":[{"errorCode":"INVALID_ARGUMENT"}]}}'), "error");
});
