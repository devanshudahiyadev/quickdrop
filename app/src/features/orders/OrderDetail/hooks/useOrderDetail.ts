// Order Detail data: one order with its items and delivery, Realtime refresh, and the cancel flow
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert } from 'react-native';
import { ApiError, GENERIC_MESSAGE } from '@/api/errors';
import { cancelOrder, getOrder } from '@/api/orders.api';
import { useRealtime } from '@/hooks/useRealtime';
import type { AlertTone, Cents, DisplayStatus } from '@/types/models';
import {
  ORDER_HEADLINE,
  ORDER_MESSAGES,
  ORDER_SUBLINE,
  QUERY_KEYS,
} from '@/utils/constant';
import {
  displayStatus,
  formatClock,
  isCancellable,
  money,
  orderNumber,
} from '@/utils/helper';

export type OrderDetailStatus = 'loading' | 'error' | 'notFound' | 'ready';

export interface OrderDetailAlert {
  tone: AlertTone;
  title: string;
  message: string;
}

interface Options {
  orderId: string;
  onTrack: () => void;
}

export function useOrderDetail({ orderId, onTrack }: Options) {
  const queryClient = useQueryClient();
  const [cancelError, setCancelError] = useState<string | null>(null);
  const query = useQuery({
    queryKey: QUERY_KEYS.order(orderId),
    queryFn: () => getOrder(orderId),
  });
  useRealtime({
    table: 'orders',
    filter: `id=eq.${orderId}`,
    invalidate: [QUERY_KEYS.order(orderId), QUERY_KEYS.orders],
  });
  useRealtime({
    table: 'deliveries',
    filter: `order_id=eq.${orderId}`,
    invalidate: [QUERY_KEYS.order(orderId), QUERY_KEYS.orders],
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.order(orderId) });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.orders });
  };
  const mutation = useMutation({
    mutationFn: () => cancelOrder(orderId),
    onMutate: () => setCancelError(null),
    onSuccess: refresh,
    onError: (error: unknown) => {
      // The server's own message (e.g. the driver already picked the order up); the status may have changed
      setCancelError(error instanceof ApiError ? error.message : GENERIC_MESSAGE);
      refresh();
    },
  });

  const order = query.data ?? null;
  const status: OrderDetailStatus = order
    ? 'ready'
    : query.isPending
    ? 'loading'
    : query.isError
    ? 'error'
    : 'notFound';
  const shown: DisplayStatus | null = order ? displayStatus(order, order.delivery) : null;
  const cancellable = shown !== null && isCancellable(shown);

  // The Alert is native, so the confirm is a system dialog on both platforms
  const cancel = () => {
    if (mutation.isPending) {
      return;
    }
    Alert.alert(ORDER_MESSAGES.cancelTitle, ORDER_MESSAGES.cancelBody, [
      { text: ORDER_MESSAGES.cancelKeep, style: 'cancel' },
      { text: ORDER_MESSAGES.cancelConfirm, style: 'destructive', onPress: () => mutation.mutate() },
    ]);
  };

  const totalCents: Cents = order?.totalCents ?? 0;
  const itemCount = (order?.items ?? []).reduce((sum, item) => sum + item.quantity, 0);
  const alert: OrderDetailAlert | null = cancelError
    ? { tone: 'danger', title: "Couldn't cancel", message: cancelError }
    : shown === 'cancelled'
    ? {
        tone: 'success',
        title: ORDER_MESSAGES.cancelledTitle,
        message: order?.paidAt
          ? `${money(totalCents)} is on its way back to your card. Refunds take 5–10 business days to show.`
          : 'No money was taken.',
      }
    : null;

  return {
    status,
    title: order ? `Order ${orderNumber(order.number)}` : 'Order',
    badgeStatus: shown,
    headline: shown ? ORDER_HEADLINE[shown] : '',
    subline: shown ? ORDER_SUBLINE[shown] : '',
    alert,
    canCancel: cancellable,
    cancelling: mutation.isPending,
    canTrack: shown === 'picked_up',
    times: {
      confirmed: formatClock(order?.paidAt),
      assigned: formatClock(order?.delivery?.assignedAt),
      picked_up: formatClock(order?.delivery?.pickedUpAt),
      delivered: formatClock(order?.delivery?.deliveredAt),
    },
    cancelNote: order?.paidAt ? undefined : 'No money was taken',
    items: (order?.items ?? []).map(item => ({
      id: item.productId,
      label: `${item.quantity} × ${item.name}`,
      amountCents: item.unitPriceCents * item.quantity,
    })),
    summaryLines: order
      ? [
          { label: `Items (${itemCount})`, amountCents: order.subtotalCents },
          { label: 'Delivery', amountCents: order.deliveryFeeCents },
          { label: 'Tax (13% HST)', amountCents: order.taxCents },
        ]
      : [],
    totalCents,
    totalLabel: order?.paidAt ? 'Paid' : 'Total',
    cancel,
    track: onTrack,
    retry: query.refetch,
  };
}
