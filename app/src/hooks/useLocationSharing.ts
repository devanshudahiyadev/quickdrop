// Keeps sharing in step with the driver's deliveries, whatever screen they are on: resumes when the app
// starts with a delivery already picked up, and stops when none is left (delivered, or signed out
// elsewhere). It never asks for permission; the first start, from Delivery Detail, does that.
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { getMyDeliveries } from '@/api/deliveries.api';
import { startSharing, stopSharing } from '@/lib/location';
import { QUERY_KEYS } from '@/utils/constant';

export function useLocationSharing() {
  const { data } = useQuery({ queryKey: QUERY_KEYS.deliveries, queryFn: getMyDeliveries });
  const loaded = data !== undefined;
  // One location row serves every picked-up delivery, so sharing goes on until the last one is delivered
  const pickedUpId = data?.find(delivery => delivery.status === 'picked_up')?.id;

  useEffect(() => {
    if (!loaded) {
      return;
    }
    if (pickedUpId) {
      startSharing().catch(() => undefined);
    } else {
      stopSharing().catch(() => undefined);
    }
  }, [loaded, pickedUpId]);
}
