// Delivery Detail container: data from the hook, back to the list after Mark Delivered
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect } from 'react';
import { useDeliveryDetail } from '@/features/driver/DeliveryDetail/hooks/useDeliveryDetail';
import { DeliveryDetailView } from '@/features/driver/DeliveryDetail/DeliveryDetailView';
import type { DriverStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<DriverStackParamList, 'DeliveryDetail'>;

export function DeliveryDetailScreen({ navigation, route }: Props) {
  const detail = useDeliveryDetail({
    deliveryId: route.params.id,
    onDelivered: orderNumber =>
      navigation.navigate('Tabs', { screen: 'Deliveries', params: { delivered: orderNumber } }),
  });

  useLayoutEffect(() => {
    navigation.setOptions({ title: detail.title });
  }, [navigation, detail.title]);

  return (
    <DeliveryDetailView
      status={detail.status}
      badgeStatus={detail.badgeStatus}
      address={detail.address}
      sub={detail.sub}
      items={detail.items}
      dropoff={detail.dropoff}
      alert={detail.alert}
      action={detail.action}
      advancing={detail.advancing}
      location={detail.location}
      locationBlocked={detail.locationBlocked}
      canNavigate={detail.canNavigate}
      onNavigate={detail.onNavigate}
      onLocationAction={detail.onLocationAction}
      explainerOpen={detail.explainerOpen}
      onExplainerAnswer={detail.onExplainerAnswer}
      battery={detail.battery}
      onBatteryNotNow={detail.onBatteryNotNow}
      onBatteryStartAnyway={detail.onBatteryStartAnyway}
      onAdvance={detail.onAdvance}
      onRetry={detail.retry}
    />
  );
}
