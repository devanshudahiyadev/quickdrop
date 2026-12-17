// Order Detail container: data from the hook, Cancel in the header, Track Driver navigation
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect } from 'react';
import { useOrderDetail } from '@/features/orders/OrderDetail/hooks/useOrderDetail';
import { OrderDetailView } from '@/features/orders/OrderDetail/OrderDetailView';
import type { CustomerStackParamList } from '@/navigation/types';
import { headerCancel } from '@/navigation/options';

type Props = NativeStackScreenProps<CustomerStackParamList, 'OrderDetail'>;

export function OrderDetailScreen({ navigation, route }: Props) {
  const { id } = route.params;
  const detail = useOrderDetail({
    orderId: id,
    onTrack: () => navigation.navigate('TrackOrder', { id }),
  });

  useLayoutEffect(() => {
    navigation.setOptions({
      title: detail.title,
      headerRight: detail.canCancel ? headerCancel(detail.cancel, detail.cancelling) : undefined,
      // iOS 26 wraps header items in a glass capsule; the Cancel button has its own border, so drop it
      headerRightBackgroundVisible: false,
    });
  }, [navigation, detail.title, detail.canCancel, detail.cancel, detail.cancelling]);

  return (
    <OrderDetailView
      status={detail.status}
      badgeStatus={detail.badgeStatus}
      headline={detail.headline}
      subline={detail.subline}
      alert={detail.alert}
      canTrack={detail.canTrack}
      canCancel={detail.canCancel}
      times={detail.times}
      cancelNote={detail.cancelNote}
      items={detail.items}
      summaryLines={detail.summaryLines}
      totalCents={detail.totalCents}
      totalLabel={detail.totalLabel}
      onTrack={detail.track}
      onRetry={detail.retry}
    />
  );
}
