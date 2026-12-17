// Route maths for scripts/simulate-route.ts (kept apart so it can be tested without signing in)
export interface Point {
  lat: number;
  lng: number;
}

// From the store area to the seeded customer's address (88 Queen St W), roughly along the streets
export const DEMO_ROUTE: Point[] = [
  { lat: 43.6426, lng: -79.3871 },
  { lat: 43.6455, lng: -79.3864 },
  { lat: 43.6478, lng: -79.3850 },
  { lat: 43.6500, lng: -79.3841 },
  { lat: 43.6513, lng: -79.3836 },
  { lat: 43.6525, lng: -79.3832 },
];

// The waypoints joined by evenly spaced points: `stepsPerLeg` points per leg, ending exactly on the last waypoint
export function routePoints(waypoints: Point[], stepsPerLeg: number): Point[] {
  if (waypoints.length === 0) return [];
  const points: Point[] = [waypoints[0]];
  for (let i = 1; i < waypoints.length; i++) {
    const from = waypoints[i - 1];
    const to = waypoints[i];
    for (let step = 1; step <= stepsPerLeg; step++) {
      const t = step / stepsPerLeg;
      points.push({ lat: from.lat + (to.lat - from.lat) * t, lng: from.lng + (to.lng - from.lng) * t });
    }
  }
  return points;
}
