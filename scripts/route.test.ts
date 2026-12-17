import { assertAlmostEquals, assertEquals } from "jsr:@std/assert@1";
import { DEMO_ROUTE, routePoints } from "./route.ts";

Deno.test("routePoints: starts at the first waypoint and ends exactly on the last", () => {
  const points = routePoints(DEMO_ROUTE, 6);
  assertEquals(points[0], DEMO_ROUTE[0]);
  const last = points[points.length - 1];
  assertAlmostEquals(last.lat, DEMO_ROUTE[DEMO_ROUTE.length - 1].lat, 1e-12);
  assertAlmostEquals(last.lng, DEMO_ROUTE[DEMO_ROUTE.length - 1].lng, 1e-12);
});

Deno.test("routePoints: steps per leg, evenly spaced", () => {
  const points = routePoints([{ lat: 0, lng: 0 }, { lat: 4, lng: 8 }], 4);
  assertEquals(points.length, 5);
  assertEquals(points[2], { lat: 2, lng: 4 });
});

Deno.test("routePoints: no waypoints, or a single one", () => {
  assertEquals(routePoints([], 5), []);
  assertEquals(routePoints([{ lat: 1, lng: 2 }], 5), [{ lat: 1, lng: 2 }]);
});
