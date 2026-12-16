// Track Order container: data from the hook; closes back to Order Detail when the order is delivered
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import { useTrackOrder } from '@/features/orders/TrackOrder/hooks/useTrackOrder';
import { TrackOrderView } from '@/features/orders/TrackOrder/TrackOrderView';
import type { CustomerStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<CustomerStackParamList, 'TrackOrder'>;

export function TrackOrderScreen({ navigation, route }: Props) {
  const onClose = useCallback(() => navigation.goBack(), [navigation]);
  const track = useTrackOrder({ orderId: route.params.id, onClose });

  return (
    <TrackOrderView
      status={track.status}
      badgeStatus={track.badgeStatus}
      driver={track.driver}
      dropoff={track.dropoff}
      stale={track.stale}
      chip={track.chip}
      etaLabel={track.etaLabel}
      eta={track.eta}
      driverTitle={track.driverTitle}
      driverInitials={track.driverInitials}
      orderLine={track.orderLine}
      times={track.times}
      onBack={onClose}
      onRetry={track.retry}
    />
  );
}
