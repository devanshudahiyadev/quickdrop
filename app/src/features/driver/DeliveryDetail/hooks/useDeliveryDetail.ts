// Delivery Detail data: one delivery, Realtime refresh, and the status change
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { ApiError } from '@/api/errors';
import { advance, getDelivery } from '@/api/deliveries.api';
import { useIsTracking } from '@/hooks/useIsTracking';
import { useBattery } from '@/hooks/useBattery';
import { useRealtime } from '@/hooks/useRealtime';
import { startSharing } from '@/lib/location';
import type { SharingResult } from '@/lib/location';
import type { DeliveryStatus, IconName } from '@/types/models';
import { DELIVERY_MESSAGES, DELIVERY_NEXT_ACTION, QUERY_KEYS } from '@/utils/constant';
import { deliveryErrorMessage, itemsLabel, navigationUrls, needsBatteryWarning } from '@/utils/helper';

export type DeliveryDetailStatus = 'loading' | 'error' | 'notFound' | 'ready';
type Step = 'picked_up' | 'delivered';

interface Options {
  deliveryId: string;
  // Called with the order number once the delivery is marked delivered
  onDelivered: (orderNumber: string) => void;
}

export function useDeliveryDetail({ deliveryId, onDelivered }: Options) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const query = useQuery({
    queryKey: QUERY_KEYS.delivery(deliveryId),
    queryFn: () => getDelivery(deliveryId),
  });
  useRealtime({
    table: 'deliveries',
    filter: `id=eq.${deliveryId}`,
    invalidate: [QUERY_KEYS.delivery(deliveryId), QUERY_KEYS.deliveries],
  });

  // A low battery or Low Power Mode asks the driver first (Not Now / Start Anyway). Unknown (-1) never does.
  const battery = useBattery();
  const [batteryAsked, setBatteryAsked] = useState(false);
  const batteryLow = needsBatteryWarning(battery);

  const tracking = useIsTracking();
  const [sharingResult, setSharingResult] = useState<SharingResult | null>(null);
  const [startingShare, setStartingShare] = useState(false);
  const [explainerOpen, setExplainerOpen] = useState(false);
  const answerExplainer = useRef<((go: boolean) => void) | null>(null);

  // The explainer is a sheet the screen shows; this waits for the driver's answer
  const explain = () =>
    new Promise<boolean>(resolve => {
      answerExplainer.current = resolve;
      setExplainerOpen(true);
    });
  const answer = (go: boolean) => {
    answerExplainer.current?.(go);
    answerExplainer.current = null;
    setExplainerOpen(false);
  };
  // A pending explainer must not stay unanswered if the screen goes away
  useEffect(() => () => answerExplainer.current?.(false), []);

  const shareLocation = async () => {
    setStartingShare(true);
    try {
      setSharingResult(await startSharing(explain));
    } finally {
      setStartingShare(false);
    }
  };

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.delivery(deliveryId) });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.deliveries });
  };
  const mutation = useMutation({
    mutationFn: (to: Step) => advance(deliveryId, to),
    onMutate: () => setError(null),
    onSuccess: (_result, to) => {
      refresh();
      if (to === 'picked_up') {
        // After the pickup is saved: the pickup stands even if the driver declines to share
        shareLocation();
      }
      if (to === 'delivered' && query.data) {
        onDelivered(query.data.number);
      }
    },
    onError: (failure: unknown) => {
      // The status may have changed under the driver (the customer cancelled, a second tap), so reload
      setError(deliveryErrorMessage(failure instanceof ApiError ? failure.code : ''));
      refresh();
    },
  });

  const delivery = query.data ?? null;
  const status: DeliveryDetailStatus = delivery
    ? 'ready'
    : query.isPending
    ? 'loading'
    : query.isError
    ? 'error'
    : 'notFound';
  const current = delivery?.status;
  const next =
    current === 'assigned' || current === 'picked_up' ? DELIVERY_NEXT_ACTION[current] : null;
  const cancelled = current === 'cancelled';
  // While picked up the customer follows the driver: say whether that is working. Nothing is said
  // while the explainer or the system prompt is still being answered.
  const location: 'sharing' | 'off' | null =
    current !== 'picked_up' ? null : tracking ? 'sharing' : startingShare ? null : 'off';
  const locationBlocked = sharingResult === 'denied';
  // Directions make sense until the order is delivered or cancelled
  const canNavigate = !!delivery?.dropoff && (current === 'assigned' || current === 'picked_up');
  // Try the maps app's own link first; when nothing handles it, open the web link. Never throws.
  const navigate = async () => {
    if (!delivery?.dropoff) {
      return;
    }
    const platform = Platform.OS === 'ios' ? 'ios' : 'android';
    const { primary, fallback } = navigationUrls(platform, delivery.dropoff.lat, delivery.dropoff.lng);
    try {
      await Linking.openURL(primary);
    } catch {
      await Linking.openURL(fallback).catch(() => undefined);
    }
  };

  // A server error wins; otherwise a cancelled order explains why there is nothing to do
  const alert: { tone: 'danger' | 'warning'; title: string; message: string } | null = error
    ? { tone: 'danger', title: "Couldn't update", message: error }
    : cancelled
    ? {
        tone: 'warning',
        title: DELIVERY_MESSAGES.cancelledTitle,
        message: DELIVERY_MESSAGES.cancelled,
      }
    : null;

  return {
    status,
    title: delivery ? `Order ${delivery.number}` : 'Delivery',
    badgeStatus: current as DeliveryStatus | undefined,
    address: delivery?.address ?? '',
    sub: delivery
      ? [delivery.customer, itemsLabel(delivery.itemCount)].filter(Boolean).join(' · ')
      : '',
    items: delivery?.items ?? [],
    dropoff: cancelled ? null : delivery?.dropoff ?? null,
    action: next
      ? { label: next.label, icon: next.icon as IconName, to: next.to as Step }
      : null,
    advancing: mutation.isPending,
    alert,
    location,
    locationBlocked,
    canNavigate,
    onNavigate: () => {
      navigate();
    },
    // Blocked in system settings: only Settings can fix it; otherwise ask again
    onLocationAction: () => {
      if (locationBlocked) {
        Linking.openSettings();
      } else {
        shareLocation();
      }
    },
    explainerOpen,
    onExplainerAnswer: answer,
    // Shown while the driver has been asked and the battery is still low; plugging in or Battery Saver
    // turning off hides it by itself
    battery: batteryAsked && batteryLow ? battery : null,
    onBatteryNotNow: () => setBatteryAsked(false),
    onBatteryStartAnyway: () => {
      setBatteryAsked(false);
      if (next?.to === 'picked_up' && !mutation.isPending) {
        mutation.mutate('picked_up');
      }
    },
    onAdvance: () => {
      if (!next || mutation.isPending) {
        return;
      }
      if (next.to === 'picked_up' && batteryLow) {
        setBatteryAsked(true);
        return;
      }
      mutation.mutate(next.to);
    },
    retry: query.refetch,
  };
}
