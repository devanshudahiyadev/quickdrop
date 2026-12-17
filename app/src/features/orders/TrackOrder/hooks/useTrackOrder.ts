// Track Order data: the order, the driver's live position (Realtime), and the labels derived from them
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { getOrder } from '@/api/orders.api';
import { getDriverLocation, getDriverName, getDropoff } from '@/api/tracking.api';
import { useNow } from '@/hooks/useNow';
import { useRealtime } from '@/hooks/useRealtime';
import type { DisplayStatus, GeoPoint } from '@/types/models';
import { QUERY_KEYS, TRACK_MESSAGES } from '@/utils/constant';
import {
  agoLabel,
  displayStatus,
  etaMinutes,
  formatClock,
  initialsOf,
  isStale,
  itemsLabel,
  orderNumber,
} from '@/utils/helper';

export type TrackOrderStatus = 'loading' | 'error' | 'notFound' | 'ready';

interface Options {
  orderId: string;
  // Called once the order is delivered: tracking is over, so the screen closes to Order Detail
  onClose: () => void;
}

export function useTrackOrder({ orderId, onClose }: Options) {
  const orderQuery = useQuery({
    queryKey: QUERY_KEYS.order(orderId),
    queryFn: () => getOrder(orderId),
  });
  const order = orderQuery.data ?? null;
  const driverId = order?.delivery?.driverId;
  const hasDriver = !!driverId;

  const nameQuery = useQuery({
    queryKey: QUERY_KEYS.driverName(orderId),
    queryFn: () => getDriverName(orderId),
    enabled: hasDriver,
  });
  const dropoffQuery = useQuery({ queryKey: QUERY_KEYS.dropoff, queryFn: getDropoff });
  const locationQuery = useQuery({
    queryKey: QUERY_KEYS.driverLocation(driverId ?? ''),
    queryFn: () => getDriverLocation(driverId ?? ''),
    enabled: hasDriver,
  });

  // The order's status (picked up, delivered) and the driver's position, both refetched on change
  useRealtime({
    table: 'deliveries',
    filter: `order_id=eq.${orderId}`,
    invalidate: [QUERY_KEYS.order(orderId), QUERY_KEYS.orders],
  });
  useRealtime({
    table: 'driver_locations',
    filter: `driver_id=eq.${driverId}`,
    invalidate: [QUERY_KEYS.driverLocation(driverId ?? '')],
    enabled: hasDriver,
  });

  const now = useNow();
  const shown: DisplayStatus | null = order ? displayStatus(order, order.delivery) : null;

  useEffect(() => {
    if (shown === 'delivered') {
      onClose();
    }
  }, [shown, onClose]);

  const status: TrackOrderStatus = order
    ? 'ready'
    : orderQuery.isPending
    ? 'loading'
    : orderQuery.isError
    ? 'error'
    : 'notFound';

  const location = locationQuery.data ?? null;
  // RLS shows the position only while picked up; before that there is nothing to draw
  const driver: GeoPoint | null =
    location && shown === 'picked_up' ? { lat: location.lat, lng: location.lng } : null;
  const dropoff = dropoffQuery.data ?? null;
  const stale = !!location && isStale(location.recordedAt, now);
  const eta = driver && dropoff ? etaMinutes(driver, dropoff) : null;
  const itemCount = (order?.items ?? []).reduce((sum, item) => sum + item.quantity, 0);
  const driverName = nameQuery.data ?? null;

  return {
    status,
    badgeStatus: shown,
    driver,
    dropoff,
    stale,
    chip: !driver
      ? TRACK_MESSAGES.waiting
      : `${stale ? 'Last seen' : 'Updated'} ${agoLabel(location?.recordedAt ?? '', now)} ago`,
    etaLabel: stale ? TRACK_MESSAGES.arrivalLate : TRACK_MESSAGES.arrivingIn,
    eta: eta === null ? TRACK_MESSAGES.arrivalUnknown : `${eta} min`,
    driverTitle: driverName ? `${driverName} is your driver` : 'Your driver',
    driverInitials: driverName ? initialsOf(driverName) : '',
    orderLine: order ? `Order ${orderNumber(order.number)} · ${itemsLabel(itemCount)}` : '',
    times: {
      confirmed: formatClock(order?.paidAt),
      assigned: formatClock(order?.delivery?.assignedAt),
      picked_up: formatClock(order?.delivery?.pickedUpAt),
      delivered: formatClock(order?.delivery?.deliveredAt),
    },
    retry: orderQuery.refetch,
  };
}
