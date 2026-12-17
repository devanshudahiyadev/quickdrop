// Deliveries list data: the driver's deliveries split into Active and Done, kept fresh by Realtime
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { getMyDeliveries } from '@/api/deliveries.api';
import { usePushPermission } from '@/hooks/usePushPermission';
import { useRealtime } from '@/hooks/useRealtime';
import { useSession } from '@/hooks/useSession';
import type { DriverDelivery } from '@/types/models';
import { DELIVERY_SEGMENTS, NEW_TAG_MS, QUERY_KEYS } from '@/utils/constant';
import { isDeliveredToday, isNewDelivery, shortName } from '@/utils/helper';

export type DeliveriesStatus = 'loading' | 'error' | 'empty' | 'ready';
export type DeliveriesSegment = (typeof DELIVERY_SEGMENTS)[number]['value'];

export interface DeliveryCardItem {
  delivery: DriverDelivery;
  isNew: boolean;
  // Only the first active delivery shows the primary action
  primary: boolean;
}

const INVALIDATE = [QUERY_KEYS.deliveries];
const byAssignedDesc = (a: DriverDelivery, b: DriverDelivery) =>
  Date.parse(b.assignedAt) - Date.parse(a.assignedAt);

interface Options {
  // Order number of a delivery the driver just finished, passed back from Delivery Detail
  deliveredNumber?: string;
}

export function useDeliveries({ deliveredNumber }: Options = {}) {
  const { profile } = useSession();
  const [segment, setSegment] = useState<DeliveriesSegment>('active');
  const [dismissed, setDismissed] = useState<string | undefined>();
  const [, setTick] = useState(0);
  const permission = usePushPermission();
  const query = useQuery({ queryKey: QUERY_KEYS.deliveries, queryFn: getMyDeliveries });
  // INSERT (a new delivery) and UPDATE (a status change) both arrive; RLS limits the rows to this driver
  useRealtime({
    table: 'deliveries',
    filter: profile ? `driver_id=eq.${profile.id}` : undefined,
    invalidate: INVALIDATE,
    enabled: !!profile,
  });

  const now = Date.now();
  const all = query.data ?? [];
  // In progress first, then the newest assignment
  const active = all
    .filter(delivery => delivery.status !== 'delivered')
    .sort((a, b) => Number(b.status === 'picked_up') - Number(a.status === 'picked_up') || byAssignedDesc(a, b));
  const done = all
    .filter(delivery => delivery.status === 'delivered' && isDeliveredToday(delivery.deliveredAt, now))
    .sort((a, b) => Date.parse(b.deliveredAt ?? '') - Date.parse(a.deliveredAt ?? ''));

  const cards: DeliveryCardItem[] = (segment === 'active' ? active : done).map(
    (delivery, index) => ({
      delivery,
      isNew: delivery.status === 'assigned' && isNewDelivery(delivery.assignedAt, now),
      primary: segment === 'active' && index === 0,
    }),
  );

  // Re-render when the oldest New tag runs out, so it disappears on its own
  const nextExpiry = active
    .filter(delivery => delivery.status === 'assigned' && isNewDelivery(delivery.assignedAt, now))
    .map(delivery => Date.parse(delivery.assignedAt) + NEW_TAG_MS)
    .sort((a, b) => a - b)[0];
  useEffect(() => {
    if (nextExpiry === undefined) {
      return undefined;
    }
    const timer = setTimeout(() => setTick(tick => tick + 1), Math.max(0, nextExpiry - Date.now()) + 50);
    return () => clearTimeout(timer);
  }, [nextExpiry]);

  // Data already on screen stays visible even if a later refetch fails
  const status: DeliveriesStatus = query.data
    ? active.length + done.length === 0
      ? 'empty'
      : 'ready'
    : query.isPending
    ? 'loading'
    : 'error';
  const name = profile ? shortName(profile.fullName) : '';

  return {
    status,
    segment,
    setSegment,
    cards,
    counts: { active: active.length, done: done.length },
    subtitle: name ? `Online · ${name}` : 'Online',
    justDelivered: deliveredNumber && dismissed !== deliveredNumber ? deliveredNumber : null,
    dismissDelivered: () => setDismissed(deliveredNumber),
    // Shown only once we know: while the permission is still being read there is nothing to warn about
    notificationsDenied: permission === 'denied',
    openSettings: () => Linking.openSettings(),
    retry: query.refetch,
  };
}
