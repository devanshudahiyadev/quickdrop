// Whether this driver's location is being shared right now
import { useSyncExternalStore } from 'react';
import { isLocationTracking, subscribeLocationTracking } from '@/lib/trackingState';

export function useIsTracking(): boolean {
  return useSyncExternalStore(subscribeLocationTracking, isLocationTracking);
}
