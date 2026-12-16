// Orders list data: the customer's orders split into Current and Past, kept fresh by Realtime
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getMyOrders } from '@/api/orders.api';
import { useRealtime } from '@/hooks/useRealtime';
import type { DisplayStatus, OrderSummary } from '@/types/models';
import { ORDER_SEGMENTS, QUERY_KEYS } from '@/utils/constant';
import {
  displayStatus,
  formatPlacedAt,
  isAbandonedPending,
  isPastStatus,
  orderNumber,
} from '@/utils/helper';

export type OrdersStatus = 'loading' | 'error' | 'empty' | 'ready';
export type OrdersSegment = (typeof ORDER_SEGMENTS)[number]['value'];

const INVALIDATE = [QUERY_KEYS.orders];

export function useOrders() {
  const [segment, setSegment] = useState<OrdersSegment>('current');
  const query = useQuery({ queryKey: QUERY_KEYS.orders, queryFn: getMyOrders });
  // RLS limits both tables to this customer's rows, so no filter is needed
  useRealtime({ table: 'orders', invalidate: INVALIDATE });
  useRealtime({ table: 'deliveries', invalidate: INVALIDATE });

  const now = Date.now();
  const all: (OrderSummary & { past: boolean })[] = (query.data ?? [])
    .filter(order => !isAbandonedPending(order, now))
    .map(order => {
      const status: DisplayStatus = displayStatus(order, order.delivery);
      return {
        id: order.id,
        number: orderNumber(order.number),
        status,
        totalCents: order.totalCents,
        itemCount: order.itemCount,
        placedAt: formatPlacedAt(order.createdAt, now),
        past: isPastStatus(status),
      };
    });
  const currentCount = all.filter(order => !order.past).length;
  const rows: OrderSummary[] = all.filter(order => order.past === (segment === 'past'));

  // Data already on screen stays visible even if a later refetch fails
  const status: OrdersStatus = query.data
    ? all.length === 0
      ? 'empty'
      : 'ready'
    : query.isPending
    ? 'loading'
    : 'error';

  return {
    status,
    segment,
    setSegment,
    rows,
    counts: { current: currentCount, past: all.length - currentCount },
    retry: query.refetch,
  };
}
