// A link waiting for the app to be ready (e.g. a push tap on a cold start, before sign in finishes)
export type PendingLink = { type: 'order' | 'delivery'; id: string };

let pending: PendingLink | null = null;
const listeners = new Set<() => void>();

export function setPendingLink(link: PendingLink): void {
  pending = { ...link };
  listeners.forEach(listener => listener());
}

// Returns the waiting link once and clears it, so it can never open twice
export function consumePendingLink(): PendingLink | null {
  const link = pending;
  pending = null;
  return link;
}

// Called whenever a link is set, so a tap while the app is already running opens at once
export function subscribePendingLink(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
