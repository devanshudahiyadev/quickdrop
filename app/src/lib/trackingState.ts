// Whether this driver's position is being shared. Kept apart from location.ts (which uploads through the
// Supabase client) because the client itself reads this flag, and the two files must not import each other.
let tracking = false;
const listeners = new Set<() => void>();

// True while a driver is sharing their position; keeps the Supabase token refreshing in the background
export function isLocationTracking(): boolean {
  return tracking;
}

export function setLocationTracking(on: boolean): void {
  if (tracking === on) {
    return;
  }
  tracking = on;
  listeners.forEach(listener => listener());
}

export function subscribeLocationTracking(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
