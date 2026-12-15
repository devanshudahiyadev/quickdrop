// Location helpers. Only the tracking flag exists so far; the driver feature adds the rest.
let tracking = false;

// True while a driver is sharing their position; keeps the Supabase token refreshing in the background
export function isLocationTracking(): boolean {
  return tracking;
}

export function setLocationTracking(on: boolean): void {
  tracking = on;
}
